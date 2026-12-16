/*
================================================================================
DOSYA: mobile/src/features/onboarding/AnimatedSplash.jsx
NE YAPAR?
  Ankara Üniversitesi kurumsal mühürlü, sade ve akıcı açılış animasyonu (~4,5 sn).
  Arka plan açık, ferah bir mavi geçiştir; altta düşük opaklıkta, vektörel bir
  Anıtkabir silueti yer alır (mührü ve yazıları boğmayacak şekilde).

NOT:
  Web'de Animated, sardığı bileşene `collapsable` özelliği geçirir; SVG <circle>
  bunu DOM'a yazınca React konsol hatası verir. Bu yüzden web'de halka çemberi
  bu özelliği ayıklayan küçük bir sarmalayıcı (RingCircle) ile çizilir.
================================================================================
*/

import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import * as SplashScreen from 'expo-splash-screen';
import {
  Literata_400Regular_Italic,
  Literata_600SemiBold,
  useFonts,
} from '@expo-google-fonts/literata';

const SEAL = require('../../../assets/ankara-muhur.png');

const NAVY = '#1B4A87';
const NAVY_DEEP = '#0C346F';
const GOLD = '#D9AE4E';
const GOLD_TEXT = '#8A6516';

const NATIVE = Platform.OS !== 'web';
const OUT = Easing.bezier(0.2, 0.8, 0.2, 1);
const IN_OUT = Easing.bezier(0.65, 0, 0.25, 1);
const SOFT = Easing.out(Easing.quad);

const RING_R = 97;
const RING_LEN = 2 * Math.PI * RING_R;
// Web'de `collapsable` özelliği <circle> etiketine yazılmasın diye ayıklanır
const RingCircle =
  Platform.OS === 'web'
    ? forwardRef(function RingCircle({ collapsable: _collapsable, ...rest }, ref) {
        return <Circle ref={ref} {...rest} />;
      })
    : Circle;
const AnimatedCircle = Animated.createAnimatedComponent(RingCircle);

// Anıtkabir silueti (400 × 150 birimlik çizim alanı): 8 sütun, sütun aralığı 36
const MONUMENT_COLUMNS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => 67 + i * 36);

const to = (value, toValue, duration, delay = 0, easing = OUT, native = NATIVE) =>
  Animated.timing(value, { toValue, duration, delay, easing, useNativeDriver: native });

function hideNativeSplash() {
  if (Platform.OS === 'web') return;
  try {
    const result = SplashScreen.hide
      ? SplashScreen.hide()
      : SplashScreen.hideAsync && SplashScreen.hideAsync();
    if (result && result.catch) result.catch(() => {});
  } catch {
    // Native splash zaten gizlenmiş olabilir.
  }
}

