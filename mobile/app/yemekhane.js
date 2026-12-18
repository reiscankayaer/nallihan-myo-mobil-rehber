/*
================================================================================
DOSYA: mobile/app/yemekhane.js
NE YAPAR?
  Ana sayfadaki "Yemek Listesi" butonundan açılan tam Yemekhane detay ekranıdır.
  MonthlyMenuWidget bileşenine ek olarak açılır-kapanır tam Yemek Ücret Tarifesi
  tablosunu ve SKS kalori bilgilendirme notunu barındırır.

VERİ AKIŞI:
  - 'dining/info' (ücretler) ve 'dining/menu_YYYY-MM' (aylık menü) belgeleri
    useFirestoreWithCache ile paralel dinlenir ve aşağı çekerek yenilenebilir.
  - Uzak ay verisi yoksa DECEMBER_2026_MENU yerel yedeği yalnızca kendi ayında
    kullanılır (pickMenu); diğer aylarda "menü henüz yüklenmedi" gösterilir.
================================================================================
*/

import { useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { doc, onSnapshot } from 'firebase/firestore';
import Ionicons from '@expo/vector-icons/Ionicons';

import MonthlyMenuWidget from '../src/features/dining/MonthlyMenuWidget';
import { DECEMBER_2026_MENU } from '../src/features/dining/december2026Menu';
import { pickMenu } from '../src/shared/utils/menuFallback';
import { db } from '../src/shared/services/firebase';
import { useTheme } from '../src/shared/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../src/shared/utils/offlineCache';

const PRICES = [
  { key: 'studentLunch', legacy: 'studentLunchPrice', label: 'Öğrenci (Öğle)' },
  { key: 'studentDinner', legacy: 'studentDinnerPrice', label: 'Öğrenci (Akşam)' },
  { key: 'facultyMember', legacy: 'facultyPrice', label: 'Öğretim Üyesi' },
  { key: 'otherAcademic', legacy: 'academicStaffPrice', label: 'Diğer Akademik Personel' },
  { key: 'civilServant', legacy: 'staffPrice', label: 'Memur, Hizmetli' },
  { key: 'worker', legacy: '', label: 'İşçi, Sürekli İşçi' },
  { key: 'guest', legacy: 'guestPrice', label: 'Misafir' },
];

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function readText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

function listenDiningInfo(onNext, onError) {
  return onSnapshot(
    doc(db, 'dining', 'info'),
    (snapshot) => {
      if (!snapshot.exists()) {
        onNext({});
        return;
      }
      const raw = snapshot.data();
      const normalized = {};
      for (const p of PRICES) {
        normalized[p.key] = readText(raw[p.key]) || (p.legacy ? readText(raw[p.legacy]) : '');
      }
      onNext(normalized);
    },
    onError,
  );
}

function createMonthlyMenuListener(monthKey) {
  return (onNext, onError) =>
    onSnapshot(
      doc(db, 'dining', `menu_${monthKey}`),
      (snapshot) => {
        if (!snapshot.exists()) {
          onNext(null);
          return;
        }
        onNext(snapshot.data());
      },
      onError,
    );
}

export default function YemekhaneScreen() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  const monthKey = getCurrentMonthKey();

  const {
    data: info,
    isOffline: infoOffline,
    refresh: refreshInfo,
  } = useFirestoreWithCache('dining_info', listenDiningInfo);

  const {
    data: remoteMenu,
    isOffline: menuOffline,
    refresh: refreshMenu,
  } = useFirestoreWithCache(
    `dining_menu_${monthKey}`,
    createMonthlyMenuListener(monthKey),
  );

  const [pricesOpen, setPricesOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const activeMenu = pickMenu(remoteMenu, DECEMBER_2026_MENU);
  const isOffline = infoOffline || menuOffline;

  async function handleRefresh() {
    setRefreshing(true);
    await Promise.all([refreshInfo(), refreshMenu()]);
    setRefreshing(false);
  }

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Geri"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          style={styles.back}
        >
          <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
        </Pressable>
        <Text
          accessibilityRole="header"
          style={[styles.heading, { color: colors.textPrimary, fontSize: scaleFont(22) }]}
        >
          Yemekhane
        </Text>
      </View>

      <OfflineBanner visible={isOffline} />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
      >
        <MonthlyMenuWidget menu={activeMenu} />

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: pricesOpen }}
          accessibilityLabel="Yemek Ücret Tarifesi"
          onPress={() => setPricesOpen((current) => !current)}
          style={[
            styles.menuButton,
            { backgroundColor: colors.primary, borderColor: colors.primary },
          ]}
        >
          <View style={styles.menuButtonLeft}>
            <Ionicons name="wallet-outline" size={18} color={colors.accentLight} />
            <Text style={[styles.menuLabel, { color: colors.onPrimary, fontSize: scaleFont(15) }]}>
              Yemek Ücret Tarifesi
            </Text>
          </View>
          <Ionicons
            name={pricesOpen ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={colors.accentLight}
          />
        </Pressable>

        {pricesOpen ? (
          <View style={[styles.prices, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {PRICES.map((price, index) => {
              const value = readText(info?.[price.key]);
              return (
                <View
                  key={price.key}
                  style={[
                    styles.priceRow,
                    { borderColor: colors.border },
                    index === PRICES.length - 1 ? { borderBottomWidth: 0 } : null,
                  ]}
                >
                  <Text style={[styles.priceLabel, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
                    {price.label}
                  </Text>
                  <Text style={[styles.priceValue, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
                    {value ? `${value} ₺` : 'Henüz yazılmadı'}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : null}

        <Text style={[styles.footnote, { color: colors.textSecondary, fontSize: scaleFont(11) }]}>
          * Menü enerji (kkal) değerleri Ankara Üniversitesi SKS Diyetisyenleri tarafından yayınlanan yaklaşık değerlerdir.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: { minHeight: 52, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 4 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heading: { fontWeight: '700' },
  content: { paddingHorizontal: 16, paddingBottom: 28, paddingTop: 4, gap: 14 },
  menuButton: { minHeight: 48, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  menuButtonLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  menuLabel: { fontWeight: '700' },
  prices: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  priceRow: { paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  priceLabel: { fontWeight: '700' },
  priceValue: { fontWeight: '600' },
  footnote: { textAlign: 'center', lineHeight: 16, paddingHorizontal: 8 },
});
