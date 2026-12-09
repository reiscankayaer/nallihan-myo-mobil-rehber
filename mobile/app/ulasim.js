/*
================================================================================
DOSYA: mobile/app/ulasim.js
NE YAPAR?
  Nallıhan - Ankara arası çalışan EGO 677 ve ÖTA 577-3 otobüs hatlarının
  ücretlerini, kalkış saatlerini, tahmini yolculuk süresini ve ödeme
  kurallarını gösterir. Ayrıca admin panelinden girilen kalkış saatlerini
  çözümleyip "Sıradaki kalkışa X dk kaldı" canlı geri sayımını hesaplar.

VERİ AKIŞI:
  - Firestore `transportation` koleksiyonundaki `ego677` ve `ota577` belgeleri
    `useFirestoreWithCache` ile dinlenir (çevrimdışı önbellek destekli).
  - Cihaz saati dakikada bir yenilenerek sıradaki sefer geri sayımı güncel
    tutulur. Metinde geçerli saat (SS:DD) yoksa geri sayım rozeti gizlenir.

ÖNEMLİ FONKSİYONLAR:
  - findNextDeparture(rawText, now): Kalkış metnindeki tüm SS:DD (veya SS.DD)
    saatlerini regex ile çıkarır, gün içindeki en yakın sonraki seferi bulur.
  - LineCard: Tek bir hattın ücret, saat, canlı geri sayım ve uyarı kartını çizer.
================================================================================
*/

import { useEffect, useState } from 'react';
import {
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

import LogoWatermark from '../src/shared/components/LogoWatermark';
import ScalePressable from '../src/shared/components/ScalePressable';
import { SkeletonList } from '../src/shared/components/Skeleton';
import { db } from '../src/shared/services/firebase';
import { useTheme } from '../src/shared/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../src/shared/utils/offlineCache';

const LINES = [
  {
    id: 'ego677',
    title: 'EGO 677',
    subtitle: 'Belediye Otobüsü',
    warning: 'Nakit geçmez, yalnızca Başkent EGO Kart geçerlidir.',
  },
  {
    id: 'ota577',
    title: 'ÖTA 577-3',
    subtitle: 'Özel Toplu Taşıma',
    warning: 'Başkent EGO Kart ve nakit ödeme geçerlidir.',
  },
];

function readText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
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
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDiff(mins) {
  const safe = Math.max(1, Math.round(mins));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h > 0 && m > 0) return `${h} sa ${m} dk`;
  if (h > 0) return `${h} saat`;
  return `${m} dk`;
}

/*
  Admin panelinden "07:00, 09:30, 14:00, 17:30" gibi serbest biçimde girilen
  kalkış saatlerinden geçerli SS:DD / SS.DD saatlerini yakalar ve şu anki
  saate göre sıradaki en yakın kalkış saatini + kalan süreyi döndürür.
*/
function findNextDeparture(rawText, now) {
  if (!rawText) return null;
  const matches = rawText.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/g);
  if (!matches || matches.length === 0) return null;

  const times = matches
    .map((token) => {
      const [h, m] = token.replace('.', ':').split(':').map(Number);
      return {
        label: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
        totalMins: h * 60 + m,
      };
    })
    .sort((a, b) => a.totalMins - b.totalMins);

  const nowMins = now.getHours() * 60 + now.getMinutes();
  const upcoming = times.find((t) => t.totalMins > nowMins);

  if (upcoming) {
    return {
      timeLabel: upcoming.label,
      remainingText: `${formatDiff(upcoming.totalMins - nowMins)} sonra`,
      isTomorrow: false,
    };
  }

  // Bugünkü tüm seferler geçtiyse yarının ilk seferini göster
  const first = times[0];
  return {
    timeLabel: first.label,
    remainingText: 'Yarın ilk sefer',
    isTomorrow: true,
  };
}

function lineFromDocument(data) {
  if (!data) return null;
  return {
    studentPrice: readText(data.studentPrice),
    civilPrice: readText(data.civilPrice) || readText(data.civilianPrice),
    ankaraDeparture: readText(data.ankaraDeparture),
    nallihanDeparture: readText(data.nallihanDeparture),
    estimatedDuration: readText(data.estimatedDuration),
    updatedAtMs: updatedAtMs(data.updatedAt) ?? updatedAtMs(data.updatedAtMs),
  };
}

function listenTransportation(onNext, onError) {
  return onSnapshot(
    collection(db, 'transportation'),
    (snapshot) => {
      const next = {};
      snapshot.docs.forEach((item) => {
        next[item.id] = lineFromDocument(item.data());
      });
      onNext(next);
    },
    onError,
  );
}

