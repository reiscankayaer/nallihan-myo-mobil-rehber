/*
================================================================================
DOSYA: admin/src/pages/Bolumler.jsx
NE YAPAR?
  Yönetim panelindeki Bölümler sayfasıdır. Yüksekokulun 4 bölümünü (ve yeni
  eklenenleri) listeler, düzenler ve siler. Koleksiyon boşsa varsayılan 4
  bölümü otomatik Firestore'a yazar; eksik kalan varsa tek tıkla tamamlar.

VERİ AKIŞI:
  - Firestore 'departments' koleksiyonu onSnapshot ile canlı dinlenir.
  - İlk açılışta ensureDefaultDepartments() çağrılarak boş koleksiyon doldurulur.
  - Kaydet/Ekle/Sil işlemleri anlık olarak mobil uygulamadaki Bölümlerimiz
    ekranına yansır.

ÖNEMLİ FONKSİYONLAR:
  - payloadFrom(form): Form alanlarını kırparak güvenli Firestore nesnesine çevirir.
  - handleCreate / handleSave / handleDelete: CRUD (Ekle/Güncelle/Sil) işlemleri.
  - handleSeedDefaults(): Eksik varsayılan bölümleri Firestore'a ekler.
================================================================================
*/

import { useEffect, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore'
import AccordionSection from '../components/AccordionSection.jsx'
import { db } from '../firebase.js'
import {
  DEFAULT_DEPARTMENTS,
  ensureDefaultDepartments,
  seedMissingDepartments,
} from '../utils/seedDefaults.js'

const FIELD =
  'h-11 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500'
const EMPTY = { name: '', head: '', shortDesc: '', highlights: '' }

function storedText(item, key, legacy) {
  if (typeof item?.[key] === 'string') return item[key]
  if (typeof item?.[legacy] === 'string') return item[legacy]
  return ''
}

function readHighlights(value) {
  if (Array.isArray(value)) {
    return value
      .filter((line) => typeof line === 'string')
      .map((line) => line.trim())
      .filter(Boolean)
  }
  if (typeof value === 'string') {
    return value
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
  }
  return []
}

function highlightsFromText(value) {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 40)
    .map((line) => line.slice(0, 180))
}

function writeError(code) {
  if (code === 'permission-denied') return 'Firestore yazmayı reddetti. Kural, bu oturuma izin vermiyor.'
  if (code === 'unavailable') return 'Bağlantı kurulamadı. Yeniden deneyin.'
  return 'Kayıt tamamlanamadı.'
}

function toForm(item) {
  if (!item) return EMPTY
  return {
    name: storedText(item, 'name', 'ad'),
    head: storedText(item, 'head', 'baskan'),
    shortDesc: storedText(item, 'shortDesc', 'aciklama'),
    highlights: readHighlights(item.highlights).join('\n'),
  }
}

function payloadFrom(form) {
  return {
    name: form.name.trim().slice(0, 120),
    head: form.head.trim().slice(0, 80),
    shortDesc: form.shortDesc.trim().slice(0, 400),
    highlights: highlightsFromText(form.highlights),
  }
}

