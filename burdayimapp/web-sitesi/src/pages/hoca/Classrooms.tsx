import { useEffect, useState, type FormEvent } from "react";
import { ExternalLink, LocateFixed, MapPinOff, Pencil, Trash2 } from "lucide-react";
import { AppShell, Badge, Empty, ErrorBox, Loading, PageHeader, Spinner } from "../../components/ui";
import { api, type Classroom } from "../../lib/api";

export function ClassroomsPage() {
  const [rooms, setRooms] = useState<Classroom[] | null>(null);
  const [form, setForm] = useState({ name: "", building: "", lat: "", lng: "", radiusM: "75" });
  const [error, setError] = useState<string | null>(null);
  const [locBusy, setLocBusy] = useState(false);
  const [locInfo, setLocInfo] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  const load = () => api<{ classrooms: Classroom[] }>("/api/classrooms").then((r) => setRooms(r.classrooms)).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  function useMyLocation() {
    setLocBusy(true);
    setLocInfo(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setForm((f) => ({ ...f, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) }));
        setLocInfo(`Doğruluk ±${Math.round(p.coords.accuracy)} m${p.coords.accuracy > 100 ? " — düşük; telefonla dersliğin içinden almanız önerilir." : ""}`);
        setLocBusy(false);
      },
      (err) => {
        setError(`Konum alınamadı: ${err.message}`);
        setLocBusy(false);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.lat.trim() !== !form.lng.trim()) {
      setError("Enlem ve boylamı birlikte girin ya da ikisini de boş bırakın.");
      return;
    }
    try {
      if (editing) await api(`/api/classrooms/${editing}`, { method: "PATCH", body: form });
      else await api("/api/classrooms", { body: form });
      setForm({ name: "", building: "", lat: "", lng: "", radiusM: "75" });
      setEditing(null);
      setLocInfo(null);
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function remove(id: string) {
    if (!confirm("Derslik silinsin mi?")) return;
    await api(`/api/classrooms/${id}`, { method: "DELETE" }).catch((e) => setError(e.message));
    load();
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="Konum doğrulaması"
        title="Derslikler"
        description={
          <>
            Konum doğrulaması için dersliğin koordinatı ve kabul yarıçapı. En doğru sonuç için koordinatı dersliğin içindeyken telefonla "Konumumu kullan" ile alın.
            Koordinat boş bırakılırsa o derslikte konum kontrolü yapılmaz.
          </>
        }
      />
      <form onSubmit={submit} className="card mb-6 grid gap-4 sm:grid-cols-6">
        <h2 className="text-lg font-semibold text-brand-900 sm:col-span-6">{editing ? "Dersliği düzenle" : "Derslik ekle"}</h2>
        <div className="sm:col-span-4">
          <label className="label" htmlFor="cr-building">Bina / Yerleşke</label>
          <input id="cr-building" className="input" required value={form.building} onChange={(e) => setForm({ ...form, building: e.target.value })} placeholder="Mühendislik Fakültesi" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="cr-name">Derslik</label>
          <input id="cr-name" className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="D-101" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="cr-lat">Enlem (isteğe bağlı)</label>
          <input id="cr-lat" className="input tabular-nums" inputMode="decimal" value={form.lat} onChange={(e) => setForm({ ...form, lat: e.target.value })} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="cr-lng">Boylam (isteğe bağlı)</label>
          <input id="cr-lng" className="input tabular-nums" inputMode="decimal" value={form.lng} onChange={(e) => setForm({ ...form, lng: e.target.value })} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="cr-radius">Yarıçap (m)</label>
          <input id="cr-radius" className="input tabular-nums" type="number" min={20} max={1000} value={form.radiusM} onChange={(e) => setForm({ ...form, radiusM: e.target.value })} />
        </div>
        <div className="flex flex-col gap-3 sm:col-span-6 sm:flex-row sm:flex-wrap sm:items-center">
          <button type="button" className="btn-secondary min-h-11 sm:min-h-10" onClick={useMyLocation} disabled={locBusy}>
            {locBusy ? <Spinner className="h-4 w-4" /> : <LocateFixed className="h-4 w-4" aria-hidden />} Konumumu kullan
          </button>
          {locInfo && <span className="text-[13px] text-muted tabular-nums">{locInfo}</span>}
          <div className="flex gap-2 sm:ml-auto [&>*]:flex-1 sm:[&>*]:flex-none">
            {editing && (
              <button type="button" className="btn-secondary min-h-11 sm:min-h-10" onClick={() => { setEditing(null); setForm({ name: "", building: "", lat: "", lng: "", radiusM: "75" }); }}>
                Vazgeç
              </button>
            )}
            <button className="btn-primary min-h-11 sm:min-h-10">{editing ? "Kaydet" : "Derslik ekle"}</button>
          </div>
        </div>
        {error && (
          <div className="sm:col-span-6">
            <ErrorBox error={error} />
          </div>
        )}
      </form>

      {!rooms ? (
        <Loading />
      ) : rooms.length === 0 ? (
        <Empty>Derslik yok.</Empty>
      ) : (
        <div className="card divide-y divide-line p-0">
          {rooms.map((r) => (
            <div key={r.id} className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${editing === r.id ? "bg-brand-50" : ""}`}>
              <div className="min-w-0">
                <div className="font-semibold text-brand-900">{r.building} — {r.name}</div>
                {r.lat != null && r.lng != null ? (
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted">
                    <span className="tabular-nums">{r.lat.toFixed(5)}, {r.lng.toFixed(5)} · {r.radiusM} m</span>
                    <span aria-hidden>·</span>
                    <a
                      className="inline-flex min-h-8 items-center gap-1 text-brand-700 underline-offset-2 hover:underline"
                      target="_blank"
                      rel="noreferrer"
                      href={`https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lng}#map=18/${r.lat}/${r.lng}`}
                    >
                      haritada gör
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    </a>
                  </div>
                ) : (
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Badge tone="warn" icon={MapPinOff}>Konum ayarlanmadı</Badge>
                    <span className="text-[13px] text-muted">Dersliğin içinde 'Konumumu kullan' ile ekleyin.</span>
                  </div>
                )}
              </div>
              <div className="flex shrink-0 gap-2 max-sm:[&>*]:flex-1">
                <button
                  className="btn-secondary btn-sm max-sm:min-h-11"
                  onClick={() => { setEditing(r.id); setForm({ name: r.name, building: r.building, lat: r.lat == null ? "" : String(r.lat), lng: r.lng == null ? "" : String(r.lng), radiusM: String(r.radiusM) }); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                >
                  <Pencil className="h-4 w-4" aria-hidden />
                  Düzenle
                </button>
                <button className="btn-secondary btn-sm text-bad hover:border-[#f3c0ba] hover:bg-bad-bg max-sm:min-h-11" onClick={() => remove(r.id)}>
                  <Trash2 className="h-4 w-4" aria-hidden />
                  Sil
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
