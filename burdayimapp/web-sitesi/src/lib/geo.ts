/**
 * Konum önceden (sayfa açılınca) izlenmeye başlanır; böylece QR okutulduğunda GPS beklenmez.
 * Konum hazır değilse okutma yine gönderilir, konum sonradan /api/scan/location ile tamamlanır.
 */
export type Loc = { lat: number; lng: number; accuracy: number };

let last: (Loc & { at: number }) | null = null;
let watchId: number | null = null;
let lastError: GeolocationPositionError | null = null;
const waiters = new Set<(l: Loc) => void>();

export function startLocation() {
  if (!("geolocation" in navigator) || watchId !== null) return;
  watchId = navigator.geolocation.watchPosition(
    (p) => {
      lastError = null;
      last = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, at: Date.now() };
      const l = currentLocation()!;
      waiters.forEach((w) => w(l));
      waiters.clear();
    },
    (err) => {
      lastError = err;
    },
    { enableHighAccuracy: true, maximumAge: 30_000, timeout: 20_000 },
  );
}

export function currentLocation(maxAgeMs = 120_000): Loc | null {
  if (!last || Date.now() - last.at > maxAgeMs) return null;
  return { lat: last.lat, lng: last.lng, accuracy: last.accuracy };
}

export function waitLocation(timeoutMs: number): Promise<Loc | null> {
  const now = currentLocation();
  if (now) return Promise.resolve(now);
  startLocation();
  return new Promise((resolve) => {
    const fn = (l: Loc) => {
      clearTimeout(t);
      resolve(l);
    };
    const t = setTimeout(() => {
      waiters.delete(fn);
      resolve(null);
    }, timeoutMs);
    waiters.add(fn);
  });
}

export function locationDenied() {
  return lastError?.code === 1;
}
