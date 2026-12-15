/*
 * ════════════════════════════════════════════════════════════════════
 *  GİRİŞ VE KAYIT SAYFALARI (Auth.tsx)
 * ════════════════════════════════════════════════════════════════════
 *  Adresler (rotalar, bkz. main.tsx):
 *    /giris  → LoginPage    (giriş yap)
 *    /kayit  → RegisterPage (kayıt ol: öğrenci veya akademisyen)
 *
 *  Bu dosya ne yapıyor? (yukarıdan aşağıya)
 *    1. Gerekli kütüphaneleri ve yardımcıları içe aktarır (import).
 *    2. AndroidAppLink: sunucuda APK varsa "Android uygulamasını indir" bağlantısı gösterir.
 *    3. AuthLayout: iki sayfanın ortak görünümü (solda kurum paneli, sağda form kutusu).
 *    4. useAfterAuth: giriş/kayıt başarılı olunca kullanıcıyı doğru sayfaya yönlendirir.
 *    5. LoginPage: e-posta + şifre ile giriş formu.
 *    6. RegisterPage: Öğrenci / Akademisyen sekmeli kayıt formu (KVKK onayı dahil).
 * ════════════════════════════════════════════════════════════════════
 */

// ── 1. İÇE AKTARMALAR (IMPORT) ──
// React'in hazır fonksiyonları, sayfa yönlendirme (router), sunucuyla konuşan api fonksiyonu,
// oturum (auth) yardımcıları, ortak arayüz parçaları ve ikonlar burada projeye dahil ediliyor.
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, type Cohort, type StaffMember, type User } from "../lib/api";
import { homeFor, useAuth } from "../lib/auth";
import { ErrorBox, Logo, Notice, Spinner } from "../components/ui";
import { Smartphone } from "lucide-react";

// ── 2. ANDROID UYGULAMASI İNDİRME BAĞLANTISI ──
/** Sunucuda yüklü Android uygulaması varsa indirme bağlantısı (öğrenciler APK'yı buradan alır). */
function AndroidAppLink() {
  // 2a. APK bilgisi (sürüm + boyut) bu state'te tutulur; başta boş (null).
  const [apk, setApk] = useState<{ version: string; size: number } | null>(null);
  // 2b. Sayfa açılınca bir kez sunucuya "APK var mı?" diye sorulur. Hata olursa sessizce geçilir.
  useEffect(() => {
    fetch("/api/app/version")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setApk(d?.apk ?? null))
      .catch(() => {});
  }, []);
  // 2c. APK yoksa hiçbir şey gösterme (null = boş).
  if (!apk) return null;
  // 2d. APK varsa: telefon ikonlu, sürüm ve MB cinsinden boyut yazan indirme bağlantısı.
  return (
    <a href="/api/app/apk" className="mt-6 flex min-h-11 items-center gap-3 rounded-md border border-line px-3 py-2 text-sm transition-colors duration-150 hover:bg-brand-50" download>
      <Smartphone className="h-5 w-5 shrink-0 text-brand-700" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-ink">Android uygulamasını indir</span>
        <span className="block text-xs text-muted tabular-nums">
          Sürüm {apk.version} · {(apk.size / 1e6).toFixed(1)} MB
        </span>
      </span>
    </a>
  );
}

