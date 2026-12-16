# Nallıhan MYO Mobil Rehber & Yönetim Paneli — Teknik Rehber ve Sunum Haritası

Bu belge, projeyi geliştirirken veya sunum/jüri savunmasında **"Şu özelliği nerede yaptın, nasıl çalışıyor?"** sorularına 3 saniyede doğru dosyayı açıp net teknik cevap verebilmek için hazırlanmıştır.

---

## 1. Teknoloji Yığını (Tech Stack)

| Katman | Teknoloji | Neden Seçildi? |
| :--- | :--- | :--- |
| **Mobil Uygulama** | React Native + Expo SDK 58 + Expo Router | Tek kod tabanından iOS, Android ve Web çıktısı; dosya tabanlı temiz yönlendirme |
| **Yönetim Paneli** | React + Vite + Tailwind CSS | Hızlı web paneli, tarayıcıda anında Excel işleme ve Firestore yönetimi |
| **Veritabanı & Canlı Senkron** | Firebase Firestore (`onSnapshot`) | Panelde yapılan güncellemenin uygulamaya sayfa yenilemeden anlık yansıması |
| **Çevrimdışı Önbellek** | `@react-native-async-storage/async-storage` + `NetInfo` | İnternet yokken son verileri koruma, tema ve oyun rekorlarını cihazda saklama |
| **Excel Ayrıştırma** | SheetJS (`xlsx`) | SKS yemek listelerini sunucu maliyeti olmadan tarayıcıda JSON'a dönüştürme |
| **UX & Mikro Animasyon** | `Animated`, `expo-linear-gradient`, `expo-haptics` | Kurumsal gradyan, yumuşak yaylanma, dokunsal geri bildirim ve iskelet yükleme |

---

## 2. Hoca Soru-Cevap ve Dosya Bulma Haritası

