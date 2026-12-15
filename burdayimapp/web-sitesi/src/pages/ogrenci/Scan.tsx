/**
 * ─────────────────────────────────────────────────────────────────────────────
 * DOSYA: web-sitesi/src/pages/ogrenci/Scan.tsx — "YOKLAMA VER" SAYFASI (QR OKUTMA / KOD GİRME)
 * ─────────────────────────────────────────────────────────────────────────────
 * ADRES: /ogrenci/okut  (main.tsx'te tanımlı; sadece "öğrenci" rolü girebilir)
 *
 * NE YAPAR?
 *   1. Sayfa açılınca konum almaya başlar ve bu telefonun cihaz anahtarını hazırlar.
 *   2. "QR Okut" modunda arka kamerayı açar; projeksiyondaki QR kodu okur.
 *   3. "Kod Gir" modunda 6 haneli kodu girmeye izin verir (kamera çalışmazsa yedek yol).
 *   4. Okunan token'ı / kodu lib/scan.ts aracılığıyla sunucuya gönderir.
 *   5. Sonuç gelince telefonu titretir ve ResultView ile sonuç ekranını gösterir.
 *   6. Kamera izni yoksa veya konum kapalıysa öğrenciyi uyarır.
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ── 1. İÇE AKTARMALAR ──
// React araçları, sayfa yönlendirme, QR okuyucu kütüphanesi (qr-scanner), ikonlar,
// ortak arayüz bileşenleri ve projenin konum / okutma / cihaz yardımcıları.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import QrScanner from "qr-scanner";
import { Keyboard, QrCode, Send } from "lucide-react";
import { AppShell, ErrorBox, Notice, PageHeader, Spinner } from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { startLocation, locationDenied } from "../../lib/geo";
import { extractToken, submitCode, submitToken } from "../../lib/scan";
import type { ScanResult } from "../../lib/api";
import { ResultView } from "./ResultView";
import { ensureDevice } from "../../lib/device";

export function ScanPage() {
  // ── 2. DURUM (STATE) DEĞİŞKENLERİ ──
  // 2a. Giriş yapan kullanıcı ve sayfa değiştirme fonksiyonu.
  const { user } = useAuth();
  const nav = useNavigate();
  // 2b. Ref'ler: video elemanı, QR okuyucu nesnesi ve "şu an gönderiliyor mu" bayrağı.
  //     busyRef, aynı QR'ın saniyede defalarca gönderilmesini engeller.
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const busyRef = useRef(false);
  // 2c. Ekranı etkileyen durumlar: mod (kamera/kod), yükleniyor, sonuç, hata mesajları, girilen kod.
  const [mode, setMode] = useState<"camera" | "code">("camera");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [camError, setCamError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [, force] = useState(0);

  // ── 3. SAYFA AÇILINCA: KONUM + CİHAZ HAZIRLIĞI ──
  // GPS'i erkenden başlatır (okutma anında konum hazır olsun) ve cihaz anahtarını kaydeder.
  // Her 2 saniyede sayfayı tazeler ki konum izni uyarısı güncel kalsın.
  useEffect(() => {
    startLocation();
    if (user) ensureDevice(user.id).catch(() => {});
    const t = setInterval(() => force((x) => x + 1), 2000); // konum izni durumunu güncelle
    return () => clearInterval(t);
  }, [user]);

  // ── 4. GÖNDERME SONUCUNU İŞLEME (ortak fonksiyon) ──
  // QR da kod da buradan geçer: yükleniyor göster → sonucu bekle → sonucu kaydet.
  async function handle(promise: Promise<ScanResult>) {
    setBusy(true);
    setError(null);
    try {
      // 4a. Başarılı cevap: sonucu sakla, telefonu titret (katıldıysa kısa, değilse üç kez).
      const r = await promise;
      setResult(r);
      navigator.vibrate?.(r.result === "present" ? 80 : [60, 60, 60]);
    } catch (e) {
      // 4b. Ağ/sunucu hatası: mesajı göster ve kamerayı yeniden başlat ki tekrar denenebilsin.
      setError((e as Error).message);
      busyRef.current = false;
      scannerRef.current?.start().catch(() => {});
    } finally {
      setBusy(false);
    }
  }

  // ── 5. KAMERA VE QR OKUYUCU ──
  // Sadece kamera modundayken ve henüz sonuç yokken çalışır.
  useEffect(() => {
    if (mode !== "camera" || result || !videoRef.current || !user) return;
    // 5a. QR okuyucuyu video elemanına bağla; her QR algılandığında içindeki fonksiyon çalışır.
    const scanner = new QrScanner(
      videoRef.current,
      (res) => {
        if (busyRef.current) return;
        // 5b. QR içinden yoklama token'ını çıkar; bizim QR'ımız değilse uyar.
        const token = extractToken(res.data);
        if (!token) {
          setError("Bu bir Burdayım yoklama QR kodu değil.");
          return;
        }
        // 5c. Geçerli token: kamerayı durdur ve sunucuya gönder.
        busyRef.current = true;
        scanner.stop();
        handle(submitToken(token, user.id));
      },
      { preferredCamera: "environment", highlightScanRegion: false, highlightCodeOutline: true, maxScansPerSecond: 10 },
    );
    scannerRef.current = scanner;
    // 5d. Kamerayı başlat; izin verilmezse veya HTTPS yoksa anlaşılır bir hata göster.
    scanner.start().catch((e) => {
      setCamError(
        String(e).includes("NotAllowed") || String(e).includes("Permission")
          ? "Kamera izni verilmedi. Tarayıcı ayarlarından kamera iznini açın veya 6 haneli kodu girin."
          : "Kamera açılamadı. (HTTPS gerekli) 6 haneli kodu kullanabilirsiniz.",
      );
    });
    // 5e. Sayfadan çıkınca / mod değişince kamerayı kapat (pil ve gizlilik için).
    return () => {
      scanner.destroy();
      scannerRef.current = null;
    };
  }, [mode, result, user]);

  // ── 6. BUTON İŞLEYİCİLERİ ──
  // 6a. "Tekrar okut": her şeyi sıfırla; sonuç silinince kamera otomatik yeniden açılır.
  function retry() {
    busyRef.current = false;
    setResult(null);
    setError(null);
    setCode("");
  }

  // 6b. Kod formu gönderilince: 6 hane tamamsa kodu sunucuya gönder.
  function sendCode(e: FormEvent) {
    e.preventDefault();
    if (!user || code.length !== 6) return;
    handle(submitCode(code, user.id));
  }

  // ── 7. SONUÇ VARSA: SONUÇ EKRANINI GÖSTER ──
  if (result) {
    return (
      <AppShell>
        <div className="py-6 sm:py-8">
          <ResultView result={result} onRetry={retry} onHome={() => nav("/ogrenci")} />
        </div>
      </AppShell>
    );
  }

  // ── 8. SEKME BUTONU STİLİ (yardımcı) ──
  // Seçili sekme renkli, diğeri sade görünür.
  const tab = (active: boolean) =>
    `flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded text-sm font-semibold transition-colors duration-150 ${
      active ? "bg-brand-100 text-brand-800" : "text-muted hover:bg-canvas hover:text-ink"
    }`;

  // ── 9. SAYFA GÖRÜNÜMÜ (JSX) ──
  return (
    <AppShell>
      <div className="mx-auto max-w-md">
        {/* 9a. Sayfa başlığı ve kısa açıklama */}
        <PageHeader eyebrow="Öğrenci" title="Yoklama ver" description="Derslikte yansıtılan QR kodu okutun ya da altındaki 6 haneli kodu girin." />

        {/* 9b. Mod seçimi: "QR Okut" / "Kod Gir" sekmeleri */}
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-md border border-line bg-white p-1" role="group" aria-label="Yoklama yöntemi">
          <button type="button" aria-pressed={mode === "camera"} onClick={() => setMode("camera")} className={tab(mode === "camera")}>
            <QrCode className="h-4 w-4" aria-hidden />
            QR Okut
          </button>
          <button type="button" aria-pressed={mode === "code"} onClick={() => setMode("code")} className={tab(mode === "code")}>
            <Keyboard className="h-4 w-4" aria-hidden />
            Kod Gir
          </button>
        </div>

        {/* 9c. Konum izni kapalıysa uyarı: yoklama alınır ama hoca onayına düşer */}
        {locationDenied() && (
          <Notice tone="warn" className="mb-4">
            Konum izni kapalı. Yoklamanız yine alınır ama hoca onayına düşer. Tarayıcı ayarlarından konum iznini açmanızı öneririz.
          </Notice>
        )}

        {/* 9d. Kamera modu ise kamera görüntüsü, değilse kod giriş formu */}
        {mode === "camera" ? (
          <div>
            {/* 9e. Kamera kutusu: video + köşe çerçevesi + "gönderiliyor" katmanı + kamera hatası */}
            <div className="relative aspect-square overflow-hidden rounded-[10px] bg-brand-900">
              <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
              {/* Okuma alanı: ince beyaz köşe çerçevesi (qr-scanner'ın orta 2/3 bölgesiyle hizalı) */}
              {!camError && (
                <div className="pointer-events-none absolute inset-[16.67%]" aria-hidden>
                  <span className="absolute top-0 left-0 h-8 w-8 rounded-tl-md border-t-2 border-l-2 border-white/90" />
                  <span className="absolute top-0 right-0 h-8 w-8 rounded-tr-md border-t-2 border-r-2 border-white/90" />
                  <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-md border-b-2 border-l-2 border-white/90" />
                  <span className="absolute right-0 bottom-0 h-8 w-8 rounded-br-md border-r-2 border-b-2 border-white/90" />
                </div>
              )}
              {/* Sunucuya gönderilirken videonun üstüne yarı saydam "Yoklama gönderiliyor…" katmanı */}
              {busy && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-brand-900/75 text-white">
                  <Spinner className="h-8 w-8" />
                  <span className="text-sm font-medium">Yoklama gönderiliyor…</span>
                </div>
              )}
              {/* Kamera açılamadıysa sebebini kutunun içinde yaz */}
              {camError && (
                <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-[15px] text-white">{camError}</div>
              )}
            </div>
            <p className="mt-3 text-center text-sm text-muted">Projeksiyondaki QR kodu çerçevenin içine alın.</p>
          </div>
        ) : (
          <form onSubmit={sendCode} className="card space-y-4">
            {/* 9f. Kod modu: açıklama + sadece rakam kabul eden 6 haneli giriş kutusu + Gönder butonu */}
            <p className="text-sm text-muted">
              Kamera çalışmıyorsa, QR kodun altındaki <b className="font-semibold text-ink">6 haneli kodu</b> girin. Kod ile girişler hoca onayına düşer.
            </p>
            <div>
              <label className="label" htmlFor="attendance-code">Yoklama kodu</label>
              <input
                id="attendance-code"
                className="input min-h-14 text-center text-3xl font-semibold tracking-[0.4em] tabular-nums sm:text-3xl"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="••••••"
                autoFocus
              />
            </div>
            {/* Kod 6 hane olmadan veya gönderim sürerken buton pasif */}
            <button className="btn-primary min-h-12 w-full text-base" disabled={busy || code.length !== 6}>
              {busy ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" aria-hidden />} Gönder
            </button>
          </form>
        )}
        {/* 9g. Hata kutusu (ör. "Bu bir Burdayım yoklama QR kodu değil.") */}
        {error && (
          <div className="mt-4">
            <ErrorBox error={error} />
          </div>
        )}
      </div>
    </AppShell>
  );
}
