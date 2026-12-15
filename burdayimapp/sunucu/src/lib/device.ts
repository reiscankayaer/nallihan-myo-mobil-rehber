/**
 * Cihaz bağlama: öğrencinin tarayıcısı WebCrypto ile dışa aktarılamayan bir ECDSA P-256 anahtar çifti üretir.
 * Açık anahtar (JWK) sunucuya kaydedilir; her okutma isteği bu anahtarla imzalanır.
 * WebCrypto imzaları IEEE-P1363 (r||s) formatındadır.
 */
import { createHash, createPublicKey, verify } from "node:crypto";
import { z } from "zod";

export const jwkSchema = z.object({
  kty: z.literal("EC"),
  crv: z.literal("P-256"),
  x: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  y: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});
export type EcJwk = z.infer<typeof jwkSchema>;

export function keyIdOf(jwk: EcJwk) {
  return createHash("sha256").update(`${jwk.crv}.${jwk.x}.${jwk.y}`).digest("base64url");
}

export function verifyDeviceSignature(jwk: EcJwk, message: string, signatureB64url: string) {
  try {
    const key = createPublicKey({ key: { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, format: "jwk" });
    return verify("sha256", Buffer.from(message), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(signatureB64url, "base64url"));
  } catch {
    return false;
  }
}

/** İmzalanan mesaj: hem token'a hem kullanıcıya bağlı, böylece imza başka bir istekte tekrar kullanılamaz. */
export function scanMessage(payload: string, userId: string) {
  return `burdayim|${payload}|${userId}`;
}
