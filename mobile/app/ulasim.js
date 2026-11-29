/*
MİMARİ AÇIKLAMA
Ulaşım, dört sekmenin dışında bir yığın ekranıdır. Şehrimiz sekmesindeki
kapı buraya iter. Geri, sekmeye döner. Ekranda EGO 677 ve ÖTA 577-3
için ayrı kartlar vardır. Öğrenci fiyatı, sivil fiyatı, Ankara kalkışı,
Nallıhan kalkışı, tahmini varış süresi ve son güncelleme transportation
belgelerinden okunur. Ödeme uyarıları kart metnidir. Boş alan için
ücret veya saat uydurulmaz.

REAL-TIME VERİ YÖNETİMİ
transportation koleksiyonu useFirestoreWithCache ile dinlenir. Hafızadaki
son kayıt önce çizilir. Canlı görüntü gelince kart ve hafıza yenilenir.
Bağlantı yoksa son kayıt kalır ve üstte çevrimdışı şeridi durur.
Bilinen iki belge ego677 ve ota577'dir. Başka belge bu ekrana kart açmaz.
*/
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { collection, onSnapshot } from 'firebase/firestore';
import Ionicons from '@expo/vector-icons/Ionicons';

import { db } from '../src/firebase';
import { useTheme } from '../src/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../src/utils/offlineCache';

const LINES = [
  {
    id: 'ego677',
    title: 'EGO 677',
    warning: 'Nakit geçmez, sadece Başkent EGO Kart geçerlidir',
  },
  {
    id: 'ota577',
    title: 'ÖTA 577-3',
    warning: 'Başkent EGO Kart ve nakit geçerlidir',
  },
];

const FIELDS = [
  { key: 'studentPrice', label: 'Öğrenci Fiyatı' },
  { key: 'civilPrice', label: 'Sivil Fiyatı' },
  { key: 'ankaraDeparture', label: "Ankara'dan Kalkış" },
  { key: 'nallihanDeparture', label: "Nallıhan'dan Kalkış" },
  { key: 'estimatedDuration', label: 'Tahmini Varış Süresi' },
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
  const pad = (number) => String(number).padStart(2, '0');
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

function LineCard({ title, warning, record }) {
  const { colors, scaleFont } = useTheme();
  const stamp = formatStamp(record?.updatedAtMs);

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.cardTitle, { color: colors.textPrimary, fontSize: scaleFont(18) }]}>{title}</Text>
      {FIELDS.map((field) => {
        const value = record?.[field.key] || '';
        return (
          <View key={field.key} style={styles.field}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
              {field.label}
            </Text>
            <Text style={[styles.fieldValue, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>
              {value || 'Henüz yazılmadı'}
            </Text>
          </View>
        );
      })}
      <View style={styles.field}>
        <Text style={[styles.fieldLabel, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>Son güncelleme</Text>
        <Text style={[styles.fieldValue, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>
          {stamp || 'Henüz yazılmadı'}
        </Text>
      </View>
      <View style={[styles.badge, { backgroundColor: colors.accent }]}>
        <Ionicons name="information-circle" size={18} color={colors.primary} />
        <Text style={[styles.badgeText, { color: colors.primary, fontSize: scaleFont(14) }]}>{warning}</Text>
      </View>
    </View>
  );
}

export default function UlasimScreen() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  const { data, ready, isOffline } = useFirestoreWithCache('transportation', listenTransportation);
  const records = data && typeof data === 'object' ? data : {};

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.primary} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.textPrimary, fontSize: scaleFont(22) }]}>
          Ulaşım
        </Text>
      </View>
      <OfflineBanner visible={isOffline} />
      {!ready ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {LINES.map((line) => (
            <LineCard key={line.id} title={line.title} warning={line.warning} record={records[line.id]} />
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    minHeight: 52,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  back: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    fontWeight: '700',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    paddingTop: 12,
    gap: 12,
  },
  card: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 12,
  },
  cardTitle: {
    fontWeight: '700',
  },
  field: {
    gap: 2,
  },
  fieldLabel: {
    fontWeight: '700',
  },
  fieldValue: {
    lineHeight: 22,
  },
  badge: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badgeText: {
    flex: 1,
    fontWeight: '700',
    lineHeight: 20,
  },
});
