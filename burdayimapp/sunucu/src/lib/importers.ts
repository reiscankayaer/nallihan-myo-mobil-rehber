/**
 * Hocanın yüklediği dosyaları yorumlar:
 *  - Öğrenci (yoklama) listesi: OBS/Excel çıktısındaki "Öğrenci No", "Adı Soyadı" (veya ayrı "Adı" + "Soyadı") sütunları
 *    başlıklardan bulunur; başlık yoksa 6-12 haneli sayıların olduğu sütun öğrenci no kabul edilir.
 *  - Ders programı: Burdayım Excel şablonu (Bölüm, Sınıf, Gün, Başlangıç, Bitiş, Ders, Hoca, Derslik) ya da
 *    bölümün PDF programı (scripts/parse_schedules.py ile).
 */
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";
import { HttpError } from "./auth.js";
import { DAY_NAMES, type ScheduleHalf, type ScheduleSlot } from "./schedule.js";
import { foldHeader, type Table } from "./tables.js";

// ---------------------------------------------------------------- Öğrenci listesi

export type RosterRow = { line: number; studentNo: string | null; fullName: string | null; error: string | null };
export type RosterParse = { rows: RosterRow[]; columns: { studentNo: string; fullName: string | null }; headerLine: number | null };

const NO_RE = /^\d{6,12}$/;
const isNoHeader = (h: string) => /^(ogrenci )?(no|numara|numarasi|ogr no)$|ogrenci no|ogrenci numara|student (no|id|number)/.test(h);
const isFullNameHeader = (h: string) => /^(ad soyad|adi soyadi|ad soyadi|adsoyad|isim soyisim|isim|ogrenci adi soyadi|ogrenci|name|full name)$/.test(h);
const isFirstHeader = (h: string) => /^(ad|adi|isim|first name)$/.test(h);
const isLastHeader = (h: string) => /^(soyad|soyadi|soyisim|last name)$/.test(h);

const cleanNo = (s: string) => s.replace(/\s/g, "").replace(/\.0$/, "");

export function parseRoster(table: Table): RosterParse {
  // Başlık satırını ilk 15 satırda ara
  let headerIdx = -1;
  let noCol = -1;
  for (let i = 0; i < Math.min(15, table.length) && headerIdx < 0; i++) {
    const folded = table[i].map(foldHeader);
    const c = folded.findIndex(isNoHeader);
    if (c >= 0) {
      headerIdx = i;
      noCol = c;
    }
  }

  let nameCol = -1;
  let firstCol = -1;
  let lastCol = -1;
  if (headerIdx >= 0) {
    const folded = table[headerIdx].map(foldHeader);
    nameCol = folded.findIndex(isFullNameHeader);
    if (nameCol < 0) {
      firstCol = folded.findIndex(isFirstHeader);
      lastCol = folded.findIndex(isLastHeader);
    }
  } else {
    // Başlık yok: en çok öğrenci no'ya benzeyen değeri içeren sütun
    const width = Math.max(...table.map((r) => r.length), 0);
    let best = 0;
    for (let c = 0; c < width; c++) {
      const hits = table.filter((r) => NO_RE.test(cleanNo(r[c] ?? ""))).length;
      if (hits > best) {
        best = hits;
        noCol = c;
      }
    }
    if (noCol < 0) throw new HttpError(400, "Dosyada öğrenci numarası sütunu bulunamadı. İlk satıra 'Öğrenci No' ve 'Ad Soyad' başlıklarını ekleyin ya da şablonu kullanın.");
    // Ad: öğrenci no'dan sonraki ilk metin sütunu
    for (let c = 0; c < width; c++) {
      if (c === noCol) continue;
      if (table.some((r) => /[a-zA-ZçğıöşüÇĞİÖŞÜ]{2}/.test(r[c] ?? ""))) {
        nameCol = c;
        break;
      }
    }
  }

  const header = headerIdx >= 0 ? table[headerIdx] : null;
  const rows: RosterRow[] = [];
  const seen = new Set<string>();
  for (let i = headerIdx + 1; i < table.length; i++) {
    const r = table[i];
    const rawNo = cleanNo(r[noCol] ?? "");
    const name =
      nameCol >= 0 ? r[nameCol] || null : firstCol >= 0 || lastCol >= 0 ? [r[firstCol] ?? "", r[lastCol] ?? ""].join(" ").trim() || null : null;
    if (!rawNo && !name) continue;
    // Altbilgi satırları ("Toplam 45 öğrenci" vb.) sessizce atlanır
    if (!rawNo && name && /toplam|imza|tarih|sayfa/i.test(name)) continue;
    let error: string | null = null;
    if (!rawNo) error = "Öğrenci no boş";
    else if (!NO_RE.test(rawNo)) error = "Öğrenci no 6-12 haneli sayı olmalı";
    else if (seen.has(rawNo)) error = "Dosyada tekrar ediyor";
    if (!error) seen.add(rawNo);
    rows.push({ line: i + 1, studentNo: rawNo || null, fullName: name ? name.slice(0, 100) : null, error });
  }
  if (!rows.some((r) => !r.error)) throw new HttpError(400, "Dosyada geçerli öğrenci numarası bulunamadı (6-12 haneli sayı).");

  const colName = (c: number) => (header ? header[c] || `${c + 1}. sütun` : `${c + 1}. sütun`);
  return {
    rows,
    headerLine: headerIdx >= 0 ? headerIdx + 1 : null,
    columns: {
      studentNo: colName(noCol),
      fullName: nameCol >= 0 ? colName(nameCol) : firstCol >= 0 || lastCol >= 0 ? [firstCol, lastCol].filter((c) => c >= 0).map(colName).join(" + ") : null,
    },
  };
}

