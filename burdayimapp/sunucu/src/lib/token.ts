/**
 * Dinamik QR token'ı (TOTP benzeri).
 *
 * token = "<sessionId>.<window>.<imza>"
 *   window = floor(zaman / rotationSec)
 *   imza   = HMAC-SHA256(oturumSırrı, "<sessionId>.<window>") ilk 12 bayt, base64url
 *
 * Token veritabanında saklanmaz; sunucu, oturum sırrıyla imzayı yeniden hesaplayıp karşılaştırır.
 * Sadece şimdiki pencere ve `grace` kadar önceki pencere kabul edilir.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export function newSessionSecret() {
  return randomBytes(32).toString("hex");
}

export function windowAt(nowMs: number, rotationSec: number) {
  return Math.floor(nowMs / 1000 / rotationSec);
}

function mac(secret: string, data: string) {
  return createHmac("sha256", Buffer.from(secret, "hex")).update(data).digest();
}

export function makeToken(sessionId: string, secret: string, window: number) {
  const sig = mac(secret, `${sessionId}.${window}`).subarray(0, 12).toString("base64url");
  return `${sessionId}.${window}.${sig}`;
}

export type ParsedToken = { sessionId: string; window: number; sig: string };

export function parseToken(token: string): ParsedToken | null {
  const parts = token.trim().split(".");
  if (parts.length !== 3) return null;
  const [sessionId, w, sig] = parts;
  if (!/^[a-z0-9]{10,40}$/i.test(sessionId)) return null;
  if (!/^\d{1,12}$/.test(w)) return null;
  if (!/^[A-Za-z0-9_-]{16}$/.test(sig)) return null;
  return { sessionId, window: Number(w), sig };
}

export type TokenCheck = "ok" | "expired" | "invalid";

export function verifyToken(
  t: ParsedToken,
  secret: string,
  nowMs: number,
  rotationSec: number,
  grace: number,
): TokenCheck {
  const expected = Buffer.from(makeToken(t.sessionId, secret, t.window).split(".")[2], "base64url");
  const given = Buffer.from(t.sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return "invalid";
  const current = windowAt(nowMs, rotationSec);
  if (t.window > current) return "invalid"; // gelecekten token olamaz
  if (current - t.window > grace) return "expired";
  return "ok";
}

/** QR okutamayan öğrenciler için 6 haneli yedek kod (daha uzun pencere, kayıt "şüpheli" düşer). */
export function makeCode(sessionId: string, secret: string, codeWindow: number) {
  const d = mac(secret, `code.${sessionId}.${codeWindow}`);
  return String(d.readUInt32BE(0) % 1_000_000).padStart(6, "0");
}

export function verifyCode(code: string, sessionId: string, secret: string, nowMs: number, codeWindowSec: number) {
  const w = windowAt(nowMs, codeWindowSec);
  return [w, w - 1].some((cw) => makeCode(sessionId, secret, cw) === code);
}