export default function AnimatedSplash({
  ready = true,
  onFinish,
  title = 'Ankara Üniversitesi',
  subtitle = 'Kurucumuz Atatürk',
  year = '1946',
}) {
  const { width, height } = useWindowDimensions();
  const safeW = width || 390;
  const safeH = height || 844;
  const seal = Math.min(safeW * 0.5, 220);
  const unit = Math.min(safeW, 480) / 100;
  const titleSize = Math.min(6.2 * unit, 30);
  const barW = 28 * unit;
  // Siluet yazıların altında kalır: yükseklik ekranın %16'sını, genişlik %92'sini aşmaz
  const monumentH = Math.min(safeH * 0.16, safeW * 0.92 * 0.375);
  const monumentW = monumentH / 0.375;

  const letters = useMemo(() => Array.from(title), [title]);

  const [fontsLoaded, fontError] = useFonts({
    Literata_600SemiBold,
    Literata_400Regular_Italic,
  });
  const fontsReady = fontsLoaded || !!fontError;

  const [t] = useState(() => ({
    bg: new Animated.Value(0),
    ring: new Animated.Value(0),
    disc: new Animated.Value(0),
    shine: new Animated.Value(0),
    r1: new Animated.Value(0),
    r2: new Animated.Value(0),
    rule: new Animated.Value(0),
    sub: new Animated.Value(0),
    year: new Animated.Value(0),
    bar: new Animated.Value(0),
  }));
  const letterVals = useMemo(() => letters.map(() => new Animated.Value(0)), [letters]);
  const [exit] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(1));

  const [reduceMotion, setReduceMotion] = useState(null);
  const [animDone, setAnimDone] = useState(false);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const nativeHidden = useRef(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduceMotion)
      .catch(() => setReduceMotion(false));
  }, []);

  useEffect(() => {
    if (!fontsReady || reduceMotion === null) return undefined;

    if (reduceMotion) {
      Object.values(t).forEach((v) => v.setValue(1));
      letterVals.forEach((v) => v.setValue(1));
      const id = setTimeout(() => setAnimDone(true), 700);
      return () => clearTimeout(id);
    }

    Object.values(t).forEach((v) => v.setValue(0));
    letterVals.forEach((v) => v.setValue(0));

    // SVG strokeDashoffset yalnızca JS sürücüsünü desteklediği için ayrı başlatılır
    const ringAnim = to(t.ring, 1, 1300, 150, IN_OUT, false);
    ringAnim.start();

    const timeline = Animated.parallel([
      to(t.bg, 1, 500, 0, SOFT),
      to(t.disc, 1, 1000, 500),
      to(t.r1, 1, 2100, 900, SOFT),
      to(t.r2, 1, 2100, 1300, SOFT),
      to(t.shine, 1, 950, 1550, Easing.inOut(Easing.ease)),
      ...letterVals.map((v, i) => to(v, 1, 460, 1650 + i * 36, OUT)),
      to(t.rule, 1, 750, 2450),
      to(t.sub, 1, 800, 2750, SOFT),
      to(t.year, 1, 650, 3050, SOFT),
      to(t.bar, 1, 1600, 2900, Easing.bezier(0.5, 0, 0.3, 1)),
    ]);

    timeline.start(({ finished }) => {
      if (finished) setAnimDone(true);
    });
    return () => {
      ringAnim.stop();
      timeline.stop();
    };
  }, [fontsReady, reduceMotion, t, letterVals]);

  useEffect(() => {
    if (!animDone || ready) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        to(pulse, 0.35, 600, 0, Easing.inOut(Easing.ease)),
        to(pulse, 1, 600, 0, Easing.inOut(Easing.ease)),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
      pulse.setValue(1);
    };
  }, [animDone, ready, pulse]);

  useEffect(() => {
    if (!animDone || !ready) return undefined;
    const fade = to(exit, 1, 450, 0, SOFT);
    fade.start(({ finished }) => {
      if (finished && finishRef.current) finishRef.current();
    });
    return () => fade.stop();
  }, [animDone, ready, exit]);

  const onLayout = () => {
    if (nativeHidden.current) return;
    nativeHidden.current = true;
    hideNativeSplash();
  };

  const serif = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' });
  const titleFont = fontsLoaded ? 'Literata_600SemiBold' : serif;
  const subFont = fontsLoaded ? 'Literata_400Regular_Italic' : serif;
  const ringBox = seal * 1.14;

  return (
    <Animated.View
      style={[
        styles.root,
        {
          width: safeW,
          height: safeH,
          opacity: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [{ scale: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }],
        },
      ]}
      onLayout={onLayout}
      accessible
      accessibilityLabel="Ankara Üniversitesi açılış ekranı"
    >
      {/* Arka plan: açık maviden ferah maviye geçiş + yumuşak altın ışıma + Anıtkabir silueti */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: t.bg }]} pointerEvents="none">
        <Svg width={safeW} height={safeH}>
          <Defs>
            <LinearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#F3F8FF" />
              <Stop offset="0.55" stopColor="#E3EEFC" />
              <Stop offset="1" stopColor="#CFE1F8" />
            </LinearGradient>
            <RadialGradient
              id="glow"
              gradientUnits="userSpaceOnUse"
              cx={safeW / 2}
              cy={safeH * 0.42}
              r={safeW * 0.8}
            >
              <Stop offset="0" stopColor={GOLD} stopOpacity="0.14" />
              <Stop offset="1" stopColor={GOLD} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect width={safeW} height={safeH} fill="url(#bg)" />
          <Rect width={safeW} height={safeH} fill="url(#glow)" />
        </Svg>

        {/* Anıtkabir silueti: tek renk, düşük opaklık, yukarı doğru hafifçe yükselerek belirir */}
        <Animated.View
          style={{
            position: 'absolute',
            left: (safeW - monumentW) / 2,
            bottom: safeH * 0.115,
            width: monumentW,
            height: monumentH,
            transform: [{ translateY: t.bg.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
          }}
        >
          <Svg width={monumentW} height={monumentH} viewBox="0 0 400 150">
            <G fill={NAVY} opacity={0.11}>
              {/* Çatı: üst kat, saçak ve kiriş */}
              <Rect x="66" y="18" width="268" height="9" />
              <Rect x="50" y="27" width="300" height="7" />
              <Rect x="58" y="34" width="284" height="14" />
              {/* Sütunların arkasındaki mozole duvarı */}
              <Rect x="81" y="48" width="238" height="60" opacity={0.45} />
              {/* Sütunlar */}
              {MONUMENT_COLUMNS.map((x) => (
                <Rect key={x} x={x} y="48" width="14" height="60" />
              ))}
              {/* Kaide ve merdivenler */}
              <Rect x="54" y="108" width="292" height="8" />
              <Rect x="36" y="116" width="328" height="8" />
              <Rect x="18" y="124" width="364" height="8" />
              <Rect x="0" y="132" width="400" height="8" />
              {/* Zemin çizgisi */}
              <Rect x="0" y="144" width="400" height="2" opacity={0.6} />
            </G>
          </Svg>
        </Animated.View>
      </Animated.View>

      <View
        style={[
          styles.content,
          { width: safeW, height: safeH, paddingBottom: Math.min(safeH * 0.05, 42) },
        ]}
      >
        <View style={{ width: seal, height: seal, marginBottom: 8 * unit }}>
          {/* Yayılan lacivert dalgalar */}
          {[t.r1, t.r2].map((r, i) => (
            <Animated.View
              key={i}
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                {
                  borderWidth: 1,
                  borderColor: NAVY,
                  borderRadius: seal / 2,
                  opacity: r.interpolate({ inputRange: [0, 0.001, 1], outputRange: [0, 0.28, 0] }),
                  transform: [{ scale: r.interpolate({ inputRange: [0, 1], outputRange: [1, 2.4] }) }],
                },
              ]}
            />
          ))}

          {/* Kendini çizen altın halka */}
          <Svg
            width={ringBox}
            height={ringBox}
            viewBox="0 0 200 200"
            style={{
              position: 'absolute',
              left: -seal * 0.07,
              top: -seal * 0.07,
              transform: [{ rotate: '-90deg' }],
            }}
          >
            <AnimatedCircle
              cx="100"
              cy="100"
              r={RING_R}
              fill="none"
              stroke={GOLD}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeDasharray={[RING_LEN, RING_LEN]}
              strokeDashoffset={t.ring.interpolate({ inputRange: [0, 1], outputRange: [RING_LEN, 0] })}
              strokeOpacity={t.ring.interpolate({ inputRange: [0, 0.03, 1], outputRange: [0, 1, 1] })}
            />
          </Svg>

          {/* Mühür + ışık süzmesi */}
          <Animated.View
            style={[
              styles.discShadow,
              {
                borderRadius: seal / 2,
                opacity: t.disc,
                transform: [{ scale: t.disc.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }],
              },
            ]}
          >
            <View style={{ width: seal, height: seal, borderRadius: seal / 2, overflow: 'hidden' }}>
              <Image source={SEAL} style={{ width: seal, height: seal }} resizeMode="contain" />
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  width: seal * 0.6,
                  transform: [
                    {
                      translateX: t.shine.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-seal * 0.7, seal * 1.15],
                      }),
                    },
                    { skewX: '-15deg' },
                  ],
                }}
              >
                <Svg width="100%" height="100%">
                  <Defs>
                    <LinearGradient id="shine" x1="0" y1="0" x2="1" y2="0">
                      <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
                      <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.8" />
                      <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
                    </LinearGradient>
                  </Defs>
                  <Rect width="100%" height="100%" fill="url(#shine)" />
                </Svg>
              </Animated.View>
            </View>
          </Animated.View>
        </View>

        {/* Başlık: harf harf süzülerek giriş */}
        <View style={styles.titleRow}>
          {letters.map((ch, i) => {
            const v = letterVals[i];
            return (
              <Animated.Text
                key={i}
                style={{
                  fontFamily: titleFont,
                  fontSize: titleSize,
                  fontWeight: fontsLoaded ? '600' : '700',
                  color: NAVY_DEEP,
                  opacity: v,
                  transform: [
                    { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
                    { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
                  ],
                }}
              >
                {ch === ' ' ? '\u00A0' : ch}
              </Animated.Text>
            );
          })}
        </View>

        {/* Ortada elmaslı altın ayırıcı çizgi */}
        <View style={[styles.dividerRow, { marginTop: 4 * unit, marginBottom: 3.5 * unit }]}>
          <Animated.View
            style={[
              styles.dividerLine,
              { width: 9 * unit, transform: [{ scaleX: t.rule }] },
            ]}
          />
          <Animated.View
            style={[
              styles.diamond,
              { opacity: t.rule, transform: [{ rotate: '45deg' }, { scale: t.rule }] },
            ]}
          />
          <Animated.View
            style={[
              styles.dividerLine,
              { width: 9 * unit, transform: [{ scaleX: t.rule }] },
            ]}
          />
        </View>

        {/* Alt başlık */}
        <Animated.Text
          style={{
            fontFamily: subFont,
            fontStyle: fontsLoaded ? 'normal' : 'italic',
            fontSize: Math.min(4.1 * unit, 18),
            color: GOLD_TEXT,
            opacity: t.sub,
            transform: [{ translateY: t.sub.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
          }}
        >
          {subtitle}
        </Animated.Text>

        {/* Kuruluş yılı */}
        {year ? (
          <Animated.Text
            style={{
              marginTop: 2.2 * unit,
              fontFamily: titleFont,
              fontSize: Math.min(3.1 * unit, 13),
              color: NAVY,
              letterSpacing: 5,
              opacity: t.year.interpolate({ inputRange: [0, 1], outputRange: [0, 0.78] }),
              transform: [{ translateY: t.year.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
            }}
          >
            {year}
          </Animated.Text>
        ) : null}
      </View>

      {/* İlerleme çubuğu */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.barTrack,
          { width: barW, left: (safeW - barW) / 2, bottom: safeH * 0.08, opacity: t.sub },
        ]}
      >
        <Animated.View
          style={{
            width: barW,
            height: '100%',
            backgroundColor: GOLD,
            opacity: pulse,
            transform: [{ translateX: t.bar.interpolate({ inputRange: [0, 1], outputRange: [-barW, 0] }) }],
          }}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#F3F8FF',
    overflow: 'hidden',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  discShadow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#FFFFFF',
    shadowColor: NAVY,
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dividerLine: {
    height: 1.5,
    backgroundColor: GOLD,
  },
  diamond: {
    width: 6,
    height: 6,
    marginHorizontal: 8,
    backgroundColor: GOLD,
  },
  barTrack: {
    position: 'absolute',
    height: 3,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'rgba(27, 74, 135, 0.12)',
  },
});
