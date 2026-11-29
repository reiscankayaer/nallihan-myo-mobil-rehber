/*
MİMARİ AÇIKLAMA
Yemekhane sayfası, /yemekhane adresindedir. Tek kart, dining
koleksiyonundaki info belgesini setDoc ile baştan yazar. En üstte
günün yemeği vardır. Bu metin mobil rehberde kayan fotoğrafların
altında duracak kayıttır. Onun altında aylık menü linki durur.
Ücretler kapalıdır. "Yemek Ücretleri" düğmesi listeyi aşağı açar.
Altı kutu vardır: öğrenci öğle, öğrenci akşam, öğretim üyesi,
diğer akademik personel, memur ve hizmetli, misafir. Tutar
personelin yazdığı metindir. Sayfa SKS tarifesinden rakam uydurmaz.

REAL-TIME VERİ YÖNETİMİ
info belgesi onSnapshot ile dinlenir. Personel yazmaya başlamadan
gelen kayıt forma oturur. Yazarken gelen görüntü taslağı silmez.
Ücret paneli kapalı olsa da kutulardaki metin kayıtta gider.
updatedAt, kayıt anındaki new Date() değeridir. Tarih, butonun
üstündeki çizgili satırda okunur. Tarih kutusu yoktur. Başarı
yazısı dört saniye durur.
*/
import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import { db } from '../firebase.js'

const FIELD =
  'h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500'

const PRICES = [
  { key: 'studentLunchPrice', label: 'Öğrenci (Öğle Yemeği)' },
  { key: 'studentDinnerPrice', label: 'Öğrenci (Akşam Yemeği)' },
  { key: 'facultyPrice', label: 'Öğretim Üyesi (Prof, Doç, Dr.)' },
  { key: 'academicStaffPrice', label: 'Diğer Akademik Personel (Arş. Gör. vs)' },
  { key: 'staffPrice', label: 'Memur, Hizmetli' },
  { key: 'guestPrice', label: 'Misafir' },
]

const EMPTY = {
  dailyMeal: '',
  menuUrl: '',
  studentLunchPrice: '',
  studentDinnerPrice: '',
  facultyPrice: '',
  academicStaffPrice: '',
  staffPrice: '',
  guestPrice: '',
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

function fromDocument(data) {
  if (!data) return { form: EMPTY, updatedLabel: '', legacyFee: '' }
  const form = {
    ...EMPTY,
    dailyMeal: data.dailyMeal || '',
    menuUrl: data.menuUrl || data.menuLinki || '',
  }
  for (const price of PRICES) {
    form[price.key] = data[price.key] || ''
  }
  const legacyFee = !data.studentLunchPrice && typeof data.ucret === 'string' ? data.ucret : ''
  return { form, updatedLabel: formatStamp(data.updatedAt), legacyFee }
}

export default function Yemekhane() {
  const [form, setForm] = useState(EMPTY)
  const [pricesOpen, setPricesOpen] = useState(false)
  const [updatedLabel, setUpdatedLabel] = useState('')
  const [legacyFee, setLegacyFee] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const dirtyRef = useRef(false)

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, 'dining', 'info'),
      (snapshot) => {
        if (dirtyRef.current) return
        const next = fromDocument(snapshot.data())
        setForm(next.form)
        setUpdatedLabel(next.updatedLabel)
        setLegacyFee(next.legacyFee)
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

  async function handleSubmit(event) {
    event.preventDefault()
    const dailyMeal = form.dailyMeal.trim().slice(0, 500)
    const menuUrl = httpUrl(form.menuUrl)
    const prices = Object.fromEntries(PRICES.map((price) => [price.key, form[price.key].trim().slice(0, 40)]))
    const hasPrice = Object.values(prices).some(Boolean)
    if (!dailyMeal && !hasPrice && !form.menuUrl.trim()) {
      setError('Günün yemeği, ücret veya menü linki girin. Boş kayıt eskisinin üstüne yazılmaz.')
      return
    }
    if (menuUrl === null) {
      setError('Menü linki boş kalabilir. Doluysa http veya https adresi olmalıdır.')
      return
    }
    setSaving(true)
    try {
      await setDoc(doc(db, 'dining', 'info'), {
        dailyMeal,
        menuUrl,
        ...prices,
        updatedAt: new Date(),
      })
      dirtyRef.current = false
      setLegacyFee('')
      setNotice('Başarıyla Güncellendi')
      setError('')
    } catch (err) {
      setError(writeError(err?.code))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="max-w-3xl overflow-hidden rounded-lg border border-slate-200 bg-white">
      <h1 className="bg-primary px-4 py-3 text-base font-semibold text-white">Yemekhane</h1>
      <form onSubmit={handleSubmit}>
        <div className="border-b border-slate-200 px-4 py-5">
          <label className="flex flex-col gap-2" htmlFor="gunun-yemegi">
            <span className="text-lg font-semibold text-primary">Günün Yemeği</span>
            <span className="text-sm leading-6 text-slate-600">
              Aylık menüden ayrıdır. Mobil rehberde kayan fotoğrafların altında bu metin görünür.
            </span>
            <textarea
              id="gunun-yemegi"
              className="min-h-28 w-full rounded-md border border-slate-300 px-3 py-2 text-sm leading-6 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={form.dailyMeal}
              maxLength={500}
              rows={4}
              onChange={(event) => setField('dailyMeal', event.target.value)}
            />
          </label>
        </div>
        <div className="flex flex-col gap-4 p-4">
          <div className="rounded-md border-2 border-secondary p-4">
            <label className="flex flex-col gap-2">
              <span className="text-base font-semibold text-primary">Aylık Menü PDF Linki</span>
              <span className="text-sm text-slate-600">Ayın listesi bu adreste durur. Boş bırakılabilir.</span>
              <input
                className={FIELD}
                type="url"
                inputMode="url"
                placeholder="https://"
                value={form.menuUrl}
                maxLength={500}
                onChange={(event) => setField('menuUrl', event.target.value)}
              />
            </label>
          </div>
          <div className="overflow-hidden rounded-md border border-slate-300">
            <button
              type="button"
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-primary hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
              aria-expanded={pricesOpen}
              aria-controls="yemek-ucretleri"
              onClick={() => setPricesOpen((open) => !open)}
            >
              Yemek Ücretleri
              <ChevronDown className={`size-5 shrink-0 transition-transform ${pricesOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            <div
              id="yemek-ucretleri"
              hidden={!pricesOpen}
              className="grid gap-4 border-t border-slate-200 p-4 sm:grid-cols-2"
            >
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
          </div>
          {legacyFee ? (
            <p className="text-sm leading-6 text-slate-600">
              Önceki tek ücret kaydı: {legacyFee}. Öğün alanlarına siz yazın. Bu satır yeni kayıtta silinir.
            </p>
          ) : null}
          {error ? (
            <p className="text-sm font-medium text-red-700" role="alert">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm font-medium text-green-800" role="status">
              {notice}
            </p>
          ) : null}
        </div>
        <div className="border-t border-slate-200 px-4 py-4">
          <p className="text-sm font-medium text-slate-600">Son güncelleme</p>
          <p className="mt-1 text-lg text-slate-900 tabular-nums">{updatedLabel || 'Kayıt yok'}</p>
        </div>
        <div className="border-t border-slate-200 px-4 py-4">
          <button
            type="submit"
            disabled={saving}
            className="h-11 w-full rounded-md bg-primary text-sm font-semibold text-white hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
          >
            {saving ? 'Kaydediliyor' : 'Kaydet / Güncelle'}
          </button>
        </div>
      </form>
    </section>
  )
}
