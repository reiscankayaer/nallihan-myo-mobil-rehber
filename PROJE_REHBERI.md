# Nallıhan MYO Mobil Rehber ve Kampüs Yönetim Sistemi

**Nallıhan MYO Mobil Rehber**, Ankara Üniversitesi Nallıhan Meslek Yüksekokulu öğrencileri, aday öğrenciler ve idari personel için geliştirilmiş uçtan uca bir kampüs dijitalleştirme platformudur. Tek bir monorepo mimarisi altında üç bağımsız üretim uygulamasını bir araya getirir:

1. **Çevrimdışı Öncelikli Öğrenci Uygulaması (`mobile/`):** Kayıt veya giriş gerektirmeden iOS, Android ve Web üzerinde çalışan çapraz platform kampüs rehberi.
2. **Belge ve OCR Destekli Bulut Yönetim Paneli (`admin/`):** Excel, PDF, Word ve görsel tabanlı belgeleri otomatik ayrıştırarak kampüs verilerini gerçek zamanlı güncelleyen 10 modüllü içerik yönetim sistemi.
3. **Kriptografik Dinamik QR Yoklama Sistemi (`burdayimapp/`):** 5 saniyede bir yenilenen imzalı QR token, istemci tarafı ECDSA cihaz anahtarı ve konum doğrulamasıyla sahte yoklamayı engelleyen, rehber uygulamasına gömülü çalışan tam kapsamlı yoklama altyapısı.

---

## Canlı Ortamlar ve Teknik Metrikler

| Bileşen / Metrik         | Detay                                                                        | Bağlantı / Referans                                        |
| ------------------------ | ---------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Öğrenci Uygulaması (Web) | Expo SDK 58 + Expo Router statik web yayını                                  | https://nallihan-myo-mobil-rehber-mobile.vercel.app        |
| Yönetim Paneli           | React 19 + Vite 8 + Tailwind CSS v4 (10 modül)                               | https://nallihan-myo-mobil-rehber.vercel.app               |
| QR Yoklama Sistemi       | Express 5 + Prisma + PostgreSQL + PWA                                        | https://burdayimapp.vercel.app                             |
| Kaynak Kod Deposu        | Monorepo (`mobile/`, `admin/`, `burdayimapp/`)                               | https://github.com/reiscankayaer/nallihan-myo-mobil-rehber |
| Test ve Kod Kalitesi     | 63 Vitest birim testi, sıfır ESLint hatası, `expo-doctor` 20/20              | `DENETIM-RAPORU.md`                                        |
| Derleme Optimizasyonu    | Görsel işleme ve EXIF temizliği ile web paketi 119 MB -> 37 MB (%69 küçülme) | `mobile/assets/`                                           |

---

## Sistem Mimarisi ve Veri Akışı

Platform, sorumluluk ayrımı (Separation of Concerns) ilkesiyle üç izole katmanda tasarlanmıştır. Öğrenci istemcisi kampüs verilerini yalnızca okur; yönetici yazma işlemleri Firebase Custom Claims ile korunur; öğrenci kimlik bilgileri, konum ve yoklama kayıtları ise rehber uygulamasından tamamen yalıtılmış ayrı bir PostgreSQL ve Express API katmanında işlenir.

```text
+---------------------------------------------------------------------------------+
|                      NALLIHAN MYO MONOREPO PLATFORMU                            |
+----------------------------+----------------------------+-----------------------+
| mobile/                    | admin/                     | burdayimapp/          |
| Expo SDK 58 / RN 0.88      | React 19 / Vite 8          | Express 5 / Prisma    |
| iOS, Android, Web          | Tailwind CSS v4            | PostgreSQL / React 19 |
| Offline-First + SVG UI     | Excel / PDF / Word / OCR   | ECDSA + Dinamik QR    |
+-------------+--------------+-------------+--------------+-----------+-----------+
              |                            |                          |
              | Salt Okunur                | Admin Auth               | WebView (Mobil)
              | onSnapshot + AsyncStorage  | Custom Claim (admin)     | iframe (Web)
              v                            v                          |
+---------------------------------------------------------+           |
| Firebase Cloud Firestore & Firebase Authentication      |           |
| 9 Koleksiyon: duyurular, dining, transportation,        |           |
| academicCalendar, departments, dormitories, staff,      |           |
| places, settings  (Varsayilan: tum diger yollar red)    |           |
+-------------+-------------------------------------------+           |
              |                                                       v
              | Acilista Arka Plan On Yukleme             +---------------------------+
              v                                           | BurdayimAPP REST API      |
+----------------------------+                            | HS256 JWT (jose) + Zod    |
| Okul WordPress REST API    |                            | 5 sn TOTP QR + Konum      |
| Canli Resmi Duyurular      |                            | ECDSA Cihaz Imzalama      |
+----------------------------+                            +---------------------------+
```

