/**
 * ─────────────────────────────────────────────────────────────────────────────
 * DOSYA: sunucu/src/routes/scan.ts — YOKLAMA OKUTMA API'si (güvenlik kontrollerinin kalbi)
 * ─────────────────────────────────────────────────────────────────────────────
 * Bu dosya, öğrencinin telefonundan gelen "yoklama ver" isteklerini karşılar ve
 * yoklamanın kabul edilip edilmeyeceğine karar verir.
 *
 * ADRESLER (sunucu/src/index.ts içinde app.use("/api/scan", scanRouter) ile bağlanır):
 *   POST /api/scan           → QR kod okutularak yoklama verme
 *   POST /api/scan/code      → 6 haneli kod girilerek yoklama verme
 *   POST /api/scan/location  → Konum geç gelirse sonradan konum gönderme
 *
 * NE YAPAR?
 *   1. Sadece "öğrenci" rolündeki giriş yapmış kullanıcıları kabul eder ve dakikada
 *      en fazla 20 deneme izni verir (kaba kuvvet / deneme-yanılma saldırısına karşı).
 *   2. Gelen veriyi (token, kod, cihaz imzası, konum) zod ile doğrular.
 *   3. Sırayla güvenlik kontrollerini yapar: oturum var mı, QR/kod geçerli mi, oturum açık mı,
 *      süre dolmuş mu, öğrenci derse kayıtlı mı, cihaz tanınıyor mu, imza doğru mu,
 *      cihaz başkasıyla paylaşılıyor mu, öğrenci derslikte mi?
 *   4. Sonuç üç şekilde olabilir:
 *        - "rejected" (reddedildi): yoklama hiç kaydedilmez,
 *        - "flagged"  (şüpheli): kaydedilir ama hoca onayı bekler,
 *        - "present"  (katıldı): her şey temiz, yoklama alındı.
 *   5. Her denemeyi (başarılı/başarısız) scanAttempt tablosuna kaydeder (denetim izi).
 *   6. Hocanın canlı ekranına yeni kaydı anında gönderir (publish).
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ── 1. İÇE AKTARMALAR (IMPORTS) ──
// Express (web sunucusu), zod (veri doğrulama), rate-limit (deneme sınırı),
// Prisma (veritabanı) ve projenin kendi yardımcı modülleri (token, cihaz imzası, konum).
import { Router, type Request } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/db.js";
import { config } from "../lib/config.js";
import { requireAuth } from "../lib/auth.js";
import { parseToken, verifyCode, verifyToken } from "../lib/token.js";
import { scanMessage, verifyDeviceSignature, type EcJwk } from "../lib/device.js";
import { assessLocation, type Location } from "../lib/geo.js";
import { publish } from "../lib/events.js";
import { publicRecord, recordInclude } from "./sessions.js";

// ── 2. ROUTER VE ORTAK KORUMALAR ──
// 2a. Bu router'daki tüm adresler sadece giriş yapmış ÖĞRENCİLERE açıktır.
export const scanRouter = Router();
scanRouter.use(requireAuth("student"));
// 2b. Deneme sınırı: her öğrenci dakikada en fazla 20 istek atabilir.
//     Böylece 6 haneli kodu tahmin ederek deneme-yanılma yapılamaz.
scanRouter.use(
  rateLimit({
    windowMs: 60_000,
    limit: 20,
    keyGenerator: (req) => req.user!.id,
    message: { error: "Çok fazla deneme yaptınız, bir dakika sonra tekrar deneyin." },
    standardHeaders: true,
    legacyHeaders: false,
  }),
);

// ── 3. GİRİŞ VERİSİ ŞEMALARI (zod ile doğrulama) ──
// 3a. Konum: enlem -90..90, boylam -180..180, doğruluk 0..100 km arası olmalı.
//     Saçma değerler gelirse istek hiç işlenmez.
const baseLocation = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(100_000),
});
// 3b. Konum gönderilmeyebilir (izin verilmemiş olabilir), bu yüzden boş olabilir.
const locationSchema = baseLocation.nullish();

// 3c. Cihaz kanıtı: cihaz anahtarının kimliği + imza + konum (hepsi isteğe bağlı).
const deviceProofSchema = {
  deviceKeyId: z.string().max(100).optional(),
  signature: z.string().max(200).optional(),
  location: locationSchema,
};

// ── 4. KULLANICIYA GÖSTERİLEN MESAJLAR ──
// 4a. RED sebepleri → öğrencinin ekranında görünecek Türkçe açıklamalar.
export const REJECT_MESSAGES: Record<string, string> = {
  invalid_token: "Geçersiz QR kod.",
  expired: "Kodun süresi doldu. Ekrandaki güncel QR kodu okutun.",
  invalid_code: "Kod hatalı veya süresi dolmuş.",
  session_closed: "Bu yoklama oturumu kapanmış.",
  session_not_found: "Yoklama oturumu bulunamadı.",
  not_enrolled: "Bu derse kayıtlı görünmüyorsunuz. Hocanızla iletişime geçin.",
  no_student_no: "Hesabınızda öğrenci numarası yok.",
  device_unknown: "Cihazınız tanınmadı. Sayfayı yenileyip tekrar deneyin.",
  device_revoked: "Bu cihaz hesabınız için engellenmiş. Hocanızla iletişime geçin.",
  bad_signature: "Cihaz doğrulaması başarısız.",
  shared_device: "Bu cihazdan bu derste başka bir öğrenci yoklama verdi. Her öğrenci kendi cihazını kullanmalı.",
  no_active_session: "Derslerinizde şu an açık bir yoklama yok.",
};

// 4b. ŞÜPHE (flag) sebepleri → yoklama alınır ama hoca onayına düşer; bunlar etiket olarak görünür.
export const FLAG_LABELS: Record<string, string> = {
  no_location: "Konum alınamadı",
  low_accuracy: "Konum doğruluğu düşük",
  out_of_range: "Derslik dışında görünüyor",
  new_device: "Yeni / onaysız cihaz",
  no_device: "Cihaz doğrulaması yok",
  code_entry: "Kod ile giriş",
};

// ── 5. ORTAK VERİ TİPİ ──
// QR ile de kodla da gelse, iki uç nokta da veriyi bu ortak biçime çevirip processScan'e verir.
// check: token/kod ön kontrolünün sonucu ("ok" geçerli, "expired" süresi dolmuş, "invalid" sahte/hatalı).
type ScanInput = {
  sessionId: string;
  method: "qr" | "code";
  check: "ok" | "expired" | "invalid";
  signedPayload: string;
  deviceKeyId?: string;
  signature?: string;
  location?: Location | null;
};

// ── 6. DENEME KAYDI (denetim izi) ──
// Her okutma denemesi (başarılı, şüpheli veya reddedilen) IP ve tarayıcı bilgisiyle saklanır.
// Böylece hoca/yönetici sonradan "kim, ne zaman, hangi cihazdan denedi" görebilir.
async function logAttempt(req: Request, data: { sessionId: string | null; deviceId?: string | null; result: "ok" | "flagged" | "rejected"; reason: string }) {
  await prisma.scanAttempt.create({
    data: {
      sessionId: data.sessionId,
      studentId: req.user!.id,
      deviceId: data.deviceId ?? null,
      result: data.result,
      reason: data.reason,
      ip: req.ip ?? null,
      userAgent: req.get("user-agent")?.slice(0, 300) ?? null,
    },
  });
}

// ── 7. ANA İŞLEM: processScan — GÜVENLİK KONTROLLERİ SIRAYLA BURADA ──
// QR ve kod uç noktalarının ikisi de buraya gelir. Kontroller sırayla yapılır;
// herhangi biri başarısız olursa "reject" ile hemen reddedilir ve sonraki kontrollere geçilmez.
async function processScan(req: Request, input: ScanInput) {
  const userId = req.user!.id;
  // 7a. Yardımcı "reject" fonksiyonu: denemeyi "rejected" olarak kaydeder ve
  //     öğrenciye gösterilecek Türkçe mesajı döndürür.
  const reject = async (reason: string, sessionId: string | null = input.sessionId, deviceId: string | null = null) => {
    // Var olmayan oturum id'si FK hatası vermesin
    const sid = reason === "session_not_found" ? null : sessionId;
    await logAttempt(req, { sessionId: sid, deviceId, result: "rejected", reason });
    return { result: "rejected" as const, reason, message: REJECT_MESSAGES[reason] ?? "Yoklama alınamadı." };
  };

  // 7b. Yoklama oturumunu dersliği ve ders bilgisiyle birlikte veritabanından getir.
  const session = await prisma.attendanceSession.findUnique({
    where: { id: input.sessionId },
    include: { classroom: true, course: { select: { id: true, code: true, name: true } } },
  });
  // 1. KONTROL: Oturum var mı? Yoksa → RED (session_not_found).
  if (!session) return reject("session_not_found");
  // 2. KONTROL: QR token / kod geçerli mi (imzası doğru mu)? Sahteyse → RED (invalid_code / invalid_token).
  if (input.check === "invalid") return reject(input.method === "code" ? "invalid_code" : "invalid_token");
  // 3. KONTROL: Oturum hâlâ açık mı? Hoca bitirdiyse → RED (session_closed).
  if (session.endedAt) return reject("session_closed");
  // 4. KONTROL: QR kodun süresi dolmuş mu? (QR her 5 sn'de değişir; eski fotoğraf işe yaramaz) → RED (expired).
  if (input.check === "expired") return reject("expired");

  // 5. KONTROL: Öğrencinin hesabında öğrenci numarası var mı? Yoksa → RED (no_student_no).
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.studentNo) return reject("no_student_no");
  // 6. KONTROL: Öğrenci bu derse kayıtlı mı? Değilse → RED (not_enrolled).
  const enrolled = await prisma.enrollment.findUnique({
    where: { courseId_studentNo: { courseId: session.courseId, studentNo: user.studentNo } },
  });
  if (!enrolled) return reject("not_enrolled");

  // 7c. Buradan sonra "kesin red" yerine "şüphe" (flag) listesi tutulur.
  //     Listede en az bir sebep varsa yoklama hoca onayına düşer.
  const flags: string[] = [];
  let deviceId: string | null = null;

  // 7d. CİHAZ KONTROLLERİ — telefon, dışa aktarılamayan gizli anahtarıyla isteği imzaladıysa:
  if (input.deviceKeyId && input.signature) {
    // 7. KONTROL: Bu cihaz anahtarı bu öğrenciye kayıtlı mı? Değilse → RED (device_unknown).
    const device = await prisma.device.findUnique({ where: { userId_keyId: { userId, keyId: input.deviceKeyId } } });
    if (!device) return reject("device_unknown");
    deviceId = device.id;
    // 8. KONTROL: Cihaz hoca tarafından engellenmiş mi? → RED (device_revoked).
    if (device.status === "revoked") return reject("device_revoked", session.id, deviceId);
    // 9. KONTROL: İmza, kayıtlı açık anahtarla doğrulanıyor mu? (Sahte/kopya istek mi?) → RED (bad_signature).
    if (!verifyDeviceSignature(device.publicKey as EcJwk, scanMessage(input.signedPayload, userId), input.signature)) {
      return reject("bad_signature", session.id, deviceId);
    }
    // 10. KONTROL: Aynı telefondan bu oturumda BAŞKA bir öğrenci yoklama verdi mi?
    //     (Arkadaşının yerine yoklama vermeyi engeller) → RED (shared_device).
    const sharedUse = await prisma.attendanceRecord.findFirst({
      where: { sessionId: session.id, studentId: { not: userId }, device: { keyId: device.keyId } },
    });
    if (sharedUse) return reject("shared_device", session.id, deviceId);
    // 11. KONTROL: Cihaz yeni ve henüz hoca onaylamamış mı? → ŞÜPHELİ (new_device).
    if (device.status === "pending") flags.push("new_device");
  } else {
    // 12. KONTROL: Cihaz imzası hiç yoksa (ör. gizli sekme) → ŞÜPHELİ (no_device).
    flags.push("no_device");
  }

  // 13. KONTROL: Konum — derslik koordinatına uzaklık hesaplanır (lib/geo.ts).
  //     Konum yoksa → no_location, doğruluk kötüyse → low_accuracy, uzaksa → out_of_range (hepsi ŞÜPHELİ).
  const loc = assessLocation(session.classroom, input.location ?? null);
  flags.push(...loc.flags);
  // 14. KONTROL: QR yerine 6 haneli kodla girildiyse → ŞÜPHELİ (code_entry), çünkü kod sınıf dışına iletilebilir.
  if (input.method === "code") flags.push("code_entry");

  // 7e. KARAR: Hiç şüphe yoksa "present" (katıldı), en az bir şüphe varsa "flagged" (onay bekliyor).
  const status = flags.length ? "flagged" : "present";
  const data = { deviceId, status, method: input.method, distanceM: loc.distanceM, accuracyM: loc.accuracyM, flagReasons: flags } as const;

  // ── 8. KAYDI VERİTABANINA YAZMA ──
  // 8a. Öğrencinin bu oturumda zaten bir kaydı var mı? (Aynı kişi iki kez okutursa çift kayıt olmasın.)
  let record;
  let duplicate = false;
  const existing = await prisma.attendanceRecord.findUnique({
    where: { sessionId_studentId: { sessionId: session.id, studentId: userId } },
  });
  if (existing) {
    // 8b. Kayıt zaten varsa: yenisi açılmaz, "duplicate" (tekrar) olarak işaretlenir.
    duplicate = true;
    // Karar verilmemiş şüpheli kayıt, temiz bir okutmayla "katıldı"ya yükselebilir
    if (existing.status === "flagged" && !existing.decidedAt && status === "present") {
      record = await prisma.attendanceRecord.update({ where: { id: existing.id }, data, include: recordInclude });
    } else {
      record = await prisma.attendanceRecord.findUniqueOrThrow({ where: { id: existing.id }, include: recordInclude });
    }
  } else {
    // 8c. Kayıt yoksa yenisini oluştur.
    try {
      record = await prisma.attendanceRecord.create({
        data: { ...data, flagReasons: [...flags], sessionId: session.id, studentId: userId },
        include: recordInclude,
      });
    } catch (e) {
      // 8d. Aynı anda iki istek gelirse veritabanı "benzersizlik" hatası (P2002) verir;
      //     bu durumda var olan kaydı okuyup "tekrar" olarak devam ederiz.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        duplicate = true;
        record = await prisma.attendanceRecord.findUniqueOrThrow({
          where: { sessionId_studentId: { sessionId: session.id, studentId: userId } },
          include: recordInclude,
        });
      } else throw e;
    }
  }

  // ── 9. KAYIT SONRASI İŞLER ──
  // 9a. Denemeyi "ok" veya "flagged" olarak denetim kaydına yaz (sebepleriyle birlikte).
  await logAttempt(req, {
    sessionId: session.id,
    deviceId,
    result: status === "present" ? "ok" : "flagged",
    reason: duplicate ? `duplicate${flags.length ? "," + flags.join(",") : ""}` : flags.join(",") || "ok",
  });
  // 9b. Cihazın "son kullanılma" zamanını güncelle.
  if (deviceId) await prisma.device.update({ where: { id: deviceId }, data: { lastUsedAt: new Date() } });
  // 9c. Hocanın canlı yoklama ekranına yeni kaydı anında gönder.
  publish(session.id, "record", publicRecord(record));

  // ── 10. ÖĞRENCİYE DÖNEN CEVAP ──
  // Sonuç (present / flagged / rejected), Türkçe mesaj, şüphe etiketleri ve ders bilgisi.
  // needsLocation: konum alınamadıysa telefon birazdan konumu ayrıca gönderecek (bkz. /location).
  return {
    result: record.status === "present" || record.status === "manual" ? ("present" as const) : record.status === "rejected" ? ("rejected" as const) : ("flagged" as const),
    duplicate,
    message:
      record.status === "flagged"
        ? "Yoklamanız alındı, ancak hocanızın onayını bekliyor."
        : record.status === "rejected"
          ? "Bu oturumdaki yoklamanız hoca tarafından reddedildi."
          : "Yoklamanız alındı.",
    flags: record.flagReasons.map((f) => FLAG_LABELS[f] ?? f),
    course: session.course,
    sessionId: session.id,
    needsLocation: record.flagReasons.includes("no_location"),
  };
}

// ── 11. UÇ NOKTA: POST /api/scan — QR KOD İLE YOKLAMA ──
scanRouter.post("/", async (req, res) => {
  // 11a. Gövdeyi doğrula: token (QR içeriği) + cihaz kanıtı + konum.
  const body = z.object({ token: z.string().max(200), ...deviceProofSchema }).parse(req.body);
  // 11b. Token'ı parçalarına ayır (oturumId.pencere.imza). Biçim bozuksa hemen reddet.
  const parsed = parseToken(body.token);
  if (!parsed) {
    await logAttempt(req, { sessionId: null, result: "rejected", reason: "invalid_token" });
    return res.json({ result: "rejected", reason: "invalid_token", message: REJECT_MESSAGES.invalid_token });
  }
  // 11c. Oturumun gizli anahtarıyla token imzasını ve zaman penceresini kontrol et
  //      → "ok" / "expired" / "invalid". (Kısa bir tolerans penceresi tanınır: qrGraceWindows.)
  const session = await prisma.attendanceSession.findUnique({ where: { id: parsed.sessionId }, select: { secret: true, rotationSec: true } });
  const check = session ? verifyToken(parsed, session.secret, Date.now(), session.rotationSec, config.qrGraceWindows) : "invalid";
  // 11d. Asıl kontrolleri yapması için processScan'e gönder ve sonucu öğrenciye döndür.
  res.json(
    await processScan(req, {
      sessionId: parsed.sessionId,
      method: "qr",
      check,
      signedPayload: body.token,
      deviceKeyId: body.deviceKeyId,
      signature: body.signature,
      location: body.location,
    }),
  );
});

// ── 12. UÇ NOKTA: POST /api/scan/code — 6 HANELİ KOD İLE YOKLAMA ──
scanRouter.post("/code", async (req, res) => {
  // 12a. Kod tam olarak 6 rakam olmalı.
  const body = z.object({ code: z.string().regex(/^\d{6}$/, "Kod 6 haneli olmalı."), ...deviceProofSchema }).parse(req.body);
  // 12b. Öğrencinin kayıtlı olduğu derslerdeki AÇIK oturumları bul (kodda oturum id'si yok).
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  const active = await prisma.attendanceSession.findMany({
    where: { endedAt: null, course: { enrollments: { some: { studentNo: user.studentNo ?? "-" } } } },
    select: { id: true, secret: true },
  });
  // 12c. Hiç açık oturum yoksa reddet (no_active_session).
  if (!active.length) {
    await logAttempt(req, { sessionId: null, result: "rejected", reason: "no_active_session" });
    return res.json({ result: "rejected", reason: "no_active_session", message: REJECT_MESSAGES.no_active_session });
  }
  // 12d. Girilen kod hangi oturumun güncel (veya bir önceki) koduyla eşleşiyor?
  const now = Date.now();
  const match = active.find((s) => verifyCode(body.code, s.id, s.secret, now, config.codeWindowSec));
  // 12e. Eşleşme yoksa check="invalid" olur ve processScan'de 2. kontrolde reddedilir.
  res.json(
    await processScan(req, {
      sessionId: (match ?? active[0]).id,
      method: "code",
      check: match ? "ok" : "invalid",
      signedPayload: `code:${body.code}`,
      deviceKeyId: body.deviceKeyId,
      signature: body.signature,
      location: body.location,
    }),
  );
});

// ── 13. UÇ NOKTA: POST /api/scan/location — GEÇ GELEN KONUMU SONRADAN EKLEME ──
/**
 * Konum, okutma anında hazır değilse (GPS geç gelirse) sonradan gönderilebilir.
 * Token süresi okutma anında kontrol edildiği için GPS beklemek yoklamayı geciktirmez.
 */
