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
import InfoModal from '../src/shared/components/InfoModal';
import AnnouncementCard from '../src/features/announcements/AnnouncementCard';
import SourceTabs from '../src/features/announcements/SourceTabs';
import { SkeletonList } from '../src/shared/components/Skeleton';
import { db } from '../src/shared/services/firebase';
import { useTheme } from '../src/shared/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../src/shared/utils/offlineCache';
import { useOfficialAnnouncements } from '../src/features/announcements/useOfficialAnnouncements';

const ALLOWED_PROTOCOLS = new Set(['http' + ':', 'https' + ':']);
const DATA_IMAGE_PREFIX = 'data' + ':image/';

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
  const [detail, setDetail] = useState(null);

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
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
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

      <SourceTabs active={sourceFilter} onChange={setSourceFilter} counts={counts} />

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
            <AnnouncementCard item={item} onPress={() => setDetail(item)} />
          )}
        />
      )}

      <InfoModal
        visible={detail !== null}
        title={detail?.baslik || 'Duyuru'}
        onClose={() => setDetail(null)}
      >
        {detail ? (
          <View style={styles.detailBody}>
            {safeImageUrl(detail.gorsel) ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Görseli büyüt"
                onPress={() => {
                  const uri = safeImageUrl(detail.gorsel);
                  setDetail(null);
                  setPreviewUri(uri);
                }}
              >
                <Image
                  source={{ uri: safeImageUrl(detail.gorsel) }}
                  resizeMode="cover"
                  style={[styles.detailImage, { backgroundColor: colors.surface }]}
                />
              </Pressable>
            ) : null}
            <Text style={[styles.detailMeta, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
              {[detail.urgent ? 'ACİL' : '', detail.sourceLabel, formatDate(detail.timestampMs)]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {detail.ozet ? (
              <Text style={[styles.detailText, { color: colors.textPrimary, fontSize: scaleFont(15.5) }]}>
                {detail.ozet}
              </Text>
            ) : null}
            {safeHttpUrl(detail.link) ? (
              <Pressable
                accessibilityRole="link"
                onPress={() => Linking.openURL(safeHttpUrl(detail.link)).catch(() => {})}
                style={({ pressed }) => [styles.detailLink, pressed && { opacity: 0.85 }]}
              >
                <Text style={styles.detailLinkText}>Duyuru Bağlantısını Aç</Text>
                <Ionicons name="open-outline" size={17} color="#FFFFFF" />
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </InfoModal>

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
  heading: { fontWeight: '800' },
  list: { paddingHorizontal: 16, paddingBottom: 28, paddingTop: 14, gap: 12 },
  detailBody: { gap: 10 },
  detailImage: { width: '100%', height: 220, borderRadius: 10 },
  detailMeta: { fontWeight: '600' },
  detailText: { lineHeight: 22 },
  detailLink: {
    marginTop: 4,
    minHeight: 46,
    borderRadius: 10,
    backgroundColor: '#162C5B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  detailLinkText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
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
