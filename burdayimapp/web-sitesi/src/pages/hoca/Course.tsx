/*
 * ════════════════════════════════════════════════════════════════════
 *  DERS DETAY SAYFASI (Course.tsx)
 * ════════════════════════════════════════════════════════════════════
 *  Adres (rota, bkz. main.tsx): /hoca/ders/:id   (:id = dersin kimliği; sadece akademisyen girebilir)
 *
 *  Bu sayfa ne yapıyor? (yukarıdan aşağıya)
 *    1. Başlık: "← Derslerim" geri bağlantısı, ders kodu/dönemi, ders adı, öğrenci ve oturum sayısı,
 *       devamsızlık hakkı hesabı, haftalık program rozetleri ve "Excel rapor" indirme butonu.
 *    2. Yoklama kutusu: açık yoklama varsa "QR ekranına dön"; yoksa derslik + ders saati seçip
 *       "Yoklamayı başlat" formu.
 *    3. Üç sekme:
 *       - Öğrenciler: her öğrencinin oturum kareleri, devamsızlık saati ve risk durumu.
 *       - Oturumlar: geçmiş yoklama oturumlarının listesi.
 *       - Öğrenci ekle / Excel: toplu (Excel/CSV) veya tek tek öğrenci ekleme (ImportPanel).
 * ════════════════════════════════════════════════════════════════════
 */

// ── 1. İÇE AKTARMALAR (IMPORT) ──
// React fonksiyonları, sayfa yönlendirme (adresteki :id'yi okumak dahil), ikonlar,
// ortak arayüz parçaları ve sunucu (api) + tarih/saat biçimlendirme yardımcıları.
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ArrowRight, CalendarDays, ChevronRight, Download, Play, Upload, UserPlus } from "lucide-react";
import { AppShell, Empty, ErrorBox, LiveDot, Loading, Notice, PageHeader, RiskBadge, Spinner } from "../../components/ui";
import { api, fmtBlock, fmtDateTime, hasCoords, isoWeekday, type Classroom, type RecordStatus, type ScheduleBlock } from "../../lib/api";

// ── 2. VERİ TİPİ: Sunucudan gelen ders özeti (Overview) ──
// Üç parçadan oluşur:
//   course   → dersin bilgileri (kod, ad, dönem, saatler, devamsızlık sınırı, program)
//   roster   → öğrenci listesi (her öğrencinin devamsızlık saati, sınırı, risk durumu, oturum durumları)
//   sessions → yapılan yoklama oturumları (başlangıç/bitiş, saat, katılım sayısı, derslik)
type Overview = {
  course: {
    id: string;
    code: string;
    name: string;
    term: string;
    absenceLimitPct: number;
    totalHours: number;
    weeklyHours: number | null;
    instructorLabel: string | null;
    schedule: ScheduleBlock[];
    cohorts: string[];
    nowBlock: ScheduleBlock | null;
  };
  // 2a. risk: "ok" = sorun yok, "warning" = sınıra yaklaştı, "failed" = devamsızlıktan kaldı.
  // statuses: her oturum kimliği için öğrencinin durumu (katıldı, manuel, mazeretli…) ya da null (yok).
  roster: {
    enrollmentId: string;
    studentNo: string;
    fullName: string;
    registered: boolean;
    heldHours: number;
    absentHours: number;
    limitHours: number;
    pending: number;
    risk: "ok" | "warning" | "failed";
    statuses: Record<string, RecordStatus | null>;
  }[];
  sessions: { id: string; startedAt: string; endedAt: string | null; hours: number; recordCount: number; classroom: Classroom | null }[];
};

// ── 3. SABİTLER: Oturum karelerinin renkleri ve yazıları ──
// Her yoklama durumu için [renk sınıfı, Türkçe açıklama] çifti. Öğrenciler tablosundaki küçük
// kareler bu renklerle boyanır; NONE_CELL = o oturumda kaydı yok (gelmedi).
/** Oturum hücresi: renk + başlık metni (renk tek başına anlam taşımaz; altta açıklama var). */
const CELL: Record<RecordStatus, [string, string]> = {
  present: ["bg-ok", "Katıldı"],
  manual: ["bg-brand-600", "Manuel"],
  excused: ["bg-muted", "Mazeretli"],
  flagged: ["bg-gold-500", "Şüpheli"],
  rejected: ["bg-bad", "Reddedildi"],
};
const NONE_CELL: [string, string] = ["bg-line", "Yok"];

