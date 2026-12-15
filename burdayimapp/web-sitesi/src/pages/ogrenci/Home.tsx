/**
 * ─────────────────────────────────────────────────────────────────────────────
 * DOSYA: web-sitesi/src/pages/ogrenci/Home.tsx — ÖĞRENCİ ANA SAYFASI ("Derslerim")
 * ─────────────────────────────────────────────────────────────────────────────
 * ADRES: /ogrenci  (main.tsx'te tanımlı; sadece "öğrenci" rolü girebilir)
 * Kullandığı API: GET /api/me/attendance (her 15 saniyede bir yenilenir)
 *
 * NE YAPAR?
 *   1. Öğrencinin kayıtlı olduğu dersleri ve her dersteki devamsızlık durumunu getirir.
 *   2. Şu an yoklaması açık olan dersleri üstte "yoklama açık" diye vurgular.
 *   3. "Yoklama ver" butonuyla QR okutma sayfasına (/ogrenci/okut) yönlendirir.
 *   4. Cihaz durumu uyarıları gösterir (desteklenmiyor / onay bekliyor / engellenmiş).
 *   5. Her ders için devamsızlık çubuğu, risk rozeti ve tıklayınca açılan oturum listesi gösterir.
 *   6. Uygulamayı telefonun ana ekranına ekleme ipucu verir.
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ── 1. İÇE AKTARMALAR ──
// React, sayfa linkleri, ikonlar, ortak arayüz bileşenleri ve API / giriş / cihaz / konum yardımcıları.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Clock, QrCode } from "lucide-react";
import { AppShell, Empty, ErrorBox, FlagChips, LiveDot, Loading, Notice, PageHeader, RiskBadge, StatusBadge } from "../../components/ui";
import { api, fmtDateTime, type RecordStatus } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { ensureDevice, type Device } from "../../lib/device";
import { startLocation } from "../../lib/geo";

// ── 2. VERİ TİPİ: SUNUCUDAN GELEN DERS ÖZETİ ──
// Her ders için: toplam/işlenen saat, devamsızlık saati, devamsızlık sınırı, onay bekleyen
// yoklama sayısı, risk durumu (ok / warning / failed) ve geçmiş oturumların listesi.
type CourseSummary = {
  id: string;
  code: string;
  name: string;
  term: string;
  instructor: string;
  totalHours: number;
  absenceLimitPct: number;
  activeSessionId: string | null;
  heldHours: number;
  absentHours: number;
  limitHours: number;
  pending: number;
  risk: "ok" | "warning" | "failed";
  sessions: { id: string; startedAt: string; hours: number; active: boolean; classroom: string | null; status: RecordStatus | null; flags: string[] }[];
};

// 2a. Risk durumuna göre devamsızlık çubuğunun rengi: yeşil / sarı / kırmızı.
const BAR: Record<CourseSummary["risk"], string> = { ok: "bg-ok", warning: "bg-warn", failed: "bg-bad" };

export function StudentHome() {
  // ── 3. DURUM (STATE) DEĞİŞKENLERİ ──
  // courses: ders listesi (null = henüz yükleniyor), device: bu telefonun cihaz kaydı,
  // error: hata mesajı, open: detayı açılmış olan dersin id'si.
  const { user } = useAuth();
  const [courses, setCourses] = useState<CourseSummary[] | null>(null);
  const [device, setDevice] = useState<Device | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  // ── 4. VERİ YÜKLEME ──
  useEffect(() => {
    // 4a. Konumu önceden başlat ki "Yoklama ver"e basınca hazır olsun.
    startLocation();
    // 4b. Dersleri ve devamsızlık bilgisini sunucudan getir; her 15 sn'de bir tekrarla
    //     (hoca yoklama açınca sayfa yenilenmeden görünsün diye).
    const load = () =>
      api<{ courses: CourseSummary[] }>("/api/me/attendance")
        .then((r) => setCourses(r.courses))
        .catch((e) => setError(e.message));
    load();
    const t = setInterval(load, 15_000);
    // 4c. Bu telefonun cihaz anahtarını kaydet/kontrol et (cihaz uyarıları için).
    if (user) ensureDevice(user.id).then(setDevice).catch(() => setDevice(undefined));
    // 4d. Sayfadan çıkınca zamanlayıcıyı durdur.
    return () => clearInterval(t);
  }, [user]);

  // ── 5. YOKLAMASI AÇIK DERSLER ──
  // Aktif oturumu olan ama öğrencinin henüz yoklama vermediği dersler.
  const active = courses?.filter((c) => c.activeSessionId && !c.sessions.find((s) => s.active)?.status) ?? [];

  // ── 6. SAYFA GÖRÜNÜMÜ (JSX) ──
  return (
    <AppShell>
      {/* 6a. Başlık: öğrencinin adı ve öğrenci numarası */}
      <PageHeader
        eyebrow="Öğrenci"
        title={user?.fullName ?? "Derslerim"}
        description={user?.studentNo ? <>Öğrenci no: <span className="tabular-nums">{user.studentNo}</span></> : undefined}
      />

      {/* 6b. Cihaz uyarıları: tarayıcı desteklemiyor / cihaz onay bekliyor / cihaz engellenmiş */}
      {device === null && (
        <Notice tone="warn" className="mb-4">
          Tarayıcınız cihaz doğrulamasını desteklemiyor (gizli sekme olabilir). Yoklamalarınız hoca onayına düşecektir.
        </Notice>
      )}
      {device?.status === "pending" && (
        <Notice tone="warn" title="Bu cihaz onay bekliyor." className="mb-4">
          Hesabınıza yeni bir cihazdan giriş yaptınız. Hocanız onaylayana kadar yoklamalarınız "şüpheli" olarak işaretlenir.
          {device.note && <div className="mt-1 text-xs">{device.note}</div>}
        </Notice>
      )}
      {device?.status === "revoked" && (
        <Notice tone="bad" className="mb-4">
          Bu cihaz hesabınız için engellenmiş. Hocanızla iletişime geçin.
        </Notice>
      )}

      {/* 6c. Üst kart: yoklaması açık dersler (canlı nokta ile) + "Yoklama ver" butonu */}
      <section className={`card mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between ${active.length ? "border-[#b7dcc8]" : ""}`}>
        <div className="min-w-0">
          {active.length ? (
            <>
              <LiveDot />
              <p className="mt-2 text-[15px] text-ink">
                <span className="font-semibold">{active.map((c) => c.code).join(", ")}</span> için yoklama açık.
              </p>
            </>
          ) : (
            <p className="text-[15px] text-muted">Derste yoklama açıldığında QR kodu buradan okutun.</p>
          )}
        </div>
        <Link to="/ogrenci/okut" className="btn-gold min-h-12 w-full px-6 text-base sm:w-auto">
          <QrCode className="h-5 w-5" aria-hidden />
          Yoklama ver
        </Link>
      </section>

      {/* 6d. Veri yüklenirken hata olursa göster */}
      {error && (
        <div className="mb-6">
          <ErrorBox error={error} />
        </div>
      )}
      {/* 6e. "Derslerim" listesi: yükleniyor / hiç ders yok / ders kartları */}
      <h2 className="mb-3 text-xs font-semibold tracking-wide text-muted uppercase">Derslerim</h2>
      {!courses ? (
        <Loading />
      ) : courses.length === 0 ? (
        <Empty>
          Henüz kayıtlı olduğunuz bir ders görünmüyor. Hocanız öğrenci numaranızı (<span className="tabular-nums">{user?.studentNo}</span>) ders listesine eklediğinde burada görünecek.
        </Empty>
      ) : (
        <div className="space-y-3">
          {courses.map((c) => {
            // 6f. Devamsızlık yüzdesi (çubuğun doluluğu, en fazla %100) ve kartın açık olup olmadığı.
            const pct = c.limitHours ? Math.min(100, (c.absentHours / c.limitHours) * 100) : 0;
            const isOpen = open === c.id;
            return (
              <div key={c.id} className="card p-0">
                {/* 6g. Ders kartı başlığı (tıklanınca oturum listesi açılır/kapanır) */}
                <button
                  className="w-full cursor-pointer rounded-[10px] p-4 text-left sm:p-5"
                  aria-expanded={isOpen}
                  aria-controls={`sessions-${c.id}`}
                  onClick={() => setOpen(isOpen ? null : c.id)}
                >
                  {/* Ders kodu, adı, hocası + sağda risk rozeti ve aç/kapa oku */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-brand-700">{c.code}</div>
                      <div className="mt-0.5 font-semibold text-brand-900">{c.name}</div>
                      <div className="text-[13px] text-muted">{c.instructor}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <RiskBadge risk={c.risk} />
                      <ChevronDown className={`h-5 w-5 text-muted ${isOpen ? "rotate-180" : ""}`} aria-hidden />
                    </div>
                  </div>
                  {/* 6h. Devamsızlık bilgisi: "X / Y saat", renkli ilerleme çubuğu, onay bekleyenler */}
                  <div className="mt-4">
                    <div className="mb-1.5 flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-[13px] text-muted tabular-nums">
                      <span>
                        Devamsızlık: <b className="font-semibold text-ink">{c.absentHours}</b> / {c.limitHours} saat
                      </span>
                      <span>{c.heldHours} saat ders yapıldı</span>
                    </div>
                    <div
                      className="h-1.5 overflow-hidden rounded-full bg-line"
                      role="progressbar"
                      aria-label={`${c.code} devamsızlık`}
                      aria-valuemin={0}
                      aria-valuemax={c.limitHours}
                      aria-valuenow={Math.min(c.absentHours, c.limitHours)}
                    >
                      <div className={`h-full rounded-full ${BAR[c.risk]}`} style={{ width: `${pct}%` }} />
                    </div>
                    {c.pending > 0 && (
                      <div className="mt-2 flex items-center gap-1.5 text-[13px] text-warn">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        <span>
                          <span className="tabular-nums">{c.pending}</span> yoklama hoca onayı bekliyor
                        </span>
                      </div>
                    )}
                  </div>
                </button>
                {/* 6i. Açılır oturum listesi: tarih, saat, derslik, şüphe etiketleri ve yoklama durumu */}
                {isOpen && (
                  <ul id={`sessions-${c.id}`} className="mx-4 divide-y divide-line border-t border-line sm:mx-5">
                    {c.sessions.length === 0 && <li className="py-3 text-sm text-muted">Henüz oturum yok.</li>}
                    {c.sessions.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                        <div className="min-w-0">
                          <div className="font-medium text-ink tabular-nums">
                            {fmtDateTime(s.startedAt)} · {s.hours} saat
                          </div>
                          {s.classroom && <div className="text-[13px] text-muted">{s.classroom}</div>}
                          {s.flags.length > 0 && (
                            <div className="mt-1">
                              <FlagChips flags={s.flags} />
                            </div>
                          )}
                        </div>
                        {/* Oturum hâlâ açıksa ve yoklama verilmediyse "Açık", değilse durum rozeti */}
                        {s.active && !s.status ? <LiveDot label="Açık" /> : <StatusBadge status={s.status} />}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 6j. "Ana ekrana ekle" ipucu (aşağıdaki yardımcı bileşen) */}
      <InstallHint />
    </AppShell>
  );
}

// ── 7. YARDIMCI BİLEŞEN: ANA EKRANA EKLEME İPUCU ──
// Site zaten uygulama gibi (ana ekrandan) açıldıysa hiçbir şey göstermez.
// Değilse iPhone için Safari, diğerleri için tarayıcı menüsü talimatı verir.
function InstallHint() {
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
  if (standalone) return null;
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  return (
    <Notice tone="info" title="İpucu" className="mt-8">
      Uygulamayı ana ekrana ekleyin — daha hızlı açılır ve cihaz doğrulamanız korunur.{" "}
      {ios ? "Safari'de Paylaş → \"Ana Ekrana Ekle\"." : "Tarayıcı menüsünden \"Ana ekrana ekle / Uygulamayı yükle\"."}
    </Notice>
  );
}
