/** Hoca listesini okulun sitesinden elle günceller: proje kökünde `pnpm hocalar` (veritabanı açık olmalı). */
import { prisma } from "../src/lib/db.js";
import { DEFAULT_STAFF_URL, syncStaff } from "../src/lib/staff.js";

try {
  const r = await syncStaff(prisma, process.env.STAFF_SYNC_URL || DEFAULT_STAFF_URL);
  console.log(`${r.total} hoca. Yeni: ${r.added.join(", ") || "yok"}. Ayrılan: ${r.removed.join(", ") || "yok"}.`);
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
