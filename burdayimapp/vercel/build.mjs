/**
 * VERCEL DERLEMESİ — vercel.json bu dosyayı çalıştırır (`pnpm vercel`).
 *   1. Ayarları denetler (veritabanı adresi, gizli anahtar).
 *   2. Veritabanı tablolarını kurar; ilk kurulumda ders programını ve demo hesaplarını yükler.
 *   3. Web sitesini derler.
 *   4. Android uygulamasını (vercel/uygulama klasöründe varsa) siteye ekler.
 *   5. Sunucuyu tek dosyada toplar ve hepsini Vercel'in beklediği klasöre (.vercel/output) koyar.
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const server = path.join(root, "sunucu");
const out = path.join(root, ".vercel", "output");
const env = { ...process.env };

// ── 1. AYARLAR ──
// Neon havuzlu adres verir; tablo kurulumu doğrudan adres ister.
const direct = env.DATABASE_URL_UNPOOLED || env.POSTGRES_URL_NON_POOLING || env.DATABASE_URL;
const missing = [];
if (!env.DATABASE_URL) missing.push("DATABASE_URL (Vercel > Storage > Neon Postgres bağlayınca kendiliğinden gelir)");
if ((env.AUTH_SECRET ?? "").length < 32) missing.push("AUTH_SECRET (en az 32 karakterlik rastgele metin)");
if (missing.length) {
  console.error(`\nEksik ayar (Vercel > Settings > Environment Variables):\n - ${missing.join("\n - ")}\n`);
  process.exit(1);
}

const run = (cwd, args, extra = {}) => {
  console.log(`> pnpm ${args.join(" ")}`);
  const r = spawnSync("pnpm", args, { cwd, stdio: "inherit", shell: process.platform === "win32", env: { ...env, ...extra } });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

// ── 2. VERİTABANI ──
run(server, ["exec", "prisma", "generate"]);
run(server, ["exec", "prisma", "migrate", "deploy"], { DATABASE_URL: direct });
run(server, ["exec", "tsx", "scripts/ilk-kurulum.ts"], { DATABASE_URL: direct });

// ── 3. WEB SİTESİ ──
run(root, ["--filter", "web", "build"]);
rmSync(out, { recursive: true, force: true });
cpSync(path.join(root, "web-sitesi", "dist"), path.join(out, "static"), { recursive: true });

const fn = path.join(out, "functions", "api.func");
mkdirSync(fn, { recursive: true });

// ── 4. ANDROID UYGULAMASI ──
// APK düz dosya olarak sunulur; sunucuya yalnızca sürüm bilgisi (latest.json) konur.
// Giriş sayfası bu bilgiyi görünce "Android uygulamasını indir" düğmesini gösterir.
const apkDir = path.join(root, "vercel", "uygulama");
const apk = existsSync(path.join(apkDir, "latest.json")) ? JSON.parse(readFileSync(path.join(apkDir, "latest.json"), "utf8")) : null;
const apkReady = !!apk && existsSync(path.join(apkDir, apk.file));
if (apkReady) {
  cpSync(path.join(apkDir, apk.file), path.join(out, "static", "indir", apk.file));
  cpSync(path.join(apkDir, "latest.json"), path.join(fn, "app-updates", "apk", "latest.json"));
}
console.log(apkReady ? `Android uygulaması eklendi: ${apk.file}` : "Android uygulaması yok; indirme düğmesi gizli kalır.");

// ── 5. SUNUCU ──
const require = createRequire(path.join(server, "package.json"));
const { build } = require("esbuild");
await build({
  entryPoints: [path.join(server, "src", "app.ts")],
  outfile: path.join(fn, "index.cjs"),
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
  legalComments: "none",
  // Kaynak ES modülü, çıktı CommonJS: import.meta.url'in karşılığı burada verilir
  define: { "import.meta.url": "__fileUrl" },
  banner: { js: 'const __fileUrl = require("node:url").pathToFileURL(__filename).href;' },
  footer: { js: "module.exports = module.exports.default;" },
});
// Prisma'nın veritabanı motoru ve şeması paketin yanında durmalı
const clientDir = path.join(path.dirname(require.resolve("@prisma/client/package.json")), "..", "..", ".prisma", "client");
const wanted = env.VERCEL ? /rhel-openssl-3\.0\.x/ : /query_engine/;
const engines = readdirSync(clientDir).filter((f) => /query_engine.*\.node$/.test(f) && wanted.test(f));
if (!engines.length) throw new Error("Prisma motoru bulunamadı: " + clientDir);
for (const f of [...engines, "schema.prisma"]) cpSync(path.join(clientDir, f), path.join(fn, f));
if (!existsSync(path.join(fn, "index.cjs"))) throw new Error("Sunucu paketi oluşmadı.");

writeFileSync(
  path.join(fn, ".vc-config.json"),
  JSON.stringify({ runtime: "nodejs22.x", handler: "index.cjs", launcherType: "Nodejs", shouldAddHelpers: false, supportsResponseStreaming: true, maxDuration: 300, regions: ["fra1"] }),
);
writeFileSync(
  path.join(out, "config.json"),
  JSON.stringify({
    version: 3,
    routes: [
      { src: "^/assets/.*", headers: { "cache-control": "public, max-age=31536000, immutable" }, continue: true },
      ...(apkReady
        ? [
            { src: "^/api/app/apk$", status: 302, headers: { Location: `/indir/${apk.file}`, "cache-control": "no-cache" } },
            { src: "^/indir/.*\\.apk$", headers: { "content-type": "application/vnd.android.package-archive", "content-disposition": `attachment; filename="${apk.file}"` }, continue: true },
          ]
        : []),
      { src: "^/api(?:/.*)?$", dest: "/api" },
      { handle: "filesystem" },
      { src: "^/.*$", headers: { "cache-control": "no-cache" }, dest: "/index.html" },
    ],
  }),
);
console.log("Vercel çıktısı hazır:", path.relative(root, out));
