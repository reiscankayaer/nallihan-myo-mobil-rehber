import { useEffect, useMemo, useState } from 'react'
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore'
import { db } from '../firebase'

const CATEGORIES = [
  { key: 'gezi', label: 'Gezi & Tarih' },
  { key: 'piknik', label: 'Piknik & Mangal' },
  { key: 'kamp', label: 'Kamp & Doğa' },
]

const ACTIVITY_TAGS = [
  'Gezilecek Yer',
  'Tarihi Mekan',
  'Piknik Alanı',
  'Kamp Uygun',
  'Mangal Serbest',
  'Kontrollü Ateş',
  'Ateş Yakılmaz',
  'Kafe & Çay',
  'Doğa Yürüyüşü',
  'Fotoğraf Noktası',
  'Göl Manzarası',
  'Ücretsiz Giriş',
]

const NALLIHAN_CATALOG = [
  {
    id: 'kocahan',
    name: 'Kocahan (Nasuh Paşa Hanı)',
    categoryKey: 'gezi',
    distanceLabel: 'İlçe Merkezinde',
    tags: ['Gezilecek Yer', 'Tarihi Mekan', 'Kafe & Çay'],
    latitude: 40.1864,
    longitude: 31.3519,
    customDescription:
      '1599 yılında Nasuh Paşa tarafından yaptırılan tarihi Osmanlı hanı. Restore edilmiş taş avlusu ve ahşap dokusuyla ilçenin kalbinde nefes alınabilecek en otantik mekanlardan biridir.',
    studentTip:
      'Ders aralarında veya akşamüstü avlusunda çay-kahve içmek için birebir; merkeze yürüme mesafesinde.',
  },
  {
    id: 'tarihi-nallihan-evleri',
    name: 'Tarihi Nallıhan Evleri & Nasuh Paşa Camii',
    categoryKey: 'gezi',
    distanceLabel: 'İlçe Merkezinde',
    tags: ['Gezilecek Yer', 'Tarihi Mekan', 'Fotoğraf Noktası'],
    latitude: 40.1869,
    longitude: 31.3526,
    customDescription:
      '18. ve 19. yüzyıldan kalma cumbalı, ahşap oymalı geleneksel Osmanlı konakları ve hemen yanındaki kesme taş mimarili 1599 tarihli Nasuh Paşa Camii.',
    studentTip:
      'Gün batımından hemen önce sokaklarda yürüyüş ve fotoğraf çekimi için harika ışık verir.',
  },
  {
    id: 'ayhan-sumer-kultur',
    name: 'Ayhan Sümer Kültür Merkezi',
    categoryKey: 'gezi',
    distanceLabel: 'İlçe Merkezinde (~0,4 km)',
    tags: ['Gezilecek Yer', 'Tarihi Mekan', 'Ücretsiz Giriş'],
    latitude: 40.1852,
    longitude: 31.3502,
    customDescription:
      'Nallıhan’ın yerel tarihini, iğne oyası kültürünü ve sanat etkinliklerini barındıran; sergi ve söyleşilere ev sahipliği yapan ilçe kültür merkezi.',
    studentTip:
      'İlçedeki ücretsiz sergi, tiyatro ve öğrenci etkinliklerini buradan takip edebilirsin.',
  },
  {
    id: 'hosebe-mesire',
    name: 'Hoşebe Mesire Alanı',
    categoryKey: 'piknik',
    distanceLabel: 'Merkeze ~3 km',
    tags: ['Piknik Alanı', 'Mangal Serbest', 'Ücretsiz Giriş'],
    latitude: 40.2058,
    longitude: 31.3392,
    customDescription:
      'Çam ormanlarının içinde, temiz havası ve hazır kamelyalarıyla hafta sonları mangal ve piknik yapmak için ilçe merkezine en yakın mesire alanı.',
    studentTip:
      'Sınıfça veya arkadaş grubuyla mangala gitmek için en pratik yer; merkeze çok yakın olduğu için ulaşımı kolay.',
  },
  {
    id: 'tapduk-emre-turbesi',
    name: 'Tapduk Emre Türbesi (Emremsultan)',
    categoryKey: 'gezi',
    distanceLabel: 'Merkeze ~22 km',
    tags: ['Gezilecek Yer', 'Tarihi Mekan', 'Ücretsiz Giriş'],
    latitude: 40.0975,
    longitude: 31.3522,
    customDescription:
      'Yunus Emre’nin hocası Tapduk Emre’ye atfedilen türbe ve Emremsultan Köyü. Huzurlu atmosferi ve tarihi mirasıyla ilçenin en bilinen inanç ve kültür noktasıdır.',
    studentTip:
      'Özellikle bahar aylarında köy dokusu çok güzel oluyor; sakin bir hafta sonu gezisi için ideal.',
  },
  {
    id: 'kiz-tepesi',
    name: 'Kız Tepesi Tabiat Anıtı',
    categoryKey: 'kamp',
    distanceLabel: 'Merkeze ~26 km',
    tags: ['Gezilecek Yer', 'Fotoğraf Noktası', 'Doğa Yürüyüşü'],
    latitude: 40.1302,
    longitude: 31.5945,
    customDescription:
      'Sarı, kırmızı ve kahverengi jeolojik katmanlarıyla dikkat çeken doğal oluşum. Fotoğraf tutkunları ve doğa yürüyüşü yapanlar için eşsiz bir manzara sunar.',
    studentTip:
      'Kuş Cenneti yolu üzerinde olduğu için iki noktayı aynı gün gezmek çok mantıklı.',
  },
  {
    id: 'kus-cenneti',
    name: 'Nallıhan Kuş Cenneti (Davutoğlan)',
    categoryKey: 'gezi',
    distanceLabel: 'Merkeze ~28 km',
    tags: ['Gezilecek Yer', 'Fotoğraf Noktası', 'Ateş Yakılmaz'],
    latitude: 40.1145,
    longitude: 31.6082,
    customDescription:
      'Aladağ Çayı’nın Sarıyar Barajı’na döküldüğü noktada yer alan, yaklaşık 179 kuş türüne ev sahipliği yapan koruma altındaki sulak alan ve gözlem kuleleri.',
    studentTip:
      'Koruma alanı olduğu için ateş ve mangal yasaktır. Sabah erken saatlerde gitmek gözlem için en iyisidir.',
  },
  {
    id: 'sariyar-kayikbasi',
    name: 'Sarıyar Barajı & Kayıkbaşı',
    categoryKey: 'kamp',
    distanceLabel: 'Merkeze ~28 km',
    tags: ['Piknik Alanı', 'Kamp Uygun', 'Göl Manzarası'],
    latitude: 40.0436,
    longitude: 31.4184,
    customDescription:
      'Sarıyar Hasan Polatkan Baraj Gölü kıyısında, gün batımı manzarası ve sakin doğasıyla çadır kampı ve göl kenarı dinlenmesi için tercih edilen bölge.',
    studentTip:
      'Akşamları göl kenarı serin olur; kamp veya uzun oturma planında yanına mutlaka kalın bir üst al.',
  },
  {
    id: 'uyuzsuyu-selalesi',
    name: 'Uyuzsuyu (Ilıca) Şelalesi',
    categoryKey: 'kamp',
    distanceLabel: 'Merkeze ~30 km',
    tags: ['Piknik Alanı', 'Kamp Uygun', 'Kontrollü Ateş', 'Doğa Yürüyüşü'],
    latitude: 40.2642,
    longitude: 31.5471,
    customDescription:
      'Sarıçalı Dağı eteklerinde yaklaşık 50 metre yükseklikten dökülen şelale ve ormanlık vadi. Serin havası, yürüyüş parkuru ve kamp imkanıyla doğaseverlerin gözdesidir.',
    studentTip:
      'Bahar sonunda su debisi en yüksek halindedir. Orman içi patika için rahat spor ayakkabı giy.',
  },
  {
    id: 'cayirhan-gol-kenari',
    name: 'Çayırhan Göl Kenarı',
    categoryKey: 'piknik',
    distanceLabel: 'Merkeze ~35 km',
    tags: ['Gezilecek Yer', 'Göl Manzarası', 'Kafe & Çay'],
    latitude: 40.1204,
    longitude: 31.6939,
    customDescription:
      'Sarıyar Baraj Gölü’nün Çayırhan kıyısında yürüyüş yolları, gün batımı izleme alanları ve göl kenarı dinlenme noktaları.',
    studentTip:
      'EGO ve ÖTA otobüsleri Çayırhan’dan geçtiği için aracı olmayan öğrenciler için ulaşımı en rahat göl noktası.',
  },
  {
    id: 'juliopolis-antik-kenti',
    name: 'Juliopolis Antik Kenti',
    categoryKey: 'gezi',
    distanceLabel: 'Merkeze ~39 km',
    tags: ['Gezilecek Yer', 'Tarihi Mekan', 'Ateş Yakılmaz'],
    latitude: 40.1239,
    longitude: 31.7118,
    customDescription:
      'Tarihi İpek Yolu üzerindeki Roma dönemine uzanan önemli antik kent ve nekropol alanı. Çayırhan yakınlarında yer alan arkeolojik sit bölgesidir.',
    studentTip:
      'Çayırhan Göl Kenarı gezisiyle birleştirip tek seferde görebilirsin; sit alanı olduğu için ateş yakmak yasaktır.',
  },
]

