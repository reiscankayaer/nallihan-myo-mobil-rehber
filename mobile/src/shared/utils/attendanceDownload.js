/*
================================================================================
DOSYA: mobile/src/shared/utils/attendanceDownload.js
NE YAPAR?
  Gömülü BurdayımAPP sayfasındaki "Android uygulamasını indir" bağlantısını
  tanır. Telefondaki WebView ikili dosya (APK) indirmesini sayfa gibi açmaya
  çalışıp bozulduğu için bu adresler sistem tarayıcısına devredilir.
  React Native import'u içermez; admin/ altındaki Vitest ile test edilir.

KURAL:
- Adres izinli yoklama alan adında olmalı (bkz. attendanceUrl.js) ve yolu
    /api/app/apk (indirme bağlantısı) olmalı ya da .apk ile bitmeli (sunucunun
    yönlendirdiği /indir/<dosya>.apk). Diğer her gezinme olduğu gibi kalır.
================================================================================
*/

import { attendanceHost, isAllowedAttendanceHost } from './attendanceUrl';

// "https://burdayimapp.vercel.app/api/app/apk" -> true, "https://burdayimapp.vercel.app/giris" -> false
export function isAttendanceDownloadUrl(value, extraHosts = []) {
  const host = attendanceHost(value);
  if (!host || !isAllowedAttendanceHost(host, extraHosts)) return false;
  const path = value
    .trim()
    .replace(/^https:\/\/[^/?#]+/i, '')
    .split(/[?#]/)[0]
    .replace(/\/+$/, '')
    .toLowerCase();
  return path === '/api/app/apk' || path.endsWith('.apk');
}
