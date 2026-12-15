/**
 * Docker/PostgreSQL kurulu olmayan makinelerde yerel geliştirme için PostgreSQL.
 * `embedded-postgres` paketinin getirdiği PostgreSQL ikili dosyalarını kullanır.
 *
 * Not: Windows'ta Türkçe yerel ayar ve yolda "ı" gibi ASCII olmayan karakterler initdb'yi bozar.
 * Bu yüzden ikili dosyalar ve veri dizini ~/.burdayimapp altına (ASCII yol) kopyalanır, locale "C" kullanılır.
 *
 * Kullanım: `pnpm db` (ayrı bir terminalde açık kalmalı)
 * Bağlantı: postgresql://burday:burday@localhost:5433/burday  (veritabanını `prisma migrate` oluşturur)
 */
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const platform = { win32: "windows", darwin: "darwin", linux: "linux" }[process.platform as string];
if (!platform) throw new Error(`Desteklenmeyen platform: ${process.platform}`);
const pkg = `@embedded-postgres/${platform}-${process.arch}`;
const epRequire = createRequire(require.resolve("embedded-postgres"));
let pkgDir = path.dirname(epRequire.resolve(pkg));
while (!existsSync(path.join(pkgDir, "native")) && path.dirname(pkgDir) !== pkgDir) pkgDir = path.dirname(pkgDir);
const nativeDir = path.join(pkgDir, "native");

const base = path.join(os.homedir(), ".burdayimapp");
const pgRoot = path.join(base, "pg");
const dataDir = path.join(base, "data");
const exe = (name: string) => path.join(pgRoot, "bin", process.platform === "win32" ? `${name}.exe` : name);
const env = { ...process.env, LANG: "C", LC_ALL: "C" };

if (!existsSync(exe("postgres"))) {
  console.log("PostgreSQL dosyaları kopyalanıyor →", pgRoot);
  mkdirSync(pgRoot, { recursive: true });
  cpSync(nativeDir, pgRoot, { recursive: true });
}

if (!existsSync(path.join(dataDir, "PG_VERSION"))) {
  console.log("Veri dizini oluşturuluyor →", dataDir);
  const pw = path.join(base, "pw.txt");
  writeFileSync(pw, "burday");
  const r = spawnSync(
    exe("initdb"),
    ["-D", dataDir, "-U", "burday", `--pwfile=${pw}`, "--auth=scram-sha-256", "--locale=C", "--encoding=UTF8", "--lc-messages=C"],
    { stdio: "inherit", env },
  );
  rmSync(pw, { force: true });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const pg = spawn(exe("postgres"), ["-D", dataDir, "-p", "5433", "-c", "listen_addresses=localhost", "-c", "lc_messages=C"], {
  stdio: "inherit",
  env,
});
console.log("PostgreSQL başlatılıyor: postgresql://burday:burday@localhost:5433/burday  (durdurmak için Ctrl+C)");

const stop = () => pg.kill("SIGINT");
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
pg.on("exit", (code) => process.exit(code ?? 0));
