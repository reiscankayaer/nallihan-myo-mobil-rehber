/*
================================================================================
DOSYA: mobile/src/features/onboarding/OnboardingScreen.jsx
NE YAPAR?
  İlk açılışta (ve Ayarlar > "Tanıtım turunu izle" ile) gösterilen 4 sayfalık
  tanıtım ekranıdır.

  Düzen:
    - Üst: gece laciverti alan. Arkasında yavaşça dönen ince altın halkalar ve
      merkezden açılıp sönen dalga halkaları vardır. Alt kenarı altın çizgili
      yumuşak bir kavisle biter. Sağ üstte "Atla".
    - Lacivert alanın içinde, uygulamanın gerçek ekran görüntüleri altın
      çerçeveli, hafif eğik telefonlar olarak durur (assets/onboarding).
    - Alt: başlık, tek kısa açıklama, kayan altın sayfa göstergesi ve
      "Devam Et" / son sayfada "Başlayalım" düğmesi.

ANİMASYON:
  React Native'in kendi Animated API'si kullanılır. Kaydırma konumu tek bir
  değere (scrollX) bağlanır; telefonlar derinliklerine göre farklı hızda kayar
  ve hafifçe döner (paralaks), yazılar solarak geçer, sayfa göstergesindeki
  altın hap noktalar arasında kayar. Halkalar sürekli ve çok yavaş döner.
  "Hareketi azalt" açıksa sürekli animasyonlar çalışmaz, düğme geçişleri
  animasyonsuz olur.

SÖZLEŞME:
  - onDone(): Tanıtım bitince ya da "Atla" ile çağrılır.
  - Önce AsyncStorage'a nmyo_onboarding_seen = 'true' yazılır (kök düzen
    _layout.js bu anahtarı okuyarak tanıtımı bir daha göstermez).
================================================================================
*/

import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { useTheme } from '../../shared/context/ThemeContext';

const SEEN_KEY = 'nmyo_onboarding_seen';
const USE_NATIVE = Platform.OS !== 'web';
const MAX_WIDTH = 480;

// Ekran görüntülerinin en/boy oranı (390 × 844)
const SHOT_RATIO = 390 / 844;

const NAVY = '#0E1C3D';
const NAVY_SOFT = '#1D3466';
const GOLD = '#D9B95A';
const RING = 'rgba(223,200,138,0.26)';
const RING_FAINT = 'rgba(223,200,138,0.14)';

const SHOTS = {
  homeNews: require('../../../assets/onboarding/home-news.jpg'),
  homeTop: require('../../../assets/onboarding/home-top.jpg'),
  cityTransport: require('../../../assets/onboarding/city-transport.jpg'),
  citySocial: require('../../../assets/onboarding/city-social.jpg'),
  cityTourism: require('../../../assets/onboarding/city-tourism.jpg'),
  dorms: require('../../../assets/onboarding/dorms.jpg'),
  menu: require('../../../assets/onboarding/menu.jpg'),
  games: require('../../../assets/onboarding/games.jpg'),
  settings: require('../../../assets/onboarding/settings.jpg'),
};

