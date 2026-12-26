import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import prisma from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { getOrCreateDemoUserId } from "@/lib/demoUser";
import {
  assertGoogleApiKey,
  formatGraphError,
  tripPlannerGraph,
} from "@/lib/agent/tripPlannerGraph";
import { threadStore } from "@/lib/agent/threadStore";
import type { IDay } from "@/types/itinerary";

function encodeSSE(event: string, data: unknown): Uint8Array {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  return new TextEncoder().encode(payload);
}

function estimateTotalCost(draftJson: string): number | null {
  try {
    const days = JSON.parse(draftJson) as IDay[];
    if (!Array.isArray(days)) return null;
    let total = 0;
    for (const day of days) {
      if (typeof day.estimatedCost === "number") {
        total += day.estimatedCost;
      } else if (Array.isArray(day.activities)) {
        for (const act of day.activities) {
          if (typeof act.estimatedCost === "number") {
            total += act.estimatedCost;
          }
        }
      }
    }
    return total > 0 ? Math.round(total) : null;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const threadId = String(body.threadId ?? "").trim();
    const approved = Boolean(body.approved);
    const feedback = String(body.feedback ?? "").trim();
    const draft = typeof body.draft === "string" ? body.draft : "";

    if (!threadId) {
      return NextResponse.json(
        { error: "threadId is required." },
        { status: 400 }
      );
    }

    const meta = threadStore.get(threadId);
    if (!meta) {
      return NextResponse.json(
        { error: "Planning session expired or not found. Please generate a new itinerary." },
        { status: 404 }
      );
    }

    const config = { configurable: { thread_id: threadId } };

    if (approved) {
      const session = await getServerSession(authOptions);
      const userId =
        session?.user?.id ?? meta.userId ?? (await getOrCreateDemoUserId());

      const finalItinerary = draft || meta.draft || "[]";
      const totalEstimatedCost = estimateTotalCost(finalItinerary);

      const start = new Date(meta.startDate);
      const end = new Date(meta.endDate);

      const trip = await prisma.trip.create({
        data: {
          userId,
          destination: meta.destination,
          budget: meta.budget,
          currency: meta.currency,
          startDate: Number.isNaN(start.getTime()) ? new Date() : start,
          endDate: Number.isNaN(end.getTime()) ? new Date() : end,
          preferences: JSON.stringify({
            origin: meta.origin,
            notes: meta.preferences,
          }),
          itinerary: finalItinerary,
          status: "FINALIZED",
          totalEstimatedCost,
        },
      });

      // Let the graph finish cleanly to END if checkpointer still has it
      try {
        await tripPlannerGraph.updateState(config, { humanFeedback: "" });
        for await (const _ of await tripPlannerGraph.stream(null, {
          ...config,
          streamMode: "updates",
        })) {
          // drain
        }
      } catch {
        // Non-fatal if checkpointer state was already cleared
      }

      threadStore.delete(threadId);
      return NextResponse.json({
        message: "Trip finalized and saved!",
        tripId: trip.id,
      });
    }

    if (!feedback) {
      return NextResponse.json(
        { error: "Please enter revision feedback before requesting changes." },
        { status: 400 }
      );
    }

    // Update graph state with humanFeedback and resume from humanReview -> draftAgent
    await tripPlannerGraph.updateState(config, { humanFeedback: feedback });

    const stream = new ReadableStream({
      async start(controller) {
        controller.enqueue(encodeSSE("threadId", { threadId }));
        controller.enqueue(
          encodeSSE("log", {
            node: "humanReview",
            message: `Applying your feedback: "${feedback}"`,
          })
        );

        try {
          assertGoogleApiKey();

          let revisedDraft = "";
          const eventStream = await tripPlannerGraph.stream(null, {
            ...config,
            streamMode: "updates",
          });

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
                revisedDraft = nodeOutput.draftItinerary;
              }
            }
          }

          if (!revisedDraft) {
            const snapshot = await tripPlannerGraph.getState(config);
            revisedDraft = snapshot?.values?.draftItinerary ?? draft;
          }

          threadStore.set(threadId, { ...meta, draft: revisedDraft });
          controller.enqueue(
            encodeSSE("draft", { draft: revisedDraft, threadId })
          );
        } catch (err) {
          console.error("Resume graph error:", err);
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
    console.error("POST /api/plan-trip/resume error:", error);
    return NextResponse.json(
      { error: "Failed to process review request." },
      { status: 400 }
    );
  }
}
