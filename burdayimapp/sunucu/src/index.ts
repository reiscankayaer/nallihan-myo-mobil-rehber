/** Sunucuyu bir portta başlatır (bilgisayar, okul sunucusu, Docker). Vercel bu dosyayı kullanmaz. */
import app from "./app.js";
import { config } from "./lib/config.js";
import { prisma } from "./lib/db.js";
import { ensureStaff, scheduleStaffSync } from "./lib/staff.js";

// Hoca listesi: ilk açılışta hazır listeyi yükle; ayar açıksa günde bir okulun sitesinden güncelle
ensureStaff(prisma)
  .then(() => config.staffSyncUrl && scheduleStaffSync(prisma, config.staffSyncUrl))
  .catch((e) => console.error("Hoca listesi yüklenemedi:", (e as Error).message));

app.listen(config.port, () => {
  console.log(`BurdayımAPP API http://localhost:${config.port}  (PUBLIC_URL=${config.publicUrl ?? "istekten türetilir"})`);
});
