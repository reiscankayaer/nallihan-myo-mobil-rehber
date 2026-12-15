/**
 * SUNUCUYLA KONUŞMA (api)
 * Sayfalar sunucudan veri isterken hep bu dosyadaki api() fonksiyonunu kullanır.
 * Örnek: api("/api/courses") → hocanın dersleri. Oturum çerezi isteğe otomatik eklenir.
 */

// ── 1. HATA TÜRÜ ── sunucu hata dönerse durum kodu (401, 404, 500…) ve Türkçe mesaj taşır
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// ── 2. İSTEK GÖNDER ── body varsa POST, yoksa GET; cevap JSON ise çözer, hata varsa mesajıyla fırlatır
export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method ?? (opts.body ? "POST" : "GET"),
      headers: opts.body ? { "Content-Type": "application/json" } : undefined,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError(0, "Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.");
  }
  const data = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
  if (!res.ok) throw new ApiError(res.status, data?.error ?? `Hata (${res.status})`);
  return data as T;
}

// ── 3. DOSYA YÜKLE ── Excel/PDF dosyasını sunucuya gönderir (Dosya Yükle sayfası)
/** Dosyayı ham gövde olarak yükler (sunucu: express.raw). */
export async function uploadFile<T = unknown>(path: string, file: File, params: Record<string, string> = {}): Promise<T> {
  const qs = new URLSearchParams({ ...params, filename: file.name });
  let res: Response;
  try {
    res = await fetch(`${path}?${qs}`, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: file, credentials: "same-origin" });
  } catch {
    throw new ApiError(0, "Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.");
  }
  const data = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
  if (!res.ok) throw new ApiError(res.status, res.status === 413 ? "Dosya çok büyük (en fazla 15 MB)." : (data?.error ?? `Hata (${res.status})`));
  return data as T;
}

// ── 4. VERİ TİPLERİ ── sunucudan gelen verilerin şekli (kullanıcı, ders, yoklama…)
/** Akademik kadrodaki bir hoca (okulun web sitesinden). E-posta yalnız giriş yapınca gelir. */
export type StaffMember = { id: string; title: string; name: string; program: string | null; label: string; email?: string };

export type User = { id: string; fullName: string; email: string; role: "student" | "instructor" | "admin"; studentNo: string | null };

export type RecordStatus = "present" | "flagged" | "rejected" | "excused" | "manual";

export type AttendanceRecord = {
  id: string;
  status: RecordStatus;
  method: string;
  distanceM: number | null;
  accuracyM: number | null;
  flagReasons: string[];
  createdAt: string;
  decidedAt: string | null;
  student: { id: string; fullName: string; studentNo: string | null };
  device: { id: string; label: string; status: string; note: string | null } | null;
};

/** lat/lng null → koordinat henüz girilmemiş, bu derslikte konum kontrolü yapılmaz. */
export type Classroom = { id: string; name: string; building: string; lat: number | null; lng: number | null; radiusM: number };

export const hasCoords = (c: Pick<Classroom, "lat" | "lng">) => c.lat != null && c.lng != null;

export type ScheduleBlock = {
  dayOfWeek: number; // ISO: 1 = Pazartesi
  day: string;
  startTime: string; // "HH:MM"
  endTime: string;
  hours: number;
  classroomId: string | null;
  classroom: string | null;
};

export type Cohort = { id: string; program: string; year: number };

/** Tarayıcı saatine göre ISO haftanın günü (1 = Pazartesi … 7 = Pazar). */
export function isoWeekday(d = new Date()) {
  return ((d.getDay() + 6) % 7) + 1;
}

/** "Salı 13:30–17:30 · Ana Bina · Bilgisayar Lab. 1" */
export function fmtBlock(b: ScheduleBlock, withDay = true) {
  return `${withDay ? `${b.day} ` : ""}${b.startTime}–${b.endTime}${b.classroom ? ` · ${b.classroom}` : ""}`;
}

export type ScanResult = {
  result: "present" | "flagged" | "rejected";
  reason?: string;
  message: string;
  flags?: string[];
  duplicate?: boolean;
  course?: { code: string; name: string };
  sessionId?: string;
  needsLocation?: boolean;
};

export const FLAG_LABELS: Record<string, string> = {
  no_location: "Konum alınamadı",
  low_accuracy: "Konum doğruluğu düşük",
  out_of_range: "Derslik dışında",
  new_device: "Yeni / onaysız cihaz",
  no_device: "Cihaz doğrulaması yok",
  code_entry: "Kod ile giriş",
};

export const STATUS_LABELS: Record<RecordStatus, string> = {
  present: "Katıldı",
  flagged: "Şüpheli",
  rejected: "Reddedildi",
  excused: "Mazeretli",
  manual: "Manuel",
};

export function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("tr-TR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}
export function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}
