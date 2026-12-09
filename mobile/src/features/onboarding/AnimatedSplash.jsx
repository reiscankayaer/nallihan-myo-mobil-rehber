/*
================================================================================
DOSYA: mobile/src/features/onboarding/AnimatedSplash.jsx
NE YAPAR?
  Uygulama ilk açıldığında görünen gradyanlı lacivert-altın kurumsal açılış
  ekranıdır. Yaylanarak büyüyen logo, başlık girişi ve yükleme çubuğu
  animasyonu tamamlanınca onFinish() ile ana uygulamaya geçiş yapar.
================================================================================
*/

import { useEffect, useRef } from 'react';
import {
  Animated,
  Image,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const APP_LOGO = require('../../../assets/icon.png');

const GOLD = '#C0A058';
const GOLD_LIGHT = '#DFC070';
const INK = '#F8FAFC';
const BAR = 200;
const USE_NATIVE = Platform.OS !== 'web';

export default function AnimatedSplash({ onFinish }) {
  const { height } = useWindowDimensions();
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const logo = useRef(new Animated.Value(0)).current;
  const copy = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(0)).current;
  const cover = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const animation = Animated.sequence([
      Animated.parallel([
        Animated.spring(logo, {
          toValue: 1,
          friction: 7,
          tension: 48,
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(copy, {
          toValue: 1,
          duration: 480,
          delay: 180,
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(bar, {
          toValue: 1,
          duration: 1100,
          useNativeDriver: USE_NATIVE,
        }),
      ]),
      Animated.timing(cover, {
        toValue: 0,
        duration: 240,
        useNativeDriver: USE_NATIVE,
      }),
    ]);

    animation.start(({ finished }) => {
      if (finished) onFinishRef.current?.();
    });

    return () => animation.stop();
  }, [bar, copy, cover, logo]);

  return (
    <Animated.View style={[styles.root, { minHeight: height, opacity: cover }]}>
      <LinearGradient
        colors={['#0B1633', '#12234A', '#1B3160']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.cover}
      >
        <View style={styles.center}>
          <Animated.View
            style={[
              styles.logoOuter,
              {
                opacity: logo,
                transform: [
                  {
                    scale: logo.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.82, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={styles.logoFrame}>
              <Image source={APP_LOGO} style={styles.logoImg} resizeMode="cover" />
            </View>
          </Animated.View>

          <Animated.View
            style={[
              styles.copy,
              {
                opacity: copy,
                transform: [
                  {
                    translateY: copy.interpolate({
                      inputRange: [0, 1],
                      outputRange: [12, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <Text style={styles.university}>ANKARA ÜNİVERSİTESİ</Text>
            <Text style={styles.school}>NALLIHAN MYO</Text>
            <View style={styles.divider} />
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
          <Text style={styles.status}>Kampüs verileri hazırlanıyor...</Text>
        </Animated.View>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    backgroundColor: '#0B1633',
  },
  cover: {
    flex: 1,
    width: '100%',
    justifyContent: 'space-between',
    paddingTop: 80,
    paddingBottom: 56,
    paddingHorizontal: 24,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  logoOuter: {
    padding: 7,
    borderRadius: 74,
    borderWidth: 1.5,
    borderColor: 'rgba(223, 192, 112, 0.4)',
    backgroundColor: 'rgba(223, 192, 112, 0.06)',
  },
  logoFrame: {
    width: 124,
    height: 124,
    borderRadius: 62,
    backgroundColor: '#FFFFFF',
    borderWidth: 2.5,
    borderColor: GOLD,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImg: {
    width: 124,
    height: 124,
    transform: [{ scale: 1.18 }],
  },
  copy: {
    alignItems: 'center',
    gap: 6,
  },
  university: {
    color: GOLD_LIGHT,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 2.6,
    textAlign: 'center',
  },
  school: {
    color: INK,
    fontFamily: Platform.select({
      ios: 'Georgia',
      android: 'serif',
      web: '"Cinzel", "Playfair Display", Georgia, serif',
    }),
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: 1.8,
    textAlign: 'center',
  },
  divider: {
    width: 52,
    height: 2,
    borderRadius: 1,
    backgroundColor: GOLD,
    marginVertical: 6,
  },
  guide: {
    color: 'rgba(248, 250, 252, 0.85)',
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.6,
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
    backgroundColor: 'rgba(223, 192, 112, 0.25)',
  },
  fill: {
    width: BAR,
    height: 3,
    borderRadius: 2,
    backgroundColor: GOLD_LIGHT,
  },
  status: {
    color: 'rgba(248, 250, 252, 0.75)',
    fontSize: 12,
    letterSpacing: 0.3,
  },
});
