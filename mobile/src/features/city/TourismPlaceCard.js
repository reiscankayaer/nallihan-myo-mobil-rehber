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

function tagStyleFor(tag, isDark) {
  const t = String(tag || '').toLocaleLowerCase('tr');
  if (t.includes('yakılmaz') || t.includes('yasak')) {
    return {
      icon: 'ban-outline',
      bg: isDark ? 'rgba(185, 68, 68, 0.22)' : '#FCEAEA',
      border: isDark ? 'rgba(229, 138, 138, 0.45)' : '#E5B4B4',
      fg: isDark ? '#F2A3A3' : '#9E2A2B',
    };
  }
  if (t.includes('mangal') || t.includes('ateş')) {
    return {
      icon: 'flame-outline',
      bg: isDark ? 'rgba(217, 119, 6, 0.22)' : '#FEF0DC',
      border: isDark ? 'rgba(245, 158, 11, 0.45)' : '#E7C18A',
      fg: isDark ? '#F7C273' : '#9A4E08',
    };
  }
  if (t.includes('kamp') || t.includes('piknik') || t.includes('yürüyüş')) {
    return {
      icon: t.includes('kamp') ? 'trail-sign-outline' : t.includes('yürüyüş') ? 'walk-outline' : 'leaf-outline',
      bg: isDark ? 'rgba(74, 135, 92, 0.24)' : '#EAF4EC',
      border: isDark ? 'rgba(143, 198, 154, 0.42)' : '#B7D8BE',
      fg: isDark ? '#A5D8B0' : '#2C633B',
    };
  }
  if (t.includes('göl')) {
    return {
      icon: 'water-outline',
      bg: isDark ? 'rgba(56, 130, 178, 0.24)' : '#E8F3FA',
      border: isDark ? 'rgba(137, 188, 224, 0.42)' : '#B4D4EA',
      fg: isDark ? '#9BC9EA' : '#1F5C85',
    };
  }
  if (t.includes('kafe') || t.includes('çay')) {
    return {
      icon: 'cafe-outline',
      bg: isDark ? 'rgba(156, 107, 59, 0.28)' : '#F5EAE0',
      border: isDark ? 'rgba(212, 168, 112, 0.45)' : '#DEC2A6',
      fg: isDark ? '#E8C59B' : '#6F4322',
    };
  }
  if (t.includes('fotoğraf')) {
    return {
      icon: 'camera-outline',
      bg: isDark ? 'rgba(194, 152, 82, 0.22)' : '#F8F0DC',
      border: isDark ? 'rgba(223, 192, 112, 0.45)' : '#E0CA93',
      fg: isDark ? '#E9CE88' : '#7A5915',
    };
  }
  if (t.includes('tarih')) {
    return {
      icon: 'business-outline',
      bg: isDark ? 'rgba(194, 152, 82, 0.22)' : '#F8F0DC',
      border: isDark ? 'rgba(223, 192, 112, 0.45)' : '#E0CA93',
      fg: isDark ? '#E9CE88' : '#7A5915',
    };
  }
  if (t.includes('ücretsiz')) {
    return {
      icon: 'ticket-outline',
      bg: isDark ? 'rgba(168, 148, 124, 0.2)' : '#F3ECE4',
      border: isDark ? 'rgba(205, 185, 160, 0.35)' : '#D9CBB9',
      fg: isDark ? '#DFCFC0' : '#5E4938',
    };
  }
  return {
    icon: 'compass-outline',
    bg: isDark ? 'rgba(194, 152, 82, 0.2)' : '#F6EEE0',
    border: isDark ? 'rgba(223, 192, 112, 0.4)' : '#DFCBA3',
    fg: isDark ? '#E5C77B' : '#73531A',
  };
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

  // 0 fotoğraf: Boş siyah kutu yerine sıcak nostaljik ceviz başlık şeridi
  if (count === 0) {
    return (
      <LinearGradient
        colors={isDark ? ['#2C1C13', '#3D2618', '#261810'] : ['#EFE3D1', '#E5D3BA', '#EFE3D1']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.noPhotoHeader}
      >
        <View style={styles.noPhotoRow}>
          <View style={[styles.badgePill, { backgroundColor: isDark ? 'rgba(20, 12, 8, 0.72)' : 'rgba(62, 36, 20, 0.88)' }]}>
            <Ionicons name="compass-outline" size={12} color="#E6C27A" />
            <Text style={[styles.badgeText, { fontSize: scaleFont(11) }]}>
              {categoryLabel}
            </Text>
          </View>
          {distanceLabel ? (
            <View style={[styles.badgePill, { backgroundColor: isDark ? 'rgba(20, 12, 8, 0.72)' : 'rgba(62, 36, 20, 0.88)' }]}>
              <Ionicons name="location-outline" size={12} color="#E6C27A" />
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
          colors={['rgba(18,10,6,0.55)', 'transparent', 'rgba(18,10,6,0.35)']}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.overlayTop}>
          {distanceLabel ? (
            <View style={styles.overlayPill}>
              <Ionicons name="location-outline" size={12} color="#E6C27A" />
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
            <Ionicons name="location-outline" size={12} color="#E6C27A" />
            <Text style={[styles.badgeText, { fontSize: scaleFont(11) }]}>{distanceLabel}</Text>
          </View>
        ) : <View />}
        <View style={styles.overlayPill}>
          <Ionicons name="images-outline" size={12} color="#E6C27A" />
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
        <Ionicons name="chevron-back" size={18} color="#F7EFE2" />
      </Pressable>

      <Pressable
        accessibilityLabel="Sonraki fotoğraf"
        onPress={() => goTo(activeIndex + 1)}
        style={[styles.navArrow, styles.navRight]}
      >
        <Ionicons name="chevron-forward" size={18} color="#F7EFE2" />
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
  const { colors, scaleFont } = useTheme();
  const [expanded, setExpanded] = useState(false);

  const isDark = !colors?.background || /^#?[0-5]/i.test(String(colors.background).trim());

  const palette = isDark
    ? {
        cardBg: '#1E1510',
        innerBorder: 'rgba(205, 162, 92, 0.34)',
        title: '#F7EFE2',
        body: '#CBB9A4',
        muted: '#A6907A',
        divider: 'rgba(205, 162, 92, 0.2)',
        tipBg: 'rgba(156, 107, 59, 0.16)',
        tipBorder: 'rgba(223, 192, 112, 0.35)',
        btnBg: '#3B2314',
        btnBorder: '#C79A52',
      }
    : {
        cardBg: '#FAF4EA',
        innerBorder: '#D4BC96',
        title: '#2A1A10',
        body: '#574232',
        muted: '#7B624E',
        divider: '#E4D3BA',
        tipBg: '#F1E5D2',
        tipBorder: '#C9A875',
        btnBg: '#4A2C19',
        btnBorder: '#9A6937',
      };

  const summary =
    place.description && place.description.length > 135 && !expanded
      ? `${place.description.slice(0, 132).trim()}...`
      : place.description;

  const hasExtra =
    (place.description && place.description.length > 135) || Boolean(place.studentTip);

  return (
    <View style={[styles.card, { backgroundColor: palette.cardBg, borderColor: palette.innerBorder }]}>
      {/* Üst Cilalı Ceviz Çıta */}
      <LinearGradient
        colors={['#3B2212', '#8C5930', '#C48D4F', '#8C5930', '#3B2212']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.woodTrim}
      />

      <SmartPhotoHeader
        photos={place.photos || []}
        distanceLabel={place.distanceLabel}
        categoryLabel={place.categoryLabel || 'Gezi & Tarih'}
        isDark={isDark}
        scaleFont={scaleFont}
      />

      <View style={styles.body}>
        <Text style={[styles.title, { color: palette.title, fontSize: scaleFont(18) }]}>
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
          <Text style={[styles.desc, { color: palette.body, fontSize: scaleFont(13.5) }]}>
            {summary}
          </Text>
        ) : null}

        {expanded && place.studentTip ? (
          <View
            style={[
              styles.tipBox,
              { backgroundColor: palette.tipBg, borderColor: palette.tipBorder },
            ]}
          >
            <View style={styles.tipHeader}>
              <Ionicons name="sparkles-outline" size={14} color="#DFC070" />
              <Text style={[styles.tipLabel, { color: palette.title, fontSize: scaleFont(12) }]}>
                Öğrenci Notu
              </Text>
            </View>
            <Text style={[styles.tipText, { color: palette.body, fontSize: scaleFont(13) }]}>
              {place.studentTip}
            </Text>
          </View>
        ) : null}

        {/* Tek, Tam Genişlik Yol Tarifi Butonu */}
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel={`${place.name} için yol tarifi al`}
          onPress={() => openDirections(place)}
          style={[
            styles.directionsBtn,
            { backgroundColor: palette.btnBg, borderColor: palette.btnBorder },
          ]}
        >
          <Ionicons name="navigate-outline" size={16} color="#E8C67D" />
          <Text style={[styles.directionsText, { fontSize: scaleFont(13.5) }]}>
            Yol Tarifi Al
          </Text>
        </ScalePressable>

        {hasExtra ? (
          <Pressable
            onPress={() => setExpanded((v) => !v)}
            style={[styles.expandRow, { borderTopColor: palette.divider }]}
          >
            <Text style={[styles.expandText, { color: palette.muted, fontSize: scaleFont(12.5) }]}>
              {expanded ? 'Detayı gizle' : 'Detay & Öğrenci Notu'}
            </Text>
            <Ionicons
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={palette.muted}
            />
          </Pressable>
        ) : null}
      </View>

      {/* Alt Cilalı Ceviz Çıta */}
      <LinearGradient
        colors={['#3B2212', '#8C5930', '#C48D4F', '#8C5930', '#3B2212']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.woodTrim}
      />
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
  woodTrim: {
    height: 4,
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
    backgroundColor: '#160F0B',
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
    backgroundColor: 'rgba(26, 15, 9, 0.78)',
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
  },
  badgeText: {
    color: '#F6E8CE',
    fontWeight: '700',
  },
  navArrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(26, 15, 9, 0.68)',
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
    backgroundColor: '#E6C27A',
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
  },
  directionsText: {
    color: '#FDF6E9',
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
