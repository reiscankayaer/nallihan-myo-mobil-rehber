/**
 * ─────────────────────────────────────────────────────────────────────────────
 * DOSYA: web-sitesi/src/pages/ogrenci/ResultView.tsx — YOKLAMA SONUÇ EKRANI
 * ─────────────────────────────────────────────────────────────────────────────
 * Kendi adresi olan bir sayfa değildir; /ogrenci/okut sayfası (Scan.tsx) okutma
 * bittikten sonra bu bileşeni gösterir.
 *
 * NE YAPAR?
 *   1. Sunucudan gelen sonuca göre ikon, renk ve başlık seçer:
 *        yeşil tik = "Yoklamanız alındı", sarı uyarı = "Onay bekliyor", kırmızı çarpı = "Yoklama alınamadı".
 *   2. Ders kodu/adı ve sunucunun Türkçe mesajını gösterir.
 *   3. Şüphe sebeplerini (ör. "Konum alınamadı") sarı etiketler olarak listeler.
 *   4. "Tekrar okut" ve "Ana sayfa" butonlarını gösterir.
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ── 1. İÇE AKTARMALAR ──
// İkonlar (lucide-react), etiket bileşeni (Badge) ve şüphe etiketlerinin Türkçe karşılıkları.
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { Badge } from "../../components/ui";
import { FLAG_LABELS, type ScanResult } from "../../lib/api";

// ── 2. BİLEŞEN ──
// result: sunucunun cevabı, onRetry: tekrar okut butonu, onHome: ana sayfaya dön butonu.
export function ResultView({ result, onRetry, onHome }: { result: ScanResult; onRetry?: () => void; onHome?: () => void }) {
  // 2a. Sonuç türüne göre görünümü belirle: katıldı (ok) / şüpheli (flagged) / reddedildi.
  const ok = result.result === "present";
  const flagged = result.result === "flagged";
  const Icon = ok ? CheckCircle2 : flagged ? AlertTriangle : XCircle;
  const tint = ok ? "bg-ok-bg text-ok" : flagged ? "bg-warn-bg text-warn" : "bg-bad-bg text-bad";
  const title = ok ? "Yoklamanız alındı" : flagged ? "Onay bekliyor" : "Yoklama alınamadı";
  // ── 3. EKRAN (JSX) ──
  // role="status": ekran okuyucular sonucu sesli olarak bildirir (erişilebilirlik).
  return (
    <div className="mx-auto flex max-w-md flex-col items-center text-center" role="status" aria-live="polite">
      {/* 3a. Büyük renkli daire içinde sonuç ikonu */}
      <div className={`animate-settle mb-5 flex h-24 w-24 items-center justify-center rounded-full ${tint}`}>
        <Icon className="h-12 w-12" strokeWidth={1.75} aria-hidden />
      </div>
      {/* 3b. Başlık ve (varsa) ders kodu — ders adı */}
      <h2 className="text-[22px] font-semibold tracking-tight text-brand-900 sm:text-2xl">{title}</h2>
      {result.course && (
        <p className="mt-1 text-sm font-medium text-muted">
          <span className="text-brand-700">{result.course.code}</span> — {result.course.name}
        </p>
      )}
      {/* 3c. Sunucunun mesajı; daha önce yoklama verdiyse ek bir not */}
      <p className="mt-3 max-w-xs text-[15px] text-ink">{result.message}</p>
      {result.duplicate && ok && <p className="mt-1 text-[13px] text-muted">Bu oturum için daha önce yoklama vermiştiniz.</p>}
      {/* 3d. Şüphe sebepleri sarı etiketler halinde (ör. "Kod ile giriş") */}
      {!!result.flags?.length && (
        <div className="mt-4 flex flex-wrap justify-center gap-1.5">
          {result.flags.map((f) => (
            <Badge key={f} tone="warn">
              {FLAG_LABELS[f] ?? f}
            </Badge>
          ))}
        </div>
      )}
      {/* 3e. Butonlar: başarısızsa "Tekrar okut", her zaman "Ana sayfa" */}
      <div className="mt-8 flex w-full max-w-xs flex-col gap-2">
        {!ok && onRetry && (
          <button className="btn-primary min-h-12 text-base" onClick={onRetry}>
            Tekrar okut
          </button>
        )}
        {onHome && (
          <button className="btn-secondary min-h-12 text-base" onClick={onHome}>
            Ana sayfa
          </button>
        )}
      </div>
    </div>
  );
}
