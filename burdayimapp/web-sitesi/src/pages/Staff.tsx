/**
 * AKADEMİK KADRO SAYFASI
 *   Adres (rota, bkz. main.tsx): /hocalar   (giriş yapmış herkes görebilir)
 *   Yüksekokulun hocalarını programlarına göre listeler: unvan, ad, e-posta.
 *   Liste okulun web sitesinden gelir (sunucu/src/lib/staff.ts); burada elle isim yazılmaz.
 */
import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { AppShell, Empty, ErrorBox, Loading, PageHeader } from "../components/ui";
import { api, fmtDateTime, type StaffMember } from "../lib/api";

export function StaffPage() {
  // ── 1. VERİ ── sayfa açılınca hoca listesi sunucudan istenir
  const [data, setData] = useState<{ staff: StaffMember[]; updatedAt: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<{ staff: StaffMember[]; updatedAt: string | null }>("/api/staff").then(setData).catch((e) => setError(e.message));
  }, []);

  // ── 2. GRUPLAMA ── hocalar programlarına göre ayrılır
  const groups = new Map<string, StaffMember[]>();
  for (const s of data?.staff ?? []) groups.set(s.program ?? "Diğer", [...(groups.get(s.program ?? "Diğer") ?? []), s]);

  // ── 3. GÖRÜNÜM ──
  return (
    <AppShell>
      <PageHeader
        eyebrow="Nallıhan MYO"
        title="Akademik kadro"
        description={data?.updatedAt ? `Yüksekokulun web sitesindeki listeden alınmıştır. Son güncelleme: ${fmtDateTime(data.updatedAt)}` : "Yüksekokulun web sitesindeki listeden alınmıştır."}
      />
      <ErrorBox error={error} />
      {!data && !error && <Loading />}
      {data && data.staff.length === 0 && <Empty>Hoca listesi henüz yüklenmedi.</Empty>}
      <div className="space-y-8">
        {[...groups].map(([program, list]) => (
          <section key={program}>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">{program}</h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((s) => (
                <li key={s.id} className="card p-4">
                  <div className="text-[13px] text-muted">{s.title}</div>
                  <div className="font-semibold text-brand-900">{s.name}</div>
                  {s.email && (
                    <a href={`mailto:${s.email}`} className="mt-2 inline-flex min-h-11 max-w-full items-center gap-2 text-sm text-brand-700 hover:underline sm:min-h-0">
                      <Mail className="h-4 w-4 shrink-0" aria-hidden />
                      <span className="truncate">{s.email}</span>
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </AppShell>
  );
}
