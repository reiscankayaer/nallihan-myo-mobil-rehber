/**
 * ============================================================================
 *  sessions.ts — YOKLAMA OTURUMU API'si (sunucu tarafı)
 * ============================================================================
 *  Bu dosya, hocanın "yoklama oturumu" ile ilgili bütün sunucu işlemlerini
 *  tanımlar. sunucu/src/index.ts içinde şu adrese bağlanır:
 *      app.use("/api/sessions", sessionsRouter)
 *  Yani aşağıdaki her yol (ör. "/:id/end") aslında "/api/sessions/:id/end" olur.
 *
 *  Kimler çağırabilir? Sadece giriş yapmış HOCA (ve yönetici/admin).
 *  Ayrıca her oturum işleminde "bu oturum gerçekten bu hocanın mı?" kontrol edilir.
 *
 *  Bu dosya ne yapar?
 *   1. POST   /api/sessions                       → Yoklama oturumu başlatır.
 *   2. GET    /api/sessions/:id                   → Oturum bilgisi + katılanlar + eksikler.
 *   3. GET    /api/sessions/:id/stream            → Canlı akış (SSE): her 5 sn'de yeni QR,
 *                                                   yeni gelen öğrenciler, oturum bitti haberi.
 *   4. POST   /api/sessions/:id/end               → Oturumu kapatır.
 *   5. POST   /api/sessions/:id/records           → Hoca öğrenciyi elle ekler (manuel/mazeretli).
 *   6. PATCH  /api/sessions/:id/records/:recordId → Şüpheli kaydı onayla / reddet.
 *   7. DELETE /api/sessions/:id/records/:recordId → Kaydı siler.
 *   8. GET    /api/sessions/:id/attempts          → Denetim günlüğü (tüm okutma denemeleri).
 * ============================================================================
 */

// ── 1. İÇE AKTARMALAR (IMPORTS) ──
// Express (web sunucusu), zod (gelen veriyi doğrulama), Prisma (veritabanı)
// ve projenin kendi yardımcıları: token üretimi, canlı olay yayını, ders programı.
import { Router, type Request } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/db.js";
import { config } from "../lib/config.js";
import { HttpError, requireAuth } from "../lib/auth.js";
import { makeCode, makeToken, newSessionSecret, windowAt } from "../lib/token.js";
import { publish, subscribe } from "../lib/events.js";
import { ownCourse } from "./courses.js";
import { currentBlock } from "../lib/schedule.js";

// ── 2. ROUTER OLUŞTURMA VE YETKİ KONTROLÜ ──
// Bu router'daki TÜM yollar için önce "giriş yapmış mı ve hoca mı?" kontrolü çalışır.
// (requireAuth, admin rolündeki kullanıcıları da geçirir.) Öğrenci buraya erişemez.
export const sessionsRouter = Router();
sessionsRouter.use(requireAuth("instructor"));

// ── 3. YARDIMCI FONKSİYONLAR ──
// 3a. ownSession: Oturumu veritabanından bulur ve "bu oturum bu hocaya mı ait?" diye bakar.
//     Bulunamazsa 404, başka hocanınsa 403 hatası verir. Her uç nokta bunu ilk iş çağırır.
async function ownSession(id: string, req: Request) {
  const session = await prisma.attendanceSession.findUnique({ where: { id }, include: { course: true, classroom: true } });
  if (!session) throw new HttpError(404, "Oturum bulunamadı.");
  if (req.user!.role !== "admin" && session.course.instructorId !== req.user!.id) throw new HttpError(403, "Bu oturum size ait değil.");
  return session;
}

// 3b. recordInclude: Bir yoklama kaydı okunurken yanında öğrencinin ve cihazın
//     hangi bilgilerinin de getirileceğini belirler (sadece gereken alanlar).
export const recordInclude = {
  student: { select: { id: true, fullName: true, studentNo: true } },
  device: { select: { id: true, label: true, status: true, note: true } },
} satisfies Prisma.AttendanceRecordInclude;

type RecordWithRels = Prisma.AttendanceRecordGetPayload<{ include: typeof recordInclude }>;

// 3c. publicRecord: Veritabanı kaydını, web sitesine gönderilecek sade bir nesneye çevirir.
//     Böylece istemciye sadece göstermek istediğimiz alanlar gider.
export function publicRecord(r: RecordWithRels) {
  return {
    id: r.id,
    status: r.status,
    method: r.method,
    distanceM: r.distanceM,
    accuracyM: r.accuracyM,
    flagReasons: r.flagReasons,
    createdAt: r.createdAt,
    decidedAt: r.decidedAt,
    student: r.student,
    device: r.device,
  };
}

