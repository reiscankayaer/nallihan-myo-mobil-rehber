/**
 * AKADEMİK KADRO (hocaların unvanı, adı ve programı)
 *   1. Okulun web sitesindeki "Akademik Personel" sayfasını okur (sitenin kendi JSON arayüzünden).
 *   2. Listeyi veritabanına işler: yeni hoca eklenir, unvanı değişen güncellenir, listeden çıkan pasif olur.
 *   3. Ders programındaki kısaltmayı (ör. "S.E.") gerçek ada çevirir ("Öğr. Gör. Salih ERDURUCAN").
 *
 * AVESİS kullanılmaz: programların erişimine kapalıdır (bot koruması) ve açık bir API'si yoktur.
 * Otomatik güncelleme yalnız STAFF_SYNC_URL doluysa çalışır. Okul sitesinin robots.txt'i otomatik
 * programlara izin vermediği için bu ayar, okulun bilgi işlem onayı alınmadan açılmamalıdır.
 * Ayar kapalıyken prisma/staff.json içindeki hazır liste kullanılır.
 */
import type { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";

export type StaffEntry = { email: string; title: string; name: string; program: string | null };

/** Okul sitesindeki sayfanın JSON adresi (WordPress REST). */
export const DEFAULT_STAFF_URL =
  "https://nallihanmyo.ankara.edu.tr/wp-json/wp/v2/pages?slug=akademik-personel-yeni-tasarim&_fields=modified,content";

// ── 1. METİN YARDIMCILARI ────────────────────────────────────────────────────
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
function plain(html: string) {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (m, d, h, n) => (d ? String.fromCodePoint(+d) : h ? String.fromCodePoint(parseInt(h, 16)) : (ENTITIES[n] ?? m)))
    .replace(/\s+/g, " ")
    .trim();
}

/** "Öğr. Gör. Dr. Ufuk TANYERİ" → unvan "Öğr. Gör. Dr.", ad "Ufuk TANYERİ" */
export function splitTitle(full: string) {
  const m = full.match(/^((?:(?:Prof|Doç|Dr|Öğr|Gör|Arş|Uzm|Okt)\.\s*|Üyesi\s+)+)(.+)$/u);
  return m ? { title: m[1].replace(/\s+/g, " ").trim(), name: m[2].trim() } : { title: "", name: full.trim() };
}

/** "Rüveyda Nur KAPLAN" → "R.N.K." (ders programındaki kısaltma biçimi) */
export function labelOf(name: string) {
  return name
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((w) => w[0].toLocaleUpperCase("tr-TR") + ".")
    .join("");
}

// ── 2. SAYFAYI OKU ───────────────────────────────────────────────────────────
/** Her hoca sayfada bir <article> kartıdır: <h3> ad, <p> program, mailto: e-posta. */
export function parseStaffPage(html: string): StaffEntry[] {
  const out = new Map<string, StaffEntry>();
  for (const card of html.split(/<article\b/i).slice(1)) {
    const heading = card.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i)?.[1];
    const email = card.match(/mailto:([^"'?\s>]+)/i)?.[1]?.toLowerCase();
    if (!heading || !email || !/^[^@]+@[^@]+\.[a-z]+$/.test(email)) continue;
    const { title, name } = splitTitle(plain(heading));
    if (name.length < 3 || name.length > 100) continue;
    const program = card.match(/<\/h3>\s*<p[^>]*>([\s\S]*?)<\/p>/i)?.[1];
    out.set(email, { email, title, name, program: program ? plain(program).replace(/\s+Programı$/, "") : null });
  }
  return [...out.values()];
}

// ── 3. VERİTABANINA İŞLE ─────────────────────────────────────────────────────
export async function applyStaff(prisma: PrismaClient, list: StaffEntry[], seenAt = new Date()) {
  const before = await prisma.staff.findMany();
  const active = before.filter((s) => s.active).length;
  // Sayfanın tasarımı değişir ya da yarım gelirse listeyi yanlışlıkla boşaltma
  if (list.length < 3 || list.length < active / 2) {
    throw new Error(`Hoca listesi beklenenden kısa (${list.length}, önceki ${active}); değişiklik yapılmadı.`);
  }
  const known = new Map(before.map((s) => [s.email, s]));
  const emails = list.map((s) => s.email);
  const rows = list.map((s) => ({ ...s, label: labelOf(s.name) }));
  await prisma.$transaction([
    ...rows.map((s) => prisma.staff.upsert({ where: { email: s.email }, update: { ...s, active: true, seenAt }, create: { ...s, seenAt } })),
    prisma.staff.updateMany({ where: { email: { notIn: emails }, active: true }, data: { active: false } }),
  ]);
  return {
    total: list.length,
    added: list.filter((s) => !known.get(s.email)?.active).map((s) => `${s.title} ${s.name}`.trim()),
    removed: before.filter((s) => s.active && !emails.includes(s.email)).map((s) => `${s.title} ${s.name}`.trim()),
  };
}

/** Tablo boşsa projeyle gelen hazır listeyi yükler (internet gerekmez). */
export async function ensureStaff(prisma: PrismaClient) {
  if (await prisma.staff.count()) return;
  const snap = JSON.parse(readFileSync(new URL("../../prisma/staff.json", import.meta.url), "utf8")) as { fetchedAt: string; staff: StaffEntry[] };
  await applyStaff(prisma, snap.staff, new Date(snap.fetchedAt));
}

/** Okul sitesinden güncel listeyi çeker ve işler. */
export async function syncStaff(prisma: PrismaClient, url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { "User-Agent": "Burdayim-Yoklama/1.0", Accept: "application/json" } });
  if (!res.ok) throw new Error(`Okul sitesi ${res.status} döndürdü.`);
  const pages = (await res.json()) as { content?: { rendered?: string } }[];
  return applyStaff(prisma, parseStaffPage(pages[0]?.content?.rendered ?? ""));
}

const DAY = 24 * 60 * 60_000;
/** Sunucu açıkken günde bir kez günceller. Hata olursa eski liste kalır, yoklama etkilenmez. */
export function scheduleStaffSync(prisma: PrismaClient, url: string) {
  const tick = async () => {
    try {
      const last = await prisma.staff.aggregate({ _max: { seenAt: true } });
      if (last._max.seenAt && Date.now() - last._max.seenAt.getTime() < DAY) return;
      const r = await syncStaff(prisma, url);
      console.log(`Hoca listesi güncellendi: ${r.total} kişi` + (r.added.length ? `, yeni: ${r.added.join(", ")}` : "") + (r.removed.length ? `, ayrılan: ${r.removed.join(", ")}` : ""));
    } catch (e) {
      console.error("Hoca listesi güncellenemedi:", (e as Error).message);
    }
  };
  void tick();
  setInterval(tick, 60 * 60_000).unref();
}

// ── 4. KISALTMADAN GERÇEK ADA ────────────────────────────────────────────────
/** "S.E." → "Öğr. Gör. Salih ERDURUCAN". Aynı kısaltmada iki hoca varsa yanlış ad göstermemek için atlanır. */
export async function staffNamesByLabel(prisma: PrismaClient) {
  const names = new Map<string, string | null>();
  for (const s of await prisma.staff.findMany({ where: { active: true } })) {
    names.set(s.label, names.has(s.label) ? null : `${s.title} ${s.name}`.trim());
  }
  return (label: string | null | undefined) => (label ? (names.get(label) ?? null) : null);
}
