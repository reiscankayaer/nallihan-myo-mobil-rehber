/**
 * Mobil uygulama güncellemeleri — kendi sunucumuzdan, Expo bulutuna bağımlı olmadan.
 *
 * 1) Anında güncelleme (OTA, expo-updates protokolü v1): JS paketi + görseller.
 *    Uygulama her açılışta /api/app/updates/manifest'e sorar, yeni paket varsa indirir,
 *    bir sonraki açılışta (ya da "Yeniden başlat" ile) yeni sürüme geçer. Mağaza / APK gerekmez.
 *    Manifest RSA ile imzalanır; uygulama imzası tutmayan paketi reddeder.
 * 2) APK güncellemesi: yerel (native) değişiklik gerektiğinde yeni APK yüklenir,
 *    uygulama "Yeni sürüm var — indir" uyarısı gösterir.
 *
 * Yayınlama: mobil-uygulama/scripts/publish-update.mjs ve publish-apk.mjs (UPDATE_PUBLISH_TOKEN ile).
 * Klasör düzeni (APP_UPDATES_DIR):
 *   ota/<runtimeVersion>/<updateId>/update.json + metadata.json + expoConfig.json + paket dosyaları
 *   apk/latest.json + burdayim-<sürüm>.apk
 */
import express, { Router, type Request, type Response, type NextFunction } from "express";
import { createHash, createSign, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { config } from "../lib/config.js";
import { HttpError } from "../lib/auth.js";

export const appUpdatesRouter = Router();

const root = () => config.appUpdatesDir;
const otaDir = (rv: string) => path.join(root(), "ota", rv);
const apkDir = () => path.join(root(), "apk");

const SAFE_SEGMENT = /^[A-Za-z0-9._-]{1,64}$/;
const SAFE_PATH = /^(?!.*\.\.)[A-Za-z0-9_\-./@]{1,300}$/;

type StoredAsset = { path: string; ext: string; hash: string; key: string; contentType: string };
type StoredUpdate = {
  id: string;
  createdAt: string;
  runtimeVersion: string;
  message: string;
  launchAsset: StoredAsset;
  assets: StoredAsset[];
};

const CONTENT_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  ttf: "font/ttf",
  otf: "font/otf",
  woff: "font/woff",
  woff2: "font/woff2",
  json: "application/json",
  js: "application/javascript",
  hbc: "application/javascript",
  bundle: "application/javascript",
};
const contentTypeOf = (ext: string) => CONTENT_TYPES[ext.toLowerCase()] ?? "application/octet-stream";

const sha256b64url = (buf: Buffer) => createHash("sha256").update(buf).digest("base64url");
const md5hex = (buf: Buffer) => createHash("md5").update(buf).digest("hex");

/** Dışarıdan erişilen adres: PUBLIC_URL ya da isteğin geldiği adres (tünel/proxy arkasında da doğru). */
function baseUrl(req: Request) {
  return config.publicUrl ?? `${req.protocol}://${req.get("host")}`;
}

