/**
 * Dosyadan içe aktarma (hoca paneli → "Dosya Yükle").
 * Her yükleme iki adımlıdır: önizleme (hiçbir şey kaydedilmez) → hocanın onayıyla kaydet.
 * Dosya ham gövde olarak gönderilir (Content-Type: application/octet-stream, ?filename=...).
 */
import express, { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/db.js";
import { HttpError, requireAuth } from "../lib/auth.js";
import { ownCourse } from "./courses.js";
import { fileKind, readTable } from "../lib/tables.js";
import { parseRoster, parseSchedulePdf, parseScheduleTable, rosterTemplate, scheduleTemplate, type ScheduleIssue } from "../lib/importers.js";
import { staffNamesByLabel } from "../lib/staff.js";
import { DAY_NAMES, courseIdFor, importSchedules, planCourses, programAbbr, type ScheduleHalf } from "../lib/schedule.js";

export const importsRouter = Router();
importsRouter.use(requireAuth("instructor"));

const rawFile = express.raw({ type: () => true, limit: "15mb" });

function uploaded(req: express.Request) {
  const buf = req.body as Buffer;
  if (!Buffer.isBuffer(buf) || buf.length === 0) throw new HttpError(400, "Dosya seçilmedi.");
  return { buf, filename: String(req.query.filename ?? "dosya") };
}

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

importsRouter.get("/templates/ogrenci-listesi.xlsx", async (_req, res) => {
  res.setHeader("Content-Type", XLSX);
  res.setHeader("Content-Disposition", 'attachment; filename="ogrenci-listesi-sablonu.xlsx"');
  res.send(Buffer.from(await rosterTemplate()));
});

importsRouter.get("/templates/ders-programi.xlsx", async (_req, res) => {
  res.setHeader("Content-Type", XLSX);
  res.setHeader("Content-Disposition", 'attachment; filename="ders-programi-sablonu.xlsx"');
  res.send(Buffer.from(await scheduleTemplate()));
});

// ------------------------------------------------------------------ Öğrenci listesi

importsRouter.post("/roster/preview", rawFile, async (req, res) => {
  const course = await ownCourse(String(req.query.courseId ?? ""), req.user!);
  const { buf, filename } = uploaded(req);
  const kind = fileKind(filename, buf);
  if (kind === "pdf") throw new HttpError(400, "Öğrenci listesi için Excel (.xlsx) veya CSV dosyası yükleyin.");
  const parsed = parseRoster(await readTable(buf, kind));

  const [enrolled, users] = await Promise.all([
    prisma.enrollment.findMany({ where: { courseId: course.id }, select: { studentNo: true, fullName: true } }),
    prisma.user.findMany({ where: { studentNo: { in: parsed.rows.map((r) => r.studentNo).filter(Boolean) as string[] } }, select: { studentNo: true } }),
  ]);
  const enrolledSet = new Set(enrolled.map((e) => e.studentNo));
  const registered = new Set(users.map((u) => u.studentNo));
  const inFile = new Set(parsed.rows.filter((r) => !r.error).map((r) => r.studentNo));

  const rows = parsed.rows.map((r) => ({
    ...r,
    status: r.error ? ("error" as const) : enrolledSet.has(r.studentNo!) ? ("existing" as const) : ("new" as const),
    registered: r.studentNo ? registered.has(r.studentNo) : false,
  }));
  res.json({
    course: { id: course.id, code: course.code, name: course.name },
    filename,
    columns: parsed.columns,
    headerLine: parsed.headerLine,
    rows,
    counts: {
      new: rows.filter((r) => r.status === "new").length,
      existing: rows.filter((r) => r.status === "existing").length,
      error: rows.filter((r) => r.status === "error").length,
    },
    notInFile: enrolled.filter((e) => !inFile.has(e.studentNo)),
  });
});

importsRouter.post("/roster/commit", async (req, res) => {
  const body = z
    .object({
      courseId: z.string(),
      students: z.array(z.object({ studentNo: z.string().regex(/^\d{6,12}$/), fullName: z.string().max(100).nullish() })).min(1).max(5000),
      removeMissing: z.boolean().default(false),
    })
    .parse(req.body);
  const course = await ownCourse(body.courseId, req.user!);

  const existing = await prisma.enrollment.findMany({ where: { courseId: course.id } });
  const byNo = new Map(existing.map((e) => [e.studentNo, e]));
  const toAdd = body.students.filter((s) => !byNo.has(s.studentNo));
  const toRename = body.students.filter((s) => s.fullName && byNo.has(s.studentNo) && byNo.get(s.studentNo)!.fullName !== s.fullName);
  const keep = new Set(body.students.map((s) => s.studentNo));
  const toRemove = body.removeMissing ? existing.filter((e) => !keep.has(e.studentNo)) : [];

  await prisma.$transaction([
    prisma.enrollment.createMany({ data: toAdd.map((s) => ({ courseId: course.id, studentNo: s.studentNo, fullName: s.fullName || null })), skipDuplicates: true }),
    ...toRename.map((s) => prisma.enrollment.update({ where: { id: byNo.get(s.studentNo)!.id }, data: { fullName: s.fullName } })),
    prisma.enrollment.deleteMany({ where: { id: { in: toRemove.map((e) => e.id) } } }),
  ]);
  const total = await prisma.enrollment.count({ where: { courseId: course.id } });
  res.json({ added: toAdd.length, updated: toRename.length, removed: toRemove.length, total });
});

// ------------------------------------------------------------------ Ders programı

const termSchema = z.string().trim().min(4).max(30);
const weeksSchema = z.coerce.number().int().min(1).max(30);

async function describePlan(halves: ScheduleHalf[], term: string, weeks: number) {
  const plan = planCourses(halves);
  const ids = plan.map((p) => courseIdFor(term, p.key));
  const [existing, instructors, cohorts, termCourses] = await Promise.all([
    prisma.course.findMany({ where: { id: { in: ids } }, select: { id: true, _count: { select: { enrollments: true, sessions: true } } } }),
    prisma.user.findMany({ where: { instructorLabel: { in: plan.map((p) => p.instructor).filter(Boolean) as string[] } }, select: { instructorLabel: true, fullName: true } }),
    prisma.cohort.findMany(),
    prisma.course.count({
      where: { term, id: { notIn: ids }, cohorts: { some: { cohort: { OR: halves.map((h) => ({ program: h.program, year: h.year })) } } } },
    }),
  ]);
  const existingById = new Map(existing.map((e) => [e.id, e]));
  const staffName = await staffNamesByLabel(prisma);
  const instructorName = new Map(instructors.map((i) => [i.instructorLabel!, i.fullName]));
  const cohortSet = new Set(cohorts.map((c) => `${c.program}|${c.year}`));

  const courses = plan
    .map((p, i) => {
      const weeklyHours = p.blocks.reduce((a, b) => a + b.hours, 0);
      const ex = existingById.get(ids[i]);
      return {
        id: ids[i],
        name: p.name,
        instructor: p.instructor,
        instructorName: p.instructor ? (staffName(p.instructor) ?? instructorName.get(p.instructor) ?? null) : null,
        cohorts: p.cohorts.map((c) => `${c.program} ${c.year}. sınıf`),
        cohortKey: `${p.cohorts[0].program}|${p.cohorts[0].year}`,
        codePrefix: `${programAbbr(p.cohorts[0].program)}${p.cohorts[0].year}`,
        blocks: p.blocks.map((b) => ({ day: b.day, dayName: DAY_NAMES[b.day], start: b.start, end: b.end, hours: b.hours, room: b.room })),
        weeklyHours,
        totalHours: weeklyHours * weeks,
        limitHours: Math.floor(weeklyHours * weeks * 0.3),
        status: ex ? ("existing" as const) : ("new" as const),
        enrollments: ex?._count.enrollments ?? 0,
      };
    })
    .sort((a, b) => a.cohortKey.localeCompare(b.cohortKey, "tr") || (a.blocks[0]?.day ?? 9) - (b.blocks[0]?.day ?? 9) || (a.blocks[0]?.start ?? "").localeCompare(b.blocks[0]?.start ?? ""));

  const cohortSummary = halves
    .map((h) => {
      const key = `${h.program}|${h.year}`;
      const mine = courses.filter((c) => c.cohorts.includes(`${h.program} ${h.year}. sınıf`));
      return { key, program: h.program, year: h.year, courseCount: mine.length, weeklyHours: mine.reduce((a, c) => a + c.weeklyHours, 0), isNew: !cohortSet.has(key) };
    })
    .sort((a, b) => a.program.localeCompare(b.program, "tr") || a.year - b.year);

  const rooms = new Set(plan.flatMap((p) => p.blocks.map((b) => b.room)).filter(Boolean));
  return {
    term,
    weeks,
    cohorts: cohortSummary,
    courses,
    stats: {
      courses: courses.length,
      newCourses: courses.filter((c) => c.status === "new").length,
      cohorts: cohortSummary.length,
      rooms: rooms.size,
      noInstructor: courses.filter((c) => !c.instructor).length,
      staleInTerm: termCourses,
    },
  };
}

importsRouter.post("/schedule/preview", rawFile, async (req, res) => {
  const { buf, filename } = uploaded(req);
  const term = termSchema.parse(req.query.term ?? "2026-2027 Güz");
  const weeks = weeksSchema.parse(req.query.weeks ?? 14);
  const kind = fileKind(filename, buf);

  let halves: ScheduleHalf[];
  let issues: ScheduleIssue[] = [];
  if (kind === "pdf") halves = await parseSchedulePdf(buf);
  else ({ halves, issues } = parseScheduleTable(await readTable(buf, kind)));
  if (!halves.length) throw new HttpError(400, issues.length ? "Dosyadaki satırların hiçbiri okunamadı. Aşağıdaki hataları düzeltip tekrar yükleyin." : "Dosyada ders bulunamadı.");

  res.json({ source: kind === "pdf" ? "pdf" : "table", filename, issues, halves, ...(await describePlan(halves, term, weeks)) });
});

const halvesSchema = z
  .array(
    z.object({
      program: z.string().trim().min(2).max(100),
      year: z.number().int().min(1).max(6),
      slots: z
        .array(
          z.object({
            day: z.number().int().min(1).max(7),
            start: z.string().regex(/^\d{2}:\d{2}$/),
            end: z.string().regex(/^\d{2}:\d{2}$/),
            room: z.string().max(60).nullable(),
            course: z.string().trim().min(1).max(150),
            instructor: z.string().max(20).nullable(),
            hours: z.number().int().min(1).max(12).optional(),
          }),
        )
        .max(500),
    }),
  )
  .min(1)
  .max(60);

importsRouter.post("/schedule/commit", async (req, res) => {
  const body = z.object({ halves: halvesSchema, term: termSchema, weeks: weeksSchema }).parse(req.body);
  const beforeEnroll = await prisma.enrollment.count();
  const result = await importSchedules(prisma, body.halves, { term: body.term, weeks: body.weeks });
  const enrolled = (await prisma.enrollment.count()) - beforeEnroll;
  const me = req.user!.role === "admin" ? null : await prisma.user.findUnique({ where: { id: req.user!.id }, select: { instructorLabel: true } });
  const mine = me?.instructorLabel ? await prisma.course.count({ where: { term: body.term, instructorId: req.user!.id } }) : 0;
  res.json({ ...result, enrolled, mine, myLabel: me?.instructorLabel ?? null });
});