/*
  Her telefon: x / y sayfa genişliği ve telefon alanı yüksekliğine göre merkezden
  kayma, rot derece, size temel boyuta oran, depth kaydırmadaki paralaks gücü.
  Dizideki sıra çizim sırasıdır: sonuncusu en öndedir.
*/
const SLIDES = [
  {
    id: 'campus',
    title: 'Kampüs Cebinde',
    body: 'Duyurular, haberler ve günün yemek menüsü her an yanında.',
    phones: [
      { src: SHOTS.homeTop, x: 0.2, y: 0.05, rot: 5, size: 0.86, depth: 0.55 },
      { src: SHOTS.homeNews, x: -0.14, y: 0, rot: -1, size: 1, depth: 1 },
    ],
  },
  {
    id: 'city',
    title: 'Şehir ve Ulaşım',
    body: 'EGO 677 sefer saatleri, kafeler ve Nallıhan rehberi tek dokunuşla.',
    phones: [
      { src: SHOTS.cityTourism, x: -0.29, y: 0.05, rot: -6, size: 0.8, depth: 0.6 },
      { src: SHOTS.citySocial, x: 0.29, y: 0.05, rot: 6, size: 0.8, depth: 0.6 },
      { src: SHOTS.cityTransport, x: 0, y: 0, rot: 0, size: 1, depth: 1 },
    ],
  },
  {
    id: 'dorms',
    title: 'Yurtlar ve Akademik',
    body: 'KYK yurtları, OBS erişimi ve QR ders yoklaması bir arada.',
    phones: [
      { src: SHOTS.menu, x: 0.19, y: -0.02, rot: 4, size: 0.94, depth: 0.6 },
      { src: SHOTS.dorms, x: -0.17, y: 0.03, rot: -4, size: 0.94, depth: 1 },
    ],
  },
  {
    id: 'games',
    title: 'Çevrimdışı Oyunlar',
    body: 'İnternetsiz mini oyunlarla mola ver, karanlık modla deneyimini özelleştir.',
    phones: [
      { src: SHOTS.settings, x: -0.2, y: 0.05, rot: -7, size: 0.84, depth: 0.6 },
      { src: SHOTS.games, x: 0.14, y: -0.01, rot: 1, size: 1, depth: 1 },
    ],
  },
];

// Halkalar: kare tuvalin (0-1) içinde merkez ve yarıçap. Merkezleri kaydırılmış
// olduğu için dönerken yaylar ekranda süzülür.
const RINGS_A = [
  { cx: 0.3, cy: 0.62, r: 0.26 },
  { cx: 0.72, cy: 0.34, r: 0.22 },
  { cx: 0.56, cy: 0.8, r: 0.34 },
  { cx: 0.16, cy: 0.28, r: 0.2 },
];
const RINGS_B = [
  { cx: 0.5, cy: 0.5, r: 0.36, dotted: true },
  { cx: 0.82, cy: 0.7, r: 0.28 },
  { cx: 0.4, cy: 0.18, r: 0.3 },
];

const DOT = 7;
const DOT_STEP = 18;
const PILL = 20;

const STAR_PATH =
  'M7 0C7.6 4.6 9.4 6.4 14 7C9.4 7.6 7.6 9.4 7 14C6.4 9.4 4.6 7.6 0 7C4.6 6.4 6.4 4.6 7 0Z';

function useLoop(enabled, duration, { delay = 0, easing = Easing.linear } = {}) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!enabled) {
      value.setValue(0);
      return undefined;
    }
    let loop;
    const timer = setTimeout(() => {
      loop = Animated.loop(
        Animated.timing(value, { toValue: 1, duration, easing, useNativeDriver: USE_NATIVE }),
      );
      loop.start();
    }, delay);
    return () => {
      clearTimeout(timer);
      loop?.stop();
    };
  }, [enabled, duration, delay, easing, value]);
  return value;
}

function RingLayer({ size, left, top, rings, spin, reverse, drift }) {
  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: reverse ? ['360deg', '0deg'] : ['0deg', '360deg'],
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', width: size, height: size, left, top, transform: [{ rotate: drift }] }}
    >
      <Animated.View style={{ width: size, height: size, transform: [{ rotate }] }}>
        <Svg width={size} height={size}>
          {rings.map((ring, i) => (
            <Circle
              key={i}
              cx={ring.cx * size}
              cy={ring.cy * size}
              r={ring.r * size}
              stroke={ring.dotted ? RING : i % 2 ? RING_FAINT : RING}
              strokeWidth={ring.dotted ? 1.6 : 1}
              strokeDasharray={ring.dotted ? '1.5 11' : undefined}
              strokeLinecap="round"
              fill="none"
            />
          ))}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

function Ripple({ progress, size, cx, cy }) {
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        left: cx - size / 2,
        top: cy - size / 2,
        borderRadius: size / 2,
        borderWidth: 1,
        borderColor: 'rgba(223,200,138,0.55)',
        opacity: progress.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.5, 0] }),
        transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.3] }) }],
      }}
    />
  );
}

