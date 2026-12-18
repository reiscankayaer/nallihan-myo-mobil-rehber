/*
================================================================================
DOSYA: mobile/app/(tabs)/index.js
NE YAPAR?
  Uygulamanın ana açılış sekmesidir (Üniversitemiz / Kampüs). Üstte yüzen
  lacivert "ada" bar (arma, arama, ☰ menü: akademik kısayollar HomeMenu.jsx'te),
  altında kampüs videosu, haftalık takvim şeritli "Günün Menüsü" kartı, yana
  kayan Oyunlar şeridi (dokununca oyun doğrudan açılır), Haberler karuseli ve
  kategori sekmeli Duyurular akışı.

VERİ AKIŞI:
  - settings/contact, dining/info, dining/menu_YYYY-MM ve duyurular belgeleri
    useFirestoreWithCache ile canlı + çevrimdışı önbellekli dinlenir.
  - İnternet yoksa veya ilgili ay yüklenmediyse DECEMBER_2026_MENU yedeği
    yalnızca kendi ayında (Aralık 2026) devreye girer (pickMenu); diğer
    aylarda menü kartı "menü henüz yüklenmedi" bilgisini gösterir.

ÖNEMLİ BİLEŞENLER:
  - DailyMenuCard: 7 günlük şerit + Günün Menüsü / Takvim sekmeleri.
  - NewsCarousel: Fotoğraflı en güncel WordPress yazıları.
  - AnnouncementCard + SourceTabs: Solda fotoğraflı duyuru kartları ve
    kaynak sekmeleri (görsel yoksa kurumsal logo).
  - UniversitemizScreen: Ana sayfa durumu, arama modalı ve fiyat/duyuru modalı.
================================================================================
*/

import { useCallback, useMemo, useState } from "react";
import {
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { collection, doc, onSnapshot } from "firebase/firestore";
import Ionicons from "@expo/vector-icons/Ionicons";

import CampusSearch from "../../src/features/campus/CampusSearch";
import CampusHeroSlider from "../../src/features/campus/CampusHeroSlider";
import HomeMenu from "../../src/features/campus/HomeMenu";
import { loadGameScores } from "../../src/features/games/gameStorage";
import GameIcon from "../../src/features/games/GameIcon";
import { GAMES, scoreSummary } from "../../src/features/games/gamesMeta";
import DailyMenuCard from "../../src/features/dining/DailyMenuCard";
import { DECEMBER_2026_MENU } from "../../src/features/dining/december2026Menu";
import NewsCarousel from "../../src/features/news/NewsCarousel";
import AnnouncementCard from "../../src/features/announcements/AnnouncementCard";
import SourceTabs from "../../src/features/announcements/SourceTabs";
import { pickMenu } from "../../src/shared/utils/menuFallback";
import InfoModal from "../../src/shared/components/InfoModal";
import SectionTitle from "../../src/shared/components/SectionTitle";
import LogoWatermark from "../../src/shared/components/LogoWatermark";
import { SkeletonCard } from "../../src/shared/components/Skeleton";
import { db } from "../../src/shared/services/firebase";
import { useTheme } from "../../src/shared/context/ThemeContext";
import { useOfficialAnnouncements } from "../../src/features/announcements/useOfficialAnnouncements";
import {
  OfflineBanner,
  useFirestoreWithCache,
} from "../../src/shared/utils/offlineCache";

const SWITCHBOARD = { display: "0312 785 60 60", tel: "+903127856060" };
const ALLOWED_PROTOCOLS = new Set([["http", ":"].join(""), ["https", ":"].join("")]);
const APP_LOGO = require("../../assets/ankara-logo.png");

const PRICES = [
  { key: "studentLunch", label: "Öğrenci Öğle" },
  { key: "studentDinner", label: "Öğrenci Akşam" },
  { key: "facultyMember", label: "Öğretim Üyesi" },
  { key: "otherAcademic", label: "Diğer Akademik Personel" },
  { key: "civilServant", label: "Memur, Hizmetli" },
  { key: "worker", label: "İşçi, Sürekli İşçi" },
  { key: "guest", label: "Misafir" },
];

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function readText(value) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function safeHttp(value) {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value.trim());
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) return "";
    return url.toString();
  } catch {
    return "";
  }
}

function updatedAtMs(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value?.toMillis) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value?.seconds === "number") return value.seconds * 1000;
  return null;
}

