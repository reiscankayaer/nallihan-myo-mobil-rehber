import { fileURLToPath } from "node:url";

function num(name: string, fallback: number) {
  const v = process.env[name];
  const n = v ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

const authSecret = process.env.AUTH_SECRET ?? "";
if (process.env.NODE_ENV === "production" && authSecret.length < 32) {
  throw new Error("AUTH_SECRET en az 32 karakter olmalı (production).");
}

export const config = {
  port: num("PORT", 3000),
  authSecret: authSecret || "dev-only-secret-dev-only-secret-dev-only",
  /** Boşsa QR bağlantısı hocanın ekranını açtığı adresten türetilir (Cloudflare Tunnel vb. için). */
  publicUrl: (process.env.PUBLIC_URL ?? "").replace(/\/$/, "") || null,
  allowedEmailDomains: (process.env.ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean),
  instructorInviteCode: process.env.INSTRUCTOR_INVITE_CODE ?? "",
  qrRotationSec: num("QR_ROTATION_SEC", 5),
  qrGraceWindows: num("QR_GRACE_WINDOWS", 1),
  /** 6 haneli yedek kodun geçerlilik penceresi (sn) */
  codeWindowSec: num("CODE_WINDOW_SEC", 30),
  /** Hoca listesinin günlük otomatik güncellenmesi (boşsa kapalı). Açmadan önce okulun onayını alın; bkz. lib/staff.ts */
  staffSyncUrl: process.env.STAFF_SYNC_URL ?? "",
  /** Vercel: istekler farklı kopyalara düşebilir ve bağlantılar süreyle sınırlıdır (bkz. canlı akış, routes/sessions.ts). */
  serverless: !!process.env.VERCEL,
  isProd: process.env.NODE_ENV === "production",
  /** Mobil uygulama güncellemeleri (OTA paketleri + APK) bu klasörde tutulur. */
  appUpdatesDir: process.env.APP_UPDATES_DIR || fileURLToPath(new URL(process.env.VERCEL ? "./app-updates" : "../../data/app-updates", import.meta.url)),
  /** Güncelleme yayınlamak için gizli anahtar (boşsa yayınlama kapalı). */
  updatePublishToken: process.env.UPDATE_PUBLISH_TOKEN ?? "",
  /** OTA manifestini imzalayan özel anahtar (PEM dosya yolu). Uygulama imzasız güncellemeyi kabul etmez. */
  updateSigningKeyPath: process.env.UPDATE_SIGNING_KEY_PATH ?? "",
};