/** Telefonda küçük butonlar da 44px dokunma hedefi olsun. */
const TOUCH = "max-sm:min-h-11";

// ── 4. YARDIMCI BİLEŞEN: Bir öğrencinin oturum kareleri (SessionCells) ──
// Her bitmiş oturum için bir renkli kare çizer; üzerine gelince "tarih: durum" yazısı görünür.
function SessionCells({ sessions, statuses }: { sessions: Overview["sessions"]; statuses: Record<string, RecordStatus | null> }) {
  if (sessions.length === 0) return <span className="text-xs text-muted">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {sessions.map((s) => {
        const st = statuses[s.id];
        const [cls, label] = st ? CELL[st] : NONE_CELL;
        const text = `${fmtDateTime(s.startedAt)}: ${label}`;
        return <span key={s.id} role="img" aria-label={text} title={text} className={`h-3.5 w-3.5 rounded-sm ${cls}`} />;
      })}
    </div>
  );
}

// ── 5. YARDIMCI BİLEŞEN: Renk açıklaması (CellLegend) ──
// Tablonun altında "yeşil = Katıldı, sarı = Şüpheli …" gibi renklerin anlamını gösterir.
function CellLegend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-line px-4 py-3 text-xs text-muted">
      {[...Object.values(CELL), NONE_CELL].map(([cls, label]) => (
        <span key={label} className="inline-flex items-center gap-1.5">
          <span className={`h-3 w-3 rounded-sm ${cls}`} aria-hidden />
          {label}
        </span>
      ))}
    </div>
  );
}

