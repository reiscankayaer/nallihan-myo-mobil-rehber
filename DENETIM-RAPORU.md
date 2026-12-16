# Nallıhan MYO Mobil Rehber: Denetim Raporu

Tarih: 16 Aralık 2026
Kapsam: `mobile/` (uygulama), `admin/` (panel), `firestore.rules`, belgeler, klasör düzeni.
İki tur yapıldı: önce denetim (1–8. bölümler), sonra tasarım ve temizlik (9. bölüm).
`burdayimapp/` klasörü yalnızca okundu, değiştirilmedi.

## 1. Özet

- Klasördeki kod eskiydi. 28 dosya 14 Aralık tarihli zip'ten kalmaydı. Önce GitHub'daki güncel sürümle eşitlendi. Yoklama sekmesi ve yeni Firestore kuralları bu güncel sürümde zaten vardı.
- Güncel kodda **16 sorun düzeltildi**, 8 kullanılmayan dosya ve 4 boş/artık klasör Geri Dönüşüm Kutusu'na gönderildi.
- Kontrollerin hepsi geçiyor: 63 test, lint temiz, panel derleniyor, uygulama web'e derleniyor, expo-doctor 20/20.
- Web çıktısı 119 MB'tan 37 MB'a indi (kampüs fotoğrafları küçültüldü).
- **Değişiklikler yalnızca bu klasörde.** Canlı siteye, GitHub'a, Firebase'e hiçbir şey gönderilmedi. Canlıya geçmesi için 6. bölümdeki adımlar gerekiyor.
- Jüriden önce mutlaka yapılacak üç iş: şaka duyurularını silmek, kuralların canlıda aynı olduğunu doğrulamak, QR okutmayı gerçek telefonda denemek.
- **İkinci tur (tasarım ve temizlik) de tamamlandı:** Şehrimiz lacivert-altın oldu, kartlar sadeleşti, giriş animasyonu ve tanıtım ekranı yenilendi, oyun bitiş ekranı düzeltildi, paneldeki formlar ortada açılan tek pencereye taşındı. Ayrıntı 9. bölümde.

## 2. Çalıştırılan kontroller

| Kontrol | Komut | Sonuç |
|---|---|---|
| Panel lint | `cd admin && npx eslint .` | Temiz |
| Testler | `cd admin && npm test` | 8 dosya, 63 test geçti (başta 18 testti) |
| Panel derleme | `cd admin && npx vite build` | Başarılı. Tek uyarı: ana dosya 2,1 MB |
| Uygulama sağlık kontrolü | `cd mobile && npx expo-doctor` | 20/20 |
| Uygulama web derlemesi | `cd mobile && npx expo export --platform web` | Başarılı, 37 MB |
| Bağımlılık taraması | `npm audit --omit=dev` | Panel: 6 uyarı. Uygulama: 14 uyarı. Ayrıntı 4. bölümde |
| Tarayıcıda gezme (telefon boyutu) | yerel önizleme | Ana sayfa, Yoklama, Yurtlar, Şehrimiz, Ayarlar, Duyurular, Bölümler, Yemekhane, Ulaşım, Takvim, Yönetim, Oyunlar açılıyor. Kırık görsel veya 404 yok |
| Panel giriş sayfası | yerel önizleme | Açılıyor, logo ve ikon yükleniyor. Girişsiz `/duyurular` isteği girişe dönüyor |
| Canlı veritabanı (yalnız okuma) | herkese açık okuma | Koleksiyonlar okunuyor. Listede olmayan koleksiyonlar (`users`, `admins`) reddediliyor |

Tarayıcı konsolundaki tek hata `collapsable` uyarısıydı. İkinci turda giderildi (9. bölüm).

## 3. Düzeltilenler

Ciddiyet: **Yüksek** = jüride görünür veya veri güvenliğini etkiler. **Orta** = yanlış bilgi veya güvenlik zayıflığı. **Düşük** = düzen, temizlik.

