/*
================================================================================
DOSYA: mobile/src/shared/utils/attendanceUrl.js
NE YAPAR?
  BurdayımAPP yoklama sistemine giden adresleri üretir. React Native import'u
  içermez; bu sayede admin/ altındaki Vitest ile test edilir.

ADRESLER:
  - ATTENDANCE_APP_URL: Telefonda yüklü BurdayımAPP'i açan özel adres.
  - attendanceScanUrl(): Uygulama yüklü değilse açılacak web sayfası. Yalnızca
    https kabul edilir; telefon kamerası güvenli olmayan sayfada açılmaz.
================================================================================
*/

export const ATTENDANCE_APP_URL = 'burdayim://';
const SCAN_PATH = '/ogrenci/okut';

// "https://yoklama.okul.edu.tr/" -> "https://yoklama.okul.edu.tr/ogrenci/okut", geçersizse ''
export function attendanceScanUrl(value) {
  if (typeof value !== 'string') return '';
  const match = value.trim().match(/^https:\/\/([a-z0-9.-]+(?::\d{1,5})?)(?:[/?#].*)?$/i);
  return match ? `https://${match[1].toLowerCase()}${SCAN_PATH}` : '';
}
