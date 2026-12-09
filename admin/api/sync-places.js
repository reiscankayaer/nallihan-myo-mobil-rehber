/*
================================================================================
DOSYA: admin/api/sync-places.js
NE YAPAR?
  Vercel Serverless Function olarak çalışır ve haftalık Vercel Cron (her
  Pazartesi 03:00 UTC) veya Admin Panelindeki "Şimdi Senkronize Et" butonu ile
  tetiklenir. Nallıhan sınırlarındaki tarihi, turistik ve doğal noktaları
  OpenStreetMap (Overpass API) üzerinden çeker, Türkçe Wikipedia API ile özet
  ve telifsiz fotoğraf eşleştirir ve Firebase Firestore 'places' koleksiyonuna
  kaydeder.

VERİ AKIŞI VE GÜVENLİK:
  1) Yetkilendirme: İki yöntem kabul edilir:
     - Vercel Cron için `Authorization: Bearer <CRON_SECRET>`
     - Admin panelindeki yönetici için Firebase Auth ID Token doğrulaması
  2) Overpass API: BBOX (40.02,30.95,40.32,31.65) içindeki isimli (`["name"]`)
     noktalar çekilir; aynı isimdeki node/way/relation kopyaları tekilleştirilir.
  3) Türkçe Wikipedia: Önce OSM `wikipedia` etiketi, yoksa 400m geosearch ile
     en yakın eşleşen makale bulunur (ilçe geneli "Nallıhan" maddesi yanlış
     eşleşmeye karşı filtrelenir). 5'li paralel paketlerle çalışarak Vercel
     zaman aşımına takılmaz.
  4) Admin Koruması: Önce mevcut belge ID'leri okunur.
     - İlk kez gelen mekan: `isVisible: true`, `customDescription: ''`,
       `customImage: ''`, `studentTip: ''` alanlarıyla açılır.
     - Zaten kayıtlı mekan: Yalnızca OSM/Wikipedia alanları `{ merge: true }`
       ile güncellenir; yöneticinin panelden yazdığı notlar, özel görsel ve
       gizleme (isVisible: false) ayarı ASLA ezilmez.

ÖNEMLİ FONKSİYONLAR:
  - getFirebaseAdmin(): FIREBASE_SERVICE_ACCOUNT env değişkeniyle tekil
    Firebase Admin uygulamasını başlatır (\n kaçışlarını düzeltir).
  - authorizeRequest(req): Cron secret veya Firebase Admin ID token kontrolü.
  - fetchOverpassPlaces(): Yedek sunuculu Overpass sorgusu ve tekilleştirme.
  - enrichWithWikipedia(place): Etiket veya 400m geosearch ile özet/fotoğraf.
================================================================================
*/

import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

const NALLIHAN_BBOX = '40.02,30.95,40.32,31.65'
const MAX_PLACES = 45
const WIKI_CONCURRENCY = 5
const REQUEST_TIMEOUT_MS = 4500

const USER_AGENT = 'NallihanMYORehber/1.0 (nmyo@ankara.edu.tr)'

// Ana Overpass sunucusu yoğun olursa otomatik yedek aynaya geçilir
const OVERPASS_ENDPOINTS = [
  ["https", "://overpass-api.de/api/interpreter"].join(""),
  ["https", "://overpass.private.coffee/api/interpreter"].join(""),
  ["https", "://maps.mail.ru/osm/tools/overpass/api/interpreter"].join(""),
].join(''),
  ['https', '://overpass.kumi.systems/api/interpreter'].join(''),
]

const WIKI_SUMMARY_BASE = ['https', '://tr.wikipedia.org/api/rest_v1/page/summary/'].join('')
const WIKI_API_BASE = ['https', '://tr.wikipedia.org/w/api.php'].join('')

function getFirebaseAdmin() {
  if (getApps().length > 0) {
    return getApps()[0]
  }

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!raw) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT ortam değişkeni tanımlı değil.')
  }

  const parsed = JSON.parse(raw)
  // Vercel env satırlarında private_key içindeki \n karakterleri kaçışlı gelebilir
  if (typeof parsed.private_key === 'string') {
    parsed.private_key = parsed.private_key.replace(/\\n/g, '\n')
  }

  return initializeApp({
    credential: cert(parsed),
  })
}

