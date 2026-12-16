/*
================================================================================
DOSYA: admin/src/components/RecordCard.jsx
NE YAPAR?
  Liste sayfalarındaki tek kaydın kartıdır. Solda isteğe bağlı küçük görsel,
  başlık, rozetler ve tek satırlık özet; sağda "Düzenle" / "Sil" gibi işlem
  düğmeleri durur. Dar ekranda düğmeler alt satıra iner. Kart veri yazmaz;
  düğmeler sayfadan gelir. children, kartın altına düşen hata yazısı içindir.
================================================================================
*/
export default function RecordCard({ title, badges, meta, thumbnail, actions, children }) {
  return (
    <li className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          {thumbnail}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className="min-w-0 break-words text-sm font-semibold text-slate-900">{title}</h3>
              {badges}
            </div>
            {meta ? <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">{meta}</p> : null}
          </div>
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </li>
  )
}
