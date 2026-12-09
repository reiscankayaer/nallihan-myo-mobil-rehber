import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'

const NALLIHAN_BBOX = '39.95,30.95,40.42,31.68'
const MAX_PLACES = 35
const REQUEST_TIMEOUT_MS = 10000
const USER_AGENT = 'NallihanMYORehber/1.0 (https://nallihan-myo-mobil-rehber.vercel.app)'

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
]

const WIKI_SUMMARY_BASE = 'https://tr.wikipedia.org/api/rest_v1/page/summary/'
const WIKI_API_BASE = 'https://tr.wikipedia.org/w/api.php'

// Overpass API Vercel IP'lerini engellerse devreye giren gerçek Nallıhan kataloğu
const FALLBACK_NALLIHAN_PLACES = [
  { docId: 'nallihan_kus_cenneti', name: 'Nallıhan Kuş Cenneti', categoryKey: 'doga', categoryLabel: 'Doğa & Manzara', latitude: 40.1186, longitude: 31.6083, wikiHint: 'Nallıhan Kuş Cenneti' },
  { docId: 'nallihan_taptuk_emre', name: 'Tapduk Emre Türbesi', categoryKey: 'tarihi', categoryLabel: 'Tarihi & Kültürel', latitude: 40.1456, longitude: 31.2681, wikiHint: 'Tapduk Emre' },
  { docId: 'nallihan_kocahan', name: 'Kocahan', categoryKey: 'tarihi', categoryLabel: 'Tarihi & Kültürel', latitude: 40.1869, longitude: 31.3519, wikiHint: 'Nallıhan' },
  { docId: 'nallihan_uyuzsuyu', name: 'Uyuzsuyu Şelalesi', categoryKey: 'doga', categoryLabel: 'Doğa & Manzara', latitude: 40.2912, longitude: 31.2814, wikiHint: 'Uyuzsuyu Şelalesi' },
  { docId: 'nallihan_ilica_selalesi', name: 'Ilıca Şelalesi', categoryKey: 'doga', categoryLabel: 'Doğa & Manzara', latitude: 40.2589, longitude: 31.3911, wikiHint: 'Nallıhan' },
  { docId: 'nallihan_hosebe', name: 'Hoşebe Mesire Alanı', categoryKey: 'park', categoryLabel: 'Park & Mesire', latitude: 40.2145, longitude: 31.3622, wikiHint: 'Nallıhan' },
  { docId: 'nallihan_sariyar_baraji', name: 'Sarıyar Barajı', categoryKey: 'doga', categoryLabel: 'Doğa & Manzara', latitude: 40.0369, longitude: 31.4167, wikiHint: 'Sarıyar Barajı' },
  { docId: 'nallihan_juliopolis', name: 'Juliopolis Antik Kenti', categoryKey: 'tarihi', categoryLabel: 'Tarihi & Kültürel', latitude: 40.1061, longitude: 31.6228, wikiHint: 'Juliopolis' },
  { docId: 'nallihan_cayirhan', name: 'Çayırhan Göl Kenarı', categoryKey: 'doga', categoryLabel: 'Doğa & Manzara', latitude: 40.1152, longitude: 31.6531, wikiHint: 'Çayırhan, Nallıhan' },
  { docId: 'nallihan_ayhan_sumer', name: 'Ayhan Sümer Kültür Merkezi', categoryKey: 'tarihi', categoryLabel: 'Tarihi & Kültürel', latitude: 40.1862, longitude: 31.3534, wikiHint: 'Nallıhan' },
]

function getFirebaseAdmin() {
  if (getApps().length > 0) return getApps()[0]
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT ortam değişkeni tanımlı değil.')
  const parsed = JSON.parse(raw)
  if (typeof parsed.private_key === 'string') {
    parsed.private_key = parsed.private_key.replace(/\\n/g, '\n')
  }
  return initializeApp({ credential: cert(parsed) })
}

async function fetchJsonSafe(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { ...options, signal: controller.signal })
    if (!res.ok) return null
    const text = await res.text()
    const trimmed = text.trim()
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return null
    return JSON.parse(trimmed)
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

async function authorizeRequest(req) {
  const header = req.headers?.authorization || ''
  if (!header.startsWith('Bearer ')) return { ok: false, reason: 'Eksik Authorization başlığı.' }
  const token = header.slice(7).trim()
  if (!token) return { ok: false, reason: 'Boş token.' }
  if (process.env.CRON_SECRET && token === process.env.CRON_SECRET) {
    return { ok: true, triggeredBy: 'cron' }
  }
  try {
    const app = getFirebaseAdmin()
    const decoded = await getAuth(app).verifyIdToken(token)
    return { ok: true, triggeredBy: decoded.email || decoded.uid || 'admin' }
  } catch {
    return { ok: false, reason: 'Geçersiz yetkilendirme belirteci.' }
  }
}

