/*
MİMARİ AÇIKLAMA
Bölümler sayfası, /bolumler adresindedir. Sol kart yeni program
yazar. Sağ kart departments koleksiyonunu listeler. Alanlar bölüm
adı, program başkanı ve kısa açıklamadır. Kontenjan, puan ve ücret
bu formda yoktur. O sayılar YÖK Atlas kaydındadır ve burada
uydurulmaz.

REAL-TIME VERİ YÖNETİMİ
Liste onSnapshot ile dinlenir. Ekleme ve silme, sayfa yenilenmeden
sağ karta düşer. Kayıt addDoc ile eklenir. Silme iki adımdır. İlk
basış onay ister, ikinci basış deleteDoc çalıştırır. Dinleyici
ekran kalkınca bırakılır. Başarı yazısı dört saniye durur.
*/
import { useEffect, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase.js'

const FIELD =
  'h-11 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500'
const EMPTY = { ad: '', baskan: '', aciklama: '' }

function writeError(code) {
  if (code === 'permission-denied') return 'Firestore yazmayı reddetti. Kural, bu oturuma izin vermiyor.'
  if (code === 'unavailable') return 'Bağlantı kurulamadı. Yeniden deneyin.'
  return 'Kayıt tamamlanamadı.'
}

export default function Bolumler() {
  const [form, setForm] = useState(EMPTY)
  const [items, setItems] = useState([])
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState('')

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'departments'),
      (snapshot) => {
        const next = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
        next.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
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

  function setField(key, value) {
    setForm((current) => ({ ...current, [key]: value }))
    setFormError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const ad = form.ad.trim()
    const baskan = form.baskan.trim()
    const aciklama = form.aciklama.trim()
    if (!ad) {
      setFormError('Bölüm adı zorunludur.')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      await addDoc(collection(db, 'departments'), {
        ad: ad.slice(0, 120),
        baskan: baskan.slice(0, 80),
        aciklama: aciklama.slice(0, 400),
        createdAtMs: Date.now(),
      })
      setForm(EMPTY)
      setNotice('Başarıyla Eklendi')
    } catch (error) {
      setFormError(writeError(error?.code))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id) {
    if (pendingDelete !== id) {
      setPendingDelete(id)
      return
    }
    setPendingDelete('')
    try {
      await deleteDoc(doc(db, 'departments', id))
      setNotice('Bölüm silindi')
    } catch (error) {
      setFormError(writeError(error?.code))
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <h1 className="bg-primary px-4 py-3 text-base font-semibold text-white">Yeni bölüm ekle</h1>
        <form className="flex flex-col gap-4 p-4" onSubmit={handleSubmit}>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Bölüm adı
            <input
              className={FIELD}
              value={form.ad}
              maxLength={120}
              required
              onChange={(event) => setField('ad', event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Program başkanı
            <input
              className={FIELD}
              value={form.baskan}
              maxLength={80}
              onChange={(event) => setField('baskan', event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Kısa açıklama
            <textarea
              className={`${FIELD} min-h-28 py-2`}
              value={form.aciklama}
              maxLength={400}
              onChange={(event) => setField('aciklama', event.target.value)}
            />
          </label>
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
          <button
            type="submit"
            disabled={saving}
            className="h-11 rounded-md bg-primary text-sm font-semibold text-white hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
          >
            {saving ? 'Kaydediliyor' : 'Bölümü kaydet'}
          </button>
        </form>
      </section>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <h2 className="bg-primary px-4 py-3 text-base font-semibold text-white">Kayıtlı bölümler</h2>
        <div className="flex flex-col gap-3 p-4">
          {loadError ? (
            <p className="text-sm font-medium text-red-700" role="alert">
              {loadError}
            </p>
          ) : null}
          {items.length === 0 && !loadError ? (
            <p className="text-sm text-slate-600">Henüz bölüm yok.</p>
          ) : null}
          <ul className="flex flex-col gap-3">
            {items.map((item) => (
              <li key={item.id} className="rounded-md border border-slate-200 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-primary">{item.ad}</p>
                    {item.baskan ? <p className="mt-1 text-sm text-slate-700">{item.baskan}</p> : null}
                    {item.aciklama ? <p className="mt-1 text-sm text-slate-600">{item.aciklama}</p> : null}
                  </div>
                  <button
                    type="button"
                    className="h-11 shrink-0 rounded-md bg-red-700 px-3 text-sm font-semibold text-white hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    onClick={() => handleDelete(item.id)}
                  >
                    {pendingDelete === item.id ? 'Silmeyi onayla' : 'Sil'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