| # | Ne | Nerede | Ciddiyet | Nasıl görüldü | Ne yapıldı |
|---|---|---|---|---|---|
| 1 | Klasördeki 28 dosya eskiydi. Yoklama sekmesi yoktu, kurallar gevşekti | 28 dosya | Yüksek | Dosyalar GitHub'daki sürümle karşılaştırıldı | GitHub'daki güncel sürümle değiştirildi |
| 2 | Yoklama adresi her https sitesine ayarlanabiliyordu. Bu adres kamera ve konum izni olan pencerede açılıyor; öğrenci orada şifresini yazıyor | `mobile/src/shared/utils/attendanceUrl.js:42`, `mobile/app/(tabs)/yoklama.js:50` | Orta | Kod okundu | Yalnızca `burdayimapp.vercel.app` ve `ankara.edu.tr` adresleri açılıyor. Başka adres yazılırsa varsayılan adres açılır |
| 3 | Panel, uygulamanın açmayacağı adresi kaydediyordu | `admin/src/pages/Ayarlar.jsx:163`, `admin/src/utils/attendanceHost.js` | Orta | Kod okundu | Panel de aynı kısıtı uyguluyor. İki tarafın aynı kararı verdiğini bir test denetliyor |
| 4 | Ulaşım ekranı panelin artık güncelleyemediği eski kaydı gösteriyordu. EGO 677 için Ulaşım ekranı 13.00 / 12.00, Şehrimiz sekmesi 09:30, 18:00 / 06:30, 15:00 diyordu | `mobile/app/ulasim.js:298`, `mobile/src/shared/utils/transportLegacy.js` | Yüksek | İki ekran tarayıcıda yan yana görüldü | Ulaşım ekranı artık panelin yazdığı kaydı okuyor. İki ekran aynı saati gösteriyor. Hafta sonu ayrı saat varsa onu gösterir |
| 5 | Ocak 2027'den sonra menü yüklenmezse uygulama "Aralık 2026" menüsünü güncelmiş gibi gösterecekti | `mobile/app/(tabs)/index.js:470`, `mobile/app/yemekhane.js:114`, `mobile/src/shared/utils/menuFallback.js` | Orta | Kod okundu, testle doğrulandı | Yedek menü yalnızca kendi ayında gösterilir. Diğer aylarda "Bu ayın menüsü henüz yüklenmedi" yazar |
| 6 | Ana sayfa ile Duyurular ekranı çevrimdışı kaydı aynı isimle ama farklı biçimde saklıyordu. İnternetsizken tarihler ve sıralama bozuluyordu | `mobile/app/duyurular.js:219` | Orta | Kod okundu | Duyurular ekranına ayrı kayıt adı verildi |
| 7 | Uygulamada kamera ve konum izni tanımlı değildi. Android'de sayfa içi QR okutma reddedilir, iPhone'da uygulama kapanır | `mobile/app.json:12-15, 26-30` | Yüksek | WebView kütüphanesinin kaynak kodu okundu | İzinler ve Türkçe açıklamaları eklendi. **Yeni APK derlenince geçerli olur** |
| 8 | Olmayan adreste İngilizce "Unmatched Route" sayfası çıkıyordu | `mobile/app/+not-found.js` | Düşük | Tarayıcıda görüldü | Türkçe "Sayfa bulunamadı" ekranı eklendi, tarayıcıda denendi |
| 9 | Sitelerde güvenlik başlıkları yoktu | `admin/vercel.json`, `mobile/vercel.json` | Düşük | Canlı sitelerin yanıt başlıkları okundu | `nosniff`, `Referrer-Policy` eklendi. Panele ayrıca başka sitede çerçeve içinde açılmayı engelleyen başlık eklendi. Yeniden yayınlanınca geçerli olur |
| 10 | E-posta alanına `?cc=...` eklenerek e-posta bağlantısı değiştirilebiliyordu | `mobile/app/yonetim.js:209` | Düşük | Kod okundu | Yalnızca düz e-posta adresi kabul ediliyor |
| 11 | Veritabanından gelen görsel ve paylaşım adresleri denetlenmiyordu | `mobile/src/shared/utils/safeUrl.js`, `mobile/app/(tabs)/settings.js:247`, `useFirestorePlaces.js:98`, `useFirestoreCitySlides.js:31`, `TransportRouteCard.js:162` | Düşük | Kod okundu | Yalnızca http(s) ve resim verisi kabul ediliyor |
| 12 | Takvimde boş bir kayıt ya da gezilecek yerde bozuk bir etiket ekranı çökertiyordu | `mobile/app/takvim.js:73-80`, `useFirestorePlaces.js:143-146` | Düşük | Kod okundu | Bozuk kayıtlar atlanıyor |
| 13 | 17 kampüs fotoğrafı ve 1 lojman fotoğrafı çok büyüktü (her biri 4–9 MB, toplam 97 MB). Web'de ana sayfa bunları indiriyordu | `mobile/assets/campus/`, `mobile/assets/kiz-lojman/lojman-1.jpg` | Orta | Dosya boyutları ölçüldü | Uzun kenar 2048 piksele indirildi: toplam 12 MB. Dosya adları aynı, yön doğru, görüntü aynı. Fotoğraflardaki kamera modeli ve çekim tarihi bilgisi de silindi |
| 14 | Hiçbir yerde kullanılmayan dosyalar | `CampusSearchModal.jsx`, `CampusSlider.js`, `YouTubeFrame.native.js`, `YouTubeFrame.web.js`, `AppLogo.jsx`, `mobile/src/shared/utils/menuExcelParser.js`, `mobile/public/icon.png`, `admin/public/icon.png` | Düşük | Tüm kodda arandı, kullanan yok | Geri Dönüşüm Kutusu'na gönderildi. `campusData.js` içindeki kullanılmayan iki liste silindi |
| 15 | Boş ve artık klasörler | `admin/api`, `admin/src/assets`, `mobile/public`, `admin/dist` (eski derleme çıktısı) | Düşük | Dizin tarandı | Geri Dönüşüm Kutusu'na gönderildi |
| 16 | Belgeler kodla uyuşmuyordu | `PROJE_REHBERI.md`, `README.md`, `docs/BILGI.md`, `admin/BILGI.md`, `admin/README.md` | Düşük | Belgeler kodla karşılaştırıldı | Koleksiyon tablosu, Yoklama anlatımı ve panel belgeleri güncellendi. `admin/README.md` hazır şablondu, yeniden yazıldı |