function formatStamp(ms) {
  if (typeof ms !== "number" || Number.isNaN(ms)) return "";
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (number) => String(number).padStart(2, "0");
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatPriceValue(raw) {
  const txt = readText(raw);
  if (!txt) return "Kayıt yok";
  return /₺|tl/i.test(txt) ? txt : `${txt} ₺`;
}

function dialFrom(raw) {
  const display = readText(raw);
  if (!display) return null;
  const compact = display.replace(/[^\d+]/g, "");
  if (compact.replace(/\+/g, "").length < 3) return null;
  let tel = compact;
  if (!tel.startsWith("+")) {
    if (tel.startsWith("0")) tel = `+90${tel.slice(1)}`;
    else if (tel.startsWith("90")) tel = `+${tel}`;
    else tel = `+90${tel}`;
  }
  return { display, tel };
}

function listenContact(onNext, onError) {
  return onSnapshot(
    doc(db, "settings", "contact"),
    (snapshot) => {
      const data = snapshot.data() || {};
      const phone =
        readText(data.phone) ||
        readText(data.telefon) ||
        readText(data.studentAffairsPhone) ||
        readText(data.ogrenciIsleri);
      onNext({ phone });
    },
    onError,
  );
}

function listenDining(onNext, onError) {
  return onSnapshot(
    doc(db, "dining", "info"),
    (snapshot) => {
      const data = snapshot.data() || {};
      const legacy = {
        studentLunch: "studentLunchPrice",
        studentDinner: "studentDinnerPrice",
        facultyMember: "facultyPrice",
        otherAcademic: "academicStaffPrice",
        civilServant: "staffPrice",
        worker: "workerPrice",
        guest: "guestPrice",
      };
      const prices = {};
      PRICES.forEach((price) => {
        const key = price.key;
        prices[key] = Object.prototype.hasOwnProperty.call(data, key)
          ? readText(data[key])
          : readText(data[legacy[key]]);
      });
      onNext({
        updatedAtMs:
          updatedAtMs(data.updatedAt) ?? updatedAtMs(data.updatedAtMs),
        ...prices,
      });
    },
    onError,
  );
}

function createMonthlyMenuListener(monthKey) {
  return (onNext, onError) =>
    onSnapshot(
      doc(db, "dining", `menu_${monthKey}`),
      (snapshot) => {
        onNext(snapshot.exists() ? snapshot.data() : null);
      },
      onError,
    );
}

function announcementSort(item) {
  if (typeof item.createdAtMs === "number") return item.createdAtMs;
  if (item.publishedMs) return item.publishedMs;
  return 0;
}

function safeImage(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("data:image/")) return trimmed;
  return safeHttp(trimmed);
}

function listenAnnouncements(onNext, onError) {
  return onSnapshot(
    collection(db, "duyurular"),
    (snapshot) => {
      const items = snapshot.docs
        .map((item) => {
          const data = item.data();
          const publishedMs = updatedAtMs(data.yayinTarihi);
          return {
            id: item.id,
            baslik: readText(data.baslik),
            ozet: readText(data.ozet),
            govde: readText(data.govde),
            link: safeHttp(data.link),
            gorsel: safeImage(data.gorsel || data.imageUrl || data.imageData),
            yayinda: data.yayinda !== false,
            urgent: data.acil === true || data.onemli === true,
            createdAtMs:
              typeof data.createdAtMs === "number" ? data.createdAtMs : 0,
            publishedMs,
          };
        })
        .filter((item) => item.yayinda);
      items.sort((a, b) => {
        if (a.urgent !== b.urgent) return a.urgent ? -1 : 1;
        return announcementSort(b) - announcementSort(a);
      });
      onNext(items);
    },
    onError,
  );
}

