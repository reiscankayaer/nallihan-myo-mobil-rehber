/*
================================================================================
DOSYA: mobile/src/features/city/TourismPlaceCard.js
NE YAPAR?
  Şehrimiz > Gezilecek Yerler kartıdır. Üstte ince altın çizgi, fotoğraf
  başlığı (0 / 1 / çok fotoğraf), ad, etiketler, açıklama, öğrenci notu ve
  tam genişlik "Yol Tarifi Al" düğmesi yer alır. Renkler tema (useTheme) ve
  Ankara Üniversitesi lacivert/altın paletinden gelir; açık ve koyu modda okunur.

ÖNEMLİ FONKSİYONLAR:
  - tagStyleFor(tag): Etiketi kırmızı (yasak), yeşil (doğa), mavi (göl), altın
    (genel) veya gri (ücretsiz) sade tonlardan birine ve bir ikona eşler.
  - SmartPhotoHeader: Fotoğraf sayısına göre başlık / tek görsel / galeri çizer.
  - openDirections(place): Apple / Google Haritalar yol tarifini açar.
================================================================================
*/

import { useRef, useState } from 'react';
import {
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';

import ScalePressable from '../../shared/components/ScalePressable';
import { useTheme } from '../../shared/context/ThemeContext';

const PHOTO_HEIGHT = 215;

// Etiket tonları: az sayıda, birbirinden ayırt edilen ve iki modda da okunan renkler
const TAG_TONES = {
  red: {
    dark: { bg: 'rgba(248, 113, 113, 0.14)', border: 'rgba(248, 113, 113, 0.4)', fg: '#FCA5A5' },
    light: { bg: '#FDECEC', border: '#F3C4C4', fg: '#B91C1C' },
  },
  green: {
    dark: { bg: 'rgba(74, 222, 128, 0.12)', border: 'rgba(74, 222, 128, 0.35)', fg: '#86EFAC' },
    light: { bg: '#EAF6EE', border: '#BFE3CB', fg: '#166534' },
  },
  blue: {
    dark: { bg: 'rgba(96, 165, 250, 0.14)', border: 'rgba(96, 165, 250, 0.4)', fg: '#93C5FD' },
    light: { bg: '#EAF2FB', border: '#BFD5EE', fg: '#1E4F8A' },
  },
  gold: {
    dark: { bg: 'rgba(223, 192, 112, 0.14)', border: 'rgba(223, 192, 112, 0.4)', fg: '#DFC070' },
    light: { bg: '#F7F1E0', border: '#E3D3A3', fg: '#0B2A5B' },
  },
  slate: {
    dark: { bg: 'rgba(203, 213, 225, 0.1)', border: 'rgba(203, 213, 225, 0.3)', fg: '#CBD5E1' },
    light: { bg: '#EEF2F7', border: '#D5DDE8', fg: '#334155' },
  },
};

function tagStyleFor(tag, isDark) {
  const t = String(tag || '').toLocaleLowerCase('tr');
  let icon = 'compass-outline';
  let tone = 'gold';
  if (t.includes('yakılmaz') || t.includes('yasak')) {
    icon = 'ban-outline';
    tone = 'red';
  } else if (t.includes('mangal') || t.includes('ateş')) {
    icon = 'flame-outline';
  } else if (t.includes('kamp') || t.includes('piknik') || t.includes('yürüyüş')) {
    icon = t.includes('kamp') ? 'trail-sign-outline' : t.includes('yürüyüş') ? 'walk-outline' : 'leaf-outline';
    tone = 'green';
  } else if (t.includes('göl')) {
    icon = 'water-outline';
    tone = 'blue';
  } else if (t.includes('kafe') || t.includes('çay')) {
    icon = 'cafe-outline';
  } else if (t.includes('fotoğraf')) {
    icon = 'camera-outline';
  } else if (t.includes('tarih')) {
    icon = 'business-outline';
  } else if (t.includes('ücretsiz')) {
    icon = 'ticket-outline';
    tone = 'slate';
  }
  return { icon, ...TAG_TONES[tone][isDark ? 'dark' : 'light'] };
}

function openDirections(place) {
  const query =
    typeof place.latitude === 'number' && typeof place.longitude === 'number'
      ? `${place.latitude},${place.longitude}`
      : encodeURIComponent(place.mapQuery || `${place.name} Nallıhan Ankara`);
  const url =
    Platform.OS === 'ios'
      ? `https://maps.apple.com/?daddr=${query}`
      : `https://www.google.com/maps/search/?api=1&query=${query}`;
  Linking.openURL(url).catch(() => {});
}

function SmartPhotoHeader({ photos, distanceLabel, categoryLabel, isDark, scaleFont }) {
  const { width: windowWidth } = useWindowDimensions();
  const scrollRef = useRef(null);
  const [measured, setMeasured] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const count = photos.length;
  const slideWidth = measured || Math.max(windowWidth - 36, 280);

  const goTo = (nextIdx) => {
    const clamped = (nextIdx + count) % count;
    setActiveIndex(clamped);
    scrollRef.current?.scrollTo({ x: clamped * slideWidth, animated: true });
  };

  // 0 fotoğraf: Boş siyah kutu yerine sade lacivert / açık gri başlık şeridi
  if (count === 0) {
    return (
      <LinearGradient
        colors={isDark ? ['#0E1C3D', '#162C5B', '#0E1C3D'] : ['#EDF1F7', '#E3E9F3', '#EDF1F7']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.noPhotoHeader}
      >
        <View style={styles.noPhotoRow}>
          <View style={styles.badgePill}>
            <Ionicons name="compass-outline" size={12} color="#DFC070" />
            <Text style={[styles.badgeText, { fontSize: scaleFont(11) }]}>
              {categoryLabel}
            </Text>
          </View>
          {distanceLabel ? (
            <View style={styles.badgePill}>
              <Ionicons name="location-outline" size={12} color="#DFC070" />
              <Text style={[styles.badgeText, { fontSize: scaleFont(11) }]}>
                {distanceLabel}
              </Text>
            </View>
          ) : null}
        </View>
      </LinearGradient>
    );
  }

  // 1 fotoğraf: Sabit, temiz tek görsel (kaydırma oku veya nokta yok)
  if (count === 1) {
    return (
      <View style={styles.photoBox}>
        <Image source={{ uri: photos[0].url }} resizeMode="cover" style={styles.singlePhoto} />
        <LinearGradient
          colors={['rgba(11,22,51,0.55)', 'transparent', 'rgba(11,22,51,0.35)']}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.overlayTop}>
          {distanceLabel ? (
            <View style={styles.overlayPill}>
              <Ionicons name="location-outline" size={12} color="#DFC070" />
              <Text style={[styles.badgeText, { fontSize: scaleFont(11) }]}>{distanceLabel}</Text>
            </View>
          ) : <View />}
          <View style={styles.overlayPill}>
            <Text style={[styles.badgeText, { fontSize: scaleFont(11) }]}>{categoryLabel}</Text>
          </View>
        </View>
      </View>
    );
  }

  // 2+ fotoğraf: Otomatik kaydırmalı galeri + sayaç + geçiş noktaları
  return (
    <View
      style={styles.photoBox}
      onLayout={(e) => {
        const w = Math.round(e.nativeEvent.layout.width);
        if (w > 0 && w !== measured) setMeasured(w);
      }}
    >
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={slideWidth}
        disableIntervalMomentum
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / Math.max(slideWidth, 1));
          setActiveIndex(Math.max(0, Math.min(count - 1, idx)));
        }}
      >
        {photos.map((photo, idx) => (
          <View key={photo.id || idx} style={{ width: slideWidth, height: PHOTO_HEIGHT }}>
            <Image source={{ uri: photo.url }} resizeMode="cover" style={styles.singlePhoto} />
          </View>
        ))}
      </ScrollView>

      <View pointerEvents="none" style={styles.overlayTop}>
        {distanceLabel ? (
          <View style={styles.overlayPill}>
            <Ionicons name="location-outline" size={12} color="#DFC070" />
            <Text style={[styles.badgeText, { fontSize: scaleFont(11) }]}>{distanceLabel}</Text>
          </View>
        ) : <View />}
        <View style={styles.overlayPill}>
          <Ionicons name="images-outline" size={12} color="#DFC070" />
          <Text style={[styles.badgeText, { fontSize: scaleFont(11) }]}>
            {activeIndex + 1} / {count}
          </Text>
        </View>
      </View>

      <Pressable
        accessibilityLabel="Önceki fotoğraf"
        onPress={() => goTo(activeIndex - 1)}
        style={[styles.navArrow, styles.navLeft]}
      >
        <Ionicons name="chevron-back" size={18} color="#F8FAFC" />
      </Pressable>

      <Pressable
        accessibilityLabel="Sonraki fotoğraf"
        onPress={() => goTo(activeIndex + 1)}
        style={[styles.navArrow, styles.navRight]}
      >
        <Ionicons name="chevron-forward" size={18} color="#F8FAFC" />
      </Pressable>

      <View pointerEvents="none" style={styles.dotsRow}>
        {photos.map((_, idx) => (
          <View
            key={idx}
            style={[
              styles.dot,
              idx === activeIndex ? styles.dotActive : styles.dotInactive,
            ]}
          />
        ))}
      </View>
    </View>
  );
}

