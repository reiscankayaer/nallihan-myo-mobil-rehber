import { Router } from "express";
import { z } from "zod";
import { parse } from "csv-parse/sync";
import ExcelJS from "exceljs";
import { prisma } from "../lib/db.js";
import { HttpError, requireAuth } from "../lib/auth.js";
import { summarize, type RecordStatus } from "../lib/attendance.js";
import { DAY_NAMES, currentBlock } from "../lib/schedule.js";

const scheduleInclude = {
  schedules: { include: { classroom: true }, orderBy: [{ dayOfWeek: "asc" as const }, { startTime: "asc" as const }] },
  cohorts: { include: { cohort: true } },
};

function shapeSchedule<T extends { dayOfWeek: number; startTime: string; endTime: string; hours: number; classroomId: string | null; classroom: { name: string; building: string } | null }>(s: T) {
  return {
    dayOfWeek: s.dayOfWeek,
    day: DAY_NAMES[s.dayOfWeek],
    startTime: s.startTime,
    endTime: s.endTime,
    hours: s.hours,
    classroomId: s.classroomId,
    classroom: s.classroom ? `${s.classroom.building} · ${s.classroom.name}` : null,
  };
}
const shapeCohorts = (cs: { cohort: { program: string; year: number } }[]) => cs.map((c) => `${c.cohort.program} ${c.cohort.year}. sınıf`);

export const coursesRouter = Router();
coursesRouter.use(requireAuth("instructor"));

export async function ownCourse(courseId: string, user: { id: string; role: string }) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) throw new HttpError(404, "Ders bulunamadı.");
  if (user.role !== "admin" && course.instructorId !== user.id) throw new HttpError(403, "Bu ders size ait değil.");
  return course;
}

coursesRouter.get("/", async (req, res) => {
  const where = req.user!.role === "admin" ? {} : { instructorId: req.user!.id };
  const courses = await prisma.course.findMany({
    where,
    orderBy: { code: "asc" },
    include: {
      _count: { select: { enrollments: true, sessions: true } },
      sessions: { where: { endedAt: null }, select: { id: true } },
      ...scheduleInclude,
    },
  });
  res.json({
    courses: courses
      .map(({ sessions, _count, schedules, cohorts, ...c }) => ({
        ...c,
        enrollmentCount: _count.enrollments,
        sessionCount: _count.sessions,
        activeSessionId: sessions[0]?.id ?? null,
        schedule: schedules.map(shapeSchedule),
        cohorts: shapeCohorts(cohorts),
        nowBlock: (() => {
          const b = currentBlock(schedules);
          return b ? shapeSchedule(b) : null;
        })(),
      }))
      .sort((a, b) => (a.schedule[0]?.dayOfWeek ?? 9) - (b.schedule[0]?.dayOfWeek ?? 9) || (a.schedule[0]?.startTime ?? "").localeCompare(b.schedule[0]?.startTime ?? "")),
  });
});

const courseSchema = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(150),
  term: z.string().trim().min(4).max(30),
  absenceLimitPct: z.coerce.number().int().min(0).max(100).default(30),
  totalHours: z.coerce.number().int().min(1).max(500).default(42),
});

coursesRouter.post("/", async (req, res) => {
  const body = courseSchema.parse(req.body);
  const course = await prisma.course.create({ data: { ...body, instructorId: req.user!.id } });
  res.status(201).json({ course });
});

coursesRouter.patch("/:id", async (req, res) => {
  const course = await ownCourse(String(req.params.id), req.user!);
  const body = courseSchema.partial().parse(req.body);
  res.json({ course: await prisma.course.update({ where: { id: course.id }, data: body }) });
});

coursesRouter.delete("/:id", async (req, res) => {
  const course = await ownCourse(String(req.params.id), req.user!);
  await prisma.course.delete({ where: { id: course.id } });
  res.json({ ok: true });
});

/** Ders detayı: öğrenci listesi + her öğrencinin devamsızlık özeti + oturumlar. */
export async function courseOverview(courseId: string) {
  const { schedules, cohorts, ...course } = await prisma.course.findUniqueOrThrow({ where: { id: courseId }, include: scheduleInclude });
  const [enrollments, sessions] = await Promise.all([
    prisma.enrollment.findMany({ where: { courseId }, orderBy: { studentNo: "asc" } }),
    prisma.attendanceSession.findMany({
      where: { courseId },
      orderBy: { startedAt: "asc" },
      include: { classroom: true, _count: { select: { records: true } } },
    }),
  ]);
  const users = await prisma.user.findMany({
    where: { studentNo: { in: enrollments.map((e) => e.studentNo) } },
    select: { id: true, studentNo: true, fullName: true },
  });
  const userByNo = new Map(users.map((u) => [u.studentNo!, u]));
  const records = await prisma.attendanceRecord.findMany({
    where: { sessionId: { in: sessions.map((s) => s.id) } },
    select: { sessionId: true, studentId: true, status: true },
  });
  const statusMap = new Map(records.map((r) => [`${r.sessionId}:${r.studentId}`, r.status as RecordStatus]));
  const ended = sessions.filter((s) => s.endedAt);

  const roster = enrollments.map((e) => {
    const u = userByNo.get(e.studentNo);
    const sum = summarize(
      ended,
      (sid) => (u ? statusMap.get(`${sid}:${u.id}`) : undefined),
      course.totalHours,
      course.absenceLimitPct,
    );
    return {
      enrollmentId: e.id,
      studentNo: e.studentNo,
      fullName: u?.fullName ?? e.fullName ?? "—",
      userId: u?.id ?? null,
      registered: !!u,
      ...sum,
      statuses: Object.fromEntries(sessions.map((s) => [s.id, u ? (statusMap.get(`${s.id}:${u.id}`) ?? null) : null])),
    };
  });

  const now = currentBlock(schedules);
  return {
    course: { ...course, schedule: schedules.map(shapeSchedule), cohorts: shapeCohorts(cohorts), nowBlock: now ? shapeSchedule(now) : null },
    roster,
    sessions: sessions.map(({ secret: _secret, _count, ...s }) => ({ ...s, recordCount: _count.records })),
  };
}

