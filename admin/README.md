# Nallıhan MYO Yönetim Paneli

Nallıhan MYO Mobil Rehber uygulamasının içeriğini (duyurular, yemekhane menüsü, yurtlar, ulaşım, gezilecek yerler, bölümler, akademik takvim, okul yönetimi ve ayarlar) yöneten React 19 + Vite + Tailwind CSS web panelidir. Firebase Authentication ile giriş yapılır; yazma yetkisi yalnızca `admin: true` custom claim taşıyan hesaplara açıktır. Proje genel anlatımı için kökteki [`README.md`](../README.md) dosyasına bakın.

## Komutlar

```bash
npm install      # bağımlılıkları kur
npm run dev      # geliştirme sunucusu (Vite)
npm test         # birim testleri (Vitest)
npm run build    # üretim derlemesi (dist/)
```

## Yönetici yetkisi (admin claim)

Bir hesabın panelde yazabilmesi için `admin: true` claim'i atanmalıdır. Servis hesabı anahtarını repo dışında tutun:

```bash
GOOGLE_APPLICATION_CREDENTIALS=/tam/yol/servis-hesabi.json \
  node scripts/set-admin-claim.mjs personel@ornek.com
```

Claim'in etkinleşmesi için ilgili kullanıcı panelden çıkış yapıp yeniden giriş yapmalıdır. Ayrıntılar kökteki `README.md` içinde "Yönetici Yetkisi" bölümündedir.
