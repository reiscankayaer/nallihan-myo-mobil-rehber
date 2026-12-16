/*
================================================================================
DOSYA: mobile/src/shared/utils/attendanceUrl.js
NE YAPAR?
  BurdayımAPP yoklama sistemine giden adresleri üretir. React Native import'u
  içermez; bu sayede admin/ altındaki Vitest ile test edilir.

ADRESLER:
- ATTENDANCE_APP_URL: Telefonda yüklü BurdayımAPP'i açan özel adres.
- attendanceBaseUrl(): Hem öğrenci hem öğretim elemanı girişinin açıldığı kök
    HTTPS adresi. Yalnız izinli alan adlarını kabul eder.
- attendanceScanUrl(): Doğrudan öğrenci QR okutma sayfası (/ogrenci/okut).

GÜVENLİK (İZİNLİ ALAN ADLARI):
- Yoklama sayfası kamera ve konum izniyle gömülü açıldığı için Firestore'daki
    adres değiştirilse bile yalnızca şu alan adları açılır:
    burdayimapp.vercel.app, ankara.edu.tr ve tüm alt alan adları, ayrıca
    çağıranın verdiği ek alan adları (ör. derleme anındaki varsayılan adres).
================================================================================
*/

export const ATTENDANCE_APP_URL = 'burdayim://';
const SCAN_PATH = '/ogrenci/okut';
const URL_PATTERN = /^https:\/\/([a-z0-9.-]+(?::\d{1,5})?)(?:[/?#].*)?$/i;
const ALLOWED_HOSTS = ['burdayimapp.vercel.app'];
const ALLOWED_DOMAIN = 'ankara.edu.tr';

// "Yoklama.Ankara.edu.tr:443" -> "yoklama.ankara.edu.tr" (port atılır)
function normalizeHost(host) {
  if (typeof host !== 'string') return '';
  return host.trim().toLowerCase().replace(/:\d{1,5}$/, '');
}

// "https://yoklama.okul.edu.tr/abc" -> "yoklama.okul.edu.tr", geçersizse ''
export function attendanceHost(value) {
  if (typeof value !== 'string') return '';
  const match = value.trim().match(URL_PATTERN);
  return match ? normalizeHost(match[1]) : '';
}

// Alan adı izinli listede mi? extraHosts: çağıranın eklediği tam alan adları
export function isAllowedAttendanceHost(host, extraHosts = []) {
  const name = normalizeHost(host);
  if (!name) return false;
  if (ALLOWED_HOSTS.includes(name)) return true;
  if (name === ALLOWED_DOMAIN || name.endsWith(`.${ALLOWED_DOMAIN}`)) return true;
  const extras = Array.isArray(extraHosts) ? extraHosts : [];
  return extras.some((extra) => {
    const allowed = normalizeHost(extra);
    return allowed !== '' && allowed === name;
  });
}

// "https://yoklama.okul.edu.tr/abc" -> "https://yoklama.okul.edu.tr", geçersiz veya izinsizse ''
export function attendanceBaseUrl(value, extraHosts = []) {
  if (typeof value !== 'string') return '';
  const match = value.trim().match(URL_PATTERN);
  if (!match || !isAllowedAttendanceHost(match[1], extraHosts)) return '';
  return `https://${match[1].toLowerCase()}`;
}

// "https://yoklama.okul.edu.tr/" -> "https://yoklama.okul.edu.tr/ogrenci/okut", geçersizse ''
export function attendanceScanUrl(value, extraHosts = []) {
  const base = attendanceBaseUrl(value, extraHosts);
  return base ? `${base}${SCAN_PATH}` : '';
}
