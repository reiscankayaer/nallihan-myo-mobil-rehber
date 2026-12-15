import { afterAll, beforeAll, expect, it } from "vitest";
import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { blockCrossSite, clearSessionCookie, setSessionCookie } from "./auth.js";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.set("trust proxy", 1);
  app.use(blockCrossSite);
  app.post("/giris", async (req, res) => {
    await setSessionCookie(req, res, { id: "1", role: "student" });
    res.end();
  });
  app.post("/cikis", (req, res) => {
    clearSessionCookie(req, res);
    res.end();
  });
  app.use((_e: unknown, _q: express.Request, res: express.Response, _n: express.NextFunction) => void res.sendStatus(403));
  await new Promise<void>((ok) => (server = app.listen(0, "127.0.0.1", ok)));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => void server.close());

const post = (yol: string, headers: Record<string, string> = {}) => fetch(base + yol, { method: "POST", headers });

it("HTTPS'te giriş ve çıkış çerezi gömülü sayfada da geçerlidir", async () => {
  for (const yol of ["/giris", "/cikis"]) {
    const c = (await post(yol, { "x-forwarded-proto": "https" })).headers.get("set-cookie") ?? "";
    expect(c).toContain("SameSite=None");
    expect(c).toContain("Secure");
  }
});

it("HTTP'de (yerel deneme) çerez sameSite lax kalır", async () => {
  expect((await post("/giris")).headers.get("set-cookie")).toContain("SameSite=Lax");
});

it("başka siteden gelen istek reddedilir; sitenin kendisi ve mobil uygulama geçer", async () => {
  expect((await post("/giris", { "sec-fetch-site": "cross-site" })).status).toBe(403);
  expect((await post("/giris", { "sec-fetch-site": "same-origin" })).status).toBe(200);
  expect((await post("/giris")).status).toBe(200);
});
