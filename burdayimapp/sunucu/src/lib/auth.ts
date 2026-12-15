import type { NextFunction, Request, Response } from "express";
import { SignJWT, jwtVerify } from "jose";
import { config } from "./config.js";

export const COOKIE = "bd_session";
const key = new TextEncoder().encode(config.authSecret);
const MAX_AGE_SEC = 60 * 60 * 24 * 14;

export type Role = "student" | "instructor" | "admin";
export type AuthUser = { id: string; role: Role };

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function signToken(user: AuthUser) {
  return new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SEC}s`)
    .sign(key);
}

/** Mobil uygulama "X-Client: mobile" gönderir: çerez yerine token döner (SecureStore'da saklanır). */
export const isMobileClient = (req: Request) => req.get("x-client") === "mobile";

/** Web: httpOnly çerez. Mobil: yanıt gövdesinde dönecek Bearer token. */
export async function issueSession(req: Request, res: Response, user: AuthUser): Promise<string | undefined> {
  if (isMobileClient(req)) return signToken(user);
  await setSessionCookie(req, res, user);
  return undefined;
}

export async function setSessionCookie(req: Request, res: Response, user: AuthUser) {
  const jwt = await signToken(user);
  const isSecure = req.secure || !!config.publicUrl?.startsWith("https");
  res.cookie(COOKIE, jwt, {
    httpOnly: true,
    sameSite: isSecure ? "none" : "lax",
    secure: isSecure,
    maxAge: MAX_AGE_SEC * 1000,
    path: "/",
  });
}

export function clearSessionCookie(res: Response) {
  const isSecure = !!config.publicUrl?.startsWith("https");
  res.clearCookie(COOKIE, {
    path: "/",
    httpOnly: true,
    sameSite: isSecure ? "none" : "lax",
    secure: isSecure,
  });
}

export async function readUser(req: Request): Promise<AuthUser | null> {
  const bearer = req.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  const token = bearer ?? req.cookies?.[COOKIE];
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    return { id: payload.sub, role: payload.role as Role };
  } catch {
    return null;
  }
}

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

/** Oturum zorunlu; `roles` verilirse rol kontrolü yapar (admin her yere erişebilir). */
export function requireAuth(...roles: Role[]) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const user = await readUser(req);
    if (!user) return next(new HttpError(401, "Giriş yapmanız gerekiyor."));
    if (roles.length && !roles.includes(user.role) && user.role !== "admin") {
      return next(new HttpError(403, "Bu işlem için yetkiniz yok."));
    }
    req.user = user;
    next();
  };
}
