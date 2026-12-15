import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

export const classroomsRouter = Router();
classroomsRouter.use(requireAuth("instructor"));

classroomsRouter.get("/", async (_req, res) => {
  res.json({ classrooms: await prisma.classroom.findMany({ orderBy: [{ building: "asc" }, { name: "asc" }] }) });
});

const schema = z.object({
  name: z.string().trim().min(1).max(60),
  building: z.string().trim().min(1).max(120),
  lat: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().min(-90).max(90).nullable()),
  lng: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().min(-180).max(180).nullable()),
  radiusM: z.coerce.number().int().min(20).max(1000).default(75),
});

classroomsRouter.post("/", async (req, res) => {
  res.status(201).json({ classroom: await prisma.classroom.create({ data: schema.parse(req.body) }) });
});

classroomsRouter.patch("/:id", async (req, res) => {
  res.json({ classroom: await prisma.classroom.update({ where: { id: String(req.params.id) }, data: schema.partial().parse(req.body) }) });
});

classroomsRouter.delete("/:id", async (req, res) => {
  const id = String(req.params.id);
  await prisma.attendanceSession.updateMany({ where: { classroomId: id }, data: { classroomId: null } });
  await prisma.classroom.delete({ where: { id } });
  res.json({ ok: true });
});
