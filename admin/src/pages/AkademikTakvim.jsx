/*
MİMARİ AÇIKLAMA
Akademik Takvim sayfası, /akademik-takvim adresindedir. Yazılı dönem
listesi yoktur. Personel yalnızca bir görsel seçer. Spark planında
ayrı depolama yoktur. Görsel tarayıcıda sıkıştırılır ve
academicCalendar/current belgesine imageData olarak yazılır.
Sayfa tarih veya dönem uydurmaz.

REAL-TIME VERİ YÖNETİMİ
Belge onSnapshot ile dinlenir. Kayıt setDoc ile belgenin tamamını
yazar: imageData ve updatedAt. Kaldırma, imageData alanını boşaltır
ve updatedAt değerini yeniler. Seçilen dosya kaydedilmeden belgeye
gitmez. Başarı yazısı dört saniye durur.
*/
import { useEffect, useRef, useState } from 'react'
import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import { db } from '../firebase.js'

const MAX_WIDTH = 1400
const MAX_BYTES = 600 * 1024
const CALENDAR_REF = doc(db, 'academicCalendar', 'current')

function writeError(code) {
  if (code === 'permission-denied') return 'Firestore yazmayı reddetti. Kural, bu oturuma izin vermiyor.'
  if (code === 'unavailable') return 'Bağlantı kurulamadı. Yeniden deneyin.'
  return 'Kayıt tamamlanamadı.'
}

