import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { parse as parseCookieHeader } from "cookie";
import { POS_SESSION_COOKIE } from "@shared/const";
import { sdk, type AuthenticatedUser } from "./sdk";
import type { ResolvedPosSession } from "./session";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: AuthenticatedUser | null;
  session?: ResolvedPosSession | null;
};

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: AuthenticatedUser | null = null;
  let session: ResolvedPosSession | null = null;

  const cookies = parseCookieHeader(opts.req.headers.cookie ?? "");
  if (cookies[POS_SESSION_COOKIE]) {
    try {
      const { resolvePosSession } = await import("./session");
      const posAuth = await resolvePosSession(opts.req);
      if (posAuth) {
        user = posAuth.user;
        session = posAuth.session;
      }
    } catch {
      user = null;
      session = null;
    }
  }

  if (!user) {
    try {
      user = await sdk.authenticateRequest(opts.req);
    } catch {
      user = null;
    }
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
    session,
  };
}