| Hoca Ne Sorabilir? | Açılacak Dosya | Gösterilecek Fonksiyon / Bileşen | 2 Cümlelik Net Cevap |
| :--- | :--- | :--- | :--- |
| **Uygulama internetsiz (offline) nasıl çalışıyor?** | `mobile/src/shared/utils/offlineCache.js` | `useFirestoreWithCache`, `OfflineBanner` | Ekran açılır açılmaz önce `AsyncStorage`'daki son önbelleği çizip sıfır bekleme sağlıyoruz, paralelinde Firestore canlı dinleyicisi bağlanıyor. İnternet koparsa son kayıt ekranda kalıyor. |
| **Çevrimdışı girince kullanıcıyı nasıl uyarıyorsun?** | `mobile/src/shared/components/OfflineNoticeModal.jsx` | `OfflineNoticeModal`, `isStateOffline` | Kök düzende (`app/_layout.js`) durduğu için hangi ekranda olunursa olunsun telefondaki `NetInfo` ve web'deki `offline` olayını yakalayıp uyarı modalı açıyor. Kullanıcı "Tamam" deyince `dismissedRef` ile aynı kopmada tekrar rahatsız etmiyor. |
| **Excel yemek listesini sisteme nasıl aktarıyorsun?** | `admin/src/utils/menuExcelParser.js` (çağıran sayfa: `admin/src/pages/Yemekhane.jsx`) | `parseMealExcelFile`, `parseExcelDateCell`, `parseItemAndKcal`, `mergeMonthlyDays` | SheetJS ile `.xlsx` dosyası doğrudan tarayıcıda okunuyor; Excel seri tarihleri `YYYY-MM-DD`'ye, yemek hücreleri ise regex ile `{ name, kcal }` yapısına çevriliyor. Öğle ve akşam birbirini ezmeden birleştirilip `dining/menu_YYYY-MM` belgesine yazılıyor. |
| **Ana sayfadaki kaydırılabilir yemek kartı nasıl çalışıyor?** | `mobile/src/features/dining/MonthlyMenuWidget.jsx` | `MonthlyMenuWidget`, `getLiveDiningStatus`, `MealSlide` | Yatay gün şeridi otomatik bugüne odaklanıyor; saat 15:00 sonrası veya hafta sonuysa otomatik Akşam sekmesi açılıyor. Dakikada bir güncellenen `getLiveDiningStatus` fonksiyonu yemekhanenin açık olup olmadığını ve kalan dakikayı canlı hesaplıyor. |
| **Sıradaki otobüs saatini nasıl hesaplıyorsun?** | `mobile/src/shared/utils/transportTime.js` (çağıran ekran: `mobile/app/ulasim.js`) | `findNextDeparture` | `transportation` koleksiyonundaki `ego677` / `ota577` belgelerinde serbest metin olarak tutulan kalkış saatlerinden (`nallihanDeparture`, `ankaraDeparture`) regex ile tüm `SS:DD` saatlerini çıkarıp dakikaya çeviriyor. Anlık saatten büyük ilk seferi bulup "X sa Y dk sonra" şeklinde canlı geri sayım gösteriyor. |
| **Gece modu ve yazı boyutu nasıl saklanıyor?** | `mobile/src/shared/context/ThemeContext.js` | `ThemeProvider`, `useTheme`, `scaleFont` | React Context ile tüm ekranlar tek renk paletinden (`PALETTES.light` / `dark`) besleniyor, tercih `AsyncStorage`'a kaydediliyor. `ready` bayrağı sayesinde kayıtlı tema okunmadan ekran varsayılan modla ezilmiyor. |
| **Bölümler ve yurtlar ilk kurulumda neden boş kalmıyor?** | `admin/src/utils/seedDefaults.js` ve `mobile/app/bolumler.js` | `ensureDefaultDepartments`, `ensureDefaultDormitories`, `FALLBACK_DEPARTMENTS` | Koleksiyon boşsa sabit belge ID'leriyle (`setDoc`) varsayılan 4 bölüm ve yurtlar bir kez otomatik yazılıyor, kopya kayıt oluşmuyor. Mobil tarafta da ilk açılış için yerel yedek dizi bulunuyor. |
| **Oyunlar gerçekten çevrimdışı mı, Block Blast nasıl çalışıyor?** | `mobile/src/features/games/BlockBlastGame.jsx` ve `gameStorage.js` | `canPlace`, `findCompletedLines`, `computePreviewAt`, `generateTray` | Tüm oyunlar harici API olmadan tamamen cihazda çalışır ve rekorlar `AsyncStorage`'da tutulur. Block Blast'ta 8×8 matris üzerinde `measureInWindow` ile parmak koordinatı hücreye çevrilir, `generateTray` tahtada yer varsa en az 1 sığan parça üretir. |
| **2048'de 4 yönü ayrı ayrı mı kodladın?** | `mobile/src/features/games/Game2048.jsx` | `slideRowLeft`, `transpose`, `moveBoard` | Hayır; sağ, yukarı ve aşağı hamleleri matris transpozu (`transpose`) ve satır ters çevirme (`reverse`) ile tek bir sola kaydırma (`slideRowLeft`) fonksiyonuna indirgedim. Bu yaklaşım kod tekrarını ve hata riskini azaltıyor. |
| **Beklenmeyen bir hata olursa uygulama çöker mi?** | `mobile/src/shared/components/ErrorBoundary.jsx` | `getDerivedStateFromError`, `handleReset` | Uygulamanın en dışını (`app/_layout.js`) saran React `ErrorBoundary` sınıfı, olası render hatalarında beyaz ekran yerine kurumsal "Ekranı Yenile" ekranı göstererek oturumu kurtarır. |
| **Arka plandaki şeffaf logo ve basma animasyonları nerede?** | `mobile/src/shared/components/LogoWatermark.jsx`, `ScalePressable.jsx`, `Skeleton.jsx` | `LogoWatermark`, `ScalePressable`, `SkeletonList` | `LogoWatermark` tüm ekranların arkasında `pointerEvents="none"` ile tıklamayı engellemeden kurumsal derinlik katar. `ScalePressable` yaylanma + `expo-haptics` titreşim, `Skeleton` ise veri beklerken iskelet animasyonu sunar. |
| **Navigasyon mimarin nasıl kuruldu?** | `mobile/app/_layout.js` ve `mobile/app/(tabs)/_layout.js` | `StartupGate`, `ThemedShell`, `TabLayout` | Açılışta `Splash → Onboarding → Ana Uygulama` sırası işler. Ana menüde 5 sekme (`Tabs`), detay ekranları (Yemekhane, Ulaşım, Bölümler, Takvim, Yönetim, Duyurular, Oyunlar) ise üst yığın (`Stack`) olarak ayrılmıştır. |
| **Akademisyen araması Türkçe harflerde hata veriyor mu?** | `mobile/src/features/campus/CampusSearch.js` ve `mobile/app/yonetim.js` | `normalizeTurkish` | `normalizeTurkish` fonksiyonu `ç, ğ, ı, İ, ö, ş, ü` karakterlerini standartlaştırır; kullanıcı "ismail" de yazsa "İsmail" de yazsa doğru sonucu bulur. |

---

## 3. Firestore Veritabanı Şeması

