/*
================================================================================
DOSYA: mobile/app/yonetim.js
NE YAPAR?
  Okul Yönetimi ve Akademisyenler kadrosunu iki sekme halinde listeler.
  Akademisyenler sekmesinde Türkçe harf duyarsız (ç, ğ, ı, ö, ş, ü) anlık
  isim/bölüm araması ve tek tıkla e-posta gönderme kısayolu bulunur.

VERİ AKIŞI:
  - Firestore `staff` koleksiyonu `useFirestoreWithCache` ile dinlenir ve
    `order` (sıra numarası) alanına göre küçükten büyüğe sıralanır.
  - Çevrimdışı durumda son önbelleğe alınan kadro listesi görüntülenir.

ÖNEMLİ FONKSİYONLAR:
  - listenStaff(onNext, onError): Firestore belgelerini normalize eder ve sıralar.
  - mailHref(email): Geçerli e-posta biçimini doğrulayıp `mailto:` bağlantısı üretir.
  - StaffCard: Unvan, ad, görev/bölüm rozetleri ve e-posta butonunu çizer.
================================================================================
*/

import { useMemo, useState } from 'react';
import {
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { collection, onSnapshot } from 'firebase/firestore';
import Ionicons from '@expo/vector-icons/Ionicons';

import { normalizeTurkish } from '../src/features/campus/CampusSearch';
import LogoWatermark from '../src/shared/components/LogoWatermark';
import ScalePressable from '../src/shared/components/ScalePressable';
import { SkeletonList } from '../src/shared/components/Skeleton';
import { db } from '../src/shared/services/firebase';
import { useTheme } from '../src/shared/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../src/shared/utils/offlineCache';

const TABS = [
  { id: 'yonetim', label: 'Okul Yönetimi', icon: 'ribbon-outline' },
  { id: 'akademisyen', label: 'Akademisyenler', icon: 'people-outline' },
];

function readText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function mailHref(email) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return '';
  return `mailto:${email}`;
}

function listenStaff(onNext, onError) {
  return onSnapshot(
    collection(db, 'staff'),
    (snapshot) => {
      const items = snapshot.docs.map((item) => {
        const data = item.data();
        const order = Number(data.order);
        return {
          id: item.id,
          category: data.category === 'akademisyen' ? 'akademisyen' : 'yonetim',
          title: readText(data.title),
          name: readText(data.name),
          roleTitle: readText(data.roleTitle),
          department: readText(data.department),
          email: readText(data.email),
          order: Number.isFinite(order) ? order : 0,
        };
      });
      items.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'tr'));
      onNext(items);
    },
    onError,
  );
}

