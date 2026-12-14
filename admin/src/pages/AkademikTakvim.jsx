import { useEffect, useMemo, useRef, useState } from 'react'
import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import { FileText, Plus, Search, Star, Trash2, Upload } from 'lucide-react'
import { db } from '../firebase.js'
import {
  CATEGORY_META,
  TERM_LABELS,
  classifyEvent,
  normalizeTr,
  parseAcademicCalendarFile,
} from '../utils/academicCalendarParser.js'

const MAX_WIDTH = 1400
const MAX_BYTES = 600 * 1024
const CALENDAR_REF = doc(db, 'academicCalendar', 'current')

function writeError(code) {
  if (code === 'permission-denied') return 'Firestore yazmayı reddetti. Oturum yetkisini kontrol edin.'
  if (code === 'unavailable') return 'Bağlantı kurulamadı. Yeniden deneyin.'
  return 'Kayıt tamamlanamadı.'
}

function formatStamp(value) {
  const date = value?.toDate ? value.toDate() : value instanceof Date ? value : null
  if (!date || Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function dataUrlBytes(dataUrl) {
  const comma = dataUrl.indexOf(',')
  return comma < 0 ? dataUrl.length : Math.ceil(((dataUrl.length - comma - 1) * 3) / 4)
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
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height)
      dataUrl = canvas.toDataURL('image/jpeg', quality)
      if (dataUrlBytes(dataUrl) <= MAX_BYTES) return dataUrl
      if (quality > 0.5) quality = Math.round((quality - 0.08) * 100) / 100
      else {
        width = Math.max(320, Math.round(width * 0.85))
        height = Math.max(1, Math.round(height * 0.85))
      }
    }
    throw new Error('large')
  } finally {
    bitmap.close()
  }
}

