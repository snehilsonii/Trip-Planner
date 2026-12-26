import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { v4 as uuidv4 } from "uuid";
import { authOptions } from "@/lib/auth";
import {
  assertGoogleApiKey,
  formatGraphError,
  tripPlannerGraph,
} from "@/lib/agent/tripPlannerGraph";
import { threadStore } from "@/lib/agent/threadStore";

function encodeSSE(event: string, data: unknown): Uint8Array {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  return new TextEncoder().encode(payload);
}

function parseDates(body: {
  startDate?: string;
  endDate?: string;
  dates?: string;
}): { startDate: string; endDate: string } {
  if (body.startDate && body.endDate) {
    return { startDate: body.startDate, endDate: body.endDate };
  }
  if (body.dates && body.dates.includes(" to ")) {
    const [s, e] = body.dates.split(" to ").map((p) => p.trim());
    if (s && e) return { startDate: s, endDate: e };
  }
  const today = new Date();
  const later = new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000);
  return {
    startDate: today.toISOString().slice(0, 10),
    endDate: later.toISOString().slice(0, 10),
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const origin = String(body.origin ?? "").trim();
    const destination = String(body.destination ?? "").trim();
    const { startDate, endDate } = parseDates(body);
    const budget = Number(body.budget) > 0 ? Number(body.budget) : 2000;
    const currency = String(body.currency ?? "USD").trim() || "USD";
    const preferences = String(body.preferences ?? "").trim();

    if (!origin || !destination) {
      return NextResponse.json(
        { error: "Origin and destination are required." },
        { status: 400 }
      );
    }

    const session = await getServerSession(authOptions);
    const threadId = uuidv4();

    threadStore.set(threadId, {
      origin,
      destination,
      startDate,
      endDate,
      budget,
      currency,
      preferences,
      userId: session?.user?.id,
    });

    const initialInput = {
      origin,
      destination,
      startDate,
      endDate,
      budget,
      currency,
      preferences,
    };

    const config = {
      configurable: { thread_id: threadId },
      streamMode: "updates" as const,
    };

    const stream = new ReadableStream({
      async start(controller) {
        controller.enqueue(encodeSSE("threadId", { threadId }));
        controller.enqueue(
          encodeSSE("log", {
            node: "system",
            message: `Initialized planning session for ${origin} → ${destination} (${startDate} to ${endDate}).`,
          })
        );

        try {
          assertGoogleApiKey();

          let latestDraft = "";
          const eventStream = await tripPlannerGraph.stream(initialInput, config);

          for await (const chunk of eventStream) {
            const entries = Object.entries(chunk as Record<string, any>);
            for (const [nodeName, nodeOutput] of entries) {
              if (nodeName === "__interrupt__") {
                controller.enqueue(
                  encodeSSE("progress", { node: "humanReview", status: "paused" })
                );
                continue;
              }

              controller.enqueue(
                encodeSSE("progress", { node: nodeName, status: "completed" })
              );

              if (nodeOutput && Array.isArray(nodeOutput.logs)) {
                for (const message of nodeOutput.logs) {
                  controller.enqueue(encodeSSE("log", { node: nodeName, message }));
                }
              }

              if (nodeOutput && typeof nodeOutput.draftItinerary === "string") {
                latestDraft = nodeOutput.draftItinerary;
              }
            }
          }

          // Fallback to reading checkpointer state if needed
          if (!latestDraft) {
            const snapshot = await tripPlannerGraph.getState({
              configurable: { thread_id: threadId },
            });
            latestDraft = snapshot?.values?.draftItinerary ?? "[]";
          }

          const meta = threadStore.get(threadId);
          if (meta) {
            threadStore.set(threadId, { ...meta, draft: latestDraft });
          }

          controller.enqueue(encodeSSE("draft", { draft: latestDraft, threadId }));
        } catch (err) {
          console.error("Graph execution error:", err);
          const message = formatGraphError(err);
          controller.enqueue(encodeSSE("error", { message }));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("POST /api/plan-trip error:", error);
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }
}
