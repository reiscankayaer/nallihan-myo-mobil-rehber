/*
================================================================================
DOSYA: admin/src/components/StatusMessage.jsx
NE YAPAR?
  Başarı, bilgi ve hata yazılarının tek görünümüdür. Başarı ve bilgi
  role="status", hata role="alert" ile ekran okuyucuya bildirilir. Metin
  boşsa hiçbir şey çizilmez.
================================================================================
*/
const TONES = {
  success: 'border-green-200 bg-green-50 text-green-800',
  info: 'border-slate-200 bg-white text-slate-700',
  error: 'border-red-200 bg-red-50 text-red-700',
}

export default function StatusMessage({ tone = 'success', children }) {
  if (!children) return null
  return (
    <p
      className={`rounded-lg border px-3 py-2 text-sm font-medium ${TONES[tone] || TONES.info}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      {children}
    </p>
  )
}
