import { and, eq, isNull } from "drizzle-orm";
import { parse as parseCookieHeader } from "cookie";
import type { Request } from "express";
import { POS_SESSION_COOKIE } from "@shared/const";
import { authSessions, devices, type User } from "../../drizzle/schema";
import { getDb, getUserById } from "../db";
import { hashToken } from "./password";

export type ResolvedPosSession = {
  id: number;
  userId: number;
  businessId: number | null;
  branchId: number | null;
  deviceId: number | null;
};

export type ResolvedPosAuth = {
  session: ResolvedPosSession;
  user: User;
  device: typeof devices.$inferSelect | null;
};

export async function resolvePosSession(req: Request): Promise<ResolvedPosAuth | null> {
  const token = parseCookieHeader(req.headers.cookie ?? "")[POS_SESSION_COOKIE];
  if (!token) return null;

  const db = await getDb();
  if (!db) return null;

  const tokenHash = hashToken(token);
  const [session] = await db
    .select()
    .from(authSessions)
    .where(and(eq(authSessions.tokenHash, tokenHash), isNull(authSessions.revokedAt)))
    .limit(1);
  if (!session || session.expiresAt.getTime() <= Date.now()) return null;

  const user = await getUserById(session.userId);
  if (!user) return null;

  let device: typeof devices.$inferSelect | null = null;
  if (session.deviceId) {
    const [deviceRow] = await db
      .select()
      .from(devices)
      .where(eq(devices.id, session.deviceId))
      .limit(1);
    if (!deviceRow || deviceRow.status !== "active" || deviceRow.businessId !== session.businessId) {
      return null;
    }
    device = deviceRow;
  }

  await db
    .update(authSessions)
    .set({ lastUsedAt: new Date() })
    .where(eq(authSessions.id, session.id));

  return {
    session: {
      id: session.id,
      userId: session.userId,
      businessId: session.businessId,
      branchId: session.branchId,
      deviceId: session.deviceId,
    },
    user,
    device,
  };
}

export async function revokePosSession(token: string | undefined): Promise<void> {
  if (!token) return;
  const db = await getDb();
  if (!db) return;
  const tokenHash = hashToken(token);
  await db
    .update(authSessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(authSessions.tokenHash, tokenHash), isNull(authSessions.revokedAt)));
}
