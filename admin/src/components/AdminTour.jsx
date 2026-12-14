import { useEffect, useLayoutEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react'

const STORAGE_KEY = 'nmyo_admin_tour_seen'

const STEPS = [
  {
    target: 'nav-dashboard',
    title: 'Dashboard (Genel Özet)',
    body: 'Buraya basınca panelin özet ekranı açılır. Aktif duyurular, yemekhane ve sistem durumunu tek bakışta görebilirsiniz.',
  },
  {
    target: 'nav-duyurular',
    title: 'Duyurular',
    body: 'Okul içi acil veya önemli duyuruları buradan ekleyip düzenleyebilirsiniz. Kaydedilen duyuru mobil uygulamaya anında düşer.',
  },
  {
    target: 'nav-yemekhane',
    title: 'Yemekhane Menüsü',
    body: 'Aylık yemek listesini Excel/metin olarak yükleyip öğrenci ve personel yemek ücretlerini buradan güncelleyebilirsiniz.',
  },
  {
    target: 'nav-yurtlar',
    title: 'Yurtlar ve Pansiyonlar',
    body: 'KYK yurtları, kız lojmanı ve pansiyonların telefon, adres, fotoğraf ve konaklama bilgilerini bu bölümden yönetebilirsiniz.',
  },
  {
    target: 'nav-ulasim',
    title: 'Ulaşım ve Fiyatlar',
    body: 'EGO 677 ve ÖTA 577-3 sefer saatlerini afişten/PDF’ten tarayıp yükleyebilir, güncel bilet fiyatlarını değiştirebilirsiniz.',
  },
  {
    target: 'nav-gezilecek',
    title: 'Gezilecek Yerler',
    body: 'Nallıhan tanıtım görsellerini, Kuş Cenneti ve tarihi noktaların açıklamaları ile harita konumlarını buradan güncelleyebilirsiniz.',
  },
  {
    target: 'nav-bolumler',
    title: 'Bölümler',
    body: 'Yüksekokul programlarını, ÖSYM kodlarını, laboratuvar olanaklarını ve mezuniyet bilgilerini bu sayfadan düzenleyebilirsiniz.',
  },
  {
    target: 'nav-takvim',
    title: 'Akademik Takvim (PDF / Word)',
    body: 'Resmi PDF veya Word takvimi yüklediğinizde okul açılışı, uyum haftası, vizeler, finaller ve tatiller otomatik ayrıştırılıp mobilde aranabilir olur.',
  },
  {
    target: 'nav-yonetim',
    title: 'Okul Yönetimi ve Kadro',
    body: 'Müdür, müdür yardımcıları, akademik personel ve idari birimlerin dahili telefon ile e-posta bilgilerini buradan yönetebilirsiniz.',
  },
  {
    target: 'nav-ayarlar',
    title: 'Ayarlar',
    body: 'Okul santral telefonu, resmi iletişim bağlantıları ve genel uygulama ayarlarını bu bölümden güncelleyebilirsiniz.',
  },
  {
    target: 'header-tour',
    title: 'Rehber Turu Her Zaman Elinizin Altında',
    body: 'İhtiyaç duyduğunuzda sağ üstteki bu düğmeye basarak tanıtım baloncuklarını yeniden başlatabilirsiniz.',
  },
]

export function hasSeenAdminTour() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export function markAdminTourSeen() {
  try {
    window.localStorage.setItem(STORAGE_KEY, 'true')
  } catch {}
}

export default function AdminTour({ open, onClose, onEnsureMenu }) {
  const [stepIdx, setStepIdx] = useState(0)
  const [rect, setRect] = useState(null)

  const step = STEPS[stepIdx]
  const isLast = stepIdx === STEPS.length - 1

  useEffect(() => {
    if (open) setStepIdx(0)
  }, [open])

  useEffect(() => {
    if (!open || !step) return
    const needsSidebar = step.target.startsWith('nav-')
    onEnsureMenu?.(needsSidebar)
  }, [open, step, onEnsureMenu])

  useLayoutEffect(() => {
    if (!open || !step) return undefined

    const measure = () => {
      const el = document.querySelector(`[data-tour="${step.target}"]`)
      if (!el) {
        setRect(null)
        return
      }
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      const r = el.getBoundingClientRect()
      setRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
        right: r.right,
        bottom: r.bottom,
      })
    }

    const timer = window.setTimeout(measure, 120)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [open, stepIdx, step])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') handleFinish()
      else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        if (isLast) handleFinish()
        else setStepIdx((i) => Math.min(STEPS.length - 1, i + 1))
      } else if (e.key === 'ArrowLeft') {
        setStepIdx((i) => Math.max(0, i - 1))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, isLast])

  function handleFinish() {
    markAdminTourSeen()
    onEnsureMenu?.(false)
    onClose?.()
  }

  if (!open || !step) return null

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const cardW = Math.min(340, vw - 24)
  const pad = 6

  // Baloncuğu vurgulu öğenin sağına (veya sığmazsa altına) hizala
  let bubbleLeft = Math.round((vw - cardW) / 2)
  let bubbleTop = Math.round(vh / 2 - 100)
  let arrowSide = 'none'

  if (rect) {
    const canPlaceRight = rect.right + 20 + cardW <= vw - 12
    if (canPlaceRight && step.target.startsWith('nav-')) {
      bubbleLeft = Math.round(rect.right + 18)
      bubbleTop = Math.max(16, Math.min(vh - 230, Math.round(rect.top - 16)))
      arrowSide = 'left'
    } else {
      bubbleLeft = Math.max(12, Math.min(vw - cardW - 12, Math.round(rect.left + rect.width / 2 - cardW / 2)))
      const belowTop = Math.round(rect.bottom + 16)
      if (belowTop + 210 <= vh - 12) {
        bubbleTop = belowTop
        arrowSide = 'top'
      } else {
        bubbleTop = Math.max(16, Math.round(rect.top - 210))
        arrowSide = 'bottom'
      }
    }
  }

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Panel rehber turu">
      {/* Tıklamaları yakalayan perde */}
      <div className="fixed inset-0" onClick={handleFinish} />

      {/* Spot ışığı çerçevesi (çevresini karartır) */}
      {rect ? (
        <div
          className="pointer-events-none fixed rounded-lg border-2 border-secondary transition-all duration-200"
          style={{
            top: rect.top - pad,
            left: rect.left - pad,
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
            boxShadow: '0 0 0 9999px rgba(7, 16, 36, 0.62), 0 0 0 4px rgba(192, 160, 88, 0.35)',
          }}
        />
      ) : (
        <div className="pointer-events-none fixed inset-0 bg-slate-950/60" />
      )}

      {/* Konuşma Baloncuğu */}
      <div
        style={{ top: bubbleTop, left: bubbleLeft, width: cardW }}
        className="fixed rounded-xl border-2 border-secondary bg-white p-4 shadow-2xl transition-all duration-200"
      >
        {arrowSide === 'left' ? (
          <div className="absolute -left-2.5 top-6 h-4 w-4 rotate-45 border-b-2 border-l-2 border-secondary bg-white" />
        ) : null}
        {arrowSide === 'top' ? (
          <div className="absolute -top-2.5 right-10 h-4 w-4 rotate-45 border-l-2 border-t-2 border-secondary bg-white" />
        ) : null}

        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
            <Sparkles size={12} className="text-secondary" />
            Adım {stepIdx + 1} / {STEPS.length}
          </span>
          <button
            type="button"
            aria-label="Turu kapat"
            onClick={handleFinish}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={16} />
          </button>
        </div>

        <h2 className="mt-2 text-base font-bold text-primary">{step.title}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{step.body}</p>

        {/* İlerleme noktaları */}
        <div className="mt-3 flex items-center gap-1">
          {STEPS.map((s, idx) => (
            <span
              key={s.target}
              className={`h-1.5 rounded-full transition-all ${
                idx === stepIdx ? 'w-5 bg-secondary' : 'w-1.5 bg-slate-200'
              }`}
            />
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleFinish}
            className="text-xs font-semibold text-slate-500 hover:text-primary"
          >
            Turu Geç
          </button>

          <div className="flex items-center gap-2">
            {stepIdx > 0 ? (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <ChevronLeft size={14} /> Geri
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => {
                if (isLast) handleFinish()
                else setStepIdx((i) => Math.min(STEPS.length - 1, i + 1))
              }}
              className="inline-flex h-9 items-center gap-1 rounded-md bg-primary px-3.5 text-xs font-semibold text-white hover:bg-primary/90"
            >
              {isLast ? 'Tamamla' : 'İleri'}
              {!isLast ? <ChevronRight size={14} /> : null}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
