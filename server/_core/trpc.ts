import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG, CSRF_COOKIE_NAME, COOKIE_NAME } from "@shared/const";
import { initTRPC, TRPCError } from "@trpc/server";
import { parse as parseCookieHeader } from "cookie";
import superjson from "superjson";
import type { TrpcContext } from "./context";
import { ENV } from "./env";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

function allowedOriginsFor(ctx: TrpcContext): string[] {
  if (ENV.allowedOrigins.length > 0) return ENV.allowedOrigins;
  const headers = ctx.req.headers;
  const forwardedProto = typeof headers["x-forwarded-proto"] === "string"
    ? headers["x-forwarded-proto"].split(",")[0].trim()
    : undefined;
  const proto = forwardedProto || ctx.req.protocol || "https";
  const host = typeof headers["x-forwarded-host"] === "string"
    ? headers["x-forwarded-host"].split(",")[0].trim()
    : headers.host;
  return host ? [`${proto}://${host}`] : [];
}

const securityMiddleware = t.middleware(async opts => {
  const { ctx, next, type } = opts;
  const origin = ctx.req.headers.origin;
  if (typeof origin === "string") {
    const allowed = allowedOriginsFor(ctx);
    if (allowed.length > 0 && !allowed.includes(origin)) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Invalid origin" });
    }
  }

  const cookies = parseCookieHeader(ctx.req.headers.cookie ?? "");
  const hasCookieSession = Boolean(ctx.session || cookies[COOKIE_NAME]);
  if (type === "mutation" && hasCookieSession) {
    const headerToken = ctx.req.headers["x-csrf-token"];
    const cookieToken = cookies[CSRF_COOKIE_NAME];
    if (typeof headerToken !== "string" || !cookieToken || headerToken !== cookieToken) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Invalid CSRF token" });
    }
  }

  return next();
});

export const router = t.router;
export const publicProcedure = t.procedure.use(securityMiddleware);

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = publicProcedure.use(requireUser);

export const adminProcedure = publicProcedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== "admin") {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);