coursesRouter.get("/:id", async (req, res) => {
  const course = await ownCourse(String(req.params.id), req.user!);
  res.json(await courseOverview(course.id));
});

/**
 * CSV ile öğrenci listesi içe aktarma. Beklenen sütunlar: ogrenci_no, ad_soyad (başlık satırı isteğe bağlı).
 * Ayraç olarak virgül veya noktalı virgül (Türkçe Excel) kabul edilir.
 */
coursesRouter.post("/:id/enrollments/import", async (req, res) => {
  const course = await ownCourse(String(req.params.id), req.user!);
  const { csv } = z.object({ csv: z.string().min(1).max(2_000_000) }).parse(req.body);
  const firstLine = csv.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = firstLine.includes(";") ? ";" : firstLine.includes("\t") ? "\t" : ",";
  const rows: string[][] = parse(csv.replace(/^﻿/, ""), { delimiter, skip_empty_lines: true, trim: true, relax_column_count: true });

  const items: { studentNo: string; fullName: string | null }[] = [];
  const skipped: string[] = [];
  for (const row of rows) {
    const no = (row[0] ?? "").replace(/\s/g, "");
    if (!/^\d{6,12}$/.test(no)) {
      if (items.length || skipped.length) skipped.push(row.join(delimiter));
      else skipped.push(`(başlık) ${row.join(delimiter)}`);
      continue;
    }
    items.push({ studentNo: no, fullName: row[1] || null });
  }
  const result = await prisma.enrollment.createMany({
    data: items.map((i) => ({ ...i, courseId: course.id })),
    skipDuplicates: true,
  });
  res.json({ added: result.count, total: items.length, skipped });
});

coursesRouter.post("/:id/enrollments", async (req, res) => {
  const course = await ownCourse(String(req.params.id), req.user!);
  const body = z
    .object({ studentNo: z.string().trim().regex(/^\d{6,12}$/, "Öğrenci no 6-12 haneli olmalı."), fullName: z.string().trim().max(100).optional() })
    .parse(req.body);
  const enrollment = await prisma.enrollment.upsert({
    where: { courseId_studentNo: { courseId: course.id, studentNo: body.studentNo } },
    create: { courseId: course.id, studentNo: body.studentNo, fullName: body.fullName || null },
    update: { fullName: body.fullName || undefined },
  });
  res.status(201).json({ enrollment });
});

coursesRouter.delete("/:id/enrollments/:enrollmentId", async (req, res) => {
  const course = await ownCourse(String(req.params.id), req.user!);
  await prisma.enrollment.deleteMany({ where: { id: String(req.params.enrollmentId), courseId: course.id } });
  res.json({ ok: true });
});

const STATUS_LABEL: Record<RecordStatus, string> = {
  present: "+",
  manual: "+ (M)",
  excused: "Mazeretli",
  flagged: "Şüpheli",
  rejected: "-",
};

/** Dönem sonu devamsızlık raporu (Excel). */
coursesRouter.get("/:id/report.xlsx", async (req, res) => {
  const course = await ownCourse(String(req.params.id), req.user!);
  const { roster, sessions } = await courseOverview(course.id);
  const ended = sessions.filter((s) => s.endedAt);

  const wb = new ExcelJS.Workbook();
  wb.creator = "BurdayımAPP";
  const ws = wb.addWorksheet("Devamsızlık");
  const dateFmt = new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

  ws.addRow([`${course.code} - ${course.name} (${course.term})`]);
  ws.addRow([`Toplam ders saati: ${course.totalHours}  •  Devamsızlık sınırı: %${course.absenceLimitPct}`]);
  ws.addRow([]);
  const header = ["Öğrenci No", "Ad Soyad", ...ended.map((s) => `${dateFmt.format(s.startedAt)} (${s.hours}s)`), "Devamsız Saat", "Sınır (saat)", "Durum"];
  const headerRow = ws.addRow(header);
  headerRow.font = { bold: true };
  headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE5E7EB" } };

  for (const r of roster) {
    const row = ws.addRow([
      r.studentNo,
      r.fullName,
      ...ended.map((s) => {
        const st = r.statuses[s.id] as RecordStatus | null;
        return st ? STATUS_LABEL[st] : "-";
      }),
      r.absentHours,
      r.limitHours,
      r.risk === "failed" ? "Devamsızlıktan kaldı" : r.risk === "warning" ? "Sınıra yakın" : "Devam ediyor",
    ]);
    if (r.risk === "failed") row.getCell(header.length).font = { color: { argb: "FFB91C1C" }, bold: true };
  }
  ws.getColumn(1).width = 14;
  ws.getColumn(2).width = 28;
  for (let i = 3; i <= header.length; i++) ws.getColumn(i).width = 14;
  ws.views = [{ state: "frozen", xSplit: 2, ySplit: 4 }];

  ws.addRow([]);
  ws.addRow(["Açıklama: + katıldı, + (M) hoca tarafından eklendi, Mazeretli devamsızlık sayılmaz, Şüpheli = hoca onayı bekliyor, - katılmadı"]);

  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(course.code)}-devamsizlik.xlsx"`);
  await wb.xlsx.write(res);
  res.end();
});
