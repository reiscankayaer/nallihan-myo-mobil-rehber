/*
================================================================================
DOSYA: mobile/src/shared/utils/safeUrl.js
NE YAPAR?
  React Native bağımlılığı olmadan Firestore'dan gelen bağlantı ve görsel
  adreslerini denetler. Yalnızca http(s) bağlantıları ve data:image/ görselleri
  kabul edilir; diğer her şey (javascript:, file:, boş, metin olmayan) "yok"
  sayılır.
================================================================================
*/

export function isHttpUrl(value) {
  return typeof value === 'string' && /^https?:\/\/\S+$/i.test(value.trim());
}

export function isImageSource(value) {
  if (typeof value !== 'string') return false;
  return isHttpUrl(value) || /^data:image\//i.test(value.trim());
}
