# Nallıhan MYO Mobil Rehber ve Yönetim Paneli

Ankara Üniversitesi Nallıhan Meslek Yüksekokulu öğrencileri ve aday öğrencileri için geliştirilen girişsiz, çevrimdışı destekli mobil/web rehber uygulaması ile bu rehberi gerçek zamanlı yöneten web admin paneli.

| | |
| --- | --- |
| **Kurum** | Ankara Üniversitesi Nallıhan Meslek Yüksekokulu |
| **Mimari** | Monorepo (`mobile/`, `admin/`, `docs/`) |
| **Mobil & Web Uygulaması** | React Native, Expo SDK 58, Expo Router (JavaScript) — [Canlı Web](https://nallihan-myo-mobil-rehber-mobile.vercel.app) |
| **Yönetim Paneli** | React 19, Vite, Tailwind CSS (10 yönetim sayfası) — [Canlı Panel](https://nallihan-myo-mobil-rehber.vercel.app) |
| **Veritabanı & Yetki** | Firebase Cloud Firestore, Firebase Authentication (`admin: true` custom claim) |
| **Testler** | Vitest — `admin/` altında 4 test dosyası, 18 birim testi |

---

## Sistem Mimarisi ve Temel Özellikler

* **Girişsiz Öğrenci Uygulaması (`mobile/`):** Kayıtlı ve aday öğrenciler hesap açmadan duyurulara, yemekhane menüsüne, KYK yurtlarına, EGO 677 & ÖTA 577-3 sefer saatlerine, Nallıhan gezilecek yerlere, 4 bölüm bilgisine, akademik takvime ve 13 kişilik kadroya erişir.
* **Çevrimdışı Önbellek (Offline-First):** Firestore `onSnapshot` dinleyicileri `AsyncStorage` ve `NetInfo` ile desteklenir. Bağlantı kesildiğinde son senkronize edilen verilerle çalışmaya devam eder ve çevrimdışı uyarısı gösterir.
* **Gerçek Zamanlı Yönetim Paneli (`admin/`):** Duyurular, Yemekhane (SheetJS ile Excel aktarımı), Yurtlar, Ulaşım (Tesseract.js OCR ve PDF saat tarama), Gezilecek Yerler, Bölümler, Akademik Takvim (`pdfjs-dist` PDF / `mammoth` Word ayrıştırıcı), Okul Yönetimi ve Ayarlar sayfalarını içerir.
* **Yoklama Sekmesi (BurdayımAPP):** Alt menüdeki QR simgeli sekme, ayrı bir proje olan BurdayımAPP yoklama sitesini sekmenin içine gömer (telefonda WebView, web'de iframe; `mobile/src/features/attendance/AttendanceEmbed.jsx` ve `AttendanceEmbed.web.jsx`). Üst çubukta yenile, geri (yalnızca telefonda) ve "Harici tarayıcıda aç" düğmeleri bulunur; harici açma telefonda önce `burdayim://` adresini dener, uygulama yüklü değilse web sayfasını açar. Gömülü sayfada QR okutmak için kamera, isteğe bağlı olarak konum izni gerekir. Web adresi panelde Ayarlar → *Yoklama Sistemi Adresi* alanından (`settings/contact.yoklamaUrl`, yalnızca `https`) yönetilir. Öğrenci girişi ve yoklama verisi BurdayımAPP'te kalır.
* **Güvenlik Modeli:** `firestore.rules` tüm kampüs verilerini öğrencilere salt okunur (`allow read: if true`) sunar; yazma yetkisini yalnızca `request.auth != null && request.auth.token.admin == true` custom claim taşıyan yönetici hesaplarına açar.

## Klasör Yapısı

* `mobile/` — Expo SDK 58 + Expo Router uygulaması (ekranlar `mobile/app/`, ortak bileşen ve yardımcılar `mobile/src/`).
* `admin/` — React 19 + Vite + Tailwind CSS yönetim paneli ve `admin/scripts/set-admin-claim.mjs` yetki atama betiği.
* `firestore.rules` — Cloud Firestore güvenlik kuralları.
* `package.json` (kök) — Yalnızca kök Tailwind v4 PostCSS eklentisini (`@tailwindcss/postcss`) barındırır; uygulama bağımlılıkları `mobile/package.json` ve `admin/package.json` içinde yönetilir.
* `docs/` — Proje dokümantasyonu ve veri şeması notları.

## Kurulum ve Çalıştırma

### Mobil Uygulama (Expo)
```bash
cd mobile
npm install
npx expo start
```

### Yönetim Paneli (Vite)
```bash
cd admin
npm install
npm run dev
```

### Birim Testleri (Vitest)
Testler `admin/src/utils/__tests__/` altında yer alır ve şu saf fonksiyonları doğrular:
* `menuExcelParser.js` (`parseExcelDateCell`, `parseItemAndKcal`, `parseTotalKcal`, `mergeMonthlyDays`, `formatMonthLabel`)
* `turkishText.js` (`normalizeTurkish`)
* `transportTime.js` (`findNextDeparture`, `formatDiff`)
* `attendanceUrl.js` (`attendanceScanUrl`)

```bash
cd admin
npm test
```

## Yönetici Yetkisi (Custom Claim) ve Güvenlik Kuralları

1. Firebase Console üzerinden servis hesabı anahtarını (JSON) **repo dışındaki** bir klasöre indirin.
2. Yetkili admin e-postasına `admin: true` claim'i atayın:
```bash
cd admin
GOOGLE_APPLICATION_CREDENTIALS=/tam/yol/servis-hesabi.json \
  node scripts/set-admin-claim.mjs personel@ornek.com
```
3. `firestore.rules` içeriğini Firebase Console → **Firestore Database → Rules** sekmesine yapıştırıp yayınlayın.
4. Yönetim panelinde çıkış yapıp yeniden giriş yapın.