const FIELD =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-700 focus:outline-none'

function labelForCategory(key) {
  return CATEGORIES.find((c) => c.key === key)?.label || 'Gezi & Tarih'
}

function normalizeImageUrl(raw) {
  let url = typeof raw === 'string' ? raw.trim() : ''
  if (!url) return ''
  if (url.includes('google.') && url.includes('imgurl=')) {
    try {
      const u = new URL(url)
      const inner = u.searchParams.get('imgurl')
      if (inner) url = decodeURIComponent(inner).trim()
    } catch {
      // geçersiz URL yok sayılır
    }
  }
  const wikiMatch = url.match(/commons\.wikimedia\.org\/wiki\/(File:[^?#]+)/i)
  if (wikiMatch) {
    url = `https://commons.wikimedia.org/wiki/Special:FilePath/${wikiMatch[1]}?width=1200`
  }
  return url
}

async function compressPlaceImage(file) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 900 / Math.max(bitmap.width, 1))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.72)
}

function extractPhotos(item) {
  if (Array.isArray(item.photos) && item.photos.length > 0) {
    return item.photos.filter((u) => typeof u === 'string' && u.trim())
  }
  if (typeof item.customImage === 'string' && item.customImage.trim()) {
    return [item.customImage.trim()]
  }
  return []
}

