/*
================================================================================
DOSYA: mobile/src/features/news/NewsCarousel.jsx
NE YAPAR?
  "Haberler" yatay karuseli. Her kart tam kaplama yuvarlatılmış fotoğraf,
  altta koyu geçiş (scrim) ve sol altta 2 satır kalın beyaz başlık taşır.
  snapToInterval ile kart kart durur; sağ ve sol komşu kartların kenarı
  görünür. Altında nokta göstergesi: pasifler küçük gri nokta, aktif olan
  uzatılmış lacivert hap.
================================================================================
*/

import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { useTheme } from '../../shared/context/ThemeContext';

const GAP = 12;
const SIDE = 24; // komşu kartların görünen kenarı için ekran kenar payı

export default function NewsCarousel({ items, onOpen }) {
  const { colors, scaleFont } = useTheme();
  const { width } = useWindowDimensions();
  const screenW = Math.min(width || 390, 520);
  const cardW = screenW - SIDE * 2;
  const cardH = Math.round(cardW * 0.58);
  const [index, setIndex] = useState(0);

  if (!items.length) return null;

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardW + GAP}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum
        contentContainerStyle={{ paddingHorizontal: SIDE, gap: GAP }}
        scrollEventThrottle={16}
        onScroll={(e) => {
          const next = Math.round(e.nativeEvent.contentOffset.x / (cardW + GAP));
          const clamped = Math.max(0, Math.min(items.length - 1, next));
          if (clamped !== index) setIndex(clamped);
        }}
      >
        {items.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={item.baslik}
            onPress={() => onOpen(item)}
            style={[styles.card, { width: cardW, height: cardH, backgroundColor: colors.chip }]}
          >
            <Image source={{ uri: item.gorsel }} resizeMode="cover" style={StyleSheet.absoluteFill} />
            <LinearGradient
              pointerEvents="none"
              colors={['rgba(8, 15, 35, 0)', 'rgba(8, 15, 35, 0.82)']}
              style={styles.scrim}
            />
            <Text numberOfLines={2} style={[styles.title, { fontSize: scaleFont(16) }]}>
              {item.baslik}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.dots}>
        {items.map((item, i) => (
          <View
            key={item.id}
            style={[
              styles.dot,
              i === index
                ? { width: 22, backgroundColor: colors.navy }
                : { backgroundColor: '#CBD5E1' },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 14, overflow: 'hidden', justifyContent: 'flex-end' },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '62%' },
  title: {
    color: '#FFFFFF',
    fontWeight: '800',
    lineHeight: 21,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 14 },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
