/*
================================================================================
DOSYA: mobile/app/ulasim.js
NE YAPAR?
  Nallıhan - Ankara arası çalışan EGO 677 ve ÖTA 577-3 otobüs hatlarının
  ücretlerini, kalkış saatlerini, tahmini yolculuk süresini ve ödeme
  kurallarını gösterir. Ayrıca admin panelinden girilen kalkış saatlerini
  çözümleyip "Sıradaki kalkışa X dk kaldı" canlı geri sayımını hesaplar.

VERİ AKIŞI:
  - Firestore `transportation` koleksiyonu `useFirestoreWithCache` ile
    dinlenir (çevrimdışı önbellek destekli).
  - EGO 677 kartı, admin panelinin (Ulaşım sayfası) yazdığı `ankara-ego-677`
    belgesini kullanır (Şehrimiz sekmesiyle aynı kaynak). Cihazın gününe göre
    hafta içi / hafta sonu saatleri seçilir. Bu belge yoksa ya da gizliyse
    eski `ego677` belgesine düşülür. Seçim `pickLineRecord` ile yapılır.
  - ÖTA 577-3 kartı eski `ota577` belgesinden okunur (yeni şemada karşılığı yok).
  - Cihaz saati dakikada bir yenilenerek sıradaki sefer geri sayımı güncel
    tutulur. Metinde geçerli saat (SS:DD) yoksa sıradaki kalkış satırları gizlenir.
  - Süre, sıradaki kalkışlar ve ödeme notu balon/rozet değil, sade yazıdır
    (etiket + değer; vurgu yalnız kalınlık ve renkle). Renkler useTheme()'den.

ÖNEMLİ FONKSİYONLAR:
  - findNextDeparture(rawText, now): Kalkış metnindeki tüm SS:DD (veya SS.DD)
    saatlerini regex ile çıkarır, gün içindeki en yakın sonraki seferi bulur.
  - LineCard: Tek bir hattın ücret, saat, sıradaki kalkış ve ödeme notu kartını çizer.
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
import { findNextDeparture } from '../src/shared/utils/transportTime';
import { pickLineRecord } from '../src/shared/utils/transportLegacy';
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

function lineFromDocument(data) {
  if (!data) return null;
  return {
    studentPrice: readText(data.studentPrice),
    civilPrice: readText(data.civilPrice) || readText(data.civilianPrice),
    ankaraDeparture: readText(data.ankaraDeparture),
    nallihanDeparture: readText(data.nallihanDeparture),
    estimatedDuration: readText(data.estimatedDuration),
    updatedAtMs: updatedAtMs(data.updatedAt) ?? updatedAtMs(data.updatedAtMs),
    // Panelin yazdığı yeni şema alanları (ankara-ego-677 gibi belgeler)
    weekdayFromNallihan: readText(data.weekdayFromNallihan),
    weekdayToNallihan: readText(data.weekdayToNallihan),
    weekendFromNallihan: readText(data.weekendFromNallihan),
    weekendToNallihan: readText(data.weekendToNallihan),
    isVisible: data.isVisible !== false,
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
          <View style={styles.duration}>
            <Text style={[styles.durationLabel, { color: colors.textSecondary, fontSize: scaleFont(11) }]}>
              Süre
            </Text>
            <Text style={[styles.durationText, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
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
        <View style={[styles.liveBox, { borderColor: colors.border }]}>
          <Text style={[styles.liveHeading, { color: colors.accent, fontSize: scaleFont(11) }]}>
            SIRADAKİ KALKIŞLAR
          </Text>
          {[
            { key: 'nallihan', label: 'Nallıhan → Ankara', next: nextNallihan },
            { key: 'ankara', label: 'Ankara → Nallıhan', next: nextAnkara },
          ]
            .filter((row) => row.next)
            .map((row) => (
              <View key={row.key} style={styles.liveRow}>
                <Text style={[styles.liveDir, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
                  {row.label}
                </Text>
                <Text style={[styles.liveTime, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>
                  {row.next.timeLabel}
                  <Text style={[styles.liveRemaining, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
                    {`  ${row.next.remainingText}`}
                  </Text>
                </Text>
              </View>
            ))}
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

      {/* Ödeme Kuralı: Dolgulu rozet yerine solda altın çizgili sade not */}
      <View style={[styles.note, { borderLeftColor: colors.accent }]}>
        <Ionicons name="information-circle-outline" size={18} color={colors.accent} />
        <Text style={[styles.noteText, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
          {warning}
        </Text>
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
    'transportation-v2',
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
              record={pickLineRecord(records, line.id, now)}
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
  duration: { alignItems: 'flex-end', gap: 1 },
  durationLabel: { fontWeight: '600' },
  durationText: { fontWeight: '800' },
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
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
    gap: 6,
  },
  liveHeading: {
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  liveDir: { fontWeight: '600' },
  liveTime: { fontWeight: '800' },
  liveRemaining: { fontWeight: '600' },
  field: { gap: 3 },
  fieldLabel: { fontWeight: '700' },
  fieldValue: { lineHeight: 21, fontWeight: '500' },
  note: {
    borderLeftWidth: 3,
    paddingLeft: 10,
    paddingVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  noteText: { flex: 1, fontWeight: '600', lineHeight: 18 },
  stamp: { textAlign: 'right', fontWeight: '500' },
});