function requirePublishToken(req: Request, _res: Response, next: NextFunction) {
  const expected = config.updatePublishToken;
  if (!expected) return next(new HttpError(503, "Güncelleme yayınlama kapalı: sunucuda UPDATE_PUBLISH_TOKEN tanımlı değil."));
  const got = (req.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return next(new HttpError(401, "Yayınlama anahtarı hatalı."));
  next();
}

async function latestUpdate(rv: string): Promise<StoredUpdate | null> {
  const dir = otaDir(rv);
  if (!existsSync(dir)) return null;
  let best: StoredUpdate | null = null;
  for (const name of await readdir(dir)) {
    const file = path.join(dir, name, "update.json");
    if (!existsSync(file)) continue;
    const u = JSON.parse(await readFile(file, "utf8")) as StoredUpdate;
    if (!best || u.createdAt > best.createdAt) best = u;
  }
  return best;
}

let signingKey: string | null | undefined;
function getSigningKey(): string | null {
  if (signingKey !== undefined) return signingKey;
  const p = config.updateSigningKeyPath;
  signingKey = p && existsSync(p) ? readFileSync(p, "utf8") : null;
  return signingKey;
}

/** expo-signature başlığı (SFV sözlüğü): sig="...", keyid="main" */
function signatureHeader(body: string) {
  const key = getSigningKey();
  if (!key) throw new HttpError(500, "Sunucuda güncelleme imza anahtarı yok (UPDATE_SIGNING_KEY_PATH).");
  const sig = createSign("RSA-SHA256").update(body, "utf8").sign(key, "base64");
  return `sig="${sig}", keyid="main"`;
}

function multipart(res: Response, parts: { name: string; body: string; signature?: string }[]) {
  const boundary = `burdayim-${randomBytes(12).toString("hex")}`;
  const chunks: string[] = [];
  for (const p of parts) {
    chunks.push(`--${boundary}\r\n`);
    chunks.push(`content-disposition: form-data; name="${p.name}"\r\n`);
    chunks.push(`content-type: application/json; charset=utf-8\r\n`);
    if (p.signature) chunks.push(`expo-signature: ${p.signature}\r\n`);
    chunks.push(`\r\n${p.body}\r\n`);
  }
  chunks.push(`--${boundary}--\r\n`);
  res.status(200);
  res.setHeader("expo-protocol-version", "1");
  res.setHeader("expo-sfv-version", "0");
  res.setHeader("cache-control", "private, max-age=0");
  res.setHeader("content-type", `multipart/mixed; boundary=${boundary}`);
  res.send(Buffer.from(chunks.join(""), "utf8"));
}

// ---------------------------------------------------------------- OTA manifest (uygulama sorar)
appUpdatesRouter.get("/updates/manifest", async (req, res) => {
  const protocol = req.get("expo-protocol-version");
  if (protocol !== undefined && protocol !== "0" && protocol !== "1") throw new HttpError(400, "Desteklenmeyen protokol.");
  const platform = req.get("expo-platform") ?? (req.query.platform as string | undefined);
  if (platform !== "android" && platform !== "ios") throw new HttpError(400, "expo-platform android veya ios olmalı.");
  const rv = req.get("expo-runtime-version") ?? (req.query["runtime-version"] as string | undefined);
  if (!rv || !SAFE_SEGMENT.test(rv)) throw new HttpError(400, "expo-runtime-version eksik.");
  const wantsSignature = !!req.get("expo-expect-signature");

  const update = await latestUpdate(rv);
  const current = req.get("expo-current-update-id");
  if (!update || (current && current.toLowerCase() === update.id)) {
    const directive = JSON.stringify({ type: "noUpdateAvailable" });
    return multipart(res, [{ name: "directive", body: directive, signature: wantsSignature ? signatureHeader(directive) : undefined }]);
  }

  const expoClient = JSON.parse(await readFile(path.join(otaDir(rv), update.id, "expoConfig.json"), "utf8"));
  const base = baseUrl(req);
  const url = (a: StoredAsset) => `${base}/api/app/updates/assets/${encodeURIComponent(rv)}/${update.id}/${a.path.split("/").map(encodeURIComponent).join("/")}`;
  const manifest = JSON.stringify({
    id: update.id,
    createdAt: update.createdAt,
    runtimeVersion: rv,
    launchAsset: { hash: update.launchAsset.hash, key: update.launchAsset.key, contentType: "application/javascript", url: url(update.launchAsset) },
    assets: update.assets.map((a) => ({ hash: a.hash, key: a.key, contentType: a.contentType, fileExtension: `.${a.ext}`, url: url(a) })),
    metadata: {},
    extra: { expoClient },
  });
  multipart(res, [
    { name: "manifest", body: manifest, signature: wantsSignature ? signatureHeader(manifest) : undefined },
    { name: "extensions", body: JSON.stringify({ assetRequestHeaders: {} }) },
  ]);
});

appUpdatesRouter.get("/updates/assets/:rv/:id/*file", async (req, res) => {
  const { rv, id } = req.params as { rv: string; id: string };
  const rel = ([] as string[]).concat((req.params as { file: string | string[] }).file).join("/");
  if (!SAFE_SEGMENT.test(rv) || !SAFE_SEGMENT.test(id) || !SAFE_PATH.test(rel)) throw new HttpError(400, "Geçersiz dosya yolu.");
  const dir = path.join(otaDir(rv), id);
  const file = path.resolve(dir, rel);
  if (!file.startsWith(path.resolve(dir) + path.sep) || !existsSync(file)) throw new HttpError(404, "Dosya yok.");
  const ext = path.extname(file).slice(1);
  res.setHeader("content-type", contentTypeOf(ext));
  res.setHeader("cache-control", "public, max-age=31536000, immutable");
  res.sendFile(file);
});

// ---------------------------------------------------------------- Sürüm bilgisi (uygulama + web)
appUpdatesRouter.get("/version", async (req, res) => {
  const rv = typeof req.query.runtimeVersion === "string" && SAFE_SEGMENT.test(req.query.runtimeVersion) ? req.query.runtimeVersion : null;
  const apkMeta = path.join(apkDir(), "latest.json");
  const apk = existsSync(apkMeta) ? (JSON.parse(await readFile(apkMeta, "utf8")) as { version: string; notes: string; publishedAt: string; size: number }) : null;
  const ota = rv ? await latestUpdate(rv) : null;
  res.setHeader("cache-control", "no-cache");
  res.json({
    apk: apk && { version: apk.version, notes: apk.notes, publishedAt: apk.publishedAt, size: apk.size, url: `${baseUrl(req)}/api/app/apk` },
    ota: ota && { id: ota.id, createdAt: ota.createdAt, message: ota.message },
  });
});

appUpdatesRouter.get("/apk", async (_req, res) => {
  const meta = path.join(apkDir(), "latest.json");
  if (!existsSync(meta)) throw new HttpError(404, "Henüz yüklenmiş bir Android uygulaması yok.");
  const { file, version } = JSON.parse(await readFile(meta, "utf8")) as { file: string; version: string };
  res.setHeader("content-type", "application/vnd.android.package-archive");
  res.setHeader("cache-control", "no-cache");
  res.download(path.join(apkDir(), file), `Burdayim-${version}.apk`);
});

// ---------------------------------------------------------------- Yayınlama (yalnız UPDATE_PUBLISH_TOKEN ile)
const publishSchema = z.object({
  runtimeVersion: z.string().regex(SAFE_SEGMENT),
  message: z.string().max(500).default(""),
  platform: z.literal("android").default("android"),
  files: z
    .array(z.object({ path: z.string().regex(SAFE_PATH), data: z.string() }))
    .min(2)
    .max(2000),
});

appUpdatesRouter.post("/updates", requirePublishToken, express.json({ limit: "200mb" }), async (req, res) => {
  const body = publishSchema.parse(req.body);
  const files = new Map(body.files.map((f) => [f.path, Buffer.from(f.data, "base64")]));
  const metaBuf = files.get("metadata.json");
  const cfgBuf = files.get("expoConfig.json");
  if (!metaBuf || !cfgBuf) throw new HttpError(400, "metadata.json ve expoConfig.json gerekli.");
  const meta = JSON.parse(metaBuf.toString("utf8")) as {
    fileMetadata?: Record<string, { bundle: string; assets: { path: string; ext: string }[] }>;
  };
  const pm = meta.fileMetadata?.[body.platform];
  if (!pm) throw new HttpError(400, `metadata.json içinde ${body.platform} paketi yok (expo export --platform ${body.platform}).`);

  const describe = (raw: string, ext: string): StoredAsset => {
    const p = raw.split("\\").join("/");
    const buf = files.get(p);
    if (!buf) throw new HttpError(400, `Pakette eksik dosya: ${p}`);
    return { path: p, ext, hash: sha256b64url(buf), key: md5hex(buf), contentType: contentTypeOf(ext) };
  };
  const launchAsset = describe(pm.bundle, "bundle");
  const assets = pm.assets.map((a) => describe(a.path, a.ext));

  // Kimlik: paket içeriğinden türetilen UUID → aynı paket iki kez yüklenirse aynı güncelleme sayılır
  const h = createHash("sha256").update(metaBuf).update(launchAsset.hash).digest("hex");
  const id = `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;

  const dest = path.join(otaDir(body.runtimeVersion), id);
  const tmp = `${dest}.tmp-${randomBytes(4).toString("hex")}`;
  for (const [p, buf] of files) {
    const out = path.resolve(tmp, p);
    if (!out.startsWith(path.resolve(tmp) + path.sep)) throw new HttpError(400, "Geçersiz dosya yolu.");
    await mkdir(path.dirname(out), { recursive: true });
    await writeFile(out, buf);
  }
  const update: StoredUpdate = { id, createdAt: new Date().toISOString(), runtimeVersion: body.runtimeVersion, message: body.message, launchAsset, assets };
  await writeFile(path.join(tmp, "update.json"), JSON.stringify(update, null, 2));
  await rm(dest, { recursive: true, force: true });
  await rename(tmp, dest);

  res.json({ id, runtimeVersion: body.runtimeVersion, createdAt: update.createdAt, assets: assets.length, signed: !!getSigningKey() });
});

appUpdatesRouter.post("/apk", requirePublishToken, express.raw({ type: () => true, limit: "300mb" }), async (req, res) => {
  const version = String(req.query.version ?? "");
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new HttpError(400, "version 1.2.3 biçiminde olmalı.");
  const buf = req.body as Buffer;
  if (!Buffer.isBuffer(buf) || buf.length < 1000 || buf[0] !== 0x50 || buf[1] !== 0x4b) throw new HttpError(400, "Geçerli bir APK dosyası değil.");
  await mkdir(apkDir(), { recursive: true });
  const file = `burdayim-${version}.apk`;
  await writeFile(path.join(apkDir(), file), buf);
  const meta = { version, notes: String(req.query.notes ?? "").slice(0, 500), file, size: buf.length, publishedAt: new Date().toISOString() };
  await writeFile(path.join(apkDir(), "latest.json"), JSON.stringify(meta, null, 2));
  res.json(meta);
});

/** Kurulum kontrolü için: sunucuda imza anahtarı ve yayın anahtarı var mı? */
appUpdatesRouter.get("/updates/status", async (_req, res) => {
  const s = existsSync(root()) ? await stat(root()) : null;
  res.json({ signing: !!getSigningKey(), publishing: !!config.updatePublishToken, storage: !!s });
});
