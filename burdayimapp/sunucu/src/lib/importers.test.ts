import { describe, expect, it } from "vitest";
import { parseRoster, parseScheduleTable } from "./importers.js";
import { planCourses } from "./schedule.js";

describe("öğrenci listesi", () => {
  it("OBS biçimi: başlık üstte başlık satırları, ayrı Adı/Soyadı, hatalı ve tekrar eden satırlar", () => {
    const r = parseRoster([
      ["SINIF LİSTESİ"],
      [],
      ["Sıra", "Öğrenci No", "Adı", "Soyadı"],
      ["1", "22290001", "Ali", "Kaya"],
      ["2", "2229A", "Hatalı", "Satır"],
      ["3", "22290001", "Ali", "Kaya"],
      ["Toplam 3 öğrenci"],
    ]);
    expect(r.headerLine).toBe(3);
    expect(r.columns.fullName).toBe("Adı + Soyadı");
    expect(r.rows.map((x) => [x.line, x.studentNo, x.fullName, !!x.error])).toEqual([
      [4, "22290001", "Ali Kaya", false],
      [5, "2229A", "Hatalı Satır", true],
      [6, "22290001", "Ali Kaya", true],
    ]);
  });

  it("başlıksız liste: numara sütunu içerikten bulunur", () => {
    const r = parseRoster([
      ["Ayşe Yılmaz", "22290101"],
      ["Mehmet Demir", "22290102"],
    ]);
    expect(r.rows.map((x) => [x.studentNo, x.fullName])).toEqual([
      ["22290101", "Ayşe Yılmaz"],
      ["22290102", "Mehmet Demir"],
    ]);
  });
});

describe("ders programı şablonu", () => {
  it("satırları bloklara çevirir; ders saati süreden hesaplanır; hatalı satırlar raporlanır", () => {
    const { halves, issues } = parseScheduleTable([
      ["Bölüm", "Sınıf", "Gün", "Başlangıç", "Bitiş", "Ders", "Hoca (kısaltma)", "Derslik"],
      ["Bilgisayar Programcılığı", "2", "Salı", "13:30", "17:30", "Veri Tabanı", "u.t", "Lab 1"],
      ["Bilgisayar Programcılığı", "2", "Perşembe", "9.00", "10.50", "Veri Tabanı", "U.T.", "Lab 1"],
      ["Bilgisayar Programcılığı", "2", "Pazar?", "10:00", "09:00", "", "", ""],
    ]);
    expect(issues).toHaveLength(1);
    expect(issues[0].line).toBe(4);
    const [course] = planCourses(halves);
    expect(course.instructor).toBe("U.T.");
    expect(course.blocks.map((b) => [b.day, b.start, b.end, b.hours])).toEqual([
      [2, "13:30", "17:30", 4],
      [4, "09:00", "10:50", 2],
    ]);
  });
});
