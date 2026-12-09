/*
================================================================================
DOSYA: mobile/app/bolumler.js
NE YAPAR?
  Yüksekokulun 4 bölümünü açılır-kapanır (akordeon) kartlar halinde listeler.
  Kart açıldığında program başkanı, kısa açıklama ve öne çıkan maddeler görünür.

VERİ AKIŞI:
  - Firestore 'departments' koleksiyonu useFirestoreWithCache ile dinlenir.
  - Firestore henüz boşsa veya çevrimdışı ilk açılışsa programsData.js içindeki
    FALLBACK_DEPARTMENTS devreye girerek 4 bölümü eksiksiz gösterir.

ÖNEMLİ BİLEŞENLER:
  - DepartmentCard: Animated ile yumuşak açılıp kapanan bölüm kartı.
  - BolumlerScreen: Aşağı çekerek yenileme, SkeletonList ve bölüm sayısı rozeti.
================================================================================
*/

import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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

const FALLBACK_DEPARTMENTS = PROGRAMS.map((program) => ({
  id: program.id,
  name: program.name,
  head: '',
  shortDesc: program.employment,
  highlights: [
    `Eğitim Süresi: ${program.duration} · ${program.sourceYear} Genel Kontenjan: ${program.quota}`,
    `ÖSYM Program Kodu: ${program.osymCode}`,
    program.labs,
  ],
}));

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

function DepartmentCard({ item, open, onToggle }) {
  const { colors, scaleFont } = useTheme();
  const progress = useRef(new Animated.Value(open ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: open ? 1 : 0,
      duration: 220,
      useNativeDriver: false,
    }).start();
  }, [open, progress]);

  const bodyStyle = {
    maxHeight: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 2400] }),
    opacity: progress,
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: open ? colors.accent : colors.border,
        },
      ]}
    >
      <ScalePressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${item.name || 'Bölüm'} kartını ${open ? 'kapat' : 'aç'}`}
        onPress={onToggle}
        haptic="selection"
        scaleTo={0.985}
        style={styles.cardHead}
      >
        <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
          <Ionicons name="school-outline" size={19} color={colors.accent} />
        </View>
        <Text style={[styles.cardTitle, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>
          {item.name || 'Adsız bölüm'}
        </Text>
        <Ionicons
          name={open ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={colors.accent}
        />
      </ScalePressable>

      <Animated.View
        accessibilityElementsHidden={!open}
        importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
        pointerEvents={open ? 'auto' : 'none'}
        style={[styles.bodyClip, bodyStyle]}
      >
        <View style={[styles.body, { borderTopColor: colors.border }]}>
          {item.head ? (
            <View style={styles.block}>
              <Text style={[styles.label, { color: colors.accent, fontSize: scaleFont(12) }]}>
                Program Başkanı
              </Text>
              <Text style={[styles.line, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>
                {item.head}
              </Text>
            </View>
          ) : null}
          {item.shortDesc ? (
            <Text style={[styles.line, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
              {item.shortDesc}
            </Text>
          ) : null}
          {item.highlights.map((line, index) => (
            <View key={`${index}-${line}`} style={styles.point}>
              <View style={[styles.dot, { backgroundColor: colors.accent }]} />
              <Text style={[styles.pointText, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
                {line}
              </Text>
            </View>
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

export default function BolumlerScreen() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  const departments = useFirestoreWithCache('departments', listenDepartments);
  const [openId, setOpenId] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const remoteItems = Array.isArray(departments.data) ? departments.data : [];
  const items = remoteItems.length > 0 ? remoteItems : FALLBACK_DEPARTMENTS;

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
          {items.map((item) => (
            <DepartmentCard
              key={item.id}
              item={item}
              open={openId === item.id}
              onToggle={() => setOpenId((current) => (current === item.id ? '' : item.id))}
            />
          ))}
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
  countBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countText: { fontWeight: '700' },
  list: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 28, gap: 12 },
  card: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  cardHead: {
    minHeight: 64,
    paddingHorizontal: 13,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { flex: 1, fontWeight: '700', lineHeight: 22 },
  bodyClip: { overflow: 'hidden' },
  body: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14,
    gap: 9,
  },
  block: { gap: 2 },
  label: { fontWeight: '700' },
  line: { lineHeight: 21 },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
  pointText: { flex: 1, lineHeight: 21, fontWeight: '600' },
});