// ---------------------------------------------------------------- Ders programı (Excel şablonu)

export type ScheduleIssue = { line: number; message: string };

const DAY_ALIASES: Record<string, number> = {
  pazartesi: 1, pzt: 1, pts: 1, "1": 1,
  sali: 2, sal: 2, "2": 2,
  carsamba: 3, crs: 3, car: 3, "3": 3,
  persembe: 4, prs: 4, per: 4, "4": 4,
  cuma: 5, cum: 5, "5": 5,
  cumartesi: 6, cmt: 6, "6": 6,
};

function parseDay(s: string) {
  const f = foldHeader(s).split(" ")[0] ?? "";
  return DAY_ALIASES[f] ?? null;
}

function parseTime(s: string) {
  const m = s.trim().match(/^(\d{1,2})[:.](\d{2})/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

function normalizeLabel(raw: string) {
  const letters = raw.toLocaleUpperCase("tr-TR").match(/[A-ZÇĞİÖŞÜ]/g) ?? [];
  return letters.length ? letters.join(".") + "." : null;
}

const SCHEDULE_COLUMNS = {
  program: (h: string) => /^(bolum|program|bolum program)/.test(h),
  year: (h: string) => /^(sinif|yil)/.test(h),
  day: (h: string) => /^gun/.test(h),
  start: (h: string) => /^(baslangic|basla|bas)/.test(h),
  end: (h: string) => /^(bitis|bit)/.test(h),
  course: (h: string) => /^(ders|ders adi)/.test(h),
  instructor: (h: string) => /^(hoca|ogretim|akademisyen|ogr gor|kisaltma)/.test(h),
  room: (h: string) => /^(derslik|sinif yeri|salon|yer)/.test(h),
  hours: (h: string) => /^(saat|ders saati)$/.test(h),
};

export function parseScheduleTable(table: Table): { halves: ScheduleHalf[]; issues: ScheduleIssue[] } {
  let headerIdx = -1;
  let cols: Partial<Record<keyof typeof SCHEDULE_COLUMNS, number>> = {};
  for (let i = 0; i < Math.min(10, table.length); i++) {
    const folded = table[i].map(foldHeader);
    const found: typeof cols = {};
    for (const [k, test] of Object.entries(SCHEDULE_COLUMNS) as [keyof typeof SCHEDULE_COLUMNS, (h: string) => boolean][]) {
      const c = folded.findIndex((h, idx) => test(h) && !Object.values(found).includes(idx));
      if (c >= 0) found[k] = c;
    }
    if (found.day != null && found.start != null && found.course != null) {
      headerIdx = i;
      cols = found;
      break;
    }
  }
  if (headerIdx < 0) {
    throw new HttpError(400, "Ders programı sütunları bulunamadı. İlk satırda en az 'Gün', 'Başlangıç', 'Bitiş', 'Ders' başlıkları olmalı — şablonu indirip kullanın.");
  }
  const missing = (["program", "year", "end"] as const).filter((k) => cols[k] == null);
  if (missing.length) throw new HttpError(400, `Ders programında şu sütunlar eksik: ${missing.map((m) => ({ program: "Bölüm", year: "Sınıf", end: "Bitiş" })[m]).join(", ")}.`);

  const issues: ScheduleIssue[] = [];
  const halves = new Map<string, ScheduleHalf>();
  const get = (r: string[], k: keyof typeof SCHEDULE_COLUMNS) => (cols[k] != null ? (r[cols[k]!] ?? "").trim() : "");

  for (let i = headerIdx + 1; i < table.length; i++) {
    const r = table[i];
    const line = i + 1;
    const program = get(r, "program");
    const course = get(r, "course");
    if (!program && !course) continue;
    const year = Number(get(r, "year").match(/\d/)?.[0]);
    const day = parseDay(get(r, "day"));
    const start = parseTime(get(r, "start"));
    const end = parseTime(get(r, "end"));
    const problems = [
      !program && "bölüm boş",
      !(year >= 1 && year <= 6) && "sınıf 1-6 arası olmalı",
      !day && `gün anlaşılamadı ("${get(r, "day")}")`,
      !start && "başlangıç saati SS:DD olmalı",
      !end && "bitiş saati SS:DD olmalı",
      start && end && toMin(end) <= toMin(start) && "bitiş başlangıçtan sonra olmalı",
      !course && "ders adı boş",
    ].filter(Boolean);
    if (problems.length) {
      issues.push({ line, message: problems.join(", ") });
      continue;
    }
    const hoursCell = Number(get(r, "hours").replace(",", "."));
    const hours = hoursCell > 0 ? Math.round(hoursCell) : Math.max(1, Math.round((toMin(end!) - toMin(start!)) / 60));
    const key = `${program}|${year}`;
    const half = halves.get(key) ?? { program, year, slots: [] };
    const instructorRaw = get(r, "instructor");
    const slot: ScheduleSlot = {
      day: day!,
      start: start!,
      end: end!,
      room: get(r, "room") || null,
      course,
      instructor: instructorRaw ? normalizeLabel(instructorRaw) : null,
      hours,
    };
    half.slots.push(slot);
    halves.set(key, half);
  }
  return { halves: [...halves.values()], issues };
}

// ---------------------------------------------------------------- Ders programı (PDF)

const here = path.dirname(fileURLToPath(import.meta.url));
const PARSER = path.resolve(here, "..", "..", "scripts", "parse_schedules.py");

function runPython(args: string[]): Promise<string> {
  const candidates = [process.env.PYTHON, "python3", "python"].filter(Boolean) as string[];
  return new Promise((resolve, reject) => {
    const tryNext = (i: number, lastErr: string) => {
      if (i >= candidates.length) return reject(new Error(lastErr));
      execFile(candidates[i], args, { maxBuffer: 20 * 1024 * 1024, timeout: 60_000, env: { ...process.env, PYTHONIOENCODING: "utf-8" } }, (err, stdout, stderr) => {
        if (!err && stdout.trim().startsWith("[")) return resolve(stdout);
        tryNext(i + 1, String(stderr || err?.message || "python çalışmadı"));
      });
    };
    tryNext(0, "");
  });
}

export async function parseSchedulePdf(buf: Buffer): Promise<ScheduleHalf[]> {
  const dir = await mkdtemp(path.join(tmpdir(), "burdayim-"));
  const file = path.join(dir, "program.pdf");
  try {
    await writeFile(file, buf);
    let out: string;
    try {
      out = await runPython([PARSER, file]);
    } catch (e) {
      const msg = (e as Error).message;
      if (/No module named 'pdfplumber'|not found|ENOENT|tanınmıyor|was not found/i.test(msg)) {
        throw new HttpError(400, "Sunucuda PDF okuyucu kurulu değil (Python + pdfplumber). Programı Excel şablonuyla yükleyin ya da yöneticiden 'pip install pdfplumber' kurmasını isteyin.");
      }
      throw new HttpError(400, "PDF okunamadı. Bölümün haftalık ders programı tablosu olduğundan emin olun ya da Excel şablonunu kullanın.");
    }
    const halves = (JSON.parse(out) as (ScheduleHalf & { source?: string })[])
      .filter((h) => h.year && h.slots.length)
      .map(({ source: _s, ...h }) => h);
    if (!halves.length) throw new HttpError(400, "PDF'te ders programı tablosu bulunamadı. Excel şablonunu kullanabilirsiniz.");
    return halves;
  } finally {
    rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

// ---------------------------------------------------------------- Şablonlar

function styleHeader(ws: ExcelJS.Worksheet) {
  const row = ws.getRow(1);
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
  row.alignment = { vertical: "middle" };
  row.height = 22;
  ws.views = [{ state: "frozen", ySplit: 1 }];
}

export async function rosterTemplate() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Öğrenci Listesi");
  ws.columns = [
    { header: "Öğrenci No", key: "no", width: 16 },
    { header: "Ad Soyad", key: "name", width: 32 },
  ];
  styleHeader(ws);
  ws.getColumn(1).numFmt = "@";
  ws.addRow({ no: "22290101", name: "Ayşe Yılmaz" });
  ws.addRow({ no: "22290102", name: "Mehmet Demir" });
  const info = wb.addWorksheet("Açıklama");
  info.getColumn(1).width = 100;
  [
    "Öğrenci listesi nasıl doldurulur?",
    "",
    "• 'Öğrenci No' zorunludur (6-12 haneli). 'Ad Soyad' isteğe bağlıdır; öğrenci uygulamaya kayıt olunca kendi adı görünür.",
    "• Örnek satırları silip kendi listenizi yapıştırın. OBS'den aldığınız Excel listesini de doğrudan yükleyebilirsiniz:",
    "  'Öğrenci No', 'Adı Soyadı' ya da ayrı 'Adı' + 'Soyadı' sütunları otomatik tanınır.",
    "• Yüklemeden önce önizleme gösterilir; hatalı satırlar kırmızı işaretlenir, hiçbir şey onayınız olmadan kaydedilmez.",
  ].forEach((t, i) => (info.addRow([t]).font = i === 0 ? { bold: true, size: 14 } : {}));
  return wb.xlsx.writeBuffer();
}

export async function scheduleTemplate() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Ders Programı");
  ws.columns = [
    { header: "Bölüm", key: "program", width: 30 },
    { header: "Sınıf", key: "year", width: 8 },
    { header: "Gün", key: "day", width: 12 },
    { header: "Başlangıç", key: "start", width: 11 },
    { header: "Bitiş", key: "end", width: 11 },
    { header: "Ders", key: "course", width: 36 },
    { header: "Hoca (kısaltma)", key: "instructor", width: 16 },
    { header: "Derslik", key: "room", width: 22 },
  ];
  styleHeader(ws);
  ws.getColumn(4).numFmt = "@";
  ws.getColumn(5).numFmt = "@";
  const sample = [
    ["Bilgisayar Programcılığı", 1, "Pazartesi", "09:00", "12:00", "Web Tasarım Temelleri", "U.T.", "Bil.Lab. 1"],
    ["Bilgisayar Programcılığı", 1, "Salı", "13:30", "15:30", "Algoritma ve Programlama", "A.K.", "Ek Bina-Z05"],
    ["Bilgisayar Programcılığı", 2, "Çarşamba", "09:00", "13:00", "Veri Tabanı Uygulamaları", "U.T.", "Bil.Lab. 1"],
  ];
  sample.forEach(([program, year, day, start, end, course, instructor, room]) => ws.addRow({ program, year, day, start, end, course, instructor, room }));
  // Gün sütununa açılır liste
  for (let r = 2; r <= 300; r++) {
    ws.getCell(`C${r}`).dataValidation = { type: "list", allowBlank: true, formulae: [`"${DAY_NAMES.slice(1, 7).join(",")}"`] };
  }
  const info = wb.addWorksheet("Açıklama");
  info.getColumn(1).width = 110;
  [
    "Ders programı nasıl doldurulur?",
    "",
    "• Her satır bir ders bloğudur: aynı gün art arda işlenen saatleri tek satırda yazın (ör. 09:00 - 12:00 = 3 ders saati).",
    "• Ders saati sayısı başlangıç-bitiş farkından hesaplanır. Farklıysa sona 'Saat' adlı bir sütun ekleyip sayıyı yazabilirsiniz.",
    "• Devamsızlık hakkı otomatik hesaplanır: haftalık ders saati × 14 hafta × %30.",
    "• 'Hoca (kısaltma)': programdaki baş harfler (ör. U.T.). Hoca bu kısaltmayla kayıt olunca ders hesabına bağlanır.",
    "• Aynı ders + aynı hoca + aynı saatler birden fazla bölüm/sınıfta varsa ORTAK ders olarak tek derse birleştirilir.",
    "• Öğrenciler kayıt olurken bölüm/sınıf seçer ve bu derslere otomatik kaydolur.",
    "• Bölümün PDF programı varsa onu da doğrudan yükleyebilirsiniz.",
  ].forEach((t, i) => (info.addRow([t]).font = i === 0 ? { bold: true, size: 14 } : {}));
  return wb.xlsx.writeBuffer();
}