// ── 3. ORTAK SAYFA DÜZENİ (AuthLayout) ──
// Giriş ve kayıt sayfaları aynı çerçeveyi kullanır: solda/üstte üniversite paneli, sağda form kutusu.
// title/subtitle sayfanın başlığı, children ise içine konan form.
function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Kurum paneli: geniş ekranda solda, telefonda üstte ince şerit */}
      <aside className="bg-brand-900 text-white lg:flex lg:w-[42%] lg:flex-col lg:justify-between lg:p-12">
        {/* 3a. Logo + "T.C. Ankara Üniversitesi / Nallıhan MYO" yazısı */}
        <div className="flex items-center gap-3 px-5 py-4 lg:p-0">
          <Logo className="h-11 w-11 lg:h-16 lg:w-16" />
          <div className="leading-tight">
            <div className="text-[13px] text-white/70 lg:text-sm">T.C. Ankara Üniversitesi</div>
            <div className="text-[15px] font-semibold lg:text-lg">Nallıhan Meslek Yüksekokulu</div>
          </div>
        </div>
        {/* 3b. Uygulamanın kısa tanıtımı (sadece geniş ekranda görünür: "hidden lg:block") */}
        <div className="hidden lg:block">
          <div className="mb-4 h-0.5 w-10 bg-gold-500" />
          <h2 className="max-w-sm text-3xl leading-tight font-semibold">Burdayım</h2>
          <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-white/75">
            Derslikte yansıtılan kodu telefonunuzla okutun; yoklamanız saniyeler içinde hocanın listesine düşer. Devamsızlık hakkınızı ders programına göre takip edin.
          </p>
        </div>
        <p className="hidden text-xs text-white/50 lg:block">Ankara Üniversitesi Nallıhan MYO · Ders yoklama sistemi</p>
      </aside>
      {/* 3c. Sağ taraf: başlık, alt başlık, sayfanın formu (children) ve APK bağlantısı */}
      <main className="flex flex-1 items-start justify-center bg-white px-5 py-8 sm:items-center sm:py-12 lg:bg-canvas">
        <div className="w-full max-w-[420px] lg:rounded-[10px] lg:border lg:border-line lg:bg-white lg:p-8">
          <h1 className="text-[22px] font-semibold tracking-tight text-brand-900">{title}</h1>
          <p className="mt-1 mb-6 text-[15px] text-muted">{subtitle}</p>
          {children}
          <AndroidAppLink />
        </div>
      </main>
    </div>
  );
}

// ── 4. GİRİŞ/KAYIT SONRASI YÖNLENDİRME (useAfterAuth) ──
// Başarılı giriş veya kayıttan sonra çağrılır: kullanıcıyı hafızaya kaydeder ve yönlendirir.
// Adreste "?next=/..." varsa (ör. QR okutup gelen öğrenci) oraya, yoksa rolüne göre ana sayfasına
// (öğrenci → /ogrenci, hoca → /hoca) gönderir. "/" kontrolü başka sitelere yönlendirmeyi engeller.
function useAfterAuth() {
  const { setUser } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  return (user: User) => {
    setUser(user);
    const next = params.get("next");
    nav(next && next.startsWith("/") ? next : homeFor(user), { replace: true });
  };
}

// ── 5. GİRİŞ SAYFASI (LoginPage) — adres: /giris ──
export function LoginPage() {
  // 5a. Durum (state) değişkenleri: yazılan e-posta ve şifre, hata mesajı,
  // "busy" = istek gönderiliyor mu (buton dönen simge gösterir ve tekrar tıklanamaz).
  const after = useAfterAuth();
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // 5b. Form gönderilince: sayfa yenilenmesini engelle, sunucuya /api/auth/login isteği at.
  // Başarılıysa yönlendir; hata varsa (ör. yanlış şifre) mesajı ekranda göster.
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { user } = await api<{ user: User }>("/api/auth/login", { body: { email, password } });
      after(user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // 5c. Ekrana çizilen kısım (JSX): ortak düzen içinde giriş formu.
  return (
    <AuthLayout title="Giriş yap" subtitle="Üniversite e-postanız ve şifrenizle giriş yapın.">
      {/* 5d. Öğrenci QR kodu okutup giriş yapmadan geldiyse (next=/s/...) uyarı göster */}
      {params.get("next")?.startsWith("/s/") && (
        <Notice tone="warn" className="mb-5">
          Yoklama vermek için önce giriş yapın. Giriş sonrası QR kodu tekrar okutmanız gerekebilir.
        </Notice>
      )}
      {/* 5e. Giriş formu: e-posta ve şifre kutuları, hata kutusu, "Giriş yap" butonu */}
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label">E-posta</label>
          <input className="input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ad.soyad@ogrenci.ankara.edu.tr" />
        </div>
        <div>
          <label className="label">Şifre</label>
          <input className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <ErrorBox error={error} />
        <button className="btn-primary min-h-11 w-full" disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />} Giriş yap
        </button>
      </form>
      {/* 5f. "Kayıt ol" bağlantısı; varsa "next" bilgisini kayıt sayfasına da taşır */}
      <p className="mt-6 text-center text-sm text-muted">
        Hesabın yok mu?{" "}
        <Link to={`/kayit${params.get("next") ? `?next=${encodeURIComponent(params.get("next")!)}` : ""}`} className="font-semibold text-brand-700 hover:underline">
          Kayıt ol
        </Link>
      </p>
    </AuthLayout>
  );
}

