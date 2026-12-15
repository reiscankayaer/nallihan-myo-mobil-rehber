/*
 * ════════════════════════════════════════════════════════════════════
 *  HOCA ANA SAYFASI — "DERSLERİM" (Courses.tsx)
 * ════════════════════════════════════════════════════════════════════
 *  Adres (rota, bkz. main.tsx): /hoca   (sadece "instructor" = akademisyen rolü girebilir)
 *
 *  Bu sayfa ne yapıyor? (yukarıdan aşağıya)
 *    1. Sayfa başlığı "Derslerim" + "Dosya yükle" ve "Yeni ders" butonları.
 *    2. "Yeni ders" tıklanırsa açılan ders oluşturma formu (NewCourseForm).
 *    3. "Bugünkü derslerim": bugün ders programında olan dersler, saat sırasıyla;
 *       her satırda tek tıkla "Yoklamayı başlat" butonu (TodayList).
 *    4. "Tüm derslerim": hocanın bütün dersleri kart kart; karta tıklayınca ders detayına gidilir.
 * ════════════════════════════════════════════════════════════════════
 */

// ── 1. İÇE AKTARMALAR (IMPORT) ──
// React fonksiyonları, sayfa yönlendirme, ikonlar, ortak arayüz parçaları ve sunucu (api) yardımcıları.
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CalendarDays, Clock, Play, Plus, Upload, X } from "lucide-react";
import { AppShell, Badge, Empty, ErrorBox, LiveDot, Loading, PageHeader, Spinner } from "../../components/ui";
import { api, fmtBlock, isoWeekday, type ScheduleBlock } from "../../lib/api";

// ── 2. VERİ TİPİ: Listedeki bir dersin sunucudan gelen bilgileri ──
// TypeScript'e "bir ders nesnesinde hangi alanlar var" bilgisini verir (yazım hatalarını yakalar).
// Önemli alanlar: absenceLimitPct = devamsızlık sınırı (%), enrollmentCount = öğrenci sayısı,
// sessionCount = yapılmış yoklama sayısı, activeSessionId = şu an açık yoklama (yoksa null),
// schedule = haftalık ders programı blokları, nowBlock = şu an dersin saatiyse o blok.
export type CourseListItem = {
  id: string;
  code: string;
  name: string;
  term: string;
  absenceLimitPct: number;
  totalHours: number;
  weeklyHours: number | null;
  instructorLabel: string | null;
  enrollmentCount: number;
  sessionCount: number;
  activeSessionId: string | null;
  schedule: ScheduleBlock[];
  cohorts: string[];
  nowBlock: ScheduleBlock | null;
};

// ── 3. KÜÇÜK YARDIMCI BİLEŞEN: Bölüm başlığı ──
// "Bugünkü derslerim", "Tüm derslerim" gibi küçük, büyük harfli gri başlıkları çizer.
function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 text-xs font-semibold tracking-wide text-muted uppercase">{children}</h2>;
}

