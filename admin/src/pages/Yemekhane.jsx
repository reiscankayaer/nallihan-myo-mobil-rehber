/*
================================================================================
DOSYA: admin/src/pages/Yemekhane.jsx
NE YAPAR?
  Yönetim panelindeki Yemekhane sayfasıdır. Yöneticinin Öğle ve Akşam aylık
  Excel (.xlsx) dosyalarını sürükle-bırak ile yükleyip önizleyerek Firestore'a
  yayınlamasını ve yemek ücret tarifesini güncellemesini sağlar.

VERİ AKIŞI:
  1) Seçilen .xlsx dosyası tarayıcıda SheetJS (xlsx) ile bellekte okunur.
  2) Tarih sütunu (Excel seri numarası veya TR tarih metni) YYYY-MM-DD'ye,
     yemek hücreleri ise { name, kcal } nesnelerine ayrıştırılır.
  3) Öğle ve Akşam verisi mevcut ayla birleştirilip 'dining/menu_YYYY-MM'
     belgesine yazılır; ücretler 'dining/info' belgesinde tutulur.

ÖNEMLİ FONKSİYONLAR:
  - parseExcelDateCell(value): Excel sayısal tarihlerini YYYY-MM-DD'ye çevirir.
  - parseItemAndKcal(raw): "Yayla Çorba (168 kkal)" metnini ad ve kaloriye böler.
  - parseMealExcelFile(file): Tüm Excel sayfasını okuyup gün haritası üretir.
  - mergeMonthlyDays(): Öğle ve Akşam kayıtlarını birbirini ezmeden birleştirir.
  - publishMonthlyMenu(): Önizlenen aylık menüyü Firestore'a yayınlar.
================================================================================
*/

import { useEffect, useMemo, useRef, useState } from 'react'
import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import * as XLSX from 'xlsx'
import { db } from '../firebase.js'

const FIELD =
  'h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500'

const TR_MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
]

const PRICES = [
  { key: 'studentLunch', legacy: 'studentLunchPrice', label: 'Öğrenci Öğle', fallback: '50' },
  { key: 'studentDinner', legacy: 'studentDinnerPrice', label: 'Öğrenci Akşam', fallback: '100' },
  { key: 'facultyMember', legacy: 'facultyPrice', label: 'Öğretim Üyesi', fallback: '132' },
  { key: 'otherAcademic', legacy: 'academicStaffPrice', label: 'Diğer Akademik Personel', fallback: '102' },
  { key: 'civilServant', legacy: 'staffPrice', label: 'Memur, Hizmetli', fallback: '72' },
  { key: 'worker', legacy: '', label: 'İşçi, Sürekli İşçi', fallback: '324' },
  { key: 'guest', legacy: 'guestPrice', label: 'Misafir', fallback: '325' },
]

function pad2(n) {
  return String(n).padStart(2, '0')
}

