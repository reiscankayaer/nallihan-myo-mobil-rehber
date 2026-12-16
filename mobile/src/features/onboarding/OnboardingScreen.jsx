/*
================================================================================
DOSYA: mobile/src/features/onboarding/OnboardingScreen.jsx
NE YAPAR?
  İlk açılışta (ve Ayarlar > "Tanıtım Turunu Tekrar İzle" ile) gösterilen
  4 slaytlık kurumsal tanıtım ekranıdır. Her slaytta sade bir çizim
  (OnboardingMockup), tek başlık ve tek kısa açıklama bulunur.

  Düzen:
    - Üst satır: ilerleme çubuğu (4 parça) + sessiz "Geç" bağlantısı
    - Orta: yatay kaydırılabilir slaytlar (telefonda parmakla kaydırma)
    - Alt: geri düğmesi + birincil düğme ("Devam" → son slaytta "Başla")
  Geniş ekranlarda (tablet/masaüstü tarayıcı) içerik ortalanır ve en fazla
  MAX_WIDTH genişliğe yayılır. Yazılar kullanıcının yazı boyutu ayarına
  (scaleFont) uyar. Açık modda açık zemin, koyu modda gece laciverti zemin
  kullanılır; çizim kartı iki modda da lacivert/altındır.

ANİMASYON:
  React Native'in kendi Animated API'si kullanılır (projede Reanimated yok).
  Kaydırma konumu Animated.event ile tek bir değere (scrollX) bağlanır;
  ilerleme çubuğu dolgusu ve slayt içeriğinin hafif kayma/solma efekti bu
  değerden türetilir. Yalnızca transform ve opacity canlandırılır, hiçbir
  animasyon dokunmayı engellemez. "Hareketi azalt" açıksa düğmeyle geçişler
  animasyonsuz yapılır.

SÖZLEŞME:
  - onDone(): Tanıtım bitince ya da "Geç" ile çağrılır.
  - Önce AsyncStorage'a nmyo_onboarding_seen = 'true' yazılır (kök düzen
    _layout.js bu anahtarı okuyarak tanıtımı bir daha göstermez).
================================================================================
*/

import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../shared/context/ThemeContext';
import OnboardingMockup from './OnboardingMockup';

const SEEN_KEY = 'nmyo_onboarding_seen';
const USE_NATIVE = Platform.OS !== 'web';
const MAX_WIDTH = 480;
const SEGMENT = 22;
const SEGMENT_GAP = 6;

// Marka paleti (iki modda da sabit vurgu renkleri)
const NAVY = '#0B2A5B';
const GOLD = '#DFC070';
const GOLD_DEEP = '#C9A227';

// Açık / koyu mod zemin ve yazı çiftleri (tanıtım ekranına özel)
const LIGHT = {
  background: '#F5F7FB',
  title: NAVY,
  body: '#475569',
  eyebrow: '#5B6B85',
  muted: '#DCE3EE',
  fill: NAVY,
  buttonBg: NAVY,
  buttonText: '#FFFFFF',
  ghostBorder: '#DCE3EE',
  ghostIcon: NAVY,
  skip: '#475569',
};
const DARK = {
  background: '#0A1428',
  title: '#F8FAFC',
  body: '#CBD5E1',
  eyebrow: '#94A3B8',
  muted: '#273652',
  fill: GOLD,
  buttonBg: GOLD,
  buttonText: NAVY,
  ghostBorder: '#273652',
  ghostIcon: GOLD,
  skip: '#CBD5E1',
};

const SLIDES = [
  {
    id: 'campus',
    tag: 'Üniversitemiz',
    title: 'Kampüs tek ekranda',
    body: 'Güncel duyurular, günün yemek menüsü ve sık kullanılan bağlantılar ana sayfada bir arada.',
  },
  {
    id: 'dorms',
    tag: 'Yurtlarımız ve Yoklama',
    title: 'Barınma ve yoklama',
    body: 'Yurt ve lojman seçeneklerini inceleyin; derslerde yoklamaya QR kod ile katılın.',
  },
  {
    id: 'city',
    tag: 'Şehrimiz',
    title: "Nallıhan'ı keşfedin",
    body: 'Otobüs saatlerine, ulaşım bilgilerine ve gezilecek yerlere kolayca ulaşın.',
  },
  {
    id: 'offline',
    tag: 'Çevrimdışı ve Ayarlar',
    title: 'İnternet olmadan da yanınızda',
    body: "Son yüklenen bilgiler ve mini oyunlar çevrimdışı da açılır; tema ve yazı boyutunu Ayarlar'dan değiştirebilirsiniz.",
  },
];

