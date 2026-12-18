import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme } from '../../shared/context/ThemeContext';
import LocalHeroVideo from '../../shared/components/LocalHeroVideo';

/*
  Şehrimiz sekmesinin üst şeridi: önce yerel Nallıhan videosu, ardından
  yönetim panelinden gelen fotoğraflar. Videoda rozet yoktur; videoya ya da
  sağ alttaki düğmeye dokunmak onu YATAY tam ekranda, sesli açar.
*/
const PHOTO_INTERVAL_MS = 5000;
const SLIDE_HEIGHT = 215;

function indexFromOffset(offset, width, count) {
  if (!width || count < 1) return 0;
  const raw = Math.round(offset / width);
  return Math.max(0, Math.min(count - 1, raw));
}

export default function CityHeroSlider({ slides = [] }) {
  const { scaleFont } = useTheme();
  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );

  const { width: windowWidth } = useWindowDimensions();
  const scrollerRef = useRef(null);
  const indexRef = useRef(0);
  const pausedRef = useRef(false);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const videoRef = useRef(null);

  const normalizedSlides = slides
    .filter((s) => (s.type === 'local-video' && s.source) || Boolean(s.url))
    .map((s, idx) => ({
      ...s,
      id: s.id || `slide-${idx}`,
      type: s.type === 'local-video' && s.source ? 'local-video' : 'image',
    }));

  const count = normalizedSlides.length;
  const safeIndex = count > 0 ? Math.min(index, count - 1) : 0;
  const currentSlide = normalizedSlides[safeIndex];
  const slideWidth = width || Math.max(windowWidth - 34, 280);
  const modalOpen = false;
  const openLandscape = () => videoRef.current?.enterFullscreen();

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (indexRef.current >= count && count > 0) {
      indexRef.current = 0;
      setIndex(0);
    }
  }, [count]);

  useEffect(() => {
    if (
      !slideWidth ||
      count < 2 ||
      reduceMotion ||
      !isFocused ||
      modalOpen ||
      currentSlide?.type === 'local-video'
    ) {
      return undefined;
    }
    const timer = setTimeout(() => {
      if (pausedRef.current) return;
      const next = (indexRef.current + 1) % count;
      indexRef.current = next;
      setIndex(next);
      scrollerRef.current?.scrollTo({ x: next * slideWidth, animated: true });
    }, PHOTO_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [slideWidth, count, reduceMotion, isFocused, modalOpen, safeIndex, currentSlide?.type]);

  function goToSlide(targetIdx) {
    if (!slideWidth || targetIdx < 0 || targetIdx >= count) return;
    indexRef.current = targetIdx;
    setIndex(targetIdx);
    scrollerRef.current?.scrollTo({ x: targetIdx * slideWidth, animated: true });
  }

  if (!count) return null;

  return (
    <View
      onLayout={(event) => {
        const next = Math.round(event.nativeEvent.layout.width);
        if (next > 0 && next !== width) setWidth(next);
      }}
      style={styles.frame}
    >
      <ScrollView
        ref={scrollerRef}
        horizontal
        pagingEnabled
        scrollEnabled={count > 1}
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={slideWidth}
        disableIntervalMomentum
        onScrollBeginDrag={() => { pausedRef.current = true; }}
        onScrollEndDrag={(event) => {
          if (event.nativeEvent.velocity?.x === 0) pausedRef.current = false;
        }}
        onMomentumScrollEnd={(event) => {
          const next = indexFromOffset(event.nativeEvent.contentOffset.x, slideWidth, count);
          indexRef.current = next;
          setIndex(next);
          pausedRef.current = false;
        }}
      >
        {normalizedSlides.map((slide, idx) => (
          <View key={slide.id} style={{ width: slideWidth, height: SLIDE_HEIGHT }}>
            {slide.type === 'local-video' ? (
              <Pressable
                style={styles.photo}
                accessibilityRole="button"
                accessibilityLabel="Nallıhan videosunu yatay tam ekranda izle"
                onPress={openLandscape}
              >
                <LocalHeroVideo
                  ref={videoRef}
                  source={slide.source}
                  active={isFocused && idx === safeIndex && !modalOpen}
                  loop={count < 2}
                  onEnd={() => {
                    if (count > 1 && isFocused && idx === safeIndex && !modalOpen) {
                      goToSlide((idx + 1) % count);
                    }
                  }}
                />
              </Pressable>
            ) : (
              <Image
                source={{ uri: slide.url }}
                accessibilityLabel={slide.title || 'Nallıhan görseli'}
                resizeMode="cover"
                style={styles.photo}
              />
            )}
          </View>
        ))}
      </ScrollView>

      <LinearGradient
        colors={['rgba(15,23,42,0)', 'rgba(15,23,42,0.18)', 'rgba(15,23,42,0.9)']}
        style={styles.shade}
        pointerEvents="none"
      />

      <View style={styles.bottomRow} pointerEvents="box-none">
        <View style={styles.caption} pointerEvents="none">
          {currentSlide?.title ? (
            <Text numberOfLines={1} style={[styles.title, { fontSize: scaleFont(17) }]}>
              {currentSlide.title}
            </Text>
          ) : null}
          {currentSlide?.caption ? (
            <Text numberOfLines={2} style={[styles.lead, { fontSize: scaleFont(13) }]}>
              {currentSlide.caption}
            </Text>
          ) : null}
        </View>

        {currentSlide?.type === 'local-video' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Yatay tam ekran"
            onPress={openLandscape}
            style={styles.expandBtn}
            hitSlop={8}
          >
            <Ionicons name="expand-outline" size={16} color="#FFFFFF" />
          </Pressable>
        ) : null}

        {count > 1 ? (
          <View style={styles.dotsRow}>
            {normalizedSlides.map((s, idx) => {
              const active = idx === safeIndex;
              return (
                <Pressable
                  key={s.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${idx + 1}. slayta geç`}
                  onPress={() => goToSlide(idx)}
                  hitSlop={6}
                  style={[styles.dot, active && styles.dotActive]}
                />
              );
            })}
          </View>
        ) : null}
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  frame: { height: SLIDE_HEIGHT, borderRadius: 14, overflow: 'hidden', backgroundColor: '#0B1633' },
  photo: { width: '100%', height: '100%' },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 125 },
  expandBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(8, 12, 24, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomRow: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
  },
  caption: { flex: 1, gap: 2 },
  title: { color: '#FFFFFF', fontWeight: '700' },
  lead: { color: 'rgba(255,255,255,0.9)' },
  dotsRow: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingBottom: 3 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.42)' },
  dotActive: { width: 18, backgroundColor: '#FFFFFF' },
});
