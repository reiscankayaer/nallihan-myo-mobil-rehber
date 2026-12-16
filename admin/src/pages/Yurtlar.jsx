/*
MİMARİ AÇIKLAMA
Yurtlar sayfası, /yurtlar adresindedir. Kayıtlar sade kartlardır.
"Yeni Yurt / Pansiyon" ve kartlardaki "Düzenle" aynı formu ortadaki
pencerede (FormModal) açar; düzenlemede mevcut bilgiler dolu kutularda
durur. Türler KYK, Özel Yurt, Pansiyon ve katalogdaki Okul
Lojmanı'dır. Ücret uydurulmaz. Kapasite notu yalnızca yayımlanmış cümledir.

REAL-TIME VERİ YÖNETİMİ
Sayfa açılınca koleksiyon boşsa ensureDefaultDormitories bir kez
yazar. Liste onSnapshot ile dinlenir. Yeni kayıt addDoc, değişiklik
updateDoc kullanır. Silme iki adımdır. Başarı yazısı dört saniye durur.
*/
import { useEffect, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore'
import { Pencil, Plus } from 'lucide-react'
import FormModal from '../components/FormModal.jsx'
import PageHeader from '../components/PageHeader.jsx'
import RecordCard from '../components/RecordCard.jsx'
import StatusMessage from '../components/StatusMessage.jsx'
import {
  BTN_DANGER,
  BTN_DANGER_ARMED,
  BTN_PRIMARY,
  BTN_SMALL,
  CHIP,
  CHIP_ACCENT,
  FIELD,
  HINT,
  LABEL,
  TEXTAREA,
} from '../components/ui.js'
import { db } from '../firebase.js'
import { ensureDefaultDormitories } from '../utils/seedDefaults.js'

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
    <div className="grid gap-4 sm:grid-cols-2">
      <label className={`${LABEL} sm:col-span-2`}>
        Adı
        <input className={FIELD} value={form.name} maxLength={120} onChange={(event) => onChange('name', event.target.value)} />
      </label>
      <label className={LABEL}>
        Türü
        <select className={FIELD} value={form.type} onChange={(event) => onChange('type', event.target.value)}>
          {TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </label>
      <label className={LABEL}>
        Durum
        <select className={FIELD} value={form.status} onChange={(event) => onChange('status', event.target.value)}>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </label>
      <label className={LABEL}>
        Telefon
        <input className={FIELD} type="tel" value={form.phone} maxLength={40} onChange={(event) => onChange('phone', event.target.value)} />
      </label>
      <label className={LABEL}>
        Adres/Harita Linki
        <input
          className={FIELD}
          value={form.location}
          maxLength={500}
          placeholder="Adres veya https://"
          onChange={(event) => onChange('location', event.target.value)}
        />
      </label>
      <label className={`${LABEL} sm:col-span-2`}>
        İmkanlar
        <input
          className={FIELD}
          value={form.features}
          maxLength={300}
          placeholder="Virgülle ayırın"
          onChange={(event) => onChange('features', event.target.value)}
        />
      </label>
      <label className={`${LABEL} sm:col-span-2`}>
        Kapasite/Ücret Notu
        <textarea
          className={`${TEXTAREA} min-h-24`}
          value={form.capacityNote}
          maxLength={400}
          onChange={(event) => onChange('capacityNote', event.target.value)}
        />
        <span className={HINT}>Yalnızca yayımlanmış bilgiyi yazın; ücret uydurulmaz.</span>
      </label>
    </div>
  )
}

function DormRecord({ item, onNotice, onError }) {
  const [open, setOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [form, setForm] = useState(() => formFrom(item))
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(false)
  const [error, setError] = useState('')

  function setField(key, value) {
    setError('')
    setDirty(true)
    setForm((current) => ({ ...current, [key]: value }))
  }

  function openEditor() {
    setForm(formFrom(item))
    setError('')
    setDirty(false)
    setOpen(true)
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
      setDirty(false)
      setOpen(false)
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

  const meta = [item.phone, readText(item.address) || (readText(item.mapUrl) ? 'Harita linki var' : '')]
    .filter(Boolean)
    .join(' · ')

  return (
    <RecordCard
      title={item.name || 'Adsız kayıt'}
      badges={
        <>
          <span className={CHIP_ACCENT}>{item.type || 'Tür yok'}</span>
          {item.status === 'Taslak' ? <span className={CHIP}>Taslak</span> : null}
        </>
      }
      meta={meta || item.status || ''}
      actions={
        <>
          <button type="button" className={BTN_SMALL} onClick={openEditor}>
            <Pencil size={14} aria-hidden="true" /> Düzenle
          </button>
          <button type="button" className={pendingDelete ? BTN_DANGER_ARMED : BTN_DANGER} onClick={handleDelete}>
            {pendingDelete ? 'Silmeyi onayla' : 'Sil'}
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
        title="Kaydı düzenle"
        description={item.name || undefined}
        onClose={() => {
          setError('')
          setOpen(false)
        }}
        onSubmit={handleSave}
        submitLabel="Değişiklikleri Kaydet"
        savingLabel="Kaydediliyor"
        saving={saving}
        dirty={dirty}
      >
        <DormFields form={form} onChange={setField} />
        <StatusMessage tone="error">{error}</StatusMessage>
      </FormModal>
    </RecordCard>
  )
}

export default function Yurtlar() {
  const [form, setForm] = useState(EMPTY)
  const [createOpen, setCreateOpen] = useState(false)
  const [createDirty, setCreateDirty] = useState(false)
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
    setCreateDirty(true)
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
      setCreateDirty(false)
      setCreateOpen(false)
    } catch (err) {
      setFormError(writeError(err?.code))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <PageHeader
        title="Yurtlar ve pansiyonlar"
        count={items.length ? `${items.length} kayıt` : ''}
        description="KYK yurtları, okul lojmanı ve pansiyonların iletişim ve konaklama bilgileri."
      >
        <button
          type="button"
          className={BTN_PRIMARY}
          onClick={() => {
            setFormError('')
            setCreateOpen(true)
          }}
        >
          <Plus size={16} aria-hidden="true" /> Yeni Yurt / Pansiyon
        </button>
      </PageHeader>

      <StatusMessage tone="success">{notice}</StatusMessage>
      <StatusMessage tone="error">{loadError}</StatusMessage>

      {items.length === 0 && !loadError ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
          Henüz yurt veya pansiyon yok.
        </p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <DormRecord key={item.id} item={item} onNotice={setNotice} onError={setLoadError} />
        ))}
      </ul>

      <FormModal
        open={createOpen}
        title="Yeni yurt / pansiyon"
        description="Ad zorunludur. Adres düz metin ya da https:// ile başlayan harita linki olabilir."
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreate}
        submitLabel="Kaydet"
        savingLabel="Kaydediliyor"
        saving={saving}
        dirty={createDirty}
      >
        <DormFields form={form} onChange={setField} />
        <StatusMessage tone="error">{formError}</StatusMessage>
      </FormModal>
    </div>
  )
}
