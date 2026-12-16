/*
================================================================================
DOSYA: admin/src/pages/AkademikTakvim.jsx
NE YAPAR?
  Akademik Takvim sayfasıdır. PDF veya Word (.docx) takvim yüklenince
  parseAcademicCalendarFile tarihleri satırlara ayırır. Satırlar sayfada
  doğrudan düzenlenir ve "Takvimi Kaydet" ile tek belge olarak yazılır; bu
  yüzden ekleme penceresi kullanılmaz. İsteğe bağlı takvim görseli 600 KB
  altına sıkıştırılır.

VERİ AKIŞI:
  - 'academicCalendar/current' belgesi onSnapshot ile dinlenir.
  - Kaydet, boş satırları atıp belgeyi setDoc ile baştan yazar.
================================================================================
*/
import { useEffect, useMemo, useRef, useState } from 'react'
import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import { FileText, Plus, Search, Star, Trash2, Upload } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import StatusMessage from '../components/StatusMessage.jsx'
import {
  BTN_DANGER,
  BTN_PRIMARY,
  BTN_SECONDARY,
  BTN_SMALL,
  CARD,
  FIELD,
  LABEL,
  filterButton,
} from '../components/ui.js'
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
const ROW_FIELD =
  'h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15'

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
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <PageHeader
        title="Akademik Takvim"
        count={stamp ? `Son güncelleme: ${stamp}` : ''}
        description="PDF veya Word takvimi yükleyin; tarihler satırlara ayrılır. Satırları kontrol edip tek seferde kaydedin."
      >
        <button type="button" disabled={saving} onClick={handleSave} className={BTN_PRIMARY}>
          {saving ? 'Kaydediliyor...' : 'Takvimi Kaydet'}
        </button>
      </PageHeader>

      <StatusMessage tone="error">{error}</StatusMessage>
      <StatusMessage tone="success">{notice}</StatusMessage>

      {/* PDF / DOCX Yükleme ve Başlık */}
      <section className={`${CARD} flex flex-col gap-5 p-5`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <h2 className="flex items-center gap-2 text-base font-semibold text-primary">
              <FileText size={18} aria-hidden="true" />
              PDF veya Word (.docx) takvim yükle
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Belgedeki tüm tarihler otomatik okunur; okul açılışı, uyum haftası, vizeler, finaller ve tatiller öne çıkarılır ve mobilde aranabilir hâle gelir.
            </p>
            {sourceName ? <p className="text-xs font-medium text-slate-500">Yüklü belge: {sourceName}</p> : null}
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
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
              className={BTN_SECONDARY}
            >
              <Upload size={16} aria-hidden="true" />
              {parsing ? 'Okunuyor...' : 'PDF / DOCX Seç'}
            </button>

            <input
              ref={imgInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleImageUpload}
            />
            <button type="button" onClick={() => imgInputRef.current?.click()} className={BTN_SECONDARY}>
              İsteğe Bağlı Görsel Ekle
            </button>
          </div>
        </div>

        <label className={LABEL}>
          Takvim başlığı
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={FIELD} />
        </label>
      </section>

      {/* Satır Listesi */}
      <section className={`${CARD} flex flex-col gap-4 p-5`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-primary">Tarih satırları</h2>
          <button type="button" onClick={addRow} className={BTN_SMALL}>
            <Plus size={14} aria-hidden="true" /> Satır Ekle
          </button>
        </div>

        {/* Arama ve Kategori Filtreleri */}
        <div className="flex flex-col gap-3">
          <div className="relative">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              aria-label="Takvimde ara"
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Takvimde ara (vize, final, uyum, tatil, tarih...)"
              className={`${FIELD} pl-9`}
            />
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Kategoriye göre süz">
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
                aria-pressed={filterMode === tab.id}
                onClick={() => setFilterMode(tab.id)}
                className={filterButton(filterMode === tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visibleEvents.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            {events.length === 0
              ? 'Henüz tarih satırı yok. Yukarıdan PDF/DOCX yükleyin veya "Satır Ekle" ile ekleyin.'
              : 'Arama kriterine uyan tarih bulunamadı.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200">
            {visibleEvents.map((ev) => (
              <div
                key={ev.id}
                className={`grid grid-cols-1 items-center gap-2 p-3 md:grid-cols-12 ${
                  ev.featured ? 'bg-secondary/5' : 'bg-white'
                }`}
              >
                <div className="flex items-center gap-2 md:col-span-5">
                  <button
                    type="button"
                    title={ev.featured ? 'Öne çıkanlardan çıkar' : 'Öne çıkar'}
                    aria-label={ev.featured ? 'Öne çıkanlardan çıkar' : 'Öne çıkar'}
                    aria-pressed={Boolean(ev.featured)}
                    onClick={() => updateRow(ev.id, { featured: !ev.featured })}
                    className={`rounded p-1.5 ${
                      ev.featured ? 'text-secondary' : 'text-slate-300 hover:text-secondary'
                    }`}
                  >
                    <Star size={17} fill={ev.featured ? 'currentColor' : 'none'} />
                  </button>
                  <input
                    type="text"
                    value={ev.title}
                    aria-label="Etkinlik başlığı"
                    placeholder="Etkinlik / Başlık"
                    onChange={(e) => updateRow(ev.id, { title: e.target.value })}
                    className={`${ROW_FIELD} text-sm font-medium`}
                  />
                </div>

                <div className="md:col-span-3">
                  <input
                    type="text"
                    value={ev.dateText}
                    aria-label="Tarih"
                    placeholder="Tarih (ör. 21 Eylül 2026)"
                    onChange={(e) => updateRow(ev.id, { dateText: e.target.value })}
                    className={`${ROW_FIELD} text-sm`}
                  />
                </div>

                <div className="md:col-span-2">
                  <select
                    value={ev.category || 'diger'}
                    aria-label="Kategori"
                    onChange={(e) => updateRow(ev.id, { category: e.target.value })}
                    className={`${ROW_FIELD} text-xs font-semibold`}
                  >
                    {Object.entries(CATEGORY_META).map(([k, v]) => (
                      <option key={k} value={k}>{v.label}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5 md:col-span-2">
                  <select
                    value={ev.term || 'genel'}
                    aria-label="Dönem"
                    onChange={(e) => updateRow(ev.id, { term: e.target.value })}
                    className={`${ROW_FIELD} text-xs`}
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
      </section>

      {imageData.startsWith('data:image/') ? (
        <section className={`${CARD} space-y-3 p-5`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-700">Ekli takvim görseli (isteğe bağlı)</h2>
            <button type="button" onClick={() => setImageData('')} className={BTN_DANGER}>
              Görseli Kaldır
            </button>
          </div>
          <img src={imageData} alt="Akademik takvim" className="max-h-64 w-full rounded object-contain" />
        </section>
      ) : null}
    </div>
  )
}
