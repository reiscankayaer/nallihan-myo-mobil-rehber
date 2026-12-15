import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { QrCode } from "lucide-react";
import { AppShell, ErrorBox, Loading, Notice } from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { startLocation } from "../../lib/geo";
import { submitToken } from "../../lib/scan";
import type { ScanResult } from "../../lib/api";
import { ResultView } from "./ResultView";

/** Telefonun normal kamerasıyla QR okutulunca açılan sayfa: /s/<token> */
export function DeepLinkPage() {
  const { token } = useParams();
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sent = useRef(false);

  useEffect(() => {
    if (!user || user.role !== "student" || !token || sent.current) return;
    sent.current = true;
    startLocation();
    submitToken(token, user.id)
      .then(setResult)
      .catch((e) => setError((e as Error).message));
  }, [user, token]);

  if (loading) return <Loading />;
  if (!user) return <Navigate to={`/giris?next=${encodeURIComponent(`/s/${token}`)}`} replace />;
  if (user.role !== "student") {
    return (
      <AppShell>
        <div className="mx-auto max-w-md">
          <Notice tone="info">Bu bağlantı öğrencilerin yoklama vermesi içindir.</Notice>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="py-6 sm:py-8">
        {result ? (
          <ResultView result={result} onRetry={() => nav("/ogrenci/okut")} onHome={() => nav("/ogrenci")} />
        ) : error ? (
          <div className="mx-auto max-w-md space-y-4">
            <ErrorBox error={error} />
            <button className="btn-primary min-h-12 w-full text-base" onClick={() => nav("/ogrenci/okut")}>
              <QrCode className="h-5 w-5" aria-hidden />
              Uygulama içinden okut
            </button>
          </div>
        ) : (
          <Loading label="Yoklama gönderiliyor…" />
        )}
      </div>
    </AppShell>
  );
}
