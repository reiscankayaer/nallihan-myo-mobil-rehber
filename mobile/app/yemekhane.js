/*
MİMARİ AÇIKLAMA
Yemekhane, dört sekmenin dışında bir yığın ekranıdır. Üniversitemiz
sekmesindeki kısayol buraya iter. Geri, sekmeye döner. En üstte kampüs
şeridi kayar. Hemen altında günün yemeği vardır. Metin, dining
koleksiyonundaki info belgesinin dailyMeal alanıdır. Ücretler kapalı
durur. "Yemek Listesi Menüsü" düğmesi listeyi aşağı açar. Boş alana
fiyat yazılmaz.

REAL-TIME VERİ YÖNETİMİ
dining koleksiyonu onSnapshot ile dinlenir. Panel metni veya ücreti
değiştirince ekran açıkken yenilenir. İlk görüntü gelene kadar yemek
alanında ActivityIndicator durur. Şerit yereldir, dinleyiciyi beklemez.
Dinleyici ekran kalkınca bırakılır. Okunan belge info'dur.
*/
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { collection, onSnapshot } from 'firebase/firestore';
import Ionicons from '@expo/vector-icons/Ionicons';

import CampusSlider from '../src/components/CampusSlider';
import { CAMPUS_SLIDES } from '../src/data/campusData';
import { db } from '../src/firebase';
import { useTheme } from '../src/context/ThemeContext';

const PRICES = [
  { key: 'studentLunchPrice', label: 'Öğrenci (Öğle)' },
  { key: 'studentDinnerPrice', label: 'Öğrenci (Akşam)' },
  { key: 'facultyPrice', label: 'Öğretim Üyesi' },
  { key: 'academicStaffPrice', label: 'Diğer Akademik Personel' },
  { key: 'staffPrice', label: 'Memur, Hizmetli' },
  { key: 'guestPrice', label: 'Misafir' },
];

function readText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

export default function YemekhaneScreen() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  const [info, setInfo] = useState(null);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'dining'),
      (snapshot) => {
        const document = snapshot.docs.find((item) => item.id === 'info');
        setInfo(document ? document.data() : null);
        setError('');
        setReady(true);
      },
      () => {
        setError('Yemekhane kaydı okunamadı. Bağlantı veya Firestore kuralı engelliyor olabilir.');
        setReady(true);
      },
    );
    return unsubscribe;
  }, []);

  const dailyMeal = readText(info?.dailyMeal);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.primary} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.textPrimary, fontSize: scaleFont(22) }]}>
          Yemekhane
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <CampusSlider slides={CAMPUS_SLIDES} />
        <View style={[styles.meal, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.mealTitle, { color: colors.textPrimary, fontSize: scaleFont(18) }]}>Günün Yemeği</Text>
          {!ready ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Text style={[styles.mealBody, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>
              {dailyMeal || 'Bugünün yemeği henüz yazılmadı.'}
            </Text>
          )}
        </View>
        {error ? <Text style={[styles.error, { fontSize: scaleFont(15) }]}>{error}</Text> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel="Yemek Listesi Menüsü"
          onPress={() => setOpen((current) => !current)}
          style={[styles.menuButton, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.menuLabel, { color: colors.onPrimary, fontSize: scaleFont(16) }]}>Yemek Listesi Menüsü</Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.onPrimary} />
        </Pressable>
        {open ? (
          <View style={[styles.prices, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {PRICES.map((price, index) => {
              const value = readText(info?.[price.key]);
              return (
                <View
                  key={price.key}
                  style={[
                    styles.priceRow,
                    { borderColor: colors.border },
                    index === PRICES.length - 1 ? { borderBottomWidth: 0 } : null,
                  ]}
                >
                  <Text style={[styles.priceLabel, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>
                    {price.label}
                  </Text>
                  <Text style={[styles.priceValue, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>
                    {value || 'Henüz yazılmadı'}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : null}
      </ScrollView>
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
  content: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 12,
  },
  meal: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  mealTitle: {
    fontWeight: '700',
  },
  mealBody: {
    lineHeight: 24,
  },
  error: {
    color: '#B91C1C',
    lineHeight: 22,
  },
  menuButton: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  menuLabel: {
    fontWeight: '700',
  },
  prices: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  priceRow: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  priceLabel: {
    fontWeight: '700',
  },
  priceValue: {
    lineHeight: 22,
  },
});
