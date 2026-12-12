import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { doc, onSnapshot } from 'firebase/firestore';

import { db } from '../../shared/services/firebase';
import { useTheme } from '../../shared/context/ThemeContext';

const SLIDE_INTERVAL_MS = 5000;
const SLIDE_HEIGHT = 215;

function indexFromOffset(offset, width, count) {
  if (!width || count < 1) return 0;
  const raw = Math.round(offset / width);
  return Math.max(0, Math.min(count - 1, raw));
}

export default function CityHeroSlider({ slides = [] }) {
  const { scaleFont } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const scrollerRef = useRef(null);
  const indexRef = useRef(0);
  const pausedRef = useRef(false);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [remoteSlides, setRemoteSlides] = useState([]);

  useEffect(() => {
    if (!db) return undefined;
    const unsub = onSnapshot(
      doc(db, 'settings', 'citySlides'),
      (snap) => {
        const data = snap.exists() ? snap.data() : null;
        const list = Array.isArray(data?.slides)
          ? data.slides
              .filter((s) => typeof s?.url === 'string' && s.url.trim())
              .map((s, idx) => ({
                id: s.id || `city-slide-${idx}`,
                title: typeof s.title === 'string' ? s.title.trim() : '',
                caption: typeof s.caption === 'string' ? s.caption.trim() : '',
                url: s.url.trim(),
                isSample: false,
              }))
          : [];
        setRemoteSlides(list);
      },
      () => setRemoteSlides([]),
    );
    return () => unsub();
  }, []);

  const activeSlides =
    remoteSlides.length > 0
      ? remoteSlides
      : slides.map((s) => ({ ...s, isSample: true }));

  const count = activeSlides.length;
  const safeIndex = Math.min(index, Math.max(count - 1, 0));
  const slideWidth = width || Math.max(windowWidth - 34, 280);

  useEffect(() => {
    if (index >= count && count > 0) {
      indexRef.current = 0;
      setIndex(0);
      scrollerRef.current?.scrollTo({ x: 0, animated: false });
    }
  }, [count, index]);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion,
    );
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!slideWidth || count < 2 || reduceMotion) return undefined;
    const timer = setInterval(() => {
      if (pausedRef.current) return;
      const next = (indexRef.current + 1) % count;
      indexRef.current = next;
      setIndex(next);
      scrollerRef.current?.scrollTo({ x: next * slideWidth, animated: true });
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [slideWidth, count, reduceMotion]);

  if (count === 0) return null;
  const current = activeSlides[safeIndex];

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
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={slideWidth}
        disableIntervalMomentum
        onScrollBeginDrag={() => {
          pausedRef.current = true;
        }}
        onScrollEndDrag={(event) => {
          if (event.nativeEvent.velocity?.x === 0) pausedRef.current = false;
        }}
        onMomentumScrollEnd={(event) => {
          const next = indexFromOffset(
            event.nativeEvent.contentOffset.x,
            slideWidth,
            count,
          );
          indexRef.current = next;
          setIndex(next);
          pausedRef.current = false;
        }}
      >
        {activeSlides.map((slide) => (
          <View key={slide.id} style={{ width: slideWidth, height: SLIDE_HEIGHT }}>
            <Image
              source={{ uri: slide.url }}
              accessibilityLabel={slide.title || 'Nallıhan kapak fotoğrafı'}
              resizeMode="cover"
              style={styles.photo}
            />
          </View>
        ))}
      </ScrollView>

      <LinearGradient
        colors={['rgba(26,15,9,0)', 'rgba(26,15,9,0.2)', 'rgba(26,15,9,0.88)']}
        style={styles.shade}
        pointerEvents="none"
      />

      {current?.isSample ? (
        <View style={styles.sample} pointerEvents="none">
          <Text style={[styles.sampleText, { fontSize: scaleFont(11) }]}>
            Örnek görsel
          </Text>
        </View>
      ) : null}

      {count > 1 ? (
        <View style={styles.dots} pointerEvents="none">
          {activeSlides.map((s, i) => (
            <View
              key={s.id}
              style={[
                styles.dot,
                i === safeIndex ? styles.dotActive : styles.dotInactive,
              ]}
            />
          ))}
        </View>
      ) : null}

      <View style={styles.caption} pointerEvents="none">
        {current?.title ? (
          <Text style={[styles.title, { fontSize: scaleFont(20) }]}>
            {current.title}
          </Text>
        ) : null}
        {current?.caption ? (
          <Text style={[styles.lead, { fontSize: scaleFont(14) }]}>
            {current.caption}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    height: SLIDE_HEIGHT,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#1E1510',
  },
  photo: { width: '100%', height: '100%' },
  shade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 125,
  },
  sample: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(26,15,9,0.75)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  sampleText: { color: '#F6E8CE', fontWeight: '700' },
  dots: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    gap: 5,
  },
  dot: { height: 6, borderRadius: 3 },
  dotActive: { width: 16, backgroundColor: '#E6C27A' },
  dotInactive: { width: 6, backgroundColor: 'rgba(255,255,255,0.5)' },
  caption: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 12,
    gap: 2,
  },
  title: { color: '#FDF6E9', fontWeight: '800' },
  lead: { color: '#E8D8C3' },
});
