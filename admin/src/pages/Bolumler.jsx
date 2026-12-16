/*
================================================================================
DOSYA: admin/src/pages/Bolumler.jsx
NE YAPAR?
  Yönetim panelindeki Bölümler sayfasıdır. Yüksekokulun 4 bölümünü (ve yeni
  eklenenleri) sade kartlar hâlinde listeler. "Yeni Bölüm" ve kartlardaki
  "Düzenle" aynı formu ortadaki pencerede (FormModal) açar; silme iki
  adımlıdır. Koleksiyon boşsa varsayılan 4 bölümü otomatik Firestore'a yazar;
  eksik kalan varsa tek tıkla tamamlar.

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
import { Pencil, Plus } from 'lucide-react'
import FormModal from '../components/FormModal.jsx'
import PageHeader from '../components/PageHeader.jsx'
import RecordCard from '../components/RecordCard.jsx'
import StatusMessage from '../components/StatusMessage.jsx'
import {
  BTN_DANGER,
  BTN_DANGER_ARMED,
  BTN_PRIMARY,
  BTN_SECONDARY,
  BTN_SMALL,
  CHIP_ACCENT,
  FIELD,
  HINT,
  LABEL,
  TEXTAREA,
} from '../components/ui.js'
import { db } from '../firebase.js'
import {
  DEFAULT_DEPARTMENTS,
  ensureDefaultDepartments,
  seedMissingDepartments,
} from '../utils/seedDefaults.js'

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
      <label className={LABEL}>
        Bölüm adı
        <input
          className={FIELD}
          value={form.name}
          maxLength={120}
          onChange={(event) => onChange('name', event.target.value)}
        />
      </label>
      <label className={LABEL}>
        Program başkanı
        <input
          className={FIELD}
          value={form.head}
          maxLength={80}
          onChange={(event) => onChange('head', event.target.value)}
        />
      </label>
      <label className={LABEL}>
        Kısa açıklama
        <textarea
          className={`${TEXTAREA} min-h-24`}
          value={form.shortDesc}
          maxLength={400}
          onChange={(event) => onChange('shortDesc', event.target.value)}
        />
      </label>
      <label className={LABEL}>
        Bölüm özellikleri ve değerleri
        <textarea
          className={`${TEXTAREA} min-h-36`}
          value={form.highlights}
          maxLength={4000}
          onChange={(event) => onChange('highlights', event.target.value)}
        />
        <span className={HINT}>Her satıra bir madde yazın.</span>
      </label>
    </>
  )
}

function DepartmentRecord({ item, onNotice }) {
  const [open, setOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [form, setForm] = useState(() => toForm(item))
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(false)
  const [error, setError] = useState('')

  function setField(key, value) {
    setError('')
    setDirty(true)
    setForm((current) => ({ ...current, [key]: value }))
  }

  function openEditor() {
    setForm(toForm(item))
    setError('')
    setDirty(false)
    setOpen(true)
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
      setDirty(false)
      setOpen(false)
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

  const highlightCount = readHighlights(item.highlights).length
  const meta = [storedText(item, 'shortDesc', 'aciklama'), highlightCount ? `${highlightCount} madde` : '']
    .filter(Boolean)
    .join(' · ')

  return (
    <RecordCard
      title={storedText(item, 'name', 'ad') || 'Adsız bölüm'}
      badges={<span className={CHIP_ACCENT}>{storedText(item, 'head', 'baskan') || 'Yayında'}</span>}
      meta={meta}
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
        title="Bölümü düzenle"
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
        <Fields form={form} onChange={setField} />
        <StatusMessage tone="error">{error}</StatusMessage>
      </FormModal>
    </RecordCard>
  )
}

export default function Bolumler() {
  const [form, setForm] = useState(EMPTY)
  const [createOpen, setCreateOpen] = useState(false)
  const [createDirty, setCreateDirty] = useState(false)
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
      setCreateDirty(false)
      setCreateOpen(false)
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
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <PageHeader
        title="Bölümler"
        count={`${items.length} kayıtlı`}
        description="Kayıtlar mobil uygulamadaki Bölümlerimiz ekranına anında yansır."
      >
        {hasMissingDefault ? (
          <button type="button" onClick={handleSeedDefaults} disabled={seeding} className={BTN_SECONDARY}>
            {seeding ? 'Ekleniyor...' : 'Varsayılan 4 Bölümü Ekle'}
          </button>
        ) : null}
        <button
          type="button"
          className={BTN_PRIMARY}
          onClick={() => {
            setFormError('')
            setCreateOpen(true)
          }}
        >
          <Plus size={16} aria-hidden="true" /> Yeni Bölüm
        </button>
      </PageHeader>

      <StatusMessage tone="success">{notice}</StatusMessage>
      <StatusMessage tone="error">{loadError}</StatusMessage>

      {items.length === 0 && !loadError ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
          Varsayılan 4 bölüm yükleniyor...
        </p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <DepartmentRecord key={item.id} item={item} onNotice={setNotice} />
        ))}
      </ul>

      <FormModal
        open={createOpen}
        title="Yeni bölüm"
        description="Bölüm adı zorunludur."
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreate}
        submitLabel="Bölümü kaydet"
        savingLabel="Kaydediliyor"
        saving={saving}
        dirty={createDirty}
      >
        <Fields
          form={form}
          onChange={(key, value) => {
            setFormError('')
            setCreateDirty(true)
            setForm((current) => ({ ...current, [key]: value }))
          }}
        />
        <StatusMessage tone="error">{formError}</StatusMessage>
      </FormModal>
    </div>
  )
}
