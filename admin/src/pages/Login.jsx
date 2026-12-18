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
  ArrowRight,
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
    title: 'Anlık Yayın ve Senkronizasyon',
    desc: 'Panelde yapılan güncellemeler öğrenci mobil ve web uygulamasına anında yansır.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Merkezi İçerik Yönetimi',
    desc: 'Duyuru, yemekhane, ulaşım, akademik takvim ve kurumsal bilgileri düzenli biçimde yönetin.',
  },
  {
    icon: ShieldCheck,
    title: 'Yetkili Erişim Güvenliği',
    desc: 'Veri güncelleme işlemleri yalnızca tanımlı yönetici hesaplarıyla gerçekleştirilir.',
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
      <div className="relative grid min-h-screen place-items-center overflow-hidden bg-[#0E1C3D] px-4 text-white" role="status">
        <LoginRings />
        <div className="relative flex flex-col items-center gap-4">
          <img
            src="/ankara-logo.png?v=3"
            alt="Ankara Üniversitesi"
            className="h-16 w-16 rounded-full bg-white object-contain p-0.5 shadow-lg"
          />
          <p className="text-sm font-medium tracking-wide text-white/80">Oturum kontrol ediliyor...</p>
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
      {/* Sol: kurumsal tanıtım alanı, arkada yavaş dönen altın halkalar */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-[#0E1C3D] px-6 py-8 text-white lg:col-span-7 lg:px-14 lg:py-12">
        <LoginRings />

        <div className="login-rise relative z-10">
          <div className="flex items-center gap-4">
            <img
              src="/ankara-logo.png?v=3"
              alt="Ankara Üniversitesi Logosu"
              className="h-16 w-16 shrink-0 rounded-full bg-white object-contain p-0.5 shadow-[0_8px_24px_rgba(0,0,0,0.35)] ring-1 ring-secondary/60 lg:h-20 lg:w-20"
            />
            <div>
              <p className="text-xs font-bold tracking-[0.18em] text-[#DFC88A] uppercase">
                T.C. Ankara Üniversitesi
              </p>
              <h1 className="mt-0.5 text-xl font-bold tracking-tight text-white lg:text-2xl">
                Nallıhan Meslek Yüksekokulu
              </h1>
              <p className="text-xs text-slate-300 lg:text-sm">Mobil Rehber İçerik Yönetim Sistemi</p>
            </div>
          </div>

          <div className="mt-6 h-px w-full bg-gradient-to-r from-[#DFC88A]/80 via-[#DFC88A]/25 to-transparent" />

          <div className="mt-7 hidden space-y-5 lg:block">
            <p className="max-w-xl text-sm leading-relaxed text-slate-200">
              Yüksekokulun tüm öğrenci bilgilendirme ve kampüs rehberi içeriklerini tek merkezden
              güvenli biçimde yönetin.
            </p>

            <div className="grid gap-3.5 pt-2">
              {HIGHLIGHTS.map((item, i) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.title}
                    className="login-rise flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/[0.05] p-4 backdrop-blur-xs"
                    style={{ animationDelay: `${160 + i * 90}ms` }}
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#DFC88A]/15 text-[#DFC88A]">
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
            className="inline-flex items-center gap-1.5 font-semibold text-[#DFC88A] hover:text-[#EBD9A8]"
          >
            Öğrenci Web Rehberini Aç
            <ExternalLink size={13} />
          </a>
        </div>
      </section>

      {/* Sağ: yönetici giriş kartı */}
      <section className="flex items-center justify-center px-4 py-8 sm:px-6 lg:col-span-5 lg:px-10">
        <div className="login-rise login-rise-late w-full max-w-md overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl shadow-primary/5">
          <div className="h-1.5 bg-gradient-to-r from-primary via-secondary to-primary" />

          <form className="flex flex-col gap-5 p-6 sm:p-8" onSubmit={handleSubmit}>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-3 py-1 text-xs font-semibold text-primary ring-1 ring-primary/15">
                <ShieldCheck size={14} className="text-secondary" />
                Yetkili Personel Girişi
              </span>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-primary">Yönetim Paneline Giriş</h2>
              <p className="mt-1 text-sm text-slate-600">
                Kurumsal yönetici e-postanız ve şifrenizle oturum açın.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
                Kurumsal E-posta
                <div className="relative">
                  <Mail
                    size={16}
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
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-10 text-[15px] font-normal text-slate-900 transition placeholder:text-slate-400 focus:border-primary/60 focus:bg-white focus:outline-none focus:ring-4 focus:ring-primary/10"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
                Şifre
                <div className="relative">
                  <Lock
                    size={16}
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
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pr-11 pl-10 text-[15px] font-normal text-slate-900 transition placeholder:text-slate-400 focus:border-primary/60 focus:bg-white focus:outline-none focus:ring-4 focus:ring-primary/10"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>
            </div>

            {visibleError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700"
              >
                <AlertCircle size={17} className="mt-0.5 shrink-0" />
                <span>{visibleError}</span>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-[15px] font-semibold text-white shadow-[0_8px_20px_rgba(18,35,74,0.25)] transition hover:bg-[#1A3166] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:opacity-60"
            >
              {submitting ? 'Yetki doğrulanıyor...' : 'Giriş Yap'}
              {submitting ? null : (
                <ArrowRight size={17} className="transition group-hover:translate-x-0.5" />
              )}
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

/*
  Arka plandaki ince altın halkalar (mobil uygulamanın tanıtım ekranındaki gibi).
  İki katman farklı hızlarda ve yönlerde çok yavaş döner; "hareketi azalt"
  açıksa durur (bkz. index.css). Yalnızca süs; ekran okuyuculardan gizlidir.
*/
function LoginRings() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
      <div className="absolute top-1/2 left-1/2 h-[60rem] w-[60rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(40,70,140,0.55)_0%,rgba(14,28,61,0)_60%)]" />
      <svg
        viewBox="0 0 1000 1000"
        className="login-spin absolute top-1/2 left-1/2 h-[150vmax] w-[150vmax] -translate-x-1/2 -translate-y-1/2"
      >
        <g fill="none" stroke="rgba(223,200,138,0.22)" strokeWidth="1">
          <circle cx="300" cy="620" r="260" />
          <circle cx="720" cy="340" r="220" stroke="rgba(223,200,138,0.13)" />
          <circle cx="560" cy="800" r="340" />
          <circle cx="160" cy="280" r="200" stroke="rgba(223,200,138,0.13)" />
        </g>
      </svg>
      <svg
        viewBox="0 0 1000 1000"
        className="login-spin-reverse absolute top-1/2 left-1/2 h-[120vmax] w-[120vmax] -translate-x-1/2 -translate-y-1/2"
      >
        <g fill="none" stroke="rgba(223,200,138,0.2)" strokeWidth="1">
          <circle cx="500" cy="500" r="360" strokeDasharray="1.5 11" strokeLinecap="round" strokeWidth="1.6" />
          <circle cx="820" cy="700" r="280" stroke="rgba(223,200,138,0.12)" />
          <circle cx="400" cy="180" r="300" />
        </g>
      </svg>
    </div>
  )
}