---

## Modül Bazlı Mühendislik Özellikleri

### 1. Öğrenci Mobil ve Web İstemcisi (`mobile/`)

- **Çevrimdışı Öncelikli (Offline-First) Veri Katmanı:** Tüm Firestore `onSnapshot` dinleyicileri özel `useFirestoreWithCache` kancası üzerinden `AsyncStorage` önbelleğiyle eşleştirilir. `NetInfo` tabanlı küresel bağlantı izleyici (`OfflineNoticeModal`), internet kesildiğinde kullanıcıyı uyarır ancak son eşzamanlanan verilerle tüm ekranların çalışmasını sürdürür. Ekranlar arası önbellek çakışmasını önlemek için ana sayfa ve duyurular ayrıştırılmış depolama anahtarlarıyla çalışır.
- **Akıllı Yedek Veri ve Canlı Ön Yükleme:** Açılış animasyonu oynarken resmî okul duyuruları WordPress REST API üzerinden arka planda önceden çekilir (`preloadOfficialAnnouncements`). Yemekhane modülü (`menuFallback.js`), yalnızca geçerli takvim ayına ait yedek veriyi gösterir; sonraki aylarda yeni menü yüklenmemişse eski ay listesini güncelmiş gibi sunmak yerine açık bilgilendirme verir.
- **Özel Vektörel Arayüz ve Kurumsal Kimlik:**
  - `AnimatedSplash.jsx`, Ankara Üniversitesi mührü, kendini çizen SVG altın halkalar, katmanlı Anıtkabir silueti, harf bazlı tipografi ve `AccessibilityInfo.isReduceMotionEnabled()` hareket azaltma desteğiyle iOS, Android ve Web'de tutarlı çalışır.
  - `mobile/app/(tabs)/_layout.js`, `react-native-svg` ile çizilen kubbeli 5 sekmeli özel alt navigasyon çubuğu içerir (`Yurtlarımız`, `Yoklama`, merkezde yükseltilmiş `Üniversitemiz`, `Şehrimiz`, `Ayarlar`); sekme geçişlerinde yaylı (`Animated.spring`) geri bildirim ve mobilde `expo-haptics` dokunsal titreşim sunar.
  - `ThemeContext` üzerinden tüm uygulama açık/koyu tema geçişini ve dinamik yazı boyutu ölçeklendirmesini destekler; tamamı Ankara Üniversitesi lacivert–altın renk sistemiyle uyumludur.
- **Kapsamlı Kampüs Modülleri:** Canlı sonraki sefer geri sayımlı EGO 677 ve ÖTA 577-3 ulaşım ekranı (hafta içi / hafta sonu ayrımıyla), kalorili yemekhane menüsü, yurt ve barınma rehberi, 4 yüksekokul bölümü, akademik takvim, 13 kişilik yönetim ve akademik kadro rehberi, Nallıhan şehir rehberi ve çevrimdışı mini oyunlar.

### 2. Belge ve OCR Destekli Bulut Yönetim Paneli (`admin/`)

İdari personelin veri girişini manuel satır ekleme yükünden kurtarmak için istemci tarafında çalışan çoklu belge ayrıştırma boru hattı kurulmuştur:

