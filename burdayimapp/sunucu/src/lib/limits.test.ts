import { afterAll, beforeAll, expect, it } from "vitest";
import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { loginLimits, registerLimits } from "./limits.js";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.post("/giris", loginLimits(), (req, res) => void res.sendStatus(req.body.password === "dogru" ? 200 : 401));
  app.post("/kayit", registerLimits(), (_req, res) => void res.sendStatus(400));
  await new Promise<void>((ok) => (server = app.listen(0, "127.0.0.1", ok)));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => void server.close());

const post = async (yol: string, body: object) =>
  (await fetch(base + yol, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).status;

it("aynı ağdan 100 öğrencinin doğru girişi engellenmez", async () => {
  for (let i = 0; i < 100; i++) expect(await post("/giris", { email: `o${i}@x.tr`, password: "dogru" })).toBe(200);
});

it("bir hesapta 10 hatalı denemeden sonra yalnızca o hesap kilitlenir", async () => {
  for (let i = 0; i < 10; i++) expect(await post("/giris", { email: "a@x.tr", password: "yanlis" })).toBe(401);
  expect(await post("/giris", { email: " A@x.tr ", password: "yanlis" })).toBe(429);
  expect(await post("/giris", { email: "b@x.tr", password: "dogru" })).toBe(200);
});

it("davet kodu denemesi 20'de durur, öğrenci kaydı sürer", async () => {
  for (let i = 0; i < 20; i++) expect(await post("/kayit", { inviteCode: "x" })).toBe(400);
  expect(await post("/kayit", { inviteCode: "x" })).toBe(429);
  expect(await post("/kayit", {})).toBe(400);
});
