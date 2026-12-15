/**
 * AKADEMİK KADRO API'si — /api/staff
 *   GET /api/staff : aktif hocalar. E-posta yalnız giriş yapmış kullanıcılara gönderilir.
 *   (Kayıt sayfası girişsiz kullanır: hoca listeden adını seçer, unvanı ve kısaltması otomatik dolar.)
 */
import { Router } from "express";
import { prisma } from "../lib/db.js";
import { readUser } from "../lib/auth.js";

export const staffRouter = Router();

staffRouter.get("/", async (req, res) => {
  const signedIn = !!(await readUser(req));
  const staff = await prisma.staff.findMany({ where: { active: true }, orderBy: [{ program: "asc" }, { name: "asc" }] });
  res.json({
    staff: staff.map((s) => ({ id: s.id, title: s.title, name: s.name, program: s.program, label: s.label, ...(signedIn ? { email: s.email } : {}) })),
    updatedAt: staff.reduce<Date | null>((a, s) => (!a || s.seenAt > a ? s.seenAt : a), null),
  });
});
