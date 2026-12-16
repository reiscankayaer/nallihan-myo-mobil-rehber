/*
================================================================================
DOSYA: admin/src/components/PageHeader.jsx
NE YAPAR?
  Her yönetim sayfasının üst satırıdır: sayfa başlığı, isteğe bağlı kayıt
  sayısı, kısa açıklama ve sağda sayfanın düğmeleri (ör. "Yeni Duyuru").
  Dar ekranda düğmeler başlığın altına iner.
================================================================================
*/
export default function PageHeader({ title, count, description, children }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold text-primary">{title}</h1>
          {count ? (
            <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {count}
            </span>
          ) : null}
        </div>
        {description ? <div className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">{description}</div> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2 sm:justify-end">{children}</div> : null}
    </div>
  )
}