function totalPhotosSize(list) {
  return list.reduce((sum, u) => sum + (typeof u === 'string' ? u.length : 0), 0)
}

function slugifyId(name) {
  return (
    name
      .toLocaleLowerCase('tr')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ı/g, 'i')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || `mekan-${Date.now()}`
  )
}

function PhotoManager({ photos, onChange, onError }) {
  const [urlInput, setUrlInput] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleFiles(event) {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    setBusy(true)
    onError('')
    try {
      const next = [...photos]
      for (const file of files) {
        const dataUrl = await compressPlaceImage(file)
        if (totalPhotosSize([...next, dataUrl]) > 850000) {
          onError('Firestore belge sınırı nedeniyle bir mekana en fazla ~6 sıkıştırılmış fotoğraf eklenebilir.')
          break
        }
        next.push(dataUrl)
      }
      onChange(next)
    } catch {
      onError('Görsel işlenemedi; JPG, PNG veya WebP formatında bir dosya seçin.')
    } finally {
      setBusy(false)
    }
  }

  function handleAddUrl() {
    const clean = normalizeImageUrl(urlInput)
    if (!clean) return
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
      onError('Geçerli bir https:// görsel adresi girin.')
      return
    }
    onError('')
    onChange([...photos, clean])
    setUrlInput('')
  }

  function removeAt(idx) {
    onChange(photos.filter((_, i) => i !== idx))
  }

  function makeCover(idx) {
    if (idx === 0) return
    const next = [...photos]
    const [picked] = next.splice(idx, 1)
    next.unshift(picked)
    onChange(next)
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-800">
          Fotoğraflar ({photos.length}) — {photos.length > 1 ? 'Mobilde kaydırmalı galeri açılır' : photos.length === 1 ? 'Mobilde sabit tek görsel görünür' : 'Fotoğraf eklenmedi'}
        </span>
        <label className="cursor-pointer rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-semibold text-amber-50 hover:bg-amber-800">
          {busy ? 'Yükleniyor...' : '+ Bilgisayardan Fotoğraf Seç'}
          <input
            type="file"
            multiple
            accept="image/png, image/jpeg, image/webp"
            className="hidden"
            disabled={busy}
            onChange={handleFiles}
          />
        </label>
      </div>

      <div className="flex gap-2">
        <input
          className={FIELD}
          value={urlInput}
          placeholder="veya doğrudan görsel URL yapıştırın (https://...)"
          onChange={(e) => setUrlInput(e.target.value)}
        />
        <button
          type="button"
          onClick={handleAddUrl}
          className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          URL Ekle
        </button>
      </div>

      {photos.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {photos.map((src, idx) => (
            <div
              key={`${idx}-${src.slice(0, 24)}`}
              className="group relative overflow-hidden rounded-lg border border-slate-300 bg-white"
            >
              <img
                src={src}
                alt={`Fotoğraf ${idx + 1}`}
                className="h-24 w-full object-cover"
              />
              {idx === 0 ? (
                <span className="absolute left-1.5 top-1.5 rounded bg-amber-900/90 px-1.5 py-0.5 text-[10px] font-bold text-amber-100">
                  Kapak
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => makeCover(idx)}
                  className="absolute left-1.5 top-1.5 rounded bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-amber-900"
                >
                  Kapak Yap
                </button>
              )}
              <button
                type="button"
                onClick={() => removeAt(idx)}
                className="absolute right-1.5 top-1.5 rounded bg-red-600/90 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-red-700"
              >
                Sil
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function TagPicker({ selected, onToggle }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-slate-700">
        Aktivite & Alan Özellikleri (Kart üzerinde sade rozet olarak görünür)
      </span>
      <div className="flex flex-wrap gap-2">
        {ACTIVITY_TAGS.map((tag) => {
          const active = selected.includes(tag)
          return (
            <button
              key={tag}
              type="button"
              onClick={() => onToggle(tag)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                active
                  ? 'border-amber-800 bg-amber-900 text-amber-50'
                  : 'border-slate-300 bg-white text-slate-600 hover:border-amber-700'
              }`}
            >
              {active ? '✓ ' : '+ '}
              {tag}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function PlaceRecord({ item, onNotice }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(() => ({
    name: item.name || '',
    categoryKey: CATEGORIES.some((c) => c.key === item.categoryKey) ? item.categoryKey : 'gezi',
    distanceLabel: item.distanceLabel || '',
    tags: Array.isArray(item.tags) ? item.tags : ['Gezilecek Yer'],
    latitude: item.latitude ?? '',
    longitude: item.longitude ?? '',
    customDescription: item.customDescription || '',
    studentTip: item.studentTip || '',
    photos: extractPhotos(item),
    isVisible: item.isVisible !== false,
  }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const cover = form.photos[0] || ''
  const isVisible = item.isVisible !== false

  function setField(key, value) {
    setError('')
    setForm((cur) => ({ ...cur, [key]: value }))
  }

  function toggleTag(tag) {
    setForm((cur) => {
      const exists = cur.tags.includes(tag)
      return {
        ...cur,
        tags: exists ? cur.tags.filter((t) => t !== tag) : [...cur.tags, tag],
      }
    })
  }

  async function handleQuickToggle(event) {
    event.stopPropagation()
    try {
      const next = !isVisible
      await updateDoc(doc(db, 'places', item.id), { isVisible: next })
      setForm((cur) => ({ ...cur, isVisible: next }))
      onNotice(next ? `"${item.name}" yayına alındı.` : `"${item.name}" gizlendi.`)
    } catch (err) {
      setError(`Güncelleme hatası: ${err?.message || 'bilinmiyor'}`)
    }
  }

  async function handleSave(event) {
    event.preventDefault()
    const cleanName = form.name.trim().slice(0, 140)
    if (!cleanName) {
      setError('Mekan adı zorunludur.')
      return
    }
    const latNum = form.latitude === '' ? null : Number(form.latitude)
    const lonNum = form.longitude === '' ? null : Number(form.longitude)

    setSaving(true)
    setError('')
    try {
      await updateDoc(doc(db, 'places', item.id), {
        name: cleanName,
        categoryKey: form.categoryKey,
        categoryLabel: labelForCategory(form.categoryKey),
        distanceLabel: form.distanceLabel.trim().slice(0, 60),
        tags: form.tags,
        latitude: Number.isFinite(latNum) ? latNum : null,
        longitude: Number.isFinite(lonNum) ? lonNum : null,
        customDescription: form.customDescription.trim().slice(0, 1500),
        studentTip: form.studentTip.trim().slice(0, 500),
        photos: form.photos,
        customImage: form.photos[0] || '',
        isVisible: Boolean(form.isVisible),
        updatedAt: serverTimestamp(),
      })
      onNotice(`"${cleanName}" kaydedildi.`)
    } catch (err) {
      setError(`Kaydedilemedi: ${err?.message || 'Firestore yazma iznini kontrol edin.'}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!window.confirm(`"${item.name}" kaydını kalıcı olarak silmek istiyor musunuz?`)) return
    try {
      await deleteDoc(doc(db, 'places', item.id))
      onNotice(`"${item.name}" silindi.`)
    } catch (err) {
      setError(`Silinemedi: ${err?.message || 'bilinmiyor'}`)
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') setOpen((v) => !v)
        }}
        className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50"
      >
        <div className="flex min-w-0 items-center gap-3">
          {cover ? (
            <img
              src={cover}
              alt={item.name}
              className="h-12 w-16 shrink-0 rounded-lg border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg border border-dashed border-amber-300 bg-amber-50 text-[11px] font-semibold text-amber-800">
              Foto Yok
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-bold text-slate-900">{item.name}</span>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                {labelForCategory(form.categoryKey)}
              </span>
              {form.distanceLabel ? (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  {form.distanceLabel}
                </span>
              ) : null}
              <span className="text-xs text-slate-500">
                {form.photos.length} fotoğraf
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleQuickToggle}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
              isVisible
                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
            }`}
          >
            {isVisible ? 'Yayında' : 'Gizli'}
          </button>
          <span className="text-xs font-semibold text-slate-400">{open ? '▲' : '▼'}</span>
        </div>
      </div>

      {open ? (
        <form onSubmit={handleSave} className="flex flex-col gap-4 border-t border-slate-200 p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Mekan Adı
              <input
                className={FIELD}
                value={form.name}
                onChange={(e) => setField('name', e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Kategori
              <select
                className={FIELD}
                value={form.categoryKey}
                onChange={(e) => setField('categoryKey', e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              İlçe Merkezine Mesafe
              <input
                className={FIELD}
                value={form.distanceLabel}
                placeholder="Örn: Merkeze ~28 km"
                onChange={(e) => setField('distanceLabel', e.target.value)}
              />
            </label>
          </div>

          <PhotoManager
            photos={form.photos}
            onChange={(next) => setField('photos', next)}
            onError={setError}
          />

          <TagPicker selected={form.tags} onToggle={toggleTag} />

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Enlem (Latitude)
              <input
                className={FIELD}
                value={form.latitude}
                placeholder="40.1864"
                onChange={(e) => setField('latitude', e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Boylam (Longitude)
              <input
                className={FIELD}
                value={form.longitude}
                placeholder="31.3519"
                onChange={(e) => setField('longitude', e.target.value)}
              />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Açıklama
            <textarea
              rows={3}
              className={FIELD}
              value={form.customDescription}
              onChange={(e) => setField('customDescription', e.target.value)}
            />
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Öğrenci Notu (Ulaşım / Mevsim Tavsiyesi)
            <textarea
              rows={2}
              className={FIELD}
              value={form.studentTip}
              onChange={(e) => setField('studentTip', e.target.value)}
            />
          </label>

          {error ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleDelete}
              className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              Mekanı Sil
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  )
}


async function compressSlideImage(file) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1100 / Math.max(bitmap.width, 1))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.72)
}

function extractYouTubeIdAdmin(raw) {
  if (typeof raw !== 'string') return ''
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed
  const m = trimmed.match(/(?:youtube\.com\/watch\?.*v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([a-zA-Z0-9_-]{11})/)
  return m?.[1] || ''
}

function CitySlidesManager({ onNotice }) {
  const [open, setOpen] = useState(false)
  const [slides, setSlides] = useState([])
  const [saving, setSaving] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [newUrl, setNewUrl] = useState('')

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'settings', 'citySlides'), (snap) => {
      const data = snap.exists() ? snap.data() : null
      setSlides(Array.isArray(data?.slides) ? data.slides : [])
    })
    return () => unsub()
  }, [])

  function totalSize(list) {
    return list.reduce((sum, s) => sum + String(s.url || '').length, 0)
  }

  async function handleFiles(event) {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    setBusy(true)
    setError('')
    try {
      const next = [...slides]
      for (const file of files) {
        const dataUrl = await compressSlideImage(file)
        if (totalSize([...next, { url: dataUrl }]) > 850000) {
          setError('En fazla ~5-6 sıkıştırılmış kapak görseli eklenebilir.')
          break
        }
        next.push({
          id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'image',
          title: 'Nallıhan',
          caption: '',
          url: dataUrl,
        })
      }
      setSlides(next)
    } catch {
      setError('Görsel işlenemedi; JPG, PNG veya WebP seçin.')
    } finally {
      setBusy(false)
    }
  }

  function handleAddUrl() {
    const raw = newUrl.trim()
    if (!raw) return
    const ytId = extractYouTubeIdAdmin(raw)
    if (ytId) {
      setError('')
      setSlides((cur) => [
        ...cur,
        {
          id: `yt-${Date.now()}`,
          type: 'youtube',
          youtubeId: ytId,
          title: 'Nallıhan Tanıtım',
          caption: '',
          url: `https://www.youtube.com/watch?v=${ytId}`,
        },
      ])
      setNewUrl('')
      return
    }
    const clean = normalizeImageUrl(raw)
    if (!clean) return
    setError('')
    setSlides((cur) => [
      ...cur,
      {
        id: `slide-${Date.now()}`,
        type: 'image',
        title: 'Nallıhan',
        caption: '',
        url: clean,
      },
    ])
    setNewUrl('')
  }

  function updateSlide(idx, key, value) {
    setSlides((cur) => cur.map((s, i) => (i === idx ? { ...s, [key]: value } : s)))
  }

  function removeSlide(idx) {
    setSlides((cur) => cur.filter((_, i) => i !== idx))
  }

  function moveFirst(idx) {
    if (idx === 0) return
    setSlides((cur) => {
      const next = [...cur]
      const [picked] = next.splice(idx, 1)
      next.unshift(picked)
      return next
    })
  }

  async function handleSave() {
    setSaving(true)
    setError('')
    try {
      const cleaned = slides
        .filter((s) => typeof s.url === 'string' && s.url.trim())
        .map((s, i) => {
          const ytId = extractYouTubeIdAdmin(s.youtubeId || s.url)
          return {
            id: s.id || `slide-${i}`,
            type: ytId ? 'youtube' : 'image',
            youtubeId: ytId || '',
            title: String(s.title || '').trim().slice(0, 80),
            caption: String(s.caption || '').trim().slice(0, 140),
            url: ytId ? `https://www.youtube.com/watch?v=${ytId}` : s.url.trim(),
          }
        })
      await setDoc(doc(db, 'settings', 'citySlides'), {
        slides: cleaned,
        updatedAt: serverTimestamp(),
      })
      onNotice(`Şehrimiz kapak slider içeriği güncellendi (${cleaned.length} öğe).`)
    } catch (err) {
      setError(`Kaydedilemedi: ${err?.message || 'bilinmiyor'}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-amber-300 bg-amber-50/60 shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-bold text-amber-950 hover:bg-amber-50"
      >
        <span>Şehrimiz Üst Kapak Fotoğraf & YouTube Video Slider — {slides.length} öğe</span>
        <span className="text-amber-800">{open ? '▲' : '▼'}</span>
      </button>

      {open ? (
        <div className="flex flex-col gap-4 border-t border-amber-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-600">
              Mobildeki Şehrimiz sekmesinin en üstünde dönen fotoğraf ve YouTube videolarını buradan yönetin. Fotoğraf yükleyebilir veya doğrudan YouTube video linki yapıştırabilirsiniz.
            </p>
            <label className="cursor-pointer rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-semibold text-amber-50 hover:bg-amber-800">
              {busy ? 'Yükleniyor...' : '+ Kapak Fotoğrafı Seç'}
              <input
                type="file"
                multiple
                accept="image/png, image/jpeg, image/webp"
                className="hidden"
                disabled={busy}
                onChange={handleFiles}
              />
            </label>
          </div>

          <div className="flex gap-2">
            <input
              className={FIELD}
              value={newUrl}
              placeholder="YouTube video linki veya görsel adresi yapıştırın..."
              onChange={(e) => setNewUrl(e.target.value)}
            />
            <button
              type="button"
              onClick={handleAddUrl}
              className="shrink-0 rounded-lg border border-amber-800 px-3 py-2 text-xs font-bold text-amber-950 hover:bg-amber-50"
            >
              + Link Ekle
            </button>
          </div>

          {error ? <p className="text-xs font-semibold text-red-700">{error}</p> : null}

          {slides.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
              Henüz kapak fotoğrafı veya YouTube videosu eklenmedi. Yukarıdan fotoğraf seçin veya YouTube linki yapıştırıp kaydedin.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {slides.map((slide, idx) => {
                const ytId = extractYouTubeIdAdmin(slide.youtubeId || slide.url)
                const previewSrc = ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : slide.url
                return (
                  <div key={slide.id || idx} className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="relative h-36 w-full overflow-hidden rounded-md bg-slate-900">
                      <img src={previewSrc} alt={slide.title || 'Kapak'} className="h-full w-full object-cover" />
                      {ytId ? (
                        <span className="absolute left-2 top-2 rounded bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white shadow">
                          YouTube Video
                        </span>
                      ) : (
                        <span className="absolute left-2 top-2 rounded bg-slate-900/80 px-2 py-0.5 text-[11px] font-bold text-white">
                          Fotoğraf
                        </span>
                      )}
                      <div className="absolute right-2 top-2 flex gap-1">
                        {idx > 0 ? (
                          <button
                            type="button"
                            onClick={() => moveFirst(idx)}
                            className="rounded bg-slate-900/80 px-2 py-1 text-[11px] font-semibold text-white hover:bg-slate-900"
                          >
                            İlk Sıraya Al
                          </button>
                        ) : (
                          <span className="rounded bg-amber-600 px-2 py-1 text-[11px] font-bold text-white">1. Slayt</span>
                        )}
                        <button
                          type="button"
                          onClick={() => removeSlide(idx)}
                          className="rounded bg-red-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-800"
                        >
                          Sil
                        </button>
                      </div>
                    </div>
                    <input
                      className={FIELD}
                      value={slide.title || ''}
                      placeholder="Başlık (ör. Nallıhan Kuş Cenneti)"
                      onChange={(e) => updateSlide(idx, 'title', e.target.value)}
                    />
                    <input
                      className={FIELD}
                      value={slide.caption || ''}
                      placeholder="Kısa alt açıklama (isteğe bağlı)"
                      onChange={(e) => updateSlide(idx, 'caption', e.target.value)}
                    />
                  </div>
                )
              })}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="rounded-lg bg-amber-900 px-4 py-2 text-xs font-bold text-amber-50 hover:bg-amber-800 disabled:opacity-60"
            >
              {saving ? 'Kaydediliyor...' : 'Kapak Slider Değişikliklerini Kaydet'}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default function GezilecekYerler() {
  const [items, setItems] = useState([])
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const [seeding, setSeeding] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [addError, setAddError] = useState('')
  const [manual, setManual] = useState({
    name: '',
    categoryKey: 'gezi',
    distanceLabel: '',
    tags: ['Gezilecek Yer'],
    latitude: '',
    longitude: '',
    customDescription: '',
    studentTip: '',
    photos: [],
  })

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'places'), (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'tr'))
      setItems(list)
    })
    return () => unsub()
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr')
    if (!q) return items
    return items.filter(
      (i) =>
        String(i.name || '').toLocaleLowerCase('tr').includes(q) ||
        String(i.distanceLabel || '').toLocaleLowerCase('tr').includes(q) ||
        (Array.isArray(i.tags) && i.tags.some((t) => t.toLocaleLowerCase('tr').includes(q))),
    )
  }, [items, query])

  async function handleSeedCatalog() {
    setSeeding(true)
    setNotice('')
    try {
      const existingMap = new Map(items.map((i) => [i.id, i]))
      let added = 0
      let updated = 0

      for (const place of NALLIHAN_CATALOG) {
        const cur = existingMap.get(place.id)
        if (!cur) {
          await setDoc(doc(db, 'places', place.id), {
            ...place,
            categoryLabel: labelForCategory(place.categoryKey),
            photos: [],
            customImage: '',
            isVisible: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
          added += 1
        } else {
          await updateDoc(doc(db, 'places', place.id), {
            categoryKey: place.categoryKey,
            categoryLabel: labelForCategory(place.categoryKey),
            distanceLabel: cur.distanceLabel || place.distanceLabel,
            tags: Array.isArray(cur.tags) && cur.tags.length > 0 ? cur.tags : place.tags,
            latitude: typeof cur.latitude === 'number' ? cur.latitude : place.latitude,
            longitude: typeof cur.longitude === 'number' ? cur.longitude : place.longitude,
            customDescription: cur.customDescription || place.customDescription,
            studentTip: cur.studentTip || place.studentTip,
            updatedAt: serverTimestamp(),
          })
          updated += 1
        }
      }
      setNotice(`Hazır Nallıhan kataloğu işlendi: ${added} yeni mekan eklendi, ${updated} mevcut kayıt güncellendi (fotoğraflar korundu).`)
    } catch (err) {
      setNotice(`Katalog yüklenemedi: ${err?.message || 'bilinmiyor'}`)
    } finally {
      setSeeding(false)
    }
  }

  async function handleCreate(event) {
    event.preventDefault()
    const cleanName = manual.name.trim().slice(0, 140)
    if (!cleanName) {
      setAddError('Mekan adı zorunludur.')
      return
    }
    const id = slugifyId(cleanName)
    const latNum = manual.latitude === '' ? null : Number(manual.latitude)
    const lonNum = manual.longitude === '' ? null : Number(manual.longitude)

    setAddError('')
    try {
      await setDoc(doc(db, 'places', id), {
        name: cleanName,
        categoryKey: manual.categoryKey,
        categoryLabel: labelForCategory(manual.categoryKey),
        distanceLabel: manual.distanceLabel.trim().slice(0, 60),
        tags: manual.tags,
        latitude: Number.isFinite(latNum) ? latNum : null,
        longitude: Number.isFinite(lonNum) ? lonNum : null,
        customDescription: manual.customDescription.trim().slice(0, 1500),
        studentTip: manual.studentTip.trim().slice(0, 500),
        photos: manual.photos,
        customImage: manual.photos[0] || '',
        isVisible: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      setManual({
        name: '',
        categoryKey: 'gezi',
        distanceLabel: '',
        tags: ['Gezilecek Yer'],
        latitude: '',
        longitude: '',
        customDescription: '',
        studentTip: '',
        photos: [],
      })
      setShowAdd(false)
      setNotice(`"${cleanName}" listeye eklendi.`)
    } catch (err) {
      setAddError(`Eklenemedi: ${err?.message || 'bilinmiyor'}`)
    }
  }

  const visibleCount = items.filter((i) => i.isVisible !== false).length

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">Gezilecek Yerler</h1>
            <span className="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-bold text-amber-900">
              {visibleCount} yayında / {items.length} toplam
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Mekanların metinlerini, mesafelerini, aktivite rozetlerini ve çoklu fotoğraflarını buradan yönetin.
          </p>
        </div>

        <button
          type="button"
          disabled={seeding}
          onClick={handleSeedCatalog}
          className="rounded-lg bg-amber-900 px-4 py-2 text-sm font-semibold text-amber-50 hover:bg-amber-800 disabled:opacity-60"
        >
          {seeding ? 'Yükleniyor...' : 'Hazır Nallıhan Kataloğunu Yükle (11 Mekan)'}
        </button>
      </div>

      {notice ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950">
          {notice}
        </div>
      ) : null}

      <CitySlidesManager onNotice={setNotice} />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-bold text-slate-900 hover:bg-slate-50"
        >
          <span>+ Manuel Yeni Mekan Ekle</span>
          <span className="text-slate-400">{showAdd ? '▲' : '▼'}</span>
        </button>

        {showAdd ? (
          <form onSubmit={handleCreate} className="flex flex-col gap-4 border-t border-slate-200 p-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                Mekan Adı
                <input
                  className={FIELD}
                  value={manual.name}
                  placeholder="Örn: Kocahan"
                  onChange={(e) => setManual((c) => ({ ...c, name: e.target.value }))}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                Kategori
                <select
                  className={FIELD}
                  value={manual.categoryKey}
                  onChange={(e) => setManual((c) => ({ ...c, categoryKey: e.target.value }))}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                İlçe Merkezine Mesafe
                <input
                  className={FIELD}
                  value={manual.distanceLabel}
                  placeholder="Örn: Merkeze ~12 km"
                  onChange={(e) => setManual((c) => ({ ...c, distanceLabel: e.target.value }))}
                />
              </label>
            </div>

            <PhotoManager
              photos={manual.photos}
              onChange={(next) => setManual((c) => ({ ...c, photos: next }))}
              onError={setAddError}
            />

            <TagPicker
              selected={manual.tags}
              onToggle={(tag) =>
                setManual((c) => ({
                  ...c,
                  tags: c.tags.includes(tag) ? c.tags.filter((t) => t !== tag) : [...c.tags, tag],
                }))
              }
            />

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                Enlem (Latitude)
                <input
                  className={FIELD}
                  value={manual.latitude}
                  placeholder="40.1864"
                  onChange={(e) => setManual((c) => ({ ...c, latitude: e.target.value }))}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                Boylam (Longitude)
                <input
                  className={FIELD}
                  value={manual.longitude}
                  placeholder="31.3519"
                  onChange={(e) => setManual((c) => ({ ...c, longitude: e.target.value }))}
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Açıklama
              <textarea
                rows={3}
                className={FIELD}
                value={manual.customDescription}
                onChange={(e) => setManual((c) => ({ ...c, customDescription: e.target.value }))}
              />
            </label>

            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Öğrenci Notu
              <textarea
                rows={2}
                className={FIELD}
                value={manual.studentTip}
                onChange={(e) => setManual((c) => ({ ...c, studentTip: e.target.value }))}
              />
            </label>

            {addError ? (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                {addError}
              </p>
            ) : null}

            <div className="flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Mekanı Kaydet
              </button>
            </div>
          </form>
        ) : null}
      </div>

      <input
        className={FIELD}
        value={query}
        placeholder="Mekan adı, mesafe veya rozet ara (örn: Mangal, Kamp, Kocahan)..."
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className="flex flex-col gap-3">
        {filtered.map((item) => (
          <PlaceRecord key={item.id} item={item} onNotice={setNotice} />
        ))}
        {filtered.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
            Henüz kayıt yok. Yukarıdaki <strong>Hazır Nallıhan Kataloğunu Yükle</strong> butonuna basarak 11 mekanı anında ekleyebilirsiniz.
          </p>
        ) : null}
      </div>
    </div>
  )
}
