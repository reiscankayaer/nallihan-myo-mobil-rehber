/*
================================================================================
DOSYA: mobile/src/shared/utils/attendanceUrl.js
NE YAPAR?
  BurdayımAPP yoklama sistemine giden adresleri üretir. React Native import'u
  içermez; bu sayede admin/ altındaki Vitest ile test edilir.

ADRESLER:
- ATTENDANCE_APP_URL: Telefonda yüklü BurdayımAPP'i açan özel adres.
- attendanceBaseUrl(): Hem öğrenci hem öğretim elemanı girişinin açıldığı kök
    HTTPS adresi.
- attendanceScanUrl(): Doğrudan öğrenci QR okutma sayfası (/ogrenci/okut).
================================================================================
*/

export const ATTENDANCE_APP_URL = 'burdayim://';
const SCAN_PATH = '/ogrenci/okut';

// "https://yoklama.okul.edu.tr/abc" -> "https://yoklama.okul.edu.tr", geçersizse ''
export function attendanceBaseUrl(value) {
  if (typeof value !== 'string') return '';
  const match = value.trim().match(/^https:\/\/([a-z0-9.-]+(?::\d{1,5})?)(?:[/?#].*)?$/i);
  return match ? `https://${match[1].toLowerCase()}` : '';
}

// "https://yoklama.okul.edu.tr/" -> "https://yoklama.okul.edu.tr/ogrenci/okut", geçersizse ''
export function attendanceScanUrl(value) {
  const base = attendanceBaseUrl(value);
  return base ? `${base}${SCAN_PATH}` : '';
}
