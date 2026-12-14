/*
MİMARİ AÇIKLAMA
Login, yönetim panelinin kurumsal giriş kapısıdır. AdminLayout dışındadır.
Masaüstünde iki sütunlu (sol kurumsal Ankara Üniversitesi kimliği, sağ
giriş formu), mobilde tek sütunlu yerleşim kullanır. Oturum açıldıktan
sonra getIdTokenResult(true) ile güncel admin claim'i doğrulanır.

GÜVENLİK NOTU
Bu sayfadaki claim kontrolü yalnızca arayüz katmanında hızlı geri bildirim
sağlar; asıl yazma koruması sunucu tarafında firestore.rules içindedir.
Şifre yalnızca form state'inde tutulur, konsola veya yerel depoya yazılmaz.
Ham Firebase hata kodları ekrana basılmaz.
*/
import { useState } from 'react'
import { signInWithEmailAndPassword, signOut } from 'firebase/auth'
import {
  AlertCircle,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Radio,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import { auth } from '../firebase.js'
import { useAuth } from '../context/auth-state.js'

const MOBILE_WEB_URL = 'https://nallihan-myo-mobil-rehber-mobile.vercel.app'

const HIGHLIGHTS = [
  {
    icon: Radio,
    title: 'Anlık Mobil Senkronizasyon',
    desc: 'Duyuru, yemekhane, sefer saatleri ve akademik takvim değişiklikleri öğrenci uygulamasına saniyeler içinde yansır.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Tek Merkezden İçerik Yönetimi',
    desc: 'Excel menü aktarımı, PDF/Word akademik takvim ayrıştırma ve afişten OCR saat tarama araçları dahildir.',
  },
  {
    icon: ShieldCheck,
    title: 'Rol Tabanlı Yetkili Erişim',
    desc: 'Yalnızca yönetici yetkisi (custom claim) tanımlı okul personeli veritabanında değişiklik yapabilir.',
  },
]

function loginErrorMessage(code) {
  if (code === 'auth/invalid-email') return 'E-posta adresi geçersiz.'
  if (code === 'auth/too-many-requests') return 'Çok fazla deneme yapıldı. Bir süre sonra yeniden deneyin.'
  if (code === 'auth/network-request-failed') return 'Bağlantı kurulamadı. İnternetinizi kontrol edip yeniden deneyin.'
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'E-posta veya şifre hatalı.'
  }
  return 'Giriş tamamlanamadı.'
}