function StaffCard({ item }) {
  const { colors, scaleFont } = useTheme();
  const href = mailHref(item.email);
  const heading = [item.title, item.name].filter(Boolean).join(' ') || 'Adsız kayıt';

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.name, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>
        {heading}
      </Text>

      <View style={styles.badges}>
        {item.roleTitle ? (
          <Text style={[styles.roleBadge, { fontSize: scaleFont(12) }]}>
            {item.roleTitle}
          </Text>
        ) : null}
        {item.department ? (
          <Text style={[styles.deptBadge, { fontSize: scaleFont(12) }]}>
            {item.department}
          </Text>
        ) : null}
      </View>

      {item.email ? (
        <Text style={[styles.email, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
          {item.email}
        </Text>
      ) : null}

      {href ? (
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel={`${heading} e-posta gönder`}
          onPress={() => Linking.openURL(href)}
          style={[styles.mail, { borderColor: colors.accent, backgroundColor: colors.accentSoft }]}
        >
          <Ionicons name="mail-outline" size={16} color={colors.accent} />
          <Text style={[styles.mailLabel, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
            E-posta Gönder
          </Text>
        </ScalePressable>
      ) : null}
    </View>
  );
}

export default function YonetimScreen() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  const staff = useFirestoreWithCache('staff', listenStaff);
  const [tab, setTab] = useState('yonetim');
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const items = Array.isArray(staff.data) ? staff.data : [];
  const folded = normalizeTurkish(query);

  const rows = useMemo(() => {
    const group = items.filter((item) => item.category === tab);
    if (tab !== 'akademisyen' || !folded) return group;
    return group.filter((item) =>
      normalizeTurkish(`${item.title} ${item.name} ${item.department}`).includes(folded),
    );
  }, [folded, items, tab]);

  async function handleRefresh() {
    setRefreshing(true);
    await staff.refresh();
    setRefreshing(false);
  }

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <LogoWatermark />

      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Geri"
          onPress={() => router.back()}
          scaleTo={0.9}
          style={[styles.back, { backgroundColor: colors.surface }]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
        </ScalePressable>
        <Text
          accessibilityRole="header"
          style={[styles.heading, { color: colors.textPrimary, fontSize: scaleFont(20) }]}
        >
          Okul Yönetimi
        </Text>
      </View>

      <OfflineBanner visible={staff.isOffline} />

      {/* Sekme Seçici */}
      <View style={styles.tabs}>
        {TABS.map((item) => {
          const selected = tab === item.id;
          return (
            <ScalePressable
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              haptic="selection"
              onPress={() => setTab(item.id)}
              style={[
                styles.tab,
                {
                  borderColor: selected ? '#C0A058' : colors.border,
                  backgroundColor: selected ? '#12234A' : colors.card,
                },
              ]}
            >
              <Ionicons
                name={item.icon}
                size={16}
                color={selected ? '#DFC070' : colors.textSecondary}
              />
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color: selected ? '#FFFFFF' : colors.textPrimary,
                    fontSize: scaleFont(13),
                  },
                ]}
              >
                {item.label}
              </Text>
            </ScalePressable>
          );
        })}
      </View>

      {/* Akademisyen Arama Çubuğu */}
      {tab === 'akademisyen' ? (
        <View style={[styles.search, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Ionicons name="search" size={18} color={colors.accent} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="İsim veya bölüm ara..."
            placeholderTextColor={colors.textSecondary}
            accessibilityLabel="Akademisyenlerde isim veya bölüm ara"
            autoCorrect={false}
            autoCapitalize="none"
            style={[
              styles.searchInput,
              { color: colors.textPrimary, fontSize: scaleFont(14) },
              Platform.OS === 'web' ? { outlineStyle: 'none' } : null,
            ]}
          />
          {query ? (
            <ScalePressable onPress={() => setQuery('')} scaleTo={0.85}>
              <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
            </ScalePressable>
          ) : null}
        </View>
      ) : null}

      {!staff.ready ? (
        <SkeletonList count={4} lines={3} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.accent}
              colors={[colors.accent]}
            />
          }
        >
          {rows.length === 0 ? (
            <Text style={[styles.empty, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>
              {query.trim() && tab === 'akademisyen'
                ? 'Bu aramayla eşleşen akademisyen bulunamadı.'
                : 'Bu başlıkta henüz kayıt yok.'}
            </Text>
          ) : (
            rows.map((item) => <StaffCard key={item.id} item={item} />)
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: 0 },
  topBar: {
    minHeight: 56,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  back: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { fontWeight: '700', flex: 1 },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 12 },
  tab: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  tabLabel: { fontWeight: '700', textAlign: 'center' },
  search: {
    minHeight: 46,
    marginHorizontal: 16,
    marginTop: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, minHeight: 42 },
  list: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 28, gap: 12 },
  empty: { lineHeight: 22, textAlign: 'center', paddingTop: 20 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 8 },
  name: { fontWeight: '800' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  roleBadge: {
    color: '#0B1633',
    backgroundColor: '#DFC070',
    overflow: 'hidden',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
    fontWeight: '800',
  },
  deptBadge: {
    color: '#FFFFFF',
    backgroundColor: '#12234A',
    overflow: 'hidden',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
    fontWeight: '700',
  },
  email: { lineHeight: 20 },
  mail: {
    alignSelf: 'flex-start',
    minHeight: 38,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  mailLabel: { fontWeight: '700' },
});