- **Excel Yemek Listesi Ayrıştırıcısı (`xlsx`):** Yüklenen aylık yemekhane `.xlsx` tablolarındaki tarih hücrelerini, yemek kalemlerini ve kalori değerlerini otomatik ayıklayıp `dining/menu_YYYY-MM` belgesine yazar.
- **PDF ve Word Akademik Takvim Ayrıştırıcısı (`pdfjs-dist`, `mammoth`):** Resmî akademik takvim `.pdf` ve `.docx` belgelerini metin ve tarih bloklarına ayırarak yapılandırılmış takvim kayıtlarına dönüştürür.
- **OCR Destekli Ulaşım Saat Tarayıcısı (`tesseract.js`):** Görsel veya PDF olarak paylaşılan otobüs sefer tablolarından kalkış saatlerini optik karakter tanıma ile okuyup ulaşım kayıtlarına aktarır.
- **Merkezi Modal Form Akışı ve Yetki Yönetimi:** 10 yönetim sayfasında (Duyurular, Yemekhane, Yurtlar, Ulaşım, Gezilecek Yerler, Bölümler, Akademik Takvim, Okul Yönetimi, Ayarlar, Genel Bakış) ortalanmış tek tip modal form mimarisi kullanılır. Yönetici atamaları `firebase-admin` SDK tabanlı `admin/scripts/set-admin-claim.mjs` CLI betiğiyle yapılır.

### 3. Kriptografik Dinamik QR Yoklama Sistemi (`burdayimapp/` + `Yoklama` Sekmesi)

Fotoğraf çekerek veya ekran görüntüsü paylaşarak başkasının yerine yoklama verilmesini engellemek için çok katmanlı doğrulama mimarisi uygulanmıştır:

- **Dinamik Dönen QR Token (TOTP Benzeri):** Ders oturumu sırasında hoca ekranında her 5 saniyede bir yenilenen, oturum gizli anahtarıyla imzalanmış `<sessionId>.<window>.<imza>` formatında token üretilir; süresi dolmuş veya gelecekten gelen token'lar sunucuda reddedilir.
- **ECDSA Cihaz Bağlama ve Tekrar Saldırısı Koruması:** Öğrenci tarayıcısında/cihazında üretilen ECDSA (SHA-256) anahtar çifti IndexedDB (`idb-keyval`) üzerinde saklanır. Her okutmada `burdayim|<token>|<studentId>` yükü özel anahtarla imzalanarak sunucuya iletilir; böylece bir imza başka kullanıcı veya başka oturum için tekrar kullanılamaz.
- **Konum Doğrulaması ve Raporlama:** Derslik koordinatlarıyla konum doğrulaması yapılır; akademisyenler CSV/Excel (`csv-parse`, `exceljs`) ile öğrenci listesi aktarıp yoklama raporu alabilir.
- **İzole Gömülü Entegrasyon:** Rehber uygulamasındaki `Yoklama` sekmesi, mobilde `react-native-webview` (`AttendanceEmbed.jsx`), web'de `iframe` (`AttendanceEmbed.web.jsx`) üzerinden BurdayımAPP'i açar. Öğrenci şifresi, konum verisi ve yoklama kayıtları rehber uygulaması tarafından görülmez ve depolanmaz.

---

## Güvenlik Mimarisi (Savunma Derinliği)