// ── 4. ANA SAYFA BİLEŞENİ (InstructorHome) — adres: /hoca ──
export function InstructorHome() {
  // 4a. Durum (state): ders listesi (null = henüz yükleniyor), hata mesajı, yeni ders formu açık mı.
  const [courses, setCourses] = useState<CourseListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);

  // 4b. Veri yükleme: sunucudan hocanın derslerini çeker. Sayfa açılınca bir kez çalışır;
  // yeni ders eklenince tekrar çağrılır (liste güncellensin diye).
  const load = () =>
    api<{ courses: CourseListItem[] }>("/api/courses")
      .then((r) => setCourses(r.courses))
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  // 4c. Bugünün dersleri: bugünün haftanın kaçıncı günü olduğu bulunur, tüm derslerin programından
  // bugüne düşen bloklar seçilir ve başlangıç saatine göre sıralanır.
  const today = isoWeekday();
  const todays = (courses ?? [])
    .flatMap((c) => c.schedule.filter((b) => b.dayOfWeek === today).map((b) => ({ course: c, block: b })))
    .sort((a, b) => a.block.startTime.localeCompare(b.block.startTime));

  // 4d. Ekrana çizilen kısım (JSX)
  return (
    <AppShell>
      {/* 4e. Sayfa başlığı ve sağ üstteki butonlar: "Dosya yükle" (Excel yükleme sayfası) ve "Yeni ders" (formu aç/kapat) */}
      <PageHeader
        eyebrow="Akademisyen"
        title="Derslerim"
        description="Ders seçin, yoklama başlatın, raporları indirin."
        actions={
          <>
            <Link to="/hoca/yukle" className="btn-secondary min-h-11 sm:min-h-10">
              <Upload className="h-4 w-4" aria-hidden />
              Dosya yükle
            </Link>
            <button className="btn-primary min-h-11 sm:min-h-10" aria-expanded={showNew} onClick={() => setShowNew((s) => !s)}>
              {showNew ? <X className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
              Yeni ders
            </button>
          </>
        }
      />
      {/* 4f. Yeni ders formu (açıksa). Ders oluşunca form kapanır ve liste yeniden yüklenir. */}
      {showNew && <NewCourseForm onCreated={() => { setShowNew(false); load(); }} />}
      {/* 4g. Hata varsa kırmızı hata kutusu */}
      {error && <div className="mb-6"><ErrorBox error={error} /></div>}
      {/* 4h. Bugün dersi varsa "Bugünkü derslerim" listesi */}
      {courses && todays.length > 0 && <TodayList items={todays} onError={setError} />}
      {/* 4i. Ders listesi: yükleniyorsa dönen simge, hiç ders yoksa boş mesaj, varsa kartlar */}
      {!courses ? (
        <Loading />
      ) : courses.length === 0 ? (
        <Empty>Henüz dersiniz yok. "Yeni ders" ile ekleyin.</Empty>
      ) : (
        <section>
          {todays.length > 0 && <SectionTitle>Tüm derslerim</SectionTitle>}
          <div className="grid gap-4 sm:grid-cols-2">
            {courses.map((c) => {
              // 4j. Şu an dersin saatiyse ve yoklama henüz açılmadıysa kartın kenarı vurgulanır.
              const highlight = c.nowBlock && !c.activeSessionId;
              return (
                // 4k. Ders kartı: tıklanınca /hoca/ders/<id> (ders detay sayfası) açılır.
                <Link
                  key={c.id}
                  to={`/hoca/ders/${c.id}`}
                  className={`card group block transition-colors duration-150 ${highlight ? "border-brand-600 hover:border-brand-700" : "hover:border-brand-200"}`}
                >
                  {/* 4l. Kartın üstü: ders kodu, adı, dönemi, bölüm/sınıflar; sağda "Canlı" veya "Şimdi ders saati" rozeti */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-brand-700">{c.code}</div>
                      <div className="mt-0.5 text-lg font-semibold text-brand-900 transition-colors duration-150 group-hover:text-brand-700">{c.name}</div>
                      <div className="text-[13px] text-muted">{c.term}</div>
                      {c.cohorts.length > 0 && <div className="mt-0.5 text-[13px] text-muted">{c.cohorts.join(" · ")}</div>}
                    </div>
                    {c.activeSessionId ? (
                      <LiveDot />
                    ) : c.nowBlock ? (
                      <Badge tone="info" icon={Clock}>Şimdi ders saati</Badge>
                    ) : null}
                  </div>
                  {/* 4m. Haftalık ders programı (gün + saat); bugünün satırı koyu yazılır */}
                  {c.schedule.length > 0 && (
                    <ul className="mt-3 space-y-1 text-[13px] text-muted">
                      {c.schedule.map((b, i) => (
                        <li key={i} className={`flex items-center gap-2 tabular-nums ${b.dayOfWeek === today ? "font-medium text-ink" : ""}`}>
                          <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
                          {fmtBlock(b)}
                        </li>
                      ))}
                    </ul>
                  )}
                  {/* 4n. Kartın altı: öğrenci sayısı, oturum sayısı, haftalık saat ve devamsızlık sınırı (%) */}
                  <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-3 text-sm text-muted tabular-nums">
                    <div><dt className="sr-only">Öğrenci</dt><dd><b className="font-semibold text-ink">{c.enrollmentCount}</b> öğrenci</dd></div>
                    <div><dt className="sr-only">Oturum</dt><dd><b className="font-semibold text-ink">{c.sessionCount}</b> oturum</dd></div>
                    {c.weeklyHours != null && <div><dt className="sr-only">Haftalık saat</dt><dd>Haftada <b className="font-semibold text-ink">{c.weeklyHours}</b> saat</dd></div>}
                    <div><dt className="sr-only">Devamsızlık sınırı</dt><dd>Sınır <b className="font-semibold text-ink">%{c.absenceLimitPct}</b></dd></div>
                  </dl>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </AppShell>
  );
}

// ── 5. "BUGÜNKÜ DERSLERİM" LİSTESİ (TodayList) ──
// Bugünün derslerini saat sırasıyla gösterir; her satırdan tek tıkla yoklama başlatılabilir.
function TodayList({ items, onError }: { items: { course: CourseListItem; block: ScheduleBlock }[]; onError: (e: string) => void }) {
  // 5a. nav = sayfa değiştirme fonksiyonu; busy = hangi dersin yoklaması şu an başlatılıyor.
  const nav = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);

  // 5b. Yoklamayı başlat: sunucuda yeni oturum (/api/sessions) açılır, ardından QR ekranına
  // (/hoca/oturum/<id>) gidilir. Hata olursa ana sayfadaki hata kutusunda gösterilir.
  // Şu anki blok için sunucu derslik/saati ders programından alır; bugünün başka bir bloğu
  // (ör. ders saati geçmişse) için o bloğun değerlerini açıkça gönderiyoruz, yoksa sunucu 1 saate düşer.
  async function start(courseId: string, block: ScheduleBlock, isNow: boolean) {
    setBusy(courseId);
    try {
      const body = isNow ? { courseId } : { courseId, classroomId: block.classroomId, hours: block.hours };
      const r = await api<{ session: { id: string } }>("/api/sessions", { body });
      nav(`/hoca/oturum/${r.session.id}`);
    } catch (err) {
      onError((err as Error).message);
      setBusy(null);
    }
  }

  // 5c. Ekrana çizilen kısım: başlık + her ders bloğu için bir satır
  return (
    <section className="mb-8">
      <SectionTitle>Bugünkü derslerim</SectionTitle>
      <div className="card divide-y divide-line p-0">
        {items.map(({ course: c, block: b }, i) => {
          // 5d. Bu satır şu anki ders saati mi? (gün ve başlangıç saati eşleşiyorsa evet → satır renklenir)
          const isNow = !!c.nowBlock && c.nowBlock.dayOfWeek === b.dayOfWeek && c.nowBlock.startTime === b.startTime;
          return (
            <div key={`${c.id}-${i}`} className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${isNow ? "bg-brand-50" : ""}`}>
              {/* 5e. Sol taraf: saat aralığı, ders kodu/adı (tıklanınca ders detayı), derslik ve saat sayısı */}
              <div className="flex min-w-0 items-start gap-4 sm:items-center">
                <div className="w-24 shrink-0 text-sm font-semibold text-brand-900 tabular-nums">
                  {b.startTime}–{b.endTime}
                </div>
                <div className="min-w-0">
                  <Link to={`/hoca/ders/${c.id}`} className="font-semibold text-brand-900 transition-colors duration-150 hover:text-brand-700">
                    <span className="text-xs font-semibold text-brand-700">{c.code}</span> {c.name}
                  </Link>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                    <span>
                      {b.classroom ?? "Derslik belirtilmemiş"} · <span className="tabular-nums">{b.hours}</span> saat
                    </span>
                    {isNow && !c.activeSessionId && <Badge tone="info" icon={Clock}>Şimdi ders saati</Badge>}
                  </div>
                </div>
              </div>
              {/* 5f. Sağ taraf: yoklama zaten açıksa "Yoklama açık" (QR ekranına dön), değilse "Yoklamayı başlat" butonu */}
              {c.activeSessionId ? (
                <Link to={`/hoca/oturum/${c.activeSessionId}`} className="btn-success btn-sm max-sm:min-h-11 max-sm:w-full">
                  Yoklama açık
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              ) : (
                <button
                  className={`${isNow ? "btn-primary" : "btn-secondary"} btn-sm max-sm:min-h-11 max-sm:w-full`}
                  disabled={busy !== null}
                  onClick={() => start(c.id, b, isNow)}
                >
                  {busy === c.id ? <Spinner className="h-3.5 w-3.5" /> : <Play className="h-4 w-4" aria-hidden />} Yoklamayı başlat
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ── 6. YENİ DERS FORMU (NewCourseForm) ──
// Hoca elle yeni ders ekler: kod, ad, dönem, toplam saat ve devamsızlık sınırı (%).
function NewCourseForm({ onCreated }: { onCreated: () => void }) {
  // 6a. Form alanları (bazıları varsayılan değerle dolu: dönem, 42 saat, %30 sınır) ve hata mesajı.
  const [form, setForm] = useState({ code: "", name: "", term: "2026-2027 Güz", totalHours: "42", absenceLimitPct: "30" });
  const [error, setError] = useState<string | null>(null);
  // 6b. set("code") gibi çağrılınca o alanı kutuya yazılan değerle günceller.
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });
  // 6c. Gönderilince sunucuya /api/courses isteği atılır; başarılıysa üst bileşene haber verilir (onCreated).
  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await api("/api/courses", { body: form });
      onCreated();
    } catch (err) {
      setError((err as Error).message);
    }
  }
  // 6d. Ekrana çizilen form: 6 sütunlu ızgara içinde etiketli giriş kutuları ve "Dersi oluştur" butonu.
  return (
    <form onSubmit={submit} className="card mb-6 grid gap-4 sm:grid-cols-6">
      <h2 className="text-lg font-semibold text-brand-900 sm:col-span-6">Yeni ders</h2>
      {/* 6e. Ders kodu ve ders adı */}
      <div className="sm:col-span-2">
        <label className="label" htmlFor="nc-code">Ders kodu</label>
        <input id="nc-code" className="input" required value={form.code} onChange={set("code")} placeholder="BLM3011" />
      </div>
      <div className="sm:col-span-4">
        <label className="label" htmlFor="nc-name">Ders adı</label>
        <input id="nc-name" className="input" required value={form.name} onChange={set("name")} />
      </div>
      {/* 6f. Dönem, toplam ders saati ve devamsızlık sınırı (%) */}
      <div className="sm:col-span-2">
        <label className="label" htmlFor="nc-term">Dönem</label>
        <input id="nc-term" className="input" required value={form.term} onChange={set("term")} />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="nc-hours">Toplam ders saati</label>
        <input id="nc-hours" className="input tabular-nums" type="number" min={1} value={form.totalHours} onChange={set("totalHours")} />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="nc-limit">Devamsızlık sınırı (%)</label>
        <input id="nc-limit" className="input tabular-nums" type="number" min={0} max={100} value={form.absenceLimitPct} onChange={set("absenceLimitPct")} />
      </div>
      {/* 6g. Hata varsa hata kutusu, en altta "Dersi oluştur" butonu */}
      {error && (
        <div className="sm:col-span-6">
          <ErrorBox error={error} />
        </div>
      )}
      <div className="flex justify-end sm:col-span-6">
        <button className="btn-primary min-h-11 w-full sm:min-h-10 sm:w-auto">Dersi oluştur</button>
      </div>
    </form>
  );
}
