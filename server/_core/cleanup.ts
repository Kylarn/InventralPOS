import { and, lt, ne, or } from "drizzle-orm";
import { getDb } from "../db";
import { authSessions, invitations, loginAttempts, passwordResetTokens } from "../../drizzle/schema";

export async function cleanupExpiredData() {
  const db = await getDb();
  if (!db) return;
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60_000);
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60_000);

  await db.delete(authSessions).where(or(
    lt(authSessions.expiresAt, now),
    lt(authSessions.revokedAt, weekAgo)
  )!);
  await db.delete(passwordResetTokens).where(or(
    lt(passwordResetTokens.expiresAt, now),
    lt(passwordResetTokens.usedAt, weekAgo)
  )!);
  await db.delete(invitations).where(and(
    lt(invitations.expiresAt, now),
    ne(invitations.status, "accepted")
  ));
  await db.delete(loginAttempts).where(lt(loginAttempts.createdAt, dayAgo));
}
