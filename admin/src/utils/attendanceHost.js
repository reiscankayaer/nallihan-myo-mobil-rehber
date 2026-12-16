/*
================================================================================
DOSYA: admin/src/utils/attendanceHost.js
NE YAPAR?
  Ayarlar sayfasındaki "Yoklama Sistemi Adresi" alanının hangi alan adlarını
  kabul edeceğine karar verir. Mobil uygulama yalnız bu alan adlarını gömülü
  açar (mobile/src/shared/utils/attendanceUrl.js); panel de aynısını ister.

KURAL:
- Tam olarak burdayimapp.vercel.app veya ankara.edu.tr ve tüm alt alan adları.
- Adres https olmalı, kullanıcı adı/şifre içermemeli.
- Vercel'de admin/ dışı dosyalar derlemeye girmeyebileceği için mobil kod
    import edilmez; iki kopyanın aynı kalması attendanceHost.test.js ile
    denetlenir.
================================================================================
*/

const ALLOWED_HOSTS = ['burdayimapp.vercel.app']
const ALLOWED_DOMAIN = 'ankara.edu.tr'

// "Yoklama.Ankara.edu.tr:443" -> izinli mi? (port yok sayılır)
export function isAllowedAttendanceHost(host) {
  if (typeof host !== 'string') return false
  const name = host.trim().toLowerCase().replace(/:\d{1,5}$/, '')
  if (!name || !/^[a-z0-9.-]+$/.test(name)) return false
  if (ALLOWED_HOSTS.includes(name)) return true
  return name === ALLOWED_DOMAIN || name.endsWith(`.${ALLOWED_DOMAIN}`)
}

// "https://yoklama.ankara.edu.tr/giris" -> true, izinsiz/bozuk adres -> false
export function isAllowedAttendanceUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'https:' || url.username || url.password) return false
    return isAllowedAttendanceHost(url.hostname)
  } catch {
    return false
  }
}