- **Rol Tabanlı Firestore Erişim Kontrolü (`firestore.rules`):** Yalnızca tanımlı 9 kampüs koleksiyonu herkese salt okunur açıktır; yazma işlemleri yalnızca `request.auth != null && request.auth.token.admin == true` custom claim doğrulamasından geçen yönetici hesaplarına izin verir. Listede yer almayan tüm koleksiyonlar (`/{document=**}`) varsayılan olarak reddedilir.
- **Sunucu Tarafı Regex URL Koruması (`docs/firestore.rules.onerilen`):** Sıkılaştırılmış kural seti; `yoklamaUrl`, `obsUrl`, `appShareUrl`, `link`, `mapUrl` ve `avesisUrl` alanlarında `javascript:`, `data:`, `file:` ve `intent:` şemalarını veritabanı seviyesinde engeller.
- **İstemci ve Panel Ortak Alan Adı İzin Listesi (Allowlist):** Kamera ve konum iznine sahip gömülü yoklama penceresi hem mobil istemcide (`attendanceUrl.js`) hem yönetim panelinde (`attendanceHost.js`) yalnızca `burdayimapp.vercel.app` ve `*.ankara.edu.tr` HTTPS adreslerini kabul eder; iki tarafın aynı kararı verdiği birim testiyle güvence altındadır.
- **Girdi Temizleme ve Güvenli Bağlantılar (`safeUrl.js`):** Veritabanından gelen görsel, paylaşım ve e-posta bağlantıları açılmadan önce doğrulanır; e-posta alanlarında parametre enjeksiyonu (`?cc=...`) engellenir.
- **HTTP Güvenlik Başlıkları ve API Koruma:** Vercel dağıtım dosyalarında (`mobile/vercel.json`, `admin/vercel.json`) ve Express sunucusunda `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` ve panel için clickjacking koruması tanımlıdır. BurdayımAPP API'si giriş/kayıt uç noktalarını `express-rate-limit` ile 15 dakikalık pencerede sınırlandırır, tüm istek gövdelerini `zod` ile doğrular, web için `httpOnly` çerez ve mobil için `Bearer` JWT (`jose` HS256) uygular.

---

## Performans ve Mühendislik Optimizasyonları

