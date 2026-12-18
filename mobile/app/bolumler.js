/*
================================================================================
DOSYA: mobile/app/bolumler.js
NE YAPAR?
  Yüksekokulun önlisans programlarını tek ve sade kurumsal tasarımla listeler;
  seçilen bölümün ayrıntılarını temiz bir detay penceresinde sunar.

VERİ AKIŞI:
- Firestore 'departments' koleksiyonu useFirestoreWithCache ile canlı dinlenir.
- Firestore boşsa veya çevrimdışı ilk açılışta FALLBACK_DEPARTMENTS devreye girer.
- Ek bilgiler programsData.js ile eşleştirilir.
================================================================================
*/

import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { collection, onSnapshot } from 'firebase/firestore';
import Ionicons from '@expo/vector-icons/Ionicons';

import { PROGRAMS } from '../src/features/campus/programsData';
import LogoWatermark from '../src/shared/components/LogoWatermark';
import ScalePressable from '../src/shared/components/ScalePressable';
import { SkeletonList } from '../src/shared/components/Skeleton';
import { db } from '../src/shared/services/firebase';
import { useTheme } from '../src/shared/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../src/shared/utils/offlineCache';
import { normalizeTurkish } from '../src/shared/utils/turkishText';

const FALLBACK_DEPARTMENTS = PROGRAMS.map((program) => ({
  id: program.id,
  name: program.name,
  head: '',
  shortDesc: program.employment,
  highlights: [
    `Eğitim Süresi: ${program.duration} · ${program.sourceYear} Genel Kontenjan: ${program.quota}`,
    `ÖSYM Program Kodu: ${program.osymCode}`,
    program.labs,
  ].filter(Boolean),
}));

const DGS_BY_KEY = [
  {
    match: 'bilgisayar',
    dgs: ['Bilgisayar Mühendisliği', 'Yazılım Mühendisliği', 'Yönetim Bilişim Sistemleri', 'Bilişim Sistemleri Mühendisliği'],
  },
  {
    match: 'elektrik',
    dgs: ['Elektrik Mühendisliği', 'Elektrik-Elektronik Mühendisliği', 'Enerji Sistemleri Mühendisliği', 'Kontrol ve Otomasyon Mühendisliği'],
  },
  {
    match: 'elektronik',
    dgs: ['Elektrik-Elektronik Mühendisliği', 'Elektronik ve Haberleşme Mühendisliği', 'Mekatronik Mühendisliği', 'Biyomedikal Mühendisliği'],
  },
  {
    match: 'yenilenebilir',
    dgs: ['Enerji Sistemleri Mühendisliği', 'Elektrik-Elektronik Mühendisliği', 'Makine Mühendisliği', 'Çevre Mühendisliği'],
  },
];

function getDgsList(name) {
  const key = normalizeTurkish(name);
  return (
    DGS_BY_KEY.find((item) => key.includes(item.match))?.dgs || [
      'İlgili 4 Yıllık Lisans ve Mühendislik Programları',
    ]
  );
}

function findStaticProgram(name) {
  const key = normalizeTurkish(name);
  return PROGRAMS.find((p) => {
    const pKey = normalizeTurkish(p.name);
    return pKey === key || pKey.includes(key) || key.includes(pKey.split(' ')[0]);
  });
}

function readText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function storedText(data, key, legacy) {
  if (typeof data?.[key] === 'string') return data[key].trim();
  if (typeof data?.[legacy] === 'string') return data[legacy].trim();
  return '';
}

function readHighlights(value) {
  if (Array.isArray(value)) {
    return value.map((line) => readText(line)).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  }
  return [];
}

function listenDepartments(onNext, onError) {
  return onSnapshot(
    collection(db, 'departments'),
    (snapshot) => {
      const items = snapshot.docs.map((item) => ({
        id: item.id,
        name: storedText(item.data(), 'name', 'ad'),
        head: storedText(item.data(), 'head', 'baskan'),
        shortDesc: storedText(item.data(), 'shortDesc', 'aciklama'),
        highlights: readHighlights(item.data().highlights),
      }));
      items.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
      onNext(items);
    },
    onError,
  );
}

