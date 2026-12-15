/**
 * Yüklenen tablo dosyasını (Excel .xlsx veya CSV) satır/sütun dizisine çevirir.
 * - Türkçe Excel'in CSV çıktısı: noktalı virgül ayraç + Windows-1254 kodlaması → otomatik algılanır.
 * - Excel'de sayı olarak tutulan öğrenci no'ları ve saat hücreleri (Date / gün kesri) metne çevrilir.
 */
import ExcelJS from "exceljs";
import { parse } from "csv-parse/sync";
import { HttpError } from "./auth.js";

export type Table = string[][];
export type FileKind = "xlsx" | "csv" | "pdf";

export function fileKind(filename: string, buf: Buffer): FileKind {
  if (buf.subarray(0, 4).toString("latin1") === "%PDF") return "pdf";
  if (buf[0] === 0x50 && buf[1] === 0x4b) return "xlsx"; // ZIP imzası (xlsx)
  if (buf[0] === 0xd0 && buf[1] === 0xcf) {
    throw new HttpError(400, "Eski Excel biçimi (.xls) desteklenmiyor. Excel'de 'Farklı Kaydet → Excel Çalışma Kitabı (.xlsx)' ile kaydedip tekrar yükleyin.");
  }
  const ext = filename.toLowerCase().split(".").pop();
  if (ext === "pdf") return "pdf";
  if (ext === "xlsx") return "xlsx";
  return "csv";
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Excel hücresi → düz metin. Saat hücreleri "HH:MM" olur. */
function cellText(cell: ExcelJS.Cell): string {
  const v = cell.value;
  if (v == null) return "";
  if (v instanceof Date) {
    // Excel saatleri 1899-12-30 tarihli UTC Date olarak gelir
    return v.getUTCFullYear() < 1901 ? `${pad(v.getUTCHours())}:${pad(v.getUTCMinutes())}` : v.toISOString().slice(0, 10);
  }
  if (typeof v === "number") {
    if (cell.numFmt && /h|s/i.test(cell.numFmt) && v < 1) {
      const m = Math.round(v * 24 * 60);
      return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
    }
    return String(v);
  }
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((r) => r.text).join("");
    if ("result" in v) return v.result == null ? "" : cellText({ value: v.result, numFmt: cell.numFmt } as ExcelJS.Cell);
    if ("text" in v) return String(v.text);
  }
  return String(v);
}

export async function readTable(buf: Buffer, kind: "xlsx" | "csv"): Promise<Table> {
  if (kind === "xlsx") {
    const wb = new ExcelJS.Workbook();
    try {
      await wb.xlsx.load(buf as unknown as ArrayBuffer);
    } catch {
      throw new HttpError(400, "Excel dosyası okunamadı. Dosyanın bozuk olmadığından emin olun.");
    }
    // Veri içeren ilk sayfa
    const ws = wb.worksheets.find((w) => w.actualRowCount > 0);
    if (!ws) throw new HttpError(400, "Excel dosyası boş.");
    // Boş satırlar da tutulur ki satır numaraları Excel'dekiyle aynı olsun
    const rows: Table = [];
    for (let r = 1; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const cells: string[] = [];
      for (let c = 1; c <= row.cellCount; c++) cells.push(cellText(row.getCell(c)).replace(/\s+/g, " ").trim());
      rows.push(cells);
    }
    return rows;
  }

  // CSV: UTF-8 değilse Türkçe Windows kodlaması
  let text = buf.toString("utf8");
  if (text.includes("�")) text = new TextDecoder("windows-1254").decode(buf);
  text = text.replace(/^﻿/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = firstLine.includes(";") ? ";" : firstLine.includes("\t") ? "\t" : ",";
  const rows: Table = parse(text, { delimiter, skip_empty_lines: false, trim: true, relax_column_count: true, relax_quotes: true });
  return rows;
}

/** Türkçe karakterleri ve büyük/küçük harfi yok sayarak başlık karşılaştırma. */
export function foldHeader(s: string) {
  return s
    .toLocaleLowerCase("tr-TR")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ş/g, "s")
    .replace(/ü/g, "u")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