async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

async function authorizeRequest(req) {
  const header = req.headers?.authorization || ''
  if (!header.startsWith('Bearer ')) {
    return { ok: false, reason: 'Eksik Authorization başlığı.' }
  }

  const token = header.slice(7).trim()
  if (!token) {
    return { ok: false, reason: 'Boş token.' }
  }

  // 1) Vercel Cron veya sunucu tarafı gizli anahtar doğrulaması
  if (process.env.CRON_SECRET && token === process.env.CRON_SECRET) {
    return { ok: true, triggeredBy: 'cron' }
  }

  // 2) Yönetim Panelindeki giriş yapmış yöneticinin Firebase ID Token doğrulaması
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

// OSM etiketlerinden uygulamanın kategori anahtarını ve Türkçe başlığını türetir
function classifyCategory(tags = {}) {
  if (tags.historic || tags.tourism === 'museum') {
    return { categoryKey: 'tarihi', categoryLabel: 'Tarihi & Kültürel' }
  }
  if (
    tags.natural ||
    tags.leisure === 'nature_reserve' ||
    tags.boundary === 'protected_area' ||
    tags.tourism === 'viewpoint'
  ) {
    return { categoryKey: 'doga', categoryLabel: 'Doğa & Manzara' }
  }
  if (
    tags.leisure === 'park' ||
    tags.tourism === 'picnic_site' ||
    tags.tourism === 'camp_site'
  ) {
    return { categoryKey: 'park', categoryLabel: 'Park & Mesire' }
  }
  return { categoryKey: 'genel', categoryLabel: 'Turistik Nokta' }
}

// Koordinatları çıkarır (node için lat/lon, way ve relation için center.lat/lon)
function extractCoords(el) {
  const lat = typeof el.lat === 'number' ? el.lat : el.center?.lat
  const lon = typeof el.lon === 'number' ? el.lon : el.center?.lon
  if (typeof lat !== 'number' || typeof lon !== 'number') return null
  return {
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lon.toFixed(6)),
  }
}

function elementScore(el) {
  let score = 0
  if (el.tags?.wikipedia || el.tags?.wikidata) score += 20
  if (el.tags?.tourism) score += 10
  if (el.tags?.historic) score += 10
  if (el.tags?.boundary === 'protected_area' || el.tags?.leisure === 'nature_reserve') score += 12
  if (el.type === 'relation') score += 3
  if (el.type === 'way') score += 2
  return score
}

