import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/db.js";
import { config } from "../lib/config.js";
import { HttpError, clearSessionCookie, issueSession, readUser } from "../lib/auth.js";
import { claimCoursesByLabel, enrollStudentInCohort } from "../lib/schedule.js";

export const authRouter = Router();

/** Kayıt ekranındaki bölüm/sınıf listesi (herkese açık). */
authRouter.get("/cohorts", async (_req, res) => {
  const cohorts = await prisma.cohort.findMany({ orderBy: [{ program: "asc" }, { year: "asc" }] });
  res.json({ cohorts });
});

const registerSchema = z.object({
  fullName: z.string().trim().min(3, "Ad soyad en az 3 karakter olmalı.").max(100),
  email: z.string().trim().toLowerCase().email("Geçerli bir e-posta girin."),
  password: z.string().min(8, "Şifre en az 8 karakter olmalı.").max(200),
  studentNo: z.string().trim().regex(/^\d{6,12}$/, "Öğrenci numarası 6-12 haneli olmalı.").optional(),
  cohortId: z.string().optional(),
  inviteCode: z.string().trim().optional(),
  /** Akademisyen: ders programındaki kısaltma, ör. "U.T." */
  instructorLabel: z.string().trim().max(12).optional(),
  kvkk: z.literal(true, { error: "Aydınlatma metnini onaylamanız gerekiyor." }),
});

function normalizeLabel(raw: string) {
  const letters = raw.toLocaleUpperCase("tr-TR").match(/[A-ZÇĞİÖŞÜ]/g) ?? [];
  return letters.length ? letters.join(".") + "." : null;
}

authRouter.post("/register", async (req, res) => {
  const body = registerSchema.parse(req.body);
  const asInstructor = !!body.inviteCode;
  let label: string | null = null;

  if (asInstructor) {
    if (!config.instructorInviteCode || body.inviteCode !== config.instructorInviteCode) {
      throw new HttpError(400, "Akademisyen davet kodu geçersiz.");
    }
    label = body.instructorLabel ? normalizeLabel(body.instructorLabel) : null;
    if (label && (await prisma.user.findUnique({ where: { instructorLabel: label } }))) {
      throw new HttpError(409, `${label} kısaltması başka bir hesaba bağlı. Bölüm sekreterliğiyle iletişime geçin.`);
    }
  } else {
    if (!body.studentNo) throw new HttpError(400, "Öğrenci numarası zorunlu.");
    const domain = body.email.split("@")[1];
    if (config.allowedEmailDomains.length && !config.allowedEmailDomains.includes(domain)) {
      throw new HttpError(400, `Sadece şu alan adlarıyla kayıt olunabilir: ${config.allowedEmailDomains.join(", ")}`);
    }
    if (body.cohortId && !(await prisma.cohort.findUnique({ where: { id: body.cohortId } }))) {
      throw new HttpError(400, "Bölüm/sınıf bulunamadı.");
    }
  }

  const exists = await prisma.user.findFirst({
    where: { OR: [{ email: body.email }, ...(body.studentNo && !asInstructor ? [{ studentNo: body.studentNo }] : [])] },
  });
  if (exists) throw new HttpError(409, "Bu e-posta veya öğrenci numarası zaten kayıtlı.");

  const user = await prisma.user.create({
    data: {
      fullName: body.fullName,
      email: body.email,
      passwordHash: await bcrypt.hash(body.password, 10),
      role: asInstructor ? "instructor" : "student",
      studentNo: asInstructor ? null : body.studentNo,
      cohortId: asInstructor ? null : (body.cohortId ?? null),
      instructorLabel: label,
      kvkkAcceptedAt: new Date(),
    },
  });

  // Ders programıyla bağla
  let linked = 0;
  if (user.role === "student" && user.cohortId && user.studentNo) {
    linked = await enrollStudentInCohort(prisma, user.studentNo, user.cohortId, user.fullName);
  } else if (user.role === "instructor" && label) {
    linked = await claimCoursesByLabel(prisma, user.id, label);
  }

  const token = await issueSession(req, res, { id: user.id, role: user.role });
  res.status(201).json({ user: publicUser(user), token, linkedCourses: linked });
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase(),
  password: z.string().min(1),
});

authRouter.post("/login", async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, "E-posta veya şifre hatalı.");
  }
  const token = await issueSession(req, res, { id: user.id, role: user.role });
  res.json({ user: publicUser(user), token });
});

authRouter.post("/logout", (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

authRouter.get("/me", async (req, res) => {
  const u = await readUser(req);
  if (!u) return res.json({ user: null });
  const user = await prisma.user.findUnique({ where: { id: u.id } });
  if (!user) {
    clearSessionCookie(req, res);
    return res.json({ user: null });
  }
  res.json({ user: publicUser(user) });
});

export function publicUser(u: {
  id: string;
  fullName: string;
  email: string;
  role: string;
  studentNo: string | null;
  cohortId?: string | null;
  instructorLabel?: string | null;
}) {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    studentNo: u.studentNo,
    cohortId: u.cohortId ?? null,
    instructorLabel: u.instructorLabel ?? null,
  };
}
