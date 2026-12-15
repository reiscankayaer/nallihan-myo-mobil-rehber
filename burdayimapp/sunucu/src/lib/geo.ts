/** Konum, kesin red sebebi değil "yumuşak sinyal"dir: sorunlu durumlar kaydı şüpheli (flagged) yapar. */

export type Location = { lat: number; lng: number; accuracy: number };
/** Koordinatı girilmemiş derslikte konum kontrolü yapılmaz. */
export type Area = { lat: number | null; lng: number | null; radiusM: number };

const R = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversineM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Bina içinde GPS sapmasını tolere etmek için doğruluğun en fazla bu kadarı hesaba katılır. */
const MAX_ACCURACY_CREDIT_M = 150;
/** Bu değerden kötü doğruluk "düşük doğruluk" olarak işaretlenir. */
const LOW_ACCURACY_M = 500;

export function assessLocation(area: Area | null, loc: Location | null) {
  const flags: string[] = [];
  if (!area || area.lat == null || area.lng == null) return { distanceM: null, accuracyM: loc?.accuracy ?? null, flags };
  if (!loc) return { distanceM: null, accuracyM: null, flags: ["no_location"] };

  const distanceM = Math.round(haversineM({ lat: area.lat, lng: area.lng }, loc));
  if (loc.accuracy > LOW_ACCURACY_M) flags.push("low_accuracy");
  const credit = Math.min(loc.accuracy, MAX_ACCURACY_CREDIT_M);
  if (distanceM - credit > area.radiusM) flags.push("out_of_range");
  return { distanceM, accuracyM: Math.round(loc.accuracy), flags };
}
