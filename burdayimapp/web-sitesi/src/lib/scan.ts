/**
 * ─────────────────────────────────────────────────────────────────────────────
 * DOSYA: web-sitesi/src/lib/scan.ts — OKUTMAYI SUNUCUYA GÖNDEREN YARDIMCI MODÜL
 * ─────────────────────────────────────────────────────────────────────────────
 * Bu bir sayfa değildir; öğrencinin "Yoklama ver" sayfası (/ogrenci/okut, Scan.tsx)
 * tarafından kullanılan yardımcı fonksiyonları içerir.
 * Konuştuğu API adresleri: POST /api/scan, POST /api/scan/code, POST /api/scan/location
 *
 * NE YAPAR?
 *   1. Kameradan okunan QR metninin içinden yoklama token'ını çıkarır (extractToken).
 *   2. Token'ı, cihaz imzası ve konumla birlikte sunucuya gönderir (submitToken).
 *   3. 6 haneli kodu, cihaz imzası ve konumla birlikte sunucuya gönderir (submitCode).
 *   4. Konum okutma anında hazır değilse, gelince sunucuya sonradan gönderir (followUpLocation).
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ── 1. İÇE AKTARMALAR ──
// api: sunucuya istek atan fonksiyon, deviceProof: telefonun gizli anahtarıyla imza atar,
// currentLocation / waitLocation: telefonun GPS konumunu verir.
import { api, type ScanResult } from "./api";
import { deviceProof } from "./device";
import { currentLocation, waitLocation } from "./geo";

// ── 2. QR İÇERİĞİNDEN TOKEN ÇIKARMA ──
// QR kodda ya tam bir link (…/s/<token>) ya da sadece token yazar. İkisini de tanır.
// Token biçimi: oturumId.pencereNo.imza — uymuyorsa null döner (yabancı QR kodu).
/** QR içeriğinden token'ı çıkarır: tam URL (https://.../s/<token>) veya çıplak token. */
export function extractToken(text: string): string | null {
  const t = text.trim();
  // 2a. Tam link biçimi: sondaki /s/<token> kısmını al.
  const m = t.match(/\/s\/([A-Za-z0-9]+\.\d+\.[A-Za-z0-9_-]+)\/?$/);
  if (m) return m[1];
  // 2b. Çıplak token biçimi.
  if (/^[A-Za-z0-9]+\.\d+\.[A-Za-z0-9_-]+$/.test(t)) return t;
  return null;
}

// ── 3. KONUMU SONRADAN GÖNDERME ──
// Sunucu "konum alınamadı" derse (needsLocation), GPS için 20 saniyeye kadar beklenir ve
// konum gelirse /api/scan/location adresine gönderilir. Hata olursa sessizce geçilir.
function followUpLocation(res: ScanResult) {
  if (res.needsLocation && res.sessionId) {
    const sessionId = res.sessionId;
    waitLocation(20_000).then((location) => {
      if (location) api("/api/scan/location", { body: { sessionId, location } }).catch(() => {});
    });
  }
}

// ── 4. QR TOKEN'INI GÖNDERME ──
// Cihaz imzası ve konum AYNI ANDA (Promise.all) hazırlanır, sonra POST /api/scan yapılır.
export async function submitToken(token: string, userId: string): Promise<ScanResult> {
  // Token süresi okutma anında kontrol edilir; konumu en fazla 1.5 sn bekle
  const [proof, location] = await Promise.all([deviceProof(token, userId), currentLocation() ?? waitLocation(1500)]);
  const res = await api<ScanResult>("/api/scan", { body: { token, ...proof, location } });
  followUpLocation(res);
  return res;
}

// ── 5. 6 HANELİ KODU GÖNDERME ──
// QR ile aynı mantık; sadece imzalanan metin "code:123456" biçimindedir ve adres /api/scan/code'dur.
export async function submitCode(code: string, userId: string): Promise<ScanResult> {
  const [proof, location] = await Promise.all([deviceProof(`code:${code}`, userId), currentLocation() ?? waitLocation(1500)]);
  const res = await api<ScanResult>("/api/scan/code", { body: { code, ...proof, location } });
  followUpLocation(res);
  return res;
}
