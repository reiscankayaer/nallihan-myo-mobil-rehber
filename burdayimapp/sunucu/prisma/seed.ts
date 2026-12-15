/**
 * Demo verisi: gerçek ders programları (prisma/schedules.json, MYO PDF'lerinden üretildi) + demo hesaplar.
 * Tekrar çalıştırılabilir.
 *
 * Demo hesapları (sadece geliştirme/demo içindir):
 *   Akademisyen (U.T.)  : hoca@ankara.edu.tr            / Hoca1234!
 *   Diğer akademisyenler: <kısaltma>@hoca.demo          / Hoca1234!   (ör. gu@hoca.demo = G.U., se@hoca.demo = S.E.)
 *   Öğrenci 1           : ogrenci1@ogrenci.ankara.edu.tr / Ogrenci123!  (22290001, Bilgisayar Programcılığı 2. sınıf)
 *   Öğrenci 2           : ogrenci2@ogrenci.ankara.edu.tr / Ogrenci123!  (22290002, Bilgisayar Programcılığı 2. sınıf)
 *   Öğrenci 3           : ogrenci3@ogrenci.ankara.edu.tr / Ogrenci123!  (22290003, Bilgisayar Programcılığı 1. sınıf)
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { importSchedules, enrollStudentInCohort, type ScheduleHalf } from "../src/lib/schedule.js";

const prisma = new PrismaClient();
/**
 * Demo hesaplarının şifresi. Bilgisayarda bilinen demo şifresi kullanılır. İnternete açık kurulumda (Vercel)
 * DEMO_PASSWORD ayarı geçerlidir; ayar yoksa rastgele şifre verilir ve demo hesaplarına girilemez.
 */
const demoPassword = (local: string) => process.env.DEMO_PASSWORD || (process.env.VERCEL ? randomBytes(24).toString("base64url") : local);

const TERM = "2026-2027 Güz";
const WEEKS = Number(process.env.TERM_WEEKS ?? 14);

const labelEmail = (label: string) =>
  label === "U.T."
    ? "hoca@ankara.edu.tr"
    : `${label.toLowerCase().replace(/ç/g, "c").replace(/ğ/g, "g").replace(/[ıi̇]/g, "i").replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u").replace(/[^a-z]/g, "")}@hoca.demo`;

async function main() {
  const halves: ScheduleHalf[] = JSON.parse(readFileSync(new URL("./schedules.json", import.meta.url), "utf8"));
  const labels = [...new Set(halves.flatMap((h) => h.slots.map((s) => s.instructor)).filter(Boolean) as string[])];

  const hocaPw = await bcrypt.hash(demoPassword("Hoca1234!"), 10);
  for (const label of labels) {
    const email = labelEmail(label);
    await prisma.user.upsert({
      where: { email },
      update: { instructorLabel: label, role: "instructor" },
      create: { fullName: `Öğr. Gör. ${label}`, email, passwordHash: hocaPw, role: "instructor", instructorLabel: label, kvkkAcceptedAt: new Date() },
    });
  }

  const result = await importSchedules(prisma, halves, { term: TERM, weeks: WEEKS });
  console.log(`Program içe aktarıldı: ${result.courses} ders, ${result.cohorts} sınıf grubu, ${result.classrooms} derslik`);

  // Demo öğrenciler
  const cohorts = await prisma.cohort.findMany();
  const cohortOf = (program: string, year: number) => cohorts.find((c) => c.program === program && c.year === year)!;
  const bp1 = cohortOf("Bilgisayar Programcılığı", 1);
  const bp2 = cohortOf("Bilgisayar Programcılığı", 2);
  const studentPw = await bcrypt.hash(demoPassword("Ogrenci123!"), 10);
  const demo = [
    { no: "22290001", name: "Ayşe Yılmaz", cohort: bp2 },
    { no: "22290002", name: "Mehmet Kaya", cohort: bp2 },
    { no: "22290003", name: "Zeynep Demir", cohort: bp1 },
  ];
  for (const [i, s] of demo.entries()) {
    await prisma.user.upsert({
      where: { email: `ogrenci${i + 1}@ogrenci.ankara.edu.tr` },
      update: { cohortId: s.cohort.id },
      create: {
        fullName: s.name,
        email: `ogrenci${i + 1}@ogrenci.ankara.edu.tr`,
        passwordHash: studentPw,
        role: "student",
        studentNo: s.no,
        cohortId: s.cohort.id,
        kvkkAcceptedAt: new Date(),
      },
    });
    await enrollStudentInCohort(prisma, s.no, s.cohort.id, s.name);
  }

  // Henüz uygulamaya kayıt olmamış sınıf listeleri (yoklama ekranında "eksikler" gerçekçi görünsün)
  const names = ["Ali Çelik", "Elif Şahin", "Burak Arslan", "Selin Koç", "Emre Aydın", "Deniz Öztürk", "Cem Yıldız", "Ece Kurt", "Kaan Polat", "İrem Güneş", "Oğuz Erdem", "Buse Aksoy"];
  for (const [ci, c] of cohorts.entries()) {
    for (const [i, n] of names.entries()) {
      await enrollStudentInCohort(prisma, String(2229_0000 + 100 * (ci + 1) + i), c.id, n);
    }
  }

  console.log("Seed tamamlandı.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
