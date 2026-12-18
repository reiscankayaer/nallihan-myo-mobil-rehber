/*
================================================================================
DOSYA: mobile/src/shared/utils/turkishText.js
NE YAPAR?
  React Native bağımlılığı olmadan Türkçe harf duyarsız arama için metni
  normalize eder (İ/I/ı/ğ/ü/ş/ö/ç dönüşümleri).
================================================================================
*/

export function normalizeTurkish(value) {
  return String(value ?? '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .trim();
}

// Türkçe kurallarına uygun büyük harf (i → İ, ı → I). textTransform:
// 'uppercase' cihaz diline göre "İZMİR" yerine "IZMIR" üretebildiği için
// büyük harfli yemek adları ve etiketlerde bu kullanılır.
export function upperTr(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase();
}

// Zaman damgasını referans tasarımdaki YYYY-AA-GG biçimine çevirir.
export function isoDay(ms) {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return '';
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