export default function OnboardingScreen({ onDone }) {
  const { isDark, scaleFont } = useTheme();
  const tone = isDark ? DARK : LIGHT;

  const scrollRef = useRef(null);
  const indexRef = useRef(0);
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [stage, setStage] = useState({ width: 0, height: 0 });
  const [reduceMotion, setReduceMotion] = useState(false);

  const scrollX = useRef(new Animated.Value(0)).current;
  const intro = useRef(new Animated.Value(0)).current;

  const pageWidth = Math.max(stage.width, 1);
  const pageWidthRef = useRef(pageWidth);
  pageWidthRef.current = pageWidth;
  const last = index === SLIDES.length - 1;

  // Açılışta içeriği kısa ve yumuşak bir solma + yukarı kayma ile getir
  useEffect(() => {
    Animated.timing(intro, {
      toValue: 1,
      duration: 380,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE,
    }).start();
  }, [intro]);

  // Sistemde "Hareketi azalt" açıksa düğme geçişlerini animasyonsuz yap
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReduceMotion);
    return () => {
      active = false;
      sub?.remove?.();
    };
  }, []);

  // Pencere/sahne genişliği değişince (döndürme, tarayıcı boyutu) mevcut slaytta kal
  useEffect(() => {
    if (stage.width > 0) {
      scrollRef.current?.scrollTo({ x: indexRef.current * stage.width, animated: false });
    }
  }, [stage.width]);

  function goTo(next) {
    const clamped = Math.min(SLIDES.length - 1, Math.max(0, next));
    indexRef.current = clamped;
    setIndex(clamped);
    scrollRef.current?.scrollTo({ x: clamped * pageWidth, animated: !reduceMotion });
  }

  // Kaydırma konumundan aktif slaytı hesapla (parmakla kaydırma ve web)
  function syncIndex(event) {
    const next = Math.round(event.nativeEvent.contentOffset.x / pageWidthRef.current);
    if (next === indexRef.current || next < 0 || next >= SLIDES.length) return;
    indexRef.current = next;
    setIndex(next);
  }

  // Olay işleyicisi bir kez oluşturulur; yerel sürücü bağlantısı her çizimde yenilenmez
  const onScroll = useRef(
    Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
      useNativeDriver: USE_NATIVE,
      listener: (event) => syncIndexRef.current(event),
    }),
  ).current;
  const syncIndexRef = useRef(syncIndex);
  syncIndexRef.current = syncIndex;

  async function finish() {
    if (saving) return;
    setSaving(true);
    try {
      await AsyncStorage.setItem(SEEN_KEY, 'true');
    } catch {}
    onDone();
  }

  // Yazı boyutuna göre metin bloğu için yer ayır; kalan alan çizime kalır
  const titleSize = scaleFont(stage.height < 460 ? 22 : 26);
  const bodySize = scaleFont(15);
  // En uzun açıklama dar ekranda ya da büyük yazıda 4-5 satıra çıkar; satır sayısını tahmin et
  const bodyLines = Math.max(3, Math.ceil((115 * bodySize * 0.52) / Math.max(stage.width - 48, 200)));
  const textReserve = titleSize * 2.6 + bodySize * 1.5 * bodyLines + scaleFont(13) + 96;
  const artHeight = Math.min(300, Math.max(0, stage.height - textReserve));
  const showArt = artHeight >= 130;

  const introStyle = {
    opacity: intro,
    transform: [{ translateY: intro.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
  };

  return (
    <View style={[styles.root, { backgroundColor: tone.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} animated />
      <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.safe}>
        <Animated.View style={[styles.column, introStyle]}>
          {/* Üst satır: ilerleme göstergesi + Geç */}
          <View style={styles.topRow}>
            <View
              style={styles.progress}
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={`Adım ${index + 1} / ${SLIDES.length}`}
            >
              {SLIDES.map((slide, i) => (
                <View key={slide.id} style={[styles.segment, { backgroundColor: tone.muted }]}>
                  <Animated.View
                    style={[
                      styles.segmentFill,
                      {
                        backgroundColor: tone.fill,
                        transform: [
                          {
                            translateX: scrollX.interpolate({
                              inputRange: [(i - 1) * pageWidth, i * pageWidth],
                              outputRange: [-SEGMENT, 0],
                              extrapolate: 'clamp',
                            }),
                          },
                        ],
                      },
                    ]}
                  />
                </View>
              ))}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tanıtımı geç"
              onPress={finish}
              hitSlop={6}
              disabled={last}
              accessibilityElementsHidden={last}
              importantForAccessibility={last ? 'no-hide-descendants' : 'auto'}
              style={({ pressed }) => [styles.skip, { opacity: last ? 0 : pressed ? 0.55 : 1 }]}
            >
              <Text style={[styles.skipLabel, { color: tone.skip, fontSize: scaleFont(15) }]}>Geç</Text>
            </Pressable>
          </View>

          {/* Slaytlar */}
          <View
            style={styles.stage}
            onLayout={(e) => {
              const { width, height } = e.nativeEvent.layout;
              setStage((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
            }}
          >
            {stage.width > 0 ? (
              <Animated.ScrollView
                ref={scrollRef}
                horizontal
                pagingEnabled
                bounces={false}
                showsHorizontalScrollIndicator={false}
                onScroll={onScroll}
                scrollEventThrottle={16}
                style={styles.scroller}
              >
                {SLIDES.map((slide, i) => {
                  const range = [(i - 1) * pageWidth, i * pageWidth, (i + 1) * pageWidth];
                  const fade = scrollX.interpolate({ inputRange: range, outputRange: [0, 1, 0], extrapolate: 'clamp' });
                  const artShift = scrollX.interpolate({ inputRange: range, outputRange: [24, 0, -24], extrapolate: 'clamp' });
                  const textShift = scrollX.interpolate({ inputRange: range, outputRange: [48, 0, -48], extrapolate: 'clamp' });

                  return (
                    <View
                      key={slide.id}
                      style={[styles.slide, { width: stage.width, height: stage.height }]}
                      accessibilityElementsHidden={i !== index}
                      importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}
                    >
                      {showArt ? (
                        <Animated.View style={[styles.art, { opacity: fade, transform: [{ translateX: artShift }] }]}>
                          <OnboardingMockup slideId={slide.id} height={artHeight} />
                        </Animated.View>
                      ) : null}

                      <Animated.View style={[styles.copy, { opacity: fade, transform: [{ translateX: textShift }] }]}>
                        <View style={styles.eyebrowRow}>
                          <View style={styles.eyebrowBar} />
                          <Text style={[styles.eyebrow, { color: tone.eyebrow, fontSize: scaleFont(13) }]}>
                            {slide.tag}
                          </Text>
                        </View>
                        <Text
                          accessibilityRole="header"
                          style={[
                            styles.title,
                            { color: tone.title, fontSize: titleSize, lineHeight: Math.round(titleSize * 1.25) },
                          ]}
                        >
                          {slide.title}
                        </Text>
                        <Text
                          style={[
                            styles.body,
                            { color: tone.body, fontSize: bodySize, lineHeight: Math.round(bodySize * 1.5) },
                          ]}
                        >
                          {slide.body}
                        </Text>
                      </Animated.View>
                    </View>
                  );
                })}
              </Animated.ScrollView>
            ) : null}
          </View>

          {/* Alt satır: geri + birincil düğme */}
          <View style={styles.footer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Önceki slayt"
              disabled={index === 0}
              onPress={() => goTo(index - 1)}
              style={({ pressed }) => [
                styles.back,
                { borderColor: tone.ghostBorder, opacity: index === 0 ? 0 : pressed ? 0.6 : 1 },
              ]}
            >
              <Ionicons name="chevron-back" size={20} color={tone.ghostIcon} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={last ? 'Başla' : 'Devam'}
              disabled={saving}
              onPress={() => (last ? finish() : goTo(index + 1))}
              style={({ pressed }) => [
                styles.primary,
                { backgroundColor: tone.buttonBg, transform: [{ scale: pressed ? 0.98 : 1 }], opacity: pressed ? 0.92 : 1 },
              ]}
            >
              <Text style={[styles.primaryLabel, { color: tone.buttonText, fontSize: scaleFont(16) }]}>
                {last ? 'Başla' : 'Devam'}
              </Text>
              <Ionicons name={last ? 'checkmark' : 'arrow-forward'} size={18} color={tone.buttonText} />
            </Pressable>
          </View>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1, minHeight: 0, alignItems: 'center' },
  column: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    maxWidth: MAX_WIDTH,
    paddingTop: 8,
    paddingBottom: 16,
  },
  topRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  progress: { flexDirection: 'row', alignItems: 'center', gap: SEGMENT_GAP },
  segment: { width: SEGMENT, height: 4, borderRadius: 2, overflow: 'hidden' },
  segmentFill: { width: SEGMENT, height: 4, borderRadius: 2 },
  skip: { minWidth: 44, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' },
  skipLabel: { fontWeight: '600', letterSpacing: 0.2 },
  stage: { flex: 1, minHeight: 0 },
  scroller: { flex: 1 },
  slide: { paddingHorizontal: 24, paddingTop: 16, justifyContent: 'center', gap: 28 },
  art: { width: '100%' },
  copy: { gap: 10 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eyebrowBar: { width: 18, height: 2, borderRadius: 1, backgroundColor: GOLD_DEEP },
  eyebrow: { fontWeight: '600', letterSpacing: 0.4 },
  title: { fontWeight: '700', letterSpacing: -0.3 },
  body: { fontWeight: '400' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  back: {
    width: 52,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    flex: 1,
    minHeight: 52,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryLabel: { fontWeight: '700', letterSpacing: 0.2 },
});
