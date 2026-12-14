import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from '@expo/vector-icons/Ionicons';
import OnboardingMockup from './OnboardingMockup';

const NAVY = '#0B1633';
const GOLD = '#DFB967';
const INK = '#F8FAFC';
const SEEN_KEY = 'nmyo_onboarding_seen';
const USE_NATIVE = Platform.OS !== 'web';

const SLIDES = [
  {
    id: 'campus',
    step: '1 / 4',
    tag: 'Üniversitemiz',
    title: 'Kampüs Tek Ekranda',
    body: 'Tanıtım videosuna dokunup büyüt; altındaki kısayollarla OBS, bölümler ve duyurulara tek tıkla ulaş.',
    callouts: [
      { icon: 'expand-outline', title: 'Videoya Dokun', desc: 'Tam ekran kampüs tanıtımı açılır' },
      { icon: 'school-outline', title: 'Kısayol Kutuları', desc: 'OBS, bölümler ve anlık duyurular' },
    ],
  },
  {
    id: 'dining',
    step: '2 / 4',
    tag: 'Yemekhane & Yurtlar',
    title: 'Günün Menüsü ve Barınma',
    body: 'Her günün yemeğini ve öğrenci ücretini gör; yurt kartlarından tek tuşla ara veya yol tarifi al.',
    callouts: [
      { icon: 'restaurant-outline', title: 'Aylık Menü', desc: 'Gün gün yemek ve güncel fiyatlar' },
      { icon: 'call-outline', title: 'Yurt Kartları', desc: 'Tek dokunuşla arama ve harita' },
    ],
  },
  {
    id: 'city',
    step: '3 / 4',
    tag: 'Şehrimiz & Ulaşım',
    title: 'Otobüs Saatleri ve Nallıhan',
    body: 'EGO 677 ve ÖTA 577-3 saatlerini takip et; Nallıhan gezilecek yerlerini haritada anında aç.',
    callouts: [
      { icon: 'bus-outline', title: 'Canlı Saatler', desc: 'EGO 677 & ÖTA 577-3 seferleri' },
      { icon: 'navigate-outline', title: 'Haritada Aç', desc: 'Kuş Cenneti ve tarihi rotalar' },
    ],
  },
  {
    id: 'offline',
    step: '4 / 4',
    tag: 'Çevrimdışı & Ayarlar',
    title: 'İnternetsiz de Yanında',
    body: 'İnternetin yokken bile kayıtlı menü ve sefer saatleri açılır; temayı ve yazı boyutunu ayarlayabilirsin.',
    callouts: [
      { icon: 'cloud-done-outline', title: 'Akıllı Önbellek', desc: 'Çevrimdışı menü ve saat erişimi' },
      { icon: 'contrast-outline', title: 'Kişisel Görünüm', desc: 'Koyu/açık tema ve yazı boyutu' },
    ],
  },
];

