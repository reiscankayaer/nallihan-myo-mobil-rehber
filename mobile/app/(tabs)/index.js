/*
================================================================================
DOSYA: mobile/app/(tabs)/index.js
NE YAPAR?
  Uygulamanın ana açılış sekmesidir (Üniversitemiz). Kurumsal üst bar, kampüs
  fotoğraf slider'ı, kaydırılabilir aylık yemek menüsü widget'ı, güncel duyuru
  kartları, 6'lı Hızlı Erişim ızgarası ve Kampüs Oyun Merkezi kartını toplar.

VERİ AKIŞI:
  - settings/contact, dining/info, dining/menu_YYYY-MM ve duyurular belgeleri
    useFirestoreWithCache ile canlı + çevrimdışı önbellekli dinlenir.
  - İnternet yoksa veya ilgili ay yüklenmediyse DECEMBER_2026_MENU yedeği
    yalnızca kendi ayında (Aralık 2026) devreye girer (pickMenu); diğer
    aylarda menü kartı "menü henüz yüklenmedi" bilgisini gösterir.

ÖNEMLİ BİLEŞENLER:
  - AnnouncementCards: İlk 4 güncel duyuruyu gösterir (yüklenirken SkeletonCard).
  - ShortcutGrid: OBS, Bölümler, Takvim, Yönetim, Ulaşım ve Duyurular kısayolları.
  - UniversitemizScreen: Ana sayfa durumu, arama modalı ve fiyat/duyuru modalı.
================================================================================
*/

