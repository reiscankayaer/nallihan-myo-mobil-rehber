/*
================================================================================
DOSYA: admin/src/components/PhotoPicker.jsx
NE YAPAR?
  Bilgisayardan fotoğraf seçtirir (çoklu). Her fotoğraf tarayıcıda en uzun
  kenarı 1000 px olacak şekilde JPEG'e sıkıştırılır ve data URL olarak
  döner. Firestore'un 1 MB belge sınırını aşmamak için toplam boyut ~850 KB
  ile sınırlıdır. İlk fotoğraf kapaktır; "Kapak yap" ve "Sil" düğmeleri vardır.
================================================================================
*/
import { useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { FILE_BUTTON, HINT, SUBTLE_BOX } from './ui.js'

const MAX_TOTAL = 850000
const MAX_SIDE = 1000

async function compressImage(file) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height, 1))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  let dataUrl = canvas.toDataURL('image/jpeg', 0.72)
  if (dataUrl.length > 200000) dataUrl = canvas.toDataURL('image/jpeg', 0.55)
  return dataUrl
}

function totalPhotoSize(list) {
  return list.reduce((sum, item) => sum + (typeof item === 'string' ? item.length : 0), 0)
}

export default function PhotoPicker({ photos, onChange, onError, hint }) {
  const [busy, setBusy] = useState(false)

  async function handleFiles(event) {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    setBusy(true)
    onError('')
    try {
      const next = [...photos]
      for (const file of files) {
        const dataUrl = await compressImage(file)
        if (totalPhotoSize([...next, dataUrl]) > MAX_TOTAL) {
          onError('Kayıt boyutu sınırına ulaşıldı; en fazla 5-6 fotoğraf eklenebilir.')
          break
        }
        next.push(dataUrl)
      }
      onChange(next)
    } catch {
      onError('Görsel işlenemedi; JPG, PNG veya WebP formatında bir dosya seçin.')
    } finally {
      setBusy(false)
    }
  }

  function removeAt(idx) {
    onChange(photos.filter((_, i) => i !== idx))
  }

  function makeCover(idx) {
    if (idx === 0) return
    const next = [...photos]
    const [picked] = next.splice(idx, 1)
    next.unshift(picked)
    onChange(next)
  }

  return (
    <div className={`${SUBTLE_BOX} flex flex-col gap-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800">Fotoğraflar ({photos.length})</p>
          <p className={HINT}>{hint || 'İlk fotoğraf kapak olarak görünür.'}</p>
        </div>
        <label className={FILE_BUTTON}>
          <ImagePlus size={14} aria-hidden="true" />
          {busy ? 'Yükleniyor...' : 'Bilgisayardan fotoğraf seç'}
          <input
            type="file"
            multiple
            accept="image/png, image/jpeg, image/webp"
            className="sr-only"
            disabled={busy}
            onChange={handleFiles}
          />
        </label>
      </div>

      {photos.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((src, idx) => (
            <div key={`${idx}-${src.slice(-24)}`} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <img src={src} alt={`Fotoğraf ${idx + 1}`} className="h-24 w-full object-cover" />
              <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                {idx === 0 ? (
                  <span className="text-[11px] font-semibold text-primary">Kapak</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => makeCover(idx)}
                    className="rounded px-1 text-[11px] font-semibold text-slate-600 hover:text-primary hover:underline"
                  >
                    Kapak yap
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => removeAt(idx)}
                  className="rounded px-1 text-[11px] font-semibold text-red-700 hover:underline"
                >
                  Sil
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