// 3d. watchSession: Oturumun kayıtlarını 1,5 saniyede bir okur, yalnız değişenleri canlı ekrana yollar.
const WATCH_MS = 1500;
const STREAM_LIMIT_MS = 270_000;
function watchSession(sessionId: string, send: (event: string, data: unknown) => void, close: () => void) {
  const seen = new Map<string, string>();
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  const until = Date.now() + STREAM_LIMIT_MS;
  const look = async () => {
    try {
      const [session, records] = await Promise.all([
        prisma.attendanceSession.findUnique({ where: { id: sessionId }, select: { endedAt: true } }),
        prisma.attendanceRecord.findMany({ where: { sessionId }, include: recordInclude, orderBy: { createdAt: "asc" } }),
      ]);
      if (stopped) return;
      const ids = new Set(records.map((r) => r.id));
      for (const r of records) {
        const data = publicRecord(r);
        const signature = JSON.stringify(data);
        if (seen.get(r.id) === signature) continue;
        seen.set(r.id, signature);
        send("record", data);
      }
      for (const id of [...seen.keys()].filter((x) => !ids.has(x))) {
        seen.delete(id);
        send("removed", { id });
      }
      if (!session || session.endedAt) {
        send("ended", { endedAt: session?.endedAt ?? new Date() });
        return close();
      }
    } catch (e) {
      console.error("Canlı akış okunamadı:", (e as Error).message); // bir sonraki turda tekrar denenir
    }
    if (stopped) return;
    if (Date.now() > until) return close();
    timer = setTimeout(look, WATCH_MS);
  };
  void look();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}

// ── 4. OTURUM BAŞLAT — POST /api/sessions (sadece dersin hocası) ──
/** Oturum başlat (ders başına tek aktif oturum). */
sessionsRouter.post("/", async (req, res) => {
  // 4a. Gelen isteği doğrula: ders kimliği zorunlu; derslik ve ders saati (1–8) isteğe bağlı.
  const body = z
    .object({
      courseId: z.string(),
      classroomId: z.string().nullish(),
      hours: z.coerce.number().int().min(1).max(8).optional(),
    })
    .parse(req.body);
  const course = await ownCourse(body.courseId, req.user!);
  // Derslik/saat verilmezse ders programındaki şu anki bloktan alınır
  const block = currentBlock(await prisma.courseSchedule.findMany({ where: { courseId: course.id } }));
  // 4b. Bu derste zaten açık bir oturum varsa yenisini açma, mevcut olanı geri döndür.
  const active = await prisma.attendanceSession.findFirst({ where: { courseId: course.id, endedAt: null } });
  if (active) return res.json({ session: { id: active.id }, existing: true });

  // 4c. Yeni oturumu veritabanına kaydet. Her oturuma rastgele bir GİZLİ ANAHTAR (secret)
  //     verilir; QR kodları bu anahtarla imzalanır, böylece sahte QR üretilemez.
  const session = await prisma.attendanceSession.create({
    data: {
      courseId: course.id,
      classroomId: body.classroomId === undefined ? (block?.classroomId ?? null) : body.classroomId || null,
      hours: body.hours ?? block?.hours ?? 1,
      secret: newSessionSecret(),
      // rotationSec: QR'ın kaç saniyede bir değişeceği (varsayılan 5)
      rotationSec: config.qrRotationSec,
    },
  });
  res.status(201).json({ session: { id: session.id } });
});

// ── 5. OTURUM DETAYI — GET /api/sessions/:id (sadece oturumun hocası) ──
// Projeksiyon sayfası ilk açıldığında bunu çağırır: oturum bilgisi, katılanlar ve eksikler.
sessionsRouter.get("/:id", async (req, res) => {
  const session = await ownSession(String(req.params.id), req);
  // 5a. Yoklama kayıtlarını ve derse kayıtlı öğrenci listesini AYNI ANDA (paralel) çek.
  const [records, enrollments] = await Promise.all([
    prisma.attendanceRecord.findMany({ where: { sessionId: session.id }, include: recordInclude, orderBy: { createdAt: "desc" } }),
    prisma.enrollment.findMany({ where: { courseId: session.courseId }, orderBy: { studentNo: "asc" } }),
  ]);
  // 5b. Katılanların numaralarını bir kümeye koy; kayıtlı olup bu kümede olmayanlar "eksik"tir.
  const presentNos = new Set(records.map((r) => r.student.studentNo));
  // 5c. Gizli anahtarı (secret) cevaptan ÇIKAR — tarayıcıya asla gönderilmemeli.
  const { secret: _secret, ...s } = session;
  res.json({
    session: s,
    records: records.map(publicRecord),
    enrolledCount: enrollments.length,
    missing: enrollments.filter((e) => !presentNos.has(e.studentNo)).map((e) => ({ studentNo: e.studentNo, fullName: e.fullName })),
  });
});

