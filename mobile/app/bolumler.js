/*
MİMARİ AÇIKLAMA
Bölümlerimiz, dört sekmenin dışında bir yığın ekranıdır. Ana sayfadaki
kısayol buraya iter. Geri, sekmeye döner. Liste departments
koleksiyonudur. Kart kapalıyken yalnızca ad görünür. Açılınca program
başkanı, kısa açıklama ve highlights maddeleri çıkar. Kontenjan ve
puan bu ekranda uydurulmaz.

REAL-TIME VERİ YÖNETİMİ
Liste useFirestoreWithCache ile dinlenir. Hafızadaki son kayıt önce
çizilir. Canlı görüntü gelince kart ve hafıza yenilenir. Bağlantı
yoksa son kayıt kalır ve üstte çevrimdışı şeridi durur. Eski belgeler
ad, baskan ve aciklama taşıyorsa onlar okunur.
*/
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { collection, onSnapshot } from 'firebase/firestore';
import Ionicons from '@expo/vector-icons/Ionicons';

import { db } from '../src/firebase';
import { useTheme } from '../src/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../src/utils/offlineCache';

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
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${item.name || 'Bölüm'} kartını ${open ? 'kapat' : 'aç'}`}
        onPress={onToggle}
        style={styles.cardHead}
      >
        <View style={[styles.iconWrap, { backgroundColor: colors.primary }]}>
          <Ionicons name="school-outline" size={18} color={colors.accent} />
        </View>
        <Text style={[styles.cardTitle, { color: colors.textPrimary, fontSize: scaleFont(17) }]}>
          {item.name || 'Adsız bölüm'}
        </Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.accent} />
      </Pressable>
      <Animated.View
        accessibilityElementsHidden={!open}
        importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
        pointerEvents={open ? 'auto' : 'none'}
        style={[styles.bodyClip, bodyStyle]}
      >
        <View style={styles.body}>
          {item.head ? (
            <View style={styles.block}>
              <Text style={[styles.label, { color: colors.accent, fontSize: scaleFont(12) }]}>Program Başkanı</Text>
              <Text style={[styles.line, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>{item.head}</Text>
            </View>
          ) : null}
          {item.shortDesc ? (
            <Text style={[styles.line, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>{item.shortDesc}</Text>
          ) : null}
          {item.highlights.map((line, index) => (
            <View key={`${index}-${line}`} style={styles.point}>
              <Ionicons name="ellipse" size={8} color={colors.accent} />
              <Text style={[styles.pointText, { color: colors.primary, fontSize: scaleFont(15) }]}>{line}</Text>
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
  const items = Array.isArray(departments.data) ? departments.data : [];

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.primary} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.textPrimary, fontSize: scaleFont(22) }]}>
          Bölümlerimiz
        </Text>
      </View>
      <OfflineBanner visible={departments.isOffline} />
      {!departments.ready ? (
        <ActivityIndicator color={colors.primary} style={styles.spinner} />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {items.length === 0 ? (
            <Text style={[styles.empty, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>Henüz bölüm yok.</Text>
          ) : (
            items.map((item) => (
              <DepartmentCard
                key={item.id}
                item={item}
                open={openId === item.id}
                onToggle={() => setOpenId((current) => (current === item.id ? '' : item.id))}
              />
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: 0 },
  topBar: {
    minHeight: 52,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heading: { fontWeight: '700', flex: 1 },
  spinner: { marginTop: 24 },
  list: { paddingHorizontal: 16, paddingBottom: 28, gap: 12 },
  empty: { lineHeight: 22 },
  card: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  cardHead: {
    minHeight: 64,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { flex: 1, fontWeight: '700' },
  bodyClip: { overflow: 'hidden' },
  body: { paddingHorizontal: 14, paddingBottom: 14, gap: 8 },
  block: { gap: 2 },
  label: { fontWeight: '700' },
  line: { lineHeight: 22 },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  pointText: { flex: 1, lineHeight: 22, fontWeight: '600' },
});