scanRouter.post("/location", async (req, res) => {
  // 13a. Öğrencinin bu oturumdaki kaydını bul.
  const body = z.object({ sessionId: z.string(), location: baseLocation }).parse(req.body);
  const record = await prisma.attendanceRecord.findUnique({
    where: { sessionId_studentId: { sessionId: body.sessionId, studentId: req.user!.id } },
    include: { session: { include: { classroom: true } } },
  });
  // 13b. Sadece şu durumda güncelle: kayıt var, hoca henüz karar vermemiş,
  //      kayıt "konum alınamadı" şüphesi taşıyor ve oturum hâlâ açık.
  if (!record || record.decidedAt || !record.flagReasons.includes("no_location") || record.session.endedAt) {
    return res.json({ updated: false });
  }
  // 13c. Konum en geç 2 dakika içinde gelmeli; sonradan başka yerden konum göndermek engellenir.
  if (Date.now() - record.createdAt.getTime() > 2 * 60_000) return res.json({ updated: false });

  // 13d. Yeni konumu değerlendir, "no_location" şüphesini kaldırıp yeni konum şüphelerini ekle.
  //      Başka şüphe kalmadıysa kayıt "present" (katıldı) olur.
  const loc = assessLocation(record.session.classroom, body.location);
  const flags = [...record.flagReasons.filter((f) => f !== "no_location"), ...loc.flags];
  const updated = await prisma.attendanceRecord.update({
    where: { id: record.id },
    data: { distanceM: loc.distanceM, accuracyM: loc.accuracyM, flagReasons: flags, status: flags.length ? "flagged" : "present" },
    include: recordInclude,
  });
  // 13e. Hocanın ekranını güncelle ve öğrenciye yeni sonucu bildir.
  publish(record.sessionId, "record", publicRecord(updated));
  res.json({ updated: true, result: updated.status === "present" ? "present" : "flagged", flags: flags.map((f) => FLAG_LABELS[f] ?? f) });
});
