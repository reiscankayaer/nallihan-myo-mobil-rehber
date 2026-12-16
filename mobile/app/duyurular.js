import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  Modal,
  Pressable,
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

import ScalePressable from '../src/shared/components/ScalePressable';
import { SkeletonList } from '../src/shared/components/Skeleton';
import { db } from '../src/shared/services/firebase';
import { useTheme } from '../src/shared/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../src/shared/utils/offlineCache';
import { useOfficialAnnouncements } from '../src/features/announcements/useOfficialAnnouncements';

const ALLOWED_PROTOCOLS = new Set(['http' + ':', 'https' + ':']);
const DATA_IMAGE_PREFIX = 'data' + ':image/';

const SOURCE_FILTERS = [
  { id: 'all', label: 'Tümü' },
  { id: 'panel', label: 'Okul Paneli' },
  { id: 'myo', label: 'Nallıhan MYO' },
  { id: 'oidb', label: 'Ankara Üni (ÖİDB)' },
];

function safeHttpUrl(value) {
  if (typeof value !== 'string') return '';
  try {
    const parsed = new URL(value.trim());
    if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function safeImageUrl(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith(DATA_IMAGE_PREFIX)) return trimmed;
  return safeHttpUrl(trimmed);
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
          const data = docSnap.data() || {};
          const timestampMs = toMs(data.createdAtMs) || toMs(data.yayinTarihi);
          const ozet =
            (typeof data.ozet === 'string' && data.ozet.trim()) ||
            (typeof data.govde === 'string' && data.govde.trim()) ||
            '';
          return {
            id: docSnap.id,
            baslik: typeof data.baslik === 'string' ? data.baslik.trim() : '',
            ozet,
            link: safeHttpUrl(data.link),
            gorsel: safeImageUrl(data.gorsel || data.imageUrl || data.imageData),
            yayinda: data.yayinda !== false,
            urgent: data.acil === true || data.onemli === true,
            timestampMs,
            source: 'panel',
            sourceLabel: 'Okul Paneli',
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

// Kaynak işareti: turuncu/mavi balon yerine küçük renkli nokta + düz yazı.
// Renkler tema token'larından; lacivert ton koyu modda açık maviye döner.
function sourceDotColor(source, colors, isDark) {
  if (source === 'myo') return isDark ? '#8FB0EA' : '#12234A';
  if (source === 'oidb') return colors.accent;
  return colors.textSecondary;
}

function AnnouncementCard({ item, onPreviewImage }) {
  const { colors, isDark, scaleFont } = useTheme();
  const date = formatDate(item.timestampMs);
  const title = item.baslik || 'Başlıksız duyuru';
  const summary = item.ozet || '';
  const link = safeHttpUrl(item.link);
  const imageUri = safeImageUrl(item.gorsel);
  const dotColor = sourceDotColor(item.source, colors, isDark);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: item.urgent ? colors.accent : colors.border,
          borderLeftWidth: item.urgent ? 4 : 1,
        },
      ]}
    >
      {imageUri ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${title} görselini büyüt`}
          onPress={() => onPreviewImage(imageUri)}
          style={styles.imageWrap}
        >
          <Image source={{ uri: imageUri }} resizeMode="cover" style={styles.image} />
          <View style={styles.zoomBadge}>
            <Ionicons name="expand-outline" size={13} color="#FFFFFF" />
            <Text style={styles.zoomText}>Büyüt</Text>
          </View>
        </Pressable>
      ) : null}

      <View style={styles.cardBody}>
        <View style={styles.cardTop}>
          <View style={styles.cardMeta}>
            {item.urgent ? (
              <View style={styles.metaItem}>
                <Ionicons name="alert-circle" size={14} color={colors.danger} />
                <Text style={[styles.urgent, { color: colors.danger, fontSize: scaleFont(11.5) }]}>
                  ACİL
                </Text>
              </View>
            ) : null}
            {item.sourceLabel ? (
              <View style={styles.metaItem}>
                <View style={[styles.sourceDot, { backgroundColor: dotColor }]} />
                <Text
                  style={[styles.sourceText, { color: colors.textSecondary, fontSize: scaleFont(11.5) }]}
                >
                  {item.sourceLabel}
                </Text>
              </View>
            ) : null}
          </View>
          {date ? (
            <Text style={[styles.date, { color: colors.textSecondary, fontSize: scaleFont(11.5) }]}>
              {date}
            </Text>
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

        {link ? (
          <ScalePressable
            accessibilityRole="link"
            accessibilityLabel={`${title} bağlantısını aç`}
            onPress={() => Linking.openURL(link).catch(() => {})}
            style={[
              styles.linkBtn,
              { backgroundColor: colors.accentSoft, borderColor: colors.border },
            ]}
          >
            <Ionicons name="open-outline" size={15} color={colors.accent} />
            <Text style={[styles.linkBtnText, { color: colors.accent, fontSize: scaleFont(13) }]}>
              Duyuru Bağlantısını Aç
            </Text>
          </ScalePressable>
        ) : null}
      </View>
    </View>
  );
}

export default function DuyurularScreen() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  // Ana sayfa 'duyurular' anahtarına farklı biçimde kayıt yazar; çakışmasın diye ayrı anahtar
  const { data, ready, isOffline, refresh } = useFirestoreWithCache(
    'duyurular-liste',
    listenAnnouncements,
  );
  const official = useOfficialAnnouncements();
  const [sourceFilter, setSourceFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);
  const [previewUri, setPreviewUri] = useState('');

  const panelItems = useMemo(
    () => (Array.isArray(data) ? data.map((d) => ({ ...d, source: 'panel', sourceLabel: 'Okul Paneli' })) : []),
    [data],
  );

  const allItems = useMemo(() => {
    const seenLinks = new Set(panelItems.map((i) => i.link).filter(Boolean));
    const uniqueOfficial = official.items.filter((i) => !i.link || !seenLinks.has(i.link));
    return [...panelItems, ...uniqueOfficial].sort((a, b) => {
      if (a.urgent !== b.urgent) return a.urgent ? -1 : 1;
      return b.timestampMs - a.timestampMs;
    });
  }, [panelItems, official.items]);

  const counts = useMemo(
    () => ({
      all: allItems.length,
      panel: panelItems.length,
      myo: official.items.filter((i) => i.source === 'myo').length,
      oidb: official.items.filter((i) => i.source === 'oidb').length,
    }),
    [allItems, panelItems, official.items],
  );

  const visibleItems = useMemo(() => {
    if (sourceFilter === 'all') return allItems;
    return allItems.filter((item) => item.source === sourceFilter);
  }, [allItems, sourceFilter]);

  async function handleRefresh() {
    setRefreshing(true);
    await Promise.allSettled([refresh(), official.refresh()]);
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
        <View style={styles.headingWrap}>
          <Text
            accessibilityRole="header"
            style={[styles.heading, { color: colors.textPrimary, fontSize: scaleFont(20) }]}
          >
            Tüm Duyurular
          </Text>
          {official.loading ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : null}
        </View>
      </View>

      <OfflineBanner visible={isOffline} />

      <View style={[styles.filterBar, { borderBottomColor: colors.border }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterContent}
        >
          {SOURCE_FILTERS.map((f) => {
            const active = sourceFilter === f.id;
            return (
              <ScalePressable
                key={f.id}
                onPress={() => setSourceFilter(f.id)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? colors.accent : colors.surface,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    {
                      color: active ? '#12234A' : colors.textPrimary,
                      fontSize: scaleFont(12.5),
                    },
                  ]}
                >
                  {f.label} ({counts[f.id] ?? 0})
                </Text>
              </ScalePressable>
            );
          })}
        </ScrollView>
      </View>

      {!ready && official.loading ? (
        <SkeletonList count={5} lines={3} />
      ) : (
        <FlatList
          data={visibleItems}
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
                : 'Bu kategoride henüz duyuru bulunamadı.'}
            </Text>
          }
          renderItem={({ item }) => (
            <AnnouncementCard item={item} onPreviewImage={setPreviewUri} />
          )}
        />
      )}

      <Modal
        visible={Boolean(previewUri)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewUri('')}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setPreviewUri('')}>
          <View style={styles.modalContent}>
            {previewUri ? (
              <Image source={{ uri: previewUri }} resizeMode="contain" style={styles.modalImage} />
            ) : null}
            <Pressable style={styles.modalCloseBtn} onPress={() => setPreviewUri('')}>
              <Text style={styles.modalCloseText}>Kapat</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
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
  headingWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heading: { fontWeight: '700' },
  filterBar: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
  },
  filterContent: {
    paddingHorizontal: 14,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterText: { fontWeight: '700' },
  list: { paddingHorizontal: 16, paddingBottom: 28, paddingTop: 12, gap: 14 },
  card: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  imageWrap: { width: '100%', height: 190, position: 'relative', backgroundColor: '#0E172A' },
  image: { width: '100%', height: '100%' },
  zoomBadge: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  zoomText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  cardBody: { padding: 14, gap: 7 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardMeta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, flexShrink: 1 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  urgent: { fontWeight: '800', letterSpacing: 0.6 },
  sourceDot: { width: 7, height: 7, borderRadius: 4 },
  sourceText: { fontWeight: '700', letterSpacing: 0.3, textTransform: 'uppercase' },
  date: { fontWeight: '600' },
  title: { fontWeight: '700' },
  summary: { lineHeight: 20 },
  linkBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  linkBtnText: { fontWeight: '700' },
  empty: { lineHeight: 22, paddingTop: 24, textAlign: 'center' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalContent: { width: '100%', maxWidth: 540, alignItems: 'center', gap: 14 },
  modalImage: { width: '100%', height: 480, borderRadius: 10 },
  modalCloseBtn: {
    backgroundColor: '#DFC070',
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 999,
  },
  modalCloseText: { color: '#12234A', fontWeight: '800' },
});