function Sparkle({ twinkle, x, y, size, phase }) {
  const opacity = twinkle.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: phase ? [0.85, 0.2, 0.85] : [0.2, 0.85, 0.2],
  });
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: x, top: y, opacity }}>
      <Svg width={size} height={size} viewBox="0 0 14 14">
        <Path d={STAR_PATH} fill="#E9D49A" />
      </Svg>
    </Animated.View>
  );
}

// Telefon çerçevesinin ölçüleri (dış yükseklik ekran görüntüsü oranından gelir)
function frameMetrics(width) {
  const border = 2.5;
  const pad = Math.max(3, Math.round(width * 0.03));
  const innerW = width - 2 * (pad + border);
  const innerH = innerW / SHOT_RATIO;
  return { border, pad, innerW, innerH, height: innerH + 2 * (pad + border), radius: Math.round(width * 0.14) };
}

function PhoneFrame({ source, width }) {
  const { border, pad, innerW, innerH, height, radius } = frameMetrics(width);
  return (
    <View
      style={[
        styles.phone,
        {
          width,
          height,
          padding: pad,
          borderWidth: border,
          borderRadius: radius,
        },
      ]}
    >
      <Image
        source={source}
        resizeMode="cover"
        style={{ width: innerW, height: innerH, borderRadius: radius - pad - 1 }}
      />
    </View>
  );
}

