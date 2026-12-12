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
import { db } from '../firebase.js'
import { parseScheduleFile } from '../utils/scheduleParser.js'

const CITIES = [
  { key: 'ankara', label: 'Ankara', allowEgo: true },
  { key: 'bolu', label: 'Bolu', allowEgo: false },
  { key: 'eskisehir', label: 'Eskişehir', allowEgo: false },
  { key: 'istanbul', label: 'İstanbul', allowEgo: false },
]

const STARTER_ROUTES = [
  {
    id: 'ankara-ego-677',
    cityKey: 'ankara',
    cityLabel: 'Ankara',
    serviceType: 'ego',
    companyName: 'EGO 677 (Ulus – Nallıhan)',
    routeSummary: 'Nallıhan · Çayırhan · Beypazarı · Ayaş · İstanbul Yolu · Ulus',
    activeDays: 'Hafta İçi · Cumartesi · Pazar',
    weekdayFromNallihan: '09:30, 18:00',
    weekdayToNallihan: '06:30, 15:00',
    weekendFromNallihan: '09:30, 18:00',
    weekendToNallihan: '06:30, 15:00',
    studentPrice: '',
    civilPrice: '',
    phones: '',
    notes: 'Sadece Ankara hattında EGO bulunur. Başkentkart / EGO Kartı geçerlidir (nakit geçmez). Karşı yön kalkışı Ulus’tandır.',
  },
  {
    id: 'ankara-nallihan-birlik',
    cityKey: 'ankara',
    cityLabel: 'Ankara',
    serviceType: 'seyahat',
    companyName: 'Nallıhan Birlik',
    routeSummary: 'Nallıhan ↔ Çayırhan ↔ Ankara',
    activeDays: 'Hafta İçi & Hafta Sonu',
    weekdayFromNallihan: '06:30, 08:45, 10:45, 14:30, 17:30',
    weekdayToNallihan: '07:00, 11:00, 14:00, 16:00, 18:00',
    weekendFromNallihan: '08:45, 10:45, 14:30, 17:30',
    weekendToNallihan: 'Cumartesi: 08:00, 11:00, 14:00, 16:00, 18:00 | Pazar: 11:00, 14:00, 16:00, 18:00',
    studentPrice: '',
    civilPrice: '',
    phones: 'Nallıhan: 0544 785 06 90, Çayırhan: 0544 785 06 89, Ankara: 0544 785 06 87',
    notes: 'Özel seyahat firması. Hafta sonu Pazar günü Ankara’dan 08:00 seferi yapılmaz.',
  },
  {
    id: 'istanbul-ozturk-seyahat',
    cityKey: 'istanbul',
    cityLabel: 'İstanbul',
    serviceType: 'seyahat',
    companyName: 'Öztürk Seyahat',
    routeSummary: 'Beypazarı · Çayırhan · Nallıhan ↔ Adapazarı · İzmit · Samandıra · İstanbul',
    activeDays: 'Salı · Cuma · Pazar',
    weekdayFromNallihan: 'Salı & Cuma: 08:30 (Çayırhan 07:50, Beypazarı 07:30)',
    weekdayToNallihan: 'Salı & Cuma: İstanbul 14:30 (Samandıra 16:00, İzmit 17:00, Adapazarı 17:30)',
    weekendFromNallihan: 'Pazar: 10:00 (Çayırhan 09:30, Beypazarı 09:00)',
    weekendToNallihan: 'Pazar: İstanbul 15:30 (Samandıra 17:00, İzmit 18:00, Adapazarı 18:30)',
    studentPrice: '',
    civilPrice: '',
    phones: 'Rezervasyon: 0546 796 03 05',
    notes: 'Seyahat firması (İstanbul hattında EGO bulunmaz). Rezervasyon önerilir.',
  },
  {
    id: 'istanbul-zeytinburnu',
    cityKey: 'istanbul',
    cityLabel: 'İstanbul',
    serviceType: 'seyahat',
    companyName: 'İstanbul (Zeytinburnu) Seyahat',
    routeSummary: 'Nallıhan ↔ İstanbul Zeytinburnu',
    activeDays: 'Salı · Cuma · Cumartesi',
    weekdayFromNallihan: 'Salı & Cuma (Afiş / belge yükleyerek saatleri güncelleyin)',
    weekdayToNallihan: '',
    weekendFromNallihan: 'Cumartesi (Afiş / belge yükleyerek saatleri güncelleyin)',
    weekendToNallihan: '',
    studentPrice: '',
    civilPrice: '',
    phones: '',
    notes: 'Salı, Cuma ve Cumartesi günleri Zeytinburnu seferi. Güncel tarife afişini panelden yükleyip otomatik taratabilirsiniz.',
  },
  {
    id: 'bolu-seyahat',
    cityKey: 'bolu',
    cityLabel: 'Bolu',
    serviceType: 'seyahat',
    companyName: 'Nallıhan – Bolu Seyahat Firmaları',
    routeSummary: 'Nallıhan ↔ Seben / Mudurnu ↔ Bolu',
    activeDays: 'Hafta İçi & Hafta Sonu',
    weekdayFromNallihan: 'Tarife fotoğrafı veya belge yüklenerek güncellenecek',
    weekdayToNallihan: '',
    weekendFromNallihan: '',
    weekendToNallihan: '',
    studentPrice: '',
    civilPrice: '',
    phones: '',
    notes: 'Bolu hattında EGO bulunmaz; yalnızca seyahat firmaları hizmet verir.',
  },
  {
    id: 'eskisehir-seyahat',
    cityKey: 'eskisehir',
    cityLabel: 'Eskişehir',
    serviceType: 'seyahat',
    companyName: 'Nallıhan – Eskişehir Seyahat Firmaları',
    routeSummary: 'Nallıhan ↔ Sarıcakaya / Mihalıççık ↔ Eskişehir',
    activeDays: 'Hafta İçi & Hafta Sonu',
    weekdayFromNallihan: 'Tarife fotoğrafı veya belge yüklenerek güncellenecek',
    weekdayToNallihan: '',
    weekendFromNallihan: '',
    weekendToNallihan: '',
    studentPrice: '',
    civilPrice: '',
    phones: '',
    notes: 'Eskişehir hattında EGO bulunmaz; yalnızca seyahat firmaları hizmet verir.',
  },
]

