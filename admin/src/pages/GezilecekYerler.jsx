/*
================================================================================
DOSYA: admin/src/pages/GezilecekYerler.jsx
NE YAPAR?
  Yönetim panelindeki "Gezilecek Yerler" sayfasıdır. OpenStreetMap + Wikipedia
  senkronizasyonu ile Firestore `places` koleksiyonuna gelen mekanları yönetir.
  Yönetici her mekan için:
    - Görünürlük durumunu (`isVisible`) açıp kapatabilir,
    - Özel açıklama (`customDescription`), özel görsel URL (`customImage`) ve
      öğrenci ipucu (`studentTip`) ekleyebilir,
    - Manuel yeni mekan ekleyebilir veya silebilir,
    - Üstteki butonla `/api/sync-places` fonksiyonunu manuel tetikleyebilir.

VERİ AKIŞI:
  - `places` koleksiyonu onSnapshot ile canlı dinlenir.
  - Manuel senkronizasyon butonu, giriş yapmış yöneticinin Firebase Auth ID
    Token'ını alıp `POST /api/sync-places` isteğine `Authorization: Bearer`
    olarak ekler (tarayıcıda CRON_SECRET tutulmaz).
  - Kaydetme işlemleri yalnızca admin alanlarını ve manuel düzenlemeleri
    günceller; haftalık cron bu alanları ezmez.

ÖNEMLİ FONKSİYONLAR:
  - handleTriggerSync(): Firebase ID Token ile sunucu senkronizasyonunu başlatır.
  - PlaceRecord: Tek mekanın görünürlük, fotoğraf önizleme ve düzenleme formu.
================================================================================
*/

import { useEffect, useMemo, useState } from 'react'
import { getAuth } from 'firebase/auth'
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore'
import { Eye, EyeOff, MapPin, RefreshCw, Sparkles } from 'lucide-react'
import AccordionSection from '../components/AccordionSection.jsx'
import { db } from '../firebase.js'

const FIELD =
  'h-11 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500'

const CATEGORY_OPTIONS = [
  { key: 'tarihi', label: 'Tarihi & Kültürel' },
  { key: 'doga', label: 'Doğa & Manzara' },
  { key: 'park', label: 'Park & Mesire' },
  { key: 'genel', label: 'Turistik Nokta' },
]

const EMPTY_MANUAL = {
  name: '',
  categoryKey: 'doga',
  latitude: '',
  longitude: '',
  customDescription: '',
  customImage: '',
  studentTip: '',
  isVisible: true,
}

function writeError(code) {
  if (code === 'permission-denied') {
    return 'Firestore yazmayı reddetti. firestore.rules içine places kuralının yayınlandığını kontrol edin.'
  }
  if (code === 'unavailable') return 'Bağlantı kurulamadı. Yeniden deneyin.'
  return 'İşlem tamamlanamadı.'
}

function labelForCategory(key) {
  return CATEGORY_OPTIONS.find((c) => c.key === key)?.label || 'Turistik Nokta'
}

function normalizeImageUrl(raw) {
  let url = typeof raw === 'string' ? raw.trim() : ''
  if (!url) return ''
  if (url.includes('google.') && url.includes('imgurl=')) {
    try {
      const u = new URL(url)
      const inner = u.searchParams.get('imgurl')
      if (inner) url = decodeURIComponent(inner).trim()
    } catch (_) {}
  }
  const wikiMatch = url.match(/commons\.wikimedia\.org\/wiki\/(File:[^?#]+)/i)
  if (wikiMatch) {
    url = `https://commons.wikimedia.org/wiki/Special:FilePath/${wikiMatch[1]}?width=1200`
  }
  return url
}

async function compressPlaceImage(file) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 960 / Math.max(bitmap.width, 1))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.78)
}