Ek olarak sıkılaştırılmış bir kural önerisi hazırlandı: `docs/firestore.rules.onerilen`. Yayında değil, çalıştırılarak denenmedi (7. bölüm).

## 4. Düzeltilmeyenler ve nedeni

| Ne | Nerede | Ciddiyet | Neden dokunulmadı |
|---|---|---|---|
| Canlıda 3 şaka duyuru yayında ("çılgın erbaturla iş başında", "kızlar çıldırmış", "Değerli nmyo halkının yıkım ikilisi") | Firestore `duyurular` | **Yüksek** | Canlı veritabanına yazma yetkim yok. Panelden silinmeli |
| Yoklama penceresi içindeki sayfa başka bir siteye geçerse o site de pencerede açılır | `mobile/src/features/attendance/AttendanceEmbed.jsx:16` | Orta | Açılış adresi artık kısıtlı, risk azaldı. Bu dosya telefonda denenemediği için ve gösterimin ana özelliği olduğu için değiştirilmedi |
| Panel, Excel okuma kütüphanesi `xlsx 0.18.5` kullanıyor; bilinen iki açığı var ve npm'de düzeltilmiş sürümü yok | `admin/src/utils/menuExcelParser.js:111` | Orta | Dosyayı yalnızca yönetici kendi seçip yüklüyor. Kütüphane değiştirmek jüri öncesi riskli |
| Panel, PDF ve yazı tanıma kodunu çalışırken dış bir adresten (jsDelivr) indiriyor, bütünlük denetimi yok | `admin/src/utils/scheduleParser.js:3-4` | Orta | Düzeltmek paketleme düzenini değiştirir. Jüri sonrası yapılmalı |
| Diğer `npm audit` uyarıları (`websocket-driver`, `@grpc/grpc-js`, `ws`) | kilit dosyaları | Düşük | Bunlar sunucu tarafı ya da geliştirme aracı kodunda. Telefona ve tarayıcıya giden kodda çalışmıyor. Jüri sonrası `npm audit fix` yeterli |
| Paneldeki Yurtlar sayfası uygulamayı etkilemiyor. Uygulama yurtları sabit dosyadan okuyor | `mobile/app/(tabs)/dorms.js`, `mobile/src/features/dorms/dormsData.js` | Orta | Bağlamak yeni özellik demek. Belgelere doğrusu yazıldı |
| Panelden eklenen YouTube slaytları uygulamada görünmüyor | `mobile/src/features/city/useFirestoreCitySlides.js:31` | Düşük | Aynı neden |
| Paneldeki iletişim alanları (`schoolPhone`, `schoolEmail`, `address`, `obsUrl`) uygulamada kullanılmıyor. OBS adresi kodda sabit | `mobile/app/(tabs)/index.js` | Düşük | Aynı neden |
| ÖTA 577-3 kartı hâlâ eski kayıttan okunuyor, panelden güncellenemiyor. Panel ana sayfası da eski kayıtların tarihini gösteriyor | `mobile/app/ulasim.js`, `admin/src/pages/Dashboard.jsx:53-54` | Düşük | Panelde bu hattın karşılığı yok |
| Panelde Bölümler ve Yurtlar sayfası her açılışta silinmiş varsayılan kayıtları geri getiriyor | `admin/src/pages/Bolumler.jsx:221`, `admin/src/pages/Yurtlar.jsx:268` | Düşük | Davranış değişikliği, sahibinin kararı |
| Panel tek 2,1 MB dosya olarak yükleniyor | `admin/` | Düşük | Parçalamak yapı değişikliği ister |
| Akademik takvim başlığında "LİSANSÜSTÜ" yazıyor, bazı satırlarda harf arası boşluk var ("Final Sınav ı Tarihleri") | Firestore `academicCalendar/current` | Orta | Veri hatası. Panelden takvim yeniden yüklenmeli |
| Gezilecek yer kayıtlarının dördü 363–600 KB (fotoğraf kaydın içinde). Sınır 1 MB | Firestore `places` | Düşük | Veri. Yeni fotoğraf eklerken dikkat edilmeli |
| Kökte 117 MB'lık eski arşiv duruyor | `nallihan-kaynak.zip` | Düşük | Sizin dosyanız, silmedim. Eski dosyaların kaynağı buydu; klasörden çıkarın |
| `burdayimapp/` kopyası asıl BurdayımAPP projesinden 4 dosyada farklı (örnek öğrenci adları ve yorum satırları) | `burdayimapp/sunucu/prisma/seed.ts` ve 3 dosya | Düşük | Kapsam dışı, yalnız not edildi |
| Kökteki `package.json` | | Düşük | README buna değiniyor, bırakıldı. (`mobile/assets/splash-icon.png` ikinci turda kaldırıldı) |

