import Tesseract from 'tesseract.js'

const PDFJS_CDN = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.min.mjs'
const PDFJS_WORKER_CDN = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs'

function uniqKeepOrder(arr) {
  const seen = new Set()
  const out = []
  for (const item of arr) {
    if (!seen.has(item)) {
      seen.add(item)
      out.push(item)
    }
  }
  return out
}

function normalizeTime(raw) {
  const [h, m] = raw.replace('.', ':').split(':')
  const hh = String(Number(h)).padStart(2, '0')
  const mm = String(m).padStart(2, '0')
  return `${hh}:${mm}`
}

export async function compressPosterImage(file) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 960 / Math.max(bitmap.width, 1))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.74)
}

async function readPdfText(file) {
  const pdfjsLib = await import(/* @vite-ignore */ PDFJS_CDN)
  pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN
  const buffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise
  const pages = []
  for (let i = 1; i <= pdf.numPages; i += 1) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    const line = content.items.map((it) => it.str || '').join(' ')
    pages.push(line)
  }
  return pages.join('\n')
}

export function extractStructuredSchedule(rawText, fallbackCity = 'ankara') {
  const text = String(rawText || '').replace(/\r/g, '\n')
  const lower = text.toLocaleLowerCase('tr')

  let detectedCity = fallbackCity
  if (lower.includes('istanbul') || lower.includes('zeytinburnu') || lower.includes('samandıra')) {
    detectedCity = 'istanbul'
  } else if (lower.includes('eskişehir') || lower.includes('eskisehir')) {
    detectedCity = 'eskisehir'
  } else if (lower.includes('bolu') || lower.includes('seben')) {
    detectedCity = 'bolu'
  } else if (lower.includes('ankara') || lower.includes('ulus') || lower.includes('ego')) {
    detectedCity = 'ankara'
  }

  const isEgo = detectedCity === 'ankara' && (lower.includes('ego') || lower.includes('677'))
  const serviceType = isEgo ? 'ego' : 'seyahat'

  const phoneMatches = text.match(/(?:0?5\d{2}|0?\d{3})[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}/g) || []
  const phones = uniqKeepOrder(
    phoneMatches.map((p) => {
      const digits = p.replace(/\D/g, '')
      const full = digits.length === 10 ? `0${digits}` : digits
      return full.length === 11
        ? `${full.slice(0, 4)} ${full.slice(4, 7)} ${full.slice(7, 9)} ${full.slice(9, 11)}`
        : p.trim()
    }),
  )

  const dayNames = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar']
  const foundDays = dayNames.filter((d) => lower.includes(d.toLocaleLowerCase('tr')))
  const hasWeekdayWord = lower.includes('hafta içi') || lower.includes('hafta ici')
  const hasWeekendWord = lower.includes('hafta sonu') || lower.includes('cumartesi') || lower.includes('pazar')

  let activeDays = 'Hafta İçi & Hafta Sonu'
  if (foundDays.length > 0 && !hasWeekdayWord) {
    activeDays = foundDays.join(' · ')
  } else if (hasWeekdayWord && !hasWeekendWord) {
    activeDays = 'Sadece Hafta İçi'
  }

  const timeRegex = /\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/g
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)

  const buckets = {
    weekdayFrom: [],
    weekdayTo: [],
    weekendFrom: [],
    weekendTo: [],
    all: [],
  }

  let period = 'weekday'
  let direction = 'from'

  for (const line of lines) {
    const l = line.toLocaleLowerCase('tr')
    if (l.includes('hafta sonu') || l.includes('cumartesi') || l.includes('pazar')) {
      period = 'weekend'
    } else if (l.includes('hafta içi') || l.includes('hafta ici')) {
      period = 'weekday'
    }

    if (
      l.includes('dönüş') ||
      l.includes('donus') ||
      l.includes("ankara'dan") ||
      l.includes('ulus') ||
      l.includes('istanbul') ||
      l.includes('bolu') ||
      l.includes('eskişehir')
    ) {
      if (!l.includes('nallıhan') && !l.includes('nallihan')) {
        direction = 'to'
      }
    }
    if (l.includes("nallıhan'dan") || l.includes('nallihandan') || l.includes('gidiş') || l.includes('gidis')) {
      direction = 'from'
    }

    const times = [...line.matchAll(timeRegex)].map((m) => normalizeTime(m[0]))
    if (!times.length) continue

    buckets.all.push(...times)

    if (l.includes('ulus') && !l.includes('nallıhan')) {
      if (period === 'weekend') buckets.weekendTo.push(...times)
      else buckets.weekdayTo.push(...times)
    } else if (l.includes('nallıhan') || l.includes('nallihan')) {
      if (period === 'weekend') buckets.weekendFrom.push(...times)
      else buckets.weekdayFrom.push(...times)
    } else if (period === 'weekend') {
      if (direction === 'to') buckets.weekendTo.push(...times)
      else buckets.weekendFrom.push(...times)
    } else if (direction === 'to') {
      buckets.weekdayTo.push(...times)
    } else {
      buckets.weekdayFrom.push(...times)
    }
  }

  const allUniq = uniqKeepOrder(buckets.all)
  const weekdayFrom = uniqKeepOrder(buckets.weekdayFrom)
  const weekdayTo = uniqKeepOrder(buckets.weekdayTo)
  const weekendFrom = uniqKeepOrder(buckets.weekendFrom)
  const weekendTo = uniqKeepOrder(buckets.weekendTo)

  return {
    detectedCity,
    serviceType,
    activeDays,
    phones: phones.join(', '),
    weekdayFromNallihan: (weekdayFrom.length ? weekdayFrom : allUniq).join(', '),
    weekdayToNallihan: weekdayTo.join(', '),
    weekendFromNallihan: weekendFrom.join(', '),
    weekendToNallihan: weekendTo.join(', '),
    rawText: text.trim().slice(0, 3000),
    foundCount: allUniq.length,
  }
}

export async function parseScheduleFile(file, fallbackCity = 'ankara', onProgress = () => {}) {
  const mime = String(file.type || '').toLowerCase()
  const name = String(file.name || '').toLowerCase()

  let rawText = ''
  let posterImage = ''

  if (mime.startsWith('image/') || /\.(png|jpe?g|webp)$/.test(name)) {
    onProgress('Görsel sıkıştırılıyor...')
    posterImage = await compressPosterImage(file)
    onProgress('Fotoğraftaki saatler taranıyor (OCR %0)...')
    const result = await Tesseract.recognize(file, 'tur', {
      logger: (m) => {
        if (m.status === 'recognizing text' && typeof m.progress === 'number') {
          onProgress(`Fotoğraftaki saatler taranıyor (OCR %${Math.round(m.progress * 100)})...`)
        }
      },
    })
    rawText = result?.data?.text || ''
  } else if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    onProgress('PDF belgesi okunuyor...')
    rawText = await readPdfText(file)
  } else {
    onProgress('Metin / tablo belgesi okunuyor...')
    rawText = await file.text()
  }

  const parsed = extractStructuredSchedule(rawText, fallbackCity)
  return { ...parsed, posterImage }
}