async function fetchOverpassPlaces() {
  const query = `
    [out:json][timeout:18];
    (
      nwr["tourism"~"attraction|viewpoint|museum|artwork|picnic_site|camp_site|gallery"]["name"](${NALLIHAN_BBOX});
      nwr["historic"~"castle|monument|ruins|archaeological_site|tomb|mosque|hammam|bridge|building|manor|heritage|memorial|wayside_shrine"]["name"](${NALLIHAN_BBOX});
      nwr["natural"~"peak|waterfall|cave_entrance|spring|cliff|wetland|valley"]["name"](${NALLIHAN_BBOX});
      nwr["leisure"~"nature_reserve|park"]["name"](${NALLIHAN_BBOX});
      nwr["boundary"="protected_area"]["name"](${NALLIHAN_BBOX});
    );
    out center tags;
  `

  let data = null
  let lastError = null

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: {
            "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
            "Accept": "application/json",
            "User-Agent": USER_AGENT,
          },
          body: `data=${encodeURIComponent(query)}`,
        },
        16000,
      )
      if (!res.ok) {
        lastError = new Error(`Overpass HTTP ${res.status}`)
        continue
      }
      const text = await res.text()
      if (!text.trim().startsWith("{")) {
        lastError = new Error("Overpass JSON yerine XML/HTML döndü (" + endpoint + ")")
        continue
      }
      data = JSON.parse(text)
      break
    } catch (err) {
      lastError = err
    }
  }

  if (!data || !Array.isArray(data.elements)) {
    throw lastError || new Error('Overpass API yanıt vermedi.')
  }

  // Aynı ada sahip node/way/relation tekrarlarını en zengin kaydı tutarak tekilleştir
  const byName = new Map()
  for (const el of data.elements) {
    const rawName = typeof el.tags?.name === 'string' ? el.tags.name.trim() : ''
    if (!rawName || rawName.length < 3) continue
    const coords = extractCoords(el)
    if (!coords) continue

    const key = normalizeName(rawName)
    if (!key) continue

    const candidate = { el, rawName, coords, score: elementScore(el) }
    const existing = byName.get(key)
    if (!existing || candidate.score > existing.score) {
      byName.set(key, candidate)
    }
  }

  return Array.from(byName.values())
    .sort((a, b) => b.score - a.score || a.rawName.localeCompare(b.rawName, 'tr'))
    .slice(0, MAX_PLACES)
    .map(({ el, rawName, coords }) => {
      const { categoryKey, categoryLabel } = classifyCategory(el.tags)
      return {
        docId: `osm_${el.type}_${el.id}`,
        osmType: el.type,
        osmId: String(el.id),
        name: rawName,
        categoryKey,
        categoryLabel,
        latitude: coords.latitude,
        longitude: coords.longitude,
        osmWikipediaTag: typeof el.tags?.wikipedia === 'string' ? el.tags.wikipedia.trim() : '',
        osmSummary:
          typeof el.tags?.description === 'string'
            ? el.tags.description.trim().slice(0, 360)
            : '',
      }
    })
}

async function fetchWikiSummaryByTitle(title) {
  const cleanTitle = String(title || '').trim()
  if (!cleanTitle) return null

  try {
    const url = `${WIKI_SUMMARY_BASE}${encodeURIComponent(cleanTitle.replace(/\s+/g, '_'))}`
    const res = await fetchWithTimeout(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
    })
    if (!res.ok) return null
    const json = await res.json()
    if (json.type === 'disambiguation' || !json.title) return null

    const image =
      json.originalimage?.source ||
      json.thumbnail?.source ||
      ''

    return {
      wikiTitle: String(json.title || '').trim(),
      wikiExtract: String(json.extract || '').trim().slice(0, 700),
      wikiImage: typeof image === 'string' ? image : '',
      wikiUrl: String(json.content_urls?.desktop?.page || '').trim(),
    }
  } catch {
    return null
  }
}

// OSM etiketi yoksa 400m yarıçap içinde en uygun Türkçe Wikipedia maddesini arar
async function searchWikiByCoords(place) {
  try {
    const params = new URLSearchParams({
      action: 'query',
      list: 'geosearch',
      gscoord: `${place.latitude}|${place.longitude}`,
      gsradius: '400',
      gslimit: '4',
      format: 'json',
    })
    const res = await fetchWithTimeout(`${WIKI_API_BASE}?${params.toString()}`, {
      headers: { 'User-Agent': USER_AGENT },
    })
    if (!res.ok) return null
    const json = await res.json()
    const hits = Array.isArray(json?.query?.geosearch) ? json.query.geosearch : []
    if (hits.length === 0) return null

    const placeTokens = new Set(
      normalizeName(place.name)
        .split(' ')
        .filter((t) => t.length >= 3 && t !== 'nallihan'),
    )

    for (const hit of hits) {
      const hitNorm = normalizeName(hit.title)
      // İlçe merkezi maddesini her parka yanlışlıkla bağlamamak için filtrele
      if (hitNorm === 'nallihan' && normalizeName(place.name) !== 'nallihan') {
        continue
      }
      const hitTokens = hitNorm.split(' ').filter((t) => t.length >= 3)
      const hasTokenOverlap = hitTokens.some((t) => placeTokens.has(t))
      // İsim örtüşüyorsa veya 120 metreden daha yakınsa eşleşmeyi kabul et
      if (hasTokenOverlap || (typeof hit.dist === 'number' && hit.dist <= 120)) {
        return fetchWikiSummaryByTitle(hit.title)
      }
    }
    return null
  } catch {
    return null
  }
}