| Koleksiyon / Belge | Kim Yazar? | Kim Okur? | İçerik Özeti |
| :--- | :--- | :--- | :--- |
| `dining/info` | Admin (`Yemekhane.jsx`) | Mobil (`index.js`, `yemekhane.js`) | Öğrenci/personel/misafir yemek ücretleri ve son güncelleme |
| `dining/menu_YYYY-MM` | Admin (`Yemekhane.jsx`) | Mobil (`index.js`, `yemekhane.js`) | `monthKey`, `monthLabel`, `days: { 'YYYY-MM-DD': { lunch, dinner } }` |
| `duyurular/{id}` | Admin (`Duyurular.jsx`) | Mobil (`index.js`, `duyurular.js`) | `baslik`, `ozet`, `govde`, `link`, `gorsel`, `acil`, `hedef`, `yayinda`, `yayinTarihi`, `createdAtMs` |
| `departments/{id}` | Admin (`Bolumler.jsx` + `seedDefaults.js`) | Mobil (`bolumler.js`) | `name`, `head`, `shortDesc`, `highlights[]` (4 bölüm otomatik tohumlanır) |
| `dormitories/{id}` | Admin (`Yurtlar.jsx` + `seedDefaults.js`) | Henüz yok: `(tabs)/dorms.js` bu koleksiyonu okumaz, yerel `mobile/src/features/dorms/dormsData.js` dosyasını kullanır | `name`, `type`, `phone`, `mapUrl`, `address`, `features`, `capacityNote`, `note`, `status` |
| `transportation/{şehir-firma}` (ör. `ankara-ego-677`) | Admin (`Ulasim.jsx`) | Mobil (Şehrimiz sekmesi, `src/features/city/useFirestoreTransport.js`) | `cityKey`, `cityLabel`, `serviceType`, `companyName`, `routeSummary`, `activeDays`, `weekdayFromNallihan`, `weekdayToNallihan`, `weekendFromNallihan`, `weekendToNallihan`, `studentPrice`, `civilPrice`, `phones`, `notes`, `posterImage`, `isVisible` |
| `transportation/{ego677,ota577}` (eski belgeler) | Artık hiçbir panel sayfası yazmaz | Mobil (`ulasim.js`), Admin (`Dashboard.jsx`) | `studentPrice`, `civilPrice`, `ankaraDeparture`, `nallihanDeparture`, `estimatedDuration` |
| `academicCalendar/current` | Admin (`AkademikTakvim.jsx`) | Mobil (`takvim.js`) | `imageData` (base64 takvim görseli — 1x-4x yakınlaştırılabilir) |
| `staff/{id}` | Admin (`Yonetim.jsx`) | Mobil (`yonetim.js`) | `category` (`yonetim` / `akademisyen`), `title`, `name`, `roleTitle`, `department`, `email`, `order` |
| `settings/contact` | Admin (`Ayarlar.jsx`) | Mobil (`index.js`, `settings.js`, `yoklama.js`) | Yüksekokul iletişim telefonu, genel bilgiler ve yoklama sistemi adresi (`yoklamaUrl`) |
| `places/{id}` | Admin (`GezilecekYerler.jsx`) | Mobil (Şehrimiz sekmesi, `src/features/city/useFirestorePlaces.js`) | `name`, `categoryKey`, `categoryLabel`, `distanceLabel`, `tags`, `latitude`, `longitude`, `customDescription`, `studentTip`, `photos`, `customImage`, `isVisible` |
| `settings/citySlides` | Admin (`GezilecekYerler.jsx`) | Mobil (Şehrimiz sekmesi, `src/features/city/useFirestoreCitySlides.js`) | `slides[]` (`id`, `type`, `youtubeId`, `title`, `caption`, `url`); uygulama yalnızca görsel slaytları gösterir, YouTube bağlantılı olanları atlar |

---

## 4. 5 Dakikalık Jüri / Sunum Demo Sırası

1. **Açılış & Kurumsal Kimlik (30 sn):** Gradyanlı açılış ekranını (`AnimatedSplash`), üst kurumsal barı ve arka plandaki yarım şeffaf Ankara Üniversitesi logosunu (`LogoWatermark`) göster.
2. **Canlı Yemekhane & Admin Excel Senkronu (1.5 dk):** Admin panelden `.xlsx` yemek listesini sürükle-bırak ile önizleyip yayınla; mobil ekranda gün şeridinin, kalorilerin ve canlı *"Öğle/Akşam servisine X dk kaldı"* rozetinin anlık güncellendiğini göster.
3. **Kampüs Rehberi & Akıllı Detaylar (1 dk):** **Ulaşım**'da sıradaki EGO 677 geri sayımını, **Bölümlerimiz**'de 4 bölüm akordeonunu, **Okul Yönetimi**'nde Türkçe duyarsız aramayı ve **Ayarlar**'dan **Koyu Mod** geçişini göster.
4. **Çevrimdışı Dayanıklılık Şovu (1 dk):** Uçak Modu'nu (veya Chrome DevTools → Offline) aç. Ekrana anında çıkan **"Çevrimdışı Moddasınız"** modalını göster, ardından menü/duyuru/bölüm verilerinin önbellekten sorunsuz okunduğunu kanıtla.
5. **Çevrimdışı Oyun Merkezi (1 dk):** Modal üzerindeki **"Oyun Merkezine Git"** kısayoluyla **Kampüs Block Blast** ve **2048**'i internetsiz oynayıp skor kaydını göstererek sunumu kapat.
