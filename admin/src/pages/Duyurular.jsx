/*
MİMARİ AÇIKLAMA
Duyurular sayfası, /duyurular adresindedir. Yeni duyuru kapalı
başlıktadır. Her kayıt da kapalı başlıktır. Başlık açılınca başlık,
özet ve link dolu gelir. Belge yayında ve hedefi herkestir. Link
boş kalabilir. Doluysa yalnızca http veya https yazılır.

REAL-TIME VERİ YÖNETİMİ
Liste onSnapshot ile dinlenir. Yeni kayıt addDoc, değişiklik
updateDoc kullanır. Silme iki adımdır. Başarı yazısı dört saniye durur.
*/
import { useEffect, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore'
import AccordionSection from '../components/AccordionSection.jsx'
import { db } from '../firebase.js'

const FIELD =
  'h-11 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500'
const EMPTY = { baslik: '', ozet: '', link: '' }

function httpUrl(value) {
  const trimmed = value.trim()
  if (!trimmed) return ''
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.toString()
  } catch {
    return null
  }
}

function writeError(code) {
  if (code === 'permission-denied') return 'Firestore yazmayı reddetti. Kural, bu oturuma izin vermiyor.'
  if (code === 'unavailable') return 'Bağlantı kurulamadı. Yeniden deneyin.'
  return 'Kayıt tamamlanamadı.'
}

function whenLabel(item) {
  if (item.yayinTarihi?.toDate) return item.yayinTarihi.toDate().toLocaleString('tr-TR')
  if (typeof item.createdAtMs === 'number') return new Date(item.createdAtMs).toLocaleString('tr-TR')
  return ''
}

function Fields({ form, onChange }) {
  return (
    <>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Başlık
        <input className={FIELD} value={form.baslik} maxLength={140} onChange={(event) => onChange('baslik', event.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        İçerik özeti
        <textarea className={`${FIELD} min-h-28 py-2`} value={form.ozet} maxLength={600} onChange={(event) => onChange('ozet', event.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Orijinal okul linki
        <input className={FIELD} type="url" inputMode="url" placeholder="https://nallihanmyo.ankara.edu.tr/" value={form.link} maxLength={500} onChange={(event) => onChange('link', event.target.value)} />
      </label>
    </>
  )
}

function AnnouncementRecord({ item, onNotice }) {
  const [form, setForm] = useState({
    baslik: item.baslik || '',
    ozet: item.ozet || item.govde || '',
    link: item.link || '',
  })
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(false)
  const [error, setError] = useState('')

  async function handleSave(event) {
    event.preventDefault()
    const baslik = form.baslik.trim().slice(0, 140)
    const ozet = form.ozet.trim().slice(0, 600)
    const link = httpUrl(form.link)
    if (!baslik || !ozet) {
      setError('Başlık ve içerik özeti zorunludur.')
      return
    }
    if (link === null) {
      setError('Link boş kalabilir. Doluysa http veya https adresi olmalıdır.')
      return
    }
    setSaving(true)
    try {
      await updateDoc(doc(db, 'duyurular', item.id), { baslik, ozet, govde: ozet, link })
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
      await deleteDoc(doc(db, 'duyurular', item.id))
      onNotice('Duyuru silindi')
    } catch (err) {
      setError(writeError(err?.code))
    }
  }

  return (
    <AccordionSection title={item.baslik || 'Başlıksız duyuru'} subtitle={whenLabel(item)}>
      <form className="flex flex-col gap-4" onSubmit={handleSave}>
        <Fields form={form} onChange={(key, value) => { setError(''); setForm((current) => ({ ...current, [key]: value })) }} />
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

export default function Duyurular() {
  const [form, setForm] = useState(EMPTY)
  const [items, setItems] = useState([])
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'duyurular'),
      (snapshot) => {
        const next = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
        next.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
        setItems(next)
        setLoadError('')
      },
      () => setLoadError('Duyuru listesi okunamadı.'),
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
    const baslik = form.baslik.trim().slice(0, 140)
    const ozet = form.ozet.trim().slice(0, 600)
    const link = httpUrl(form.link)
    if (!baslik || !ozet) {
      setFormError('Başlık ve içerik özeti zorunludur.')
      return
    }
    if (link === null) {
      setFormError('Link boş kalabilir. Doluysa http veya https adresi olmalıdır.')
      return
    }
    setSaving(true)
    try {
      await addDoc(collection(db, 'duyurular'), {
        baslik,
        ozet,
        govde: ozet,
        link,
        hedef: 'herkes',
        yayinda: true,
        yayinTarihi: new Date(),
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
      <h1 className="text-2xl font-semibold text-primary">Duyurular</h1>
      {notice ? <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm font-medium text-green-800" role="status">{notice}</p> : null}
      {loadError ? <p className="text-sm font-medium text-red-700" role="alert">{loadError}</p> : null}
      <AccordionSection title="+ Yeni Duyuru Ekle">
        <form className="flex flex-col gap-4" onSubmit={handleCreate}>
          <Fields form={form} onChange={(key, value) => { setFormError(''); setForm((current) => ({ ...current, [key]: value })) }} />
          {formError ? <p className="text-sm font-medium text-red-700" role="alert">{formError}</p> : null}
          <button type="submit" disabled={saving} className="h-11 rounded-md bg-primary text-sm font-semibold text-white hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60">
            {saving ? 'Kaydediliyor' : 'Duyuruyu kaydet'}
          </button>
        </form>
      </AccordionSection>
      {items.length === 0 && !loadError ? <p className="text-sm text-slate-600">Henüz duyuru yok.</p> : null}
      {items.map((item) => (
        <AnnouncementRecord key={item.id} item={item} onNotice={setNotice} />
      ))}
    </div>
  )
}