export default function OnboardingScreen({ onDone }) {
  const { width, height } = useWindowDimensions();
  const scrollRef = useRef(null);
  const indexRef = useRef(0);
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [frameHeight, setFrameHeight] = useState(Math.max(300, height - 160));

  const enterAnim = useRef(new Animated.Value(1)).current;
  const calloutAnim = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  const compact = frameHeight < 430 || height < 640;
  const last = index === SLIDES.length - 1;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1050, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
        Animated.timing(pulse, { toValue: 0, duration: 1050, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  useEffect(() => {
    enterAnim.setValue(0);
    calloutAnim.setValue(0);
    Animated.parallel([
      Animated.timing(enterAnim, { toValue: 1, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
      Animated.spring(calloutAnim, { toValue: 1, delay: 90, friction: 7, tension: 75, useNativeDriver: USE_NATIVE }),
    ]).start();
  }, [index, enterAnim, calloutAnim]);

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
    try { await AsyncStorage.setItem(SEEN_KEY, 'true'); } catch {}
    onDone();
  }

  return (
    <LinearGradient colors={['#071024', '#0F2044', '#162C5B']} style={styles.gradient}>
      <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.screen}>
        <View style={styles.topRow}>
          <View style={styles.stepPill}>
            <Text style={styles.stepText}>{SLIDES[index].step} • {SLIDES[index].tag}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Tanıtımı geç" onPress={finish} style={styles.skip}>
            <Text style={styles.skipLabel}>Geç</Text>
          </Pressable>
        </View>

        <View style={styles.stage} onLayout={(e) => setFrameHeight(e.nativeEvent.layout.height)}>
          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            bounces={false}
            showsHorizontalScrollIndicator={false}
            onScroll={onScroll}
            scrollEventThrottle={16}
            style={{ width, height: frameHeight }}
          >
            {SLIDES.map((slide, sIdx) => {
              const current = sIdx === index;
              return (
                <View key={slide.id} style={[styles.slide, { width, height: frameHeight }, compact && styles.slideCompact]}>
                  <Animated.View
                    style={[
                      styles.visual,
                      current && {
                        opacity: enterAnim,
                        transform: [{ translateY: enterAnim.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
                      },
                    ]}
                  >
                    <OnboardingMockup slideId={slide.id} pulse={pulse} compact={compact} />

                    <Animated.View
                      style={[
                        styles.callouts,
                        current && {
                          opacity: calloutAnim,
                          transform: [{ translateY: calloutAnim.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
                        },
                      ]}
                    >
                      {slide.callouts.map((c) => (
                        <View key={c.title} style={[styles.callout, compact && styles.calloutCompact]}>
                          <Ionicons name="arrow-forward-circle" size={16} color={GOLD} />
                          <View style={styles.calloutBody}>
                            <View style={styles.calloutHead}>
                              <Ionicons name={c.icon} size={12} color={GOLD} />
                              <Text style={styles.calloutTitle}>{c.title}</Text>
                            </View>
                            <Text style={styles.calloutDesc}>{c.desc}</Text>
                          </View>
                        </View>
                      ))}
                    </Animated.View>
                  </Animated.View>

                  <View style={styles.copy}>
                    <Text style={[styles.title, compact && styles.titleCompact]}>{slide.title}</Text>
                    <Text style={[styles.body, compact && styles.bodyCompact]}>{slide.body}</Text>
                  </View>
                </View>
              );
            })}
          </ScrollView>
        </View>

        <View style={[styles.footer, compact && styles.footerCompact]}>
          <View style={styles.pager}>
            <Pressable disabled={index === 0} onPress={() => goTo(index - 1)} style={styles.arrow}>
              <Ionicons name="chevron-back" size={22} color={index === 0 ? 'rgba(248,250,252,0.3)' : GOLD} />
            </Pressable>
            <View style={styles.dots}>
              {SLIDES.map((s, dot) => (
                <Pressable key={s.id} onPress={() => goTo(dot)} hitSlop={8} style={styles.dotHit}>
                  <View style={[styles.dot, dot === index && styles.dotActive]} />
                </Pressable>
              ))}
            </View>
            <Pressable disabled={last} onPress={() => goTo(index + 1)} style={styles.arrow}>
              <Ionicons name="chevron-forward" size={22} color={last ? 'rgba(248,250,252,0.3)' : GOLD} />
            </Pressable>
          </View>
          <Pressable onPress={() => (last ? finish() : goTo(index + 1))} style={styles.next}>
            <Text style={styles.nextLabel}>{last ? 'Uygulamaya Başla' : 'İleri'}</Text>
            <Ionicons name={last ? 'checkmark-circle' : 'arrow-forward'} size={18} color={NAVY} />
          </Pressable>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  screen: { flex: 1, minHeight: 0, overflow: 'hidden' },
  topRow: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  stepPill: { backgroundColor: 'rgba(223,185,103,0.16)', borderWidth: 1, borderColor: 'rgba(223,185,103,0.4)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3.5 },
  stepText: { color: GOLD, fontSize: 11, fontWeight: '700' },
  skip: { minWidth: 48, minHeight: 36, alignItems: 'flex-end', justifyContent: 'center' },
  skipLabel: { color: GOLD, fontSize: 14, fontWeight: '700' },
  stage: { flex: 1, minHeight: 0 },
  slide: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, gap: 12 },
  slideCompact: { gap: 8, paddingHorizontal: 14 },
  visual: { width: '100%', maxWidth: 350, alignItems: 'center', gap: 8 },
  callouts: { width: '100%', gap: 5 },
  callout: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(10,20,43,0.78)', borderWidth: 1, borderColor: 'rgba(223,185,103,0.35)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  calloutCompact: { paddingVertical: 4.5 },
  calloutBody: { flex: 1, gap: 1 },
  calloutHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  calloutTitle: { color: GOLD, fontSize: 11.5, fontWeight: '800' },
  calloutDesc: { color: 'rgba(248,250,252,0.85)', fontSize: 11 },
  copy: { alignItems: 'center', gap: 4, maxWidth: 350 },
  title: { color: INK, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  titleCompact: { fontSize: 17 },
  body: { color: 'rgba(248,250,252,0.84)', fontSize: 13, lineHeight: 18, textAlign: 'center' },
  bodyCompact: { fontSize: 12, lineHeight: 16.5 },
  footer: { paddingHorizontal: 18, paddingBottom: 10, gap: 6 },
  footerCompact: { paddingBottom: 6, gap: 4 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 38, height: 32, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dotHit: { minWidth: 22, minHeight: 22, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(248,250,252,0.32)' },
  dotActive: { width: 22, backgroundColor: GOLD },
  next: { minHeight: 44, borderRadius: 11, backgroundColor: GOLD, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  nextLabel: { color: NAVY, fontSize: 15, fontWeight: '800' },
});