export default function TourismPlaceCard({ place }) {
  const { colors, isDark, scaleFont } = useTheme();
  const [expanded, setExpanded] = useState(false);

  const summary =
    place.description && place.description.length > 135 && !expanded
      ? `${place.description.slice(0, 132).trim()}...`
      : place.description;

  const hasExtra =
    (place.description && place.description.length > 135) || Boolean(place.studentTip);

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {/* Üstte ince altın çizgi */}
      <View style={[styles.goldLine, { backgroundColor: colors.accent }]} />

      <SmartPhotoHeader
        photos={place.photos || []}
        distanceLabel={place.distanceLabel}
        categoryLabel={place.categoryLabel || 'Gezi & Tarih'}
        isDark={isDark}
        scaleFont={scaleFont}
      />

      <View style={styles.body}>
        <Text style={[styles.title, { color: colors.textPrimary, fontSize: scaleFont(18) }]}>
          {place.name}
        </Text>

        {Array.isArray(place.tags) && place.tags.length > 0 ? (
          <View style={styles.tagsWrap}>
            {place.tags.map((tag) => {
              const st = tagStyleFor(tag, isDark);
              return (
                <View
                  key={tag}
                  style={[styles.tagPill, { backgroundColor: st.bg, borderColor: st.border }]}
                >
                  <Ionicons name={st.icon} size={12} color={st.fg} />
                  <Text style={[styles.tagText, { color: st.fg, fontSize: scaleFont(11) }]}>
                    {tag}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : null}

        {summary ? (
          <Text style={[styles.desc, { color: colors.textSecondary, fontSize: scaleFont(13.5) }]}>
            {summary}
          </Text>
        ) : null}

        {expanded && place.studentTip ? (
          <View
            style={[
              styles.tipBox,
              { backgroundColor: colors.accentSoft, borderColor: colors.border },
            ]}
          >
            <View style={styles.tipHeader}>
              <Ionicons name="sparkles-outline" size={14} color={isDark ? colors.accent : '#0B2A5B'} />
              <Text style={[styles.tipLabel, { color: colors.textPrimary, fontSize: scaleFont(12) }]}>
                Öğrenci Notu
              </Text>
            </View>
            <Text style={[styles.tipText, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
              {place.studentTip}
            </Text>
          </View>
        ) : null}

        {/* Tek, Tam Genişlik Yol Tarifi Butonu */}
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel={`${place.name} için yol tarifi al`}
          onPress={() => openDirections(place)}
          style={styles.directionsBtn}
        >
          <Ionicons name="navigate-outline" size={16} color="#DFC070" />
          <Text style={[styles.directionsText, { fontSize: scaleFont(13.5) }]}>
            Yol Tarifi Al
          </Text>
        </ScalePressable>

        {hasExtra ? (
          <Pressable
            onPress={() => setExpanded((v) => !v)}
            style={[styles.expandRow, { borderTopColor: colors.border }]}
          >
            <Text style={[styles.expandText, { color: colors.textSecondary, fontSize: scaleFont(12.5) }]}>
              {expanded ? 'Detayı gizle' : 'Detay & Öğrenci Notu'}
            </Text>
            <Ionicons
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={colors.textSecondary}
            />
          </Pressable>
        ) : null}
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 16,
  },
  goldLine: {
    height: 2,
    width: '100%',
  },
  noPhotoHeader: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  noPhotoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  photoBox: {
    width: '100%',
    height: PHOTO_HEIGHT,
    position: 'relative',
    backgroundColor: '#0B1633',
  },
  singlePhoto: {
    width: '100%',
    height: PHOTO_HEIGHT,
  },
  overlayTop: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  overlayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(11, 22, 51, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(223, 192, 112, 0.35)',
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(11, 22, 51, 0.88)',
  },
  badgeText: {
    color: '#F8FAFC',
    fontWeight: '700',
  },
  navArrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(11, 22, 51, 0.68)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navLeft: {
    left: 10,
  },
  navRight: {
    right: 10,
  },
  dotsRow: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  dotActive: {
    width: 18,
    backgroundColor: '#DFC070',
  },
  dotInactive: {
    width: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },
  body: {
    padding: 15,
    gap: 11,
  },
  title: {
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  tagText: {
    fontWeight: '700',
  },
  desc: {
    lineHeight: 20,
  },
  tipBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 11,
    gap: 4,
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tipLabel: {
    fontWeight: '700',
  },
  tipText: {
    lineHeight: 19,
  },
  directionsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 2,
    backgroundColor: '#12234A',
    borderColor: 'rgba(223, 192, 112, 0.55)',
  },
  directionsText: {
    color: '#F8FAFC',
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  expandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
  },
  expandText: {
    fontWeight: '600',
  },
});