## 5. Denenemeyenler

- **Gerçek telefon ve APK.** Hiçbir şey telefonda denenmedi. Kamera izni, sayfa içi QR okutma ve yeni "menü yok" kutusu yalnızca kod okunarak ve web'de kontrol edildi.
- **iPhone.** Hiç denenmedi.
- **Panelin giriş arkasındaki sayfaları.** Gerçek şifreyle giriş yapmadım. Ayrıca Bölümler ve Yurtlar sayfaları açılınca canlı veritabanına yazıyor.
- **Firestore kuralları.** Çalıştırılarak denenemedi (emülatör Java 11 istiyor, bilgisayarda Java 8 var). Kurallar okunarak ve canlıda yalnızca okuma isteğiyle kontrol edildi. Canlıdaki kuralların depodakiyle aynı olduğu doğrulanamadı.
- **Karanlık mod.** İlk turda denenmedi; ikinci turda tarayıcıda denendi (9. bölüm).
- **Hafta sonu ulaşım saatleri.** Yalnızca testle doğrulandı (bugün çarşamba).
- **Yeni başlıklar ve izinler.** Yayınlanmadan ve yeni APK derlenmeden görülemez.

## 6. Sahibinin yapması gerekenler (sırayla)

1. **Şaka duyuruları silin.** Panel > Duyurular. Jüri uygulamayı açtığında ilk bunları görür.
2. **Değişiklikleri GitHub'a gönderin.** Bu klasör bir git deposu değil. Değişen dosyalar 8. bölümde. Depoya kopyalayıp bir PR açın. Vercel iki siteyi kendisi yeniden yayınlar.
3. **Yeni APK derleyin** (`eas build`). Kamera ve konum izni ancak yeni derlemede gelir. Derlemeden sonra telefonda Yoklama sekmesinden QR okutmayı deneyin.
4. **Firebase Console'da kontrol edin:**
   - Firestore > Rules: yayındaki metin depodaki `firestore.rules` ile aynı mı?
   - Authentication > Users: yalnızca yönetici hesapları mı var? Hangilerinde `admin` yetkisi var?
   - Authentication > Settings: yeni hesap açma kapalı mı? Yalnızca E-posta/Şifre girişi mi açık?
   - Storage kullanılmıyor; kuralı "herkese kapalı" olmalı.
