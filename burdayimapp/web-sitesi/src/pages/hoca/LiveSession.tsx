/**
 * ============================================================================
 *  LiveSession.tsx — HOCA PROJEKSİYON EKRANI (canlı yoklama sayfası)
 * ============================================================================
 *  Adres (URL): /hoca/oturum/:id
 *    (web-sitesi/src/main.tsx içinde tanımlı; sadece hoca rolü "instructor" girebilir)
 *    :id = yoklama oturumunun kimliği. Hoca "Yoklama başlat" deyince bu sayfa açılır
 *    ve genelde sınıftaki projeksiyona yansıtılır.
 *
 *  Bu sayfa ne yapar?
 *   1. Oturum bilgisini ve o ana kadar katılanları sunucudan yükler.
 *   2. Sunucuya canlı bağlantı (SSE) açar; her 5 saniyede gelen yeni token'dan QR resmi çizer.
 *   3. Kamerası olmayanlar için 6 haneli yedek kodu ve QR geri sayım çubuğunu gösterir.
 *   4. Öğrenci okuttuğu anda adını listeye ekler, Katılan / Şüpheli sayaçlarını günceller.
 *   5. Şüpheli kayıtları onaylatır / reddettirir; eksik öğrencileri elle ekletir.
 *   6. Denetim günlüğünü (tüm okutma denemeleri) gösterir ve oturumu bitirir.
 *   7. Gizlilik modu (isimleri kısaltma) ve tam ekran (projeksiyon) desteği sunar.
 * ============================================================================
 */

// ── 1. İÇE AKTARMALAR (IMPORTS) ──
// React kancaları (hook), sayfa yönlendirme, QR resmi üreten kütüphane, ikonlar,
// projenin ortak arayüz parçaları ve sunucuyla konuşan api() fonksiyonu.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import QRCode from "qrcode";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Lightbulb,
  MapPin,
  Maximize2,
  Minimize2,
  RotateCcw,
  ShieldCheck,
  Square,
  UserPlus,
  WifiOff,
  X,
  XCircle,
} from "lucide-react";
import { ErrorBox, FlagChips, LiveDot, Loading, Logo, Spinner, StatusBadge } from "../../components/ui";
import { api, fmtTime, FLAG_LABELS, type AttendanceRecord, type Classroom } from "../../lib/api";

// ── 2. VERİ TİPLERİ (TypeScript) ──
// Sunucudan gelen verinin şeklini tanımlar; yanlış alan kullanılırsa derleme sırasında hata verir.
// 2a. SessionInfo: oturum bilgisi (ders, derslik, kaç saat, QR kaç saniyede yenilenir).
type SessionInfo = {
  id: string;
  hours: number;
  startedAt: string;
  endedAt: string | null;
  rotationSec: number;
  course: { id: string; code: string; name: string };
  classroom: Classroom | null;
};
// 2b. Detail: GET /api/sessions/:id cevabı — oturum + kayıtlar + kayıtlı öğrenci sayısı + eksikler.
type Detail = { session: SessionInfo; records: AttendanceRecord[]; enrolledCount: number; missing: { studentNo: string; fullName: string | null }[] };
// 2c. TokenEvt: canlı akıştan her 5 sn'de gelen "token" olayı (QR adresi, 6 haneli kod, sonraki değişim anı).
type TokenEvt = { token: string; url: string; code: string; rotationSec: number; nextAt: number; serverNow: number };
// 2d. Attempt: denetim günlüğündeki tek bir okutma denemesi (başarılı / şüpheli / reddedildi).
type Attempt = {
  id: string;
  result: "ok" | "flagged" | "rejected";
  reason: string;
  createdAt: string;
  ip: string | null;
  student: { fullName: string; studentNo: string | null };
  device: { label: string; status: string } | null;
};