function currentMonthKey() {
  const now = new Date()
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`
}

function formatMonthLabel(monthKey) {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return ''
  const [year, month] = monthKey.split('-').map(Number)
  return `${TR_MONTHS[month - 1] || ''} ${year}`.trim()
}

// Excel tarihlerini 3 farklı biçimde (seri sayı, Date nesnesi veya GG.AA.YYYY metni) yakalayıp YYYY-MM-DD yapar
function parseExcelDateCell(value) {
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
              return sub.charAt(0).toLocaleUpperCase('tr-TR') + sub.slice(1).toLocaleLowerCase('tr-TR')
            })
            .join('-'),
        )
        .join('/'),
    )
    .join(' ')
}

// Hücre sonundaki "(204 kkal)" kalıbını regex ile ayırır; yemek adını Türkçe Başlık Düzenine çevirir
function parseItemAndKcal(raw) {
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

function parseTotalKcal(raw) {
  if (raw == null) return null
  const match = String(raw).match(/(\d+)/)
  return match ? Number(match[1]) : null
}

async function parseMealExcelFile(file) {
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
  return { monthKey: detectedMonthKey, mealsByDate, count }
}

// Sadece Öğle veya sadece Akşam yüklendiğinde diğer öğünün mevcut kayıtlarını silmeden tek günde birleştirir
function mergeMonthlyDays(existingDays, lunchMap, dinnerMap) {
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

function countMeals(days) {
  if (!days || typeof days !== 'object') return { total: 0, lunch: 0, dinner: 0 }
  const entries = Object.values(days)
  return {
    total: entries.length,
    lunch: entries.filter((d) => d?.lunch?.items?.length).length,
    dinner: entries.filter((d) => d?.dinner?.items?.length).length,
  }
}

function emptyPrices() {
  return Object.fromEntries(PRICES.map((p) => [p.key, p.fallback]))
}

function pricesFromDoc(data) {
  const next = emptyPrices()
  if (!data) return next
  for (const p of PRICES) {
    if (typeof data[p.key] === 'string' && data[p.key].trim()) next[p.key] = data[p.key]
    else if (p.legacy && typeof data[p.legacy] === 'string' && data[p.legacy].trim()) next[p.key] = data[p.legacy]
  }
  return next
}

function formatStamp(value) {
  const date = value?.toDate ? value.toDate() : value instanceof Date ? value : null
  if (!date || Number.isNaN(date.getTime())) return ''
  return `${pad2(date.getDate())}.${pad2(date.getMonth() + 1)}.${date.getFullYear()} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

function writeError(code) {
  if (code === 'permission-denied') return 'Yetki hatası: Oturumunuzun Firestore yazma izni yok.'
  if (code === 'unavailable') return 'Bağlantı kurulamadı. Yeniden deneyin.'
  return 'Kayıt tamamlanamadı.'
}

export default function Yemekhane() {
  const [monthKey, setMonthKey] = useState(currentMonthKey)
  const [remoteMonthly, setRemoteMonthly] = useState(null)
  const [lunchParsed, setLunchParsed] = useState(null)
  const [dinnerParsed, setDinnerParsed] = useState(null)
  const [dragOver, setDragOver] = useState('')
  const [excelError, setExcelError] = useState('')
  const [excelNotice, setExcelNotice] = useState('')
  const [uploading, setUploading] = useState(false)

  const [prices, setPrices] = useState(emptyPrices)
  const [savedAt, setSavedAt] = useState(null)
  const [savingPrices, setSavingPrices] = useState(false)
  const [priceNotice, setPriceNotice] = useState('')
  const [priceError, setPriceError] = useState('')
  const dirtyPricesRef = useRef(false)

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'dining', 'info'),
      (snap) => {
        const data = snap.exists() ? snap.data() : null
        setSavedAt(data?.updatedAt || null)
        if (!dirtyPricesRef.current) {
          setPrices(pricesFromDoc(data))
        }
      },
      () => setPriceError('Ücret bilgisi okunamadı.'),
    )
    return unsub
  }, [])

  useEffect(() => {
    if (!monthKey) return undefined
    const unsub = onSnapshot(
      doc(db, 'dining', `menu_${monthKey}`),
      (snap) => setRemoteMonthly(snap.exists() ? snap.data() : null),
      () => setRemoteMonthly(null),
    )
    return unsub
  }, [monthKey])

  useEffect(() => {
    if (!excelNotice) return undefined
    const t = window.setTimeout(() => setExcelNotice(''), 4000)
    return () => window.clearTimeout(t)
  }, [excelNotice])

  useEffect(() => {
    if (!priceNotice) return undefined
    const t = window.setTimeout(() => setPriceNotice(''), 4000)
    return () => window.clearTimeout(t)
  }, [priceNotice])

  async function processFile(type, file) {
    if (!file) return
    setExcelError('')
    setExcelNotice('')
    try {
      const result = await parseMealExcelFile(file)
      if (type === 'lunch') setLunchParsed({ ...result, fileName: file.name })
      else setDinnerParsed({ ...result, fileName: file.name })
      if (result.monthKey) setMonthKey(result.monthKey)
    } catch (err) {
      setExcelError(err?.message || 'Excel dosyası okunamadı.')
    }
  }

  function handleDrop(type, event) {
    event.preventDefault()
    setDragOver('')
    const file = event.dataTransfer?.files?.[0]
    processFile(type, file)
  }

  const previewDays = useMemo(() => {
    if (!lunchParsed && !dinnerParsed) return null
    return mergeMonthlyDays(
      remoteMonthly?.days,
      lunchParsed?.mealsByDate || null,
      dinnerParsed?.mealsByDate || null,
    )
  }, [remoteMonthly, lunchParsed, dinnerParsed])

  async function publishMonthlyMenu() {
    if (!previewDays || !monthKey) return
    setUploading(true)
    setExcelError('')
    setExcelNotice('')
    try {
      const monthLabel = formatMonthLabel(monthKey)
      await setDoc(doc(db, 'dining', `menu_${monthKey}`), {
        monthKey,
        monthLabel,
        days: previewDays,
        updatedAt: new Date(),
      })
      setLunchParsed(null)
      setDinnerParsed(null)
      setExcelNotice(`${monthLabel} menüsü yayınlandı.`)
    } catch (err) {
      setExcelError(writeError(err?.code))
    } finally {
      setUploading(false)
    }
  }

  async function savePrices(event) {
    event.preventDefault()
    setSavingPrices(true)
    setPriceError('')
    setPriceNotice('')
    try {
      const payload = { updatedAt: new Date() }
      for (const p of PRICES) {
        const val = (prices[p.key] || '').trim().slice(0, 40)
        payload[p.key] = val
        if (p.legacy) payload[p.legacy] = val
      }
      await setDoc(doc(db, 'dining', 'info'), payload, { merge: true })
      dirtyPricesRef.current = false
      setPriceNotice('Ücretler güncellendi.')
    } catch (err) {
      setPriceError(writeError(err?.code))
    } finally {
      setSavingPrices(false)
    }
  }

  const remoteCounts = countMeals(remoteMonthly?.days)
  const previewCounts = countMeals(previewDays)
  const previewList = previewDays ? Object.entries(previewDays) : []
  const priceStamp = formatStamp(savedAt)

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <h1 className="text-2xl font-semibold text-primary">Yemekhane</h1>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-primary">Aylık Menü Dosyaları (.xlsx)</h2>
            <p className="text-xs text-slate-600">
              Öğle ve akşam Excel dosyalarını seçin veya sürükleyip bırakın.
            </p>
          </div>
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-sm font-medium text-slate-900"
          />
        </div>

        <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
          {remoteCounts.total > 0 ? (
            <span>
              <strong>{formatMonthLabel(monthKey)}</strong> yayında: <strong>{remoteCounts.lunch}</strong> öğle,{' '}
              <strong>{remoteCounts.dinner}</strong> akşam
              {remoteMonthly?.updatedAt ? ` · ${formatStamp(remoteMonthly.updatedAt)}` : ''}
            </span>
          ) : (
            <span>
              <strong>{formatMonthLabel(monthKey)}</strong> için henüz menü yüklenmemiş.
            </span>
          )}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver('lunch')
            }}
            onDragLeave={() => setDragOver('')}
            onDrop={(e) => handleDrop('lunch', e)}
            className={`flex cursor-pointer flex-col gap-2 rounded-lg border-2 border-dashed p-4 transition ${
              dragOver === 'lunch'
                ? 'border-primary bg-blue-50/60'
                : lunchParsed
                  ? 'border-green-400 bg-green-50/40'
                  : 'border-slate-300 bg-slate-50/70 hover:border-primary'
            }`}
          >
            <span className="text-sm font-semibold text-primary">Öğle Menüsü (.xlsx)</span>
            <span className="text-xs text-slate-600">
              {lunchParsed
                ? `${lunchParsed.fileName} (${lunchParsed.count} gün)`
                : 'Dosya seç veya buraya sürükle'}
            </span>
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => processFile('lunch', e.target.files?.[0])}
              className="text-xs text-slate-700 file:mr-2 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
            />
          </label>

          <label
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver('dinner')
            }}
            onDragLeave={() => setDragOver('')}
            onDrop={(e) => handleDrop('dinner', e)}
            className={`flex cursor-pointer flex-col gap-2 rounded-lg border-2 border-dashed p-4 transition ${
              dragOver === 'dinner'
                ? 'border-primary bg-blue-50/60'
                : dinnerParsed
                  ? 'border-green-400 bg-green-50/40'
                  : 'border-slate-300 bg-slate-50/70 hover:border-primary'
            }`}
          >
            <span className="text-sm font-semibold text-primary">Akşam Menüsü (.xlsx)</span>
            <span className="text-xs text-slate-600">
              {dinnerParsed
                ? `${dinnerParsed.fileName} (${dinnerParsed.count} gün)`
                : 'Dosya seç veya buraya sürükle'}
            </span>
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => processFile('dinner', e.target.files?.[0])}
              className="text-xs text-slate-700 file:mr-2 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
            />
          </label>
        </div>

        {excelError ? (
          <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700" role="alert">
            {excelError}
          </p>
        ) : null}

        {excelNotice ? (
          <p className="mt-3 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm font-medium text-green-800" role="status">
            {excelNotice}
          </p>
        ) : null}

        {previewDays ? (
          <div className="mt-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-800">
                Önizleme: {previewCounts.lunch} öğle, {previewCounts.dinner} akşam
              </span>
              <button
                type="button"
                onClick={publishMonthlyMenu}
                disabled={uploading}
                className="h-10 rounded-md bg-primary px-5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
              >
                {uploading ? 'Yayınlanıyor...' : `${formatMonthLabel(monthKey)} Menüsünü Yayınla`}
              </button>
            </div>

            <div className="max-h-60 overflow-y-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 text-slate-700">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Tarih</th>
                    <th className="px-3 py-2 font-semibold">Öğle</th>
                    <th className="px-3 py-2 font-semibold">Akşam</th>
                  </tr>
                </thead>
                <tbody>
                  {previewList.map(([dateKey, day]) => (
                    <tr key={dateKey} className="border-t border-slate-200 align-top">
                      <td className="whitespace-nowrap px-3 py-2 font-semibold text-primary tabular-nums">
                        {dateKey}
                      </td>
                      <td className="px-3 py-2 text-slate-700">
                        {day.lunch?.items?.length ? day.lunch.items.map((i) => i.name).join(', ') : '—'}
                      </td>
                      <td className="px-3 py-2 text-slate-700">
                        {day.dinner?.items?.length ? day.dinner.items.map((i) => i.name).join(', ') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 className="text-base font-semibold text-primary">Yemek Ücretleri (TL)</h2>
          {priceStamp ? (
            <span className="rounded-md bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900 tabular-nums">
              Son: {priceStamp}
            </span>
          ) : null}
        </div>

        <form className="mt-4 flex flex-col gap-4" onSubmit={savePrices}>
          <div className="grid gap-3 sm:grid-cols-2">
            {PRICES.map((price) => (
              <label key={price.key} className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                {price.label}
                <input
                  className={FIELD}
                  value={prices[price.key]}
                  maxLength={40}
                  onChange={(e) => {
                    dirtyPricesRef.current = true
                    setPriceError('')
                    setPrices((cur) => ({ ...cur, [price.key]: e.target.value }))
                  }}
                />
              </label>
            ))}
          </div>

          {priceNotice ? (
            <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm font-medium text-green-800" role="status">
              {priceNotice}
            </p>
          ) : null}
          {priceError ? (
            <p className="text-sm font-medium text-red-700" role="alert">
              {priceError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={savingPrices}
            className="h-11 rounded-md bg-primary text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
          >
            {savingPrices ? 'Kaydediliyor...' : 'Ücretleri Kaydet'}
          </button>
        </form>
      </section>
    </div>
  )
}