5. **Paneli bir kez gezin:** Ulaşım'da EGO 677 saatleri doğru mu (şu an 09:30, 18:00 / 06:30, 15:00)? Ücretler panelde boş, uygulama eski kayıttaki 250 / 350'yi gösteriyor. Akademik takvimi yeniden yükleyin. Ocak 2027 menüsünü yükleyin.
6. **İsterseniz sıkı kuralları yayınlayın:** `docs/firestore.rules.onerilen`. Dosyanın başında sırası yazıyor. Önce Console'daki "Rules Playground" ile deneyin. Jüriden önce şart değil.
7. Jüri sonrası: `npm audit fix`, `xlsx` kütüphanesini değiştirmek, PDF kodunu pakete almak, Yurtlar sayfasını uygulamaya bağlamak.

## 7. Jüri güvenliği sorarsa

- **Kim yazabilir?** Yalnızca giriş yapmış ve `admin: true` yetkisi verilmiş hesap. Yetki sunucu tarafında, bir betikle verilir (`admin/scripts/set-admin-claim.mjs`). Kural: `firestore.rules` içindeki `isAdmin()`.
- **Kim okuyabilir?** Herkes. Uygulamada giriş yok, içerik zaten herkese açık rehber bilgisi.
- **Listede olmayan veri?** Kuralların son satırı her şeyi reddeder. Denendi: `users` ve `admins` okuma isteği reddedildi.
- **Koddaki Firebase anahtarı sır mı?** Hayır. Web anahtarı herkese açık olacak şekilde tasarlanmıştır; korumayı kurallar sağlar. Depoda gizli anahtar, şifre ya da servis hesabı dosyası yok.
- **Uygulama öğrenciden ne topluyor?** Hiçbir şey. Giriş, analiz, konum takibi yok. Kamera ve konum yalnızca Yoklama penceresindeki BurdayımAPP sitesi için istenir.
- **Yoklama penceresi güvenli mi?** Yalnızca `burdayimapp.vercel.app` ve `ankara.edu.tr` adresleri açılır. Bu kısıt uygulamada, panelde ve önerilen kurallarda aynıdır.
- **Zayıf yanlar (dürüst cevap):** kurallar alanların içeriğini denetlemiyor; yönetici hesabı ele geçirilirse içerik değiştirilebilir. Fotoğraflar veritabanı kaydının içinde tutuluyor. Kurallar otomatik testle denenmedi.

## 8. Değişen dosyalar (GitHub'daki `main` sürümüne göre)