// ── 3. SABİTLER VE YARDIMCI FONKSİYON ──
// 3a. REASON_LABELS: Sunucunun gönderdiği İngilizce sebep kodlarını Türkçe açıklamaya çevirir
//     (denetim günlüğünde "expired" yerine "Süresi geçmiş QR" yazsın diye).
const REASON_LABELS: Record<string, string> = {
  ok: "Başarılı",
  duplicate: "Tekrar okutma",
  expired: "Süresi geçmiş QR",
  invalid_token: "Geçersiz / sahte QR",
  invalid_code: "Hatalı kod",
  session_closed: "Oturum kapalı",
  not_enrolled: "Derse kayıtlı değil",
  device_unknown: "Tanınmayan cihaz",
  device_revoked: "Engelli cihaz",
  bad_signature: "Cihaz imzası geçersiz",
  shared_device: "Aynı cihazdan 2. hesap",
  no_student_no: "Öğrenci no yok",
  ...FLAG_LABELS,
};

// 3b. Buton stilleri (Tailwind CSS sınıfları) — her yerde tekrar yazmamak için sabitte tutulur.
/** Lacivert zemin üstünde ikincil buton. */
const NAVY_BTN = "btn btn-sm border border-white/20 bg-transparent text-white hover:bg-white/10 max-sm:min-h-11";
/** Telefonda küçük butonlar da 44px dokunma hedefi olsun. */
const TOUCH = "max-sm:min-h-11";

// 3c. maskName: Gizlilik modu için soyadını baş harfe indirir. Örn: "Ahmet Yılmaz" → "Ahmet Y."
//     Böylece projeksiyonda öğrencilerin tam adı herkese gösterilmez.
function maskName(name: string) {
  const parts = name.split(" ");
  if (parts.length < 2) return name;
  return `${parts.slice(0, -1).join(" ")} ${parts[parts.length - 1][0]}.`;
}

