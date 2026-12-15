import { describe, expect, it } from "vitest";
import { webcrypto } from "node:crypto";
import { makeCode, makeToken, newSessionSecret, parseToken, verifyCode, verifyToken, windowAt } from "./token.js";
import { assessLocation, haversineM } from "./geo.js";
import { keyIdOf, scanMessage, verifyDeviceSignature } from "./device.js";
import { summarize } from "./attendance.js";

const SID = "cmx6bkwta0001g8xo0jej95gp";

describe("QR token", () => {
  const secret = newSessionSecret();
  const rot = 5;
  const t0 = 1_800_000_000_000;

  it("üretilen token doğrulanır", () => {
    const tok = makeToken(SID, secret, windowAt(t0, rot));
    expect(verifyToken(parseToken(tok)!, secret, t0, rot, 1)).toBe("ok");
  });
  it("bir önceki pencere kabul, daha eskisi reddedilir", () => {
    const w = windowAt(t0, rot);
    expect(verifyToken(parseToken(makeToken(SID, secret, w - 1))!, secret, t0, rot, 1)).toBe("ok");
    expect(verifyToken(parseToken(makeToken(SID, secret, w - 2))!, secret, t0, rot, 1)).toBe("expired");
  });
  it("gelecekteki pencere ve yanlış sır reddedilir", () => {
    const w = windowAt(t0, rot);
    expect(verifyToken(parseToken(makeToken(SID, secret, w + 1))!, secret, t0, rot, 1)).toBe("invalid");
    expect(verifyToken(parseToken(makeToken(SID, newSessionSecret(), w))!, secret, t0, rot, 1)).toBe("invalid");
  });
  it("başka oturumun token'ı bu oturumda geçmez", () => {
    const w = windowAt(t0, rot);
    const other = makeToken("cmx6bkwta0001g8xo0jej9zzz", secret, w).split(".")[2];
    expect(verifyToken({ sessionId: SID, window: w, sig: other }, secret, t0, rot, 1)).toBe("invalid");
  });
  it("bozuk token parse edilmez", () => {
    expect(parseToken("abc")).toBeNull();
    expect(parseToken(`${SID}.12.x`)).toBeNull();
  });
  it("6 haneli kod mevcut ve önceki pencerede geçerli", () => {
    const code = makeCode(SID, secret, windowAt(t0, 30));
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyCode(code, SID, secret, t0, 30)).toBe(true);
    expect(verifyCode(code, SID, secret, t0 + 30_000, 30)).toBe(true);
    expect(verifyCode(code, SID, secret, t0 + 60_000, 30)).toBe(false);
  });
});

describe("Konum", () => {
  const room = { lat: 39.9361, lng: 32.8298, radiusM: 75 };
  it("haversine ~ 1 derece enlem = 111 km", () => {
    expect(Math.round(haversineM({ lat: 0, lng: 0 }, { lat: 1, lng: 0 }) / 1000)).toBe(111);
  });
  it("derslik içinde: işaret yok", () => {
    expect(assessLocation(room, { lat: 39.9362, lng: 32.8299, accuracy: 15 }).flags).toEqual([]);
  });
  it("bina içi GPS sapması tolere edilir", () => {
    // ~180 m uzak ama doğruluk 150 m → şüpheli değil
    expect(assessLocation(room, { lat: 39.9377, lng: 32.8298, accuracy: 150 }).flags).toEqual([]);
  });
  it("uzak konum ve konumsuz okutma şüpheli", () => {
    expect(assessLocation(room, { lat: 41, lng: 29, accuracy: 10 }).flags).toContain("out_of_range");
    expect(assessLocation(room, null).flags).toEqual(["no_location"]);
  });
  it("derslik seçilmemişse konum kontrolü yok", () => {
    expect(assessLocation(null, null).flags).toEqual([]);
  });
});

describe("Cihaz imzası", () => {
  it("WebCrypto imzası sunucuda doğrulanır, değiştirilmiş mesaj reddedilir", async () => {
    const kp = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
    const jwk = (await webcrypto.subtle.exportKey("jwk", kp.publicKey)) as { kty: "EC"; crv: "P-256"; x: string; y: string };
    const msg = scanMessage("tok", "user1");
    const sig = Buffer.from(await webcrypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, kp.privateKey, Buffer.from(msg))).toString("base64url");
    expect(verifyDeviceSignature(jwk, msg, sig)).toBe(true);
    expect(verifyDeviceSignature(jwk, scanMessage("tok", "user2"), sig)).toBe(false);
    expect(keyIdOf(jwk)).toHaveLength(43);
  });
});

describe("Devamsızlık (saat bazlı)", () => {
  const sessions = [
    { id: "a", hours: 3 },
    { id: "b", hours: 3 },
    { id: "c", hours: 2 },
  ];
  it("katılmadığı ve reddedilen oturumlar devamsızlık sayılır; şüpheli/mazeretli sayılmaz", () => {
    const st = { a: "present", b: "rejected", c: "flagged" } as const;
    const s = summarize(sessions, (id) => st[id as keyof typeof st], 42, 30);
    expect(s).toMatchObject({ heldHours: 8, absentHours: 3, limitHours: 12, pending: 1, risk: "ok" });
  });
  it("sınır aşımı: failed", () => {
    const s = summarize([{ id: "x", hours: 13 }], () => undefined, 42, 30);
    expect(s.risk).toBe("failed");
  });
});