// ── 6. CANLI AKIŞ (SSE) — GET /api/sessions/:id/stream (sadece oturumun hocası) ──
// Bağlantı açık kalır; sunucu, sayfa yenilenmeden tarayıcıya sürekli mesaj gönderir.
/**
 * Hocanın projeksiyon ekranı için canlı akış (Server-Sent Events):
 *  - "token": her pencerede yeni QR token + 6 haneli yedek kod
 *  - "record": yeni/değişen yoklama kaydı
 *  - "ended": oturum kapandı
 */
sessionsRouter.get("/:id/stream", async (req, res) => {
  const session = await ownSession(String(req.params.id), req);
  // 6a. Tarayıcıya "bu bir olay akışıdır, bağlantıyı kapatma, önbelleğe alma" de.
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  // 6b. send: Bir olayı SSE formatında ("event: ad / data: JSON") tarayıcıya yazar.
  const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  // Bağlantı koparsa tarayıcı 0,5 saniye sonra kendiliğinden yeniden bağlansın
  res.write("retry: 500\n\n");

  // 6c. Oturum zaten kapanmışsa sadece "ended" gönder ve bağlantıyı bitir.
  if (session.endedAt) {
    send("ended", { endedAt: session.endedAt });
    return res.end();
  }

  // 6d. QR ÜRETİCİ (tick): Zamanı "pencerelere" böler (5 sn = 1 pencere).
  //     Yeni bir pencereye geçildiyse yeni imzalı token + 6 haneli kod üretip gönderir.
  //     Aynı pencerede ise hiçbir şey yapmaz (lastWindow karşılaştırması).
  const baseUrl = config.publicUrl ?? `${req.protocol}://${req.get("host")}`;
  let lastWindow = -1;
  const tick = () => {
    const now = Date.now();
    const w = windowAt(now, session.rotationSec);
    if (w === lastWindow) return;
    lastWindow = w;
    const token = makeToken(session.id, session.secret, w);
    send("token", {
      token,
      // url: QR'ın içine yazılan adres; code: kamerası olmayan öğrenci için 6 haneli kod (30 sn geçerli)
      url: `${baseUrl}/s/${token}`,
      code: makeCode(session.id, session.secret, windowAt(now, config.codeWindowSec)),
      rotationSec: session.rotationSec,
      // nextAt: bir sonraki QR'ın geleceği an (geri sayım çubuğu için); serverNow: sunucu saati (saat farkı düzeltmesi için)
      nextAt: (w + 1) * session.rotationSec * 1000,
      serverNow: now,
    });
  };
  // 6e. Zamanlayıcılar: tick'i hemen ve her 250 ms'de bir çalıştır (pencere değişimini kaçırmamak için);
  //     her 15 sn'de bir "ping" gönder (bağlantı boşta kalıp kopmasın diye);
  //     öğrenci okuttuğunda başka dosyalardan yayınlanan olaylara (record, ended…) abone ol.
  tick();
  const timer = setInterval(tick, 250);
  const heartbeat = setInterval(() => res.write(": ping\n\n"), 15_000);
  const unsubscribe = subscribe(session.id, (event, data) => send(event, data));

  // 6f. Vercel'de okutma isteği başka bir kopyaya düşebilir; olay bu bağlantıya ulaşmaz. Bu yüzden kayıtlar
  //     veritabanından izlenir. Bağlantı süresi dolmadan kapatılır, tarayıcı yarım saniyede yeniden bağlanır.
  const stopWatching = config.serverless ? watchSession(session.id, send, () => res.end()) : () => {};

  // 6g. Hoca sayfayı kapatınca zamanlayıcıları durdur ve aboneliği iptal et (bellek sızıntısı olmasın).
  res.on("close", () => {
    clearInterval(timer);
    clearInterval(heartbeat);
    unsubscribe();
    stopWatching();
  });
});

// ── 7. OTURUMU BİTİR — POST /api/sessions/:id/end (sadece oturumun hocası) ──
// Bitiş zamanını kaydeder ve açık ekranlara "ended" olayını yayınlar. Sonrasında okutma yapılamaz.
sessionsRouter.post("/:id/end", async (req, res) => {
  const session = await ownSession(String(req.params.id), req);
  if (!session.endedAt) {
    const updated = await prisma.attendanceSession.update({ where: { id: session.id }, data: { endedAt: new Date() } });
    publish(session.id, "ended", { endedAt: updated.endedAt });
  }
  res.json({ ok: true });
});

