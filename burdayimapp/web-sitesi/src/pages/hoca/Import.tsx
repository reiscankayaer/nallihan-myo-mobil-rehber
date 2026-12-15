/**
 * Dosya Yükle: hocanın Excel/CSV/PDF ile toplu veri girdiği sihirbaz.
 *  - Öğrenci (yoklama) listesi → bir derse
 *  - Ders programı → bölüm/sınıf, ders, haftalık saat, derslik
 * Her ikisi de 3 adım: Dosyayı seç → Kontrol et → Tamam. Önizlemede hiçbir şey kaydedilmez.
 * Görsel kurallar: belgeler/DESIGN.md
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, Check, CheckCircle2, Download, FileSpreadsheet, FileText, Plus, Smartphone, Upload, Users, X, type LucideIcon } from "lucide-react";
import { AppShell, Badge, ErrorBox, Notice, PageHeader, Spinner } from "../../components/ui";
import { api, uploadFile } from "../../lib/api";
import type { CourseListItem } from "./Courses";

type Kind = "ogrenci" | "program";

export function ImportPage() {
  const [params, setParams] = useSearchParams();
  const kind: Kind = params.get("tur") === "program" ? "program" : "ogrenci";
  const setKind = (k: Kind) => setParams((p) => ({ ...Object.fromEntries(p), tur: k }), { replace: true });

  return (
    <AppShell wide>
      <PageHeader
        eyebrow="Toplu veri girişi"
        title="Dosya Yükle"
        description="Excel, CSV veya PDF dosyanızı yükleyin. Kaydetmeden önce her satırı size gösteririz; onaylamadığınız hiçbir şey değişmez."
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2" role="group" aria-label="Yükleme türü">
        <KindCard active={kind === "ogrenci"} onClick={() => setKind("ogrenci")} icon={Users} title="Öğrenci (yoklama) listesi" text="Dersinize kayıtlı öğrencileri OBS'den aldığınız Excel listesiyle ekleyin." />
        <KindCard active={kind === "program"} onClick={() => setKind("program")} icon={CalendarDays} title="Ders programı" text="Bölümün haftalık programını PDF veya Excel'den yükleyin; dersler ve devamsızlık hakları otomatik oluşur." />
      </div>

      {kind === "ogrenci" ? <RosterWizard key="r" initialCourseId={params.get("ders")} /> : <ScheduleWizard key="s" />}
    </AppShell>
  );
}

function KindCard({ active, onClick, icon: Icon, title, text }: { active: boolean; onClick: () => void; icon: LucideIcon; title: string; text: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`relative flex min-h-11 items-start gap-4 rounded-[10px] border p-4 text-left transition-colors duration-150 sm:p-5 ${
        active ? "border-brand-700 bg-brand-50 ring-1 ring-brand-700" : "border-line bg-white hover:border-brand-200 hover:bg-brand-50/40"
      }`}
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border ${active ? "border-brand-200 bg-white text-brand-700" : "border-line bg-canvas text-muted"}`}>
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 pr-6">
        <span className={`block text-base font-semibold ${active ? "text-brand-900" : "text-ink"}`}>{title}</span>
        <span className="mt-0.5 block text-sm text-muted">{text}</span>
      </span>
      {active && (
        <span className="absolute top-3 right-3 flex h-5 w-5 items-center justify-center rounded bg-brand-700 text-white">
          <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
        </span>
      )}
    </button>
  );
}

// ------------------------------------------------------------------ ortak parçalar

function Steps({ step }: { step: 1 | 2 | 3 }) {
  const items = ["Dosyayı seç", "Kontrol et", "Tamam"];
  return (
    <ol className="mb-6 flex flex-wrap items-center gap-x-2 gap-y-2 text-sm" aria-label="Adımlar">
      {items.map((label, i) => {
        const n = i + 1;
        const done = n < step;
        const on = n === step;
        return (
          <li key={label} className="flex items-center gap-2" aria-current={on ? "step" : undefined}>
            {i > 0 && <span className={`h-px w-5 sm:w-10 ${done || on ? "bg-brand-700" : "bg-line"}`} aria-hidden />}
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                done ? "bg-ok text-white" : on ? "bg-brand-700 text-white" : "border border-line bg-white text-muted"
              }`}
            >
              {done ? <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden /> : n}
            </span>
            <span className={`${on ? "font-semibold text-ink" : "hidden text-muted sm:inline"}`}>
              {label}
              {done && <span className="sr-only"> (tamamlandı)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function DropZone({ accept, hint, busy, onFile }: { accept: string; hint: ReactNode; busy: boolean; onFile: (f: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => !busy && input.current?.click()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files[0];
        if (f && !busy) onFile(f);
      }}
      className={`flex cursor-pointer flex-col items-center justify-center rounded-[10px] border-2 border-dashed px-4 py-10 text-center transition-colors duration-150 sm:px-6 sm:py-12 ${
        over ? "border-brand-600 bg-brand-50" : "border-[#c5cedb] bg-canvas hover:border-brand-600 hover:bg-brand-50"
      }`}
    >
      <input
        ref={input}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
      {busy ? (
        <>
          <Spinner className="h-8 w-8 text-brand-700" />
          <div className="mt-4 font-medium text-ink">Dosya okunuyor…</div>
        </>
      ) : (
        <>
          <div className="flex h-12 w-12 items-center justify-center rounded-md border border-line bg-white text-brand-700">
            <Upload className="h-5 w-5" aria-hidden />
          </div>
          <div className="mt-4 text-base font-semibold text-ink">Dosyayı buraya sürükleyin</div>
          <div className="text-sm text-muted">
            ya da <span className="font-semibold text-brand-700 underline underline-offset-2">bilgisayardan seçin</span>
          </div>
          <div className="mt-3 text-xs text-muted">{hint}</div>
        </>
      )}
    </div>
  );
}

function Stat({ value, label, tone = "slate", active, onClick }: { value: ReactNode; label: string; tone?: "slate" | "green" | "red" | "amber" | "blue"; active?: boolean; onClick?: () => void }) {
  const tones = {
    slate: "text-brand-900",
    green: "text-ok",
    red: "text-bad",
    amber: "text-warn",
    blue: "text-brand-700",
  };
  const base = "rounded-[10px] border p-3 text-left sm:p-4";
  const inner = (
    <>
      <div className={`text-2xl font-semibold tabular-nums sm:text-3xl ${tones[tone]}`}>{value}</div>
      <div className="mt-0.5 text-sm text-muted">{label}</div>
    </>
  );
  if (!onClick) return <div className={`${base} border-line bg-white`}>{inner}</div>;
  return (
    <button
      type="button"
      aria-pressed={!!active}
      onClick={onClick}
      className={`${base} min-h-11 transition-colors duration-150 ${active ? "border-brand-700 bg-brand-50 ring-1 ring-brand-700" : "border-line bg-white hover:border-brand-200 hover:bg-brand-50/40"}`}
    >
      {inner}
    </button>
  );
}

function TemplateLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className="btn-secondary min-h-11 w-full sm:min-h-10 sm:w-auto" download>
      <Download className="h-4 w-4 text-brand-700" aria-hidden /> {children}
    </a>
  );
}

function Done({ title, lines, actions }: { title: string; lines: ReactNode[]; actions: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-4 py-10 text-center sm:px-5">
      <div className="animate-settle flex h-14 w-14 items-center justify-center rounded-full bg-ok-bg text-ok">
        <CheckCircle2 className="h-7 w-7" aria-hidden />
      </div>
      <h2 className="mt-4 text-xl font-semibold text-brand-900">{title}</h2>
      <ul className="mt-3 max-w-xl space-y-1 text-[15px] text-muted">
        {lines.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
      <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-center">{actions}</div>
    </div>
  );
}

/** Önizleme alt eylemleri: telefonda tam genişlik, birincil eylem üstte. */
function ActionBar({ children }: { children: ReactNode }) {
  return <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end [&>*]:w-full sm:[&>*]:w-auto">{children}</div>;
}

