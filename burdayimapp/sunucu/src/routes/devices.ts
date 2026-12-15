import { Router } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/db.js";
import { HttpError, requireAuth } from "../lib/auth.js";
import { jwkSchema, keyIdOf } from "../lib/device.js";

export const devicesRouter = Router();

/**
 * Tarayıcının açık anahtarını hesaba bağlar (idempotent).
 * - Hesabın ilk cihazı: otomatik aktif.
 * - Sonraki cihazlar: "pending" → hoca/yönetici onayı gerekir; onaya kadar okutmalar "şüpheli" düşer.
 * - Aynı anahtar başka bir hesapta da kayıtlıysa (aynı telefondan başka hesaba giriş): "pending" + not.
 */
devicesRouter.post("/register", requireAuth("student"), async (req, res) => {
  const body = z.object({ publicKey: jwkSchema, label: z.string().max(120).default("Bilinmeyen cihaz") }).parse(req.body);
  const userId = req.user!.id;
  const keyId = keyIdOf(body.publicKey);

  const existing = await prisma.device.findUnique({ where: { userId_keyId: { userId, keyId } } });
  if (existing) return res.json({ device: publicDevice(existing) });

  const [ownCount, sharedWith] = await Promise.all([
    prisma.device.count({ where: { userId, status: { not: "revoked" } } }),
    prisma.device.findFirst({ where: { keyId, userId: { not: userId } }, include: { user: true } }),
  ]);

  const status = ownCount === 0 && !sharedWith ? "active" : "pending";
  const note = sharedWith
    ? `Bu cihaz başka bir hesapta da kayıtlı (${sharedWith.user.studentNo ?? sharedWith.user.email}).`
    : ownCount > 0
      ? "Hesaba yeni cihaz eklendi."
      : null;

  try {
    const device = await prisma.device.create({
      data: { userId, keyId, publicKey: body.publicKey, label: body.label, status, note },
    });
    res.status(201).json({ device: publicDevice(device) });
  } catch (e) {
    // Aynı anda gelen iki kayıt isteği: ikincisi mevcut kaydı döndürür
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const device = await prisma.device.findUniqueOrThrow({ where: { userId_keyId: { userId, keyId } } });
      return res.json({ device: publicDevice(device) });
    }
    throw e;
  }
});

devicesRouter.get("/mine", requireAuth("student"), async (req, res) => {
  const devices = await prisma.device.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: "desc" } });
  res.json({ devices: devices.map(publicDevice) });
});

/** Hocanın derslerindeki öğrencilerin onay bekleyen cihazları. */
devicesRouter.get("/pending", requireAuth("instructor"), async (req, res) => {
  const isAdmin = req.user!.role === "admin";
  const studentNos = isAdmin
    ? undefined
    : (
        await prisma.enrollment.findMany({
          where: { course: { instructorId: req.user!.id } },
          select: { studentNo: true },
          distinct: ["studentNo"],
        })
      ).map((e) => e.studentNo);

  const devices = await prisma.device.findMany({
    where: { status: "pending", user: studentNos ? { studentNo: { in: studentNos } } : undefined },
    include: { user: true },
    orderBy: { createdAt: "desc" },
  });
  res.json({
    devices: devices.map((d) => ({
      ...publicDevice(d),
      student: { fullName: d.user.fullName, studentNo: d.user.studentNo, email: d.user.email },
    })),
  });
});

async function assertCanManage(instructorId: string, role: string, deviceId: string) {
  const device = await prisma.device.findUnique({ where: { id: deviceId }, include: { user: true } });
  if (!device) throw new HttpError(404, "Cihaz bulunamadı.");
  if (role === "admin") return device;
  const enrolled = await prisma.enrollment.findFirst({
    where: { studentNo: device.user.studentNo ?? "-", course: { instructorId } },
  });
  if (!enrolled) throw new HttpError(403, "Bu öğrenci sizin derslerinizde kayıtlı değil.");
  return device;
}

devicesRouter.post("/:id/approve", requireAuth("instructor"), async (req, res) => {
  const id = String(req.params.id);
  await assertCanManage(req.user!.id, req.user!.role, id);
  const device = await prisma.device.update({ where: { id }, data: { status: "active" } });
  res.json({ device: publicDevice(device) });
});

devicesRouter.post("/:id/revoke", requireAuth("instructor"), async (req, res) => {
  const id = String(req.params.id);
  await assertCanManage(req.user!.id, req.user!.role, id);
  const device = await prisma.device.update({ where: { id }, data: { status: "revoked" } });
  res.json({ device: publicDevice(device) });
});

function publicDevice(d: { id: string; keyId: string; label: string; status: string; note: string | null; createdAt: Date; lastUsedAt: Date | null }) {
  return { id: d.id, keyId: d.keyId, label: d.label, status: d.status, note: d.note, createdAt: d.createdAt, lastUsedAt: d.lastUsedAt };
}