**Değişen (43):**
`PROJE_REHBERI.md`, `README.md`, `admin/BILGI.md`, `admin/README.md`, `docs/BILGI.md`,
`admin/src/pages/Ayarlar.jsx`, `admin/src/utils/__tests__/attendanceUrl.test.js`, `admin/vercel.json`,
`mobile/app.json`, `mobile/vercel.json`,
`mobile/app/(tabs)/index.js`, `mobile/app/(tabs)/settings.js`, `mobile/app/(tabs)/yoklama.js`,
`mobile/app/duyurular.js`, `mobile/app/takvim.js`, `mobile/app/ulasim.js`, `mobile/app/yemekhane.js`, `mobile/app/yonetim.js`,
`mobile/src/features/campus/campusData.js`, `mobile/src/features/city/TransportRouteCard.js`,
`mobile/src/features/city/useFirestoreCitySlides.js`, `mobile/src/features/city/useFirestorePlaces.js`,
`mobile/src/features/dining/MonthlyMenuWidget.jsx`, `mobile/src/features/dorms/dormsData.js`,
`mobile/src/shared/utils/attendanceUrl.js`,
`mobile/assets/campus/IMG_*.jpeg` (17 fotoğraf), `mobile/assets/kiz-lojman/lojman-1.jpg`.

**Yeni (11):**
`DENETIM-RAPORU.md`, `docs/firestore.rules.onerilen`, `mobile/app/+not-found.js`,
`mobile/src/shared/utils/menuFallback.js`, `mobile/src/shared/utils/safeUrl.js`, `mobile/src/shared/utils/transportLegacy.js`,
`admin/src/utils/attendanceHost.js`,
`admin/src/utils/__tests__/attendanceHost.test.js`, `menuFallback.test.js`, `safeUrl.test.js`, `transportLegacy.test.js`.

**Silinen (GitHub'da olan 7 dosya, Geri Dönüşüm Kutusu'nda):**
`admin/public/icon.png`, `mobile/public/icon.png`,
`mobile/src/features/campus/CampusSearchModal.jsx`, `mobile/src/features/campus/CampusSlider.js`,
`mobile/src/features/city/YouTubeFrame.native.js`, `mobile/src/features/city/YouTubeFrame.web.js`,
`mobile/src/features/onboarding/AppLogo.jsx`.

**Yedek:** denetimden önceki klasörün tamamı
`BurdayımAPP/claude/yedek/nallihan-rehber-2026-12-16-denetim-oncesi.zip` içinde (142 MB). Fotoğrafların asılları da orada.

## 9. İkinci tur: tasarım ve temizlik

Bu turda veri okuma, Firebase, Yoklama adres denetimi ve alt menü koduna dokunulmadı; yalnızca görünüm ve temizlik yapıldı.

### 9.1 Yapılanlar