// ── 6. ANA SAYFA BİLEŞENİ (CoursePage) — adres: /hoca/ders/:id ──
export function CoursePage() {
  // 6a. Durum (state): adresteki ders kimliği (id), ders özeti (data), derslik listesi, hata,
  // açık sekme (tab), yoklama başlatma formunun seçimleri (start) ve "busy" (istek sürüyor mu).
  const { id } = useParams();
  const nav = useNavigate();
  const [data, setData] = useState<Overview | null>(null);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"roster" | "sessions" | "import">("roster");
  const [start, setStart] = useState({ classroomId: "", hours: "3" });
  const [busy, setBusy] = useState(false);

  // 6b. Veri yükleme: ders özeti ve derslikler aynı anda (Promise.all) sunucudan çekilir.
  // load() ayrıca öğrenci eklendikten sonra listeyi yenilemek için kullanılır.
  const load = () => api<Overview>(`/api/courses/${id}`).then(setData).catch((e) => setError(e.message));
  useEffect(() => {
    Promise.all([api<Overview>(`/api/courses/${id}`), api<{ classrooms: Classroom[] }>("/api/classrooms")])
      .then(([d, r]) => {
        setData(d);
        setClassrooms(r.classrooms);
        // 6c. Yoklama formunu önceden doldur: şu an ders saatiyse programdaki derslik/saat,
        // değilse bu ders için son kullanılan derslik (tarayıcı hafızası localStorage'dan).
        const now = d.course.nowBlock;
        if (now) {
          // Ders programındaki şu anki blok: derslik ve saat önceden doldurulur (değiştirilebilir).
          setStart({
            classroomId: now.classroomId && r.classrooms.some((c) => c.id === now.classroomId) ? now.classroomId : "",
            hours: String(Math.min(Math.max(now.hours, 1), 8)),
          });
        } else {
          const saved = localStorage.getItem(`room:${id}`);
          if (saved && r.classrooms.some((c) => c.id === saved)) setStart((s) => ({ ...s, classroomId: saved }));
        }
      })
      .catch((e) => setError(e.message));
  }, [id]);

  // ── 7. YOKLAMAYI BAŞLAT (startSession) ──
  // Seçilen dersliği bir dahaki sefere hatırlamak için kaydeder, sunucuda yeni oturum açar
  // ve hocayı QR kodun gösterildiği canlı oturum sayfasına (/hoca/oturum/<id>) götürür.
  async function startSession(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      localStorage.setItem(`room:${id}`, start.classroomId);
      const r = await api<{ session: { id: string } }>("/api/sessions", {
        body: { courseId: id, classroomId: start.classroomId || null, hours: Number(start.hours) },
      });
      nav(`/hoca/oturum/${r.session.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  // ── 8. EKRANA ÇİZMEDEN ÖNCE HESAPLAMALAR ──
  // 8a. Veri henüz gelmediyse: hata varsa hata kutusu, yoksa "yükleniyor" simgesi göster.
  if (!data) return <AppShell>{error ? <ErrorBox error={error} /> : <Loading />}</AppShell>;
  // 8b. active = açık (bitmemiş) oturum, ended = bitmiş oturumlar,
  // limitHours = devamsızlık hakkı (saat) = toplam saat × sınır yüzdesi / 100 (aşağı yuvarlanır).
  const { course, roster, sessions } = data;
  const active = sessions.find((s) => !s.endedAt);
  const ended = sessions.filter((s) => s.endedAt);
  const limitHours = Math.floor((course.totalHours * course.absenceLimitPct) / 100);
  const today = isoWeekday();
  const selectedRoom = classrooms.find((c) => c.id === start.classroomId);

  // ── 9. EKRANA ÇİZİLEN KISIM (JSX) ──
  return (
    <AppShell wide>
      {/* 9a. SAYFA BAŞLIĞI: geri bağlantısı, ders kodu · dönem, ders adı, açıklama satırları ve Excel rapor butonu */}
      <PageHeader
        back={
          <Link to="/hoca" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand-700 transition-colors duration-150 hover:text-brand-800 hover:underline sm:min-h-0">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Derslerim
          </Link>
        }
        eyebrow={`${course.code} · ${course.term}`}
        title={course.name}
        description={
          <>
            {/* 9b. Bölüm/sınıflar ve öğrenci · oturum sayısı */}
            {course.cohorts.length > 0 && <span className="block text-ink">{course.cohorts.join(" · ")}</span>}
            <span className="block tabular-nums">
              {roster.length} öğrenci · {ended.length} oturum
            </span>
            {/* 9c. Devamsızlık hakkı hesabı: haftalık saat biliniyorsa "haftalık × 14 hafta" şeklinde açıklanır */}
            <span className="block tabular-nums">
              {course.weeklyHours != null ? (
                <>
                  Haftalık {course.weeklyHours} saat × 14 hafta = {course.totalHours} saat · %{course.absenceLimitPct} sınır:{" "}
                  <b className="font-semibold text-ink">{limitHours} saat devamsızlık hakkı</b>
                </>
              ) : (
                <>
                  Toplam {course.totalHours} saat · Devamsızlık sınırı %{course.absenceLimitPct} ({limitHours} saat)
                </>
              )}
            </span>
            {/* 9d. Haftalık program rozetleri: şu anki blok koyu mavi ("· şimdi"), bugünkü bloklar açık mavi */}
            {course.schedule.length > 0 && (
              <span className="mt-3 flex flex-wrap gap-1.5">
                {course.schedule.map((b, i) => {
                  const isNow = course.nowBlock?.dayOfWeek === b.dayOfWeek && course.nowBlock?.startTime === b.startTime;
                  return (
                    <span
                      key={i}
                      className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-xs font-medium tabular-nums ${
                        isNow ? "border-brand-700 bg-brand-700 text-white" : b.dayOfWeek === today ? "border-brand-100 bg-brand-50 text-brand-900" : "border-line bg-white text-ink"
                      }`}
                    >
                      <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                      {fmtBlock(b)} · {b.hours} sa{isNow ? " · şimdi" : ""}
                    </span>
                  );
                })}
              </span>
            )}
          </>
        }
        actions={
          <a className="btn-secondary min-h-11 sm:min-h-10" href={`/api/courses/${course.id}/report.xlsx`}>
            <Download className="h-4 w-4" aria-hidden />
            Excel rapor
          </a>
        }
      />

      {/* 9e. Hata varsa hata kutusu */}
      {error && (
        <div className="mb-4">
          <ErrorBox error={error} />
        </div>
      )}

      {/* 9f. YOKLAMA KUTUSU: açık oturum varsa yeşil "QR ekranına dön" kutusu,
          yoksa derslik + ders saati seçilerek "Yoklamayı başlat" formu */}
      {active ? (
        <div className="mb-6 flex flex-col gap-4 rounded-[10px] border border-ok/30 bg-ok-bg p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="min-w-0">
            <LiveDot />
            <div className="mt-2 font-semibold text-ink">Açık yoklama oturumu var</div>
            <div className="text-sm text-muted tabular-nums">
              {fmtDateTime(active.startedAt)} · {active.recordCount} kayıt
            </div>
          </div>
          <Link to={`/hoca/oturum/${active.id}`} className="btn-success min-h-11 w-full sm:min-h-10 sm:w-auto">
            QR ekranına dön
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      ) : (
        <form onSubmit={startSession} className="card mb-6">
          {/* 9g. Şu an ders saatiyse bilgi notu: derslik ve saat programdan dolduruldu */}
          {course.nowBlock && (
            <Notice tone="info" className="mb-4">
              <b className="font-semibold">Şimdi ders saati:</b> {fmtBlock(course.nowBlock)} · {course.nowBlock.hours} saat. Derslik ve saat ders programından dolduruldu; gerekirse değiştirin.
            </Notice>
          )}
          <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end">
            {/* 9h. Derslik seçimi: öğrencinin gerçekten sınıfta olduğunu konumla (GPS yarıçapı, metre) doğrulamak için.
                Konumu ayarlanmamış derslik seçilirse uyarı çıkar. */}
            <div className="min-w-0 sm:min-w-56 sm:flex-1">
              <label className="label" htmlFor="start-classroom">Derslik (konum doğrulaması için)</label>
              <select id="start-classroom" className="input" value={start.classroomId} onChange={(e) => setStart({ ...start, classroomId: e.target.value })}>
                <option value="">— Konum kontrolü yapma —</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.building} — {c.name} {hasCoords(c) ? `(${c.radiusM} m)` : "(konum ayarlanmadı)"}
                  </option>
                ))}
              </select>
              {selectedRoom && !hasCoords(selectedRoom) && (
                <p className="mt-1.5 flex items-start gap-1.5 text-xs text-warn">
                  <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
                  Bu dersliğin konumu ayarlanmadı — konum kontrolü yapılmayacak.
                </p>
              )}
            </div>
            {/* 9i. Ders saati seçimi (1–8 saat): gelmeyen öğrenciye bu kadar saat devamsızlık yazılır */}
            <div className="sm:w-36">
              <label className="label" htmlFor="start-hours">Ders saati</label>
              <select id="start-hours" className="input" value={start.hours} onChange={(e) => setStart({ ...start, hours: e.target.value })}>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((h) => (
                  <option key={h} value={h}>
                    {h} saat
                  </option>
                ))}
              </select>
            </div>
            {/* 9j. "Yoklamayı başlat" butonu → startSession (bölüm 7) çalışır */}
            <button className="btn-primary min-h-11 w-full px-6 text-[15px] sm:w-auto" disabled={busy}>
              {busy ? <Spinner className="h-4 w-4" /> : <Play className="h-4 w-4" aria-hidden />}
              Yoklamayı başlat
            </button>
          </div>
        </form>
      )}

      {/* 9k. SEKMELER: Öğrenciler / Oturumlar / Öğrenci ekle. Tıklanan sekme "tab" state'ine yazılır. */}
      <div className="mb-4 flex overflow-x-auto overflow-y-hidden border-b border-line" role="tablist">
        {([["roster", `Öğrenciler (${roster.length})`], ["sessions", `Oturumlar (${sessions.length})`], ["import", "Öğrenci ekle / Excel"]] as const).map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`-mb-px min-h-11 shrink-0 border-b-2 px-4 text-sm font-semibold whitespace-nowrap tabular-nums transition-colors duration-150 ${
              tab === k ? "border-brand-700 text-brand-700" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 9l. "ÖĞRENCİLER" SEKMESİ: öğrenci yoksa "Öğrenci ekle" butonlu boş mesaj; varsa liste.
          Aynı bilgi iki şekilde çizilir: telefonda kart listesi, geniş ekranda tablo. */}
      {tab === "roster" &&
        (roster.length === 0 ? (
          <Empty
            action={
              <button className="btn-secondary min-h-11 sm:min-h-10" onClick={() => setTab("import")}>
                <UserPlus className="h-4 w-4" aria-hidden />
                Öğrenci ekle
              </button>
            }
          >
            Bu derse henüz öğrenci eklenmedi.
          </Empty>
        ) : (
          <div className="overflow-hidden rounded-[10px] border border-line bg-white">
            {/* Telefon: kart listesi */}
            {/* 9m. Her kartta: ad soyad, numara, risk rozeti, oturum kareleri, "devamsız saat / hak" */}
            <ul className="divide-y divide-line sm:hidden">
              {roster.map((r) => (
                <li key={r.enrollmentId} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-ink">{r.fullName}</div>
                      <div className="font-mono text-xs text-muted">{r.studentNo}</div>
                      {!r.registered && <div className="text-xs text-muted">Sisteme kayıt olmamış</div>}
                    </div>
                    <RiskBadge risk={r.risk} />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <SessionCells sessions={ended} statuses={r.statuses} />
                    <div className="shrink-0 text-right text-sm tabular-nums">
                      <b className="font-semibold">{r.absentHours}</b> / {r.limitHours} sa
                      {r.pending > 0 && <div className="text-xs text-warn">{r.pending} bekliyor</div>}
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {/* Geniş ekran: tablo */}
            {/* 9n. Sütunlar: No, Ad Soyad, Oturumlar (renkli kareler), Devamsızlık (saat / hak), Durum (risk) */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="border-b border-line text-left text-xs font-semibold tracking-wide text-muted uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">No</th>
                    <th className="px-4 py-3 font-semibold">Ad Soyad</th>
                    <th className="px-4 py-3 font-semibold">Oturumlar</th>
                    <th className="px-4 py-3 text-right font-semibold">Devamsızlık</th>
                    <th className="px-4 py-3 font-semibold">Durum</th>
                  </tr>
                </thead>
                {/* 9o. Her öğrenci için bir satır; "bekliyor" = şüpheli işaretlenip hocanın kararını bekleyen kayıt sayısı */}
                <tbody className="divide-y divide-line">
                  {roster.map((r) => (
                    <tr key={r.enrollmentId} className="transition-colors duration-150 hover:bg-canvas">
                      <td className="h-11 px-4 py-2.5 font-mono text-xs text-muted">{r.studentNo}</td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-ink">{r.fullName}</div>
                        {!r.registered && <div className="text-xs text-muted">Sisteme kayıt olmamış</div>}
                      </td>
                      <td className="px-4 py-2.5">
                        <SessionCells sessions={ended} statuses={r.statuses} />
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap tabular-nums">
                        <b className="font-semibold">{r.absentHours}</b> / {r.limitHours} sa
                        {r.pending > 0 && <div className="text-xs text-warn">{r.pending} bekliyor</div>}
                      </td>
                      <td className="px-4 py-2.5">
                        <RiskBadge risk={r.risk} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* 9p. En az bir oturum bittiyse altta renk açıklaması */}
            {ended.length > 0 && <CellLegend />}
          </div>
        ))}

      {/* 9q. "OTURUMLAR" SEKMESİ: en yeni oturum en üstte (reverse). Her satırda tarih, saat, derslik,
          "katılan / toplam öğrenci" ve açıksa "Açık" işareti; tıklanınca o oturumun sayfası açılır. */}
      {tab === "sessions" &&
        (sessions.length === 0 ? (
          <Empty>Henüz oturum yok.</Empty>
        ) : (
          <div className="divide-y divide-line overflow-hidden rounded-[10px] border border-line bg-white">
            {[...sessions].reverse().map((s) => (
              <Link key={s.id} to={`/hoca/oturum/${s.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 transition-colors duration-150 hover:bg-canvas sm:px-5">
                <div className="min-w-0">
                  <div className="font-medium text-ink tabular-nums">
                    {fmtDateTime(s.startedAt)} · {s.hours} saat
                  </div>
                  <div className="truncate text-xs text-muted">{s.classroom ? `${s.classroom.building} ${s.classroom.name}` : "Konum kontrolü yok"}</div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <div className="flex flex-col items-end gap-1 text-right text-sm tabular-nums">
                    <span>
                      <b className="font-semibold">{s.recordCount}</b> / {roster.length} katılım
                    </span>
                    {!s.endedAt && <LiveDot label="Açık" />}
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted" aria-hidden />
                </div>
              </Link>
            ))}
          </div>
        ))}

      {/* 9r. "ÖĞRENCİ EKLE / EXCEL" SEKMESİ: ImportPanel (bölüm 10); ekleme bitince liste yenilenir (load) */}
      {tab === "import" && <ImportPanel courseId={course.id} onDone={load} />}
    </AppShell>
  );
}