export default function AkademikTakvim() {
  const docInputRef = useRef(null)
  const imgInputRef = useRef(null)

  const [title, setTitle] = useState('2026-2027 Akademik Takvim')
  const [sourceName, setSourceName] = useState('')
  const [events, setEvents] = useState([])
  const [imageData, setImageData] = useState('')
  const [updatedAt, setUpdatedAt] = useState(null)

  const [search, setSearch] = useState('')
  const [filterMode, setFilterMode] = useState('all')
  const [parsing, setParsing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const unsub = onSnapshot(
      CALENDAR_REF,
      (snap) => {
        const data = snap.data() || {}
        setTitle(typeof data.title === 'string' && data.title ? data.title : '2026-2027 Akademik Takvim')
        setSourceName(typeof data.sourceName === 'string' ? data.sourceName : '')
        setEvents(Array.isArray(data.events) ? data.events : [])
        setImageData(typeof data.imageData === 'string' ? data.imageData : '')
        setUpdatedAt(data.updatedAt || null)
      },
      () => setError('Akademik takvim verisi okunamadı.'),
    )
    return unsub
  }, [])

  useEffect(() => {
    if (!notice) return undefined
    const t = window.setTimeout(() => setNotice(''), 4500)
    return () => window.clearTimeout(t)
  }, [notice])

  const featuredCount = useMemo(() => events.filter((e) => e.featured).length, [events])

  const visibleEvents = useMemo(() => {
    const q = normalizeTr(search)
    return events.filter((ev) => {
      if (filterMode === 'featured' && !ev.featured) return false
      if (filterMode !== 'all' && filterMode !== 'featured' && ev.category !== filterMode) return false
      if (!q) return true
      const hay = normalizeTr(`${ev.title} ${ev.dateText} ${CATEGORY_META[ev.category]?.label || ''} ${TERM_LABELS[ev.term] || ''}`)
      return hay.includes(q)
    })
  }, [events, search, filterMode])

  async function handleDocumentUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setError('')
    setNotice('')
    setParsing(true)
    try {
      const parsed = await parseAcademicCalendarFile(file)
      if (!parsed.events.length) {
        setError('Belgeden tarih satırı çıkarılamadı. PDF taranmış görsel ise alttan görsel olarak ekleyebilir veya satırları elle girebilirsiniz.')
      } else {
        setTitle(parsed.title || title)
        setSourceName(file.name)
        setEvents(parsed.events)
        const fCount = parsed.events.filter((e) => e.featured).length
        setNotice(`${parsed.events.length} tarih okundu (${fCount} öne çıkan: açılış, uyum, sınavlar, tatiller). İnceleyip "Takvimi Kaydet"e basın.`)
      }
    } catch {
      setError('Belge okunamadı. Lütfen geçerli bir PDF veya DOCX dosyası seçin.')
    } finally {
      setParsing(false)
    }
  }

  async function handleImageUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    try {
      const compressed = await compressCalendarImage(file)
      setImageData(compressed)
      setNotice('Takvim görseli hazır. Kalıcı olması için "Takvimi Kaydet"e basın.')
    } catch {
      setError('Görsel 600 KB altına indirilemedi veya okunamadı.')
    }
  }

  function updateRow(id, patch) {
    setEvents((prev) => prev.map((ev) => (ev.id === id ? { ...ev, ...patch } : ev)))
  }

  function addRow() {
    const nextId = `ev-${Date.now()}`
    setEvents((prev) => [
      { id: nextId, term: 'guz', category: 'acilis', title: '', dateText: '', featured: true },
      ...prev,
    ])
  }

  function removeRow(id) {
    setEvents((prev) => prev.filter((ev) => ev.id !== id))
  }

  async function handleSave() {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const cleaned = events
        .map((ev, i) => {
          const t = String(ev.title || '').trim()
          const d = String(ev.dateText || '').trim()
          if (!t && !d) return null
          const fallback = classifyEvent(t)
          return {
            id: ev.id || `ev-${i + 1}`,
            term: ev.term || 'genel',
            category: ev.category || fallback.category,
            title: t,
            dateText: d,
            featured: Boolean(ev.featured),
          }
        })
        .filter(Boolean)

      await setDoc(CALENDAR_REF, {
        title: title.trim() || 'Akademik Takvim',
        sourceName,
        events: cleaned,
        imageData,
        updatedAt: new Date(),
      })
      setNotice(`Akademik takvim kaydedildi (${cleaned.length} kayıt). Mobil uygulamada anında güncellendi.`)
    } catch (err) {
      setError(writeError(err?.code))
    } finally {
      setSaving(false)
    }
  }

  const stamp = formatStamp(updatedAt)

  return (
    <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-primary px-4 py-3 text-white">
        <h1 className="text-base font-semibold">Akademik Takvim (PDF / Word Ayrıştırıcı)</h1>
        {stamp ? <span className="text-xs text-white/80">Son güncelleme: {stamp}</span> : null}
      </div>

      <div className="flex flex-col gap-5 p-4 md:p-5">
        {/* PDF / DOCX Yükleme Kutusu */}
        <div className="rounded-lg border border-dashed border-primary/40 bg-slate-50/90 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="flex items-center gap-2 text-sm font-semibold text-primary">
                <FileText size={18} />
                PDF veya Word (.docx) Takvim Yükle
              </p>
              <p className="text-xs text-slate-600">
                Yüklediğiniz belgedeki tüm tarihler otomatik okunur; <strong>Okul Açılışı, Uyum Haftası, Vizeler, Finaller ve Tatiller</strong> öne çıkarılır ve mobilde aranabilir hâle gelir.
              </p>
              {sourceName ? <p className="text-xs font-medium text-slate-500">Yüklü belge: {sourceName}</p> : null}
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                ref={docInputRef}
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={handleDocumentUpload}
              />
              <button
                type="button"
                disabled={parsing}
                onClick={() => docInputRef.current?.click()}
                className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
              >
                <Upload size={16} />
                {parsing ? 'Okunuyor...' : 'PDF / DOCX Seç'}
              </button>

              <input
                ref={imgInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleImageUpload}
              />
              <button
                type="button"
                onClick={() => imgInputRef.current?.click()}
                className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                İsteğe Bağlı Görsel Ekle
              </button>
            </div>
          </div>
        </div>

        {/* Başlık + Kaydet + Özet */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <label className="min-w-[240px] flex-1 text-xs font-semibold text-slate-600">
            Takvim Başlığı
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addRow}
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-secondary px-3 text-sm font-semibold text-primary hover:bg-secondary/15"
            >
              <Plus size={16} /> Satır Ekle
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
            >
              {saving ? 'Kaydediliyor...' : 'Takvimi Kaydet'}
            </button>
          </div>
        </div>

        {error ? (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700" role="alert">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm font-medium text-green-800" role="status">
            {notice}
          </p>
        ) : null}

        {/* Arama ve Kategori Filtreleri */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Takvimde ara (vize, final, uyum, tatil, tarih...)"
              className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {[
              { id: 'all', label: `Tümü (${events.length})` },
              { id: 'featured', label: `Öne Çıkan (${featuredCount})` },
              { id: 'acilis', label: 'Açılış' },
              { id: 'uyum', label: 'Uyum' },
              { id: 'vize', label: 'Vize' },
              { id: 'final', label: 'Final' },
              { id: 'tatil', label: 'Tatil' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`rounded-full px-3 py-1.5 font-semibold transition ${
                  filterMode === tab.id
                    ? 'bg-primary text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Satır Listesi */}
        {visibleEvents.length === 0 ? (
          <p className="rounded-md border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
            {events.length === 0
              ? 'Henüz tarih satırı yok. Yukarıdan PDF/DOCX yükleyin veya "Satır Ekle" ile ekleyin.'
              : 'Arama kriterine uyan tarih bulunamadı.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {visibleEvents.map((ev) => (
              <div
                key={ev.id}
                className={`grid grid-cols-1 items-center gap-2 p-3 md:grid-cols-12 ${
                  ev.featured ? 'bg-amber-50/40' : 'bg-white'
                }`}
              >
                <div className="flex items-center gap-2 md:col-span-5">
                  <button
                    type="button"
                    title={ev.featured ? 'Öne çıkanlardan çıkar' : 'Öne çıkar'}
                    onClick={() => updateRow(ev.id, { featured: !ev.featured })}
                    className={`rounded p-1.5 ${
                      ev.featured ? 'text-amber-500' : 'text-slate-300 hover:text-amber-400'
                    }`}
                  >
                    <Star size={17} fill={ev.featured ? 'currentColor' : 'none'} />
                  </button>
                  <input
                    type="text"
                    value={ev.title}
                    placeholder="Etkinlik / Başlık"
                    onChange={(e) => updateRow(ev.id, { title: e.target.value })}
                    className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-sm font-medium"
                  />
                </div>

                <div className="md:col-span-3">
                  <input
                    type="text"
                    value={ev.dateText}
                    placeholder="Tarih (ör. 21 Eylül 2026)"
                    onChange={(e) => updateRow(ev.id, { dateText: e.target.value })}
                    className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-sm"
                  />
                </div>

                <div className="md:col-span-2">
                  <select
                    value={ev.category || 'diger'}
                    onChange={(e) => updateRow(ev.id, { category: e.target.value })}
                    className="w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold"
                  >
                    {Object.entries(CATEGORY_META).map(([k, v]) => (
                      <option key={k} value={k}>{v.label}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5 md:col-span-2">
                  <select
                    value={ev.term || 'genel'}
                    onChange={(e) => updateRow(ev.id, { term: e.target.value })}
                    className="w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs"
                  >
                    {Object.entries(TERM_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-label="Satırı sil"
                    onClick={() => removeRow(ev.id)}
                    className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {imageData.startsWith('data:image/') ? (
          <div className="space-y-2 rounded-lg border border-slate-200 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">Ekli Takvim Görseli (İsteğe Bağlı)</span>
              <button
                type="button"
                onClick={() => setImageData('')}
                className="text-xs font-semibold text-red-600 hover:underline"
              >
                Görseli Kaldır
              </button>
            </div>
            <img src={imageData} alt="Akademik takvim" className="max-h-64 w-full rounded object-contain" />
          </div>
        ) : null}
      </div>
    </section>
  )
}