const FIELD =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-700 focus:outline-none'

function cityMeta(key) {
  return CITIES.find((c) => c.key === key) || CITIES[0]
}

function slugify(text) {
  return (
    String(text || '')
      .toLocaleLowerCase('tr')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ı/g, 'i')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || `hat-${Date.now()}`
  )
}

function emptyForm(cityKey = 'ankara') {
  return {
    cityKey,
    serviceType: 'seyahat',
    companyName: '',
    routeSummary: '',
    activeDays: 'Hafta İçi & Hafta Sonu',
    weekdayFromNallihan: '',
    weekdayToNallihan: '',
    weekendFromNallihan: '',
    weekendToNallihan: '',
    studentPrice: '',
    civilPrice: '',
    phones: '',
    notes: '',
    posterImage: '',
    rawOcrText: '',
    isVisible: true,
  }
}

function RouteFormFields({ form, setForm, onError }) {
  const [scanStatus, setScanStatus] = useState('')
  const [scanning, setScanning] = useState(false)
  const meta = cityMeta(form.cityKey)

  function setField(key, value) {
    onError('')
    setForm((cur) => {
      const next = { ...cur, [key]: value }
      if (key === 'cityKey' && value !== 'ankara') {
        next.serviceType = 'seyahat'
      }
      return next
    })
  }

  async function handleFileUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setScanning(true)
    onError('')
    try {
      const res = await parseScheduleFile(file, form.cityKey, setScanStatus)
      setForm((cur) => {
        const nextCity = cur.cityKey || res.detectedCity
        const nextService = nextCity === 'ankara' ? res.serviceType : 'seyahat'
        return {
          ...cur,
          cityKey: nextCity,
          serviceType: nextService,
          activeDays: res.activeDays || cur.activeDays,
          weekdayFromNallihan: res.weekdayFromNallihan || cur.weekdayFromNallihan,
          weekdayToNallihan: res.weekdayToNallihan || cur.weekdayToNallihan,
          weekendFromNallihan: res.weekendFromNallihan || cur.weekendFromNallihan,
          weekendToNallihan: res.weekendToNallihan || cur.weekendToNallihan,
          phones: res.phones || cur.phones,
          posterImage: res.posterImage || cur.posterImage,
          rawOcrText: res.rawText || '',
        }
      })
      setScanStatus(
        res.foundCount > 0
          ? `Belge tarandı: ${res.foundCount} saat ve bilgiler kutulara aktarıldı. Kontrol edip kaydedebilirsiniz.`
          : 'Belge okundu fakat net saat formatı yakalanamadı; ham metne bakıp düzeltebilirsiniz.',
      )
    } catch (err) {
      onError(`Dosya okunamadı: ${err?.message || 'Lütfen JPG, PNG, PDF veya TXT seçin.'}`)
      setScanStatus('')
    } finally {
      setScanning(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Fotoğraf & Belge Otomatik Okuyucu */}
      <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-amber-950">
              Fotoğraf veya Belgeden Otomatik Saat Oku
            </p>
            <p className="text-xs text-amber-900/80">
              Tarife afişi (JPG, PNG, WebP) veya belge (PDF, TXT, CSV) yükleyin; saatler, günler ve telefonlar otomatik dolar.
            </p>
          </div>
          <label className="cursor-pointer rounded-lg bg-amber-900 px-3.5 py-2 text-xs font-bold text-amber-50 hover:bg-amber-800">
            {scanning ? 'Taranıyor...' : 'Fotoğraf / Belge Seç'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf,.txt,.csv"
              className="hidden"
              disabled={scanning}
              onChange={handleFileUpload}
            />
          </label>
        </div>

        {scanStatus ? (
          <p className="mt-2 rounded-lg bg-white/90 px-3 py-1.5 text-xs font-semibold text-amber-950">
            {scanStatus}
          </p>
        ) : null}

        {form.posterImage ? (
          <div className="mt-3 flex items-center gap-3">
            <img
              src={form.posterImage}
              alt="Tarife afişi"
              className="h-20 w-28 rounded-lg border border-amber-300 object-cover"
            />
            <button
              type="button"
              onClick={() => setField('posterImage', '')}
              className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              Afişi Kaldır
            </button>
          </div>
        ) : null}

        {form.rawOcrText ? (
          <details className="mt-2">
            <summary className="cursor-pointer text-xs font-semibold text-amber-900">
              Belgeden okunan ham metni göster
            </summary>
            <pre className="mt-1 max-h-36 overflow-auto whitespace-pre-wrap rounded-lg border border-amber-200 bg-white p-2 text-[11px] text-slate-700">
              {form.rawOcrText}
            </pre>
          </details>
        ) : null}
      </div>

      {/* Şehir, Firma Türü, Ad */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Güzergâh Şehri
          <select
            className={FIELD}
            value={form.cityKey}
            onChange={(e) => setField('cityKey', e.target.value)}
          >
            {CITIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Hat Türü {!meta.allowEgo ? '(Sadece Seyahat)' : ''}
          <select
            className={FIELD}
            value={meta.allowEgo ? form.serviceType : 'seyahat'}
            disabled={!meta.allowEgo}
            onChange={(e) => setField('serviceType', e.target.value)}
          >
            {meta.allowEgo ? <option value="ego">EGO Belediye Otobüsü</option> : null}
            <option value="seyahat">Seyahat Firması</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Firma / Hat Adı
          <input
            className={FIELD}
            value={form.companyName}
            placeholder="Örn: Nallıhan Birlik / Öztürk Seyahat"
            onChange={(e) => setField('companyName', e.target.value)}
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Sefer Günleri
          <input
            className={FIELD}
            value={form.activeDays}
            placeholder="Örn: Hafta İçi & Hafta Sonu veya Salı · Cuma · Cumartesi"
            onChange={(e) => setField('activeDays', e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Güzergâh / Duraklar
          <input
            className={FIELD}
            value={form.routeSummary}
            placeholder="Örn: Nallıhan · Çayırhan · Beypazarı · Ankara"
            onChange={(e) => setField('routeSummary', e.target.value)}
          />
        </label>
      </div>

      {/* Hafta İçi Saatleri */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 md:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Hafta İçi — Nallıhan’dan Kalkış
          <textarea
            rows={2}
            className={FIELD}
            value={form.weekdayFromNallihan}
            placeholder="06:30, 08:45, 10:45, 14:30, 17:30"
            onChange={(e) => setField('weekdayFromNallihan', e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Hafta İçi — {meta.label}’dan Dönüş
          <textarea
            rows={2}
            className={FIELD}
            value={form.weekdayToNallihan}
            placeholder="07:00, 11:00, 14:00, 16:00, 18:00"
            onChange={(e) => setField('weekdayToNallihan', e.target.value)}
          />
        </label>
      </div>

      {/* Hafta Sonu Saatleri */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 md:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Hafta Sonu — Nallıhan’dan Kalkış
          <textarea
            rows={2}
            className={FIELD}
            value={form.weekendFromNallihan}
            placeholder="08:45, 10:45, 14:30, 17:30"
            onChange={(e) => setField('weekendFromNallihan', e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Hafta Sonu — {meta.label}’dan Dönüş
          <textarea
            rows={2}
            className={FIELD}
            value={form.weekendToNallihan}
            placeholder="Cumartesi: 08:00... | Pazar: 11:00..."
            onChange={(e) => setField('weekendToNallihan', e.target.value)}
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Telefon / Rezervasyon
          <input
            className={FIELD}
            value={form.phones}
            placeholder="Nallıhan: 0544..., Ankara: 0544..."
            onChange={(e) => setField('phones', e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Öğrenci Ücreti (Opsiyonel)
          <input
            className={FIELD}
            value={form.studentPrice}
            placeholder="Örn: 150 TL"
            onChange={(e) => setField('studentPrice', e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Sivil Ücret (Opsiyonel)
          <input
            className={FIELD}
            value={form.civilPrice}
            placeholder="Örn: 200 TL"
            onChange={(e) => setField('civilPrice', e.target.value)}
          />
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Açıklama / Ödeme Notu
        <textarea
          rows={2}
          className={FIELD}
          value={form.notes}
          onChange={(e) => setField('notes', e.target.value)}
        />
      </label>
    </div>
  )
}

function RouteItem({ item, onNotice }) {
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState(() => ({
    ...emptyForm(item.cityKey || 'ankara'),
    ...item,
    serviceType: item.cityKey === 'ankara' && item.serviceType === 'ego' ? 'ego' : 'seyahat',
  }))

  const isVisible = item.isVisible !== false

  async function handleSave(event) {
    event.preventDefault()
    const cleanName = form.companyName.trim().slice(0, 120)
    if (!cleanName) {
      setError('Firma / hat adı zorunludur.')
      return
    }
    const meta = cityMeta(form.cityKey)
    setSaving(true)
    setError('')
    try {
      await updateDoc(doc(db, 'transportation', item.id), {
        cityKey: meta.key,
        cityLabel: meta.label,
        serviceType: meta.allowEgo ? form.serviceType : 'seyahat',
        companyName: cleanName,
        routeSummary: form.routeSummary.trim().slice(0, 300),
        activeDays: form.activeDays.trim().slice(0, 120),
        weekdayFromNallihan: form.weekdayFromNallihan.trim().slice(0, 500),
        weekdayToNallihan: form.weekdayToNallihan.trim().slice(0, 500),
        weekendFromNallihan: form.weekendFromNallihan.trim().slice(0, 500),
        weekendToNallihan: form.weekendToNallihan.trim().slice(0, 500),
        studentPrice: form.studentPrice.trim().slice(0, 60),
        civilPrice: form.civilPrice.trim().slice(0, 60),
        phones: form.phones.trim().slice(0, 300),
        notes: form.notes.trim().slice(0, 600),
        posterImage: form.posterImage || '',
        isVisible: Boolean(form.isVisible),
        updatedAt: serverTimestamp(),
      })
      onNotice(`"${cleanName}" güncellendi.`)
    } catch (err) {
      setError(`Kaydedilemedi: ${err?.message || 'bilinmiyor'}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleToggle(event) {
    event.stopPropagation()
    try {
      const next = !isVisible
      await updateDoc(doc(db, 'transportation', item.id), { isVisible: next })
      setForm((c) => ({ ...c, isVisible: next }))
      onNotice(next ? `"${item.companyName}" yayına alındı.` : `"${item.companyName}" gizlendi.`)
    } catch (err) {
      setError(err?.message || 'Güncellenemedi.')
    }
  }

  async function handleDelete() {
    if (!window.confirm(`"${item.companyName}" kaydını silmek istiyor musunuz?`)) return
    await deleteDoc(doc(db, 'transportation', item.id))
    onNotice(`"${item.companyName}" silindi.`)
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
        className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-white">
            {cityMeta(item.cityKey).label}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              item.serviceType === 'ego' && item.cityKey === 'ankara'
                ? 'bg-blue-100 text-blue-900'
                : 'bg-amber-100 text-amber-900'
            }`}
          >
            {item.serviceType === 'ego' && item.cityKey === 'ankara' ? 'EGO' : 'Seyahat Firması'}
          </span>
          <span className="text-sm font-bold text-slate-900">{item.companyName}</span>
          {item.activeDays ? (
            <span className="text-xs text-slate-500">· {item.activeDays}</span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleToggle}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
              isVisible ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
            }`}
          >
            {isVisible ? 'Yayında' : 'Gizli'}
          </button>
          <span className="text-xs text-slate-400">{open ? '▲' : '▼'}</span>
        </div>
      </div>

      {open ? (
        <form onSubmit={handleSave} className="flex flex-col gap-4 border-t border-slate-200 p-4">
          <RouteFormFields form={form} setForm={setForm} onError={setError} />
          {error ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>
          ) : null}
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={handleDelete}
              className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              Hattı Sil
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

export default function Ulasim() {
  const [routes, setRoutes] = useState([])
  const [cityFilter, setCityFilter] = useState('all')
  const [notice, setNotice] = useState('')
  const [seeding, setSeeding] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [addError, setAddError] = useState('')
  const [draft, setDraft] = useState(() => emptyForm('ankara'))

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'transportation'), (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((r) => Boolean(r.cityKey))
        .sort((a, b) => {
          const order = ['ankara', 'bolu', 'eskisehir', 'istanbul']
          const diff = order.indexOf(a.cityKey) - order.indexOf(b.cityKey)
          if (diff !== 0) return diff
          if (a.serviceType === 'ego' && b.serviceType !== 'ego') return -1
          if (b.serviceType === 'ego' && a.serviceType !== 'ego') return 1
          return String(a.companyName || '').localeCompare(String(b.companyName || ''), 'tr')
        })
      setRoutes(list)
    })
    return () => unsub()
  }, [])

  const filtered = useMemo(() => {
    if (cityFilter === 'all') return routes
    return routes.filter((r) => r.cityKey === cityFilter)
  }, [routes, cityFilter])

  async function handleSeedAll() {
    setSeeding(true)
    setNotice('')
    try {
      const existingIds = new Set(routes.map((r) => r.id))
      let added = 0
      for (const route of STARTER_ROUTES) {
        if (!existingIds.has(route.id)) {
          await setDoc(doc(db, 'transportation', route.id), {
            ...route,
            posterImage: '',
            isVisible: true,
            updatedAt: serverTimestamp(),
          })
          added += 1
        }
      }
      setNotice(
        added > 0
          ? `${added} hazır şehir tarifesi (Ankara EGO & Birlik, İstanbul Öztürk & Zeytinburnu, Bolu, Eskişehir) yüklendi.`
          : 'Tüm hazır şehir tarifeleri zaten kayıtlı.',
      )
    } catch (err) {
      setNotice(`Yüklenemedi: ${err?.message || 'bilinmiyor'}`)
    } finally {
      setSeeding(false)
    }
  }

  async function handleCreate(event) {
    event.preventDefault()
    const cleanName = draft.companyName.trim().slice(0, 120)
    if (!cleanName) {
      setAddError('Firma / hat adı zorunludur.')
      return
    }
    const meta = cityMeta(draft.cityKey)
    const id = `${meta.key}-${slugify(cleanName)}`
    setAddError('')
    try {
      await setDoc(doc(db, 'transportation', id), {
        cityKey: meta.key,
        cityLabel: meta.label,
        serviceType: meta.allowEgo ? draft.serviceType : 'seyahat',
        companyName: cleanName,
        routeSummary: draft.routeSummary.trim().slice(0, 300),
        activeDays: draft.activeDays.trim().slice(0, 120),
        weekdayFromNallihan: draft.weekdayFromNallihan.trim().slice(0, 500),
        weekdayToNallihan: draft.weekdayToNallihan.trim().slice(0, 500),
        weekendFromNallihan: draft.weekendFromNallihan.trim().slice(0, 500),
        weekendToNallihan: draft.weekendToNallihan.trim().slice(0, 500),
        studentPrice: draft.studentPrice.trim().slice(0, 60),
        civilPrice: draft.civilPrice.trim().slice(0, 60),
        phones: draft.phones.trim().slice(0, 300),
        notes: draft.notes.trim().slice(0, 600),
        posterImage: draft.posterImage || '',
        isVisible: true,
        updatedAt: serverTimestamp(),
      })
      setDraft(emptyForm(cityFilter === 'all' ? 'ankara' : cityFilter))
      setShowAdd(false)
      setNotice(`"${cleanName}" (${meta.label}) eklendi.`)
    } catch (err) {
      setAddError(`Kaydedilemedi: ${err?.message || 'bilinmiyor'}`)
    }
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ulaşım & Sefer Tarifeleri</h1>
          <p className="mt-1 text-sm text-slate-600">
            Ankara, Bolu, Eskişehir ve İstanbul seferlerini fotoğraf veya belgeden otomatik tarayarak yönetin. <strong>EGO sadece Ankara</strong> hattında aktiftir.
          </p>
        </div>
        <button
          type="button"
          disabled={seeding}
          onClick={handleSeedAll}
          className="rounded-lg bg-amber-900 px-4 py-2 text-sm font-semibold text-amber-50 hover:bg-amber-800 disabled:opacity-60"
        >
          {seeding ? 'Yükleniyor...' : 'Hazır 4 Şehir Tarifesini Yükle'}
        </button>
      </div>

      {notice ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950">
          {notice}
        </div>
      ) : null}

      {/* Şehir Filtresi */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCityFilter('all')}
          className={`rounded-full border px-4 py-1.5 text-xs font-bold ${
            cityFilter === 'all'
              ? 'border-slate-900 bg-slate-900 text-white'
              : 'border-slate-300 bg-white text-slate-700'
          }`}
        >
          Tümü ({routes.length})
        </button>
        {CITIES.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setCityFilter(c.key)}
            className={`rounded-full border px-4 py-1.5 text-xs font-bold ${
              cityFilter === c.key
                ? 'border-amber-900 bg-amber-900 text-amber-50'
                : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            {c.label} ({routes.filter((r) => r.cityKey === c.key).length})
          </button>
        ))}
      </div>

      {/* Yeni Hat Ekleme */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-bold text-slate-900 hover:bg-slate-50"
        >
          <span>+ Fotoğraf / Belgeden Yeni Sefer Hattı Ekle</span>
          <span className="text-slate-400">{showAdd ? '▲' : '▼'}</span>
        </button>

        {showAdd ? (
          <form onSubmit={handleCreate} className="flex flex-col gap-4 border-t border-slate-200 p-4">
            <RouteFormFields form={draft} setForm={setDraft} onError={setAddError} />
            {addError ? (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{addError}</p>
            ) : null}
            <div className="flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Hattı Kaydet
              </button>
            </div>
          </form>
        ) : null}
      </div>

      {/* Kayıtlı Hatlar */}
      <div className="flex flex-col gap-3">
        {filtered.map((item) => (
          <RouteItem key={item.id} item={item} onNotice={setNotice} />
        ))}
        {filtered.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
            Bu şehir için henüz kayıt yok. Yukarıdan <strong>Hazır 4 Şehir Tarifesini Yükle</strong> butonuna basabilir veya yeni tarife fotoğrafı/belgesi yükleyebilirsiniz.
          </p>
        ) : null}
      </div>
    </div>
  )
}
