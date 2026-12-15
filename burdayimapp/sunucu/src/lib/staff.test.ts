import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { applyStaff, labelOf, parseStaffPage, splitTitle, staffNamesByLabel } from "./staff.js";

const card = (name: string, mail: string, program = "Bilgisayar Programcılığı Programı") => `
<article class="nmyo-v2-academic-card"><div class="photo"><span class="screen-reader-text">${name}</span></div>
<h3>${name}</h3>
<p class="nmyo-v2-academic-program">${program}</p>
<a href="mailto:${mail}" aria-label="${name}">${mail}</a></article>`;

describe("akademik kadro", () => {
  it("unvanı addan ayırır", () => {
    expect(splitTitle("Öğr. Gör. Dr. Ufuk TANYERİ")).toEqual({ title: "Öğr. Gör. Dr.", name: "Ufuk TANYERİ" });
    expect(splitTitle("Dr. Öğr. Üyesi Ayhan AYDIN")).toEqual({ title: "Dr. Öğr. Üyesi", name: "Ayhan AYDIN" });
    expect(splitTitle("Prof. Dr. Ali Veli")).toEqual({ title: "Prof. Dr.", name: "Ali Veli" });
    expect(splitTitle("Ali Veli")).toEqual({ title: "", name: "Ali Veli" });
  });
  it("kısaltmayı ders programındaki biçimde üretir", () => {
    expect(labelOf("Rüveyda Nur KAPLAN")).toBe("R.N.K.");
    expect(labelOf("izzet yavuz")).toBe("İ.Y.");
  });
  it("sayfadaki kartları okur, e-postasız kartı atlar", () => {
    const html = card("Öğr. Gör. Salih ERDURUCAN", "Serdurucan@ankara.edu.tr") + card("Öğr. Gör. A &amp; B", "ab@ankara.edu.tr", "X") + "<article><h3>Boş</h3></article>";
    expect(parseStaffPage(html)).toEqual([
      { email: "serdurucan@ankara.edu.tr", title: "Öğr. Gör.", name: "Salih ERDURUCAN", program: "Bilgisayar Programcılığı" },
      { email: "ab@ankara.edu.tr", title: "Öğr. Gör.", name: "A & B", program: "X" },
    ]);
  });
  it("sayfa bozuk ya da yarım gelirse mevcut listeye dokunmaz", async () => {
    const tx = vi.fn();
    const prisma = { staff: { findMany: async () => Array.from({ length: 10 }, (_, i) => ({ email: `${i}@x.tr`, active: true })) }, $transaction: tx } as never;
    await expect(applyStaff(prisma, parseStaffPage("<html>bakım</html>"))).rejects.toThrow(/beklenenden kısa/);
    expect(tx).not.toHaveBeenCalled();
  });
  it("aynı kısaltmada iki hoca varsa ad göstermez", async () => {
    const rows = [["S.E.", "Salih E"], ["A.B.", "Ali B"], ["A.B.", "Ayşe B"]].map(([label, name]) => ({ label, name, title: "Öğr. Gör." }));
    const nameOf = await staffNamesByLabel({ staff: { findMany: async () => rows } } as never);
    expect(nameOf("S.E.")).toBe("Öğr. Gör. Salih E");
    expect(nameOf("A.B.")).toBeNull();
    expect(nameOf(null)).toBeNull();
  });
  it("projeyle gelen hazır liste geçerli", () => {
    const { staff } = JSON.parse(readFileSync(new URL("../../prisma/staff.json", import.meta.url), "utf8"));
    expect(staff.length).toBeGreaterThanOrEqual(10);
    expect(staff.every((s: { email: string; name: string; title: string }) => s.email.endsWith("@ankara.edu.tr") && s.name && s.title)).toBe(true);
  });
});