function LineCard({ title, subtitle, warning, record, now }) {
  const { colors, scaleFont } = useTheme();
  const stamp = formatStamp(record?.updatedAtMs);
  const nextNallihan = findNextDeparture(record?.nallihanDeparture, now);
  const nextAnkara = findNextDeparture(record?.ankaraDeparture, now);

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {/* Kart Başlığı */}
      <View style={styles.cardHeader}>
        <View style={styles.busBadge}>
          <Ionicons name="bus" size={20} color="#DFC070" />
        </View>
        <View style={styles.headerTextWrap}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary, fontSize: scaleFont(18) }]}>
            {title}
          </Text>
          <Text style={[styles.cardSub, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
            {subtitle}
          </Text>
        </View>
        {record?.estimatedDuration ? (
          <View style={[styles.durationPill, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="time-outline" size={13} color={colors.accent} />
            <Text style={[styles.durationText, { color: colors.accent }]}>
              {record.estimatedDuration}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Ücret Kutuları Yan Yana */}
      <View style={styles.priceGrid}>
        <View style={[styles.priceBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.priceLabel, { color: colors.textSecondary, fontSize: scaleFont(11) }]}>
            ÖĞRENCİ
          </Text>
          <Text style={[styles.priceValue, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>
            {record?.studentPrice || 'Henüz yazılmadı'}
          </Text>
        </View>
        <View style={[styles.priceBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.priceLabel, { color: colors.textSecondary, fontSize: scaleFont(11) }]}>
            SİVİL
          </Text>
          <Text style={[styles.priceValue, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>
            {record?.civilPrice || 'Henüz yazılmadı'}
          </Text>
        </View>
      </View>

      {/* Canlı Sıradaki Sefer Geri Sayımı (Saat bilgisi girildiyse otomatik çıkar) */}
      {nextNallihan || nextAnkara ? (
        <View style={[styles.liveBox, { backgroundColor: '#12234A', borderColor: 'rgba(223, 192, 112, 0.5)' }]}>
          <Text style={styles.liveHeading}>SIRADAKİ KALKIŞLAR</Text>
          {nextNallihan ? (
            <View style={styles.liveRow}>
              <Text style={styles.liveDir}>Nallıhan → Ankara</Text>
              <Text style={styles.liveTime}>
                {nextNallihan.timeLabel} · {nextNallihan.remainingText}
              </Text>
            </View>
          ) : null}
          {nextAnkara ? (
            <View style={styles.liveRow}>
              <Text style={styles.liveDir}>Ankara → Nallıhan</Text>
              <Text style={styles.liveTime}>
                {nextAnkara.timeLabel} · {nextAnkara.remainingText}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Tam Kalkış Saatleri Listesi */}
      <View style={styles.field}>
        <Text style={[styles.fieldLabel, { color: colors.accent, fontSize: scaleFont(12) }]}>
          Nallıhan'dan Kalkış
        </Text>
        <Text style={[styles.fieldValue, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
          {record?.nallihanDeparture || 'Henüz yazılmadı'}
        </Text>
      </View>

      <View style={styles.field}>
        <Text style={[styles.fieldLabel, { color: colors.accent, fontSize: scaleFont(12) }]}>
          Ankara'dan Kalkış
        </Text>
        <Text style={[styles.fieldValue, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
          {record?.ankaraDeparture || 'Henüz yazılmadı'}
        </Text>
      </View>

      {/* Ödeme Kuralı Rozeti */}
      <View style={styles.badge}>
        <Ionicons name="information-circle" size={18} color="#0B1633" />
        <Text style={[styles.badgeText, { fontSize: scaleFont(13) }]}>{warning}</Text>
      </View>

      {stamp ? (
        <Text style={[styles.stamp, { color: colors.textSecondary, fontSize: scaleFont(11) }]}>
          Son güncelleme: {stamp}
        </Text>
      ) : null}
    </View>
  );
}

export default function UlasimScreen() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  const { data, ready, isOffline, refresh } = useFirestoreWithCache(
    'transportation',
    listenTransportation,
  );
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => new Date());

  // Sıradaki otobüs sayacını dakikada bir güncelle
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const records = data && typeof data === 'object' ? data : {};

  async function handleRefresh() {
    setRefreshing(true);
    await refresh();
    setNow(new Date());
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
          Ulaşım
        </Text>
      </View>

      <OfflineBanner visible={isOffline} />

      {!ready ? (
        <SkeletonList count={2} lines={4} />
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
          {LINES.map((line) => (
            <LineCard
              key={line.id}
              title={line.title}
              subtitle={line.subtitle}
              warning={line.warning}
              record={records[line.id]}
              now={now}
            />
          ))}
        </ScrollView>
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
  list: { paddingHorizontal: 16, paddingBottom: 28, paddingTop: 14, gap: 14 },
  card: { borderWidth: 1, borderRadius: 16, padding: 15, gap: 12 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  busBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#12234A',
    borderWidth: 1,
    borderColor: 'rgba(223, 192, 112, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: { flex: 1, gap: 1 },
  cardTitle: { fontWeight: '800' },
  cardSub: { fontWeight: '600' },
  durationPill: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  durationText: { fontSize: 11, fontWeight: '700' },
  priceGrid: { flexDirection: 'row', gap: 10 },
  priceBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 3,
  },
  priceLabel: { fontWeight: '800', letterSpacing: 0.7 },
  priceValue: { fontWeight: '800' },
  liveBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  liveHeading: {
    color: '#DFC070',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  liveDir: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  liveTime: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  field: { gap: 3 },
  fieldLabel: { fontWeight: '700' },
  fieldValue: { lineHeight: 21, fontWeight: '500' },
  badge: {
    backgroundColor: '#DFC070',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badgeText: { flex: 1, color: '#0B1633', fontWeight: '700', lineHeight: 18 },
  stamp: { textAlign: 'right', fontWeight: '500' },
});