function Fields({ form, onChange }) {
  return (
    <>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Bölüm adı
        <input
          className={FIELD}
          value={form.name}
          maxLength={120}
          onChange={(event) => onChange('name', event.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Program başkanı
        <input
          className={FIELD}
          value={form.head}
          maxLength={80}
          onChange={(event) => onChange('head', event.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Kısa açıklama
        <textarea
          className={`${FIELD} min-h-24 py-2`}
          value={form.shortDesc}
          maxLength={400}
          onChange={(event) => onChange('shortDesc', event.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Bölüm Özellikleri ve Değerleri (Her satıra bir madde yazın)
        <textarea
          className={`${FIELD} min-h-36 py-2`}
          value={form.highlights}
          maxLength={4000}
          onChange={(event) => onChange('highlights', event.target.value)}
        />
      </label>
    </>
  )
}

function DepartmentRecord({ item, onNotice }) {
  const [form, setForm] = useState(() => toForm(item))
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(false)
  const [error, setError] = useState('')

  function setField(key, value) {
    setError('')
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function handleSave(event) {
    event.preventDefault()
    const payload = payloadFrom(form)
    if (!payload.name) {
      setError('Bölüm adı zorunludur.')
      return
    }
    setSaving(true)
    try {
      await updateDoc(doc(db, 'departments', item.id), payload)
      onNotice('Başarıyla Güncellendi')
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
      await deleteDoc(doc(db, 'departments', item.id))
      onNotice('Bölüm silindi')
    } catch (err) {
      setError(writeError(err?.code))
    }
  }

  return (
    <AccordionSection
      title={storedText(item, 'name', 'ad') || 'Adsız bölüm'}
      badge={storedText(item, 'head', 'baskan') || 'Yayında'}
    >
      <form className="flex flex-col gap-4" onSubmit={handleSave}>
        <Fields form={form} onChange={setField} />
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

export default function Bolumler() {
  const [form, setForm] = useState(EMPTY)
  const [items, setItems] = useState([])
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [seeding, setSeeding] = useState(false)

  useEffect(() => {
    ensureDefaultDepartments().catch(() => {})
  }, [])

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'departments'),
      (snapshot) => {
        const next = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
        next.sort((a, b) =>
          storedText(a, 'name', 'ad').localeCompare(storedText(b, 'name', 'ad'), 'tr'),
        )
        setItems(next)
        setLoadError('')
      },
      () => setLoadError('Bölüm listesi okunamadı.'),
    )
    return unsubscribe
  }, [])

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(''), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  async function handleCreate(event) {
    event.preventDefault()
    const payload = payloadFrom(form)
    if (!payload.name) {
      setFormError('Bölüm adı zorunludur.')
      return
    }
    setSaving(true)
    try {
      await addDoc(collection(db, 'departments'), { ...payload, createdAtMs: Date.now() })
      setForm(EMPTY)
      setNotice('Başarıyla Eklendi')
      setFormError('')
    } catch (err) {
      setFormError(writeError(err?.code))
    } finally {
      setSaving(false)
    }
  }

  async function handleSeedDefaults() {
    setSeeding(true)
    setLoadError('')
    try {
      const added = await seedMissingDepartments(items.map((i) => i.id))
      setNotice(added > 0 ? `${added} bölüm Firestore'a eklendi.` : 'Tüm varsayılan 4 bölüm zaten kayıtlı.')
    } catch (err) {
      setLoadError(writeError(err?.code))
    } finally {
      setSeeding(false)
    }
  }

  const existingIds = new Set(items.map((item) => item.id))
  const hasMissingDefault = DEFAULT_DEPARTMENTS.some((dept) => !existingIds.has(dept.id))

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-semibold text-primary">Bölümler</h1>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
            {items.length} kayıtlı
          </span>
        </div>
        {hasMissingDefault ? (
          <button
            type="button"
            onClick={handleSeedDefaults}
            disabled={seeding}
            className="h-9 rounded-md border border-primary/30 bg-white px-3 text-xs font-semibold text-primary hover:bg-slate-50 disabled:opacity-60"
          >
            {seeding ? 'Ekleniyor...' : 'Varsayılan 4 Bölümü Ekle'}
          </button>
        ) : null}
      </div>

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

      <AccordionSection title="+ Yeni Bölüm Ekle">
        <form className="flex flex-col gap-4" onSubmit={handleCreate}>
          <Fields
            form={form}
            onChange={(key, value) => {
              setFormError('')
              setForm((current) => ({ ...current, [key]: value }))
            }}
          />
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
            {saving ? 'Kaydediliyor' : 'Bölümü kaydet'}
          </button>
        </form>
      </AccordionSection>

      {items.length === 0 && !loadError ? (
        <p className="text-sm text-slate-600">Varsayılan 4 bölüm yükleniyor...</p>
      ) : null}
      {items.map((item) => (
        <DepartmentRecord key={item.id} item={item} onNotice={setNotice} />
      ))}
    </div>
  )
}
