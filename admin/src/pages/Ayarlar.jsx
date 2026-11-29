/*
MİMARİ AÇIKLAMA
Ayarlar, /ayarlar adresindedir. İki kart vardır. Biri e-posta
hesabının şifresini değiştirir. Diğeri sürüm ve yüksekokulun
yayımlanmış iletişimini gösterir. Çıkış hâlâ üst çubuktadır.

GÜVENLİK NOTU
Yeni şifre yazılmadan önce mevcut şifre ile oturum tazelenir.
Şifre state'te durur, konsola ve Firestore'a yazılmaz. Başarıdan
sonra alanlar boşalır. Ham Firebase metni ekrana basılmaz. Yanlış
mevcut şifre ile bilinmeyen hesap aynı ayrıntıyı vermez.

STATE YÖNETİMİ
Mevcut şifre, yeni şifre, hata ve meşgul hali bu dosyanın
useState'idir. Oturumdaki kişi useAuth ile okunur. Şifre değişince
currentUser nesnesi yenilenir. Menü durumu burada tutulmaz.
*/
import { useState } from 'react'
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth'
import { useAuth } from '../context/auth-state.js'

const FIELD =
  'h-11 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500'

function passwordError(code) {
  if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') return 'Mevcut şifre hatalı.'
  if (code === 'auth/weak-password') return 'Yeni şifre en az 6 karakter olmalıdır.'
  if (code === 'auth/too-many-requests') return 'Çok fazla deneme yapıldı. Bir süre sonra yeniden deneyin.'
  if (code === 'auth/requires-recent-login') return 'Oturum tazelenemedi. Çıkış yapıp yeniden girin.'
  return 'Şifre güncellenemedi.'
}

export default function Ayarlar() {
  const { currentUser } = useAuth()
  const [currentPassword, setCurrentPassword] = useState('')
  const [nextPassword, setNextPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const usesPassword = currentUser?.providerData?.some((item) => item.providerId === 'password')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!currentUser?.email || !usesPassword) {
      setError('Bu hesapta e-posta şifresi yok.')
      return
    }
    if (nextPassword.length < 6) {
      setError('Yeni şifre en az 6 karakter olmalıdır.')
      return
    }
    if (nextPassword === currentPassword) {
      setError('Yeni şifre mevcut şifreden farklı olmalıdır.')
      return
    }
    setSaving(true)
    try {
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword)
      await reauthenticateWithCredential(currentUser, credential)
      await updatePassword(currentUser, nextPassword)
      setCurrentPassword('')
      setNextPassword('')
      setNotice('Şifre güncellendi')
    } catch (err) {
      setError(passwordError(err?.code))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid max-w-xl gap-4">
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <h1 className="bg-primary px-4 py-3 text-base font-semibold text-white">Şifre değiştir</h1>
        <form className="flex flex-col gap-4 p-4" onSubmit={handleSubmit}>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Mevcut şifre
            <input
              className={FIELD}
              type="password"
              name="current-password"
              autoComplete="current-password"
              value={currentPassword}
              required
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Yeni şifre
            <input
              className={FIELD}
              type="password"
              name="new-password"
              autoComplete="new-password"
              value={nextPassword}
              required
              minLength={6}
              onChange={(event) => setNextPassword(event.target.value)}
            />
          </label>
          {error ? (
            <p className="text-sm font-medium text-red-700" role="alert">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm font-medium text-green-800" role="status">
              {notice}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={saving}
            className="h-11 rounded-md bg-primary text-sm font-semibold text-white hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
          >
            {saving ? 'Kaydediliyor' : 'Şifreyi güncelle'}
          </button>
        </form>
      </section>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <h2 className="border-b-2 border-secondary bg-primary px-4 py-3 text-base font-semibold text-white">
          Sistem bilgileri
        </h2>
        <dl className="flex flex-col gap-3 p-4 text-sm">
          <div>
            <dt className="font-semibold text-primary">Sürüm</dt>
            <dd className="text-slate-700">v1.0.0</dd>
          </div>
          <div>
            <dt className="font-semibold text-primary">Yüksekokul e-posta</dt>
            <dd>
              <a className="text-primary underline" href="mailto:nmyo@ankara.edu.tr">
                nmyo@ankara.edu.tr
              </a>
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-primary">Santral</dt>
            <dd className="text-slate-700">0312 785 60 60</dd>
          </div>
        </dl>
      </section>
    </div>
  )
}