// ── 10. ÖĞRENCİ EKLEME PANELİ (ImportPanel) ──
// Solda: Excel/CSV ile toplu yükleme (yükleme sayfasına gider) + boş şablon indirme.
// Sağda: tek öğrenciyi numarası (ve isteğe bağlı adı) ile ekleme formu.
function ImportPanel({ courseId, onDone }: { courseId: string; onDone: () => void }) {
  // 10a. Durum: tek öğrenci formu alanları, başarı mesajı (msg) ve hata mesajı.
  const [single, setSingle] = useState({ studentNo: "", fullName: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 10b. Tek öğrenci ekle: sunucuya kayıt (enrollment) isteği gönderilir; başarılıysa
  // "… eklendi." mesajı gösterilir, form temizlenir ve ders sayfasındaki liste yenilenir.
  async function addSingle(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api(`/api/courses/${courseId}/enrollments`, { body: single });
      setMsg(`${single.studentNo} eklendi.`);
      setSingle({ studentNo: "", fullName: "" });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  // 10c. Ekrana çizilen kısım: geniş ekranda yan yana iki kart
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* 10d. Toplu yükleme kartı: "Öğrenci listesi yükle" (/hoca/yukle sayfası) ve "Şablon" indirme */}
      <div className="card flex flex-col justify-between gap-5">
        <div>
          <h3 className="text-lg font-semibold text-brand-900">Excel / CSV ile toplu yükle</h3>
          <p className="mt-1 text-sm text-muted">
            OBS'den aldığınız öğrenci listesini (Excel veya CSV) yükleyin. Sütunlar otomatik bulunur, kaydetmeden önce her satırı kontrol edersiniz.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Link to={`/hoca/yukle?tur=ogrenci&ders=${courseId}`} className={`btn-primary ${TOUCH}`}>
            <Upload className="h-4 w-4" aria-hidden />
            Öğrenci listesi yükle
          </Link>
          <a href="/api/import/templates/ogrenci-listesi.xlsx" className={`btn-secondary ${TOUCH}`} download>
            <Download className="h-4 w-4" aria-hidden />
            Şablon
          </a>
        </div>
      </div>
      {/* 10e. Tek öğrenci ekleme formu: öğrenci no (zorunlu), ad soyad (isteğe bağlı), "Ekle" butonu */}
      <form onSubmit={addSingle} className="card space-y-4">
        <h3 className="text-lg font-semibold text-brand-900">Tek öğrenci ekle</h3>
        <div>
          <label className="label" htmlFor="single-no">Öğrenci no</label>
          <input id="single-no" className="input tabular-nums" required inputMode="numeric" value={single.studentNo} onChange={(e) => setSingle({ ...single, studentNo: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="single-name">Ad soyad (isteğe bağlı)</label>
          <input id="single-name" className="input" value={single.fullName} onChange={(e) => setSingle({ ...single, fullName: e.target.value })} />
        </div>
        <button className={`btn-primary w-full sm:w-auto ${TOUCH}`}>
          <UserPlus className="h-4 w-4" aria-hidden />
          Ekle
        </button>
      </form>
      {/* 10f. Sonuç: yeşil başarı mesajı ve/veya kırmızı hata kutusu */}
      {(msg || error) && (
        <div className="space-y-2 lg:col-span-2">
          {msg && <Notice tone="ok">{msg}</Notice>}
          <ErrorBox error={error} />
        </div>
      )}
    </div>
  );
}
