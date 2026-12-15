/**
 * Yük testi: ders başında N öğrencinin AYNI ANDA QR okutması (gerçek darboğaz senaryosu).
 * Kullanım (API çalışırken): pnpm --filter server loadtest [N=150] [BASE=http://localhost:3000]
 *
 * Geçici "LOAD101" dersi ve load* öğrencileri oluşturur, sonunda hepsini siler.
 * Giriş limitine takılmamak için oturum çerezleri doğrudan AUTH_SECRET ile imzalanır.
 */
import { PrismaClient } from "@prisma/client";
import { SignJWT } from "jose";
import { webcrypto } from "node:crypto";
import { makeToken, newSessionSecret, windowAt } from "../src/lib/token.js";

const N = Number(process.argv[2] ?? 150);
const BASE = process.argv[3] ?? "http://localhost:3000";
const prisma = new PrismaClient();
const key = new TextEncoder().encode(process.env.AUTH_SECRET ?? "dev-only-secret-dev-only-secret-dev-only");
const subtle = webcrypto.subtle;

const cookieFor = async (id: string, role: string) =>
  `bd_session=${await new SignJWT({ role }).setProtectedHeader({ alg: "HS256" }).setSubject(id).setIssuedAt().setExpirationTime("1h").sign(key)}`;

async function main() {
  const instructor = await prisma.user.findFirstOrThrow({ where: { role: "instructor" } });
  const course = await prisma.course.create({
    data: { code: "LOAD101", name: "Yük Testi", term: `load-${Date.now()}`, instructorId: instructor.id },
  });
  const room = await prisma.classroom.findFirst();
  // Derslikte koordinat yoksa (lat/lng null) konum hiç gönderilmez; sunucu location alanını null kabul eder.
  const coords = room && room.lat != null && room.lng != null ? { lat: room.lat, lng: room.lng } : null;
  console.log(coords ? "Derslik koordinatı var, konum gönderilecek." : "Derslik koordinatı yok, konum gönderilmeyecek.");
  console.log(`${N} öğrenci hazırlanıyor…`);
  const students = [];
  for (let i = 0; i < N; i++) {
    const no = String(99_000_000 + i);
    const u = await prisma.user.upsert({
      where: { email: `load${i}@ogrenci.ankara.edu.tr` },
      update: {},
      create: { fullName: `Yük Öğrenci ${i}`, email: `load${i}@ogrenci.ankara.edu.tr`, passwordHash: "x", studentNo: no },
    });
    students.push(u);
  }
  await prisma.enrollment.createMany({ data: students.map((s) => ({ courseId: course.id, studentNo: s.studentNo! })) });

  // Her öğrenci için cihaz anahtarı + kayıt (HTTP)
  const prepared = await Promise.all(
    students.map(async (s) => {
      const cookie = await cookieFor(s.id, "student");
      const kp = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
      const jwk = await subtle.exportKey("jwk", kp.publicKey);
      const r = await fetch(`${BASE}/api/devices/register`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ publicKey: { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, label: "loadtest" }),
      });
      const { device } = (await r.json()) as { device: { keyId: string } };
      return { s, cookie, kp, keyId: device.keyId };
    }),
  );

  const session = await prisma.attendanceSession.create({
    data: { courseId: course.id, classroomId: room?.id ?? null, hours: 2, secret: newSessionSecret() },
  });
  const token = makeToken(session.id, session.secret, windowAt(Date.now(), session.rotationSec));
  const sigs = await Promise.all(
    prepared.map(async (p) =>
      Buffer.from(await subtle.sign({ name: "ECDSA", hash: "SHA-256" }, p.kp.privateKey, new TextEncoder().encode(`burdayim|${token}|${p.s.id}`))).toString("base64url"),
    ),
  );

  console.log(`${N} eş zamanlı okutma gönderiliyor…`);
  const t0 = performance.now();
  const results = await Promise.all(
    prepared.map(async (p, i) => {
      const start = performance.now();
      const r = await fetch(`${BASE}/api/scan`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: p.cookie },
        body: JSON.stringify({
          token,
          deviceKeyId: p.keyId,
          signature: sigs[i],
          // Koordinat yoksa null gider; sunucu bu durumda konum kontrolünü atlar (scan.ts: locationSchema nullish).
          location: coords ? { ...coords, accuracy: 20 } : null,
        }),
      });
      const body = (await r.json()) as { result: string; reason?: string };
      return { ms: performance.now() - start, status: r.status, result: body.result, reason: body.reason };
    }),
  );
  const total = performance.now() - t0;
  const lat = results.map((r) => r.ms).sort((a, b) => a - b);
  const pct = (p: number) => lat[Math.min(lat.length - 1, Math.floor((p / 100) * lat.length))].toFixed(0);
  const byResult = results.reduce<Record<string, number>>((acc, r) => ((acc[r.result ?? r.status] = (acc[r.result ?? r.status] ?? 0) + 1), acc), {});
  const recordCount = await prisma.attendanceRecord.count({ where: { sessionId: session.id } });

  console.log("\n=== Sonuç ===");
  console.log(`Toplam süre      : ${total.toFixed(0)} ms (${N} istek)`);
  console.log(`Gecikme p50/p95  : ${pct(50)} / ${pct(95)} ms, en fazla ${lat[lat.length - 1].toFixed(0)} ms`);
  console.log(`Sonuçlar         : ${JSON.stringify(byResult)}`);
  console.log(`DB'deki kayıt    : ${recordCount} (beklenen ${N})`);
  const reasons = results.filter((r) => r.reason).map((r) => r.reason);
  if (reasons.length) console.log(`Red sebepleri    : ${[...new Set(reasons)].join(", ")}`);

  // Temizlik
  await prisma.course.delete({ where: { id: course.id } });
  await prisma.user.deleteMany({ where: { email: { startsWith: "load" }, studentNo: { startsWith: "99" } } });
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