| # | İstek | Ne yapıldı | Nerede |
|---|---|---|---|
| 1 | Expo hatası | Geliştirme ekranında çıkan `collapsable` hatası giriş animasyonundaki halkadan geliyordu. Web'de bu özellik artık halkaya iletilmiyor; hata kayboldu | `mobile/src/features/onboarding/AnimatedSplash.jsx` |
| 2 | Giriş animasyonu | Arka plan daha açık, ferah bir maviye çekildi. Yazıların altına çok soluk bir Anıtkabir silüeti eklendi (çizim, fotoğraf değil; dosya boyutu artmadı). Mühür ve yazılarla çakışmıyor | aynı dosya |
| 3 | Tanıtım ekranı | Baştan tasarlandı: üstte 4 parçalı ilerleme çubuğu ve "Geç", sade çizimler, tek ana düğme ("Devam" → "Başla"), geri düğmesi. Açık ve koyu modu, yazı boyutu ayarını izliyor. 2. sayfa artık Yurtlar ve Yoklama'yı anlatıyor | `OnboardingScreen.jsx`, `OnboardingMockup.jsx` |
| 4 | Şehrimiz: kahverengi | Kahverengi şerit, çerçeve ve vurguların hepsi lacivert-altına çevrildi. Gezilecek yer etiketleri beş sade tona indirildi | `mobile/app/(tabs)/city.js`, `CityPlaceCard.js`, `TourismPlaceCard.js`, `TransportRouteCard.js`, `CityHeroSlider.js` |
| 5 | "360° görüntü yakında" | Kart, düğme işlevi, stilleri ve kullanılmayan içe aktarmalarıyla birlikte kaldırıldı | `mobile/app/(tabs)/city.js` |
| 6 | Saat balonları | Sefer saatleri düz yazı oldu ("06:30 · 08:45 · 10:45"); sıradaki sefer kalın. Ulaşım ekranında süre ve sıradaki kalkışlar sade satırlar | `TransportRouteCard.js`, `mobile/app/ulasim.js` |
| 7 | "Var / yok" rozetleri | Balon yerine sade satır: solda özellik, sağda küçük işaretle **Evet** ya da **Hayır** | `DormCard.js`, `CityPlaceCard.js` |
| 8 | Koyu / açık mod | Sabit yazılmış ve bir modda okunmayan renkler tema renklerine bağlandı: haber rozetleri, duyuru rozetleri, takvim (mor ve turuncu kaldırıldı), kadro kartları, menü kutusu, slayt vurguları | `(tabs)/index.js`, `duyurular.js`, `takvim.js`, `yonetim.js`, `yemekhane.js`, `MonthlyMenuWidget.jsx`, `CampusHeroSlider.jsx`, `FullscreenVideoModal.js` |
| 9 | Oyunlarda "Tekrar Oyna" çakışması | Bitiş penceresi yalnızca tahtayı örtüyordu; arkadaki düğmeler ve sürüklenen parça üstüne çıkıyordu. Artık tek ortak pencere tüm oyun alanını örtüyor, arkası tıklanamıyor, tek "Tekrar Oyna" düğmesi var | yeni `GameOverOverlay.jsx`; `BlockBlastGame.jsx`, `Game2048.jsx`, `MemoryGame.jsx` |
| 10 | Admin paneli | "Yandan giren" bir çekmece yoktu. Asıl sorun şuydu: ekleme formu sayfanın tepesinde açılıp kapanan bir şeritti ve her kayıt kendi içinde açılıp altındakileri aşağı itiyordu. Şimdi her liste sayfasında kayıtlar sade kartlar; "Yeni …" ve "Düzenle" **ekranın ortasında açılan tek tip pencere** açıyor. Ayarlar, Yemekhane ve Akademik Takvim düz sayfa içi kart. Kahverengi/sarı kutular kaldırıldı | yeni `admin/src/components/FormModal.jsx`, `PageHeader.jsx`, `RecordCard.jsx`, `StatusMessage.jsx`, `ui.js`; `admin/src/pages/` altındaki 10 sayfa, `AdminLayout.jsx` |
| 11 | Temizlik | Kullanılmayan içe aktarma (1), kullanılmayan stil (2), kullanılmayan görsel `mobile/assets/splash-icon.png` ve onu üreten satır, kullanılmayan `AccordionSection.jsx` kaldırıldı. Boş klasör yok. `qr-yoklama.js` ve `qr-attendance/` zaten yoktu | `CampusHeroSlider.jsx`, `(tabs)/settings.js`, `mobile/scripts/generate-icons.mjs` |

Panelde davranış olarak değişen birkaç küçük şey var; bilmeniz iyi olur:
- "Düzenle" her açılışta kaydı baştan yükler. Yarım bıraktığınız "Yeni …" formu ise pencereyi kapatsanız da durur.
- Formda değişiklik yaptıysanız pencere dışına basmak kapatmaz (yanlışlıkla silinmesin diye); Escape, çarpı ve "Vazgeç" kapatır.
- Ulaşım ve Gezilecek Yerler'de kayıt sürerken düğme kilitlenir; çift tıklama iki kayıt açmaz.
- Rehber turu (ilk girişte menünün yanında çıkan baloncuklar) aynen duruyor. Rahatsız ediyorsa kaldırması kolay.

### 9.2 Kontroller

