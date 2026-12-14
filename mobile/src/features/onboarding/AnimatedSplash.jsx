/*
================================================================================
DOSYA: mobile/src/features/onboarding/AnimatedSplash.jsx
NE YAPAR?
  Özel kurumsal açılış animasyonu:
    1) Birbirine geçmiş NM logosu anında merkezde belirir.
    2) Altın mezuniyet kepi yukarıdan düşüp sağ üst köşeye yaylanarak takılır.
    3) Logo sola kayarken "NALLIHAN" ve "MYO REHBER" harfleri sağa doğru
       kademeli olarak açılır ve ardından uygulama ekranına geçilir.
================================================================================
*/

import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AppLogo from './AppLogo';

const GOLD = '#DFB967';
const GOLD_LIGHT = '#F7E3A8';
const INK = '#F8FAFC';
const USE_NATIVE = Platform.OS !== 'web';
const WORD_LETTERS = 'NALLIHAN'.split('');

export default function AnimatedSplash({ onFinish }) {
  const { width, height } = useWindowDimensions();
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const isNarrow = width < 380;
  const logoSize = isNarrow ? 76 : 88;
  const startCenterShift = isNarrow ? 74 : 92;

  const logoPop = useRef(new Animated.Value(0)).current;
  const capDrop = useRef(new Animated.Value(0)).current;
  const ripple = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current;
  const subFade = useRef(new Animated.Value(0)).current;
  const letterAnims = useRef(WORD_LETTERS.map(() => new Animated.Value(0))).current;
  const cover = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const animation = Animated.sequence([
      // 1) NM logosu aniden ve keskin biçimde belirir
      Animated.spring(logoPop, {
        toValue: 1,
        friction: 6,
        tension: 110,
        useNativeDriver: USE_NATIVE,
      }),

      // 2) Kep yukarıdan düşüp M'nin sağ üst köşesine takılır + hafif altın halka
      Animated.parallel([
        Animated.spring(capDrop, {
          toValue: 1,
          friction: 5,
          tension: 82,
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(ripple, {
          toValue: 1,
          duration: 520,
          delay: 140,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE,
        }),
      ]),

      // 3) Logo sola otururken harfler sağa doğru kademeli açılır
      Animated.parallel([
        Animated.timing(reveal, {
          toValue: 1,
          duration: 480,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.stagger(
          42,
          letterAnims.map((anim) =>
            Animated.spring(anim, {
              toValue: 1,
              friction: 7,
              tension: 78,
              useNativeDriver: USE_NATIVE,
            }),
          ),
        ),
        Animated.timing(subFade, {
          toValue: 1,
          duration: 420,
          delay: 260,
          easing: Easing.out(Easing.quad),
          useNativeDriver: USE_NATIVE,
        }),
      ]),

      // Kısa okuma beklemesi
      Animated.delay(520),

      // 4) Uygulamaya yumuşak çıkış
      Animated.timing(cover, {
        toValue: 0,
        duration: 280,
        easing: Easing.in(Easing.quad),
        useNativeDriver: USE_NATIVE,
      }),
    ]);

    animation.start(({ finished }) => {
      if (finished) onFinishRef.current?.();
    });

    return () => animation.stop();
  }, [capDrop, cover, letterAnims, logoPop, reveal, ripple, subFade]);

  const logoShiftX = reveal.interpolate({
    inputRange: [0, 1],
    outputRange: [startCenterShift, 0],
  });

  const capAnimatedStyle = {
    opacity: capDrop.interpolate({
      inputRange: [0, 0.15, 1],
      outputRange: [0, 1, 1],
    }),
    transform: [
      {
        translateY: capDrop.interpolate({
          inputRange: [0, 1],
          outputRange: [-72, 0],
        }),
      },
      {
        translateX: capDrop.interpolate({
          inputRange: [0, 1],
          outputRange: [18, 0],
        }),
      },
      {
        rotate: capDrop.interpolate({
          inputRange: [0, 0.7, 1],
          outputRange: ['-22deg', '28deg', '20deg'],
        }),
      },
      {
        scale: capDrop.interpolate({
          inputRange: [0, 1],
          outputRange: [1.22, 1],
        }),
      },
    ],
  };

  return (
    <Animated.View style={[styles.root, { minHeight: height, opacity: cover }]}>
      <LinearGradient
        colors={['#071024', '#102145', '#193263']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.cover}
      >
        <View style={styles.stage}>
          <View style={styles.brandRow}>
            {/* Sol: NM Logosu + düşen kep */}
            <Animated.View
              style={[
                styles.logoHolder,
                {
                  opacity: logoPop,
                  transform: [
                    { translateX: logoShiftX },
                    {
                      scale: logoPop.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.68, 1],
                      }),
                    },
                  ],
                },
              ]}
            >
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.rippleRing,
                  {
                    width: logoSize,
                    height: logoSize,
                    borderRadius: Math.round(logoSize * 0.28),
                    opacity: ripple.interpolate({
                      inputRange: [0, 0.35, 1],
                      outputRange: [0, 0.55, 0],
                    }),
                    transform: [
                      {
                        scale: ripple.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.95, 1.55],
                        }),
                      },
                    ],
                  },
                ]}
              />
              <AppLogo size={logoSize} capStyle={capAnimatedStyle} />
            </Animated.View>

            {/* Sağ: Sağa doğru açılan harfler */}
            <Animated.View
              style={[
                styles.wordPanel,
                {
                  opacity: reveal,
                  transform: [
                    {
                      translateX: reveal.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-28, 0],
                      }),
                    },
                  ],
                },
              ]}
            >
              <Animated.Text style={[styles.eyebrow, { opacity: subFade }]}>
                ANKARA ÜNİVERSİTESİ
              </Animated.Text>

              <View style={styles.lettersWrap}>
                {WORD_LETTERS.map((ch, i) => (
                  <Animated.Text
                    key={`${ch}-${i}`}
                    style={[
                      styles.brandLetter,
                      isNarrow && styles.brandLetterCompact,
                      {
                        opacity: letterAnims[i],
                        transform: [
                          {
                            translateX: letterAnims[i].interpolate({
                              inputRange: [0, 1],
                              outputRange: [-16, 0],
                            }),
                          },
                          {
                            scale: letterAnims[i].interpolate({
                              inputRange: [0, 1],
                              outputRange: [0.85, 1],
                            }),
                          },
                        ],
                      },
                    ]}
                  >
                    {ch}
                  </Animated.Text>
                ))}
              </View>

              <Animated.View
                style={[
                  styles.subRow,
                  {
                    opacity: subFade,
                    transform: [
                      {
                        translateX: subFade.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-12, 0],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <View style={styles.subRule} />
                <Text style={styles.subText}>MYO REHBER</Text>
              </Animated.View>
            </Animated.View>
          </View>
        </View>

        <Animated.View style={[styles.footer, { opacity: subFade }]}>
          <Text style={styles.footerText}>Kampüs ve şehir cebinde</Text>
        </Animated.View>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    backgroundColor: '#071024',
  },
  cover: {
    flex: 1,
    width: '100%',
    justifyContent: 'space-between',
    paddingVertical: 56,
    paddingHorizontal: 20,
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  logoHolder: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
  },
  rippleRing: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: GOLD_LIGHT,
  },
  wordPanel: {
    overflow: 'hidden',
    paddingRight: 4,
    gap: 3,
  },
  eyebrow: {
    color: GOLD_LIGHT,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2.1,
  },
  lettersWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandLetter: {
    color: INK,
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  brandLetterCompact: {
    fontSize: 21,
    letterSpacing: 0.7,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  subRule: {
    width: 24,
    height: 2,
    borderRadius: 1,
    backgroundColor: GOLD,
  },
  subText: {
    color: GOLD,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2.4,
  },
  footer: {
    alignItems: 'center',
  },
  footerText: {
    color: 'rgba(248, 250, 252, 0.65)',
    fontSize: 12,
    letterSpacing: 0.6,
  },
});