// ── 6. KAYIT SAYFASI (RegisterPage) — adres: /kayit ──
export function RegisterPage() {
  // 6a. Durum (state): tüm form alanları tek bir nesnede (form), "instructor" = Akademisyen sekmesi mi,
  // cohorts = bölüm/sınıf listesi, kvkk = onay kutusu işaretli mi, ayrıca hata ve "busy".
  const after = useAfterAuth();
  const [form, setForm] = useState({ fullName: "", email: "", studentNo: "", password: "", inviteCode: "", cohortId: "", instructorLabel: "" });
  const [instructor, setInstructor] = useState(false);
  const [cohorts, setCohorts] = useState<Cohort[] | null>(null);
  const [kvkk, setKvkk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // 6b. Kısa yardımcı: set("email") gibi çağrılınca o alanı, kutuya yazılan değerle günceller.
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  // 6c. Sayfa açılınca bölüm/sınıf listesi sunucudan çekilir (açılır menüyü doldurmak için).
  useEffect(() => {
    api<{ cohorts: Cohort[] }>("/api/auth/cohorts")
      .then((r) => setCohorts(r.cohorts))
      .catch(() => setCohorts([]));
  }, []);

  // 6c-2. Akademisyen sekmesi açılınca yüksekokulun hoca listesi çekilir.
  const [staff, setStaff] = useState<StaffMember[]>([]);
  useEffect(() => {
    if (instructor) api<{ staff: StaffMember[] }>("/api/staff").then((r) => setStaff(r.staff)).catch(() => {});
  }, [instructor]);
  // Hoca listeden adını seçince unvanlı adı ve ders programındaki kısaltması kendiliğinden dolar.
  const pickStaff = (id: string) => {
    const s = staff.find((x) => x.id === id);
    if (s) setForm((f) => ({ ...f, fullName: `${s.title} ${s.name}`.trim(), instructorLabel: s.label }));
  };

  // 6d. Form gönderilince: seçilen sekmeye göre farklı bilgiler gönderilir.
  // Akademisyen → davet kodu + (isteğe bağlı) program kısaltması; Öğrenci → öğrenci no + bölüm/sınıf.
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = instructor
        ? {
            fullName: form.fullName,
            email: form.email,
            password: form.password,
            inviteCode: form.inviteCode,
            instructorLabel: form.instructorLabel.trim() || undefined,
            kvkk,
          }
        : { fullName: form.fullName, email: form.email, password: form.password, studentNo: form.studentNo, cohortId: form.cohortId, kvkk };
      // 6e. Sunucuya kayıt isteği; başarılıysa kullanıcı otomatik giriş yapmış olur ve yönlendirilir.
      const { user } = await api<{ user: User }>("/api/auth/register", { body });
      after(user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // 6f. Ekrana çizilen kısım (JSX): alt başlık seçilen sekmeye göre değişir.
  return (
    <AuthLayout title="Kayıt ol" subtitle={instructor ? "Akademisyen hesabı oluşturun." : "Öğrenci numaranız ve üniversite e-postanızla kayıt olun."}>
      {/* 6g. Hesap türü sekmeleri: "Öğrenci" ve "Akademisyen". Tıklanınca instructor değeri değişir. */}
      <div role="tablist" aria-label="Hesap türü" className="mb-6 grid grid-cols-2 border-b border-line text-sm font-medium">
        {([["Öğrenci", false], ["Akademisyen", true]] as const).map(([label, v]) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={instructor === v}
            onClick={() => setInstructor(v)}
            className={`-mb-px min-h-11 border-b-2 transition-colors duration-150 ${instructor === v ? "border-brand-700 text-brand-700" : "border-transparent text-muted hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="space-y-4">
        {/* 6h. Herkes için ortak alanlar: Ad Soyad ve üniversite e-postası */}
        {instructor && staff.length > 0 && (
          <div>
            <label className="label" htmlFor="staff">Listeden adınızı seçin</label>
            <select id="staff" className="input" value={staff.find((s) => `${s.title} ${s.name}`.trim() === form.fullName)?.id ?? ""} onChange={(e) => pickStaff(e.target.value)}>
              <option value="">— Listede yoksam elle yazacağım —</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>{s.title} {s.name}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-muted">Unvanınız, adınız ve ders programındaki kısaltmanız otomatik dolar.</p>
          </div>
        )}
        <div>
          <label className="label">Ad Soyad</label>
          <input className="input" required value={form.fullName} onChange={set("fullName")} autoComplete="name" />
        </div>
        <div>
          <label className="label">Üniversite e-postası</label>
          <input className="input" type="email" required value={form.email} onChange={set("email")} autoComplete="email" placeholder={instructor ? "ad.soyad@ankara.edu.tr" : "ad.soyad@ogrenci.ankara.edu.tr"} />
        </div>
        {/* 6i. Sekmeye göre değişen alan: Akademisyen → davet kodu, Öğrenci → öğrenci numarası (6–12 rakam) */}
        {instructor ? (
          <div>
            <label className="label">Davet kodu</label>
            <input className="input" required value={form.inviteCode} onChange={set("inviteCode")} />
            <p className="mt-1 text-xs text-muted">Akademisyen hesapları bölüm tarafından verilen davet koduyla açılır.</p>
          </div>
        ) : (
          <div>
            <label className="label">Öğrenci numarası</label>
            <input className="input" required inputMode="numeric" pattern="\d{6,12}" value={form.studentNo} onChange={set("studentNo")} />
          </div>
        )}
        {/* 6j. Sekmeye göre ikinci alan: Akademisyen → ders programı kısaltması (ör. U.T.),
            Öğrenci → bölüm/sınıf seçimi (öğrenci o bölümün derslerine otomatik eklenir) */}
        {instructor ? (
          <div>
            <label className="label">Ders programındaki kısaltmanız (ör. U.T.)</label>
            <input className="input" value={form.instructorLabel} onChange={set("instructorLabel")} maxLength={20} placeholder="U.T." />
            <p className="mt-1 text-xs text-muted">İsteğe bağlı. Ders programında bu kısaltmayla geçen dersleriniz hesabınıza otomatik bağlanır.</p>
          </div>
        ) : (
          <div>
            <label className="label">Bölüm / Sınıf</label>
            <select className="input" required value={form.cohortId} onChange={set("cohortId")} disabled={!cohorts}>
              <option value="">{cohorts ? "— Seçin —" : "Yükleniyor…"}</option>
              {cohorts?.map((c) => (
                <option key={c.id} value={c.id}>{c.program} — {c.year}. sınıf</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-muted">Bölümünüzün ders programındaki derslere otomatik eklenirsiniz.</p>
          </div>
        )}
        {/* 6k. Şifre (en az 8 karakter) */}
        <div>
          <label className="label">Şifre</label>
          <input className="input" type="password" required minLength={8} value={form.password} onChange={set("password")} autoComplete="new-password" />
          <p className="mt-1 text-xs text-muted">En az 8 karakter.</p>
        </div>
        {/* 6l. KVKK onay kutusu: kişisel veri (konum, cihaz) işlenmesine izin; işaretlenmeden kayıt olunamaz */}
        <label className="flex items-start gap-2.5 text-sm text-muted">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-700" checked={kvkk} onChange={(e) => setKvkk(e.target.checked)} required />
          <span>
            <Link to="/kvkk" target="_blank" className="font-semibold text-brand-700 hover:underline">KVKK Aydınlatma Metni</Link>'ni okudum; yoklama sırasında konum ve cihaz bilgimin işlenmesini kabul ediyorum.
          </span>
        </label>
        {/* 6m. Hata kutusu ve "Kayıt ol" butonu (istek sürerken dönen simge gösterir) */}
        <ErrorBox error={error} />
        <button className="btn-primary min-h-11 w-full" disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />} Kayıt ol
        </button>
      </form>
      {/* 6n. Zaten hesabı olanlar için "Giriş yap" bağlantısı */}
      <p className="mt-6 text-center text-sm text-muted">
        Zaten hesabın var mı?{" "}
        <Link to="/giris" className="font-semibold text-brand-700 hover:underline">Giriş yap</Link>
      </p>
    </AuthLayout>
  );
}