| Kontrol | Sonuç |
|---|---|
| `cd admin && npm test` | 8 dosya, 63 test geçti |
| `cd admin && npm run build` | Başarılı (aynı tek uyarı: ana dosya 2,1 MB) |
| `cd admin && npx eslint .` | Temiz |
| `cd mobile && npx expo export --platform web` | Başarılı, 37 MB |
| `cd mobile && npx expo-doctor` | 20/20 |
| Uygulama kodunda kullanılmayan içe aktarma / değişken taraması | Temiz |
| Tarayıcı, telefon boyutu, **açık ve koyu mod** | Ana sayfa, Şehrimiz (üç bölüm), Yurtlar, Ulaşım, Takvim, Duyurular, Yönetim, Bölümler, Ayarlar, Oyun Merkezi, tanıtım turu görüldü. Okunmayan yazı, kahverengi kalıntı, konsol hatası yok |
| Oyun bitiş ekranı | 2048 (koyu mod) ve Hafıza (açık mod) sonuna kadar oynatıldı: pencere ortada, tek düğme, çakışma yok |
| Yoklama çerçevesi | Telefon ve masaüstü genişliğinde tam genişlik (1280 pikselde 0–1280), sağda boşluk yok, yatay kaydırma yok. `Auth.tsx` dosyasına dokunmak gerekmedi |
| Alt menü | 5 sekme ortalı ve simetrik (masaüstünde merkezler 127 / 374 / 640 / 906 / 1153), orta düğme tam ortada |
| Panel (sahte verili önizleme) | Tüm sayfalar gezildi. Duyuru eklendi, listeye düştü. Pencere ortada açılıyor, odak içine giriyor, arka sayfa kaymıyor; telefonda ekrana sığıyor |

### 9.3 Bu turda denenemeyenler

- **Gerçek telefon.** Yeni görünümlerin hiçbiri telefonda ya da APK'da görülmedi; hepsi tarayıcıda kontrol edildi. Özellikle giriş animasyonu, tanıtım ekranındaki kaydırma ve oyun bitiş penceresi telefonda bir kez denenmeli.
- **Block Blast bitiş ekranı.** Tarayıcıda oyunu bitiremedim. Diğer iki oyunla aynı pencereyi kullanıyor; yalnızca kodu okundu.
- **Panelin gerçek hali.** Panel gerçek şifreyle açılmadı. Görünüm, Firebase yerine sahte veri koyan geçici bir önizlemede denendi. Gerçek kayıt, silme ve dosya yükleme (Excel, PDF, fotoğraf) canlı veritabanıyla denenmedi; bu kodlara dokunulmadı.
- **Alt menünün telefon çentiği / güvenli alan davranışı.** Tarayıcıda görülemez.

### 9.4 Bu turda değişen dosyalar

**Uygulama (25 değişen, 1 yeni, 1 silinen):**
`mobile/app/(tabs)/city.js`, `(tabs)/index.js`, `(tabs)/settings.js`, `mobile/app/duyurular.js`, `oyunlar.js`, `takvim.js`, `ulasim.js`, `yemekhane.js`, `yonetim.js`,
`mobile/src/features/campus/CampusHeroSlider.jsx`,
`mobile/src/features/city/CityHeroSlider.js`, `CityPlaceCard.js`, `TourismPlaceCard.js`, `TransportRouteCard.js`,
`mobile/src/features/dining/MonthlyMenuWidget.jsx`, `mobile/src/features/dorms/DormCard.js`,
`mobile/src/features/games/BlockBlastGame.jsx`, `Game2048.jsx`, `MemoryGame.jsx`, `ReflexGame.jsx`,
`mobile/src/features/onboarding/AnimatedSplash.jsx`, `OnboardingMockup.jsx`, `OnboardingScreen.jsx`,
`mobile/src/shared/components/FullscreenVideoModal.js`, `mobile/scripts/generate-icons.mjs`.
Yeni: `mobile/src/features/games/GameOverOverlay.jsx`. Silinen: `mobile/assets/splash-icon.png`.

**Panel:** `admin/src/pages/` altındaki sayfalar (Duyurular, Bolumler, Yurtlar, Yonetim, Ulasim, GezilecekYerler, Ayarlar, Yemekhane, AkademikTakvim, Dashboard), `admin/src/components/AdminLayout.jsx`.
Yeni: `admin/src/components/FormModal.jsx`, `PageHeader.jsx`, `RecordCard.jsx`, `StatusMessage.jsx`, `ui.js`. Silinen: `admin/src/components/AccordionSection.jsx`.

Silinenler Geri Dönüşüm Kutusu'nda. Hiçbir şey GitHub'a, Vercel'e ya da Firebase'e gönderilmedi; canlıya geçmesi için 6. bölümdeki 2. ve 3. adımlar (GitHub'a gönderme, yeni APK) bu tur için de geçerli.
