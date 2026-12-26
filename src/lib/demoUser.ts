import bcryptjs from "bcryptjs";
import prisma from "@/lib/prisma";

/**
 * Ensures a fallback local traveler account exists when a user tests the planner
 * before signing in, preventing SQLite foreign-key errors on Trip.userId.
 */
export async function getOrCreateDemoUserId(): Promise<string> {
  const email = "traveler@tripplanner.local";
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return existing.id;
  }

  const passwordHash = await bcryptjs.hash("demo-traveler-pass", 10);
  const created = await prisma.user.create({
    data: {
      name: "Explorer",
      email,
      password: passwordHash,
    },
  });
  return created.id;
}

