/*
================================================================================
DOSYA: mobile/src/shared/utils/remoteDorms.js
NE YAPAR?
  Admin panelinden eklenen yurt kayıtlarını (Firestore 'dormitories') Yurtlarımız
  ekranındaki kart biçimine çevirir. React Native içermez; Vitest ile sınanır.

KURALLAR:
  - Yalnızca Cinsiyet'i 'Erkek' veya 'Kız' olan ve Taslak olmayan kayıtlar alınır.
  - Uygulamanın kendi kataloğunda (dormsData.js) zaten bulunan yurtlar (aynı
    kimlik veya aynı ad) tekrar eklenmez.
  - Fotoğraflar yalnızca data:image/ veya https:// adresleri olabilir.
================================================================================
*/

function readText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function normalizeName(value) {
  return readText(value)
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// "0312 785 12 50" -> "+903127851250"; anlaşılmayan numara için null
export function phoneToTel(value) {
  const digits = readText(value).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('90')) return `+${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `+9${digits}`;
  if (digits.length === 10) return `+90${digits}`;
  return null;
}

function safeMapUrl(value) {
  const url = readText(value);
  return /^https?:\/\//i.test(url) ? url : null;
}

export function mapRemoteDorm(id, data) {
  if (!data || typeof data !== 'object') return null;
  const gender = data.gender === 'Erkek' || data.gender === 'Kız' ? data.gender : '';
  const name = readText(data.name);
  if (!gender || !name || data.status === 'Taslak') return null;

  const photos = (Array.isArray(data.photos) ? data.photos : [])
    .filter((u) => typeof u === 'string' && (u.startsWith('data:image/') || /^https:\/\//i.test(u)))
    .map((url, i) => ({ id: `${id}-${i}`, url }));

  const features = readText(data.features)
    .split(',')
    .map((label) => label.trim())
    .filter(Boolean)
    .map((label) => ({ label, available: true }));

  const phoneDisplay = readText(data.phone) || null;
  const createdAtMs = Number(data.createdAtMs);

  return {
    id: `remote-${id}`,
    sourceId: id,
    name,
    type: gender === 'Erkek' ? 'remote_male' : 'remote_female',
    typeLabel: readText(data.type),
    gender,
    address: readText(data.address),
    mapUrl: safeMapUrl(data.mapUrl),
    phoneDisplay,
    phoneTel: phoneToTel(phoneDisplay),
    capacity: readText(data.capacity),
    roomLayout: '',
    note: readText(data.capacityNote),
    features,
    photos,
    createdAtMs: Number.isFinite(createdAtMs) ? createdAtMs : 0,
  };
}

// Katalogda olmayan uzak yurtlar, eklenme sırasına göre
export function pickRemoteDorms(docs, catalog) {
  const ids = new Set(catalog.map((dorm) => dorm.id));
  const names = new Set(catalog.map((dorm) => normalizeName(dorm.name)));
  return (Array.isArray(docs) ? docs : [])
    .filter((item) => item && !ids.has(item.id))
    .map((item) => mapRemoteDorm(item.id, item.data))
    .filter((dorm) => dorm && !names.has(normalizeName(dorm.name)))
    .sort((a, b) => a.createdAtMs - b.createdAtMs);
}
