/*
MİMARİ AÇIKLAMA
Yurtlar sayfası, /yurtlar adresindedir. Yeni kayıt kapalı bir
başlıktadır. Katalogdaki yurtlar da kapalı başlık satırlarıdır.
Başlık açılınca mevcut bilgiler dolu kutularda durur. Türler KYK,
Özel Yurt, Pansiyon ve katalogdaki Okul Lojmanı'dır. Ücret
uydurulmaz. Kapasite notu yalnızca yayımlanmış cümledir.

REAL-TIME VERİ YÖNETİMİ
Sayfa açılınca koleksiyon boşsa ensureDefaultDormitories bir kez
yazar. Liste onSnapshot ile dinlenir. Yeni kayıt addDoc, değişiklik
updateDoc kullanır. Silme iki adımdır. Başarı yazısı dört saniye durur.
*/
import { useEffect, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore'
import AccordionSection from '../components/AccordionSection.jsx'
import { db } from '../firebase.js'
import { ensureDefaultDormitories } from '../utils/seedDefaults.js'

const FIELD =
  'h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500'

const TYPES = ['KYK', 'Özel Yurt', 'Pansiyon', 'Okul Lojmanı']
const STATUSES = ['Yayında', 'Taslak']

const EMPTY = {
  name: '',
  type: 'KYK',
  phone: '',
  location: '',
  features: '',
  capacityNote: '',
  status: 'Yayında',
}

function readText(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function httpUrl(value) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.toString()
  } catch {
    return null
  }
}

function locationFrom(item) {
  return readText(item?.mapUrl) || readText(item?.address)
}

function splitLocation(value) {
  const trimmed = value.trim()
  if (!trimmed) return { mapUrl: '', address: '' }
  if (trimmed.includes('://')) {
    const mapUrl = httpUrl(trimmed)
    if (!mapUrl) return null
    return { mapUrl, address: '' }
  }
  return { mapUrl: '', address: trimmed.slice(0, 240) }
}

function formFrom(item) {
  const type = TYPES.includes(item?.type) ? item.type : TYPES[0]
  const status = STATUSES.includes(item?.status) ? item.status : item?.draft === true ? 'Taslak' : 'Yayında'
  return {
    name: readText(item?.name),
    type,
    phone: readText(item?.phone),
    location: locationFrom(item),
    features: readText(item?.features),
    capacityNote: readText(item?.capacityNote) || readText(item?.note),
    status,
  }
}

function cleanList(value) {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .join(', ')
    .slice(0, 300)
}

function writeError(code) {
  if (code === 'permission-denied') return 'Firestore yazmayı reddetti. Kural, bu oturuma izin vermiyor.'
  if (code === 'unavailable') return 'Bağlantı kurulamadı. Yeniden deneyin.'
  return 'Kayıt tamamlanamadı.'
}

function payloadFrom(form) {
  const name = form.name.trim().slice(0, 120)
  const type = TYPES.includes(form.type) ? form.type : ''
  const phone = form.phone.trim().slice(0, 40)
  const place = splitLocation(form.location)
  const features = cleanList(form.features)
  const capacityNote = form.capacityNote.trim().slice(0, 400)
  const status = STATUSES.includes(form.status) ? form.status : 'Yayında'
  return { name, type, phone, place, features, capacityNote, status }
}

