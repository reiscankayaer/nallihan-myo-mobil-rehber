/**
 * DENEME SINIRLARI: şifre tahminini zorlaştırır.
 * Okulda bütün sınıf aynı Wi-Fi'dan, yani tek bir internet adresinden (IP) gelir. Bu yüzden:
 *   - Doğru girişler sayılmaz; yalnızca hatalı denemeler sayılır.
 *   - Asıl sınır hesap başınadır; ağ başına sınır bütün sınıfa yetecek kadar geniştir.
 */
import type { Request } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";

const ortak = {
  windowMs: 15 * 60_000, // 15 dakika
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Çok fazla deneme. Lütfen biraz sonra tekrar deneyin." },
};
const ip = (req: Request) => ipKeyGenerator(req.ip ?? "");

/** Aynı ağdan aynı hesaba 15 dakikada en fazla 10 hatalı giriş. */
const hesapSiniri = () =>
  rateLimit({
    ...ortak,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `${ip(req)}|${String(req.body?.email ?? "").trim().toLowerCase().slice(0, 200)}`,
  });

/** Aynı ağdan, hangi hesaba olursa olsun 15 dakikada en fazla 300 hatalı giriş. */
const agSiniri = () => rateLimit({ ...ortak, limit: 300, skipSuccessfulRequests: true, keyGenerator: ip });

export const loginLimits = () => [agSiniri(), hesapSiniri()];

/** Kayıt: aynı ağdan 200 öğrenci kaydı; davet koduyla (akademisyen) yalnızca 20 deneme. */
export const registerLimits = () =>
  rateLimit({
    ...ortak,
    limit: (req) => (req.body?.inviteCode ? 20 : 200),
    keyGenerator: (req) => `${req.body?.inviteCode ? "hoca" : "ogrenci"}|${ip(req)}`,
  });
