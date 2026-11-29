/*
MİMARİ AÇIKLAMA
Ulaşım sayfası, /ulasim adresindedir. EGO 677 ve ÖTA 577-3 için
iki ayrı kart vardır. Her kartta beş kutu vardır: öğrenci fiyatı,
sivil fiyatı, Ankara kalkışı, Nallıhan kalkışı ve tahmini varış
süresi. Genel kalkış kutusu yoktur. Ödeme cümleleri kart metnidir.
Personel onları düzenlemez ve Firestore'a yazılmaz. Kayıt,
transportation koleksiyonundaki ego677 ve ota577 belgelerini setDoc
ile baştan yazar. Alan adları studentPrice, civilPrice,
ankaraDeparture, nallihanDeparture, estimatedDuration ve updatedAt'tir.
Formların hemen altında kayıtlı öğrenci ve sivil fiyatları ile son
güncelleme tablosu durur. Bu sayfa tarife veya sefer uydurmaz.

REAL-TIME VERİ YÖNETİMİ
Koleksiyon onSnapshot ile dinlenir. Tablo bu görüntüyü basar. Her
kart kendi belgesini de dinler. Personel yazmaya başlamadan gelen
kayıt forma oturur. Yazarken gelen görüntü taslağı silmez. updatedAt,
kayıt anındaki new Date() değeridir. Tarih kutusu yoktur. Tarih
yalnızca tabloda okunur.
*/
import { useEffect, useRef, useState } from 'react'
import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore'
import AccordionSection from '../components/AccordionSection.jsx'
import { db } from '../firebase.js'

const FIELD =
  'h-11 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500'

const LINES = [
  {
    id: 'ego677',
    title: 'EGO 677',
    note: 'Başkent EGO Kartı geçerlidir. Nakit kabul edilmez, sadece kart geçerlidir.',
  },
  {
    id: 'ota577',
    title: 'ÖTA 577-3',
    note: 'Başkent EGO Kartı geçerlidir. Nakit ödeme de kabul edilmektedir.',
  },
]

function emptyLine() {
  return {
    studentPrice: '',
    civilPrice: '',
    ankaraDeparture: '',
    nallihanDeparture: '',
    estimatedDuration: '',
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

function readText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : ''
}

function formatStamp(value) {
  const date = value?.toDate ? value.toDate() : value instanceof Date ? value : null
  if (!date || Number.isNaN(date.getTime())) return ''
  const pad = (number) => String(number).padStart(2, '0')
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function formFromDocument(data) {
  if (!data) return emptyLine()
  return {
    studentPrice: readText(data.studentPrice),
    civilPrice: readText(data.civilPrice) || readText(data.civilianPrice),
    ankaraDeparture: readText(data.ankaraDeparture),
    nallihanDeparture: readText(data.nallihanDeparture),
    estimatedDuration: readText(data.estimatedDuration),
  }
}

function writeError(code) {
  if (code === 'permission-denied') return 'Firestore yazmayı reddetti. Kural, bu oturuma izin vermiyor.'
  if (code === 'unavailable') return 'Bağlantı kurulamadı. Yeniden deneyin.'
  return 'Kayıt tamamlanamadı.'
}

function LineCard({ id, title, note }) {
  const [form, setForm] = useState(emptyLine)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const dirtyRef = useRef(false)

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, 'transportation', id),
      (snapshot) => {
        if (dirtyRef.current) return
        setForm(formFromDocument(snapshot.data()))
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
    const estimatedDuration = form.estimatedDuration.trim().slice(0, 80)
    if (!studentPrice && !civilPrice && !ankaraDeparture && !nallihanDeparture && !estimatedDuration) {
      setError('Fiyat, saat veya süre girin. Boş kayıt eskisinin üstüne yazılmaz.')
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
        estimatedDuration,
        updatedAt: new Date(),
      })
      dirtyRef.current = false
      setNotice('Başarıyla Güncellendi')
      setError('')
    } catch (err) {
      setError(writeError(err?.code))
    } finally {
      setSaving(false)
    }
  }

  const badge = [form.studentPrice.trim(), form.civilPrice.trim()].filter(Boolean).join(' / ')

  return (
    <AccordionSection title={title} badge={badge}>
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <div className="grid gap-4 sm:grid-cols-2">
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
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700 sm:col-span-2">
            Tahmini Varış Süresi
            <input
              className={FIELD}
              value={form.estimatedDuration}
              maxLength={80}
              placeholder="1 Saat 45 Dakika"
              onChange={(event) => setField('estimatedDuration', event.target.value)}
            />
          </label>
        </div>
        <p className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700">
          <span className="mb-1 block font-semibold text-primary">Ödeme</span>
          {note}
        </p>
        <div className="flex flex-col gap-3">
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
          <button
            type="submit"
            disabled={saving}
            className="h-11 rounded-md bg-primary text-sm font-semibold text-white hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
          >
            {saving ? 'Kaydediliyor' : 'Kaydet / Güncelle'}
          </button>
        </div>
      </form>
    </AccordionSection>
  )
}

function cell(value) {
  return value || '—'
}

export default function Ulasim() {
  const [records, setRecords] = useState({})
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'transportation'),
      (snapshot) => {
        const next = {}
        snapshot.docs.forEach((item) => {
          next[item.id] = item.data()
        })
        setRecords(next)
        setLoadError('')
      },
      () => setLoadError('Kayıtlı ücretler okunamadı.'),
    )
    return unsubscribe
  }, [])

  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-semibold text-primary">Ulaşım ve fiyatlar</h1>
      <div className="grid gap-3">
        {LINES.map((line) => (
          <LineCard key={line.id} id={line.id} title={line.title} note={line.note} />
        ))}
      </div>
      <AccordionSection title="Güncel Fiyat Özeti Tablosu">
        {loadError ? (
          <p className="px-4 py-3 text-sm font-medium text-red-700" role="alert">
            {loadError}
          </p>
        ) : null}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th scope="col" className="px-4 py-3 font-semibold">Hat</th>
                <th scope="col" className="px-4 py-3 font-semibold">Öğrenci Fiyatı</th>
                <th scope="col" className="px-4 py-3 font-semibold">Sivil Fiyatı</th>
                <th scope="col" className="px-4 py-3 font-semibold">Son güncelleme</th>
              </tr>
            </thead>
            <tbody>
              {LINES.map((line) => {
                const data = records[line.id]
                const student = readText(data?.studentPrice)
                const civil = readText(data?.civilPrice) || readText(data?.civilianPrice)
                const stamp = formatStamp(data?.updatedAt)
                return (
                  <tr key={line.id} className="border-t border-slate-200">
                    <th scope="row" className="px-4 py-3 font-semibold text-primary">{line.title}</th>
                    <td className="px-4 py-3 text-slate-800">{data ? cell(student) : 'Kayıt yok'}</td>
                    <td className="px-4 py-3 text-slate-800">{data ? cell(civil) : 'Kayıt yok'}</td>
                    <td className="px-4 py-3 text-slate-800 tabular-nums">{stamp || 'Kayıt yok'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </AccordionSection>
    </div>
  )
}