export default function Login() {
  const navigate = useNavigate()
  const { currentUser, ready, authError, clearAuthError } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!ready) {
    return (
      <div className="grid min-h-screen place-items-center bg-primary px-4 text-white" role="status">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/95 p-2 shadow-lg ring-2 ring-secondary/70">
            <img src="/ankara-logo.png" alt="Ankara Üniversitesi" className="h-full w-full object-contain" />
          </div>
          <p className="text-sm font-medium tracking-wide text-white/90">Oturum kontrol ediliyor...</p>
        </div>
      </div>
    )
  }

  if (currentUser) {
    return <Navigate to="/" replace />
  }

  function handleEmailChange(event) {
    setEmail(event.target.value)
    if (error) setError('')
    if (authError) clearAuthError?.()
  }

  function handlePasswordChange(event) {
    setPassword(event.target.value)
    if (error) setError('')
    if (authError) clearAuthError?.()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    clearAuthError?.()
    setSubmitting(true)
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password)
      const tokenResult = await credential.user.getIdTokenResult(true)
      if (tokenResult?.claims?.admin !== true) {
        await signOut(auth)
        setError('Bu hesabın yönetim paneline erişim yetkisi yok.')
        return
      }
      navigate('/', { replace: true })
    } catch (err) {
      setError(loginErrorMessage(err?.code))
    } finally {
      setSubmitting(false)
    }
  }

  const visibleError = error || authError

  return (
    <main className="min-h-screen bg-slate-100 lg:grid lg:grid-cols-12">
      {/* Sol Kurumsal Ankara Üniversitesi Tanıtım Alanı */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0B1733] via-primary to-[#193064] px-6 py-8 text-white lg:col-span-7 lg:px-14 lg:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -bottom-24 h-[28rem] w-[28rem] select-none opacity-[0.08]"
        >
          <img src="/ankara-logo.png" alt="" className="h-full w-full object-contain brightness-0 invert" />
        </div>

        <div className="relative z-10">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white p-2 shadow-xl ring-2 ring-secondary/80 lg:h-20 lg:w-20">
              <img
                src="/ankara-logo.png"
                alt="Ankara Üniversitesi Logosu"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <p className="text-xs font-bold tracking-[0.18em] text-secondary uppercase">
                T.C. Ankara Üniversitesi
              </p>
              <h1 className="mt-0.5 text-xl font-bold tracking-tight text-white lg:text-2xl">
                Nallıhan Meslek Yüksekokulu
              </h1>
              <p className="text-xs text-slate-300 lg:text-sm">
                Mobil Rehber İçerik Yönetim Sistemi
              </p>
            </div>
          </div>

          <div className="mt-6 h-px w-full bg-gradient-to-r from-secondary/80 via-secondary/25 to-transparent" />

          <div className="mt-7 hidden space-y-5 lg:block">
            <p className="max-w-xl text-sm leading-relaxed text-slate-200">
              Kampüs duyuruları, aylık yemekhane listesi, EGO 677 &amp; ÖTA 577-3 sefer saatleri,
              yurt rehberi, akademik takvim ve okul kadrosunu tek panelden güncelleyin.
            </p>

            <div className="grid gap-3.5 pt-2">
              {HIGHLIGHTS.map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-xs"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary/20 text-secondary">
                      <Icon size={18} />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-white">{item.title}</h2>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-300">{item.desc}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-8 hidden items-center justify-between border-t border-white/10 pt-5 text-xs text-slate-300 lg:flex">
          <span>Ankara Üniversitesi Nallıhan MYO • Kurumsal Yönetim Portalı</span>
          <a
            href={MOBILE_WEB_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-secondary hover:text-secondary/80"
          >
            Öğrenci Web Rehberini Aç
            <ExternalLink size={13} />
          </a>
        </div>
      </section>

      {/* Sağ Yönetici Giriş Kartı */}
      <section className="flex items-center justify-center px-4 py-8 sm:px-6 lg:col-span-5 lg:px-10">
        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl shadow-primary/5">
          <div className="h-1.5 bg-gradient-to-r from-primary via-secondary to-primary" />

          <form className="flex flex-col gap-5 p-6 sm:p-8" onSubmit={handleSubmit}>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-3 py-1 text-xs font-semibold text-primary ring-1 ring-primary/15">
                <ShieldCheck size={14} className="text-secondary" />
                Yetkili Personel Girişi
              </span>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-primary">
                Yönetim Paneline Giriş
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Kurumsal yönetici e-postanız ve şifrenizle oturum açın.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
                Kurumsal E-posta
                <div className="relative">
                  <Mail
                    size={17}
                    className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="email"
                    name="email"
                    autoComplete="username"
                    placeholder="admin@nallihan.edu.tr"
                    required
                    value={email}
                    onChange={handleEmailChange}
                    className="h-11 w-full rounded-lg border border-slate-300 bg-slate-50/60 pr-3 pl-10 text-sm font-normal text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none focus:ring-2 focus:ring-secondary/40"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
                Şifre
                <div className="relative">
                  <Lock
                    size={17}
                    className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    required
                    value={password}
                    onChange={handlePasswordChange}
                    className="h-11 w-full rounded-lg border border-slate-300 bg-slate-50/60 pr-11 pl-10 text-sm font-normal text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none focus:ring-2 focus:ring-secondary/40"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </label>
            </div>

            {visibleError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700"
              >
                <AlertCircle size={17} className="mt-0.5 shrink-0" />
                <span>{visibleError}</span>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="h-11 w-full rounded-lg bg-primary text-sm font-semibold text-white shadow-sm transition hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:opacity-60"
            >
              {submitting ? 'Yetki doğrulanıyor...' : 'Giriş Yap'}
            </button>

            <div className="border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
              <p>
                Bu ekran yalnızca yetkili Nallıhan MYO personeli içindir. Hesap veya yetki
                tanımlaması için yüksekokul yönetimiyle iletişime geçin.
              </p>
              <a
                href={MOBILE_WEB_URL}
                target="_blank"
                rel="noreferrer"
                className="mt-2.5 inline-flex items-center gap-1 font-semibold text-primary hover:text-secondary lg:hidden"
              >
                Öğrenci Web Rehberini Aç
                <ExternalLink size={13} />
              </a>
            </div>
          </form>
        </div>
      </section>
    </main>
  )
}
