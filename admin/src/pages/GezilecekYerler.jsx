/*
================================================================================
DOSYA: admin/src/pages/GezilecekYerler.jsx
NE YAPAR?
  Gezilecek Yerler sayfasıdır. Mekanlar küçük kapak görseli, kategori rozeti
  ve yayında/gizli düğmesiyle sade kartlar hâlinde listelenir. "Yeni Mekan"
  ve kartlardaki "Düzenle" aynı formu (PlaceFields) ortadaki pencerede
  (FormModal) açar. Şehrimiz üst kapak slider'ı da kendi kartından açılan
  pencerede düzenlenir; "Vazgeç" kaydedilmemiş slider değişikliklerini geri alır.

VERİ AKIŞI:
  - 'places' koleksiyonu ve 'settings/citySlides' belgesi onSnapshot ile dinlenir.
  - Fotoğraflar tarayıcıda sıkıştırılıp data URL olarak 'photos' dizisine,
    ilk fotoğraf 'customImage' alanına yazılır.
  - "Hazır Nallıhan Kataloğunu Yükle" yalnızca düğmeye basılınca çalışır;
    eksik mekanları ekler, mevcutlarda fotoğrafları korur.
================================================================================
*/
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore'
import { Pencil, Plus, Search } from 'lucide-react'
import FormModal from '../components/FormModal.jsx'
import PageHeader from '../components/PageHeader.jsx'
import RecordCard from '../components/RecordCard.jsx'
import StatusMessage from '../components/StatusMessage.jsx'
import {
  BTN_DANGER,
  BTN_PRIMARY,
  BTN_SECONDARY,
  BTN_SMALL,
  CARD,
  CHIP_ACCENT,
  FIELD,
  FILE_BUTTON,
  HINT,
  LABEL,
  SUBTLE_BOX,
  TEXTAREA,
  filterButton,
  visibilityButton,
} from '../components/ui.js'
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
    <div className={`${SUBTLE_BOX} flex flex-col gap-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800">Fotoğraflar ({photos.length})</p>
          <p className={HINT}>
            {photos.length > 1 ? 'Mobilde kaydırmalı galeri açılır' : photos.length === 1 ? 'Mobilde sabit tek görsel görünür' : 'Fotoğraf eklenmedi'}
          </p>
        </div>
        <label className={FILE_BUTTON}>
          {busy ? 'Yükleniyor...' : 'Bilgisayardan fotoğraf seç'}
          <input
            type="file"
            multiple
            accept="image/png, image/jpeg, image/webp"
            className="sr-only"
            disabled={busy}
            onChange={handleFiles}
          />
        </label>
      </div>

      <div className="flex gap-2">
        <input
          className={FIELD}
          value={urlInput}
          aria-label="Fotoğraf adresi"
          placeholder="veya doğrudan görsel URL yapıştırın (https://...)"
          onChange={(e) => setUrlInput(e.target.value)}
        />
        <button type="button" onClick={handleAddUrl} className={BTN_SECONDARY}>
          URL Ekle
        </button>
      </div>

      {photos.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((src, idx) => (
            <div
              key={`${idx}-${src.slice(0, 24)}`}
              className="overflow-hidden rounded-lg border border-slate-200 bg-white"
            >
              <img src={src} alt={`Fotoğraf ${idx + 1}`} className="h-24 w-full object-cover" />
              <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                {idx === 0 ? (
                  <span className="text-[11px] font-semibold text-primary">Kapak</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => makeCover(idx)}
                    className="rounded px-1 text-[11px] font-semibold text-slate-600 hover:text-primary hover:underline"
                  >
                    Kapak yap
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => removeAt(idx)}
                  className="rounded px-1 text-[11px] font-semibold text-red-700 hover:underline"
                >
                  Sil
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function TagPicker({ selected, onToggle }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium text-slate-700">Aktivite ve alan özellikleri</legend>
      <p className={HINT}>Kart üzerinde sade rozet olarak görünür.</p>
      <div className="flex flex-wrap gap-2">
        {ACTIVITY_TAGS.map((tag) => {
          const active = selected.includes(tag)
          return (
            <button
              key={tag}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(tag)}
              className={filterButton(active)}
            >
              {active ? '✓ ' : '+ '}
              {tag}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

function PlaceFields({ form, onChange, onToggleTag, onError }) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={`${LABEL} sm:col-span-2`}>
          Mekan Adı
          <input
            className={FIELD}
            value={form.name}
            placeholder="Örn: Kocahan"
            onChange={(e) => onChange('name', e.target.value)}
          />
        </label>
        <label className={LABEL}>
          Kategori
          <select
            className={FIELD}
            value={form.categoryKey}
            onChange={(e) => onChange('categoryKey', e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          İlçe Merkezine Mesafe
          <input
            className={FIELD}
            value={form.distanceLabel}
            placeholder="Örn: Merkeze ~28 km"
            onChange={(e) => onChange('distanceLabel', e.target.value)}
          />
        </label>
      </div>

      <PhotoManager photos={form.photos} onChange={(next) => onChange('photos', next)} onError={onError} />

      <TagPicker selected={form.tags} onToggle={onToggleTag} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={LABEL}>
          Enlem (Latitude)
          <input
            className={FIELD}
            value={form.latitude}
            placeholder="40.1864"
            onChange={(e) => onChange('latitude', e.target.value)}
          />
        </label>
        <label className={LABEL}>
          Boylam (Longitude)
          <input
            className={FIELD}
            value={form.longitude}
            placeholder="31.3519"
            onChange={(e) => onChange('longitude', e.target.value)}
          />
        </label>
      </div>

      <label className={LABEL}>
        Açıklama
        <textarea
          rows={3}
          className={TEXTAREA}
          value={form.customDescription}
          onChange={(e) => onChange('customDescription', e.target.value)}
        />
      </label>

      <label className={LABEL}>
        Öğrenci Notu (Ulaşım / Mevsim Tavsiyesi)
        <textarea
          rows={2}
          className={TEXTAREA}
          value={form.studentTip}
          onChange={(e) => onChange('studentTip', e.target.value)}
        />
      </label>
    </>
  )
}

function formFromPlace(item) {
  return {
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
  }
}

function PlaceRecord({ item, onNotice }) {
  const [open, setOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [form, setForm] = useState(() => formFromPlace(item))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const savedPhotos = extractPhotos(item)
  const cover = savedPhotos[0] || ''
  const isVisible = item.isVisible !== false

  function openEditor() {
    setForm(formFromPlace(item))
    setError('')
    setDirty(false)
    setOpen(true)
  }

  function setField(key, value) {
    setError('')
    setDirty(true)
    setForm((cur) => ({ ...cur, [key]: value }))
  }

  function toggleTag(tag) {
    setDirty(true)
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
      setDirty(false)
      setOpen(false)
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

  const meta = [item.distanceLabel, `${savedPhotos.length} fotoğraf`].filter(Boolean).join(' · ')

  return (
    <RecordCard
      title={item.name}
      badges={<span className={CHIP_ACCENT}>{labelForCategory(item.categoryKey)}</span>}
      meta={meta}
      thumbnail={
        cover ? (
          <img src={cover} alt="" className="h-12 w-16 shrink-0 rounded-lg border border-slate-200 object-cover" />
        ) : (
          <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-[11px] font-medium text-slate-500">
            Foto yok
          </div>
        )
      }
      actions={
        <>
          <button
            type="button"
            onClick={handleQuickToggle}
            className={visibilityButton(isVisible)}
            aria-label={isVisible ? 'Yayında; gizlemek için basın' : 'Gizli; yayına almak için basın'}
          >
            {isVisible ? 'Yayında' : 'Gizli'}
          </button>
          <button type="button" className={BTN_SMALL} onClick={openEditor}>
            <Pencil size={14} aria-hidden="true" /> Düzenle
          </button>
          <button type="button" className={BTN_DANGER} onClick={handleDelete}>
            Sil
          </button>
        </>
      }
    >
      {error && !open ? (
        <div className="mt-3">
          <StatusMessage tone="error">{error}</StatusMessage>
        </div>
      ) : null}
      <FormModal
        open={open}
        title="Mekanı düzenle"
        description={item.name}
        onClose={() => {
          setError('')
          setOpen(false)
        }}
        onSubmit={handleSave}
        submitLabel="Değişiklikleri Kaydet"
        saving={saving}
        dirty={dirty}
      >
        <PlaceFields form={form} onChange={setField} onToggleTag={toggleTag} onError={setError} />
        <StatusMessage tone="error">{error}</StatusMessage>
      </FormModal>
    </RecordCard>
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

// Pencere bir <form> içindedir; bu kutularda Enter slider'ı kaydetmesin diye durdurulur.
function blockEnterSubmit(event) {
  if (event.key === 'Enter') event.preventDefault()
}

function CitySlidesManager({ onNotice }) {
  const [open, setOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [slides, setSlides] = useState([])
  const [savedCount, setSavedCount] = useState(0)
  const [saving, setSaving] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [newUrl, setNewUrl] = useState('')
  const remoteSlidesRef = useRef([])

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'settings', 'citySlides'), (snap) => {
      const data = snap.exists() ? snap.data() : null
      const next = Array.isArray(data?.slides) ? data.slides : []
      remoteSlidesRef.current = next
      setSavedCount(next.length)
      setSlides(next)
    })
    return () => unsub()
  }, [])

  function totalSize(list) {
    return list.reduce((sum, s) => sum + String(s.url || '').length, 0)
  }

  function handleClose() {
    // Vazgeç: kaydedilmemiş slider değişiklikleri son kayıtlı hâle döner.
    setSlides(remoteSlidesRef.current)
    setNewUrl('')
    setError('')
    setDirty(false)
    setOpen(false)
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
      setDirty(true)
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
      setDirty(true)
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
    setDirty(true)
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
    setDirty(true)
    setSlides((cur) => cur.map((s, i) => (i === idx ? { ...s, [key]: value } : s)))
  }

  function removeSlide(idx) {
    setDirty(true)
    setSlides((cur) => cur.filter((_, i) => i !== idx))
  }

  function moveFirst(idx) {
    if (idx === 0) return
    setDirty(true)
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
      setDirty(false)
      setOpen(false)
    } catch (err) {
      setError(`Kaydedilemedi: ${err?.message || 'bilinmiyor'}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className={`${CARD} flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between`}>
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-slate-900">Şehrimiz üst kapak slider’ı</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Mobildeki Şehrimiz sekmesinin en üstünde dönen fotoğraf ve YouTube videoları · {savedCount} öğe
        </p>
      </div>
      <button type="button" className={BTN_SMALL} onClick={() => setOpen(true)}>
        <Pencil size={14} aria-hidden="true" /> Slider’ı Düzenle
      </button>

      <FormModal
        open={open}
        title="Şehrimiz kapak slider’ı"
        description="Fotoğraf yükleyebilir veya doğrudan YouTube video linki yapıştırabilirsiniz. Değişiklikler kaydedilince mobilde görünür."
        onClose={handleClose}
        onSubmit={(event) => {
          event.preventDefault()
          handleSave()
        }}
        submitLabel="Kapak Slider Değişikliklerini Kaydet"
        saving={saving}
        dirty={dirty}
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            className={FIELD}
            value={newUrl}
            aria-label="YouTube linki veya görsel adresi"
            placeholder="YouTube video linki veya görsel adresi yapıştırın..."
            onKeyDown={blockEnterSubmit}
            onChange={(e) => setNewUrl(e.target.value)}
          />
          <div className="flex gap-2">
            <button type="button" onClick={handleAddUrl} className={BTN_SECONDARY}>
              + Link Ekle
            </button>
            <label className={FILE_BUTTON}>
              {busy ? 'Yükleniyor...' : '+ Kapak Fotoğrafı Seç'}
              <input
                type="file"
                multiple
                accept="image/png, image/jpeg, image/webp"
                className="sr-only"
                disabled={busy}
                onChange={handleFiles}
              />
            </label>
          </div>
        </div>

        <StatusMessage tone="error">{error}</StatusMessage>

        {slides.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
            Henüz kapak fotoğrafı veya YouTube videosu eklenmedi. Yukarıdan fotoğraf seçin veya YouTube linki yapıştırıp kaydedin.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {slides.map((slide, idx) => {
              const ytId = extractYouTubeIdAdmin(slide.youtubeId || slide.url)
              const previewSrc = ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : slide.url
              return (
                <div key={slide.id || idx} className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="relative h-32 w-full overflow-hidden rounded-md bg-slate-200">
                    <img src={previewSrc} alt={slide.title || 'Kapak'} className="h-full w-full object-cover" />
                    <span className="absolute left-2 top-2 rounded bg-slate-900/75 px-2 py-0.5 text-[11px] font-semibold text-white">
                      {ytId ? 'YouTube video' : 'Fotoğraf'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    {idx > 0 ? (
                      <button type="button" onClick={() => moveFirst(idx)} className={BTN_SMALL}>
                        İlk sıraya al
                      </button>
                    ) : (
                      <span className={CHIP_ACCENT}>1. slayt</span>
                    )}
                    <button type="button" onClick={() => removeSlide(idx)} className={BTN_DANGER}>
                      Sil
                    </button>
                  </div>
                  <input
                    className={FIELD}
                    value={slide.title || ''}
                    aria-label={`${idx + 1}. slayt başlığı`}
                    placeholder="Başlık (ör. Nallıhan Kuş Cenneti)"
                    onKeyDown={blockEnterSubmit}
                    onChange={(e) => updateSlide(idx, 'title', e.target.value)}
                  />
                  <input
                    className={FIELD}
                    value={slide.caption || ''}
                    aria-label={`${idx + 1}. slayt alt açıklaması`}
                    placeholder="Kısa alt açıklama (isteğe bağlı)"
                    onKeyDown={blockEnterSubmit}
                    onChange={(e) => updateSlide(idx, 'caption', e.target.value)}
                  />
                </div>
              )
            })}
          </div>
        )}
      </FormModal>
    </section>
  )
}

