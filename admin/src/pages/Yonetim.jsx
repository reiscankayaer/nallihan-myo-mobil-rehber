/*
MİMARİ AÇIKLAMA
Okul Yönetimi sayfası, /yonetim adresindedir. Yeni kayıt kapalı
bir başlıktır. Okul Yönetimi ve Akademisyenler altındaki her kişi
de kapalı başlıktır. Başlık açılınca unvan, ad, görev, birim,
e-posta ve sıra no dolu kutularda durur. Sayfa ad veya e-posta
uydurmaz.

REAL-TIME VERİ YÖNETİMİ
Liste onSnapshot ile dinlenir. Yeni kayıt addDoc, değişiklik
updateDoc kullanır. Silme iki adımdır. Sıra numarası küçük olan
üstte durur. Başarı yazısı dört saniye durur.
*/
import { useEffect, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore'
import AccordionSection from '../components/AccordionSection.jsx'
import { db } from '../firebase.js'

const FIELD =
  'h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500'

const EMPTY = {
  category: 'yonetim',
  title: '',
  name: '',
  roleTitle: '',
  department: '',
  email: '',
  order: '',
}

const GROUPS = [
  { id: 'yonetim', label: 'Okul Yönetimi' },
  { id: 'akademisyen', label: 'Akademisyenler' },
]

function writeError(code) {
  if (code === 'permission-denied') return 'Firestore yazmayı reddetti. Kural, bu oturuma izin vermiyor.'
  if (code === 'unavailable') return 'Bağlantı kurulamadı. Yeniden deneyin.'
  return 'Kayıt tamamlanamadı.'
}

function sortStaff(items) {
  return [...items].sort((a, b) => {
    const orderDiff = (a.order ?? 0) - (b.order ?? 0)
    if (orderDiff !== 0) return orderDiff
    return String(a.name || '').localeCompare(String(b.name || ''), 'tr')
  })
}

function formFrom(item) {
  if (!item) return EMPTY
  return {
    category: item.category === 'akademisyen' ? 'akademisyen' : 'yonetim',
    title: typeof item.title === 'string' ? item.title : '',
    name: typeof item.name === 'string' ? item.name : '',
    roleTitle: typeof item.roleTitle === 'string' ? item.roleTitle : '',
    department: typeof item.department === 'string' ? item.department : '',
    email: typeof item.email === 'string' ? item.email : '',
    order: Number.isFinite(item.order) ? String(item.order) : '',
  }
}

function payloadFrom(form) {
  const category = form.category === 'akademisyen' ? 'akademisyen' : form.category === 'yonetim' ? 'yonetim' : ''
  const title = form.title.trim().slice(0, 80)
  const name = form.name.trim().slice(0, 120)
  const roleTitle = form.roleTitle.trim().slice(0, 120)
  const department = form.department.trim().slice(0, 120)
  const email = form.email.trim().slice(0, 160)
  const orderText = form.order.trim()
  const order = orderText === '' ? 0 : Number(orderText)
  if (!category) return { error: 'Kategori seçin.' }
  if (!name) return { error: 'Ad soyad zorunludur.' }
  if (!Number.isInteger(order) || order < 0 || order > 9999) {
    return { error: 'Sıra no 0 ile 9999 arasında bir tam sayı olmalıdır.' }
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'E-posta boş kalabilir. Doluysa geçerli bir adres olmalıdır.' }
  }
  return { payload: { category, title, name, roleTitle, department, email, order } }
}