// ── 4. ANA SAYFA BİLEŞENİ: LiveSessionPage ──
// Adres çubuğundaki :id değerini okuyup o oturumun ekranını oluşturur.
export function LiveSessionPage() {
  const { id } = useParams();
  // 4a. DURUM (STATE) DEĞİŞKENLERİ — bunlar değişince React ekranı kendiliğinden yeniden çizer:
  //     detail = oturum verisi, error = hata mesajı, tok = son gelen QR token'ı, qr = QR resmi,
  //     connected = canlı bağlantı var mı, tab = sağ paneldeki açık sekme, privacy = isimler gizli mi,
  //     attempts = denetim günlüğü, fullscreen = tam ekranda mıyız.
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tok, setTok] = useState<TokenEvt | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [tab, setTab] = useState<"live" | "missing" | "audit">("live");
  const [privacy, setPrivacy] = useState(true);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [fullscreen, setFullscreen] = useState(() => typeof document !== "undefined" && !!document.fullscreenElement);
  // 4b. offset: Sunucu saati ile bilgisayar saati arasındaki fark (ms). Geri sayım doğru aksın diye tutulur.
  const offset = useRef(0);

  // ── 5. VERİ YÜKLEME ──
  // load: Oturum detayını sunucudan çeker (GET /api/sessions/:id). Sayfa açılınca bir kez çalışır;
  // kayıt silinince veya oturum bitince tekrar çağrılarak liste tazelenir.
  const load = useCallback(() => api<Detail>(`/api/sessions/${id}`).then(setDetail).catch((e) => setError(e.message)), [id]);
  useEffect(() => {
    load();
  }, [load]);

  // ── 6. ETKİLER (useEffect): CANLI BAĞLANTI VE ZAMANLAYICILAR ──
  // 6a. Tarayıcı tam ekrana girip çıktığında (ör. ESC tuşu) butonun yazısı/ikonu güncellensin.
  // Tam ekran butonunun ikonu/etiketi için durum takibi
  useEffect(() => {
    const f = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);

  // 6b. EN ÖNEMLİ BLOK — CANLI AKIŞ: EventSource ile /api/sessions/:id/stream adresine bağlanılır.
  //     Bağlantı açık kalır; sunucu olay gönderdikçe ekran sayfa YENİLENMEDEN güncellenir.
  //     Oturum zaten bittiyse bağlantı hiç açılmaz.
  // Canlı akış (SSE)
  useEffect(() => {
    if (!detail || detail.session.endedAt) return;
    const es = new EventSource(`/api/sessions/${id}/stream`);
    // Bağlantı açıldı / koptu → "Canlı" işareti ve "Bağlantı koptu" uyarısı bu değere göre gösterilir.
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    // "token" olayı: yeni QR geldi. Sunucu ile bilgisayar saat farkı hesaplanır, token state'e konur
    // (bu da aşağıdaki 6c bloğunu tetikleyip QR resmini yeniden çizer).
    es.addEventListener("token", (e) => {
      const t = JSON.parse((e as MessageEvent).data) as TokenEvt;
      offset.current = t.serverNow - Date.now();
      setTok(t);
      setConnected(true);
    });
    // "record" olayı: bir öğrenci okuttu ya da hoca karar verdi. Kayıt listeye eklenir (eskisi varsa
    // yerine konur), en yeni en üstte olacak şekilde sıralanır ve öğrenci "Eksikler"den çıkarılır.
    es.addEventListener("record", (e) => {
      const r = JSON.parse((e as MessageEvent).data) as AttendanceRecord;
      setDetail((d) => {
        if (!d) return d;
        const others = d.records.filter((x) => x.id !== r.id);
        return { ...d, records: [r, ...others].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)), missing: d.missing.filter((m) => m.studentNo !== r.student.studentNo) };
      });
    });
    // "removed": bir kayıt silindi → listeyi baştan yükle. "ended": oturum kapandı → bağlantıyı kapat, yenile.
    es.addEventListener("removed", () => load());
    es.addEventListener("ended", () => {
      es.close();
      load();
    });
    // Sayfadan çıkılınca bağlantıyı kapat (temizlik; arka planda açık bağlantı kalmasın).
    return () => es.close();
  }, [id, detail?.session.endedAt, !!detail, load]); // eslint-disable-line react-hooks/exhaustive-deps

  // 6c. QR RESMİ ÜRETME: Yeni token (tok) her geldiğinde içindeki adres "qrcode" kütüphanesiyle
  //     900 piksellik bir resme (data URL) çevrilir ve aşağıda <img> içinde gösterilir.
  useEffect(() => {
    if (!tok) return;
    QRCode.toDataURL(tok.url, { width: 900, margin: 1, errorCorrectionLevel: "M", color: { dark: "#0f172a", light: "#ffffff" } }).then(setQr);
  }, [tok]);

  // 6d. Denetim günlüğü sekmesi açıksa denemeleri her 4 saniyede bir sunucudan tekrar çeker (GET .../attempts).
  // Denetim günlüğü
  useEffect(() => {
    if (tab !== "audit") return;
    const f = () => api<{ attempts: Attempt[] }>(`/api/sessions/${id}/attempts`).then((r) => setAttempts(r.attempts)).catch(() => {});
    f();
    const t = setInterval(f, 4000);
    return () => clearInterval(t);
  }, [tab, id]);

  // ── 7. SAYAÇLAR ──
  // Katılan (reddedilmemiş) ve şüpheli kayıt sayısını hesaplar. useMemo: sadece veri değişince yeniden hesaplar.
  const counts = useMemo(() => {
    const rs = detail?.records ?? [];
    return {
      present: rs.filter((r) => r.status !== "rejected").length,
      flagged: rs.filter((r) => r.status === "flagged").length,
    };
  }, [detail]);

  // ── 8. BUTON İŞLEYİCİLERİ (HANDLERS) ──
  // 8a. decide: Şüpheli kaydı onaylar / reddeder (PATCH .../records/:recordId). approveDevice=true ise
  //     öğrencinin yeni telefonu da güvenilir sayılır. Güncel kayıt canlı akıştan "record" olayı olarak döner.
  async function decide(r: AttendanceRecord, status: "present" | "rejected" | "excused", approveDevice = false) {
    try {
      await api(`/api/sessions/${id}/records/${r.id}`, { method: "PATCH", body: { status, approveDevice } });
      if (detail?.session.endedAt) load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  // 8b. manual: "Eksikler" sekmesinden öğrenciyi elle ekler ya da mazeretli sayar (POST .../records).
  async function manual(studentNo: string, status: "manual" | "excused") {
    try {
      await api(`/api/sessions/${id}/records`, { body: { studentNo, status } });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  // 8c. endSession: Hocaya onay sorar, sonra oturumu kapatır (POST .../end). Ardından öğrenciler okutamaz.
  async function endSession() {
    if (!confirm("Yoklama oturumu kapatılsın mı? Kapatıldıktan sonra öğrenciler okutma yapamaz.")) return;
    await api(`/api/sessions/${id}/end`, { method: "POST" });
    load();
  }

  // ── 9. EKRANA ÇİZİM HAZIRLIĞI ──
  // 9a. Veri henüz gelmediyse "yükleniyor" simgesi (ya da hata kutusu) gösterilir.
  if (!detail) return <div className="p-6">{error ? <ErrorBox error={error} /> : <Loading />}</div>;
  // 9b. Kısa değişkenler: oturum bitti mi? Şüpheli kayıtlar listenin en üstünde olsun diye ayrıca sıralanır.
  const { session } = detail;
  const ended = !!session.endedAt;
  const flaggedFirst = [...detail.records].sort((a, b) => Number(b.status === "flagged") - Number(a.status === "flagged"));

  // 9c. QR kartının boyutu:
  // Projeksiyon (lg+): ekran yüksekliğine sığar, kaydırma yok. QR kartının genişliği başlık + kod satırı düşülerek hesaplanır.
  const qrWidth = "w-full max-w-[420px] lg:max-w-none lg:w-[min(640px,calc(100dvh_-_290px))]";

  // ── 10. EKRAN (JSX) ──
  // Lacivert zeminli düzen: üstte başlık çubuğu; altında solda QR alanı, sağda katılım paneli.
  return (
    <div className="flex min-h-screen flex-col bg-brand-900 text-white lg:h-dvh lg:overflow-hidden">
      {/* 10a. ÜST ÇUBUK: logo, ders kodu/adı, saat sayısı, başlama saati */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-white/10 px-4 py-3 sm:px-5 lg:flex-nowrap">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Logo className="h-9 w-9" />
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-white/70 tabular-nums">
              {session.course.code} · {session.hours} saat · başladı {fmtTime(session.startedAt)}
            </div>
            <div className="truncate text-lg leading-tight font-semibold">{session.course.name}</div>
          </div>
        </div>
        {/* Derslik bilgisi (geniş ekranda) ve canlı bağlantı varsa yanıp sönen "Canlı" noktası */}
        {session.classroom && (
          <div className="hidden shrink-0 items-center gap-1.5 text-sm text-white/75 xl:flex">
            <MapPin className="h-4 w-4" aria-hidden />
            {session.classroom.building} — {session.classroom.name}
          </div>
        )}
        {!ended && connected && (
          <div className="hidden shrink-0 md:block">
            <LiveDot />
          </div>
        )}
        {/* 10b. Butonlar: isimleri gizle/göster, tam ekran, ders sayfasına dön, oturumu bitir */}
        <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:shrink-0">
          <button className={NAVY_BTN} onClick={() => setPrivacy((p) => !p)}>
            {privacy ? <Eye className="h-4 w-4" aria-hidden /> : <EyeOff className="h-4 w-4" aria-hidden />}
            {privacy ? "İsimleri göster" : "İsimleri gizle"}
          </button>
          <button className={NAVY_BTN} onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}>
            {fullscreen ? <Minimize2 className="h-4 w-4" aria-hidden /> : <Maximize2 className="h-4 w-4" aria-hidden />}
            {fullscreen ? "Tam ekrandan çık" : "Tam ekran"}
          </button>
          <Link to={`/hoca/ders/${session.course.id}`} className={NAVY_BTN}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Ders sayfası
          </Link>
          {!ended && (
            <button className={`btn-danger btn-sm ${TOUCH}`} onClick={endSession}>
              <Square className="h-3.5 w-3.5" fill="currentColor" aria-hidden />
              Oturumu bitir
            </button>
          )}
        </div>
      </header>

      {/* 10c. Hata mesajı kutusu (bir işlem başarısız olursa görünür) */}
      {error && (
        <div className="px-4 pt-4 sm:px-5">
          <ErrorBox error={error} />
        </div>
      )}

      {/* 10d. ANA ALAN: geniş ekranda 5 sütunlu ızgara — 3 sütun QR alanı, 2 sütun katılım paneli */}
      <div className="grid flex-1 grid-cols-1 gap-5 p-4 sm:p-5 lg:min-h-0 lg:grid-cols-5">
        {/* QR alanı */}
        <section className="flex min-h-0 flex-col items-center justify-center lg:col-span-3" aria-label="Yoklama kodu">
          {/* 10e. Oturum bittiyse özet kartı (kaç kişi katıldı), bitmediyse dönen QR kodu gösterilir */}
          {ended ? (
            <div className="w-full max-w-xl rounded-[10px] bg-white px-6 py-12 text-center text-ink sm:px-10">
              <CheckCircle2 className="animate-settle mx-auto h-12 w-12 text-ok" strokeWidth={1.75} aria-hidden />
              <h2 className="mt-4 text-2xl font-semibold text-brand-900">Yoklama oturumu kapandı</h2>
              <p className="mt-2 text-muted tabular-nums">
                {counts.present} / {detail.enrolledCount} öğrenci katıldı{counts.flagged ? ` · ${counts.flagged} şüpheli kayıt kararınızı bekliyor` : ""}.
              </p>
              <Link to={`/hoca/ders/${session.course.id}`} className={`btn-primary mt-6 ${TOUCH}`}>
                <ArrowLeft className="h-4 w-4" aria-hidden />
                Ders sayfasına dön
              </Link>
            </div>
          ) : (
            <>
              {/* QR kartı: resim hazır değilse dönen simge; bağlantı koptuysa üstüne uyarı perdesi */}
              <div className={`relative rounded-[10px] bg-white p-4 ${qrWidth}`}>
                {qr ? (
                  <img src={qr} alt="Yoklama QR kodu" className="aspect-square w-full [image-rendering:pixelated]" />
                ) : (
                  <div className="flex aspect-square w-full items-center justify-center rounded-md bg-line text-muted">
                    <Spinner className="h-7 w-7" />
                  </div>
                )}
                {!connected && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-[10px] bg-white/90 px-6 text-center font-semibold text-bad" role="status">
                    <WifiOff className="h-6 w-6" aria-hidden />
                    Bağlantı koptu, yeniden bağlanılıyor…
                  </div>
                )}
              </div>
              {/* Geri sayım çubuğu: QR'ın değişmesine ne kadar kaldığını gösterir (en alttaki Countdown bileşeni) */}
              {tok && <Countdown tok={tok} offset={offset} className={qrWidth} />}
              {/* 10f. Kamerası olmayanlar için 6 haneli yedek kod, "123 456" biçiminde büyük yazılır */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-center">
                <div>
                  <div className="text-xs font-semibold tracking-wide text-white/70 uppercase">Kamera yoksa kod</div>
                  <div className="mt-1 font-mono text-4xl leading-none font-semibold tracking-[0.2em] text-white tabular-nums sm:text-5xl">
                    {tok ? `${tok.code.slice(0, 3)} ${tok.code.slice(3)}` : "··· ···"}
                  </div>
                </div>
                <div className="text-left text-sm text-white/75">
                  Uygulamadan <b className="font-semibold text-white">QR Okut</b>'a basın
                  <br />
                  veya telefon kamerasıyla okutun.
                </div>
              </div>
            </>
          )}
        </section>

        {/* Sağ panel */}
        <section className="flex min-h-0 flex-col gap-3 lg:col-span-2" aria-label="Katılım">
          {/* 10g. SAYAÇ KUTULARI: Katılan / kayıtlı öğrenci sayısı ve onay bekleyen şüpheli sayısı */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="rounded-[10px] border border-white/15 p-4 text-center lg:p-5">
              <div className="flex items-center justify-center gap-2 text-xs font-semibold tracking-wide text-white/70 uppercase before:h-0.5 before:w-4 before:bg-gold-500 before:content-['']">
                Katılan
              </div>
              <div className="mt-2 text-6xl leading-none font-bold text-white tabular-nums xl:text-7xl">{counts.present}</div>
              <div className="mt-2 text-sm text-white/70 tabular-nums">/ {detail.enrolledCount} kayıtlı</div>
            </div>
            <div className={`rounded-[10px] border p-4 text-center lg:p-5 ${counts.flagged ? "border-gold-500" : "border-white/15"}`}>
              <div className={`flex items-center justify-center gap-1.5 text-xs font-semibold tracking-wide uppercase ${counts.flagged ? "text-gold-400" : "text-white/70"}`}>
                {counts.flagged > 0 && <AlertTriangle className="h-3.5 w-3.5" aria-hidden />}
                Şüpheli
              </div>
              <div className={`mt-2 text-6xl leading-none font-bold tabular-nums xl:text-7xl ${counts.flagged ? "text-gold-400" : "text-white/40"}`}>{counts.flagged}</div>
              <div className="mt-2 text-sm text-white/70">onay bekliyor</div>
            </div>
          </div>
          {/* İpucu: sayacı sınıftaki gerçek kişi sayısıyla karşılaştırmak sahte okutmayı yakalamaya yarar */}
          <p className="flex items-start gap-2 px-1 text-xs text-white/70">
            <Lightbulb className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
            Sayacı sınıftaki kişi sayısıyla karşılaştırın — fark varsa şüpheli kayıtları kontrol edin.
          </p>

          {/* 10h. SEKMELİ LİSTE: Katılanlar / Eksikler / Denetim günlüğü */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[10px] bg-white text-ink">
            {/* Sekme başlıkları — tıklanınca "tab" state'i değişir ve alttaki liste değişir */}
            <div className="flex overflow-x-auto overflow-y-hidden border-b border-line px-2" role="tablist">
              {([["live", `Katılanlar (${detail.records.length})`], ["missing", `Eksikler (${detail.missing.length})`], ["audit", "Denetim günlüğü"]] as const).map(([k, label]) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => setTab(k)}
                  className={`-mb-px min-h-11 shrink-0 border-b-2 px-3 text-sm font-semibold whitespace-nowrap tabular-nums transition-colors duration-150 ${
                    tab === k ? "border-brand-700 text-brand-700" : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="max-h-[60vh] flex-1 overflow-y-auto lg:max-h-none">
              {/* 10i. "Katılanlar" sekmesi: şüpheliler sarı zeminle üstte; her satırda isim, numara, saat, mesafe, yöntem */}
              {tab === "live" && (
                <ul className="divide-y divide-line">
                  {flaggedFirst.length === 0 && <li className="px-6 py-10 text-center text-sm text-muted">Henüz katılım yok. QR kodun okutulması bekleniyor.</li>}
                  {flaggedFirst.map((r) => (
                    <li key={r.id} className={`px-4 py-3 ${r.status === "flagged" ? "bg-warn-bg" : ""}`}>
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-ink">{privacy ? maskName(r.student.fullName) : r.student.fullName}</div>
                          <div className="text-xs text-muted tabular-nums">
                            {privacy ? `${r.student.studentNo?.slice(0, 4)}••••` : r.student.studentNo} · {fmtTime(r.createdAt)}
                            {r.distanceM != null && ` · ${r.distanceM} m (±${r.accuracyM})`}
                            {r.method !== "qr" && ` · ${r.method === "code" ? "kod" : "manuel"}`}
                          </div>
                        </div>
                        <StatusBadge status={r.status} />
                      </div>
                      {/* Şüphe sebepleri (etiketler) ve şüpheli kayıt için Onayla / Onayla + cihazı tanı / Reddet butonları */}
                      {r.flagReasons.length > 0 && (
                        <div className="mt-1.5">
                          <FlagChips flags={r.flagReasons} />
                        </div>
                      )}
                      {r.device?.note && r.status === "flagged" && <div className="mt-1 text-xs text-warn">{r.device.note}</div>}
                      {r.status === "flagged" && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <button className={`btn-success btn-sm ${TOUCH}`} onClick={() => decide(r, "present")}>
                            <Check className="h-4 w-4" aria-hidden />
                            Onayla
                          </button>
                          {r.flagReasons.includes("new_device") && r.device?.status === "pending" && (
                            <button className={`btn-secondary btn-sm ${TOUCH}`} onClick={() => decide(r, "present", true)}>
                              <ShieldCheck className="h-4 w-4" aria-hidden />
                              Onayla + cihazı tanı
                            </button>
                          )}
                          <button className={`btn-danger btn-sm ${TOUCH}`} onClick={() => decide(r, "rejected")}>
                            <X className="h-4 w-4" aria-hidden />
                            Reddet
                          </button>
                        </div>
                      )}
                      {/* Reddedilmiş kaydı geri alma: kaydı "katıldı" olarak işaretler */}
                      {r.status === "rejected" && (
                        <button
                          className="mt-1 inline-flex min-h-8 items-center gap-1.5 text-xs font-semibold text-brand-700 transition-colors duration-150 hover:text-brand-800 hover:underline max-sm:min-h-11"
                          onClick={() => decide(r, "present")}
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                          Kararı geri al (katıldı say)
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {/* 10j. "Eksikler" sekmesi: derse kayıtlı olup okutmayanlar; Manuel ekle / Mazeretli butonları */}
              {tab === "missing" && (
                <ul className="divide-y divide-line">
                  {detail.missing.length === 0 && <li className="px-6 py-10 text-center text-sm text-muted">Tüm öğrenciler katıldı.</li>}
                  {detail.missing.map((m) => (
                    <li key={m.studentNo} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-ink">{privacy ? maskName(m.fullName ?? "—") : (m.fullName ?? "—")}</div>
                        <div className="font-mono text-xs text-muted">{m.studentNo}</div>
                      </div>
                      <div className="flex gap-1.5">
                        <button className={`btn-secondary btn-sm ${TOUCH}`} onClick={() => manual(m.studentNo, "manual")}>
                          <UserPlus className="h-4 w-4" aria-hidden />
                          Manuel ekle
                        </button>
                        <button className={`btn-secondary btn-sm ${TOUCH}`} onClick={() => manual(m.studentNo, "excused")}>
                          Mazeretli
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {/* 10k. "Denetim günlüğü" sekmesi: tüm okutma denemeleri; sonuç ikon + renkle, sebep Türkçe gösterilir */}
              {tab === "audit" && (
                <ul className="divide-y divide-line text-sm">
                  {attempts.length === 0 && <li className="px-6 py-10 text-center text-sm text-muted">Henüz deneme yok.</li>}
                  {attempts.map((a) => {
                    const Icon = a.result === "ok" ? CheckCircle2 : a.result === "flagged" ? AlertTriangle : XCircle;
                    const color = a.result === "ok" ? "text-ok" : a.result === "flagged" ? "text-warn" : "text-bad";
                    return (
                      <li key={a.id} className="flex items-start gap-3 px-4 py-2.5">
                        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} aria-hidden />
                        <div className="min-w-0 flex-1">
                          <div className="flex justify-between gap-2">
                            <span className="truncate font-medium text-ink">{privacy ? maskName(a.student.fullName) : a.student.fullName}</span>
                            <span className="shrink-0 text-xs text-muted tabular-nums">{fmtTime(a.createdAt)}</span>
                          </div>
                          <div className="text-xs text-ink">{a.reason.split(",").map((x) => REASON_LABELS[x] ?? x).join(" · ")}</div>
                          <div className="text-[11px] text-muted">
                            {a.device?.label ?? "cihaz yok"}
                            {a.ip && !privacy ? ` · ${a.ip}` : ""}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

// ── 11. YARDIMCI BİLEŞEN: Countdown (QR geri sayım çubuğu) ──
// Sarı çubuk, QR'ın bir sonraki değişimine kalan süreyi yüzde olarak gösterir.
// requestAnimationFrame ile saniyede ~60 kez güncellenir; offset sayesinde sunucu saatine göre hesaplar.
function Countdown({ tok, offset, className = "" }: { tok: TokenEvt; offset: React.RefObject<number>; className?: string }) {
  const [pct, setPct] = useState(100);
  useEffect(() => {
    let raf = 0;
    const total = tok.rotationSec * 1000;
    const loop = () => {
      const remaining = tok.nextAt - (Date.now() + (offset.current ?? 0));
      setPct(Math.max(0, Math.min(100, (remaining / total) * 100)));
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [tok, offset]);
  // Çubuğun kendisi: genişliği kalan süre yüzdesi kadardır; altında kısa açıklama yazısı vardır.
  return (
    <div className={`mt-3 ${className}`}>
      <div className="h-1 overflow-hidden rounded-full bg-white/15">
        <div className="h-full rounded-full bg-gold-500" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1.5 text-center text-xs text-white/60">QR kod her {tok.rotationSec} saniyede yenilenir · ekran görüntüsü işe yaramaz</div>
    </div>
  );
}