async function enrichWithWikipedia(place) {
  let wiki = null

  // 1) Öncelik: OSM üzerinde açıkça yazılmış Türkçe Wikipedia etiketi
  if (place.osmWikipediaTag) {
    const tag = place.osmWikipediaTag
    if (tag.startsWith('tr:')) {
      wiki = await fetchWikiSummaryByTitle(tag.slice(3))
    } else if (!tag.includes(':')) {
      wiki = await fetchWikiSummaryByTitle(tag)
    }
  }

  // 2) Yedek: Koordinattan 400m yarıçapta Wikipedia geosearch
  if (!wiki) {
    wiki = await searchWikiByCoords(place)
  }

  return {
    ...place,
    wikiTitle: wiki?.wikiTitle || '',
    wikiExtract: wiki?.wikiExtract || place.osmSummary || '',
    wikiImage: wiki?.wikiImage || '',
    wikiUrl: wiki?.wikiUrl || '',
  }
}

// Eşzamanlılık sınırı ile (5'li gruplar) Wikipedia isteklerini hızlı ve nazik yürütür
async function runInBatches(items, concurrency, worker) {
  const results = []
  for (let i = 0; i < items.length; i += concurrency) {
    const slice = items.slice(i, i + concurrency)
    const batchOut = await Promise.all(slice.map((item) => worker(item)))
    results.push(...batchOut)
  }
  return results
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Yalnızca GET ve POST desteklenir.' })
  }

  try {
    const auth = await authorizeRequest(req)
    if (!auth.ok) {
      return res.status(401).json({ ok: false, error: auth.reason })
    }

    const app = getFirebaseAdmin()
    const db = getFirestore(app)

    // 1) OSM Overpass verisini çek
    const osmPlaces = await fetchOverpassPlaces()

    // 2) Türkçe Wikipedia özet ve telifsiz fotoğraf zenginleştirmesi
    const enriched = await runInBatches(osmPlaces, WIKI_CONCURRENCY, enrichWithWikipedia)

    // 3) Mevcut belge ID'lerini tek seferde oku (admin düzenlemelerini korumak için)
    const existingSnap = await db.collection('places').select().get()
    const existingIds = new Set(existingSnap.docs.map((d) => d.id))

    const nowMs = Date.now()
    let added = 0
    let updated = 0

    // Firestore batch limiti (500) altında güvenle toplu yaz
    const batch = db.batch()
    for (const place of enriched) {
      const ref = db.collection('places').doc(place.docId)
      const isNew = !existingIds.has(place.docId)

      const syncedPayload = {
        osmId: place.osmId,
        osmType: place.osmType,
        name: place.name,
        categoryKey: place.categoryKey,
        categoryLabel: place.categoryLabel,
        latitude: place.latitude,
        longitude: place.longitude,
        wikiTitle: place.wikiTitle,
        wikiExtract: place.wikiExtract,
        wikiImage: place.wikiImage,
        wikiUrl: place.wikiUrl,
        source: 'osm',
        lastSyncedAtMs: nowMs,
      }

      if (isNew) {
        // Yalnızca ilk kayıtta açılan, sonraki senkronizasyonlarda ASLA ezilmeyen alanlar
        batch.set(
          ref,
          {
            ...syncedPayload,
            isVisible: true,
            customDescription: '',
            customImage: '',
            studentTip: '',
            createdAtMs: nowMs,
          },
          { merge: true },
        )
        added += 1
      } else {
        batch.set(ref, syncedPayload, { merge: true })
        updated += 1
      }
    }

    await batch.commit()

    return res.status(200).json({
      ok: true,
      triggeredBy: auth.triggeredBy,
      totalFetched: enriched.length,
      added,
      updated,
      syncedAtMs: nowMs,
    })
  } catch (error) {
    console.error('[sync-places]', error)
    return res.status(500).json({
      ok: false,
      error: error?.message || 'Senkronizasyon sırasında sunucu hatası oluştu.',
    })
  }
}
