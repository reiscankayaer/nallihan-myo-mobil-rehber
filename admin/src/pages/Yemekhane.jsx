/*
MİMARİ AÇIKLAMA
Yemekhane sayfası, /yemekhane adresindedir. Tek form, dining
koleksiyonundaki info belgesini setDoc ile baştan yazar. En üstte
günün yemeği vardır. Altında aylık ve yıllık menü linkleri durur.
Ücretler kapalıdır. "Yemek Ücretlerini Düzenle" düğmesi yedi kutuyu
açar. Kayıtlı belge boşsa kutular verilen başlangıç sayılarını
gösterir. Sayfanın altındaki özet tablo yalnızca kaydedilmiş
belgeyi basar. Bu sayfa tarife uydurup tabloya yazmaz.

REAL-TIME VERİ YÖNETİMİ
info belgesi onSnapshot ile dinlenir. Personel yazmaya başlamadan
gelen kayıt forma oturur. Yazarken gelen görüntü taslağı silmez.
Ücret paneli kapalı olsa da kutulardaki metin kayıtta gider.
updatedAt, kayıt anındaki new Date() değeridir. Tarih kutusu yoktur.
Özet tablosu aynı belgenin ücretlerini ve updatedAt değerini satır
satır okur. Başarı yazısı dört saniye durur.
*/
import { useEffect, useRef, useState } from 'react'
import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import AccordionSection from '../components/AccordionSection.jsx'
import { db } from '../firebase.js'

const FIELD =
  'h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500'

const PRICES = [
  { key: 'studentLunch', legacy: 'studentLunchPrice', label: 'Öğrenci Öğle', fallback: '50' },
  { key: 'studentDinner', legacy: 'studentDinnerPrice', label: 'Öğrenci Akşam', fallback: '100' },
  { key: 'facultyMember', legacy: 'facultyPrice', label: 'Öğretim Üyesi (Prof, Doç, Dr. Öğr. Üyesi)', fallback: '132' },
  { key: 'otherAcademic', legacy: 'academicStaffPrice', label: 'Diğer Akademik Personel (Arş. Gör., Öğr. Gör.)', fallback: '102' },
  { key: 'civilServant', legacy: 'staffPrice', label: 'Memur, Hizmetli', fallback: '72' },
  { key: 'worker', legacy: '', label: 'İşçi, Sürekli İşçi', fallback: '324' },
  { key: 'guest', legacy: 'guestPrice', label: 'Misafir', fallback: '325' },
]

function emptyForm() {
  return {
    dailyMeal: '',
    monthlyMenuPdfUrl: '',
    yearlyMenuPdfUrl: '',
    ...Object.fromEntries(PRICES.map((price) => [price.key, price.fallback])),
  }
}

function readText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : ''
}

function formPrice(data, price) {
  if (!data) return price.fallback
  if (typeof data[price.key] === 'string') return data[price.key]
  if (price.legacy && typeof data[price.legacy] === 'string') return data[price.legacy]
  return price.fallback
}

function storedPrice(data, price) {
  if (!data) return ''
  return readText(data[price.key]) || (price.legacy ? readText(data[price.legacy]) : '')
}

function formFromDocument(data) {
  const form = emptyForm()
  if (!data) return form
  form.dailyMeal = readText(data.dailyMeal)
  form.monthlyMenuPdfUrl = readText(data.monthlyMenuPdfUrl) || readText(data.menuUrl) || readText(data.menuLinki)
  form.yearlyMenuPdfUrl = readText(data.yearlyMenuPdfUrl)
  for (const price of PRICES) {
    form[price.key] = formPrice(data, price)
  }
  return form
}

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

