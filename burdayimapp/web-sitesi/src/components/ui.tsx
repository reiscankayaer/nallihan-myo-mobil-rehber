/**
 * Ortak arayüz parçaları. Görsel kurallar: belgeler/DESIGN.md
 * (sade kurumsal, Nallıhan MYO renkleri, Lucide ikonlar, emoji/degrade/pulse yok).
 */
import type { ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { AlertTriangle, BookOpen, CheckCircle2, Info, LogOut, MapPin, QrCode, Smartphone, Upload, Users, XCircle, type LucideIcon } from "lucide-react";
import { useAuth } from "../lib/auth";
import { FLAG_LABELS, STATUS_LABELS, type RecordStatus } from "../lib/api";

export function Logo({ className = "h-9 w-9" }: { className?: string }) {
  return <img src="/brand/nmyo-muhur-192.png" alt="Ankara Üniversitesi Nallıhan Meslek Yüksekokulu mührü" className={`shrink-0 ${className}`} />;
}

type NavItem = { to: string; label: string; short?: string; icon: LucideIcon; end?: boolean };
const INSTRUCTOR_NAV: NavItem[] = [
  { to: "/hoca", label: "Derslerim", icon: BookOpen, end: true },
  { to: "/hoca/yukle", label: "Dosya Yükle", short: "Yükle", icon: Upload },
  { to: "/hoca/derslikler", label: "Derslikler", icon: MapPin },
  { to: "/hoca/cihazlar", label: "Cihaz Onayları", short: "Cihazlar", icon: Smartphone },
  { to: "/hocalar", label: "Akademik Kadro", short: "Kadro", icon: Users },
];
const STUDENT_NAV: NavItem[] = [
  { to: "/ogrenci", label: "Derslerim", icon: BookOpen, end: true },
  { to: "/ogrenci/okut", label: "Yoklama ver", icon: QrCode },
  { to: "/hocalar", label: "Hocalar", icon: Users },
];

export function AppShell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const items = !user ? [] : user.role === "student" ? STUDENT_NAV : INSTRUCTOR_NAV;
  const width = wide ? "max-w-7xl" : "max-w-6xl";

  async function signOut() {
    await logout();
    nav("/giris");
  }

  return (
    <div className="min-h-screen pb-safe sm:pb-12">
      <header className="sticky top-0 z-30 bg-white">
        {/* Kurum şeridi (yalnız geniş ekranda) */}
        <div className="hidden bg-brand-900 text-[12px] text-white/80 sm:block">
          <div className={`mx-auto flex h-8 items-center justify-between px-6 lg:px-8 ${width}`}>
            <span>T.C. Ankara Üniversitesi · Nallıhan Meslek Yüksekokulu</span>
            {user && (
              <span className="text-white/70">
                {user.fullName} · {user.studentNo ?? (user.role === "admin" ? "Yönetici" : "Akademisyen")}
              </span>
            )}
          </div>
        </div>
        <div className="border-b border-line">
          <div className={`mx-auto flex h-14 items-center gap-6 px-4 sm:h-16 sm:px-6 lg:px-8 ${width}`}>
            <Link to="/" className="flex min-w-0 items-center gap-2.5">
              <Logo className="h-9 w-9 sm:h-10 sm:w-10" />
              <span className="min-w-0 leading-tight">
                <span className="block text-[15px] font-semibold text-brand-900">Burdayım</span>
                <span className="block truncate text-xs text-muted">Yoklama Sistemi</span>
              </span>
            </Link>
            <nav aria-label="Ana menü" className="hidden h-full items-stretch gap-1 sm:flex">
              {items.map((i) => (
                <NavLink
                  key={i.to}
                  to={i.to}
                  end={i.end}
                  className={({ isActive }) =>
                    `relative flex items-center px-3 text-sm font-medium transition-colors duration-150 ${
                      isActive ? "text-brand-700 after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-gold-500" : "text-muted hover:text-ink"
                    }`
                  }
                >
                  {i.label}
                </NavLink>
              ))}
            </nav>
            {user && (
              <button onClick={signOut} className="btn-secondary btn-sm ml-auto" aria-label="Oturumu kapat">
                <LogOut className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">Çıkış</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className={`mx-auto px-4 py-6 sm:px-6 sm:py-8 lg:px-8 ${width}`}>{children}</main>

      {/* Telefonda alt sekme çubuğu */}
      {items.length > 0 && (
        <nav aria-label="Ana menü" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] sm:hidden">
          <div className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
            {items.map((i) => (
              <NavLink
                key={i.to}
                to={i.to}
                end={i.end}
                className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium ${isActive ? "text-brand-700" : "text-muted"}`}
              >
                {({ isActive }) => (
                  <>
                    <i.icon className="h-5 w-5" strokeWidth={isActive ? 2.25 : 1.75} aria-hidden />
                    {i.short ?? i.label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}

/** Sayfa başı: üst başlık (altın çizgili) + başlık + açıklama + sağda eylemler. */
export function PageHeader({ eyebrow, title, description, actions, back }: { eyebrow?: string; title: ReactNode; description?: ReactNode; actions?: ReactNode; back?: ReactNode }) {
  return (
    <div className="mb-6 sm:mb-8">
      {back && <div className="mb-3">{back}</div>}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
          <h1 className="text-[22px] font-semibold tracking-tight text-brand-900 sm:text-2xl">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-[15px] text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div>}
      </div>
    </div>
  );
}

type Tone = "neutral" | "info" | "ok" | "warn" | "bad";
const TONE: Record<Tone, string> = {
  neutral: "bg-[#eef1f5] text-[#3d4a5c]",
  info: "bg-brand-50 text-brand-800",
  ok: "bg-ok-bg text-ok",
  warn: "bg-warn-bg text-warn",
  bad: "bg-bad-bg text-bad",
};

export function Badge({ tone = "neutral", icon: Icon, children }: { tone?: Tone; icon?: LucideIcon; children: ReactNode }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONE[tone]}`}>
      {Icon && <Icon className="h-3.5 w-3.5" aria-hidden />}
      {children}
    </span>
  );
}

/** Bilgi / uyarı / hata kutusu. Renk tek başına anlam taşımasın diye ikonlu. */
export function Notice({ tone = "info", title, children, className = "" }: { tone?: Exclude<Tone, "neutral">; title?: ReactNode; children?: ReactNode; className?: string }) {
  const Icon = tone === "ok" ? CheckCircle2 : tone === "warn" ? AlertTriangle : tone === "bad" ? XCircle : Info;
  const border = { info: "border-brand-200", ok: "border-[#b7dcc8]", warn: "border-[#efd3a3]", bad: "border-[#f3c0ba]" }[tone];
  return (
    <div className={`flex gap-3 rounded-md border px-4 py-3 text-sm ${TONE[tone]} ${border} ${className}`} role={tone === "bad" ? "alert" : undefined}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        {title && <div className="font-semibold">{title}</div>}
        {children && <div className={title ? "mt-0.5" : ""}>{children}</div>}
      </div>
    </div>
  );
}

const STATUS_TONE: Record<RecordStatus, Tone> = {
  present: "ok",
  manual: "info",
  excused: "neutral",
  flagged: "warn",
  rejected: "bad",
};

export function StatusBadge({ status }: { status: RecordStatus | null }) {
  if (!status) return <Badge>Yok</Badge>;
  return <Badge tone={STATUS_TONE[status]}>{STATUS_LABELS[status]}</Badge>;
}

export function FlagChips({ flags }: { flags: string[] }) {
  if (!flags.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {flags.map((f) => (
        <Badge key={f} tone="warn">
          {FLAG_LABELS[f] ?? f}
        </Badge>
      ))}
    </div>
  );
}

export function RiskBadge({ risk }: { risk: "ok" | "warning" | "failed" }) {
  if (risk === "failed") return <Badge tone="bad" icon={XCircle}>Devamsızlıktan kaldı</Badge>;
  if (risk === "warning") return <Badge tone="warn" icon={AlertTriangle}>Sınıra yakın</Badge>;
  return <Badge tone="ok">Devam ediyor</Badge>;
}

/** Açık yoklama göstergesi: sabit nokta + metin (yanıp sönmez, belgeler/DESIGN.md §7). */
export function LiveDot({ label = "Yoklama açık" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded bg-ok-bg px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-ok">
      <span className="h-1.5 w-1.5 rounded-full bg-ok" aria-hidden />
      {label}
    </span>
  );
}

export function ErrorBox({ error }: { error: string | null | undefined }) {
  if (!error) return null;
  return <Notice tone="bad">{error}</Notice>;
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-[10px] border border-line bg-white px-6 py-10 text-center">
      <p className="text-[15px] text-muted">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ className = "h-5 w-5" }: { className?: string }) {
  return <span role="status" aria-label="Yükleniyor" className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} />;
}

export function Loading({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-muted">
      <Spinner className="h-7 w-7 text-brand-700" />
      {label && <span className="text-sm">{label}</span>}
    </div>
  );
}
