/*
MİMARİ AÇIKLAMA
OnboardingScreen, rehberin ilk açılışındaki üç slayttır. Kampüs,
yemekhane ile ulaşım ve çevrimdışı kullanım anlatılır. Ücret, saat
veya kadro burada uydurulmaz. Geç ve Başla aynı kapıyı kullanır.
Kayıt nmyo_onboarding_seen anahtarına true yazar. Sonraki açılışta
bu ekran gelmez.

NEDEN KULLANILDI?
Kaydırma, pencere genişliği kadar sayfalı bir ScrollView'dır.
Web'de sürükleme her zaman sayfa tutmaz. Oklar ve İleri düğmesi
aynı sayfaya gider. Genişlik useWindowDimensions ile okunur.
Pencere değişince açık slayt yeni genişliğe oturtulur.
*/
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from '@expo/vector-icons/Ionicons';

const NAVY = '#12234A';
const GOLD = '#C0A058';
const INK = '#F8FAFC';
const SEEN_KEY = 'nmyo_onboarding_seen';

const SLIDES = [
  {
    id: 'cep',
    icon: 'school',
    title: 'Nallıhan MYO Cebinde',
    body: 'Kampüs duyuruları, bölümler, akademik takvim ve okul yönetimine tek dokunuşla ulaş.',
  },
  {
    id: 'anlik',
    icon: 'bus',
    title: 'Yemekhane ve Ulaşım Anlık',
    body: 'Günün yemeği, güncel yemek ücretleri, EGO 677 ve ÖTA 577-3 saatleri ve ücretleri her an güncel.',
  },
  {
    id: 'cevrimdisi',
    icon: 'cloud-offline',
    title: 'Çevrimdışı da Yanında',
    body: 'İnternetin olmasa bile en son güncellenen saatleri, menüleri ve kampüs rehberini görüntülemeye devam et.',
  },
];

export default function OnboardingScreen({ onDone }) {
  const { width, height } = useWindowDimensions();
  const scrollRef = useRef(null);
  const indexRef = useRef(0);
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [frameHeight, setFrameHeight] = useState(Math.max(280, height - 210));
  const slideHeight = frameHeight;
  const last = index === SLIDES.length - 1;

  useEffect(() => {
    scrollRef.current?.scrollTo({ x: indexRef.current * width, animated: false });
  }, [width]);

  function goTo(next) {
    const clamped = Math.min(SLIDES.length - 1, Math.max(0, next));
    indexRef.current = clamped;
    setIndex(clamped);
    scrollRef.current?.scrollTo({ x: clamped * width, animated: true });
  }

  function onScroll(event) {
    const next = Math.round(event.nativeEvent.contentOffset.x / Math.max(width, 1));
    if (next === indexRef.current || next < 0 || next >= SLIDES.length) return;
    indexRef.current = next;
    setIndex(next);
  }

  async function finish() {
    if (saving) return;
    setSaving(true);
    try {
      await AsyncStorage.setItem(SEEN_KEY, 'true');
    } catch {
      // Kayıt yazılamazsa bu oturum yine ana uygulamaya geçer.
    }
    onDone();
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.screen}>
      <View style={styles.topRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Tanıtımı geç" onPress={finish} style={styles.skip}>
          <Text style={styles.skipLabel}>Geç</Text>
        </Pressable>
      </View>
      <View
        style={styles.stage}
        onLayout={(event) => setFrameHeight(event.nativeEvent.layout.height)}
      >
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={{ width, height: slideHeight }}
      >
        {SLIDES.map((slide) => (
          <View key={slide.id} style={[styles.slide, { width, height: slideHeight }]}>
            <View style={styles.iconCircle}>
              <Ionicons name={slide.icon} size={54} color={GOLD} />
            </View>
            <Text style={styles.title}>{slide.title}</Text>
            <Text style={styles.body}>{slide.body}</Text>
          </View>
        ))}
      </ScrollView>
      </View>
      <View style={styles.footer}>
        <View style={styles.pager}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Önceki slayt"
            disabled={index === 0}
            onPress={() => goTo(index - 1)}
            style={styles.arrow}
          >
            <Ionicons name="chevron-back" size={22} color={index === 0 ? 'rgba(248,250,252,0.35)' : GOLD} />
          </Pressable>
          <View style={styles.dots}>
            {SLIDES.map((slide, dot) => {
              const active = dot === index;
              return (
                <Pressable
                  key={slide.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${dot + 1}. slayt`}
                  accessibilityState={{ selected: active }}
                  onPress={() => goTo(dot)}
                  hitSlop={8}
                  style={styles.dotHit}
                >
                  <View style={[styles.dot, active ? styles.dotActive : null]} />
                </Pressable>
              );
            })}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sonraki slayt"
            disabled={last}
            onPress={() => goTo(index + 1)}
            style={styles.arrow}
          >
            <Ionicons name="chevron-forward" size={22} color={last ? 'rgba(248,250,252,0.35)' : GOLD} />
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={last ? 'Başla' : 'İleri'} onPress={() => (last ? finish() : goTo(index + 1))} style={styles.next}>
          <Text style={styles.nextLabel}>{last ? 'Başla' : 'İleri'}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    minHeight: 0,
    backgroundColor: NAVY,
    overflow: 'hidden',
  },
  topRow: {
    height: 52,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  skip: {
    minWidth: 64,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  skipLabel: {
    color: GOLD,
    fontSize: 16,
    fontWeight: '700',
  },
  stage: {
    flex: 1,
    minHeight: 0,
  },
  slide: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 16,
  },
  iconCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 2,
    borderColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(192, 160, 88, 0.12)',
  },
  title: {
    color: INK,
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
  },
  body: {
    color: 'rgba(248, 250, 252, 0.86)',
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    maxWidth: 420,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 12,
  },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  arrow: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dotHit: {
    minWidth: 24,
    minHeight: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(248, 250, 252, 0.35)',
  },
  dotActive: {
    width: 22,
    backgroundColor: GOLD,
  },
  next: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextLabel: {
    color: NAVY,
    fontSize: 16,
    fontWeight: '800',
  },
});
