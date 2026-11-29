/*
MİMARİ GEREKÇE
Üniversitemiz, uygulamanın açılış sekmesidir. Dikey sıra sabittir:
kampüs şeridi, arama, günün yemeği, duyurular, hızlı kısayollar.
Şerit kenara yaslanır. Arama birim, yer ve bölümü aynı kutuda tutar.
Yemek ve duyuru Firestore'dan, önce hafızadan gelir. Bölümlerimiz,
Akademik Takvim ve Okul Yönetimi kısayolları /bolumler, /takvim ve
/yonetim ekranlarına gider. Dört sekme aynı kalır.

PERFORMANS NOTU
Dikey kaydırıcı tektir. Şerit yataydır ve bu listenin içindedir.
Arama sonucu düz kutudur, ikinci bir sanal liste açılmaz. Yenileme,
üç dinleyiciyi yeniden kurar ve sekiz saniyede kendisi biter.

NASIL ÇALIŞIR?
SafeAreaView çentiği bırakır, alt sekme çubuğuna pay bırakmaz.
isOffline true ise şerit en üstte durur. Aşağı çekmek refresh çağırır.
Öğrenci İşleri telefonu settings/contact belgesinden gelir. Belge
yoksa yayımlı santral 0312 785 60 60 kullanılır.
*/
import { useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import Ionicons from '@expo/vector-icons/Ionicons';

import CampusSearch from '../../src/components/CampusSearch';
import CampusSlider from '../../src/components/CampusSlider';
import InfoModal from '../../src/components/InfoModal';
import { CAMPUS_SLIDES } from '../../src/data/campusData';
import { db } from '../../src/firebase';
import { useTheme } from '../../src/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../../src/utils/offlineCache';

const SWITCHBOARD = { display: '0312 785 60 60', tel: '+903127856060' };
const OBS_URL = 'https://obs.ankara.edu.tr';

const PRICES = [
  { key: 'studentLunch', label: 'Öğrenci Öğle' },
  { key: 'studentDinner', label: 'Öğrenci Akşam' },
  { key: 'facultyMember', label: 'Öğretim Üyesi' },
  { key: 'otherAcademic', label: 'Diğer Akademik Personel' },
  { key: 'civilServant', label: 'Memur, Hizmetli' },
  { key: 'worker', label: 'İşçi, Sürekli İşçi' },
  { key: 'guest', label: 'Misafir' },
];

const SHORTCUTS = [
  { id: 'obs', title: 'OBS Giriş', icon: 'school-outline', href: OBS_URL },
  { id: 'bolumler', title: 'Bölümlerimiz', icon: 'library-outline', route: '/bolumler' },
  { id: 'takvim', title: 'Akademik Takvim', icon: 'calendar-outline', route: '/takvim' },
  { id: 'yonetim', title: 'Okul Yönetimi', icon: 'people-outline', route: '/yonetim' },
];

function readText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

function safeHttp(value) {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return url.toString();
  } catch {
    return '';
  }
}

function updatedAtMs(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value?.toMillis) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value?.seconds === 'number') return value.seconds * 1000;
  return null;
}

