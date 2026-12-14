import { useEffect, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore'
import AccordionSection from '../components/AccordionSection.jsx'
import { db } from '../firebase.js'

const FIELD =
  'h-11 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500'
const EMPTY = { baslik: '', ozet: '', link: '', gorsel: '', acil: false }

function httpUrl(value) {
  const trimmed = String(value || '').trim()
  if (!trimmed) return ''
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.toString()
  } catch {
    return null
  }
}

function normalizeImageValue(raw) {
  let val = String(raw || '').trim()
  if (!val) return ''
  if (val.startsWith('data:image/')) return val
  if (val.includes('google.') && val.includes('imgurl=')) {
    try {
      const u = new URL(val)
      const inner = u.searchParams.get('imgurl')
      if (inner) val = decodeURIComponent(inner).trim()
    } catch {
      // geçersiz URL yok sayılır
    }
  }
  return val
}

async function compressAnnouncementImage(file) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 920 / Math.max(bitmap.width, 1))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  let dataUrl = canvas.toDataURL('image/jpeg', 0.74)
  if (dataUrl.length > 350000) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.56)
  }
  return dataUrl
}

function writeError(code) {
  if (code === 'permission-denied') return 'Firestore yazmayı reddetti. Kural, bu oturuma izin vermiyor.'
  if (code === 'unavailable') return 'Bağlantı kurulamadı. Yeniden deneyin.'
  return 'Kayıt tamamlanamadı.'
}

function whenLabel(item) {
  const parts = []
  if (item.acil === true) parts.push('ACİL')
  if (item.gorsel || item.imageUrl) parts.push('Görselli')
  if (item.yayinTarihi?.toDate) parts.push(item.yayinTarihi.toDate().toLocaleString('tr-TR'))
  else if (typeof item.createdAtMs === 'number') parts.push(new Date(item.createdAtMs).toLocaleString('tr-TR'))
  return parts.join(' · ')
}

function Fields({ form, onChange, onError }) {
  const [busy, setBusy] = useState(false)

  async function handleFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    onError('')
    try {
      const dataUrl = await compressAnnouncementImage(file)
      onChange('gorsel', dataUrl)
    } catch {
      onError('Görsel işlenemedi; JPG, PNG veya WebP formatında bir dosya seçin.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Başlık
        <input
          className={FIELD}
          value={form.baslik}
          maxLength={140}
          onChange={(event) => onChange('baslik', event.target.value)}
        />
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        İçerik özeti
        <textarea
          className={`${FIELD} min-h-28 py-2`}
          value={form.ozet}
          maxLength={1200}
          onChange={(event) => onChange('ozet', event.target.value)}
        />
      </label>

      <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium text-slate-700">
            Duyuru Görseli / Afişi (İsteğe bağlı)
          </span>
          <label className="cursor-pointer rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
            {busy ? 'Yükleniyor...' : '+ Bilgisayardan Görsel Seç'}
            <input
              type="file"
              accept="image/png, image/jpeg, image/webp"
              className="hidden"
              disabled={busy}
              onChange={handleFile}
            />
          </label>
        </div>

        <input
          className={FIELD}
          type="text"
          placeholder="veya doğrudan görsel URL yapıştırın (https://...)"
          value={form.gorsel.startsWith('data:image/') ? '' : form.gorsel}
          onChange={(event) => onChange('gorsel', normalizeImageValue(event.target.value))}
        />

        {form.gorsel ? (
          <div className="flex items-center gap-3 pt-1">
            <img
              src={form.gorsel}
              alt="Duyuru görseli önizleme"
              className="h-20 w-32 rounded-md border border-slate-300 object-cover"
              onError={() => onError('Görsel bağlantısı açılamadı; doğrudan resim linki yapıştırın veya bilgisayardan seçin.')}
            />
            <button
              type="button"
              onClick={() => onChange('gorsel', '')}
              className="rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              Görseli Kaldır
            </button>
          </div>
        ) : null}
      </div>

      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Orijinal okul linki
        <input
          className={FIELD}
          type="url"
          inputMode="url"
          placeholder="https://nallihanmyo.ankara.edu.tr/"
          value={form.link}
          maxLength={500}
          onChange={(event) => onChange('link', event.target.value)}
        />
      </label>

      <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <input
          type="checkbox"
          checked={Boolean(form.acil)}
          onChange={(event) => onChange('acil', event.target.checked)}
          className="h-4 w-4 rounded border-slate-300"
        />
        Acil duyuru olarak en üstte sabitle (ACİL rozeti)
      </label>
    </>
  )
}

function AnnouncementRecord({ item, onNotice }) {
  const [form, setForm] = useState({
    baslik: item.baslik || '',
    ozet: item.ozet || item.govde || '',
    link: item.link || '',
    gorsel: item.gorsel || item.imageUrl || '',
    acil: item.acil === true || item.onemli === true,
  })
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(false)
  const [error, setError] = useState('')

  async function handleSave(event) {
    event.preventDefault()
    const baslik = form.baslik.trim().slice(0, 140)
    const ozet = form.ozet.trim().slice(0, 1200)
    const link = httpUrl(form.link)
    const gorsel = normalizeImageValue(form.gorsel)
    if (!baslik || !ozet) {
      setError('Başlık ve içerik özeti zorunludur.')
      return
    }
    if (link === null) {
      setError('Link boş kalabilir. Doluysa http veya https adresi olmalıdır.')
      return
    }
    if (gorsel && !gorsel.startsWith('data:image/') && httpUrl(gorsel) === null) {
      setError('Görsel URL geçersiz. Bilgisayardan seçin veya https:// bağlantısı girin.')
      return
    }
    setSaving(true)
    try {
      await updateDoc(doc(db, 'duyurular', item.id), {
        baslik,
        ozet,
        govde: ozet,
        link,
        gorsel,
        acil: Boolean(form.acil),
      })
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
        <Fields
          form={form}
          onChange={(key, value) => {
            setError('')
            setForm((current) => ({ ...current, [key]: value }))
          }}
          onError={setError}
        />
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
        next.sort((a, b) => {
          const aUrgent = a.acil === true || a.onemli === true
          const bUrgent = b.acil === true || b.onemli === true
          if (aUrgent !== bUrgent) return aUrgent ? -1 : 1
          return (b.createdAtMs || 0) - (a.createdAtMs || 0)
        })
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
    const ozet = form.ozet.trim().slice(0, 1200)
    const link = httpUrl(form.link)
    const gorsel = normalizeImageValue(form.gorsel)
    if (!baslik || !ozet) {
      setFormError('Başlık ve içerik özeti zorunludur.')
      return
    }
    if (link === null) {
      setFormError('Link boş kalabilir. Doluysa http veya https adresi olmalıdır.')
      return
    }
    if (gorsel && !gorsel.startsWith('data:image/') && httpUrl(gorsel) === null) {
      setFormError('Görsel URL geçersiz. Bilgisayardan seçin veya https:// bağlantısı girin.')
      return
    }
    setSaving(true)
    try {
      await addDoc(collection(db, 'duyurular'), {
        baslik,
        ozet,
        govde: ozet,
        link,
        gorsel,
        acil: Boolean(form.acil),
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
      <AccordionSection title="+ Yeni Duyuru Ekle">
        <form className="flex flex-col gap-4" onSubmit={handleCreate}>
          <Fields
            form={form}
            onChange={(key, value) => {
              setFormError('')
              setForm((current) => ({ ...current, [key]: value }))
            }}
            onError={setFormError}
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
