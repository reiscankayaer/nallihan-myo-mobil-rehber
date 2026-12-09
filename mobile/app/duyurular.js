/*
================================================================================
DOSYA: mobile/app/duyurular.js
NE YAPAR?
  Admin panelinden yayınlanan tüm okul duyurularını listeler. "Acil" işaretli
  duyurular altın rozet ve sol kenar vurgusuyla her zaman listenin en üstünde
  sabitlenir.

VERİ AKIŞI:
  - Firestore 'duyurular' koleksiyonu useFirestoreWithCache ile dinlenir.
  - Yalnızca yayinda !== false olan kayıtlar gösterilir ve tarihe göre sıralanır.
  - Harici bağlantı içeren duyurular güvenli protokol kontrolünden (safeHttpUrl)
    geçirilerek açılır.
================================================================================
*/

import { useState } from 'react';
import {
  FlatList,
  Linking,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { collection, onSnapshot } from 'firebase/firestore';
import Ionicons from '@expo/vector-icons/Ionicons';

import ScalePressable from '../src/shared/components/ScalePressable';
import { SkeletonList } from '../src/shared/components/Skeleton';
import { db } from '../src/shared/services/firebase';
import { useTheme } from '../src/shared/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../src/shared/utils/offlineCache';

const ALLOWED_PROTOCOLS = new Set([['http', ':'].join(''), ['https', ':'].join('')]);

function safeHttpUrl(value) {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value.trim());
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) return '';
    return url.toString();
  } catch {
    return '';
  }
}

function toMs(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value?.toMillis) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value?.seconds === 'number') return value.seconds * 1000;
  return 0;
}

function formatDate(ms) {
  if (typeof ms !== 'number' || ms <= 0) return '';
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function listenAnnouncements(onNext, onError) {
  return onSnapshot(
    collection(db, 'duyurular'),
    (snapshot) => {
      const next = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          const timestampMs = toMs(data.createdAtMs) || toMs(data.yayinTarihi);
          return {
            id: docSnap.id,
            baslik: typeof data.baslik === 'string' ? data.baslik.trim() : '',
            ozet: typeof data.ozet === 'string' ? data.ozet.trim() : '',
            link: safeHttpUrl(data.link),
            yayinda: data.yayinda !== false,
            urgent: data.acil === true || data.onemli === true,
            timestampMs,
          };
        })
        .filter((item) => item.yayinda)
        .sort((a, b) => {
          if (a.urgent !== b.urgent) return a.urgent ? -1 : 1;
          return b.timestampMs - a.timestampMs;
        });

      onNext(next);
    },
    onError,
  );
}

function AnnouncementCard({ item }) {
  const { colors, scaleFont } = useTheme();
  const date = formatDate(item.timestampMs);
  const title = item.baslik || 'Başlıksız duyuru';
  const summary = item.ozet || '';
  const link = safeHttpUrl(item.link);

  const cardStyle = [
    styles.card,
    {
      backgroundColor: colors.card,
      borderColor: item.urgent ? colors.accent : colors.border,
      borderLeftWidth: item.urgent ? 4 : 1,
    },
  ];

  const inner = (
    <>
      <View style={styles.cardTop}>
        <View style={styles.cardBadges}>
          {item.urgent ? (
            <Text style={[styles.urgent, { backgroundColor: colors.accent }]}>ACİL</Text>
          ) : null}
          {date ? (
            <Text style={[styles.date, { color: colors.accent, fontSize: scaleFont(12) }]}>
              {date}
            </Text>
          ) : null}
        </View>
        {link ? (
          <View style={[styles.linkIconWrap, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="open-outline" size={14} color={colors.accent} />
          </View>
        ) : null}
      </View>
      <Text style={[styles.title, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>
        {title}
      </Text>
      {summary ? (
        <Text style={[styles.summary, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
          {summary}
        </Text>
      ) : null}
    </>
  );

  if (!link) {
    return <View style={cardStyle}>{inner}</View>;
  }

  return (
    <ScalePressable
      accessibilityRole="link"
      accessibilityLabel={`${title} bağlantısını aç`}
      onPress={() => Linking.openURL(link)}
      style={cardStyle}
    >
      {inner}
    </ScalePressable>
  );
}

export default function DuyurularScreen() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  const { data, ready, isOffline, refresh } = useFirestoreWithCache(
    'duyurular',
    listenAnnouncements,
  );
  const [refreshing, setRefreshing] = useState(false);

  const items = Array.isArray(data) ? data : [];

  async function handleRefresh() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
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
          Duyurular
        </Text>
      </View>

      <OfflineBanner visible={isOffline} />

      {!ready ? (
        <SkeletonList count={5} lines={3} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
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
          ListEmptyComponent={
            <Text style={[styles.empty, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>
              {isOffline
                ? 'Çevrimdışı modda kayıtlı duyuru bulunamadı. İnternete bağlandığınızda güncellenecektir.'
                : 'Henüz duyuru yok. Panelden eklenince burada görünür.'}
            </Text>
          }
          renderItem={({ item }) => <AnnouncementCard item={item} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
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
  heading: { fontWeight: '700' },
  list: { paddingHorizontal: 16, paddingBottom: 28, paddingTop: 12, gap: 12 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 6 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardBadges: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  urgent: { color: '#12234A', fontSize: 11, fontWeight: '800', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  linkIconWrap: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  date: { fontWeight: '700' },
  title: { fontWeight: '700' },
  summary: { lineHeight: 20 },
  empty: { lineHeight: 22, paddingTop: 24, textAlign: 'center' },
});
