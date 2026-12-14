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
