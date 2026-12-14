import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import mammoth from 'mammoth'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

export const CATEGORY_META = {
  acilis: { label: 'Okul Açılışı', badge: 'bg-blue-100 text-blue-800 border-blue-200', priority: 1 },
  uyum: { label: 'Uyum Haftası', badge: 'bg-indigo-100 text-indigo-800 border-indigo-200', priority: 2 },
  vize: { label: 'Vize / Ara Sınav', badge: 'bg-amber-100 text-amber-900 border-amber-200', priority: 3 },
  final: { label: 'Final Sınavları', badge: 'bg-rose-100 text-rose-800 border-rose-200', priority: 4 },
  butunleme: { label: 'Bütünleme', badge: 'bg-orange-100 text-orange-800 border-orange-200', priority: 5 },
  tatil: { label: 'Tatil / Bayram', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200', priority: 6 },
  kayit: { label: 'Kayıt / Ders Seçimi', badge: 'bg-sky-100 text-sky-800 border-sky-200', priority: 7 },
  diger: { label: 'Diğer', badge: 'bg-slate-100 text-slate-700 border-slate-200', priority: 8 },
}

export const TERM_LABELS = {
  guz: 'Güz Yarıyılı',
  bahar: 'Bahar Yarıyılı',
  genel: 'Genel / Yıl Boyu',
}

const MONTHS = 'ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik'

export function normalizeTr(value) {
  return String(value || '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/\s+/g, ' ')
    .trim()
}

export function classifyEvent(title) {
  const n = normalizeTr(title)
  if (/(uyum|oryantasyon)/.test(n)) return { category: 'uyum', featured: true }
  if (/(ara sinav|\bvize\b|vizeler)/.test(n)) return { category: 'vize', featured: true }
  if (/(butunleme)/.test(n)) return { category: 'butunleme', featured: true }
  if (/(yariyil sonu|final|genel sinav|donem sonu sinav)/.test(n)) return { category: 'final', featured: true }
  if (/(tatil|bayram|cumhuriyet|zafer|yilbasi|demokrasi|egemenlik|genclik|isci|arife|resmi)/.test(n)) {
    return { category: 'tatil', featured: true }
  }
  if (/(derslerin basla|egitim[- ]?ogretim.*basla|okul acilis|yariyil.*basla)/.test(n)) {
    return { category: 'acilis', featured: true }
  }
  if (/(kayit|ders sec|ekle|sil|danisman|katki|harc|mazeret|basvuru|mezuniyet|not giris)/.test(n)) {
    return { category: 'kayit', featured: false }
  }
  return { category: 'diger', featured: false }
}

function extractDateFromLine(line) {
  const clean = line.replace(/\s+/g, ' ').trim()
  const norm = normalizeTr(clean)
  const patterns = [
    new RegExp(`\\b\\d{1,2}\\s*(?:${MONTHS})\\s*\\d{4}?\\s*[-–—]\\s*\\d{1,2}\\s*(?:${MONTHS})\\s*\\d{4}?\\b`, 'i'),
    new RegExp(`\\b\\d{1,2}\\s*[-–—]\\s*\\d{1,2}\\s*(?:${MONTHS})(?:\\s*\\d{4})?\\b`, 'i'),
    new RegExp(`\\b\\d{1,2}\\s*(?:${MONTHS})(?:\\s*\\d{4})?\\b`, 'i'),
    /\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\s*[-–—]\s*\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/,
    /\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/,
  ]

  for (const regex of patterns) {
    const match = norm.match(regex)
    if (match && match.index != null) {
      // Orijinal Türkçe karakterli parçayı koru
      const start = match.index
      const len = match[0].length
      const dateText = clean.slice(start, start + len).trim()
      const title = `${clean.slice(0, start)} ${clean.slice(start + len)}`
        .replace(/^[\s\-–—:|•]+|[\s\-–—:|•]+$/g, '')
        .replace(/\s+/g, ' ')
        .trim()
      return { dateText, title }
    }
  }
  return { dateText: '', title: clean }
}

export function parseCalendarLines(rawLines, fallbackTitle = 'Akademik Takvim') {
  let currentTerm = 'genel'
  let docTitle = fallbackTitle
  const events = []
  let pendingTitle = ''

  const lines = rawLines
    .map((l) => String(l || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)

  for (const line of lines) {
    const norm = normalizeTr(line)

    if (/20\d{2}\s*[-–/]\s*20\d{2}/.test(line) && /akademik|takvim|egitim/.test(norm)) {
      docTitle = line.slice(0, 110)
      continue
    }

    if (/^(guz|i\.|1\.)\s*(yariyil|donem)/.test(norm) || (norm.includes('guz yariyili') && line.length < 48)) {
      currentTerm = 'guz'
      pendingTitle = ''
      continue
    }
    if (/^(bahar|ii\.|2\.)\s*(yariyil|donem)/.test(norm) || (norm.includes('bahar yariyili') && line.length < 48)) {
      currentTerm = 'bahar'
      pendingTitle = ''
      continue
    }
    if (/^(yaz okulu|resmi tatil|tatiller)/.test(norm) && line.length < 40) {
      currentTerm = 'genel'
      pendingTitle = ''
      continue
    }

    // Tablo başlık satırlarını atla
    if (/^(etkinlik|aciklama|tarih|tarihler|akademik etkinlik|islemler)$/i.test(norm)) {
      continue
    }

    const { dateText, title } = extractDateFromLine(line)

    if (dateText && title.length >= 4) {
      const mergedTitle = pendingTitle && title.length < 18 ? `${pendingTitle} ${title}` : title
      pendingTitle = ''
      const { category, featured } = classifyEvent(mergedTitle)
      events.push({
        id: `ev-${events.length + 1}`,
        term: currentTerm,
        category,
        title: mergedTitle,
        dateText,
        featured,
      })
    } else if (dateText && pendingTitle) {
      const { category, featured } = classifyEvent(pendingTitle)
      events.push({
        id: `ev-${events.length + 1}`,
        term: currentTerm,
        category,
        title: pendingTitle,
        dateText,
        featured,
      })
      pendingTitle = ''
    } else if (!dateText && line.length >= 6 && line.length <= 140) {
      pendingTitle = pendingTitle ? `${pendingTitle} ${line}`.slice(0, 180) : line
    }
  }

  return { title: docTitle, events }
}

async function extractPdfLines(file) {
  const buffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise
  const allLines = []

  for (let p = 1; p <= pdf.numPages; p += 1) {
    const page = await pdf.getPage(p)
    const content = await page.getTextContent()
    const rows = new Map()

    for (const item of content.items) {
      const str = (item.str || '').trim()
      if (!str) continue
      const y = Math.round((item.transform?.[5] || 0) / 4) * 4
      const x = item.transform?.[4] || 0
      if (!rows.has(y)) rows.set(y, [])
      rows.get(y).push({ x, str })
    }

    const sortedYs = Array.from(rows.keys()).sort((a, b) => b - a)
    for (const y of sortedYs) {
      const line = rows
        .get(y)
        .sort((a, b) => a.x - b.x)
        .map((c) => c.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
      if (line) allLines.push(line)
    }
  }

  return allLines
}

async function extractDocxLines(file) {
  const buffer = await file.arrayBuffer()
  const { value } = await mammoth.extractRawText({ arrayBuffer: buffer })
  return String(value || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
}

export async function parseAcademicCalendarFile(file) {
  const name = (file?.name || '').toLowerCase()
  const baseTitle = (file?.name || 'Akademik Takvim').replace(/\.[^.]+$/, '')

  if (file.type === 'application/pdf' || name.endsWith('.pdf')) {
    const lines = await extractPdfLines(file)
    return parseCalendarLines(lines, baseTitle)
  }

  if (
    name.endsWith('.docx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const lines = await extractDocxLines(file)
    return parseCalendarLines(lines, baseTitle)
  }

  throw new Error('unsupported')
}
