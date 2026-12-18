/*
================================================================================
DOSYA: mobile/src/features/calendar/calendarDates.js
NE YAPAR?
  Akademik takvimdeki yazı halindeki tarihleri ("21 Eylül", "16 Kasım 2026",
  "02 - 17 Ocak 2027", "1 Eylül 2026 - 5 Ocak 2027", "01.09.2026") başlangıç
  ve bitiş tarihine çevirir; böylece etkinlikler en yakından en uzağa
  sıralanabilir ve geçmiş olanlar ayıklanabilir.

  Yılı yazmayan tarihlerde yıl, eğitim-öğretim yılından çıkarılır:
  Eylül–Aralık ilk yıl, Ocak–Ağustos ikinci yıl (ör. 2026-2027 için
  "21 Eylül" → 2026, "25 Ocak" → 2027).

ÖNEMLİ FONKSİYONLAR:
  - academicStartYear(title, events, now): eğitim yılının ilk yılı.
  - parseRange(dateText, startYear): { start, end } (Date) ya da null.
  - upcomingEvents(events, { title, now }): bitmemiş etkinlikler, en yakın
    tarih başta; her öğeye start, end, ongoing ve daysLeft eklenir.
  - relativeLabel(item): "Devam ediyor", "Bugün", "Yarın", "5 gün sonra"...
================================================================================
*/

const MONTHS = {
  ocak: 0,
  subat: 1,
  mart: 2,
  nisan: 3,
  mayis: 4,
  haziran: 5,
  temmuz: 6,
  agustos: 7,
  eylul: 8,
  ekim: 9,
  kasim: 10,
  aralik: 11,
};

const DAY_MS = 24 * 60 * 60 * 1000;

function fold(text) {
  return String(text || '')
    .toLocaleLowerCase('tr')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .replace(/[–—]/g, '-');
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function academicStartYear(title, events = [], now = new Date()) {
  const fromTitle = fold(title).match(/(20\d{2})\s*-\s*(20\d{2})/);
  if (fromTitle) return Number(fromTitle[1]);
  const years = events
    .flatMap((ev) => fold(ev?.dateText).match(/20\d{2}/g) || [])
    .map(Number);
  if (years.length) return Math.min(...years);
  return now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
}

// Ay yılı bilinmiyorsa eğitim yılına göre seçilir (Eylül–Aralık ilk yıl)
function yearFor(month, explicitYear, startYear) {
  if (explicitYear) return explicitYear;
  return month >= 8 ? startYear : startYear + 1;
}

export function parseRange(dateText, startYear) {
  const t = fold(dateText).replace(/\s+/g, ' ').trim();
  if (!t) return null;

  // 01.09.2026 veya 01.09.2026 - 05.01.2027
  const numeric = [...t.matchAll(/(\d{1,2})[./](\d{1,2})[./](\d{2,4})/g)];
  if (numeric.length) {
    const toDate = (m) => {
      const y = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
      return new Date(y, Number(m[2]) - 1, Number(m[1]));
    };
    const start = toDate(numeric[0]);
    const end = toDate(numeric[numeric.length - 1]);
    return { start, end: end < start ? start : end };
  }

  // Ay adlı biçimler: her "gün [ay] [yıl]" parçası sırayla okunur
  const monthNames = Object.keys(MONTHS).join('|');
  const parts = [...t.matchAll(new RegExp(`(\\d{1,2})(?:\\s*(${monthNames}))?(?:\\s*(20\\d{2}))?`, 'g'))]
    .map((m) => ({ day: Number(m[1]), month: m[2] ? MONTHS[m[2]] : null, year: m[3] ? Number(m[3]) : null }))
    .filter((p) => p.day >= 1 && p.day <= 31);
  if (!parts.length) return null;

  // "02 - 17 Ocak 2027": ilk parçada ay/yıl yoksa sondakinden alınır
  const last = parts[parts.length - 1];
  const first = parts[0];
  const firstMonth = first.month ?? last.month;
  const lastMonth = last.month ?? firstMonth;
  if (firstMonth == null || lastMonth == null) return null;

  const lastYear = yearFor(lastMonth, last.year, startYear);
  let firstYear = yearFor(firstMonth, first.year ?? (first.month == null ? last.year : null), startYear);
  const start = new Date(firstYear, firstMonth, first.day);
  let end = new Date(lastYear, lastMonth, last.day);
  if (end < start) end = new Date(start);
  return { start, end };
}

export function upcomingEvents(events = [], { title = '', now = new Date() } = {}) {
  const today = startOfDay(now);
  const startYear = academicStartYear(title, events, now);
  return events
    .map((ev) => {
      const range = parseRange(ev?.dateText, startYear);
      if (!range) return null;
      const ongoing = range.start <= today && range.end >= today;
      const daysLeft = Math.round((startOfDay(range.start) - today) / DAY_MS);
      return { ...ev, start: range.start, end: range.end, ongoing, daysLeft };
    })
    .filter((ev) => ev && ev.end >= today)
    .sort((a, b) => a.start - b.start || a.end - b.end);
}

export function relativeLabel(item) {
  if (!item) return '';
  if (item.daysLeft === 0) return 'Bugün';
  if (item.ongoing) return 'Devam ediyor';
  if (item.daysLeft === 1) return 'Yarın';
  if (item.daysLeft < 7) return `${item.daysLeft} gün sonra`;
  if (item.daysLeft < 30) return `${Math.round(item.daysLeft / 7)} hafta sonra`;
  return `${Math.round(item.daysLeft / 30)} ay sonra`;
}