function DormFields({ form, onChange }) {
  return (
    <div className="grid gap-4">
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Adı
        <input className={FIELD} value={form.name} maxLength={120} onChange={(event) => onChange('name', event.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Türü
        <select className={FIELD} value={form.type} onChange={(event) => onChange('type', event.target.value)}>
          {TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Telefon
        <input className={FIELD} type="tel" value={form.phone} maxLength={40} onChange={(event) => onChange('phone', event.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Adres/Harita Linki
        <input
          className={FIELD}
          value={form.location}
          maxLength={500}
          placeholder="Adres veya https://"
          onChange={(event) => onChange('location', event.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        İmkanlar
        <input
          className={FIELD}
          value={form.features}
          maxLength={300}
          placeholder="Virgülle ayırın"
          onChange={(event) => onChange('features', event.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Kapasite/Ücret Notu
        <textarea
          className={`${FIELD} min-h-24 py-2`}
          value={form.capacityNote}
          maxLength={400}
          onChange={(event) => onChange('capacityNote', event.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Durum
        <select className={FIELD} value={form.status} onChange={(event) => onChange('status', event.target.value)}>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

function DormRecord({ item, onNotice, onError }) {
  const [form, setForm] = useState(() => formFrom(item))
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(false)
  const [error, setError] = useState('')

  function setField(key, value) {
    setError('')
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function handleSave(event) {
    event.preventDefault()
    const next = payloadFrom(form)
    if (!next.name) {
      setError('Yurt veya pansiyon adı zorunludur.')
      return
    }
    if (!next.type || !next.place) {
      setError(next.place ? 'Tür seçin.' : 'Adres düz metin olabilir. Link doluysa http veya https olmalıdır.')
      return
    }
    setSaving(true)
    try {
      await updateDoc(doc(db, 'dormitories', item.id), {
        name: next.name,
        type: next.type,
        phone: next.phone,
        mapUrl: next.place.mapUrl,
        address: next.place.address,
        features: next.features,
        capacityNote: next.capacityNote,
        note: [next.place.address, next.capacityNote].filter(Boolean).join(' '),
        status: next.status,
      })
      onNotice('Başarıyla Güncellendi')
      setError('')
      setPendingDelete(false)
    } catch (err) {
      setError(writeError(err?.code))
      onError(writeError(err?.code))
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
      await deleteDoc(doc(db, 'dormitories', item.id))
      onNotice('Kayıt silindi')
    } catch (err) {
      setError(writeError(err?.code))
    }
  }

  return (
    <AccordionSection title={item.name || 'Adsız kayıt'} badge={item.type || 'Tür yok'} subtitle={item.phone || item.status || ''}>
      <form className="flex flex-col gap-4" onSubmit={handleSave}>
        <DormFields form={form} onChange={setField} />
        {error ? (
          <p className="text-sm font-medium text-red-700" role="alert">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={saving}
            className="h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
          >
            {saving ? 'Kaydediliyor' : 'Değişiklikleri Kaydet'}
          </button>
          <button
            type="button"
            className="h-11 rounded-md bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            onClick={handleDelete}
          >
            {pendingDelete ? 'Silmeyi onayla' : 'Sil'}
          </button>
        </div>
      </form>
    </AccordionSection>
  )
}

export default function Yurtlar() {
  const [form, setForm] = useState(EMPTY)
  const [items, setItems] = useState([])
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    ensureDefaultDormitories().catch(() => {
      if (!cancelled) setLoadError('Başlangıç yurt kayıtları yazılamadı.')
    })
    const unsubscribe = onSnapshot(
      collection(db, 'dormitories'),
      (snapshot) => {
        const next = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
        next.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'tr'))
        setItems(next)
        setLoadError('')
      },
      () => setLoadError('Yurt listesi okunamadı.'),
    )
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(''), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  function setField(key, value) {
    setForm((current) => ({ ...current, [key]: value }))
    setFormError('')
  }

  async function handleCreate(event) {
    event.preventDefault()
    const next = payloadFrom(form)
    if (!next.name) {
      setFormError('Yurt veya pansiyon adı zorunludur.')
      return
    }
    if (!next.type || !next.place) {
      setFormError(next.place ? 'Tür seçin.' : 'Adres düz metin olabilir. Link doluysa http veya https olmalıdır.')
      return
    }
    setSaving(true)
    try {
      await addDoc(collection(db, 'dormitories'), {
        name: next.name,
        type: next.type,
        phone: next.phone,
        mapUrl: next.place.mapUrl,
        address: next.place.address,
        features: next.features,
        capacityNote: next.capacityNote,
        note: [next.place.address, next.capacityNote].filter(Boolean).join(' '),
        status: next.status,
        createdAtMs: Date.now(),
      })
      setForm(EMPTY)
      setNotice('Başarıyla Eklendi')
      setFormError('')
    } catch (err) {
      setFormError(writeError(err?.code))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-3">
      <h1 className="text-2xl font-semibold text-primary">Yurtlar ve pansiyonlar</h1>
      {notice ? (
        <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm font-medium text-green-800" role="status">
          {notice}
        </p>
      ) : null}
      {loadError ? (
        <p className="text-sm font-medium text-red-700" role="alert">
          {loadError}
        </p>
      ) : null}
      <AccordionSection title="+ Yeni Yurt / Pansiyon Ekle">
        <form className="flex flex-col gap-4" onSubmit={handleCreate}>
          <DormFields form={form} onChange={setField} />
          {formError ? (
            <p className="text-sm font-medium text-red-700" role="alert">
              {formError}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={saving}
            className="h-11 rounded-md bg-primary text-sm font-semibold text-white hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
          >
            {saving ? 'Kaydediliyor' : 'Kaydet'}
          </button>
        </form>
      </AccordionSection>
      {items.length === 0 && !loadError ? <p className="text-sm text-slate-600">Henüz yurt veya pansiyon yok.</p> : null}
      {items.map((item) => (
        <DormRecord key={item.id} item={item} onNotice={setNotice} onError={setLoadError} />
      ))}
    </div>
  )
}
