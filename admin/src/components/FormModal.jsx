/*
================================================================================
DOSYA: admin/src/components/FormModal.jsx
NE YAPAR?
  Panelin tek ortak ekleme/düzenleme penceresidir. Ekranın ortasında açılır;
  arkada yarı saydam bir perde durur. Başlık üstte, form alanları kayan
  gövdede, "Vazgeç" ve kaydet düğmesi her zaman görünen alt şeritte yer alır.

ERİŞİLEBİLİRLİK:
  - role="dialog" ve aria-modal kullanılır; başlık aria-labelledby ile bağlanır.
  - Açılınca odak gövdedeki ilk görünür alana geçer, kapanınca pencereyi açan
    düğmeye döner. Tab tuşu pencerenin içinde döner.
  - Escape ve sağ üstteki kapat düğmesi pencereyi kapatır. Perdeye basmak
    yalnızca form değişmemişse kapatır. Kayıt sürerken hiçbir yol kapatmaz.
  - Açıkken sayfanın kendisi kaymaz (body overflow gizlenir).

KULLANIM:
  onSubmit, formun gönderim olayını alır; preventDefault sayfada yapılır.
  Bu bileşen veri yazmaz, yalnızca görünümü ve kapanma kurallarını yönetir.
================================================================================
*/
import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { BTN_PRIMARY, BTN_SECONDARY } from './ui.js'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'

function focusableIn(container) {
  if (!container) return []
  return Array.from(container.querySelectorAll(FOCUSABLE)).filter((el) => el.getClientRects().length > 0)
}

export default function FormModal({
  open,
  title,
  description,
  onClose,
  onSubmit,
  submitLabel = 'Kaydet',
  savingLabel = 'Kaydediliyor...',
  saving = false,
  dirty = false,
  footerStart = null,
  children,
}) {
  const titleId = useId()
  const descriptionId = useId()
  const panelRef = useRef(null)
  const bodyRef = useRef(null)
  const pressStartedOnScrim = useRef(false)
  const onCloseRef = useRef(onClose)
  const savingRef = useRef(saving)

  useEffect(() => {
    onCloseRef.current = onClose
    savingRef.current = saving
  })

  useEffect(() => {
    if (!open) return undefined

    const previousFocus = document.activeElement
    const { overflow, paddingRight } = document.body.style
    const scrollbar = window.innerWidth - document.documentElement.clientWidth
    document.body.style.overflow = 'hidden'
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`

    const first = focusableIn(bodyRef.current)[0]
    ;(first || panelRef.current)?.focus({ preventScroll: true })

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        if (!savingRef.current) onCloseRef.current?.()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusableIn(panelRef.current)
      if (items.length === 0) {
        event.preventDefault()
        panelRef.current?.focus()
        return
      }
      const firstItem = items[0]
      const lastItem = items[items.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === firstItem || !panelRef.current?.contains(active))) {
        event.preventDefault()
        lastItem.focus()
      } else if (!event.shiftKey && (active === lastItem || !panelRef.current?.contains(active))) {
        event.preventDefault()
        firstItem.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      document.body.style.overflow = overflow
      document.body.style.paddingRight = paddingRight
      if (previousFocus instanceof HTMLElement && document.contains(previousFocus)) {
        previousFocus.focus({ preventScroll: true })
      }
    }
  }, [open])

  if (!open) return null

  function requestClose() {
    if (!saving) onClose?.()
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-6"
      onMouseDown={(event) => {
        pressStartedOnScrim.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        const fromScrim = pressStartedOnScrim.current && event.target === event.currentTarget
        pressStartedOnScrim.current = false
        if (fromScrim && !dirty && !saving) onClose?.()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl focus:outline-none sm:max-h-[calc(100dvh-3rem)]"
      >
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
            <div className="min-w-0">
              <h2 id={titleId} className="text-lg font-semibold text-primary">
                {title}
              </h2>
              {description ? (
                <p id={descriptionId} className="mt-0.5 text-sm text-slate-600">
                  {description}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              aria-label="Pencereyi kapat"
              disabled={saving}
              onClick={requestClose}
              className="-mr-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary disabled:opacity-50"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
            <div className="flex flex-col gap-5">{children}</div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
            {footerStart ? <div className="mr-auto">{footerStart}</div> : null}
            <button type="button" className={BTN_SECONDARY} disabled={saving} onClick={requestClose}>
              Vazgeç
            </button>
            <button type="submit" className={BTN_PRIMARY} disabled={saving}>
              {saving ? savingLabel : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
