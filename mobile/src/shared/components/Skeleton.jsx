/*
================================================================================
DOSYA: mobile/src/shared/components/Skeleton.jsx
NE YAPAR?
  Firestore'dan veriler yüklenirken boş dönen ikon yerine modern "nefes alan
  iskelet (Skeleton)" yükleme yer tutucuları çizer.

ÖNEMLİ BİLEŞENLER:
  - SkeletonBox: Opaklık döngülü tekil iskelet kutusu.
  - SkeletonCard / SkeletonList: Kart ve liste görünümleri için hazır şablonlar.
================================================================================
*/

import { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';

import { useTheme } from '../context/ThemeContext';

const USE_NATIVE = Platform.OS !== 'web';

export function SkeletonBox({ width = '100%', height = 14, radius = 8, style }) {
  const { colors } = useTheme();
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.95,
          duration: 750,
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: USE_NATIVE,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: colors.skeletonBase,
          opacity,
        },
        style,
      ]}
    />
  );
}

export function SkeletonCard({ lines = 3 }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <SkeletonBox width="38%" height={11} radius={6} />
      <SkeletonBox width="78%" height={16} radius={6} />
      {lines >= 3 ? <SkeletonBox width="92%" height={13} radius={6} /> : null}
      {lines >= 4 ? <SkeletonBox width="64%" height={13} radius={6} /> : null}
    </View>
  );
}

export function SkeletonList({ count = 4, lines = 3 }) {
  return (
    <View style={styles.list}>
      {Array.from({ length: count }).map((_, index) => (
        <SkeletonCard key={index} lines={lines} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 12,
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
});