function formatStamp(value) {
  const date = value?.toDate ? value.toDate() : value instanceof Date ? value : null
  if (!date || Number.isNaN(date.getTime())) return ''
  const pad = (number) => String(number).padStart(2, '0')
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function dataUrlBytes(dataUrl) {
  const comma = dataUrl.indexOf(',')
  if (comma < 0) return dataUrl.length
  return Math.ceil(((dataUrl.length - comma - 1) * 3) / 4)
}

function drawJpeg(bitmap, width, height, quality) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return ''
  context.drawImage(bitmap, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', quality)
}

async function compressCalendarImage(file) {
  const bitmap = await createImageBitmap(file)
  try {
    let width = bitmap.width
    let height = bitmap.height
    if (width > MAX_WIDTH) {
      height = Math.max(1, Math.round((height * MAX_WIDTH) / width))
      width = MAX_WIDTH
    }
    let quality = 0.78
    let dataUrl = ''
    for (let attempt = 0; attempt < 8; attempt += 1) {
      dataUrl = drawJpeg(bitmap, width, height, quality)
      if (!dataUrl.startsWith('data:image/jpeg')) break
      if (dataUrlBytes(dataUrl) <= MAX_BYTES) return dataUrl
      if (quality > 0.5) quality = Math.round((quality - 0.08) * 100) / 100
      else {
        width = Math.max(320, Math.round(width * 0.85))
        height = Math.max(1, Math.round(height * 0.85))
      }
    }
    if (dataUrl && dataUrlBytes(dataUrl) <= MAX_BYTES) return dataUrl
    throw new Error('large')
  } finally {
    bitmap.close()
  }
}

export default function AkademikTakvim() {
  const fileRef = useRef(null)
  const [stored, setStored] = useState('')
  const [updatedAt, setUpdatedAt] = useState(null)
  const [draft, setDraft] = useState('')
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [pendingRemove, setPendingRemove] = useState(false)

  useEffect(() => {
    const unsubscribe = onSnapshot(
      CALENDAR_REF,
      (snapshot) => {
        const data = snapshot.data() || {}
        setStored(typeof data.imageData === 'string' ? data.imageData : '')
        setUpdatedAt(data.updatedAt || null)
        setLoadError('')
      },
      () => setLoadError('Takvim görseli okunamadı.'),
    )
    return unsubscribe
  }, [])

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(''), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  const preview = draft || stored
  const stamp = formatStamp(updatedAt)

  async function handleFile(event) {
    const file = event.target.files?.[0]
    setFormError('')
    setNotice('')
    setPendingRemove(false)
    if (!file) {
      setDraft('')
      return
    }
    const allowed = file.type === 'image/png' || file.type === 'image/jpeg' || file.type === 'image/webp'
    if (!allowed) {
      setDraft('')
      setFormError('Yalnızca PNG, JPEG veya WebP seçin.')
      event.target.value = ''
      return
    }
    try {
      const imageData = await compressCalendarImage(file)
      setDraft(imageData)
    } catch (error) {
      setDraft('')
      event.target.value = ''
      setFormError(
        error?.message === 'large'
          ? 'Görsel 600 KB altına indirilemedi. Daha küçük bir dosya seçin.'
          : 'Görsel okunamadı.',
      )
    }
  }

  async function handleSave() {
    if (!draft) {
      setFormError('Önce bir görsel seçin.')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      await setDoc(CALENDAR_REF, {
        imageData: draft,
        updatedAt: new Date(),
      })
      setDraft('')
      if (fileRef.current) fileRef.current.value = ''
      setNotice('Başarıyla Güncellendi')
    } catch (error) {
      setFormError(writeError(error?.code))
    } finally {
      setSaving(false)
    }
  }

  async function handleRemove() {
    if (!pendingRemove) {
      setPendingRemove(true)
      return
    }
    setPendingRemove(false)
    setSaving(true)
    setFormError('')
    try {
      await setDoc(CALENDAR_REF, {
        imageData: '',
        updatedAt: new Date(),
      })
      setDraft('')
      if (fileRef.current) fileRef.current.value = ''
      setNotice('Takvim kaldırıldı')
    } catch (error) {
      setFormError(writeError(error?.code))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <h1 className="bg-primary px-4 py-3 text-base font-semibold text-white">Akademik Takvim</h1>
      <div className="flex max-w-3xl flex-col gap-4 p-4">
        <p className="text-sm text-slate-600">
          Dönem tarihi yazılmaz. PNG, JPEG veya WebP seçin. Görsel tarayıcıda en fazla 1400 piksel
          genişliğe ve yaklaşık 600 KB altına indirilip belgeye kaydedilir.
        </p>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Takvim görseli
          <input
            ref={fileRef}
            type="file"
            accept="image/png, image/jpeg, image/webp"
            className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white"
            onChange={handleFile}
          />
        </label>
        {preview.startsWith('data:image/') ? (
          <img
            src={preview}
            alt="Akademik takvim görseli"
            className="max-h-[32rem] w-full rounded-md border border-slate-200 object-contain"
          />
        ) : (
          <p className="text-sm text-slate-600">Kayıtlı takvim görseli yok.</p>
        )}
        {stamp && stored ? <p className="text-xs text-slate-500">Son güncelleme {stamp}</p> : null}
        {draft ? <p className="text-sm text-slate-700">Seçilen görsel henüz kaydedilmedi.</p> : null}
        {loadError ? (
          <p className="text-sm font-medium text-red-700" role="alert">
            {loadError}
          </p>
        ) : null}
        {formError ? (
          <p className="text-sm font-medium text-red-700" role="alert">
            {formError}
          </p>
        ) : null}
        {notice ? (
          <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm font-medium text-green-800" role="status">
            {notice}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={saving || !draft}
            className="h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
            onClick={handleSave}
          >
            {saving ? 'Kaydediliyor' : 'Takvimi kaydet'}
          </button>
          <button
            type="button"
            className="h-11 rounded-md border border-secondary px-4 text-sm font-semibold text-primary hover:bg-secondary/15 focus:outline-none focus:ring-2 focus:ring-blue-500"
            onClick={() => fileRef.current?.click()}
          >
            Değiştir
          </button>
          {stored.startsWith('data:image/') ? (
            <button
              type="button"
              disabled={saving}
              className="h-11 rounded-md bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
              onClick={handleRemove}
            >
              {pendingRemove ? 'Kaldırmayı onayla' : 'Takvimi Kaldır'}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  )
}