function DepartmentCard({ item, onPress }) {
  const { colors, scaleFont } = useTheme();
  const program = findStaticProgram(item.name);
  const summary =
    item.shortDesc ||
    program?.employment ||
    'Önlisans eğitim programı ve 3+1 işletmede mesleki eğitim uygulaması.';

  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name || 'Bölüm'} detaylarını aç`}
      onPress={onPress}
      haptic="selection"
      scaleTo={0.99}
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.cardHeader}>
        <View style={[styles.iconBox, { backgroundColor: colors.accentSoft }]}>
          <Ionicons name="school-outline" size={18} color={colors.accent} />
        </View>
        <Text style={[styles.cardTitle, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>
          {item.name || 'Adsız Bölüm'}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </View>

      <Text
        numberOfLines={2}
        style={[styles.cardDesc, { color: colors.textSecondary, fontSize: scaleFont(13.5) }]}
      >
        {summary}
      </Text>

      <View style={[styles.metaBar, { borderTopColor: colors.border }]}>
        <Text style={[styles.metaText, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
          {program?.duration || '2 Yıl · Önlisans'} · 3+1 Eğitim
          {program?.quota ? ` · Kontenjan: ${program.quota}` : ''}
        </Text>
        <Text style={[styles.detailLink, { color: colors.accent, fontSize: scaleFont(12.5) }]}>
          İncele
        </Text>
      </View>
    </ScalePressable>
  );
}

function DepartmentDetailModal({ item, onClose }) {
  const { colors, scaleFont } = useTheme();
  const insets = useSafeAreaInsets();
  if (!item) return null;

  const program = findStaticProgram(item.name);
  const dgsList = getDgsList(item.name);

  return (
    <Modal
      visible={Boolean(item)}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.modalBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            styles.modalSheet,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <View style={[styles.modalTop, { borderBottomColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary, fontSize: scaleFont(17) }]}>
              {item.name}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kapat"
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.surface }]}
            >
              <Ionicons name="close" size={20} color={colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.modalBody, { paddingBottom: 28 + insets.bottom }]}
          >
            <View style={[styles.infoRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.infoLine, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
                Süre: {program?.duration || '2 Yıl · Önlisans'} · Model: 3+1 İşletmede Mesleki Eğitim
              </Text>
              {program?.osymCode || program?.quota ? (
                <Text style={[styles.infoSub, { color: colors.textSecondary, fontSize: scaleFont(12.5) }]}>
                  {program?.osymCode ? `ÖSYM Kodu: ${program.osymCode}` : ''}
                  {program?.osymCode && program?.quota ? ' · ' : ''}
                  {program?.quota ? `${program.sourceYear} Kontenjan: ${program.quota}` : ''}
                </Text>
              ) : null}
            </View>

            {item.head ? (
              <View style={[styles.block, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.blockLabel, { color: colors.accent, fontSize: scaleFont(12) }]}>
                  Program Başkanı
                </Text>
                <Text style={[styles.blockText, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
                  {item.head}
                </Text>
              </View>
            ) : null}

            {item.shortDesc || program?.employment ? (
              <View style={[styles.block, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.blockLabel, { color: colors.accent, fontSize: scaleFont(12) }]}>
                  Program ve İstihdam Bilgisi
                </Text>
                <Text style={[styles.blockText, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
                  {item.shortDesc || program?.employment}
                </Text>
              </View>
            ) : null}

            {item.highlights.length > 0 ? (
              <View style={[styles.block, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.blockLabel, { color: colors.accent, fontSize: scaleFont(12) }]}>
                  Öne Çıkan Bilgiler
                </Text>
                {item.highlights.map((line, index) => (
                  <View key={`${index}-${line}`} style={styles.bulletRow}>
                    <View style={[styles.bullet, { backgroundColor: colors.accent }]} />
                    <Text style={[styles.bulletText, { color: colors.textPrimary, fontSize: scaleFont(13.5) }]}>
                      {line}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={[styles.block, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.blockLabel, { color: colors.accent, fontSize: scaleFont(12) }]}>
                DGS ile Geçiş Yapılabilecek Lisans Programları
              </Text>
              {dgsList.map((target) => (
                <View key={target} style={styles.bulletRow}>
                  <View style={[styles.bullet, { backgroundColor: colors.accent }]} />
                  <Text style={[styles.bulletText, { color: colors.textPrimary, fontSize: scaleFont(13.5) }]}>
                    {target}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export default function BolumlerScreen() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  const departments = useFirestoreWithCache('departments', listenDepartments);
  const [selectedItem, setSelectedItem] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const remoteItems = Array.isArray(departments.data) ? departments.data : [];
  const items = useMemo(
    () => (remoteItems.length > 0 ? remoteItems : FALLBACK_DEPARTMENTS),
    [remoteItems],
  );

  async function handleRefresh() {
    setRefreshing(true);
    await departments.refresh();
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
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          scaleTo={0.9}
          style={[styles.back, { backgroundColor: colors.surface }]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
        </ScalePressable>
        <Text
          accessibilityRole="header"
          style={[styles.heading, { color: colors.textPrimary, fontSize: scaleFont(20) }]}
        >
          Bölümlerimiz
        </Text>
        <View style={[styles.countBadge, { backgroundColor: colors.accentSoft }]}>
          <Text style={[styles.countText, { color: colors.accent, fontSize: scaleFont(12) }]}>
            {items.length} Bölüm
          </Text>
        </View>
      </View>

      <OfflineBanner visible={departments.isOffline} />

      {!departments.ready && remoteItems.length === 0 ? (
        <SkeletonList count={4} lines={2} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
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
          <View style={[styles.introBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.introTitle, { color: colors.textPrimary, fontSize: scaleFont(14.5) }]}>
              Ankara Üniversitesi Nallıhan Meslek Yüksekokulu
            </Text>
            <Text style={[styles.introText, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
              2 yıllık önlisans programları ve 3+1 işletmede mesleki eğitim modeliyle yürütülür.
              Ayrıntılı bilgi için ilgili bölüme dokunun.
            </Text>
          </View>

          {items.map((item) => (
            <DepartmentCard
              key={item.id}
              item={item}
              onPress={() => setSelectedItem(item)}
            />
          ))}
        </ScrollView>
      )}

      <DepartmentDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
      />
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
  countBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countText: { fontWeight: '700' },
  list: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 28, gap: 12 },

  introBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  introTitle: { fontWeight: '700' },
  introText: { lineHeight: 19 },

  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    flex: 1,
    fontWeight: '700',
    lineHeight: 22,
  },
  cardDesc: {
    lineHeight: 20,
  },
  metaBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaText: {
    flex: 1,
    fontWeight: '600',
  },
  detailLink: {
    fontWeight: '700',
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '86%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  modalTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: {
    flex: 1,
    fontWeight: '700',
    lineHeight: 22,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    padding: 16,
    gap: 12,
  },
  infoRow: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  infoLine: { fontWeight: '700' },
  infoSub: { fontWeight: '500' },
  block: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 13,
    gap: 8,
  },
  blockLabel: { fontWeight: '700' },
  blockText: { lineHeight: 21 },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
  },
  bulletText: {
    flex: 1,
    lineHeight: 20,
  },
});