function formatStamp(value) {
  const date = value?.toDate ? value.toDate() : value instanceof Date ? value : null
  if (!date || Number.isNaN(date.getTime())) return ''
  const pad = (number) => String(number).padStart(2, '0')
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function writeError(code) {
  if (code === 'permission-denied') return 'Firestore yazmayı reddetti. Kural, bu oturuma izin vermiyor.'
  if (code === 'unavailable') return 'Bağlantı kurulamadı. Yeniden deneyin.'
  return 'Kayıt tamamlanamadı.'
}

export default function Yemekhane() {
  const [form, setForm] = useState(emptyForm)
  const [saved, setSaved] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [noticeAt, setNoticeAt] = useState('')
  const [saving, setSaving] = useState('')
  const dirtyRef = useRef(false)

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, 'dining', 'info'),
      (snapshot) => {
        const data = snapshot.exists() ? snapshot.data() : null
        setSaved(data)
        if (dirtyRef.current) return
        setForm(formFromDocument(data))
      },
      () => setError('Yemekhane kaydı okunamadı.'),
    )
    return unsubscribe
  }, [])

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(''), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  function setField(key, value) {
    dirtyRef.current = true
    setError('')
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function savePart(part, data) {
    setSaving(part)
    setError('')
    setNotice('')
    try {
      await setDoc(doc(db, 'dining', 'info'), { ...data, updatedAt: new Date() }, { merge: true })
      dirtyRef.current = false
      setNotice('Başarıyla Güncellendi')
      setNoticeAt(part)
    } catch (err) {
      setError(writeError(err?.code))
      setNoticeAt(part)
    } finally {
      setSaving('')
    }
  }

  function saveMeal(event) {
    event.preventDefault()
    return savePart('meal', { dailyMeal: form.dailyMeal.trim().slice(0, 500) })
  }

  function saveMenus(event) {
    event.preventDefault()
    const monthlyMenuPdfUrl = httpUrl(form.monthlyMenuPdfUrl)
    const yearlyMenuPdfUrl = httpUrl(form.yearlyMenuPdfUrl)
    if (monthlyMenuPdfUrl === null || yearlyMenuPdfUrl === null) {
      setError('Menü linki boş kalabilir. Doluysa http veya https adresi olmalıdır.')
      setNoticeAt('menus')
      return
    }
    return savePart('menus', { monthlyMenuPdfUrl, yearlyMenuPdfUrl })
  }

  function savePrices(event) {
    event.preventDefault()
    const prices = Object.fromEntries(PRICES.map((price) => [price.key, form[price.key].trim().slice(0, 40)]))
    return savePart('prices', prices)
  }

  const stamp = formatStamp(saved?.updatedAt)
  const mealBadge = form.dailyMeal.trim() ? 'Yazıldı' : ''

  function feedback(part) {
    if (noticeAt !== part) return null
    if (notice) {
      return (
        <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm font-medium text-green-800" role="status">
          {notice}
        </p>
      )
    }
    if (error) {
      return (
        <p className="text-sm font-medium text-red-700" role="alert">
          {error}
        </p>
      )
    }
    return null
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-3">
      <h1 className="text-2xl font-semibold text-primary">Yemekhane</h1>
      <AccordionSection title="Günün Yemeği" badge={mealBadge}>
        <form className="flex flex-col gap-4" onSubmit={saveMeal}>
          <label className="flex flex-col gap-2" htmlFor="gunun-yemegi">
            <span className="text-sm font-medium text-slate-700">Bugünün metni</span>
            <textarea
              id="gunun-yemegi"
              className="min-h-28 w-full rounded-md border border-slate-300 px-3 py-2 text-sm leading-6 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={form.dailyMeal}
              maxLength={500}
              rows={4}
              onChange={(event) => setField('dailyMeal', event.target.value)}
            />
          </label>
          {feedback('meal')}
          <button
            type="submit"
            disabled={saving === 'meal'}
            className="h-11 rounded-md bg-primary text-sm font-semibold text-white hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
          >
            {saving === 'meal' ? 'Kaydediliyor' : 'Değişiklikleri Kaydet'}
          </button>
        </form>
      </AccordionSection>
      <AccordionSection title="Aylık / Yıllık Menü PDF Linkleri">
        <form className="flex flex-col gap-4" onSubmit={saveMenus}>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Aylık Yemek Listesi PDF Linki
            <input
              className={FIELD}
              type="url"
              inputMode="url"
              placeholder="https://"
              value={form.monthlyMenuPdfUrl}
              maxLength={500}
              onChange={(event) => setField('monthlyMenuPdfUrl', event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Yıllık Yemek Listesi PDF Linki
            <input
              className={FIELD}
              type="url"
              inputMode="url"
              placeholder="https://"
              value={form.yearlyMenuPdfUrl}
              maxLength={500}
              onChange={(event) => setField('yearlyMenuPdfUrl', event.target.value)}
            />
          </label>
          {feedback('menus')}
          <button
            type="submit"
            disabled={saving === 'menus'}
            className="h-11 rounded-md bg-primary text-sm font-semibold text-white hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
          >
            {saving === 'menus' ? 'Kaydediliyor' : 'Değişiklikleri Kaydet'}
          </button>
        </form>
      </AccordionSection>
      <AccordionSection title="Yemek Ücretleri">
        <form className="flex flex-col gap-4" onSubmit={savePrices}>
          <p className="text-sm leading-6 text-slate-600">
            Kayıtlı belge boşsa kutular başlangıç sayısıyla gelir. Özet tablosu yalnızca kaydedilmiş belgeyi gösterir.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {PRICES.map((price) => (
              <label key={price.key} className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                {price.label}
                <input
                  className={FIELD}
                  value={form[price.key]}
                  maxLength={40}
                  onChange={(event) => setField(price.key, event.target.value)}
                />
              </label>
            ))}
          </div>
          {feedback('prices')}
          <button
            type="submit"
            disabled={saving === 'prices'}
            className="h-11 rounded-md bg-primary text-sm font-semibold text-white hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
          >
            {saving === 'prices' ? 'Kaydediliyor' : 'Değişiklikleri Kaydet'}
          </button>
        </form>
      </AccordionSection>
      <AccordionSection title="Güncel Tarife Özeti" badge={stamp}>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th scope="col" className="px-4 py-3 font-semibold">Kalem</th>
                <th scope="col" className="px-4 py-3 font-semibold">Kayıtlı tutar</th>
              </tr>
            </thead>
            <tbody>
              {PRICES.map((price) => {
                const value = storedPrice(saved, price)
                return (
                  <tr key={price.key} className="border-t border-slate-200">
                    <th scope="row" className="px-4 py-3 font-medium text-primary">{price.label}</th>
                    <td className="px-4 py-3 text-slate-800">{value || 'Kayıt yok'}</td>
                  </tr>
                )
              })}
              <tr className="border-t border-slate-200">
                <th scope="row" className="px-4 py-3 font-medium text-primary">Son güncelleme</th>
                <td className="px-4 py-3 text-slate-800 tabular-nums">{stamp || 'Kayıt yok'}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </AccordionSection>
    </div>
  )
}
