/*
MİMARİ AÇIKLAMA
AccordionSection, yönetim sayfalarının ortak kapalı başlığıdır.
Kapalıyken tek satır görünür: başlık, isteğe bağlı rozet ve ok.
Başlık basılınca alttaki form açılır. Sayfa ilk açıldığında
defaultOpen false olduğu için formlar üst üste yığılmaz.

NASIL ÇALIŞIR?
Açıklık bu bileşenin state'idir. Gövde, ızgara satırı 0fr ile 1fr
arasında geçer. Bu geçiş yüksekliği ölçmeden akar. Ok, açıkken
döner. Düğme type=button olduğu için içteki formu göndermez.
*/
import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

export default function AccordionSection({ title, badge, subtitle, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <h2 className="text-base">
        <button
          type="button"
          className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <span className="font-semibold text-primary">{title}</span>
            {badge ? (
              <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-semibold text-primary">{badge}</span>
            ) : null}
            {subtitle ? <span className="truncate text-sm font-normal text-slate-600">{subtitle}</span> : null}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`size-5 shrink-0 text-secondary transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </h2>
      <div className={`grid transition-[grid-template-rows] duration-200 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden">
          <div className="border-t border-slate-100 px-4 py-4">{children}</div>
        </div>
      </div>
    </section>
  )
}
