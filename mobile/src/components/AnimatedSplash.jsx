/*
MİMARİ AÇIKLAMA
AnimatedSplash, uygulamanın her açılışında bir kez duran kapağıdır.
Zemin laciverttir. Ortada arma belirir. Altında üniversite adı ve
Kampüs Rehberi vardır. En altta altın çubuk dolar. Süre yaklaşık
iki saniyedir. Bitişte kapak solar ve çağıran ana akışa geçer.
Yazılar veri uydurmaz. Çubuk gerçek indirme yüzdesi değildir.

NEDEN KULLANILDI?
React Native Animated yeterlidir. Reanimated veya Lottie eklenmedi.
opacity ve transform useNativeDriver ile gider. Böylece Expo Go ve
web aynı zaman çizgisini oynatır. Çubuk, soldan sağa kayan bir
dolgu olarak çizilir. Genişlik animasyonu sürücüyle gitmez.
*/
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import AppLogo from './AppLogo';

const NAVY = '#12234A';
const GOLD = '#C0A058';
const INK = '#F8FAFC';
const BAR = 220;

export default function AnimatedSplash({ onFinish }) {
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const logo = useRef(new Animated.Value(0)).current;
  const copy = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(0)).current;
  const cover = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const animation = Animated.sequence([
      Animated.parallel([
        Animated.timing(logo, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(copy, {
          toValue: 1,
          duration: 650,
          delay: 380,
          useNativeDriver: true,
        }),
        Animated.timing(bar, {
          toValue: 1,
          duration: 1600,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(cover, {
        toValue: 0,
        duration: 320,
        useNativeDriver: true,
      }),
    ]);
    animation.start(({ finished }) => {
      if (finished) onFinishRef.current?.();
    });
    return () => animation.stop();
  }, [bar, copy, cover, logo]);

  return (
    <Animated.View style={[styles.cover, { opacity: cover }]} pointerEvents="auto">
      <View style={styles.center}>
        <Animated.View
          style={{
            opacity: logo,
            transform: [
              {
                scale: logo.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.82, 1],
                }),
              },
            ],
          }}
        >
          <AppLogo size={132} />
        </Animated.View>
        <Animated.View style={[styles.copy, { opacity: copy }]}>
          <Text style={styles.university}>Ankara Üniversitesi — Nallıhan MYO</Text>
          <Text style={styles.guide}>Kampüs Rehberi</Text>
        </Animated.View>
      </View>
      <Animated.View style={[styles.footer, { opacity: copy }]}>
        <View style={styles.track}>
          <Animated.View
            style={[
              styles.fill,
              {
                transform: [
                  {
                    translateX: bar.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-BAR, 0],
                    }),
                  },
                ],
              },
            ]}
          />
        </View>
        <Text style={styles.status}>Veriler hazırlanıyor...</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: NAVY,
    zIndex: 20,
    justifyContent: 'space-between',
    paddingTop: 72,
    paddingBottom: 48,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    paddingHorizontal: 24,
  },
  copy: {
    alignItems: 'center',
    gap: 8,
  },
  university: {
    color: GOLD,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  guide: {
    color: INK,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    gap: 10,
  },
  track: {
    width: BAR,
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: 'rgba(192, 160, 88, 0.28)',
  },
  fill: {
    width: BAR,
    height: 3,
    backgroundColor: GOLD,
  },
  status: {
    color: 'rgba(248, 250, 252, 0.8)',
    fontSize: 12,
  },
});
