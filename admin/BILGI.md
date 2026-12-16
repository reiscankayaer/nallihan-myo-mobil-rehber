# /admin — Web yönetim paneli

Bu klasör, okul personelinin rehber içeriğini kod yazmadan güncellemesi için hazırlanan **React + Vite** panelinin kaynağıdır.

Panel kuruludur ve çalışır: React 19 + Vite + Tailwind CSS ile yazılmıştır, `src/` altında 10 yönetim sayfası vardır (Dashboard, Duyurular, Yemekhane, Yurtlar, Ulaşım, Gezilecek Yerler, Bölümler, Akademik Takvim, Okul Yönetimi, Ayarlar) ve girişsiz kullanılamaz. Canlı panel Vercel'de yayındadır (adres kök `README.md` içindedir). Yönetici yetkisi, `scripts/set-admin-claim.mjs` ile atanan `admin: true` custom claim ile verilir. Kurulum ve komutlar `admin/README.md` içindedir.

## Bu klasörde ne durur

- Firebase Authentication ile açılan personel oturumu
- Firestore koleksiyonlarıyla eşleşen içerik ekranları: duyurular, yemekhane, yurtlar, ulaşım, gezilecek yerler, bölümler, akademik takvim, okul yönetimi ve iletişim/uygulama ayarları (koleksiyon listesi için `docs/BILGI.md`)
- Zorunlu alan kontrolü ve yayından önce Excel menü önizlemesi
- Üretim derlemesi (`npm run build`, çıktı `dist/`) Vercel'e gider; `vercel.json` tüm yolları `index.html`'e yönlendirir

## Bu klasörde ne durmaz

- Öğrencinin kullandığı mobil ekranlar (onlar `/mobile` altındadır)
- Herkese açık yazma imkânı
- Servis hesabı özel anahtarı, `.env` içindeki gerçek değerler ve `dist/` derleme çıktısı

Panel çevrimiçi çalışır. İçerik ofiste, ağ varken üretilir. Çevrimdışı öncelik öğrenci uygulamasına aittir. Bir personel hesabı kapatıldığında o kişi içerik yazamaz; yayımlanmış veri öğrencinin cihazında kalmaya devam eder.

Faz 2'deki Anılar moderasyon kuyruğu da bu panele eklenecektir. v1 panelinde anı, fotoğraf veya kullanıcı şikâyeti ekranı yoktur. Kapı şartları kök `README.md` içindedir.