import { useMemo, useState } from "react";
import {
  Image,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { collection, doc, onSnapshot } from "firebase/firestore";
import Ionicons from "@expo/vector-icons/Ionicons";

import CampusSearch from "../../src/features/campus/CampusSearch";
import CampusHeroSlider from "../../src/features/campus/CampusHeroSlider";
import MonthlyMenuWidget from "../../src/features/dining/MonthlyMenuWidget";
import { DECEMBER_2026_MENU } from "../../src/features/dining/december2026Menu";
import { pickMenu } from "../../src/shared/utils/menuFallback";
import GamesBanner from "../../src/features/games/GamesBanner";
import InfoModal from "../../src/shared/components/InfoModal";
import LogoWatermark from "../../src/shared/components/LogoWatermark";
import ScalePressable from "../../src/shared/components/ScalePressable";
import { SkeletonCard } from "../../src/shared/components/Skeleton";
import { db } from "../../src/shared/services/firebase";
import { useTheme } from "../../src/shared/context/ThemeContext";
import { useOfficialAnnouncements } from "../../src/features/announcements/useOfficialAnnouncements";
import {
  OfflineBanner,
  useFirestoreWithCache,
} from "../../src/shared/utils/offlineCache";

const SWITCHBOARD = { display: "0312 785 60 60", tel: "+903127856060" };
const OBS_URL = ["https", "://obs.ankara.edu.tr"].join("");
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

const SHORTCUTS = [
  { id: "obs", title: "OBS Giriş", subtitle: "Öğrenci bilgi sistemi", icon: "school-outline", href: OBS_URL },
  { id: "bolumler", title: "Bölümlerimiz", subtitle: "Program ve dersler", icon: "library-outline", route: "/bolumler" },
  { id: "takvim", title: "Akademik Takvim", subtitle: "Sınav ve dönem tarihleri", icon: "calendar-outline", route: "/takvim" },
  { id: "yonetim", title: "Okul Yönetimi", subtitle: "Akademik ve idari kadro", icon: "people-outline", route: "/yonetim" },
  { id: "ulasim", title: "Ulaşım", subtitle: "EGO 677 & ÖTA 577-3", icon: "bus-outline", route: "/ulasim" },
  { id: "duyurular", title: "Duyurular", subtitle: "Tüm okul duyuruları", icon: "megaphone-outline", route: "/duyurular" },
  { id: "qr-yoklama", title: "QR Yoklama", subtitle: "BurdayımAPP ile yoklama", icon: "qr-code-outline", route: "/(tabs)/yoklama" },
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

function AnnouncementCards({ items, ready, onOpen, onSeeAll }) {
  const { colors, isDark, scaleFont } = useTheme();
  const visibleItems = items.slice(0, 3);

  return (
    <View style={styles.blockGap}>
      <View style={styles.sectionHeader}>
        <Text
          accessibilityRole="header"
          style={[
            styles.section,
            { color: colors.textPrimary, fontSize: scaleFont(20) },
          ]}
        >
          Duyurular
        </Text>
        {items.length > 0 ? (
          <ScalePressable onPress={onSeeAll} haptic="selection" style={styles.seeAllBtn}>
            <Text style={[styles.seeAllText, { color: colors.accent, fontSize: scaleFont(13) }]}>
              Tümünü Gör
            </Text>
            <Ionicons name="chevron-forward" size={14} color={colors.accent} />
          </ScalePressable>
        ) : null}
      </View>

      {!ready ? (
        <View style={styles.blockGap}>
          <SkeletonCard lines={3} />
          <SkeletonCard lines={2} />
        </View>
      ) : visibleItems.length === 0 ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text
            style={[
              styles.muted,
              { color: colors.textSecondary, fontSize: scaleFont(14) },
            ]}
          >
            Henüz duyuru yok. Panelden eklenince burada görünür.
          </Text>
        </View>
      ) : (
        visibleItems.map((item) => (
          <ScalePressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={item.baslik || "Duyuru"}
            onPress={() => onOpen(item)}
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: item.urgent ? colors.accent : colors.border,
                borderLeftWidth: item.urgent ? 4 : 1,
              },
            ]}
          >
            <View style={styles.newsTopRow}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 }}>
                {item.urgent ? (
                  <Text
                    style={[
                      styles.urgent,
                      {
                        color: "#12234A",
                        backgroundColor: colors.accent,
                        fontSize: scaleFont(11),
                      },
                    ]}
                  >
                    ACİL
                  </Text>
                ) : null}
                {item.sourceLabel ? (
                  <Text
                    numberOfLines={1}
                    style={{
                      color:
                        item.source === "myo"
                          ? (isDark ? "#93C5FD" : "#0B2A5B")
                          : item.source === "oidb"
                            ? (isDark ? "#DFC070" : "#8A6D1A")
                            : colors.accent,
                      backgroundColor:
                        item.source === "myo"
                          ? (isDark ? "rgba(96,165,250,0.16)" : "rgba(11,42,91,0.10)")
                          : item.source === "oidb"
                            ? (isDark ? "rgba(223,192,112,0.18)" : "rgba(201,162,39,0.18)")
                            : colors.accentSoft,
                      fontSize: scaleFont(10.5),
                      fontWeight: "700",
                      paddingHorizontal: 7,
                      paddingVertical: 2,
                      borderRadius: 999,
                      overflow: "hidden",
                    }}
                  >
                    {item.sourceLabel}
                  </Text>
                ) : null}
                <Text
                  numberOfLines={1}
                  style={[
                    styles.newsDate,
                    { color: colors.textSecondary, fontSize: scaleFont(11.5) },
                  ]}
                >
                  {formatStamp(announcementSort(item)) || "Duyuru"}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
            </View>
            <Text
              style={[
                styles.cardTitle,
                { color: colors.textPrimary, fontSize: scaleFont(15) },
              ]}
            >
              {item.baslik || "Başlıksız duyuru"}
            </Text>
            {item.ozet ? (
              <Text
                numberOfLines={2}
                style={[
                  styles.muted,
                  { color: colors.textSecondary, fontSize: scaleFont(13) },
                ]}
              >
                {item.ozet}
              </Text>
            ) : null}
          </ScalePressable>
        ))
      )}
    </View>
  );
}

