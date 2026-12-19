import { CSRF_COOKIE_NAME } from "@shared/const";
import type { CookieOptions, Request, Response } from "express";

export function getSessionCookieOptions(_req: Request): CookieOptions {
  // Preview is public HTTPS in a cross-site frame even when the upstream request is HTTP.
  return { httpOnly: true, path: "/", sameSite: "none", secure: true };
}

export function getPosSessionCookieOptions(): CookieOptions {
  return { httpOnly: true, path: "/", sameSite: "none", secure: true };
}

export function getCsrfCookieOptions(): CookieOptions {
  return { httpOnly: false, path: "/", sameSite: "none", secure: true };
}

export function setCsrfCookie(res: Response, token: string, maxAge?: number): void {
  res.cookie(CSRF_COOKIE_NAME, token, {
    ...getCsrfCookieOptions(),
    ...(maxAge === undefined ? {} : { maxAge }),
  });
}

export function clearCsrfCookie(res: Response): void {
  res.clearCookie(CSRF_COOKIE_NAME, getCsrfCookieOptions());
}