- **Görsel Boru Hattı ve Paket Küçültme:** 4–9 MB aralığındaki 18 yüksek çözünürlüklü kampüs ve lojman fotoğrafı (toplam 97 MB), görüntü kalitesi korunarak 2048 px uzun kenar sınırına indirgenmiş ve kamera/tarih EXIF üst verileri temizlenmiştir. Bu işlem web üretim çıktısını **119 MB'tan 37 MB'a** düşürmüştür.
- **Ölü Kod ve Varlık Temizliği:** Referanssız bileşenler, yetim medya dosyaları ve boş dizinler denetim sürecinde temizlenmiş; `mobile/app/+not-found.js` ile Türkçe 404 yönlendirme ekranı ve kök `ErrorBoundary` hata yakalayıcı eklenmiştir.
- **Yerel İzin Yapılandırması:** `mobile/app.json` üzerinde Android (`CAMERA`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`) ve iOS (`NSCameraUsageDescription`, `NSLocationWhenInUseUsageDescription`) izinleri Türkçe açıklamalarıyla eksiksiz tanımlanmıştır.

---

## Kullanılan Teknolojiler (Tech Stack)

### Mobil ve Web İstemcisi (`mobile/`)

- **React Native `0.88.2`, Expo SDK `~58.1.3`, React `19.3.0`** — iOS, Android ve Web için tek kod tabanlı çapraz platform mimari
- **Expo Router `~58.1.0` & `react-native-screens` `~4.31.0`** — Dosya tabanlı yönlendirme, async web route desteği ve yığın/sekme navigasyonu
- **React Native Web `^0.21.4`** — Mobil uygulamanın Vercel üzerinde statik web uygulaması olarak yayınlanması
- **Firebase SDK `^13.2.0`** — Cloud Firestore gerçek zamanlı dinleyicileri
- **AsyncStorage `2.2.0` & NetInfo `12.0.1`** — Çevrimdışı veri önbellekleme ve ağ durumu izleme
- **react-native-svg `15.16.0` & expo-linear-gradient `~58.0.4`** — Kavisli alt menü ve vektörel açılış animasyonu
- **react-native-webview `14.0.1`** — Mobilde kamera/konum destekli gömülü BurdayımAPP yoklama görünümü
- **expo-video, expo-splash-screen, expo-haptics, @expo-google-fonts/literata** — Medya oynatma, kesintisiz splash geçişi, dokunsal geri bildirim ve kurumsal tipografi

### Yönetim Paneli (`admin/`)

- **React `^19.3.1`, Vite `^8.3.6`, React Router DOM `^7.18.5`** — Yüksek hızlı SPA yönetim arayüzü
- **Tailwind CSS `^4.3.5` & Lucide React `^1.70.0`** — Kurumsal arayüz bileşenleri ve modal formlar
- **Firebase `^13.2.0` & Firebase Admin `^12.7.0`** — Gerçek zamanlı CRUD ve custom claim yetkilendirme
- **SheetJS (`xlsx` `^0.18.5`), `pdfjs-dist` `^6.5.438`, `mammoth` `^1.13.1`, `tesseract.js` `^7.0.0`** — Excel, PDF, Word ve OCR tabanlı otomatik belge işleme
- **Vitest `^5.1.2` & ESLint `^10.14.0`** — 63 birim testi ve statik kod denetimi

### BurdayımAPP QR Yoklama Sistemi (`burdayimapp/`)

- **pnpm Workspace `9.14.2` & TypeScript `~5.9.2`** — `sunucu/` ve `web-sitesi/` paketlerinin tip güvenli ortak yönetimi
- **Express `^5.1.0`, Prisma `6.19.3`, PostgreSQL (`embedded-postgres`)** — REST API, şema migrasyonları ve kurulumsuz yerel veritabanı
- **jose `^6.1.0`, bcryptjs `^3.0.2`, zod `^4.1.0`, express-rate-limit `^8.1.0`** — JWT oturum güvenliği, şifre özetleme, şema doğrulama ve hız sınırlama
- **qr-scanner `^1.4.2`, qrcode `^1.5.4`, idb-keyval `^6.2.2`, vite-plugin-pwa `^1.0.3`** — Dinamik QR üretimi/okuma, IndexedDB cihaz anahtarı saklama ve PWA desteği
- **exceljs `^4.4.0` & csv-parse `^6.1.0`** — Sınıf listesi içe aktarma ve yoklama rapor çıktıları

---

## Proje Yapısı (Directory Structure)

```text
nallihan-myo-mobil-rehber/
├── mobile/                                # Expo SDK 58 + Expo Router (iOS / Android / Web)
│   ├── app/                               # Dosya tabanlı ekranlar
│   │   ├── (tabs)/                        # Ana 5 sekme: _layout.js, index, yoklama, dorms, city, settings
│   │   ├── _layout.js                     # ErrorBoundary, ThemeProvider, Splash/Onboarding kapısı
│   │   ├── +not-found.js                  # Türkçe 404 ekranı
│   │   └── duyurular, yemekhane, ulasim, bolumler, takvim, yonetim, oyunlar
│   ├── src/
│   │   ├── features/                      # Özellik modülleri (announcements, attendance, city, dorms, onboarding...)
│   │   └── shared/                        # ThemeContext, offlineCache, firebase, safeUrl, attendanceUrl, menuFallback
│   ├── assets/                            # Optimize edilmiş kampüs/yurt görselleri, mühürler, tanıtım videoları
│   ├── app.json                           # iOS/Android kamera ve konum izinleri, EAS yapılandırması
│   └── vercel.json                        # Web SPA yönlendirme ve HTTP güvenlik başlıkları
├── admin/                                 # React 19 + Vite 8 + Tailwind CSS v4 Yönetim Paneli
│   ├── src/
│   │   ├── pages/                         # 10 yönetim sayfası (Duyurular, Yemekhane, Ulasim, Takvim, Ayarlar...)
│   │   ├── components/                    # Ortalanmış modal form sistemi ve düzen bileşenleri
│   │   └── utils/                         # menuExcelParser, scheduleParser, transportTime, attendanceHost, __tests__/
│   ├── scripts/                           # set-admin-claim.mjs (Firebase Admin yetki betiği)
│   └── vercel.json                        # Panel dağıtım ve clickjacking/güvenlik başlıkları
├── burdayimapp/                           # Bağımsız QR Yoklama Platformu (pnpm workspace)
│   ├── sunucu/                            # Express 5 + Prisma + PostgreSQL API, token/device lib, test & loadtest
│   ├── web-sitesi/                        # React 19 + Vite + PWA öğrenci (/ogrenci) ve akademisyen (/hoca) arayüzü
│   └── vercel/                            # Sunucusuz Vercel derleme betiği ve dağıtım rehberi
├── docs/                                  # Veri şeması notları ve önerilen sıkılaştırılmış Firestore kuralları
├── firestore.rules                        # Aktif Cloud Firestore güvenlik kuralları
├── PROJE_REHBERI.md                       # Ayrıntılı teknik savunma ve dosya haritası
├── DENETIM-RAPORU.md                      # 2 turlu güvenlik, performans, test ve tasarım denetim raporu
└── README.md
```

---

## Kalite Kontrolleri ve Test Süreci

| Denetim                              | Komut                                           | Kapsam ve Durum                                                                                                |
| ------------------------------------ | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Yönetim Paneli Birim Testleri        | `cd admin && npm test`                          | 8 test dosyası, 63 test geçti (Excel menü, Türkçe normalizasyon, sefer zamanı, yoklama host uyumu, yedek menü) |
| Statik Kod Analizi                   | `cd admin && npm run lint`                      | ESLint hatasız                                                                                                 |
| Panel Üretim Derlemesi               | `cd admin && npm run build`                     | Vite üretim paketi başarılı                                                                                    |
| Mobil Uyumluluk Denetimi             | `cd mobile && npx expo-doctor`                  | 20/20 kontrol geçti                                                                                            |
| Mobil Web Derlemesi                  | `cd mobile && npx expo export --platform web`   | 37 MB statik çıktı, sıfır hata                                                                                 |
| Yoklama API Testleri ve Tip Kontrolü | `cd burdayimapp && pnpm test && pnpm typecheck` | QR token, cihaz imzası ve TypeScript denetimleri                                                               |

---

## Kurulum ve Çalıştırma

### 1. Mobil ve Web Uygulaması (`mobile/`)

```bash
cd mobile
cp .env.example .env      # Firebase anahtarlarını doldurun
npm install
npx expo start            # Mobil (Expo Go)
npx expo start --web      # Web önizleme
```

Android APK derlemesi (kamera ve konum izinlerinin yerel cihazda etkinleşmesi için):

```bash
cd mobile
npx eas build -p android --profile preview
```

### 2. Yönetim Paneli (`admin/`) ve Yönetici Yetkisi

```bash
cd admin
npm install
npm run dev               # Geliştirme sunucusu
npm test                  # 63 Vitest birim testi
npm run build             # Üretim derlemesi
```

Yetkili yönetici hesabına `admin: true` custom claim atamak için (servis hesabı JSON dosyasını repo dışında saklayın):

```bash
cd admin
GOOGLE_APPLICATION_CREDENTIALS=/tam/yol/servis-hesabi.json \
  node scripts/set-admin-claim.mjs personel@ornek.com
```

### 3. BurdayımAPP Yerel Geliştirme (`burdayimapp/`)

```bash
cd burdayimapp
pnpm install
cp sunucu/.env.example sunucu/.env
pnpm db                   # 1. terminal: gömülü PostgreSQL
pnpm db:setup             # 2. terminal: ilk kurulumda migrasyon + seed
pnpm dev                  # API + Web arayüzü (http://localhost:5173)
```

---

## Dokümantasyon Dizini

- [`PROJE_REHBERI.md`](PROJE_REHBERI.md) — Dosya bazlı teknik savunma ve modül haritası
- [`DENETIM-RAPORU.md`](DENETIM-RAPORU.md) — Güvenlik, performans, test ve tasarım denetim bulguları
- [`firestore.rules`](firestore.rules) — Aktif Cloud Firestore erişim kuralları
- [`docs/firestore.rules.onerilen`](docs/firestore.rules.onerilen) — Regex URL doğrulamalı sıkılaştırılmış kural önerisi
- [`docs/BILGI.md`](docs/BILGI.md) & [`admin/BILGI.md`](admin/BILGI.md) — Koleksiyon şemaları ve panel veri akışı
- [`burdayimapp/README.md`](burdayimapp/README.md) & [`burdayimapp/vercel/README.md`](burdayimapp/vercel/README.md) — QR yoklama kurulum ve Vercel dağıtım rehberi

## Lisans

Ankara Üniversitesi Nallıhan Meslek Yüksekokulu Bilgisayar Programcılığı Programı kapsamında geliştirilmiştir. Lisans ayrıntıları için [`mobile/LICENSE`](mobile/LICENSE) dosyasına bakınız.
