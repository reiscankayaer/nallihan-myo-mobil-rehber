import { Router } from "express";
import { prisma } from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";
import { summarize, type RecordStatus } from "../lib/attendance.js";
import { DAY_NAMES, istanbulNow } from "../lib/schedule.js";
import { staffNamesByLabel } from "../lib/staff.js";
import { FLAG_LABELS } from "./scan.js";

export const meRouter = Router();
meRouter.use(requireAuth("student"));

/** Öğrencinin ders bazında devamsızlık durumu + haftalık programı. */
meRouter.get("/attendance", async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, include: { cohort: true } });
  const enrollments = await prisma.enrollment.findMany({
    where: { studentNo: user.studentNo ?? "-" },
    include: {
      course: {
        include: {
          instructor: { select: { fullName: true } },
          schedules: { include: { classroom: { select: { name: true, building: true } } }, orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }] },
          sessions: {
            orderBy: { startedAt: "desc" },
            select: { id: true, hours: true, startedAt: true, endedAt: true, classroom: { select: { name: true, building: true } } },
          },
        },
      },
    },
  });
  const records = await prisma.attendanceRecord.findMany({
    where: { studentId: user.id },
    select: { sessionId: true, status: true, flagReasons: true, createdAt: true },
  });
  const staffName = await staffNamesByLabel(prisma);
  const bySession = new Map(records.map((r) => [r.sessionId, r]));
  const room = (c: { name: string; building: string } | null) => (c ? `${c.building} · ${c.name}` : null);

  const courses = enrollments
    .map(({ course }) => {
      const ended = course.sessions.filter((s) => s.endedAt);
      const sum = summarize(ended, (sid) => bySession.get(sid)?.status as RecordStatus | undefined, course.totalHours, course.absenceLimitPct);
      return {
        id: course.id,
        code: course.code,
        name: course.name,
        term: course.term,
        // Önce okulun resmi listesindeki unvan + ad, yoksa hesaptaki ad, o da yoksa kısaltma
        instructor: staffName(course.instructorLabel) ?? course.instructor?.fullName ?? course.instructorLabel ?? "—",
        totalHours: course.totalHours,
        weeklyHours: course.weeklyHours,
        absenceLimitPct: course.absenceLimitPct,
        activeSessionId: course.sessions.find((s) => !s.endedAt)?.id ?? null,
        schedule: course.schedules.map((s) => ({
          dayOfWeek: s.dayOfWeek,
          day: DAY_NAMES[s.dayOfWeek],
          startTime: s.startTime,
          endTime: s.endTime,
          hours: s.hours,
          classroom: room(s.classroom),
        })),
        ...sum,
        sessions: course.sessions.map((s) => {
          const r = bySession.get(s.id);
          return {
            id: s.id,
            startedAt: s.startedAt,
            hours: s.hours,
            active: !s.endedAt,
            classroom: room(s.classroom),
            status: (r?.status ?? null) as RecordStatus | null,
            flags: r?.flagReasons.map((f) => FLAG_LABELS[f] ?? f) ?? [],
          };
        }),
      };
    })
    .sort((a, b) => (a.schedule[0]?.dayOfWeek ?? 9) - (b.schedule[0]?.dayOfWeek ?? 9) || (a.schedule[0]?.startTime ?? "").localeCompare(b.schedule[0]?.startTime ?? ""));

  const now = istanbulNow();
  const today = courses
    .flatMap((c) => c.schedule.filter((s) => s.dayOfWeek === now.dayOfWeek).map((s) => ({ ...s, courseId: c.id, code: c.code, name: c.name, activeSessionId: c.activeSessionId })))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  res.json({
    cohort: user.cohort ? { id: user.cohort.id, program: user.cohort.program, year: user.cohort.year } : null,
    now,
    today,
    courses,
  });
});
