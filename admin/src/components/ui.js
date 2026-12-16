/*
================================================================================
DOSYA: admin/src/components/ui.js
NE YAPAR?
  Panel sayfalarının ortak Tailwind sınıflarıdır. Alan, etiket, kart ve düğme
  görünümü tek yerden gelir; sayfalar aynı boşluk ve renk dilini kullanır.
  Renkler tailwind.config.js içindeki primary (lacivert) ve secondary (altın)
  değerleridir. Bu dosya bileşen değil, yalnızca sınıf sabitleri dışa aktarır.
================================================================================
*/

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2'

export const FIELD =
  'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:bg-slate-100 disabled:text-slate-500'

export const TEXTAREA =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15'

export const LABEL = 'flex flex-col gap-1.5 text-sm font-medium text-slate-700'

export const HINT = 'text-xs font-normal leading-relaxed text-slate-500'

export const CARD = 'rounded-xl border border-slate-200 bg-white'

export const SUBTLE_BOX = 'rounded-lg border border-slate-200 bg-slate-50 p-4'

export const BTN_PRIMARY = `inline-flex min-h-10 max-w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-center text-sm font-semibold text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS}`

export const BTN_SECONDARY = `inline-flex min-h-10 max-w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS}`

export const BTN_SMALL = `inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS}`

// Gizli dosya girdisini saran etiket: klavye odağı içteki girdideyken halka görünür.
export const FILE_BUTTON = `${BTN_SMALL} focus-within:ring-2 focus-within:ring-secondary focus-within:ring-offset-2`

export const BTN_DANGER = `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50 ${FOCUS}`

export const BTN_DANGER_ARMED = `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-red-700 bg-red-700 px-3 text-xs font-semibold text-white hover:bg-red-800 ${FOCUS}`

export const CHIP = 'inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700'

export const CHIP_ACCENT = 'inline-flex items-center rounded-md bg-secondary/15 px-2 py-0.5 text-xs font-semibold text-primary'

export function filterButton(active) {
  return `inline-flex h-9 items-center rounded-full border px-3.5 text-xs font-semibold ${FOCUS} ${
    active ? 'border-primary bg-primary text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
  }`
}

export function visibilityButton(visible) {
  return `inline-flex h-9 shrink-0 items-center rounded-lg border px-3 text-xs font-semibold ${FOCUS} ${
    visible
      ? 'border-green-200 bg-green-50 text-green-800 hover:bg-green-100'
      : 'border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200'
  }`
}
