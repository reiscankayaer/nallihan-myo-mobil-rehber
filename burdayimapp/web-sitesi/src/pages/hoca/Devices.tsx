import { useEffect, useState } from "react";
import { AlertTriangle, Ban, Check, Smartphone } from "lucide-react";
import { AppShell, Empty, ErrorBox, Loading, PageHeader } from "../../components/ui";
import { api, fmtDateTime } from "../../lib/api";

type PendingDevice = {
  id: string;
  label: string;
  status: string;
  note: string | null;
  createdAt: string;
  student: { fullName: string; studentNo: string | null; email: string };
};

export function DevicesPage() {
  const [devices, setDevices] = useState<PendingDevice[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => api<{ devices: PendingDevice[] }>("/api/devices/pending").then((r) => setDevices(r.devices)).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  async function act(id: string, action: "approve" | "revoke") {
    try {
      await api(`/api/devices/${id}/${action}`, { method: "POST" });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="Güvenlik"
        title="Cihaz onayları"
        description={
          <>
            Her öğrenci hesabı bir cihaza bağlıdır. Öğrenci yeni bir telefondan giriş yaptığında veya aynı telefondan başka bir hesaba girildiğinde cihaz burada onay bekler.
            Onaylanana kadar o cihazdan verilen yoklamalar "şüpheli" düşer.
          </>
        }
      />
      {error && (
        <div className="mb-6">
          <ErrorBox error={error} />
        </div>
      )}
      {!devices ? (
        <Loading />
      ) : devices.length === 0 ? (
        <Empty>Onay bekleyen cihaz yok.</Empty>
      ) : (
        <div className="card divide-y divide-line p-0">
          {devices.map((d) => {
            const otherAccount = !!d.note?.includes("başka bir hesap");
            return (
              <div key={d.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-semibold text-brand-900">{d.student.fullName}</span>
                    {d.student.studentNo && <span className="text-[13px] text-muted tabular-nums">{d.student.studentNo}</span>}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
                    <Smartphone className="h-4 w-4 shrink-0" aria-hidden />
                    <span>{d.label}</span>
                    <span aria-hidden>·</span>
                    <span className="tabular-nums">{fmtDateTime(d.createdAt)}</span>
                  </div>
                  {d.note && (
                    <div className={`mt-1.5 flex items-start gap-1.5 text-[13px] ${otherAccount ? "font-medium text-bad" : "text-warn"}`}>
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                      <span>{d.note}</span>
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 gap-2 max-sm:[&>*]:flex-1">
                  <button className="btn-success btn-sm max-sm:min-h-11" onClick={() => act(d.id, "approve")}>
                    <Check className="h-4 w-4" aria-hidden />
                    Onayla
                  </button>
                  <button className="btn-danger btn-sm max-sm:min-h-11" onClick={() => act(d.id, "revoke")}>
                    <Ban className="h-4 w-4" aria-hidden />
                    Engelle
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