const TH = "px-4 py-2.5 text-xs font-semibold tracking-wide text-muted uppercase";

// ------------------------------------------------------------------ Öğrenci listesi

type RosterPreview = {
  course: { id: string; code: string; name: string };
  filename: string;
  columns: { studentNo: string; fullName: string | null };
  headerLine: number | null;
  rows: { line: number; studentNo: string | null; fullName: string | null; error: string | null; status: "new" | "existing" | "error"; registered: boolean }[];
  counts: { new: number; existing: number; error: number };
  notInFile: { studentNo: string; fullName: string | null }[];
};
type RosterResult = { added: number; updated: number; removed: number; total: number };

function RosterWizard({ initialCourseId }: { initialCourseId: string | null }) {
  const [courses, setCourses] = useState<CourseListItem[] | null>(null);
  const [courseId, setCourseId] = useState(initialCourseId ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<RosterPreview | null>(null);
  const [filter, setFilter] = useState<"all" | "new" | "existing" | "error">("all");
  const [removeMissing, setRemoveMissing] = useState(false);
  const [result, setResult] = useState<RosterResult | null>(null);

  useEffect(() => {
    api<{ courses: CourseListItem[] }>("/api/courses")
      .then((r) => setCourses(r.courses))
      .catch((e) => setError(e.message));
  }, []);

  async function onFile(f: File) {
    if (!courseId) return setError("Önce listenin yükleneceği dersi seçin.");
    setError(null);
    setBusy(true);
    try {
      const p = await uploadFile<RosterPreview>("/api/import/roster/preview", f, { courseId });
      setPreview(p);
      setFilter(p.counts.error ? "error" : "all");
      setRemoveMissing(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function commit() {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      const students = preview.rows.filter((r) => r.status !== "error").map((r) => ({ studentNo: r.studentNo!, fullName: r.fullName }));
      setResult(await api<RosterResult>("/api/import/roster/commit", { body: { courseId: preview.course.id, students, removeMissing } }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setPreview(null);
    setResult(null);
    setError(null);
  }

  const step = result ? 3 : preview ? 2 : 1;
  const selected = courses?.find((c) => c.id === courseId);

  if (result && preview) {
    return (
      <>
        <Steps step={3} />
        <Done
          title="Öğrenci listesi kaydedildi"
          lines={[
            <>
              <b className="font-semibold text-ink">{preview.course.code} — {preview.course.name}</b>
            </>,
            `${result.added} yeni öğrenci eklendi${result.updated ? `, ${result.updated} öğrencinin adı güncellendi` : ""}${result.removed ? `, ${result.removed} öğrenci çıkarıldı` : ""}.`,
            `Derste toplam ${result.total} öğrenci var.`,
          ]}
          actions={
            <>
              <Link to={`/hoca/ders/${preview.course.id}`} className="btn-primary min-h-11 w-full sm:w-auto">Derse git</Link>
              <button className="btn-secondary min-h-11 w-full sm:w-auto" onClick={reset}>Başka liste yükle</button>
            </>
          }
        />
      </>
    );
  }

  if (preview) {
    const rows = preview.rows.filter((r) => filter === "all" || r.status === filter);
    const willAdd = preview.counts.new;
    const nothing = willAdd === 0 && !(removeMissing && preview.notInFile.length);
    return (
      <>
        <Steps step={step} />
        <div className="card mb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="text-xs font-semibold tracking-wide text-brand-700 uppercase">{preview.course.code}</div>
              <div className="text-lg font-semibold text-brand-900">{preview.course.name}</div>
              <div className="mt-1 flex flex-wrap items-center gap-x-1 text-sm text-muted">
                <FileText className="h-4 w-4 shrink-0" aria-hidden />
                <span className="break-all">{preview.filename}</span> · Öğrenci no: <b className="font-semibold text-ink">{preview.columns.studentNo}</b>
                {preview.columns.fullName ? (
                  <>
                    {" "}· Ad: <b className="font-semibold text-ink">{preview.columns.fullName}</b>
                  </>
                ) : (
                  " · Ad sütunu bulunamadı (sorun değil)"
                )}
              </div>
            </div>
            <button className="btn-secondary min-h-11 w-full shrink-0 sm:min-h-10 sm:w-auto" onClick={reset}>
              <ArrowLeft className="h-4 w-4" aria-hidden /> Başka dosya seç
            </button>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat value={preview.rows.length} label="Satır okundu" active={filter === "all"} onClick={() => setFilter("all")} />
          <Stat value={preview.counts.new} label="Yeni eklenecek" tone="green" active={filter === "new"} onClick={() => setFilter("new")} />
          <Stat value={preview.counts.existing} label="Zaten listede" tone="blue" active={filter === "existing"} onClick={() => setFilter("existing")} />
          <Stat value={preview.counts.error} label="Hatalı (atlanacak)" tone={preview.counts.error ? "red" : "slate"} active={filter === "error"} onClick={() => setFilter("error")} />
        </div>

        {preview.counts.error > 0 && (
          <Notice tone="bad" className="mb-4">
            <b className="font-semibold">{preview.counts.error} satır</b> okunamadı ve eklenmeyecek. İsterseniz dosyada düzeltip tekrar yükleyin; diğer satırları şimdi kaydedebilirsiniz.
          </Notice>
        )}

        <div className="card mb-4 overflow-hidden p-0">
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="sticky top-0 border-b border-line bg-canvas text-left">
                <tr>
                  <th className={TH}>Satır</th>
                  <th className={TH}>Öğrenci no</th>
                  <th className={TH}>Ad Soyad</th>
                  <th className={TH}>Durum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.line} className={r.status === "error" ? "bg-bad-bg/50" : ""}>
                    <td className="px-4 py-2.5 text-muted tabular-nums">{r.line}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{r.studentNo ?? "—"}</td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex flex-wrap items-center gap-2">
                        {r.fullName ?? <span className="text-muted">—</span>}
                        {r.registered && (
                          <span title="Öğrenci uygulamaya kayıt olmuş">
                            <Badge icon={Smartphone}>kayıtlı</Badge>
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      {r.status === "new" ? (
                        <Badge tone="ok" icon={Plus}>Yeni</Badge>
                      ) : r.status === "existing" ? (
                        <Badge tone="info" icon={Check}>Zaten listede</Badge>
                      ) : (
                        <span className="inline-flex items-start gap-1 text-xs font-medium text-bad">
                          <X className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
                          {r.error}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-muted">Bu filtrede satır yok.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {preview.notInFile.length > 0 && (
          <label className="mb-4 flex min-h-11 cursor-pointer items-start gap-3 rounded-md border border-warn/30 bg-warn-bg px-4 py-3 text-sm text-ink">
            <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-brand-700" checked={removeMissing} onChange={(e) => setRemoveMissing(e.target.checked)} />
            <span className="min-w-0">
              Derste kayıtlı olup bu dosyada <b className="font-semibold">olmayan {preview.notInFile.length} öğrenciyi</b> dersten çıkar.
              <span className="mt-1 block text-xs break-words text-warn">
                {preview.notInFile.slice(0, 8).map((s) => `${s.studentNo}${s.fullName ? ` ${s.fullName}` : ""}`).join(", ")}
                {preview.notInFile.length > 8 ? ` ve ${preview.notInFile.length - 8} kişi daha` : ""}
              </span>
              <span className="mt-1 block text-xs text-muted">Geçmiş yoklama kayıtları silinmez; öğrenci yalnızca bu dersin listesinden çıkar.</span>
            </span>
          </label>
        )}

        <ErrorBox error={error} />
        <ActionBar>
          <button className="btn-secondary min-h-11" onClick={reset}>Vazgeç</button>
          <button className="btn-primary min-h-11 px-6 text-base" disabled={busy || nothing} onClick={commit}>
            {busy && <Spinner className="h-4 w-4" />}
            {nothing ? "Eklenecek yeni öğrenci yok" : willAdd ? `${willAdd} öğrenciyi ekle` : "Değişiklikleri kaydet"}
          </button>
        </ActionBar>
      </>
    );
  }

  return (
    <>
      <Steps step={1} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="card space-y-5">
          <div>
            <label className="label" htmlFor="import-course">1. Liste hangi derse yüklenecek?</label>
            <select id="import-course" className="input" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              <option value="">Ders seçin…</option>
              {courses?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                  {c.cohorts.length ? ` (${c.cohorts.join(", ")})` : ""}
                </option>
              ))}
            </select>
            {selected && <p className="mt-1.5 text-xs text-muted">Şu an bu derste <span className="tabular-nums">{selected.enrollmentCount}</span> öğrenci kayıtlı.</p>}
          </div>
          <div>
            <label className="label">2. Öğrenci listesi dosyası</label>
            <div className={courseId ? "" : "pointer-events-none opacity-50"} aria-disabled={!courseId}>
              <DropZone accept=".xlsx,.csv,.txt" busy={busy} onFile={onFile} hint="Excel (.xlsx) veya CSV · en fazla 15 MB" />
            </div>
            {!courseId && <p className="mt-1.5 text-xs text-muted">Dosya seçmek için önce dersi seçin.</p>}
          </div>
          <ErrorBox error={error} />
        </div>
        <aside className="space-y-4">
          <div className="card">
            <h3 className="font-semibold text-brand-900">Dosyada ne olmalı?</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              {[
                <><b className="font-semibold text-ink">Öğrenci No</b> sütunu (zorunlu)</>,
                <><b className="font-semibold text-ink">Ad Soyad</b> sütunu (isteğe bağlı)</>,
                <>OBS'den indirdiğiniz liste olduğu gibi yüklenebilir; sütunlar otomatik bulunur.</>,
                <>Aynı listeyi tekrar yüklemek sorun değil; mevcut öğrenciler çift eklenmez.</>,
              ].map((item, i) => (
                <li key={i} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4">
              <TemplateLink href="/api/import/templates/ogrenci-listesi.xlsx">Örnek Excel şablonu</TemplateLink>
            </div>
          </div>
          <div className="rounded-[10px] border border-line bg-canvas p-4 text-xs text-muted">
            <div className="mb-2 font-semibold text-ink">Örnek</div>
            <div className="overflow-hidden rounded-md border border-line bg-white">
              <table className="w-full">
                <thead className="border-b border-line bg-canvas text-muted">
                  <tr>
                    <th className="px-2 py-1.5 text-left font-semibold">Öğrenci No</th>
                    <th className="px-2 py-1.5 text-left font-semibold">Ad Soyad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-ink">
                  <tr><td className="px-2 py-1.5 font-mono tabular-nums">22290101</td><td className="px-2 py-1.5">Ayşe Yılmaz</td></tr>
                  <tr><td className="px-2 py-1.5 font-mono tabular-nums">22290102</td><td className="px-2 py-1.5">Mehmet Demir</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ Ders programı

type Block = { day: number; dayName: string; start: string; end: string; hours: number; room: string | null };
type PlannedCourse = {
  id: string;
  name: string;
  instructor: string | null;
  instructorName: string | null;
  cohorts: string[];
  cohortKey: string;
  blocks: Block[];
  weeklyHours: number;
  totalHours: number;
  limitHours: number;
  status: "new" | "existing";
  enrollments: number;
};
type SchedulePreview = {
  source: "pdf" | "table";
  filename: string;
  issues: { line: number; message: string }[];
  halves: unknown[];
  term: string;
  weeks: number;
  cohorts: { key: string; program: string; year: number; courseCount: number; weeklyHours: number; isNew: boolean }[];
  courses: PlannedCourse[];
  stats: { courses: number; newCourses: number; cohorts: number; rooms: number; noInstructor: number; staleInTerm: number };
};
type ScheduleResult = { courses: number; cohorts: number; classrooms: number; enrolled: number; mine: number; myLabel: string | null };

/** Haftalık tabloda dersleri ayırmak için sade, token tabanlı sol şerit renkleri (rastgele renkli kart yok). */
const COLORS = ["border-l-brand-700", "border-l-gold-500", "border-l-ok", "border-l-brand-200", "border-l-muted", "border-l-brand-900", "border-l-warn", "border-l-brand-500"];

function ScheduleWizard() {
  const [term, setTerm] = useState("2026-2027 Güz");
  const [weeks, setWeeks] = useState(14);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<SchedulePreview | null>(null);
  const [cohortKey, setCohortKey] = useState<string | null>(null);
  const [result, setResult] = useState<ScheduleResult | null>(null);

  async function onFile(f: File) {
    setError(null);
    setBusy(true);
    try {
      const p = await uploadFile<SchedulePreview>("/api/import/schedule/preview", f, { term, weeks: String(weeks) });
      setPreview(p);
      setCohortKey(p.cohorts[0]?.key ?? null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function commit() {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await api<ScheduleResult>("/api/import/schedule/commit", { body: { halves: preview.halves, term: preview.term, weeks: preview.weeks } }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setPreview(null);
    setResult(null);
    setError(null);
  }

  if (result && preview) {
    return (
      <>
        <Steps step={3} />
        <Done
          title="Ders programı yüklendi"
          lines={[
            `${result.cohorts} bölüm/sınıf · ${result.courses} ders · ${result.classrooms} derslik`,
            result.enrolled ? `Daha önce kayıt olmuş ${result.enrolled} öğrenci kaydı derslere otomatik eklendi.` : "Öğrenciler uygulamaya kayıt olurken bölüm/sınıf seçince derslere otomatik eklenecek.",
            result.myLabel ? `${result.myLabel} kısaltmalı ${result.mine} ders sizin hesabınızda.` : "Hocalar, programdaki kısaltmalarıyla kayıt olunca dersleri hesaplarına bağlanır.",
          ]}
          actions={
            <>
              <Link to="/hoca" className="btn-primary min-h-11 w-full sm:w-auto">Derslerime git</Link>
              <Link to="/hoca/derslikler" className="btn-secondary min-h-11 w-full sm:w-auto">Derslik konumlarını ayarla</Link>
              <button className="btn-secondary min-h-11 w-full sm:w-auto" onClick={reset}>Başka program yükle</button>
            </>
          }
        />
      </>
    );
  }

  if (preview) {
    const cohort = preview.cohorts.find((c) => c.key === cohortKey) ?? preview.cohorts[0];
    const label = cohort ? `${cohort.program} ${cohort.year}. sınıf` : "";
    const courses = preview.courses.filter((c) => c.cohorts.includes(label));
    return (
      <>
        <Steps step={2} />
        <div className="card mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-x-1 text-sm text-muted">
            <FileText className="h-4 w-4 shrink-0" aria-hidden />
            <b className="font-semibold break-all text-ink">{preview.filename}</b> · {preview.source === "pdf" ? "PDF ders programı" : "Excel/CSV tablo"} · Dönem <b className="font-semibold text-ink">{preview.term}</b> · <span className="tabular-nums">{preview.weeks}</span> hafta
          </div>
          <button className="btn-secondary min-h-11 w-full shrink-0 sm:min-h-10 sm:w-auto" onClick={reset}>
            <ArrowLeft className="h-4 w-4" aria-hidden /> Başka dosya seç
          </button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat value={preview.stats.cohorts} label="Bölüm / sınıf" />
          <Stat value={preview.stats.courses} label={`Ders (${preview.stats.newCourses} yeni)`} tone="blue" />
          <Stat value={preview.stats.rooms} label="Derslik" />
          <Stat value={preview.issues.length} label="Okunamayan satır" tone={preview.issues.length ? "red" : "green"} />
        </div>

        {preview.issues.length > 0 && (
          <Notice tone="bad" className="mb-4" title={`${preview.issues.length} satır okunamadı ve atlanacak`}>
            <ul className="mt-1 list-inside list-disc">
              {preview.issues.slice(0, 8).map((i) => (
                <li key={i.line}>
                  {i.line}. satır: {i.message}
                </li>
              ))}
              {preview.issues.length > 8 && <li>… ve {preview.issues.length - 8} satır daha</li>}
            </ul>
          </Notice>
        )}
        {preview.stats.noInstructor > 0 && (
          <Notice tone="warn" className="mb-4">
            {preview.stats.noInstructor} dersin hoca kısaltması yok. Bu dersler bir hocaya bağlanmaz; sonra elle sahiplenilmesi gerekir.
          </Notice>
        )}
        {preview.stats.staleInTerm > 0 && (
          <Notice tone="info" className="mb-4">
            Bu bölümlerde sistemde olup dosyada bulunmayan {preview.stats.staleInTerm} ders var. Bunlar <b className="font-semibold">silinmez</b>; gerekiyorsa ders sayfasından kaldırabilirsiniz.
          </Notice>
        )}

        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Bölüm / sınıf">
          {preview.cohorts.map((c) => {
            const on = c.key === cohort?.key;
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={on}
                onClick={() => setCohortKey(c.key)}
                className={`inline-flex min-h-11 flex-wrap items-center gap-x-2 gap-y-0.5 rounded-md border px-3.5 py-2 text-left text-sm font-medium transition-colors duration-150 sm:min-h-10 ${
                  on ? "border-brand-700 bg-brand-50 text-brand-900 ring-1 ring-brand-700" : "border-[#c5cedb] bg-white text-ink hover:border-brand-200 hover:bg-brand-50/40"
                }`}
              >
                {c.program} {c.year}. sınıf
                <span className={`text-xs tabular-nums ${on ? "text-brand-700" : "text-muted"}`}>
                  {c.courseCount} ders · {c.weeklyHours} sa/hafta
                </span>
                {c.isNew && <Badge tone="ok">Yeni</Badge>}
              </button>
            );
          })}
        </div>

        <WeekGrid courses={courses} />

        <div className="card mt-4 overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line bg-canvas text-left">
              <tr>
                <th className={TH}>Ders</th>
                <th className={TH}>Hoca</th>
                <th className={TH}>Haftalık</th>
                <th className={TH}>Dönem toplamı</th>
                <th className={TH}>Devamsızlık hakkı</th>
                <th className={TH}>Durum</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {courses.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-ink">{c.name}</div>
                    <div className="text-xs text-muted tabular-nums">
                      {c.blocks.map((b) => `${b.dayName} ${b.start}–${b.end}${b.room ? ` · ${b.room}` : ""}`).join(" | ")}
                    </div>
                    {c.cohorts.length > 1 && <div className="mt-0.5 text-xs font-medium text-brand-700">Ortak ders: {c.cohorts.join(", ")}</div>}
                  </td>
                  <td className="px-4 py-2.5">
                    {c.instructor ?? (
                      <span className="text-warn" title="Hoca kısaltması yok">
                        —
                      </span>
                    )}
                    {c.instructorName && <div className="text-xs text-muted">{c.instructorName}</div>}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap tabular-nums">{c.weeklyHours} saat</td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-muted tabular-nums">
                    {c.weeklyHours} × {preview.weeks} = {c.totalHours} saat
                  </td>
                  <td className="px-4 py-2.5 font-semibold whitespace-nowrap text-ink tabular-nums">{c.limitHours} saat</td>
                  <td className="px-4 py-2.5">
                    {c.status === "new" ? (
                      <Badge tone="ok" icon={Plus}>Yeni</Badge>
                    ) : (
                      <span title={`${c.enrollments} öğrenci kayıtlı`}>
                        <Badge>Zaten var</Badge>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ErrorBox error={error} />
        <ActionBar>
          <button className="btn-secondary min-h-11" onClick={reset}>Vazgeç</button>
          <button className="btn-primary min-h-11 px-6 text-base" disabled={busy} onClick={commit}>
            {busy && <Spinner className="h-4 w-4" />}
            Programı kaydet ({preview.stats.courses} ders)
          </button>
        </ActionBar>
      </>
    );
  }

  return (
    <>
      <Steps step={1} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="card space-y-5">
          <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
            <div>
              <label className="label" htmlFor="import-term">Dönem</label>
              <input id="import-term" className="input" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="2026-2027 Güz" />
            </div>
            <div>
              <label className="label" htmlFor="import-weeks">Dönem kaç hafta?</label>
              <input id="import-weeks" className="input tabular-nums" type="number" min={1} max={30} value={weeks} onChange={(e) => setWeeks(Number(e.target.value) || 14)} />
            </div>
          </div>
          <div>
            <label className="label">Ders programı dosyası</label>
            <DropZone accept=".pdf,.xlsx,.csv" busy={busy} onFile={onFile} hint="Bölümün PDF programı, ya da Excel (.xlsx) / CSV şablonu · en fazla 15 MB" />
          </div>
          <ErrorBox error={error} />
        </div>
        <aside className="space-y-4">
          <div className="card">
            <h3 className="font-semibold text-brand-900">İki yol var</h3>
            <div className="mt-3 space-y-4 text-sm text-muted">
              <div className="flex gap-3">
                <FileText className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden />
                <div>
                  <div className="font-semibold text-ink">PDF</div>
                  Bölüm sekreterliğinin yayımladığı haftalık ders programı tablosu doğrudan okunur.
                </div>
              </div>
              <div className="flex gap-3">
                <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-ok" aria-hidden />
                <div>
                  <div className="font-semibold text-ink">Excel</div>
                  Şablonu indirin, her satıra bir ders bloğu yazın: Bölüm, Sınıf, Gün, Başlangıç, Bitiş, Ders, Hoca, Derslik.
                </div>
              </div>
            </div>
            <div className="mt-4">
              <TemplateLink href="/api/import/templates/ders-programi.xlsx">Excel şablonunu indir</TemplateLink>
            </div>
          </div>
          <Notice tone="info" title="Devamsızlık hakkı otomatik hesaplanır">
            Haftalık ders saati × <span className="tabular-nums">{weeks}</span> hafta × %30.
            <div className="mt-1 text-xs tabular-nums">
              Örn. haftada 4 saat → {4 * weeks} saat → {Math.floor(4 * weeks * 0.3)} saat hak.
            </div>
          </Notice>
        </aside>
      </div>
    </>
  );
}

/** Seçili bölüm/sınıfın haftalık programı (Pzt–Cuma; Cumartesi varsa eklenir). */
function WeekGrid({ courses }: { courses: PlannedCourse[] }) {
  const colorOf = useMemo(() => {
    const m = new Map<string, string>();
    courses.forEach((c, i) => m.set(c.id, COLORS[i % COLORS.length]));
    return m;
  }, [courses]);
  const items = courses.flatMap((c) => c.blocks.map((b) => ({ c, b })));
  const days = [1, 2, 3, 4, 5, ...(items.some((i) => i.b.day === 6) ? [6] : [])];
  const names = ["", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="grid min-w-[720px] gap-2" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
        {days.map((d) => {
          const list = items.filter((i) => i.b.day === d).sort((a, b) => a.b.start.localeCompare(b.b.start));
          return (
            <div key={d} className="rounded-[10px] border border-line bg-white p-2">
              <div className="mb-2 border-b border-line px-1 pb-2 text-xs font-semibold tracking-wide text-muted uppercase">{names[d]}</div>
              <div className="space-y-2">
                {list.length === 0 && <div className="px-1 py-4 text-center text-xs text-muted">Ders yok</div>}
                {list.map(({ c, b }) => (
                  <div key={`${c.id}-${b.start}`} className={`rounded-md border border-l-[3px] border-line bg-white px-2.5 py-2 ${colorOf.get(c.id)}`}>
                    <div className="text-xs font-semibold text-brand-900 tabular-nums">
                      {b.start}–{b.end} <span className="font-normal text-muted">· {b.hours} sa</span>
                    </div>
                    <div className="mt-0.5 text-sm leading-tight font-semibold text-ink">{c.name}</div>
                    <div className="mt-0.5 text-[11px] text-muted">
                      {c.instructor ?? "Hoca yok"}
                      {b.room ? ` · ${b.room}` : ""}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