// ── 8. MANUEL EKLEME — POST /api/sessions/:id/records (sadece oturumun hocası) ──
/** Hoca tarafından manuel ekleme (telefonu olmayan öğrenci vb.). */
sessionsRouter.post("/:id/records", async (req, res) => {
  const session = await ownSession(String(req.params.id), req);
  // 8a. Öğrenci numarasını ve durumu ("manual" = katıldı, "excused" = mazeretli) doğrula.
  const body = z.object({ studentNo: z.string().trim(), status: z.enum(["manual", "excused"]).default("manual") }).parse(req.body);
  // 8b. Öğrenci bu derse kayıtlı mı ve sisteme üye olmuş mu? Değilse anlaşılır hata ver.
  const enrolled = await prisma.enrollment.findUnique({ where: { courseId_studentNo: { courseId: session.courseId, studentNo: body.studentNo } } });
  if (!enrolled) throw new HttpError(400, "Bu öğrenci derse kayıtlı değil.");
  const student = await prisma.user.findUnique({ where: { studentNo: body.studentNo } });
  if (!student) throw new HttpError(400, "Öğrenci henüz sisteme kayıt olmamış; yoklaması rapora manuel işlenmeli.");

  // 8c. upsert = "varsa güncelle, yoksa oluştur". Kararı veren hoca ve zaman da kaydedilir.
  const record = await prisma.attendanceRecord.upsert({
    where: { sessionId_studentId: { sessionId: session.id, studentId: student.id } },
    create: { sessionId: session.id, studentId: student.id, status: body.status, method: "manual", decidedById: req.user!.id, decidedAt: new Date() },
    update: { status: body.status, decidedById: req.user!.id, decidedAt: new Date() },
    include: recordInclude,
  });
  // 8d. Canlı ekrana "record" olayını yayınla; isim anında listede görünür.
  publish(session.id, "record", publicRecord(record));
  res.status(201).json({ record: publicRecord(record) });
});

// ── 9. KAYIT KARARI — PATCH /api/sessions/:id/records/:recordId (sadece oturumun hocası) ──
/** Şüpheli kaydı onayla / reddet / mazeretli say. */
sessionsRouter.patch("/:id/records/:recordId", async (req, res) => {
  const session = await ownSession(String(req.params.id), req);
  // 9a. Yeni durumu ve "cihazı da onayla" seçeneğini doğrula; kaydın bu oturuma ait olduğunu kontrol et.
  const body = z
    .object({ status: z.enum(["present", "rejected", "excused", "manual"]), approveDevice: z.boolean().optional() })
    .parse(req.body);
  const existing = await prisma.attendanceRecord.findFirst({ where: { id: String(req.params.recordId), sessionId: session.id } });
  if (!existing) throw new HttpError(404, "Kayıt bulunamadı.");

  // 9b. "Onayla + cihazı tanı" seçildiyse öğrencinin yeni telefonu güvenilir (active) yapılır;
  //     bir dahaki sefere bu cihazdan gelen okutma şüpheli sayılmaz.
  if (body.approveDevice && existing.deviceId) {
    await prisma.device.update({ where: { id: existing.deviceId }, data: { status: "active" } });
  }
  // 9c. Kaydın durumunu güncelle, kararı vereni ve zamanı yaz, canlı ekrana yayınla.
  const record = await prisma.attendanceRecord.update({
    where: { id: existing.id },
    data: { status: body.status, decidedById: req.user!.id, decidedAt: new Date() },
    include: recordInclude,
  });
  publish(session.id, "record", publicRecord(record));
  res.json({ record: publicRecord(record) });
});

// ── 10. KAYDI SİL — DELETE /api/sessions/:id/records/:recordId (sadece oturumun hocası) ──
// Kaydı tamamen siler ve canlı ekrana "removed" olayını gönderir (ekran listeyi yeniden yükler).
sessionsRouter.delete("/:id/records/:recordId", async (req, res) => {
  const session = await ownSession(String(req.params.id), req);
  await prisma.attendanceRecord.deleteMany({ where: { id: String(req.params.recordId), sessionId: session.id } });
  publish(session.id, "removed", { id: String(req.params.recordId) });
  res.json({ ok: true });
});

// ── 11. DENETİM GÜNLÜĞÜ — GET /api/sessions/:id/attempts (sadece oturumun hocası) ──
// Başarılı/başarısız tüm okutma denemelerini (en yeni önce, en fazla 500) öğrenci ve cihaz bilgisiyle döndürür.
/** Denetim günlüğü: tüm okutma denemeleri ve red sebepleri. */
sessionsRouter.get("/:id/attempts", async (req, res) => {
  const session = await ownSession(String(req.params.id), req);
  const attempts = await prisma.scanAttempt.findMany({
    where: { sessionId: session.id },
    orderBy: { createdAt: "desc" },
    take: 500,
    include: { student: { select: { fullName: true, studentNo: true } }, device: { select: { label: true, status: true } } },
  });
  res.json({ attempts });
});
