import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../shared/context/ThemeContext';
import LocalHeroVideo from '../../shared/components/LocalHeroVideo';
import FullscreenVideoModal from '../../shared/components/FullscreenVideoModal';

const CAMPUS_VIDEO = require('../../../assets/videos/campus-intro.mp4');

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

const SLIDES = [
  { type: 'video', source: CAMPUS_VIDEO },
  ...PHOTOS.map((source) => ({ type: 'image', source })),
];

const PHOTO_INTERVAL = 5000;
const FALLBACK_VIDEO_MS = 60000;
const HEIGHT = 235;
const USE_NATIVE = Platform.OS !== 'web';
const WEB_FILM_FILTER =
  Platform.OS === 'web'
    ? { filter: 'contrast(1.08) saturate(1.12) sepia(0.13) brightness(0.98)' }
    : null;

export default function CampusHeroSlider() {
  const { scaleFont } = useTheme();
  const [isFocused, setIsFocused] = useState(true);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const [nextIdx, setNextIdx] = useState(1);
  const [transitioning, setTransitioning] = useState(false);
  const [videoDurationMs, setVideoDurationMs] = useState(0);

  const scale = useRef(new Animated.Value(1)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const pausedRef = useRef(false);
  const timerRef = useRef(null);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );

  const currentSlide = SLIDES[idx];
  const nextSlide = SLIDES[nextIdx];
  const isActive = isFocused && !fullscreenOpen;

  const goTo = useCallback(
    (target) => {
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
    },
    [idx, transitioning, fade],
  );

  useEffect(() => {
    if (!isActive) {
      if (timerRef.current) clearTimeout(timerRef.current);
      scale.stopAnimation();
      progress.stopAnimation();
      return undefined;
    }

    scale.stopAnimation();
    progress.stopAnimation();
    scale.setValue(1);
    progress.setValue(0);

    if (currentSlide.type === 'video') {
      const duration = videoDurationMs > 0 ? videoDurationMs : FALLBACK_VIDEO_MS;
      Animated.timing(progress, {
        toValue: 1,
        duration,
        useNativeDriver: false,
      }).start();
      return undefined;
    }

    Animated.timing(scale, {
      toValue: 1.055,
      duration: PHOTO_INTERVAL,
      useNativeDriver: USE_NATIVE,
    }).start();

    Animated.timing(progress, {
      toValue: 1,
      duration: PHOTO_INTERVAL,
      useNativeDriver: false,
    }).start();

    timerRef.current = setTimeout(() => {
      if (!pausedRef.current) {
        goTo((idx + 1) % SLIDES.length);
      }
    }, PHOTO_INTERVAL);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [idx, isActive, currentSlide.type, videoDurationMs, goTo, scale, progress]);

  const handleVideoEnd = useCallback(() => {
    if (isActive && idx === 0) {
      goTo(1 % SLIDES.length);
    }
  }, [isActive, idx, goTo]);

  const handleManualStep = (delta) => {
    pausedRef.current = true;
    const target = (idx + delta + SLIDES.length) % SLIDES.length;
    goTo(target);
    setTimeout(() => {
      pausedRef.current = false;
    }, 3000);
  };

  const progressWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const showVideo = idx === 0 || (transitioning && nextIdx === 0);
  const videoEntering = transitioning && nextIdx === 0;

  return (
    <View
      style={styles.container}
      accessibilityRole="summary"
      accessibilityLabel="Nallıhan MYO Kampüs Tanıtım ve Fotoğrafları"
    >
      <View style={styles.frame}>
        {currentSlide.type === 'image' ? (
          <Animated.Image
            source={currentSlide.source}
            style={[styles.img, WEB_FILM_FILTER, { transform: [{ scale }] }]}
            resizeMode="cover"
          />
        ) : null}

        {showVideo ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.img,
              styles.overlayImg,
              { zIndex: videoEntering ? 2 : 1, opacity: videoEntering ? fade : 1 },
            ]}
          >
            <LocalHeroVideo
              source={CAMPUS_VIDEO}
              active={isActive}
              loop={SLIDES.length < 2}
              onDuration={setVideoDurationMs}
              onEnd={handleVideoEnd}
            />
          </Animated.View>
        ) : null}

        {transitioning && nextSlide.type === 'image' ? (
          <Animated.Image
            source={nextSlide.source}
            style={[styles.img, styles.overlayImg, WEB_FILM_FILTER, { zIndex: 2, opacity: fade }]}
            resizeMode="cover"
          />
        ) : null}

        <View pointerEvents="none" style={[styles.warmTint, { zIndex: 3 }]} />

        <LinearGradient
          pointerEvents="none"
          colors={['rgba(255, 206, 128, 0.24)', 'rgba(232, 165, 84, 0.06)', 'transparent']}
          start={{ x: 1, y: 0 }}
          end={{ x: 0.25, y: 0.75 }}
          style={[styles.backlight, { zIndex: 3 }]}
        />

        <LinearGradient
          pointerEvents="none"
          colors={['rgba(10, 16, 30, 0.32)', 'transparent']}
          style={[styles.topVignette, { zIndex: 4 }]}
        />

        {currentSlide.type === 'video' ? (
          <View pointerEvents="none" style={[styles.videoBadge, { zIndex: 5 }]}>
            <Ionicons name="videocam" size={12} color="#F3E5B8" />
            <Text style={styles.videoBadgeText}>Kampüs Tanıtım</Text>
          </View>
        ) : null}

        <LinearGradient
          pointerEvents="none"
          colors={['transparent', 'rgba(10, 15, 28, 0.55)', 'rgba(8, 12, 22, 0.88)']}
          style={[styles.bottomVignette, { zIndex: 4 }]}
        >
          <View style={styles.captionRow}>
            <Text style={[styles.title, { fontSize: scaleFont(15) }]}>
              Ankara Üniversitesi • Nallıhan MYO
            </Text>
            <View style={styles.counterBadge}>
              <Text style={styles.counterText}>
                {idx + 1} / {SLIDES.length}
              </Text>
            </View>
          </View>
        </LinearGradient>

        <Pressable
          style={[styles.touchLeft, { zIndex: 6 }]}
          onPress={() => handleManualStep(-1)}
          accessibilityLabel="Önceki kampüs slaytı"
        />

        {currentSlide.type === 'video' ? (
          <Pressable
            style={[styles.touchCenter, { zIndex: 6 }]}
            onPress={() => setFullscreenOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Kampüs tanıtım videosunu büyüt"
          />
        ) : null}

        <Pressable
          style={[styles.touchRight, { zIndex: 6 }]}
          onPress={() => handleManualStep(1)}
          accessibilityLabel="Sonraki kampüs slaytı"
        />

        {currentSlide.type === 'video' ? (
          <Pressable
            style={[styles.expandBtn, { zIndex: 7 }]}
            onPress={() => setFullscreenOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Videoyu büyük ekranda aç"
            hitSlop={8}
          >
            <Ionicons name="expand-outline" size={16} color="#F3E5B8" />
          </Pressable>
        ) : null}

        <View pointerEvents="none" style={[styles.progressTrack, { zIndex: 7 }]}>
          <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
        </View>
      </View>

      <FullscreenVideoModal
        visible={fullscreenOpen}
        source={CAMPUS_VIDEO}
        title="Ankara Üniversitesi • Nallıhan MYO"
        onClose={() => setFullscreenOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', margin: 0, padding: 0 },
  frame: { width: '100%', height: HEIGHT, borderRadius: 0, overflow: 'hidden', backgroundColor: '#0E1629' },
  img: { width: '100%', height: '100%' },
  overlayImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  warmTint: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(214, 148, 72, 0.1)' },
  backlight: { ...StyleSheet.absoluteFillObject },
  topVignette: { position: 'absolute', top: 0, left: 0, right: 0, height: 44 },
  videoBadge: {
    position: 'absolute',
    top: 12,
    left: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(192, 160, 88, 0.5)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  videoBadgeText: { color: '#F3E5B8', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  expandBtn: {
    position: 'absolute',
    top: 12,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(192, 160, 88, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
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
  captionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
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
  counterText: { color: '#F3E5B8', fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  touchLeft: { position: 'absolute', top: 0, bottom: 0, left: 0, width: '22%' },
  touchCenter: { position: 'absolute', top: 0, bottom: 0, left: '22%', right: '22%' },
  touchRight: { position: 'absolute', top: 0, bottom: 0, right: 0, width: '22%' },
  progressTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(255, 255, 255, 0.22)' },
  progressFill: { height: '100%', backgroundColor: '#C0A058' },
});