function PlaceRecord({ item, onNotice }) {
  const [form, setForm] = useState(() => ({
    name: item.name || '',
    categoryKey: item.categoryKey || 'genel',
    isVisible: item.isVisible !== false,
    customDescription: item.customDescription || '',
    customImage: item.customImage || '',
    studentTip: item.studentTip || '',
  }))
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(false)
  const [error, setError] = useState('')

  const previewImg = normalizeImageUrl(form.customImage) || item.wikiImage || ''
  const isVisible = item.isVisible !== false

  function setField(key, value) {
    setError('')
    setForm((cur) => ({ ...cur, [key]: value }))
  }

  async function handleQuickToggle(event) {
    event.stopPropagation()
    try {
      const next = !isVisible
      await updateDoc(doc(db, 'places', item.id), { isVisible: next })
      setForm((cur) => ({ ...cur, isVisible: next }))
      onNotice(next ? `"${item.name}" uygulamada görünür yapıldı.` : `"${item.name}" uygulamadan gizlendi.`)
    } catch (err) {
      setError(writeError(err?.code))
    }
  }

  async function handleSave(event) {
    event.preventDefault()
    const cleanName = form.name.trim().slice(0, 140)
    if (!cleanName) {
      setError('Mekan adı zorunludur.')
      return
    }
    setSaving(true)
    try {
      await updateDoc(doc(db, 'places', item.id), {
        name: cleanName,
        categoryKey: form.categoryKey,
        categoryLabel: labelForCategory(form.categoryKey),
        isVisible: Boolean(form.isVisible),
        customDescription: form.customDescription.trim().slice(0, 1200),
        customImage: normalizeImageUrl(form.customImage).slice(0, 250000),
        studentTip: form.studentTip.trim().slice(0, 400),
      })
      onNotice('Mekan bilgileri güncellendi (haftalık senkron bu alanları ezmez).')
      setError('')
    } catch (err) {
      setError(writeError(err?.code))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!pendingDelete) {
      setPendingDelete(true)
      return
    }
    try {
      await deleteDoc(doc(db, 'places', item.id))
      onNotice('Mekan kaydı silindi.')
    } catch (err) {
      setError(writeError(err?.code))
    }
  }

  const badgeText = `${item.categoryLabel || labelForCategory(item.categoryKey)} · ${
    isVisible ? 'Yayında' : 'Gizli'
  }`

  return (
    <AccordionSection title={item.name || 'Adsız mekan'} badge={badgeText}>
      <form className="flex flex-col gap-4" onSubmit={handleSave}>
        {/* Özet Bilgi & Hızlı Görünürlük Satırı */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1 font-medium text-slate-700">
              <MapPin size={14} />
              {typeof item.latitude === 'number' && typeof item.longitude === 'number'
                ? `${item.latitude}, ${item.longitude}`
                : 'Koordinat yok'}
            </span>
            <span>Kaynak: {item.source === 'manual' ? 'Manuel' : 'OSM + Wikipedia'}</span>
          </div>
          <button
            type="button"
            onClick={handleQuickToggle}
            className={[
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold',
              isVisible
                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                : 'bg-slate-200 text-slate-700 hover:bg-slate-300',
            ].join(' ')}
          >
            {isVisible ? <Eye size={13} /> : <EyeOff size={13} />}
            {isVisible ? 'Uygulamada Görünür' : 'Gizli'}
          </button>
        </div>

        {/* Wikipedia Otomatik Verisi (salt okunur referans) */}
        {item.wikiExtract ? (
          <div className="rounded-md border border-amber-200 bg-amber-50/70 p-3 text-xs text-slate-700">
            <p className="mb-1 font-semibold text-amber-900">
              Wikipedia Otomatik Özeti ({item.wikiTitle || 'Eşleşen Madde'})
            </p>
            <p className="leading-relaxed">{item.wikiExtract}</p>
          </div>
        ) : null}

        {previewImg ? (
          <div className="overflow-hidden rounded-md border border-slate-200 bg-slate-100">
            <img
              src={previewImg}
              alt={item.name}
              className="h-44 w-full object-cover"
            />
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Mekan adı
            <input
              className={FIELD}
              value={form.name}
              maxLength={140}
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
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Özel Açıklama (Doldurulursa Wikipedia özetinin üstüne geçer)
          <textarea
            className={`${FIELD} min-h-24 py-2`}
            value={form.customDescription}
            maxLength={1200}
            placeholder="Boş bırakılırsa Wikipedia özeti gösterilir..."
            onChange={(e) => setField('customDescription', e.target.value)}
          />
        </label>

        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles size={14} className="text-amber-600" />
            Öğrenci Tavsiyesi (Uygulamada altın kutuda vurgulanır)
          </span>
          <textarea
            className={`${FIELD} min-h-20 py-2`}
            value={form.studentTip}
            maxLength={400}
            placeholder="Örn: Gün batımında manzara harika, kampüsten minibüsle 15 dk."
            onChange={(e) => setField('studentTip', e.target.value)}
          />
        </label>

        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Özel Fotoğraf URL (İsteğe bağlı — boşsa Wikipedia veya kategori görseli kullanılır)
          <input
            className={FIELD}
            value={form.customImage}
            maxLength={250000}
            placeholder="https://..."
            onChange={(e) => setField('customImage', e.target.value)}
          />
        </label>

        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            checked={form.isVisible}
            onChange={(e) => setField('isVisible', e.target.checked)}
            className="h-4 w-4 rounded border-slate-300"
          />
          Mobil uygulamada görünür olsun (`isVisible`)
        </label>

        {error ? (
          <p className="text-sm font-medium text-red-700" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={saving}
            className="h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
          >
            {saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="h-11 rounded-md bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800"
          >
            {pendingDelete ? 'Silmeyi Onayla' : 'Sil'}
          </button>
        </div>
      </form>
    </AccordionSection>
  )
}

export default function GezilecekYerler() {
  const [items, setItems] = useState([])
  const [filterText, setFilterText] = useState('')
  const [manual, setManual] = useState(EMPTY_MANUAL)
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [savingManual, setSavingManual] = useState(false)
  const [manualError, setManualError] = useState('')

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'places'),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
        list.sort((a, b) => {
          const visA = a.isVisible !== false ? 0 : 1
          const visB = b.isVisible !== false ? 0 : 1
          if (visA !== visB) return visA - visB
          return String(a.name || '').localeCompare(String(b.name || ''), 'tr')
        })
        setItems(list)
        setLoadError('')
      },
      () => setLoadError('Gezilecek yerler listesi okunamadı. Firestore kurallarını kontrol edin.'),
    )
    return unsubscribe
  }, [])

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(''), 5500)
    return () => window.clearTimeout(timer)
  }, [notice])

  const filtered = useMemo(() => {
    const q = filterText.trim().toLocaleLowerCase('tr')
    if (!q) return items
    return items.filter((item) =>
      `${item.name || ''} ${item.categoryLabel || ''} ${item.wikiTitle || ''}`
        .toLocaleLowerCase('tr')
        .includes(q),
    )
  }, [items, filterText])

  const visibleCount = items.filter((i) => i.isVisible !== false).length

  async function handleTriggerSync() {
    setSyncing(true)
    setLoadError('')
    try {
      const user = getAuth().currentUser
      if (!user) {
        setLoadError('Senkronizasyon için yönetici oturumu gerekiyor.')
        return
      }
      const idToken = await user.getIdToken()
      const res = await fetch('/api/sync-places', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      })

      const contentType = res.headers.get('content-type') || ''
      if (!contentType.includes('application/json')) {
        setLoadError(
          'API yanıtı JSON değil. Bu buton Vercel ortamında (veya yerel "vercel dev" ile) çalışır; saf "npm run dev" sunucusunda /api/ çalışmaz.',
        )
        return
      }

      const data = await res.json()
      if (!res.ok || !data.ok) {
        setLoadError(data.error || 'Senkronizasyon başarısız oldu.')
        return
      }

      setNotice(
        `Senkronizasyon tamamlandı: ${data.totalFetched} nokta tarandı (${data.added} yeni, ${data.updated} güncellendi).`,
      )
    } catch {
      setLoadError('Senkronizasyon isteği gönderilemedi.')
    } finally {
      setSyncing(false)
    }
  }

  async function handleCreateManual(event) {
    event.preventDefault()
    const cleanName = manual.name.trim().slice(0, 140)
    const lat = Number(String(manual.latitude).replace(',', '.'))
    const lon = Number(String(manual.longitude).replace(',', '.'))

    if (!cleanName) {
      setManualError('Mekan adı zorunludur.')
      return
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      setManualError('Geçerli enlem (ör. 40.186) ve boylam (ör. 31.351) girin.')
      return
    }

    setSavingManual(true)
    setManualError('')
    try {
      const id = `manual_${Date.now()}`
      await setDoc(doc(db, 'places', id), {
        name: cleanName,
        categoryKey: manual.categoryKey,
        categoryLabel: labelForCategory(manual.categoryKey),
        latitude: lat,
        longitude: lon,
        customDescription: manual.customDescription.trim().slice(0, 1200),
        customImage: normalizeImageUrl(manual.customImage).slice(0, 250000),
        studentTip: manual.studentTip.trim().slice(0, 400),
        wikiTitle: '',
        wikiExtract: '',
        wikiImage: '',
        wikiUrl: '',
        isVisible: Boolean(manual.isVisible),
        source: 'manual',
        createdAtMs: Date.now(),
        lastSyncedAtMs: Date.now(),
      })
      setManual(EMPTY_MANUAL)
      setNotice(`"${cleanName}" manuel olarak eklendi.`)
    } catch (err) {
      setManualError(writeError(err?.code))
    } finally {
      setSavingManual(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold text-primary">Gezilecek Yerler</h1>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
            {visibleCount} yayında / {items.length} toplam
          </span>
        </div>

        <button
          type="button"
          onClick={handleTriggerSync}
          disabled={syncing}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-3.5 text-xs font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
        >
          <RefreshCw size={15} className={syncing ? 'animate-spin' : ''} />
          {syncing ? 'OSM & Wiki Taranıyor...' : 'Şimdi Senkronize Et'}
        </button>
      </div>

      <p className="text-xs leading-relaxed text-slate-600">
        Her Pazartesi 03:00 UTC&apos;de OpenStreetMap ve Türkçe Wikipedia otomatik taranır.
        Buradan eklediğiniz özel açıklamalar, fotoğraflar, öğrenci tavsiyeleri ve gizleme
        tercihleri sonraki senkronizasyonlarda korunur.
      </p>

      {notice ? (
        <p
          className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm font-medium text-green-800"
          role="status"
        >
          {notice}
        </p>
      ) : null}

      {loadError ? (
        <p
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
          role="alert"
        >
          {loadError}
        </p>
      ) : null}

      <AccordionSection title="+ Manuel Gezilecek Yer Ekle">
        <form className="flex flex-col gap-3" onSubmit={handleCreateManual}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Mekan adı
              <input
                className={FIELD}
                value={manual.name}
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
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Enlem (Latitude)
              <input
                className={FIELD}
                placeholder="40.1865"
                value={manual.latitude}
                onChange={(e) => setManual((c) => ({ ...c, latitude: e.target.value }))}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Boylam (Longitude)
              <input
                className={FIELD}
                placeholder="31.3512"
                value={manual.longitude}
                onChange={(e) => setManual((c) => ({ ...c, longitude: e.target.value }))}
              />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Açıklama
            <textarea
              className={`${FIELD} min-h-20 py-2`}
              value={manual.customDescription}
              onChange={(e) => setManual((c) => ({ ...c, customDescription: e.target.value }))}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Öğrenci Tavsiyesi
            <input
              className={FIELD}
              value={manual.studentTip}
              onChange={(e) => setManual((c) => ({ ...c, studentTip: e.target.value }))}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Fotoğraf URL (İsteğe bağlı)
            <input
              className={FIELD}
              placeholder="https://..."
              value={manual.customImage}
              onChange={(e) => setManual((c) => ({ ...c, customImage: e.target.value }))}
            />
          </label>
          {manualError ? (
            <p className="text-sm font-medium text-red-700" role="alert">
              {manualError}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={savingManual}
            className="h-11 rounded-md bg-primary text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
          >
            {savingManual ? 'Ekleniyor...' : 'Mekanı Kaydet'}
          </button>
        </form>
      </AccordionSection>

      {items.length > 0 ? (
        <input
          className={FIELD}
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder="Mekan adı veya kategori ara..."
        />
      ) : null}

      {filtered.length === 0 && !loadError ? (
        <p className="rounded-md border border-slate-200 bg-white p-4 text-sm text-slate-600">
          Henüz kayıtlı gezilecek yer yok. Vercel yayını sonrası yukarıdaki &quot;Şimdi
          Senkronize Et&quot; butonuna basarak Nallıhan noktalarını otomatik doldurabilirsiniz.
        </p>
      ) : null}

      {filtered.map((item) => (
        <PlaceRecord key={item.id} item={item} onNotice={setNotice} />
      ))}
    </div>
  )
}
