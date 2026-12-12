import { useState } from 'react';
import {
  FlatList,
  Image,
  Linking,
  Modal,
  Pressable,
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

function safeImageUrl(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/')) return trimmed;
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

function AnnouncementCard({ item, onPreviewImage }) {
  const { colors, scaleFont } = useTheme();
  const date = formatDate(item.timestampMs);
  const title = item.baslik || 'Başlıksız duyuru';
  const summary = item.ozet || '';
  const link = safeHttpUrl(item.link);
  const imageUri = safeImageUrl(item.gorsel);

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
  const { data, ready, isOffline, refresh } = useFirestoreWithCache(
    'duyurular',
    listenAnnouncements,
  );
  const [refreshing, setRefreshing] = useState(false);
  const [previewUri, setPreviewUri] = useState('');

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
          Tüm Duyurular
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
  heading: { fontWeight: '700' },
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
  cardBadges: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  urgent: {
    color: '#12234A',
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  date: { fontWeight: '700' },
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
