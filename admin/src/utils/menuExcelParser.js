/*
================================================================================
DOSYA: admin/src/utils/menuExcelParser.js
NE YAPAR?
  Ankara Üniversitesi SKS aylık yemek Excel tablolarını ayrıştıran tek kaynak
  yardımcı modüldür. Tarih hücrelerini ve yemek/kalori satırlarını standart
  JSON yapısına dönüştürür.
================================================================================
*/

import * as XLSX from 'xlsx'

const TR_MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
]

function pad2(n) {
  return String(n).padStart(2, '0')
}

export function formatMonthLabel(monthKey) {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return ''
  const [year, month] = monthKey.split('-').map(Number)
  return `${TR_MONTHS[month - 1] || ''} ${year}`.trim()
}

// Excel tarihlerini 3 farklı biçimde (seri sayı, Date nesnesi veya GG.AA.YYYY / YYYY-MM-DD metni) yakalayıp YYYY-MM-DD yapar
export function parseExcelDateCell(value) {
  if (value == null || value === '') return null

  if (typeof value === 'number' && value > 30000 && value < 70000) {
    const parsed = XLSX.SSF.parse_date_code(value)
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${pad2(parsed.m)}-${pad2(parsed.d)}`
    }
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const shifted = new Date(value.getTime() + 12 * 60 * 60 * 1000)
    return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`
  }

  if (typeof value === 'string') {
    const s = value.trim()
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`
    const tr = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})/)
    if (tr) return `${tr[3]}-${pad2(tr[2])}-${pad2(tr[1])}`
  }

  return null
}

function trTitleCase(text) {
  return text
    .split(' ')
    .map((word) =>
      word
        .split('/')
        .map((part) =>
          part
            .split('-')
            .map((sub) => {
              if (!sub) return sub
              return (
                sub.charAt(0).toLocaleUpperCase('tr-TR') +
                sub.slice(1).toLocaleLowerCase('tr-TR')
              )
            })
            .join('-'),
        )
        .join('/'),
    )
    .join(' ')
}

// Hücre sonundaki "(204 kkal)" kalıbını ayırır; yemek adını Türkçe Başlık Düzenine çevirir
export function parseItemAndKcal(raw) {
  if (raw == null) return null
  const text = String(raw).replace(/\s+/g, ' ').trim()
  if (!text) return null

  const match = text.match(/\(?\s*(\d+)\s*kkal\s*\)?$/i)
  if (match) {
    const kcal = Number(match[1])
    const nameRaw = text.slice(0, match.index).replace(/\(\s*$/, '').trim()
    return { name: trTitleCase(nameRaw), kcal: Number.isFinite(kcal) ? kcal : null }
  }
  return { name: trTitleCase(text), kcal: null }
}

export function parseTotalKcal(raw) {
  if (raw == null) return null
  const match = String(raw).match(/(\d+)/)
  return match ? Number(match[1]) : null
}

export async function parseMealExcelFile(file) {
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { type: 'array' })
  const firstSheet = workbook.SheetNames[0]
  if (!firstSheet) throw new Error('Excel dosyasında sayfa bulunamadı.')

  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet], {
    header: 1,
    raw: true,
    defval: null,
  })

  const mealsByDate = {}
  const monthCounts = {}

  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 2) continue
    const dateKey = parseExcelDateCell(row[0])
    if (!dateKey) continue

    const items = []
    for (let col = 1; col <= 4; col += 1) {
      const parsed = parseItemAndKcal(row[col])
      if (parsed?.name) items.push(parsed)
    }
    if (items.length === 0) continue

    mealsByDate[dateKey] = { items, totalKcal: parseTotalKcal(row[5]) }
    const mk = dateKey.slice(0, 7)
    monthCounts[mk] = (monthCounts[mk] || 0) + 1
  }

  const count = Object.keys(mealsByDate).length
  if (count === 0) throw new Error('Geçerli tarihli menü satırı bulunamadı.')

  const detectedMonthKey = Object.entries(monthCounts).sort((a, b) => b[1] - a[1])[0][0]
  return {
    monthKey: detectedMonthKey,
    monthLabel: formatMonthLabel(detectedMonthKey),
    mealsByDate,
    count,
  }
}

// Sadece Öğle veya sadece Akşam yüklendiğinde diğer öğünün mevcut kayıtlarını silmeden tek günde birleştirir
export function mergeMonthlyDays(existingDays, lunchMap, dinnerMap) {
  const dateSet = new Set([
    ...Object.keys(existingDays || {}),
    ...Object.keys(lunchMap || {}),
    ...Object.keys(dinnerMap || {}),
  ])

  const merged = {}
  for (const dateKey of Array.from(dateSet).sort()) {
    const prev = existingDays?.[dateKey] || { lunch: null, dinner: null }
    merged[dateKey] = {
      lunch: lunchMap ? lunchMap[dateKey] ?? null : prev.lunch ?? null,
      dinner: dinnerMap ? dinnerMap[dateKey] ?? null : prev.dinner ?? null,
    }
  }
  return merged
}