function StaffFields({ form, onChange }) {
  return (
    <>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Kategori
        <select className={FIELD} value={form.category} onChange={(event) => onChange('category', event.target.value)}>
          <option value="yonetim">Okul Yönetimi</option>
          <option value="akademisyen">Akademisyen</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Unvan
        <input className={FIELD} value={form.title} maxLength={80} placeholder="Prof. Dr., Dr. Öğr. Üyesi, Öğr. Gör." onChange={(event) => onChange('title', event.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Ad Soyad
        <input className={FIELD} value={form.name} maxLength={120} onChange={(event) => onChange('name', event.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Görev / Pozisyon
        <input className={FIELD} value={form.roleTitle} maxLength={120} placeholder="MYO Müdürü, Müdür Yardımcısı, Bölüm Başkanı, Öğretim Elemanı" onChange={(event) => onChange('roleTitle', event.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Bölüm / Birim
        <input className={FIELD} value={form.department} maxLength={120} onChange={(event) => onChange('department', event.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        E-posta Adresi
        <input className={FIELD} type="email" value={form.email} maxLength={160} onChange={(event) => onChange('email', event.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Sıra No
        <input className={FIELD} inputMode="numeric" value={form.order} placeholder="Küçük sayı üstte görünür" onChange={(event) => onChange('order', event.target.value)} />
      </label>
    </>
  )
}

function StaffRecord({ item, onNotice }) {
  const [form, setForm] = useState(() => formFrom(item))
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(false)
  const [error, setError] = useState('')

  async function handleSave(event) {
    event.preventDefault()
    const next = payloadFrom(form)
    if (next.error) {
      setError(next.error)
      return
    }
    setSaving(true)
    try {
      await updateDoc(doc(db, 'staff', item.id), next.payload)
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
      await deleteDoc(doc(db, 'staff', item.id))
      onNotice('Kayıt silindi')
    } catch (err) {
      setError(writeError(err?.code))
    }
  }

  const label = [item.title, item.name].filter(Boolean).join(' ') || 'Adsız kayıt'
  const group = GROUPS.find((entry) => entry.id === item.category)

  return (
    <AccordionSection title={label} badge={group?.label || 'Okul Yönetimi'} subtitle={item.roleTitle || item.email || ''}>
      <form className="flex flex-col gap-4" onSubmit={handleSave}>
        <StaffFields form={form} onChange={(key, value) => { setError(''); setForm((current) => ({ ...current, [key]: value })) }} />
        {error ? <p className="text-sm font-medium text-red-700" role="alert">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={saving} className="h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60">
            {saving ? 'Kaydediliyor' : 'Değişiklikleri Kaydet'}
          </button>
          <button type="button" className="h-11 rounded-md bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-blue-500" onClick={handleDelete}>
            {pendingDelete ? 'Silmeyi onayla' : 'Sil'}
          </button>
        </div>
      </form>
    </AccordionSection>
  )
}

export default function Yonetim() {
  const [form, setForm] = useState(EMPTY)
  const [items, setItems] = useState([])
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'staff'),
      (snapshot) => {
        setItems(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
        setLoadError('')
      },
      () => setLoadError('Personel listesi okunamadı.'),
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
    const next = payloadFrom(form)
    if (next.error) {
      setFormError(next.error)
      return
    }
    setSaving(true)
    try {
      await addDoc(collection(db, 'staff'), { ...next.payload, createdAtMs: Date.now() })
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
      <h1 className="text-2xl font-semibold text-primary">Okul yönetimi</h1>
      {notice ? <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm font-medium text-green-800" role="status">{notice}</p> : null}
      {loadError ? <p className="text-sm font-medium text-red-700" role="alert">{loadError}</p> : null}
      <AccordionSection title="+ Yeni Kayıt Ekle">
        <form className="flex flex-col gap-4" onSubmit={handleCreate}>
          <StaffFields form={form} onChange={(key, value) => { setFormError(''); setForm((current) => ({ ...current, [key]: value })) }} />
          {formError ? <p className="text-sm font-medium text-red-700" role="alert">{formError}</p> : null}
          <button type="submit" disabled={saving} className="h-11 rounded-md bg-primary text-sm font-semibold text-white hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60">
            {saving ? 'Kaydediliyor' : 'Kaydı ekle'}
          </button>
        </form>
      </AccordionSection>
      {GROUPS.map((group) => {
        const rows = sortStaff(items.filter((item) => (item.category === 'akademisyen' ? 'akademisyen' : 'yonetim') === group.id))
        return (
          <div key={group.id} className="mt-4 flex flex-col gap-3">
            <h2 className="text-sm font-semibold tracking-wide text-secondary">{group.label}</h2>
            {rows.length === 0 ? <p className="text-sm text-slate-600">Bu başlıkta kayıt yok.</p> : null}
            {rows.map((item) => (
              <StaffRecord key={item.id} item={item} onNotice={setNotice} />
            ))}
          </div>
        )
      })}
    </div>
  )
}