function normalizeName(text) {
  return String(text || '')
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function classifyCategory(tags = {}) {
  if (tags.historic || tags.tourism === 'museum') {
    return { categoryKey: 'tarihi', categoryLabel: 'Tarihi & Kültürel' }
  }
  if (tags.natural || tags.leisure === 'nature_reserve' || tags.boundary === 'protected_area' || tags.tourism === 'viewpoint') {
    return { categoryKey: 'doga', categoryLabel: 'Doğa & Manzara' }
  }
  if (tags.leisure === 'park' || tags.tourism === 'picnic_site' || tags.tourism === 'camp_site') {
    return { categoryKey: 'park', categoryLabel: 'Park & Mesire' }
  }
  return { categoryKey: 'genel', categoryLabel: 'Turistik Nokta' }
}

function extractCoords(el) {
  const lat = typeof el.lat === 'number' ? el.lat : el.center?.lat
  const lon = typeof el.lon === 'number' ? el.lon : el.center?.lon
  if (typeof lat !== 'number' || typeof lon !== 'number') return null
  return { latitude: Number(lat.toFixed(6)), longitude: Number(lon.toFixed(6)) }
}

async function fetchOverpassPlaces() {
  const query = `[out:json][timeout:12];(nwr["tourism"~"attraction|viewpoint|museum|picnic_site|camp_site"]["name"](${NALLIHAN_BBOX});nwr["historic"]["name"](${NALLIHAN_BBOX});nwr["natural"~"peak|waterfall|cave_entrance|wetland"]["name"](${NALLIHAN_BBOX});nwr["leisure"~"nature_reserve|park"]["name"](${NALLIHAN_BBOX}););out center tags;`

  for (const endpoint of OVERPASS_ENDPOINTS) {
    const data = await fetchJsonSafe(
      endpoint,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          Accept: 'application/json',
          'User-Agent': USER_AGENT,
        },
        body: `data=${encodeURIComponent(query)}`,
      },
      9000,
    )

    if (data && Array.isArray(data.elements) && data.elements.length > 0) {
      const byName = new Map()
      for (const el of data.elements) {
        const rawName = typeof el.tags?.name === 'string' ? el.tags.name.trim() : ''
        if (!rawName || rawName.length < 3) continue
        const coords = extractCoords(el)
        if (!coords) continue
        const key = normalizeName(rawName)
        if (!key || byName.has(key)) continue
        const { categoryKey, categoryLabel } = classifyCategory(el.tags)
        byName.set(key, {
          docId: `osm_${el.type}_${el.id}`,
          name: rawName,
          categoryKey,
          categoryLabel,
          latitude: coords.latitude,
          longitude: coords.longitude,
          wikiHint: el.tags?.wikipedia?.replace(/^tr:/i, '') || rawName,
          source: 'osm',
        })
      }
      if (byName.size > 0) {
        return Array.from(byName.values()).slice(0, MAX_PLACES)
      }
    }
  }

  // Overpass yanıt vermezse veya engellerse yerleşik Nallıhan listesini döndür
  return FALLBACK_NALLIHAN_PLACES.map((p) => ({ ...p, source: 'catalog' }))
}

async function enrichWithWikipedia(place) {
  const candidates = [place.wikiHint, place.name].filter(Boolean)
  for (const title of candidates) {
    const summary = await fetchJsonSafe(
      `${WIKI_SUMMARY_BASE}${encodeURIComponent(title)}`,
      { headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } },
      5000,
    )
    if (summary && summary.type !== 'disambiguation' && summary.extract) {
      return {
        wikiTitle: summary.title || title,
        wikiExtract: summary.extract.slice(0, 420),
        wikiImage: summary.thumbnail?.source || summary.originalimage?.source || '',
      }
    }
  }

  const search = await fetchJsonSafe(
    `${WIKI_API_BASE}?action=query&list=search&srsearch=${encodeURIComponent(`${place.name} Nallıhan`)}&srlimit=1&format=json`,
    { headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } },
    5000,
  )
  const hitTitle = search?.query?.search?.[0]?.title
  if (hitTitle) {
    const summary = await fetchJsonSafe(
      `${WIKI_SUMMARY_BASE}${encodeURIComponent(hitTitle)}`,
      { headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } },
      5000,
    )
    if (summary?.extract) {
      return {
        wikiTitle: summary.title || hitTitle,
        wikiExtract: summary.extract.slice(0, 420),
        wikiImage: summary.thumbnail?.source || summary.originalimage?.source || '',
      }
    }
  }

  return { wikiTitle: '', wikiExtract: '', wikiImage: '' }
}

export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Yalnızca GET veya POST desteklenir.' })
  }

  const auth = await authorizeRequest(req)
  if (!auth.ok) {
    return res.status(401).json({ ok: false, error: auth.reason })
  }

  try {
    const app = getFirebaseAdmin()
    const db = getFirestore(app)
    const places = await fetchOverpassPlaces()

    const enriched = await Promise.all(
      places.map(async (place) => {
        const wiki = await enrichWithWikipedia(place)
        return { ...place, ...wiki }
      }),
    )

    const colRef = db.collection('places')
    const existingSnap = await colRef.select().get()
    const existingIds = new Set(existingSnap.docs.map((d) => d.id))

    const batch = db.batch()
    let createdCount = 0
    let updatedCount = 0

    for (const item of enriched) {
      const ref = colRef.doc(item.docId)
      const baseData = {
        name: item.name,
        categoryKey: item.categoryKey,
        categoryLabel: item.categoryLabel,
        latitude: item.latitude,
        longitude: item.longitude,
        wikiTitle: item.wikiTitle,
        wikiExtract: item.wikiExtract,
        wikiImage: item.wikiImage,
        source: item.source,
        lastSyncedAt: FieldValue.serverTimestamp(),
      }

      if (existingIds.has(item.docId)) {
        batch.set(ref, baseData, { merge: true })
        updatedCount += 1
      } else {
        batch.set(ref, {
          ...baseData,
          customDescription: '',
          customImage: '',
          studentTip: '',
          isVisible: true,
          createdAt: FieldValue.serverTimestamp(),
        })
        createdCount += 1
      }
    }

    await batch.commit()

    return res.status(200).json({
      ok: true,
      triggeredBy: auth.triggeredBy,
      totalScanned: enriched.length,
      created: createdCount,
      updated: updatedCount,
      sourceMode: enriched[0]?.source || 'catalog',
    })
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err?.message || 'Senkronizasyon sırasında beklenmeyen bir hata oluştu.',
    })
  }
}