function formatStamp(ms) {
  if (typeof ms !== 'number' || Number.isNaN(ms)) return '';
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (number) => String(number).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function dialFrom(raw) {
  const display = readText(raw);
  if (!display) return null;
  const compact = display.replace(/[^\d+]/g, '');
  if (compact.replace(/\+/g, '').length < 3) return null;
  let tel = compact;
  if (!tel.startsWith('+')) {
    if (tel.startsWith('0')) tel = `+90${tel.slice(1)}`;
    else if (tel.startsWith('90')) tel = `+${tel}`;
    else tel = `+90${tel}`;
  }
  return { display, tel };
}

function listenContact(onNext, onError) {
  return onSnapshot(
    doc(db, 'settings', 'contact'),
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
    doc(db, 'dining', 'info'),
    (snapshot) => {
      const data = snapshot.data() || {};
      const legacy = {
        studentLunch: 'studentLunchPrice',
        studentDinner: 'studentDinnerPrice',
        facultyMember: 'facultyPrice',
        otherAcademic: 'academicStaffPrice',
        civilServant: 'staffPrice',
        worker: 'workerPrice',
        guest: 'guestPrice',
      };
      const prices = {};
      PRICES.forEach((price) => {
        const key = price.key;
        prices[key] = Object.prototype.hasOwnProperty.call(data, key)
          ? readText(data[key])
          : readText(data[legacy[key]]);
      });
      const monthlyRaw = Object.prototype.hasOwnProperty.call(data, 'monthlyMenuPdfUrl')
        ? data.monthlyMenuPdfUrl
        : data.menuUrl || data.menuLinki;
      onNext({
        dailyMeal: readText(data.dailyMeal),
        monthlyMenuPdfUrl: safeHttp(monthlyRaw),
        yearlyMenuPdfUrl: safeHttp(data.yearlyMenuPdfUrl),
        updatedAtMs: updatedAtMs(data.updatedAt) ?? updatedAtMs(data.updatedAtMs),
        ...prices,
      });
    },
    onError,
  );
}

function announcementSort(item) {
  if (typeof item.createdAtMs === 'number') return item.createdAtMs;
  if (item.publishedMs) return item.publishedMs;
  return 0;
}

function listenAnnouncements(onNext, onError) {
  return onSnapshot(
    collection(db, 'duyurular'),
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
            yayinda: data.yayinda !== false,
            urgent: data.acil === true || data.onemli === true,
            createdAtMs: typeof data.createdAtMs === 'number' ? data.createdAtMs : 0,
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

function MealCard({ meal, onPrices, onMenus }) {
  const { colors, scaleFont } = useTheme();
  const stamp = formatStamp(meal?.updatedAtMs);

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.mealHead}>
        <Text style={[styles.cardTitle, { color: colors.textPrimary, fontSize: scaleFont(18) }]}>Günün Yemeği</Text>
        <Pressable
          accessibilityRole="button"
          onPress={onPrices}
          style={[styles.chipButton, { borderColor: colors.accent }]}
        >
          <Text style={[styles.chipLabel, { color: colors.primary, fontSize: scaleFont(13) }]}>Fiyatlandırmalar</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onMenus}
          style={[styles.chipButton, styles.menuChip, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.chipLabel, { color: colors.onPrimary, fontSize: scaleFont(13) }]}>Yemek Listesi</Text>
        </Pressable>
      </View>
      <Text style={[styles.mealBody, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>
        {meal?.dailyMeal || 'Bugünün yemeği henüz yazılmadı.'}
      </Text>
      <Text style={[styles.stamp, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
        {stamp ? `Son güncelleme ${stamp}` : 'Son güncelleme yok'}
      </Text>
    </View>
  );
}

function AnnouncementCards({ items, onOpen }) {
  const { colors, scaleFont } = useTheme();

  return (
    <View style={styles.blockGap}>
      <Text accessibilityRole="header" style={[styles.section, { color: colors.textPrimary, fontSize: scaleFont(22) }]}>
        Duyurular
      </Text>
      {items.length === 0 ? (
        <Text style={[styles.muted, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>
          Henüz duyuru yok. Panelden eklenince burada görünür.
        </Text>
      ) : (
        items.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={item.baslik || 'Duyuru'}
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
            {item.urgent ? (
              <Text style={[styles.urgent, { color: colors.primary, backgroundColor: colors.accent, fontSize: scaleFont(12) }]}>
                Acil
              </Text>
            ) : null}
            <Text style={[styles.cardTitle, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>
              {item.baslik || 'Başlıksız duyuru'}
            </Text>
            {item.ozet ? (
              <Text numberOfLines={3} style={[styles.muted, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
                {item.ozet}
              </Text>
            ) : null}
          </Pressable>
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
      <Text accessibilityRole="header" style={[styles.section, { color: colors.textPrimary, fontSize: scaleFont(22) }]}>
        Hızlı kısayollar
      </Text>
      <View style={styles.grid}>
        {SHORTCUTS.map((item) => (
          <View key={item.id} style={styles.gridCell}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.title}
              onPress={() => {
                if (item.href) {
                  Linking.openURL(item.href);
                  return;
                }
                router.push(item.route);
              }}
              style={[styles.shortcut, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <Ionicons name={item.icon} size={22} color={colors.accent} />
              <Text style={[styles.shortcutLabel, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>
                {item.title}
              </Text>
            </Pressable>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function UniversitemizScreen() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  const contact = useFirestoreWithCache('settings-contact', listenContact);
  const dining = useFirestoreWithCache('dining-info', listenDining);
  const announcements = useFirestoreWithCache('duyurular', listenAnnouncements);
  const [refreshing, setRefreshing] = useState(false);
  const [sheet, setSheet] = useState(null);
  const meal = dining.data && typeof dining.data === 'object' ? dining.data : null;
  const news = Array.isArray(announcements.data) ? announcements.data : [];
  const affairsPhone = dialFrom(contact.data?.phone) || SWITCHBOARD;
  const offline = dining.isOffline || announcements.isOffline;

  async function onRefresh() {
    setRefreshing(true);
    try {
      await Promise.race([
        Promise.all([contact.refresh(), dining.refresh(), announcements.refresh()]),
        new Promise((resolve) => setTimeout(resolve, 8000)),
      ]);
    } finally {
      setRefreshing(false);
    }
  }

  function openMenus() {
    const links = [
      meal?.monthlyMenuPdfUrl ? { id: 'aylik', label: 'Aylık Yemek Listesi (PDF)', url: meal.monthlyMenuPdfUrl } : null,
      meal?.yearlyMenuPdfUrl ? { id: 'yillik', label: 'Yıllık Yemek Listesi (PDF)', url: meal.yearlyMenuPdfUrl } : null,
    ].filter(Boolean);
    if (links.length === 1) {
      Linking.openURL(links[0].url);
      return;
    }
    setSheet(links.length === 0 ? { type: 'empty-menu' } : { type: 'menus', links });
  }

  const sheetTitle =
    sheet?.type === 'prices'
      ? 'Fiyatlandırmalar'
      : sheet?.type === 'menus'
        ? 'Yemek Listesi'
        : sheet?.type === 'empty-menu'
          ? 'Yemek Listesi'
          : sheet?.type === 'announcement'
            ? sheet.item.baslik || 'Duyuru'
            : '';

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
        }
      >
        <OfflineBanner visible={offline} />
        <CampusSlider slides={CAMPUS_SLIDES} flush />
        <View style={styles.stack}>
          <CampusSearch phone={affairsPhone} onOpenPrograms={() => router.push('/bolumler')} />
          <MealCard meal={meal} onPrices={() => setSheet({ type: 'prices' })} onMenus={openMenus} />
          <AnnouncementCards items={news} onOpen={(item) => setSheet({ type: 'announcement', item })} />
          <ShortcutGrid />
        </View>
      </ScrollView>

      <InfoModal visible={sheet !== null} title={sheetTitle} onClose={() => setSheet(null)}>
        {sheet?.type === 'prices' ? (
          <View style={styles.modalBody}>
            {PRICES.map((price) => (
              <View key={price.key} style={[styles.priceRow, { borderColor: colors.border }]}>
                <Text style={[styles.modalLabel, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>{price.label}</Text>
                <Text style={[styles.modalLine, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>
                  {meal?.[price.key] || 'Kayıt yok'}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        {sheet?.type === 'menus' ? (
          <View style={styles.modalBody}>
            {sheet.links.map((link) => (
              <Pressable
                key={link.id}
                accessibilityRole="link"
                onPress={() => Linking.openURL(link.url)}
                style={[styles.linkButton, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.linkLabel, { color: colors.onPrimary, fontSize: scaleFont(15) }]}>{link.label}</Text>
                <Ionicons name="open-outline" size={18} color={colors.onPrimary} />
              </Pressable>
            ))}
          </View>
        ) : null}
        {sheet?.type === 'empty-menu' ? (
          <Text style={[styles.modalLine, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>
            Yemek listesi henüz eklenmedi
          </Text>
        ) : null}
        {sheet?.type === 'announcement' ? (
          <View style={styles.modalBody}>
            <Text style={[styles.modalLine, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
              {formatStamp(announcementSort(sheet.item)) || 'Tarih yok'}
            </Text>
            <Text style={[styles.modalLine, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>
              {sheet.item.govde || sheet.item.ozet || 'Bu duyurunun metni boş.'}
            </Text>
            {sheet.item.link ? (
              <Pressable
                accessibilityRole="link"
                onPress={() => Linking.openURL(sheet.item.link)}
                style={[styles.linkButton, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.linkLabel, { color: colors.onPrimary, fontSize: scaleFont(15) }]}>Bağlantıyı aç</Text>
                <Ionicons name="open-outline" size={18} color={colors.onPrimary} />
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </InfoModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    minHeight: 0,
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
    gap: 16,
  },
  blockGap: {
    gap: 10,
  },
  section: {
    fontWeight: '700',
  },
  card: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  cardTitle: {
    fontWeight: '700',
  },
  mealHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  chipButton: {
    minHeight: 36,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuChip: {
    marginLeft: 'auto',
  },
  chipLabel: {
    fontWeight: '700',
  },
  mealBody: {
    lineHeight: 24,
  },
  stamp: {
    lineHeight: 16,
  },
  muted: {
    lineHeight: 20,
  },
  urgent: {
    alignSelf: 'flex-start',
    overflow: 'hidden',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
  },
  gridCell: {
    width: '50%',
    padding: 6,
  },
  shortcut: {
    minHeight: 96,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    justifyContent: 'space-between',
    gap: 10,
  },
  shortcutLabel: {
    fontWeight: '700',
  },
  modalBody: {
    gap: 8,
  },
  modalLabel: {
    fontWeight: '700',
  },
  modalLine: {
    lineHeight: 22,
  },
  priceRow: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 8,
    gap: 2,
  },
  linkButton: {
    minHeight: 44,
    borderRadius: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  linkLabel: {
    fontWeight: '700',
  },
});