const EMPTY_PLACE = {
  name: '',
  categoryKey: 'gezi',
  distanceLabel: '',
  tags: ['Gezilecek Yer'],
  latitude: '',
  longitude: '',
  customDescription: '',
  studentTip: '',
  photos: [],
}

export default function GezilecekYerler() {
  const [items, setItems] = useState([])
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const [seeding, setSeeding] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [addError, setAddError] = useState('')
  const [manual, setManual] = useState(EMPTY_PLACE)
  const [manualDirty, setManualDirty] = useState(false)
  const [creating, setCreating] = useState(false)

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
    setCreating(true)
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
      setManual(EMPTY_PLACE)
      setManualDirty(false)
      setShowAdd(false)
      setNotice(`"${cleanName}" listeye eklendi.`)
    } catch (err) {
      setAddError(`Eklenemedi: ${err?.message || 'bilinmiyor'}`)
    } finally {
      setCreating(false)
    }
  }

  const visibleCount = items.filter((i) => i.isVisible !== false).length

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <PageHeader
        title="Gezilecek Yerler"
        count={`${visibleCount} yayında / ${items.length} toplam`}
        description="Mekanların metinlerini, mesafelerini, aktivite rozetlerini ve çoklu fotoğraflarını buradan yönetin."
      >
        <button type="button" disabled={seeding} onClick={handleSeedCatalog} className={BTN_SECONDARY}>
          {seeding ? 'Yükleniyor...' : 'Hazır Nallıhan Kataloğunu Yükle (11 Mekan)'}
        </button>
        <button
          type="button"
          className={BTN_PRIMARY}
          onClick={() => {
            setAddError('')
            setShowAdd(true)
          }}
        >
          <Plus size={16} aria-hidden="true" /> Yeni Mekan
        </button>
      </PageHeader>

      <StatusMessage tone="info">{notice}</StatusMessage>

      <CitySlidesManager onNotice={setNotice} />

      <div className="relative">
        <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          className={`${FIELD} pl-9`}
          type="search"
          value={query}
          aria-label="Mekan ara"
          placeholder="Mekan adı, mesafe veya rozet ara (örn: Mangal, Kamp, Kocahan)..."
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <ul className="flex flex-col gap-3">
        {filtered.map((item) => (
          <PlaceRecord key={item.id} item={item} onNotice={setNotice} />
        ))}
      </ul>
      {filtered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
          Henüz kayıt yok. Yukarıdaki <strong>Hazır Nallıhan Kataloğunu Yükle</strong> butonuna basarak 11 mekanı anında ekleyebilirsiniz.
        </p>
      ) : null}

      <FormModal
        open={showAdd}
        title="Yeni mekan"
        description="Mekan adı zorunludur; kayıt kimliği addan üretilir."
        onClose={() => setShowAdd(false)}
        onSubmit={handleCreate}
        submitLabel="Mekanı Kaydet"
        saving={creating}
        dirty={manualDirty}
      >
        <PlaceFields
          form={manual}
          onChange={(key, value) => {
            setManualDirty(true)
            setManual((c) => ({ ...c, [key]: value }))
          }}
          onToggleTag={(tag) => {
            setManualDirty(true)
            setManual((c) => ({
              ...c,
              tags: c.tags.includes(tag) ? c.tags.filter((t) => t !== tag) : [...c.tags, tag],
            }))
          }}
          onError={setAddError}
        />
        <StatusMessage tone="error">{addError}</StatusMessage>
      </FormModal>
    </div>
  )
}