function ShortcutGrid() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();

  return (
    <View style={styles.blockGap}>
      <Text
        accessibilityRole="header"
        style={[
          styles.section,
          { color: colors.textPrimary, fontSize: scaleFont(20) },
        ]}
      >
        Hızlı Erişim
      </Text>
      <View style={styles.grid}>
        {SHORTCUTS.map((item) => (
          <View key={item.id} style={styles.gridCell}>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel={item.title}
              onPress={() => {
                if (item.href) {
                  Linking.openURL(item.href);
                  return;
                }
                router.push(item.route);
              }}
              style={[
                styles.shortcut,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={styles.shortcutTop}>
                <View style={[styles.shortcutIconBadge, { backgroundColor: colors.accentSoft }]}>
                  <Ionicons name={item.icon} size={20} color={colors.accent} />
                </View>
                <Ionicons
                  name={item.href ? "open-outline" : "chevron-forward"}
                  size={15}
                  color={colors.textSecondary}
                />
              </View>
              <View style={styles.shortcutTextWrap}>
                <Text
                  style={[
                    styles.shortcutLabel,
                    { color: colors.textPrimary, fontSize: scaleFont(14) },
                  ]}
                >
                  {item.title}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.shortcutSub,
                    { color: colors.textSecondary, fontSize: scaleFont(11) },
                  ]}
                >
                  {item.subtitle}
                </Text>
              </View>
            </ScalePressable>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function UniversitemizScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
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
  const [sheet, setSheet] = useState(null);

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
  const affairsPhone = dialFrom(contact.data?.phone) || SWITCHBOARD;
  const offline =
    dining.isOffline || monthlyMenu.isOffline || announcements.isOffline;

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

  const sheetTitle =
    sheet?.type === "prices"
      ? "Fiyatlandırmalar"
      : sheet?.type === "announcement"
        ? sheet.item.baslik || "Duyuru"
        : "";

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="light-content" backgroundColor={colors.headerBg} />

      <View
        style={[
          styles.topBar,
          {
            backgroundColor: colors.headerBg,
            paddingTop: Math.max(insets.top, 10),
          },
        ]}
      >
        <View style={styles.brandRow}>
          <View style={styles.logoFrame}>
            <Image
              source={APP_LOGO}
              style={styles.logoImg}
              resizeMode="cover"
            />
          </View>
          <View style={styles.brandTextWrap}>
            <Text style={styles.brandEyebrow}>ANKARA ÜNİVERSİTESİ</Text>
            <Text style={[styles.topBarTitle, { fontSize: scaleFont(18) }]}>
              NALLIHAN MYO
            </Text>
          </View>
        </View>

        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Ara"
          onPress={() => setSearchOpen(true)}
          scaleTo={0.92}
          style={styles.searchButton}
        >
          <Ionicons name="search" size={20} color="#FFFFFF" />
        </ScalePressable>
      </View>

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
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
      >
        <OfflineBanner visible={offline} />
        <CampusHeroSlider />
        <View style={styles.stack}>
          <MonthlyMenuWidget
            menu={activeMenu}
            onOpenPrices={() => setSheet({ type: "prices" })}
            onOpenFullMenu={() => router.push("/yemekhane")}
          />
          <AnnouncementCards
            items={news}
            ready={announcements.ready || !official.loading}
            onOpen={(item) => setSheet({ type: "announcement", item })}
            onSeeAll={() => router.push("/duyurular")}
          />
          <ShortcutGrid />
          <GamesBanner onPress={() => router.push("/oyunlar")} />
        </View>
      </ScrollView>

      <CampusSearch
        visible={searchOpen}
        onClose={() => setSearchOpen(false)}
        phone={affairsPhone}
        onOpenPrograms={() => router.push("/bolumler")}
      />

      <InfoModal
        visible={sheet !== null}
        title={sheetTitle}
        onClose={() => setSheet(null)}
      >
        {sheet?.type === "prices" ? (
          <View style={styles.modalBody}>
            {PRICES.map((price) => (
              <View
                key={price.key}
                style={[styles.priceRow, { borderColor: colors.border }]}
              >
                <Text
                  style={[
                    styles.modalLabel,
                    { color: colors.textPrimary, fontSize: scaleFont(15) },
                  ]}
                >
                  {price.label}
                </Text>
                <Text
                  style={[
                    styles.modalLine,
                    { color: colors.textSecondary, fontSize: scaleFont(15) },
                  ]}
                >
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
                style={{
                  width: "100%",
                  height: 260,
                  borderRadius: 10,
                  backgroundColor: colors.surface,
                }}
              />
            ) : null}
            <Text
              style={[
                styles.modalLine,
                { color: colors.textSecondary, fontSize: scaleFont(14) },
              ]}
            >
              {formatStamp(announcementSort(sheet.item)) || "Tarih yok"}
            </Text>
            <Text
              style={[
                styles.modalLine,
                { color: colors.textPrimary, fontSize: scaleFont(16) },
              ]}
            >
              {sheet.item.govde || sheet.item.ozet || "Bu duyurunun metni boş."}
            </Text>
            {sheet.item.link ? (
              <Pressable
                accessibilityRole="link"
                onPress={() => Linking.openURL(sheet.item.link)}
                style={[
                  styles.linkButton,
                  { backgroundColor: "#12234A", borderColor: colors.accent },
                ]}
              >
                <Text
                  style={[
                    styles.linkLabel,
                    { color: "#FFFFFF", fontSize: scaleFont(15) },
                  ]}
                >
                  Bağlantıyı aç
                </Text>
                <Ionicons name="open-outline" size={18} color="#FFFFFF" />
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </InfoModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    minHeight: 0,
  },
  topBar: {
    paddingHorizontal: 14,
    paddingBottom: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1.5,
    borderBottomColor: "rgba(223, 192, 112, 0.45)",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  logoFrame: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#C0A058",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  logoImg: {
    width: 40,
    height: 40,
    transform: [{ scale: 1.18 }],
  },
  brandTextWrap: {
    justifyContent: "center",
    gap: 1,
  },
  brandEyebrow: {
    color: "#DFC070",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.8,
  },
  topBarTitle: {
    color: "#FFFFFF",
    fontFamily: Platform.select({
      ios: "Georgia",
      android: "serif",
      web: '"Cinzel", "Playfair Display", Georgia, serif',
    }),
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  searchButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(223, 192, 112, 0.42)",
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: {
    flex: 1,
    minHeight: 0,
  },
  content: {
    paddingBottom: 28,
  },
  stack: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 18,
  },
  blockGap: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  section: {
    fontWeight: "700",
  },
  seeAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  seeAllText: {
    fontWeight: "700",
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  newsTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  newsDate: {
    fontWeight: "700",
  },
  cardTitle: {
    fontWeight: "700",
  },
  muted: {
    lineHeight: 20,
  },
  urgent: {
    alignSelf: "flex-start",
    overflow: "hidden",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    fontWeight: "800",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -5,
  },
  gridCell: {
    width: "50%",
    padding: 5,
  },
  shortcut: {
    minHeight: 102,
    borderWidth: 1,
    borderRadius: 14,
    padding: 13,
    justifyContent: "space-between",
    gap: 12,
  },
  shortcutTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  shortcutIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  shortcutTextWrap: {
    gap: 2,
  },
  shortcutLabel: {
    fontWeight: "700",
  },
  shortcutSub: {
    fontWeight: "500",
  },
  modalBody: {
    gap: 8,
  },
  modalLabel: {
    fontWeight: "700",
  },
  modalLine: {
    lineHeight: 22,
  },
  priceRow: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  linkButton: {
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  linkLabel: {
    fontWeight: "700",
  },
});