export default function OnboardingScreen({ onDone }) {
  const { isDark, scaleFont } = useTheme();
  const insets = useSafeAreaInsets();

  const scrollRef = useRef(null);
  const indexRef = useRef(0);
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [screen, setScreen] = useState({ width: 0, height: 0 });
  const [reduceMotion, setReduceMotion] = useState(false);

  const scrollX = useRef(new Animated.Value(0)).current;
  const intro = useRef(new Animated.Value(0)).current;

  const motion = !reduceMotion && screen.width > 0;
  const spinA = useLoop(motion, 90000);
  const spinB = useLoop(motion, 140000);
  const rippleA = useLoop(motion, 5600, { easing: Easing.out(Easing.quad) });
  const rippleB = useLoop(motion, 5600, { delay: 2800, easing: Easing.out(Easing.quad) });
  const twinkle = useLoop(motion, 3200, { easing: Easing.inOut(Easing.sin) });

  const W = screen.width;
  const H = screen.height;
  const pageW = Math.max(Math.min(W, MAX_WIDTH), 1);
  const pageWRef = useRef(pageW);
  pageWRef.current = pageW;
  const last = index === SLIDES.length - 1;

  // Ölçüler: alt blok (başlık + açıklama + gösterge + düğme) için yer ayır, kalan lacivert alana kalır
  const titleSize = scaleFont(H && H < 700 ? 26 : 30);
  const bodySize = scaleFont(H && H < 700 ? 15 : 16.5);
  const titleLine = Math.round(titleSize * 1.2);
  const bodyLine = Math.round(bodySize * 1.45);
  const bodyLines = Math.max(2, Math.ceil((76 * bodySize * 0.52) / Math.max(pageW - 56, 200)));
  const footerH = 14 + DOT + 22 + 56 + Math.max(insets.bottom, 12) + 10;
  const textH = titleLine + 10 + bodyLine * bodyLines;
  const bulge = Math.round(Math.min(W, 520) * 0.085);
  const bandH = Math.max(260, H - footerH - textH - bulge - 34);
  const curveMid = bandH + bulge;

  const phoneTop = insets.top + 54;
  const phoneAreaH = Math.max(160, curveMid - phoneTop - 4);
  const phoneW = Math.min(pageW * 0.44, phoneAreaH * 0.9 * SHOT_RATIO);
  const ringSize = Math.max(W, curveMid) * 1.5;
  const ringCy = curveMid * 0.48;

  // Açılışta telefonları ve yazıları yumuşakça getir
  useEffect(() => {
    if (!W) return;
    Animated.timing(intro, {
      toValue: 1,
      duration: 700,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE,
    }).start();
  }, [intro, W]);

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

  // Ekran genişliği değişince (döndürme, tarayıcı boyutu) mevcut sayfada kal
  useEffect(() => {
    if (pageW > 1) scrollRef.current?.scrollTo({ x: indexRef.current * pageW, animated: false });
  }, [pageW]);

  function goTo(next) {
    const clamped = Math.min(SLIDES.length - 1, Math.max(0, next));
    indexRef.current = clamped;
    setIndex(clamped);
    scrollRef.current?.scrollTo({ x: clamped * pageW, animated: !reduceMotion });
  }

  function syncIndex(event) {
    const next = Math.round(event.nativeEvent.contentOffset.x / pageWRef.current);
    if (next === indexRef.current || next < 0 || next >= SLIDES.length) return;
    indexRef.current = next;
    setIndex(next);
  }
  const syncIndexRef = useRef(syncIndex);
  syncIndexRef.current = syncIndex;

  const onScroll = useRef(
    Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
      useNativeDriver: USE_NATIVE,
      listener: (event) => syncIndexRef.current(event),
    }),
  ).current;

  async function finish() {
    if (saving) return;
    setSaving(true);
    try {
      await AsyncStorage.setItem(SEEN_KEY, 'true');
    } catch {}
    onDone();
  }

  const tone = isDark
    ? { bg: '#0A1428', title: '#F8FAFC', body: '#A8B3C7', dot: '#2A3A5C', button: '#DFC88A', buttonText: NAVY }
    : { bg: '#FFFFFF', title: NAVY, body: '#64748B', dot: '#D5DCE6', button: NAVY, buttonText: '#FFFFFF' };
  const finalButton = { bg: '#D4AF37', text: NAVY };

  const lastX = (SLIDES.length - 1) * pageW;
  const drift = scrollX.interpolate({
    inputRange: [0, Math.max(lastX, 1)],
    outputRange: ['0deg', '28deg'],
    extrapolate: 'clamp',
  });
  const driftBack = scrollX.interpolate({
    inputRange: [0, Math.max(lastX, 1)],
    outputRange: ['0deg', '-18deg'],
    extrapolate: 'clamp',
  });
  const pillX = scrollX.interpolate({
    inputRange: SLIDES.map((_, i) => i * pageW),
    outputRange: SLIDES.map((_, i) => i * DOT_STEP),
    extrapolate: 'clamp',
  });

  const sideGutter = Math.max(0, (W - pageW) / 2);
  const curvePath = `M0 ${bandH} Q${W / 2} ${bandH + bulge * 2} ${W} ${bandH}`;

  return (
    <View
      style={[styles.root, { backgroundColor: tone.bg }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setScreen((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
      }}
    >
      <StatusBar style="light" animated />

      {W > 0 ? (
        <>
          {/* Lacivert alan + hareketli halkalar */}
          <View pointerEvents="none" style={[styles.band, { height: curveMid + 6 }]}>
            <View style={[StyleSheet.absoluteFill, { backgroundColor: NAVY }]} />
            {/* Telefonların arkasında yumuşak, kenarsız bir ışık */}
            <Svg width={W} height={curveMid + 6} style={StyleSheet.absoluteFill}>
              <Defs>
                <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={NAVY_SOFT} stopOpacity="1" />
                  <Stop offset="1" stopColor={NAVY_SOFT} stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Circle cx={W / 2} cy={phoneTop + phoneAreaH * 0.45} r={Math.max(pageW, phoneAreaH) * 0.62} fill="url(#glow)" />
            </Svg>
            <RingLayer
              size={ringSize}
              left={W / 2 - ringSize / 2}
              top={ringCy - ringSize / 2}
              rings={RINGS_A}
              spin={spinA}
              drift={drift}
            />
            <RingLayer
              size={ringSize * 0.82}
              left={W / 2 - (ringSize * 0.82) / 2}
              top={ringCy - (ringSize * 0.82) / 2}
              rings={RINGS_B}
              spin={spinB}
              reverse
              drift={driftBack}
            />
            {motion ? (
              <>
                <Ripple progress={rippleA} size={pageW * 0.95} cx={W / 2} cy={phoneTop + phoneAreaH / 2} />
                <Ripple progress={rippleB} size={pageW * 0.95} cx={W / 2} cy={phoneTop + phoneAreaH / 2} />
              </>
            ) : null}
            <Sparkle twinkle={twinkle} x={sideGutter + pageW * 0.08} y={phoneTop + phoneAreaH * 0.12} size={13} />
            <Sparkle twinkle={twinkle} x={sideGutter + pageW * 0.86} y={phoneTop + phoneAreaH * 0.78} size={9} phase />

            {/* Alt kavis: altındaki alanı zemin rengiyle kapat, kenara altın çizgi çek */}
            <Svg width={W} height={curveMid + 6} style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id="goldEdge" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#B8902F" />
                  <Stop offset="0.5" stopColor="#EBD28A" />
                  <Stop offset="1" stopColor="#B8902F" />
                </LinearGradient>
              </Defs>
              <Path d={`${curvePath} L${W} ${curveMid + 6} L0 ${curveMid + 6} Z`} fill={tone.bg} />
              <Path d={curvePath} stroke="url(#goldEdge)" strokeWidth={3} fill="none" />
            </Svg>
          </View>

          {/* Sayfalar */}
          <View style={[styles.column, { width: pageW, left: sideGutter, bottom: footerH }]}>
            <Animated.ScrollView
              ref={scrollRef}
              horizontal
              pagingEnabled
              bounces={false}
              showsHorizontalScrollIndicator={false}
              onScroll={onScroll}
              scrollEventThrottle={16}
              style={styles.flex}
            >
              {SLIDES.map((slide, i) => {
                const range = [(i - 1) * pageW, i * pageW, (i + 1) * pageW];
                // Yazılar yarı yolda neredeyse tamamen sönmüş olsun; iki başlık üst üste binmesin
                const fade = scrollX.interpolate({
                  inputRange: [(i - 0.6) * pageW, i * pageW, (i + 0.6) * pageW],
                  outputRange: [0, 1, 0],
                  extrapolate: 'clamp',
                });
                const textShift = scrollX.interpolate({
                  inputRange: range,
                  outputRange: [pageW * 0.3, 0, -pageW * 0.3],
                  extrapolate: 'clamp',
                });

                return (
                  <View
                    key={slide.id}
                    style={{ width: pageW, height: H - footerH }}
                    accessibilityElementsHidden={i !== index}
                    importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}
                  >
                    <Animated.View
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: phoneTop,
                        height: phoneAreaH,
                        opacity: intro,
                        transform: [{ translateY: intro.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }],
                      }}
                    >
                      {slide.phones.map((phone, p) => {
                        const w = phoneW * phone.size;
                        const h = frameMetrics(w).height;
                        const d = phone.depth;
                        return (
                          <Animated.View
                            key={p}
                            style={{
                              position: 'absolute',
                              left: pageW / 2 + phone.x * pageW - w / 2,
                              top: phoneAreaH / 2 - h / 2 + phone.y * phoneAreaH,
                              opacity: scrollX.interpolate({
                                inputRange: range,
                                outputRange: [0.15, 1, 0.15],
                                extrapolate: 'clamp',
                              }),
                              transform: [
                                {
                                  translateX: scrollX.interpolate({
                                    inputRange: range,
                                    outputRange: [pageW * 0.38 * d, 0, -pageW * 0.38 * d],
                                    extrapolate: 'clamp',
                                  }),
                                },
                                {
                                  rotate: scrollX.interpolate({
                                    inputRange: range,
                                    outputRange: [
                                      `${phone.rot + 9 * d}deg`,
                                      `${phone.rot}deg`,
                                      `${phone.rot - 9 * d}deg`,
                                    ],
                                    extrapolate: 'clamp',
                                  }),
                                },
                                {
                                  scale: scrollX.interpolate({
                                    inputRange: range,
                                    outputRange: [0.86, 1, 0.86],
                                    extrapolate: 'clamp',
                                  }),
                                },
                              ],
                            }}
                          >
                            <PhoneFrame source={phone.src} width={w} />
                          </Animated.View>
                        );
                      })}
                    </Animated.View>

                    <Animated.View
                      style={[
                        styles.copy,
                        {
                          top: curveMid + 26,
                          opacity: Animated.multiply(fade, intro),
                          transform: [{ translateX: textShift }],
                        },
                      ]}
                    >
                      <Text
                        accessibilityRole="header"
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        style={[styles.title, { color: tone.title, fontSize: titleSize, lineHeight: titleLine }]}
                      >
                        {slide.title}
                      </Text>
                      <Text style={[styles.body, { color: tone.body, fontSize: bodySize, lineHeight: bodyLine }]}>
                        {slide.body}
                      </Text>
                    </Animated.View>
                  </View>
                );
              })}
            </Animated.ScrollView>
          </View>

          {/* Atla */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tanıtımı atla"
            onPress={finish}
            hitSlop={8}
            disabled={last}
            accessibilityElementsHidden={last}
            importantForAccessibility={last ? 'no-hide-descendants' : 'auto'}
            style={({ pressed }) => [
              styles.skip,
              { top: insets.top + 6, right: sideGutter + 14, opacity: last ? 0 : pressed ? 0.55 : 1 },
            ]}
          >
            <Text style={[styles.skipLabel, { fontSize: scaleFont(17) }]}>Atla</Text>
          </Pressable>

          {/* Alt: sayfa göstergesi + düğme */}
          <View
            style={[
              styles.footer,
              { width: pageW, left: sideGutter, paddingBottom: Math.max(insets.bottom, 12) + 10 },
            ]}
          >
            <View
              style={[styles.dots, { width: DOT_STEP * (SLIDES.length - 1) + DOT }]}
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={`Sayfa ${index + 1} / ${SLIDES.length}`}
            >
              {SLIDES.map((slide, i) => (
                <View key={slide.id} style={[styles.dot, { left: i * DOT_STEP, backgroundColor: tone.dot }]} />
              ))}
              <Animated.View style={[styles.pill, { transform: [{ translateX: pillX }] }]} />
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={last ? 'Başlayalım' : 'Devam et'}
              disabled={saving}
              onPress={() => (last ? finish() : goTo(index + 1))}
              style={({ pressed }) => [
                styles.button,
                {
                  backgroundColor: last ? finalButton.bg : tone.button,
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                  opacity: pressed ? 0.94 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.buttonLabel,
                  { color: last ? finalButton.text : tone.buttonText, fontSize: scaleFont(17) },
                ]}
              >
                {last ? 'Başlayalım' : 'Devam Et'}
              </Text>
            </Pressable>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  flex: { flex: 1 },
  band: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' },
  column: { position: 'absolute', top: 0 },
  phone: {
    backgroundColor: '#FFFFFF',
    borderColor: GOLD,
    overflow: 'hidden',
    shadowColor: '#000814',
    shadowOpacity: 0.4,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  copy: { position: 'absolute', left: 28, right: 28, alignItems: 'center', gap: 10 },
  title: { fontWeight: '800', letterSpacing: -0.6, textAlign: 'center' },
  body: { fontWeight: '400', textAlign: 'center' },
  skip: { position: 'absolute', minWidth: 48, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' },
  skipLabel: { color: '#DFC88A', fontWeight: '600', letterSpacing: 0.2 },
  footer: { position: 'absolute', bottom: 0, paddingHorizontal: 24, alignItems: 'center', gap: 22 },
  dots: { height: DOT, marginTop: 14 },
  dot: { position: 'absolute', top: 0, width: DOT, height: DOT, borderRadius: DOT / 2 },
  pill: {
    position: 'absolute',
    top: 0,
    left: DOT / 2 - PILL / 2,
    width: PILL,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: '#D4AF37',
  },
  button: {
    alignSelf: 'stretch',
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLabel: { fontWeight: '700', letterSpacing: 0.2 },
});
