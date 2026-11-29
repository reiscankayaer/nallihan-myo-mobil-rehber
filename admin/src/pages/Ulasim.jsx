/*
MİMARİ AÇIKLAMA
Ulaşım sayfası, /ulasim adresindedir. EGO 677 ve ÖTA 577-3 için
iki ayrı kart vardır. Her kartta dört kutu vardır: öğrenci fiyatı,
sivil fiyatı, Ankara kalkışı ve Nallıhan kalkışı. Ödeme cümleleri
kart metnidir. Personel onları düzenlemez ve Firestore'a yazılmaz.
Kayıt, transportation koleksiyonundaki ego677 ve ota577 belgelerini
setDoc ile baştan yazar. Alan adları studentPrice, civilPrice,
ankaraDeparture, nallihanDeparture ve updatedAt'tir. Fiyat ve saat
personelin girdiği metindir. Bu sayfa tarife veya sefer uydurmaz.

REAL-TIME VERİ YÖNETİMİ
Her belge onSnapshot ile dinlenir. Personel yazmaya başlamadan
gelen kayıt forma oturur. Yazarken gelen görüntü taslağı silmez.
Kaydet bitince dinleyici son belgeyi gösterir. updatedAt, kayıt
anındaki new Date() değeridir. Tarih, butonun üstündeki çizgili
satırda okunur. Tarih kutusu yoktur. Eski tek fiyat veya yönsüz
saat listesi yeni alanlara kendiliğinden bölünmez. Personel görür
ve yeni kutulara kendisi yazar.
*/
import { useEffect, useRef, useState } from 'react'
import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import { db } from '../firebase.js'

const FIELD =
  'h-11 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500'

const LINES = [
  {
    id: 'ego677',
    title: 'EGO 677',
    note: 'Başkent EGO Kartı geçerlidir. Nakit kabul edilmez.',
  },
  {
    id: 'ota577',
    title: 'ÖTA 577-3',
    note: 'Başkent EGO Kartı ve Nakit geçerlidir.',
  },
]

function emptyLine() {
  return {
    studentPrice: '',
    civilPrice: '',
    ankaraDeparture: '',
    nallihanDeparture: '',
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

function formatStamp(value) {
  const date = value?.toDate ? value.toDate() : value instanceof Date ? value : null
  if (!date || Number.isNaN(date.getTime())) return ''
  const pad = (number) => String(number).padStart(2, '0')
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function priorNote(data) {
  if (!data) return ''
  const lines = []
  const oldPrice = data.ticketPrice || data.fiyat
  if (!data.studentPrice && !data.civilPrice && !data.civilianPrice && oldPrice) {
    lines.push(`Önceki tek bilet fiyatı: ${oldPrice}. Öğrenci ve sivil kutularına siz yazın.`)
  }
  const oldTimes = data.departureTimes || data.saatler
  if (oldTimes && !data.ankaraDeparture && !data.nallihanDeparture) {
    lines.push(`Önceki yönsüz kalkış listesi: ${oldTimes}. Ankara ve Nallıhan kutularına siz bölün.`)
  }
  if (data.estimatedDuration) {
    lines.push(`Önceki süre notu: ${data.estimatedDuration}. Bu alan artık kayda yazılmaz.`)
  }
  return lines.join(' ')
}

function fromDocument(data) {
  if (!data) return { form: emptyLine(), updatedLabel: '', prior: '' }
  return {
    updatedLabel: formatStamp(data.updatedAt) || (typeof data.sonGuncelleme === 'string' ? data.sonGuncelleme : ''),
    prior: priorNote(data),
    form: {
      studentPrice: data.studentPrice || '',
      civilPrice: data.civilPrice || data.civilianPrice || '',
      ankaraDeparture: data.ankaraDeparture || '',
      nallihanDeparture: data.nallihanDeparture || '',
    },
  }
}

function writeError(code) {
  if (code === 'permission-denied') return 'Firestore yazmayı reddetti. Kural, bu oturuma izin vermiyor.'
  if (code === 'unavailable') return 'Bağlantı kurulamadı. Yeniden deneyin.'
  return 'Kayıt tamamlanamadı.'
}

function LineCard({ id, title, note }) {
  const [form, setForm] = useState(emptyLine)
  const [updatedLabel, setUpdatedLabel] = useState('')
  const [prior, setPrior] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const dirtyRef = useRef(false)

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, 'transportation', id),
      (snapshot) => {
        if (dirtyRef.current) return
        const next = fromDocument(snapshot.data())
        setForm(next.form)
        setUpdatedLabel(next.updatedLabel)
        setPrior(next.prior)
      },
      () => setError('Hat kaydı okunamadı.'),
    )
    return unsubscribe
  }, [id])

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
    const studentPrice = form.studentPrice.trim().slice(0, 40)
    const civilPrice = form.civilPrice.trim().slice(0, 40)
    const ankaraDeparture = cleanList(form.ankaraDeparture)
    const nallihanDeparture = cleanList(form.nallihanDeparture)
    if (!studentPrice && !civilPrice && !ankaraDeparture && !nallihanDeparture) {
      setError('Fiyat veya kalkış saati girin. Boş kayıt eskisinin üstüne yazılmaz.')
      return
    }
    setSaving(true)
    try {
      await setDoc(doc(db, 'transportation', id), {
        lineName: title,
        studentPrice,
        civilPrice,
        ankaraDeparture,
        nallihanDeparture,
        updatedAt: new Date(),
      })
      dirtyRef.current = false
      setPrior('')
      setNotice('Başarıyla Güncellendi')
      setError('')
    } catch (err) {
      setError(writeError(err?.code))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <h2 className="bg-primary px-4 py-3 text-base font-semibold text-white">{title}</h2>
      <form onSubmit={handleSubmit}>
        <div className="grid gap-4 p-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Öğrenci Fiyatı
            <input
              className={FIELD}
              value={form.studentPrice}
              maxLength={40}
              onChange={(event) => setField('studentPrice', event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Sivil Fiyatı
            <input
              className={FIELD}
              value={form.civilPrice}
              maxLength={40}
              onChange={(event) => setField('civilPrice', event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700 sm:col-span-2">
            Ankara'dan Kalkış Saatleri
            <input
              className={FIELD}
              value={form.ankaraDeparture}
              maxLength={300}
              placeholder="08:00, 13:00, 18:00"
              onChange={(event) => setField('ankaraDeparture', event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700 sm:col-span-2">
            Nallıhan'dan Kalkış Saatleri
            <input
              className={FIELD}
              value={form.nallihanDeparture}
              maxLength={300}
              placeholder="08:00, 13:00, 18:00"
              onChange={(event) => setField('nallihanDeparture', event.target.value)}
            />
          </label>
        </div>
        <p className="mx-4 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700">
          <span className="mb-1 block font-semibold text-primary">Ödeme</span>
          {note}
        </p>
        <div className="flex flex-col gap-3 px-4 pt-4">
          {prior ? <p className="text-sm leading-6 text-slate-600">{prior}</p> : null}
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
        <div className="mt-4 border-t border-slate-200 px-4 py-4">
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

export default function Ulasim() {
  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-semibold text-primary">Ulaşım ve fiyatlar</h1>
      <div className="grid gap-4 lg:grid-cols-2">
        {LINES.map((line) => (
          <LineCard key={line.id} id={line.id} title={line.title} note={line.note} />
        ))}
      </div>
    </div>
  )
}
