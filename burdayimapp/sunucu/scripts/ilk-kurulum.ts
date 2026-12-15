/** Vercel derlemesinde çalışır: veritabanı boşsa ders programını, demo hesaplarını ve hoca listesini yükler. Doluysa dokunmaz. */
import { execSync } from "node:child_process";
import { prisma } from "../src/lib/db.js";
import { ensureStaff } from "../src/lib/staff.js";

if (await prisma.course.count()) console.log("Veritabanı dolu, demo verisi yüklenmedi.");
else execSync("pnpm exec tsx prisma/seed.ts", { stdio: "inherit" });
await ensureStaff(prisma);
await prisma.$disconnect();
