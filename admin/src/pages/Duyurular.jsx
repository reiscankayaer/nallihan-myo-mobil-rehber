/*
================================================================================
DOSYA: admin/src/pages/Duyurular.jsx
NE YAPAR?
  Duyurular sayfasıdır. Üstte "Yeni Duyuru" düğmesi, altında duyurular sade
  kartlar hâlinde listelenir. Ekleme ve düzenleme aynı formu ortadaki
  pencerede (FormModal) açar. Silme iki adımlıdır: "Sil", ardından
  "Silmeyi onayla".

VERİ AKIŞI:
  - 'duyurular' koleksiyonu onSnapshot ile dinlenir; acil olanlar üstte,
    sonra en yeni kayıt gelir.
  - Yeni kayıt addDoc, düzenleme updateDoc, silme deleteDoc kullanır.
  - Görsel tarayıcıda sıkıştırılıp data URL olarak 'gorsel' alanına yazılır.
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
  BTN_SMALL,
  FIELD,
  FILE_BUTTON,
  HINT,
  LABEL,
  SUBTLE_BOX,
  TEXTAREA,
} from '../components/ui.js'
import { db } from '../firebase.js'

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

function formFromItem(item) {
  return {
    baslik: item.baslik || '',
    ozet: item.ozet || item.govde || '',
    link: item.link || '',
    gorsel: item.gorsel || item.imageUrl || '',
    acil: item.acil === true || item.onemli === true,
  }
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
      <label className={LABEL}>
        Başlık
        <input
          className={FIELD}
          value={form.baslik}
          maxLength={140}
          onChange={(event) => onChange('baslik', event.target.value)}
        />
      </label>

      <label className={LABEL}>
        İçerik özeti
        <textarea
          className={`${TEXTAREA} min-h-28`}
          value={form.ozet}
          maxLength={1200}
          onChange={(event) => onChange('ozet', event.target.value)}
        />
      </label>

      <div className={`${SUBTLE_BOX} flex flex-col gap-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium text-slate-700">Duyuru görseli / afişi (isteğe bağlı)</span>
          <label className={FILE_BUTTON}>
            {busy ? 'Yükleniyor...' : 'Bilgisayardan görsel seç'}
            <input
              type="file"
              accept="image/png, image/jpeg, image/webp"
              className="sr-only"
              disabled={busy}
              onChange={handleFile}
            />
          </label>
        </div>

        <input
          className={FIELD}
          type="text"
          aria-label="Görsel adresi"
          placeholder="veya doğrudan görsel URL yapıştırın (https://...)"
          value={form.gorsel.startsWith('data:image/') ? '' : form.gorsel}
          onChange={(event) => onChange('gorsel', normalizeImageValue(event.target.value))}
        />

        {form.gorsel ? (
          <div className="flex items-center gap-3">
            <img
              src={form.gorsel}
              alt="Duyuru görseli önizleme"
              className="h-20 w-32 rounded-lg border border-slate-200 object-cover"
              onError={() => onError('Görsel bağlantısı açılamadı; doğrudan resim linki yapıştırın veya bilgisayardan seçin.')}
            />
            <button type="button" onClick={() => onChange('gorsel', '')} className={BTN_DANGER}>
              Görseli kaldır
            </button>
          </div>
        ) : null}
      </div>

      <label className={LABEL}>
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
        <span className={HINT}>Boş kalabilir. Doluysa http veya https ile başlamalıdır.</span>
      </label>

      <label className="flex items-start gap-2.5 text-sm font-medium text-slate-700">
        <input
          type="checkbox"
          checked={Boolean(form.acil)}
          onChange={(event) => onChange('acil', event.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-primary"
        />
        Acil duyuru olarak en üstte sabitle (ACİL rozeti)
      </label>
    </>
  )
}

function AnnouncementRecord({ item, onNotice }) {
  const [open, setOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [form, setForm] = useState(() => formFromItem(item))
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(false)
  const [error, setError] = useState('')

  function openEditor() {
    setForm(formFromItem(item))
    setError('')
    setDirty(false)
    setOpen(true)
  }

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
      await deleteDoc(doc(db, 'duyurular', item.id))
      onNotice('Duyuru silindi')
    } catch (err) {
      setError(writeError(err?.code))
    }
  }

  const thumb = item.gorsel || item.imageUrl
  const isUrgent = item.acil === true || item.onemli === true

  return (
    <RecordCard
      title={item.baslik || 'Başlıksız duyuru'}
      badges={isUrgent ? <span className="rounded-md bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">ACİL</span> : null}
      meta={whenLabel(item)}
      thumbnail={
        thumb ? (
          <img src={thumb} alt="" className="h-12 w-16 shrink-0 rounded-lg border border-slate-200 object-cover" />
        ) : null
      }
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
        title="Duyuruyu düzenle"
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
        <Fields
          form={form}
          onChange={(key, value) => {
            setError('')
            setDirty(true)
            setForm((current) => ({ ...current, [key]: value }))
          }}
          onError={setError}
        />
        <StatusMessage tone="error">{error}</StatusMessage>
      </FormModal>
    </RecordCard>
  )
}

export default function Duyurular() {
  const [form, setForm] = useState(EMPTY)
  const [createOpen, setCreateOpen] = useState(false)
  const [createDirty, setCreateDirty] = useState(false)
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
        title="Duyurular"
        count={items.length ? `${items.length} kayıt` : ''}
        description="Kaydedilen duyuru mobil uygulamaya anında düşer. Acil duyurular listenin en üstünde durur."
      >
        <button
          type="button"
          className={BTN_PRIMARY}
          onClick={() => {
            setFormError('')
            setCreateOpen(true)
          }}
        >
          <Plus size={16} aria-hidden="true" /> Yeni Duyuru
        </button>
      </PageHeader>

      <StatusMessage tone="success">{notice}</StatusMessage>
      <StatusMessage tone="error">{loadError}</StatusMessage>

      {items.length === 0 && !loadError ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
          Henüz duyuru yok.
        </p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <AnnouncementRecord key={item.id} item={item} onNotice={setNotice} />
        ))}
      </ul>

      <FormModal
        open={createOpen}
        title="Yeni duyuru"
        description="Başlık ve içerik özeti zorunludur; diğer alanlar isteğe bağlıdır."
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreate}
        submitLabel="Duyuruyu kaydet"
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
          onError={setFormError}
        />
        <StatusMessage tone="error">{formError}</StatusMessage>
      </FormModal>
    </div>
  )
}