// Oyunlar şeridi: eski Hızlı Erişim'in yerinde; kısayollar artık ☰ menüde.
// Karta dokununca o oyun doğrudan açılır; rekorlar ekrana her dönüşte tazelenir.
function GamesStrip() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  const [scores, setScores] = useState({});

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      loadGameScores()
        .then((next) => alive && setScores(next || {}))
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, []),
  );

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gameRow}>
      {GAMES.map((game) => (
        <Pressable
          key={game.id}
          accessibilityRole="button"
          accessibilityLabel={`${game.title} oyununu aç`}
          onPress={() => router.push({ pathname: "/oyunlar", params: { oyun: game.id } })}
          style={({ pressed }) => [
            styles.gameCard,
            { backgroundColor: colors.card, borderColor: colors.border },
            pressed && { opacity: 0.85 },
          ]}
        >
          <GameIcon id={game.id} size={42} />
          <Text numberOfLines={1} style={[styles.gameTitle, { color: colors.navy, fontSize: scaleFont(15) }]}>
            {game.short}
          </Text>
          <Text numberOfLines={1} style={[styles.gameScore, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
            {scoreSummary(game.id, scores)}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export default function UniversitemizScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, isDark, scaleFont } = useTheme();
  const monthKey = getCurrentMonthKey();

  const contact = useFirestoreWithCache("settings-contact", listenContact);
  const dining = useFirestoreWithCache("dining-info", listenDining);
  const monthlyMenu = useFirestoreWithCache(
    `dining_menu_${monthKey}`,
    createMonthlyMenuListener(monthKey),
  );
  const announcements = useFirestoreWithCache("duyurular", listenAnnouncements);
  const official = useOfficialAnnouncements();

  const [refreshing, setRefreshing] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheet, setSheet] = useState(null);
  const [sourceFilter, setSourceFilter] = useState("all");

  const meal =
    dining.data && typeof dining.data === "object" ? dining.data : null;
  const activeMenu = pickMenu(monthlyMenu.data, DECEMBER_2026_MENU);
  const news = useMemo(() => {
    const panelList = (Array.isArray(announcements.data) ? announcements.data : []).map((item) => ({
      ...item,
      source: "panel",
      sourceLabel: "Okul Paneli",
    }));
    const seenLinks = new Set(panelList.map((i) => i.link).filter(Boolean));
    const liveList = official.items
      .filter((i) => !i.link || !seenLinks.has(i.link))
      .map((item) => ({
        ...item,
        govde: item.ozet || "",
        createdAtMs: item.timestampMs || 0,
        publishedMs: item.timestampMs || 0,
      }));
    return [...panelList, ...liveList].sort((a, b) => {
      if (a.urgent !== b.urgent) return a.urgent ? -1 : 1;
      return announcementSort(b) - announcementSort(a);
    });
  }, [announcements.data, official.items]);

  // Haberler karuseli: fotoğrafı olan en güncel WordPress yazıları
  const headlines = useMemo(
    () =>
      official.items
        .filter((item) => item.gorsel)
        .slice()
        .sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0))
        .slice(0, 8),
    [official.items],
  );
  const filteredNews = useMemo(
    () => (sourceFilter === "all" ? news : news.filter((item) => item.source === sourceFilter)),
    [news, sourceFilter],
  );
  const affairsPhone = dialFrom(contact.data?.phone) || SWITCHBOARD;
  const offline =
    dining.isOffline || monthlyMenu.isOffline || announcements.isOffline;
  const newsReady = announcements.ready || !official.loading;

  async function onRefresh() {
    setRefreshing(true);
    try {
      await Promise.race([
        Promise.all([
          contact.refresh(),
          dining.refresh(),
          monthlyMenu.refresh(),
          announcements.refresh(),
          official.refresh(),
        ]),
        new Promise((resolve) => setTimeout(resolve, 8000)),
      ]);
    } finally {
      setRefreshing(false);
    }
  }

  const openAnnouncement = (item) => setSheet({ type: "announcement", item });
  const sheetTitle =
    sheet?.type === "prices"
      ? "Fiyatlandırmalar"
      : sheet?.type === "announcement"
        ? sheet.item.baslik || "Duyuru"
        : "";

  const island = isDark ? ISLAND_DARK : ISLAND_LIGHT;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Adalı üst bar: sayfanın üstünde yüzen kapsül. Açık modda beyazdan açık maviye
          hafif saydam, karanlık modda lacivert. Solda arma ve iki satır yazı,
          sağda arama ve ☰ menü (akademik kısayollar menüde) */}
      <View style={[styles.islandWrap, { paddingTop: Math.max(insets.top, 10) + 4 }]}>
        <LinearGradient
          colors={island.colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.island, island.frame]}
        >
          <View style={styles.brandRow}>
            <View style={[styles.logoFrame, island.logoFrame]}>
              <Image source={APP_LOGO} style={styles.logoImg} resizeMode="cover" />
            </View>
            <View style={[styles.brandRule, { backgroundColor: island.rule }]} />
            <View style={styles.brandTextWrap}>
              <Text numberOfLines={1} style={[styles.brandEyebrow, { color: island.eyebrow, fontSize: scaleFont(11) }]}>
                Ankara Üniversitesi
              </Text>
              <Text numberOfLines={1} style={[styles.topBarTitle, { color: island.title, fontSize: scaleFont(16.5) }]}>
                Nallıhan MYO
              </Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ara"
            onPress={() => setSearchOpen(true)}
            hitSlop={8}
            style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.55 }]}
          >
            <Ionicons name="search-outline" size={21} color={island.icon} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Menüyü aç"
            onPress={() => setMenuOpen(true)}
            hitSlop={6}
            style={({ pressed }) => [styles.menuButton, { backgroundColor: island.menuBg }, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name="menu" size={22} color={island.icon} />
          </Pressable>
        </LinearGradient>
      </View>

      {/* Arka planda yarısı görünen saydam üniversite logosu */}
      <LogoWatermark />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.navy}
            colors={[colors.navy]}
          />
        }
      >
        <OfflineBanner visible={offline} />

        {/* Kampüs tanıtım videosu + fotoğraflar: en üstte, menünün hemen üstünde */}
        <View style={[styles.pad, styles.heroWrap]}>
          <View style={styles.heroClip}>
            <CampusHeroSlider />
          </View>
        </View>

        <View style={styles.pad}>
          <DailyMenuCard
            menu={activeMenu}
            onOpenFullMenu={() => router.push("/yemekhane")}
            onOpenPrices={() => setSheet({ type: "prices" })}
            onOpenCalendar={() => router.push("/takvim")}
          />
        </View>

        <View style={styles.sectionTight}>
          <SectionTitle title="Oyunlar" actionLabel="Tümü" onAction={() => router.push("/oyunlar")} />
          <GamesStrip />
        </View>

        {headlines.length > 0 ? (
          <View style={styles.section}>
            <SectionTitle title="Haberler" />
            <View style={styles.sectionBody}>
              <NewsCarousel items={headlines} onOpen={openAnnouncement} />
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionTitle
            title="Duyurular"
            actionLabel={news.length > 0 ? "Tümü" : null}
            onAction={() => router.push("/duyurular")}
          />
          <View style={styles.sectionBody}>
            <SourceTabs active={sourceFilter} onChange={setSourceFilter} />
          </View>
          <View style={[styles.pad, styles.newsList]}>
            {!newsReady ? (
              <>
                <SkeletonCard lines={2} />
                <SkeletonCard lines={2} />
              </>
            ) : filteredNews.length === 0 ? (
              <Text style={[styles.muted, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
                Bu kategoride henüz duyuru yok.
              </Text>
            ) : (
              filteredNews
                .slice(0, 5)
                .map((item) => (
                  <AnnouncementCard key={item.id} item={item} onPress={() => openAnnouncement(item)} />
                ))
            )}
            {filteredNews.length > 5 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/duyurular")}
                style={({ pressed }) => [
                  styles.moreBtn,
                  { borderColor: colors.divider },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Text style={[styles.moreText, { color: colors.navy, fontSize: scaleFont(15) }]}>
                  Tüm Duyurular
                </Text>
                <Ionicons name="chevron-forward" size={16} color={colors.navy} />
              </Pressable>
            ) : null}
          </View>
        </View>
      </ScrollView>

      <HomeMenu visible={menuOpen} onClose={() => setMenuOpen(false)} />

      <CampusSearch
        visible={searchOpen}
        onClose={() => setSearchOpen(false)}
        phone={affairsPhone}
        onOpenPrograms={() => router.push("/bolumler")}
      />

      <InfoModal visible={sheet !== null} title={sheetTitle} onClose={() => setSheet(null)}>
        {sheet?.type === "prices" ? (
          <View style={styles.modalBody}>
            {PRICES.map((price) => (
              <View key={price.key} style={[styles.priceRow, { borderColor: colors.border }]}>
                <Text style={[styles.modalLabel, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>
                  {price.label}
                </Text>
                <Text style={[styles.modalLine, styles.tabular, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>
                  {formatPriceValue(meal?.[price.key])}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        {sheet?.type === "announcement" ? (
          <View style={styles.modalBody}>
            {sheet.item.gorsel ? (
              <Image
                source={{ uri: sheet.item.gorsel }}
                resizeMode="contain"
                style={{ width: "100%", height: 240, borderRadius: 10, backgroundColor: colors.surface }}
              />
            ) : null}
            <Text style={[styles.modalLine, styles.tabular, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
              {[sheet.item.sourceLabel, formatStamp(announcementSort(sheet.item))].filter(Boolean).join(" · ") ||
                "Tarih yok"}
            </Text>
            <Text style={[styles.modalLine, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>
              {sheet.item.govde || sheet.item.ozet || "Bu duyurunun metni boş."}
            </Text>
            {sheet.item.link ? (
              <Pressable
                accessibilityRole="link"
                onPress={() => Linking.openURL(sheet.item.link).catch(() => {})}
                style={[styles.linkButton, { backgroundColor: "#162C5B" }]}
              >
                <Text style={[styles.linkLabel, { color: "#FFFFFF", fontSize: scaleFont(15) }]}>Bağlantıyı aç</Text>
                <Ionicons name="open-outline" size={18} color="#FFFFFF" />
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </InfoModal>
    </View>
  );
}

const CARD_SHADOW = {
  shadowColor: "#0F172A",
  shadowOpacity: 0.04,
  shadowRadius: 6,
  shadowOffset: { width: 0, height: 2 },
  elevation: 1,
};

// Üst bar renkleri: açık modda beyazdan buz mavisine, hafif saydam; karanlık modda lacivert
const ISLAND_LIGHT = {
  colors: ["rgba(255, 255, 255, 0.94)", "rgba(226, 235, 249, 0.94)"],
  frame: { borderColor: "rgba(22, 44, 91, 0.10)", shadowOpacity: 0.08, elevation: 3 },
  logoFrame: { borderWidth: 1, borderColor: "rgba(22, 44, 91, 0.08)" },
  rule: "rgba(192, 160, 88, 0.55)",
  eyebrow: "#A6843A",
  title: "#162C5B",
  icon: "#162C5B",
  menuBg: "rgba(22, 44, 91, 0.07)",
};
const ISLAND_DARK = {
  colors: ["#0E1C3D", "#162C5B"],
  frame: { borderColor: "rgba(223, 200, 138, 0.45)", shadowOpacity: 0.22, elevation: 8 },
  logoFrame: null,
  rule: "rgba(223, 200, 138, 0.6)",
  eyebrow: "#DFC88A",
  title: "#FFFFFF",
  icon: "#FFFFFF",
  menuBg: "rgba(255, 255, 255, 0.1)",
};

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: 0 },
  // Adalı üst bar: kenarlardan içeride, yuvarlak uçlu lacivert kapsül
  islandWrap: { paddingHorizontal: 14, paddingBottom: 8 },
  island: {
    minHeight: 60,
    borderRadius: 30,
    paddingLeft: 10,
    paddingRight: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    shadowColor: "#0E1C3D",
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  brandRow: { flexDirection: "row", alignItems: "center", flex: 1, minWidth: 0 },
  logoFrame: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  logoImg: { width: 40, height: 40, transform: [{ scale: 1.18 }] },
  brandRule: {
    width: 1,
    height: 28,
    marginHorizontal: 12,
  },
  brandTextWrap: { justifyContent: "center", flexShrink: 1 },
  brandEyebrow: { fontWeight: "500", letterSpacing: 0.3 },
  topBarTitle: { fontWeight: "700", letterSpacing: 0.1 },
  iconButton: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  menuButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { flex: 1, minHeight: 0 },
  // Alttaki pay: kavisli alt menünün yuvarlak butonu içeriğin üstüne taşar
  content: { paddingTop: 16, paddingBottom: 48 },
  pad: { paddingHorizontal: 16 },
  heroWrap: { marginBottom: 16 },
  heroClip: { borderRadius: 14, overflow: "hidden" },
  section: { marginTop: 32 },
  sectionTight: { marginTop: 26 },
  sectionBody: { marginTop: 16 },
  gameRow: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4, gap: 12 },
  gameCard: { width: 136, borderWidth: 1, borderRadius: 14, padding: 14, gap: 6 },
  gameTitle: { fontWeight: "800" },
  gameScore: { fontWeight: "500" },
  newsList: { marginTop: 16, gap: 12 },
  muted: { lineHeight: 20, paddingVertical: 8 },
  moreBtn: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  moreText: { fontWeight: "800" },
  tabular: { fontVariant: ["tabular-nums"] },
  modalBody: { gap: 8 },
  modalLabel: { fontWeight: "700" },
  modalLine: { lineHeight: 22 },
  priceRow: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  linkButton: {
    minHeight: 46,
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  linkLabel: { fontWeight: "700" },
});
