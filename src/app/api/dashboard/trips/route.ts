import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import prisma from "@/lib/prisma";
import { authOptions } from "@/lib/auth";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    const trips = await prisma.trip.findMany({
      where: session?.user?.id
        ? { status: "FINALIZED", userId: session.user.id }
        : { status: "FINALIZED" },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ trips });
  } catch (e) {
    console.error("GET /api/dashboard/trips error:", e);
    return NextResponse.json(
      { error: "Failed to fetch trips" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Trip id is required" }, { status: 400 });
    }

    const session = await getServerSession(authOptions);
    const existing = await prisma.trip.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }

    if (session?.user?.id && existing.userId !== session.user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    await prisma.trip.delete({ where: { id } });
    return NextResponse.json({ message: "Trip deleted" });
  } catch (e) {
    console.error("DELETE /api/dashboard/trips error:", e);
    return NextResponse.json(
      { error: "Failed to delete trip" },
      { status: 500 }
    );
  }
}
