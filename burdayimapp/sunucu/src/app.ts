/**
 * SUNUCU UYGULAMASI: tüm API adresleri burada bağlanır.
 *   - Bilgisayarda / okul sunucusunda index.ts bu uygulamayı bir portta dinletir.
 *   - Vercel'de aynı uygulama istek geldikçe çalışan fonksiyon olur (bkz. vercel/build.mjs).
 */
import express, { type NextFunction, type Request, type Response } from "express";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ZodError } from "zod";
import { config } from "./lib/config.js";
import { HttpError } from "./lib/auth.js";
import { authRouter } from "./routes/auth.js";
import { devicesRouter } from "./routes/devices.js";
import { coursesRouter } from "./routes/courses.js";
import { classroomsRouter } from "./routes/classrooms.js";
import { sessionsRouter } from "./routes/sessions.js";
import { scanRouter } from "./routes/scan.js";
import { meRouter } from "./routes/me.js";
import { staffRouter } from "./routes/staff.js";
import { importsRouter } from "./routes/imports.js";
import { appUpdatesRouter } from "./routes/appUpdates.js";

const app = express();
app.set("trust proxy", 1); // Caddy / Cloudflare Tunnel arkasında gerçek IP
app.disable("x-powered-by");
// Mobil güncelleme yayını büyük gövde taşır; kendi ayrıştırıcısı olduğu için genel JSON sınırından önce bağlanır.
app.use("/api/app", appUpdatesRouter);
app.use(express.json({ limit: "3mb" }));
app.use(cookieParser());
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("Permissions-Policy", "camera=(self), geolocation=(self)");
  next();
});

const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Çok fazla deneme. Lütfen biraz sonra tekrar deneyin." },
});

app.get("/api/health", (_req, res) => res.json({ ok: true, time: Date.now() }));
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);
app.use("/api/auth", authRouter);
app.use("/api/devices", devicesRouter);
app.use("/api/courses", coursesRouter);
app.use("/api/classrooms", classroomsRouter);
app.use("/api/sessions", sessionsRouter);
app.use("/api/scan", scanRouter);
app.use("/api/me", meRouter);
app.use("/api/staff", staffRouter);
app.use("/api/import", importsRouter);
app.use("/api", (_req, _res, next) => next(new HttpError(404, "Bulunamadı.")));

// Production: derlenmiş frontend aynı origin'den servis edilir (CORS yok, çerezler sorunsuz)
const here = path.dirname(fileURLToPath(import.meta.url));
const webDist = [path.join(here, "..", "public"), path.join(here, "..", "..", "web-sitesi", "dist")].find((p) => existsSync(p));
if (webDist) {
  app.use(express.static(webDist, { index: false, maxAge: "1h" }));
  app.get(/^(?!\/api\/).*/, (_req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(webDist, "index.html"));
  });
}

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: err.issues[0]?.message ?? "Geçersiz istek.", issues: err.issues });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, code: err.code });
  console.error(err);
  res.status(500).json({ error: "Sunucu hatası." });
});

export default app;
