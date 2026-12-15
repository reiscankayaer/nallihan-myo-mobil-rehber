/**
 * Ders programı (PDF → schedules.json) içe aktarma ve zaman yardımcıları.
 *
 * - Her (bölüm, sınıf) bir Cohort'tur.
 * - Aynı gün içindeki ardışık saatler (öğle arası dahil) tek blok = tek yoklama oturumu sayılır.
 * - Aynı ad + hoca + birebir aynı gün/saat/derslik → ORTAK ders: tek Course, birden fazla Cohort.
 * - Dönem toplam saati = haftalık saat × hafta sayısı → devamsızlık sınırı bundan hesaplanır.
 */
import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

/** PDF'ten gelen satırlar 1 ders saatidir; Excel'den gelen satırlar birden çok saati kapsayabilir (`hours`). */
export type ScheduleSlot = { day: number; start: string; end: string; room: string | null; course: string; instructor: string | null; hours?: number };
export type ScheduleHalf = { program: string; year: number; slots: ScheduleSlot[] };

export const DAY_NAMES = ["", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

const fold = (s: string) =>
  s.replace(/[çÇ]/g, "C").replace(/[ğĞ]/g, "G").replace(/[ıİI]/g, "I").replace(/[öÖ]/g, "O").replace(/[şŞ]/g, "S").replace(/[üÜ]/g, "U").toUpperCase();

export function programAbbr(program: string) {
  return fold(
    program
      .split(/\s+/)
      .map((w) => w[0])
      .join(""),
  ).slice(0, 3);
}

const slug = (s: string) => fold(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const hashId = (prefix: string, key: string) => `${prefix}${createHash("sha1").update(key).digest("hex").slice(0, 20)}`;

type Block = { day: number; start: string; end: string; hours: number; room: string | null };

function blocksOf(slots: ScheduleSlot[]): Block[] {
  const byDay = new Map<number, ScheduleSlot[]>();
  for (const s of slots) byDay.set(s.day, [...(byDay.get(s.day) ?? []), s]);
  return [...byDay.entries()]
    .sort(([a], [b]) => a - b)
    .map(([day, ss]) => {
      ss.sort((a, b) => a.start.localeCompare(b.start));
      const rooms = ss.map((s) => s.room).filter(Boolean) as string[];
      const end = ss.reduce((m, s) => (s.end > m ? s.end : m), ss[0].end);
      return { day, start: ss[0].start, end, hours: ss.reduce((a, s) => a + (s.hours ?? 1), 0), room: rooms[0] ?? null };
    });
}

export function courseIdFor(term: string, key: string) {
  return hashId("crs", `${term}|${key}`);
}

export function planCourses(halves: ScheduleHalf[]) {
  type Planned = { key: string; name: string; instructor: string | null; blocks: Block[]; cohorts: { program: string; year: number }[] };
  const planned = new Map<string, Planned>();
  for (const h of halves) {
    const groups = new Map<string, ScheduleSlot[]>();
    for (const s of h.slots) {
      const k = `${s.course}|${s.instructor ?? ""}`;
      groups.set(k, [...(groups.get(k) ?? []), s]);
    }
    for (const [k, slots] of groups) {
      const blocks = blocksOf(slots);
      const signature = blocks.map((b) => `${b.day}@${b.start}-${b.end}@${b.room}`).join(";");
      const key = `${k}|${signature}`; // ortak ders tespiti
      const existing = planned.get(key);
      if (existing) existing.cohorts.push({ program: h.program, year: h.year });
      else planned.set(key, { key, name: slots[0].course, instructor: slots[0].instructor, blocks, cohorts: [{ program: h.program, year: h.year }] });
    }
  }
  return [...planned.values()];
}

function splitRoom(raw: string) {
  const m = raw.match(/^(Ek Bina)-(.*)$/);
  if (m) return { building: m[1], name: m[2].trim() };
  return { building: "Ana Bina", name: raw.replace("Bil.Lab.", "Bilgisayar Lab.").replace("Elk.Lab.", "Elektrik-Elektronik Lab.") };
}

export async function importSchedules(prisma: PrismaClient, halves: ScheduleHalf[], opts: { term: string; weeks: number; absenceLimitPct?: number }) {
  const plan = planCourses(halves);

  // Sınıf grupları
  const cohortIds = new Map<string, string>();
  for (const h of halves) {
    const c = await prisma.cohort.upsert({
      where: { program_year: { program: h.program, year: h.year } },
      update: {},
      create: { program: h.program, year: h.year },
    });
    cohortIds.set(`${h.program}|${h.year}`, c.id);
  }

  // Derslikler (koordinatsız; hoca "Konumumu kullan" ile tamamlar)
  const roomIds = new Map<string, string>();
  for (const raw of new Set(plan.flatMap((p) => p.blocks.map((b) => b.room)).filter(Boolean) as string[])) {
    const id = `room-${slug(raw)}`;
    await prisma.classroom.upsert({ where: { id }, update: {}, create: { id, ...splitRoom(raw), radiusM: 100 } });
    roomIds.set(raw, id);
  }

  const instructors = await prisma.user.findMany({ where: { instructorLabel: { not: null } }, select: { id: true, instructorLabel: true } });
  const instructorByLabel = new Map(instructors.map((i) => [i.instructorLabel!, i.id]));

  // Mevcut dersler kodunu korur; yeni derslere o önekte boşta olan ilk numara verilir (çakışma olmaz)
  const usedCodes = new Set((await prisma.course.findMany({ where: { term: opts.term }, select: { code: true } })).map((c) => c.code));
  const nextCode = (prefix: string) => {
    for (let n = 1; ; n++) {
      const code = `${prefix}-${String(n).padStart(2, "0")}`;
      if (!usedCodes.has(code)) {
        usedCodes.add(code);
        return code;
      }
    }
  };
  const courseIds: string[] = [];
  for (const p of plan.sort((a, b) => a.cohorts[0].program.localeCompare(b.cohorts[0].program) || a.cohorts[0].year - b.cohorts[0].year)) {
    const first = p.cohorts[0];
    const prefix = `${programAbbr(first.program)}${first.year}`;
    const weeklyHours = p.blocks.reduce((a, b) => a + b.hours, 0);
    const id = courseIdFor(opts.term, p.key);
    const prev = await prisma.course.findUnique({ where: { id }, select: { code: true } });
    const data = {
      code: prev?.code ?? nextCode(prefix),
      name: p.name,
      term: opts.term,
      instructorLabel: p.instructor,
      weeklyHours,
      totalHours: weeklyHours * opts.weeks,
      absenceLimitPct: opts.absenceLimitPct ?? 30,
    };
    const existing = await prisma.course.findUnique({ where: { id } });
    if (existing) {
      await prisma.course.update({ where: { id }, data: { ...data, instructorId: existing.instructorId ?? instructorByLabel.get(p.instructor ?? "") ?? null } });
    } else {
      await prisma.course.create({ data: { id, ...data, instructorId: instructorByLabel.get(p.instructor ?? "") ?? null } });
    }
    await prisma.courseSchedule.deleteMany({ where: { courseId: id } });
    await prisma.courseSchedule.createMany({
      data: p.blocks.map((b) => ({ courseId: id, dayOfWeek: b.day, startTime: b.start, endTime: b.end, hours: b.hours, classroomId: b.room ? roomIds.get(b.room)! : null })),
    });
    await prisma.courseCohort.deleteMany({ where: { courseId: id } });
    await prisma.courseCohort.createMany({ data: p.cohorts.map((c) => ({ courseId: id, cohortId: cohortIds.get(`${c.program}|${c.year}`)! })) });
    courseIds.push(id);
  }

  // Mevcut öğrencileri sınıf gruplarının derslerine kaydet
  const students = await prisma.user.findMany({ where: { role: "student", cohortId: { not: null }, studentNo: { not: null } } });
  for (const s of students) await enrollStudentInCohort(prisma, s.studentNo!, s.cohortId!, s.fullName);

  return { courses: courseIds.length, cohorts: cohortIds.size, classrooms: roomIds.size };
}

/** Öğrenciyi sınıf grubunun tüm derslerine kaydeder (kayıt olurken / program içe aktarılırken). */
export async function enrollStudentInCohort(prisma: PrismaClient, studentNo: string, cohortId: string, fullName?: string) {
  const courses = await prisma.courseCohort.findMany({ where: { cohortId }, select: { courseId: true } });
  if (!courses.length) return 0;
  const r = await prisma.enrollment.createMany({
    data: courses.map((c) => ({ courseId: c.courseId, studentNo, fullName: fullName ?? null })),
    skipDuplicates: true,
  });
  return r.count;
}

/** Hoca, programdaki kısaltmasıyla kayıt olunca sahipsiz derslerini üstlenir. */
export async function claimCoursesByLabel(prisma: PrismaClient, instructorId: string, label: string) {
  const r = await prisma.course.updateMany({ where: { instructorLabel: label, instructorId: null }, data: { instructorId } });
  return r.count;
}

/** Türkiye saatine göre bugün (1=Pzt..7=Paz) ve "HH:MM". */
export function istanbulNow(d = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const dow = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday")) + 1;
  return { dayOfWeek: dow, time: `${get("hour")}:${get("minute")}` };
}

/** Bugünkü programdan, şu ana en yakın (devam eden ya da 30 dk içinde başlayacak) blok. */
export function currentBlock<T extends { dayOfWeek: number; startTime: string; endTime: string }>(schedules: T[], now = istanbulNow()) {
  const today = schedules.filter((s) => s.dayOfWeek === now.dayOfWeek);
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const n = toMin(now.time);
  return today.find((s) => toMin(s.startTime) - 30 <= n && n <= toMin(s.endTime)) ?? null;
}
