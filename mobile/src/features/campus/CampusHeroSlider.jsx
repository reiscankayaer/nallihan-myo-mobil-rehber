/*
================================================================================
DOSYA: mobile/src/features/campus/CampusHeroSlider.jsx
NE YAPAR?
  Ana sayfanın en üstündeki kampüs fotoğraf galerisi (otomatik kayan slider)
  bileşenidir. Yüksekokul bina ve kampüs fotoğraflarını sayfa sayacıyla gösterir.

VERİ AKIŞI:
  - Fotoğraf listesini yerel varlıklardan/veri modülünden alır; belirli aralıkla
    otomatik ilerler ve kullanıcı elle kaydırdığında aktif indeksi günceller.
================================================================================
*/

import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../shared/context/ThemeContext';

const PHOTOS = [
  require('../../../assets/campus/IMG_8004.jpeg'),
  require('../../../assets/campus/IMG_8006.jpeg'),
  require('../../../assets/campus/IMG_8007.jpeg'),
  require('../../../assets/campus/IMG_8008.jpeg'),
  require('../../../assets/campus/IMG_8009.jpeg'),
  require('../../../assets/campus/IMG_8011.jpeg'),
  require('../../../assets/campus/IMG_8012.jpeg'),
  require('../../../assets/campus/IMG_8013.jpeg'),
  require('../../../assets/campus/IMG_8014.jpeg'),
  require('../../../assets/campus/IMG_8015.jpeg'),
  require('../../../assets/campus/IMG_8016.jpeg'),
  require('../../../assets/campus/IMG_8017.jpeg'),
  require('../../../assets/campus/IMG_8019.jpeg'),
  require('../../../assets/campus/IMG_8020.jpeg'),
  require('../../../assets/campus/IMG_8024.jpeg'),
  require('../../../assets/campus/IMG_8025.jpeg'),
  require('../../../assets/campus/IMG_8027.jpeg'),
];

const INTERVAL = 5000;
const HEIGHT = 235;
const USE_NATIVE = Platform.OS !== 'web';
const WEB_FILM_FILTER =
  Platform.OS === 'web'
    ? { filter: 'contrast(1.08) saturate(1.12) sepia(0.13) brightness(0.98)' }
    : null;

export default function CampusHeroSlider() {
  const { scaleFont } = useTheme();
  const [idx, setIdx] = useState(0);
  const [nextIdx, setNextIdx] = useState(1);
  const [transitioning, setTransitioning] = useState(false);

  const scale = useRef(new Animated.Value(1)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const pausedRef = useRef(false);
  const timerRef = useRef(null);

  const startSlideAnimations = () => {
    scale.stopAnimation();
    progress.stopAnimation();

    scale.setValue(1);
    progress.setValue(0);

    Animated.timing(scale, {
      toValue: 1.055,
      duration: INTERVAL,
      useNativeDriver: USE_NATIVE,
    }).start();

    Animated.timing(progress, {
      toValue: 1,
      duration: INTERVAL,
      useNativeDriver: false,
    }).start();
  };

  const goTo = (target) => {
    if (target === idx || transitioning) return;
    if (timerRef.current) clearTimeout(timerRef.current);

    setNextIdx(target);
    setTransitioning(true);
    fade.setValue(0);

    Animated.timing(fade, {
      toValue: 1,
      duration: 750,
      useNativeDriver: USE_NATIVE,
    }).start(() => {
      setIdx(target);
      fade.setValue(0);
      setTransitioning(false);
    });
  };

  useEffect(() => {
    startSlideAnimations();

    timerRef.current = setTimeout(() => {
      if (!pausedRef.current) {
        goTo((idx + 1) % PHOTOS.length);
      }
    }, INTERVAL);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [idx]);

  const handleManualStep = (delta) => {
    pausedRef.current = true;
    const target = (idx + delta + PHOTOS.length) % PHOTOS.length;
    goTo(target);
    setTimeout(() => {
      pausedRef.current = false;
    }, 3000);
  };

  const progressWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View
      style={styles.container}
      accessibilityRole="summary"
      accessibilityLabel="Nallıhan MYO Kampüs Fotoğrafları"
    >
      <View style={styles.frame}>
        <Animated.Image
          source={PHOTOS[idx]}
          style={[styles.img, WEB_FILM_FILTER, { transform: [{ scale }] }]}
          resizeMode="cover"
        />

        {transitioning ? (
          <Animated.Image
            source={PHOTOS[nextIdx]}
            style={[styles.img, styles.overlayImg, WEB_FILM_FILTER, { opacity: fade }]}
            resizeMode="cover"
          />
        ) : null}

        {/* 35mm sıcak altın saat renk tonu */}
        <View pointerEvents="none" style={styles.warmTint} />

        {/* Sağ üstten vuran hafif altın saat arka ışık / lens parlaması */}
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(255, 206, 128, 0.28)', 'rgba(232, 165, 84, 0.08)', 'transparent']}
          start={{ x: 1, y: 0 }}
          end={{ x: 0.25, y: 0.75 }}
          style={styles.backlight}
        />

        {/* Üst ve alt sinematik gölge (vignette) */}
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(10, 16, 30, 0.32)', 'transparent']}
          style={styles.topVignette}
        />
        <LinearGradient
          pointerEvents="none"
          colors={['transparent', 'rgba(10, 15, 28, 0.55)', 'rgba(8, 12, 22, 0.88)']}
          style={styles.bottomVignette}
        >
          <View style={styles.captionRow}>
            <Text style={[styles.title, { fontSize: scaleFont(15) }]}>
              Ankara Üniversitesi • Nallıhan MYO
            </Text>
            <View style={styles.counterBadge}>
              <Text style={styles.counterText}>
                {idx + 1} / {PHOTOS.length}
              </Text>
            </View>
          </View>
        </LinearGradient>

        {/* Sol ve sağ dokunma alanları */}
        <Pressable
          style={styles.touchLeft}
          onPress={() => handleManualStep(-1)}
          accessibilityLabel="Önceki kampüs fotoğrafı"
        />
        <Pressable
          style={styles.touchRight}
          onPress={() => handleManualStep(1)}
          accessibilityLabel="Sonraki kampüs fotoğrafı"
        />

        {/* En altta keskin 3px altın ilerleme çubuğu */}
        <View pointerEvents="none" style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    margin: 0,
    padding: 0,
  },
  frame: {
    width: '100%',
    height: HEIGHT,
    borderRadius: 0,
    overflow: 'hidden',
    backgroundColor: '#0E1629',
  },
  img: {
    width: '100%',
    height: '100%',
  },
  overlayImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  warmTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(214, 148, 72, 0.12)',
  },
  backlight: {
    ...StyleSheet.absoluteFillObject,
  },
  topVignette: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 44,
  },
  bottomVignette: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '52%',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  captionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    flex: 1,
    color: '#F8FAFC',
    fontWeight: '700',
    letterSpacing: 0.4,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  counterBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(192, 160, 88, 0.45)',
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  counterText: {
    color: '#F3E5B8',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  touchLeft: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: '35%',
  },
  touchRight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: '35%',
  },
  progressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#C0A058',
  },
});