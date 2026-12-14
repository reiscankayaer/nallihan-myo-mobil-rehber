/*
================================================================================
DOSYA: mobile/src/features/city/CityPlaceCard.js
NE YAPAR?
  Şehrimiz sekmesindeki Nallıhan ulaşım, sosyal yaşam ve gezi noktalarını
  gösteren mekan kartıdır. İki görünüm destekler:
    1) Özellik bazlı (Var/Yok ızgaralı) sosyal/spor mekan kartı
    2) Açılır-kapanır ayrıntılı standart mekan kartı

VERİ AKIŞI:
  - Dışarıdan `place` nesnesi alır (cityData.js).
  - Harita, telefon ve kaynak bağlantıları Linking API ile güvenli açılır.
  - Ayrıntı bölümü Animated.timing ile akıcı açılıp kapanır.

ÖNEMLİ FONKSİYONLAR:
  - mapUrl(place): Koordinat veya arama metninden Google Haritalar URL'i üretir.
  - DetailBody: Güzergâh, durak, imkân, saat ve ücret detaylarını listeler.
================================================================================
*/

import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Linking,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';

import ScalePressable from '../../shared/components/ScalePressable';
import { useTheme } from '../../shared/context/ThemeContext';
import DormPhotoSlider from '../dorms/DormPhotoSlider';

const MAPS_BASE = ['https', '://maps.google.com/?q='].join('');

function mapUrl(place) {
  if (typeof place.latitude === 'number' && typeof place.longitude === 'number') {
    return `${MAPS_BASE}${place.latitude},${place.longitude}`;
  }
  if (place.mapQuery) {
    return `${MAPS_BASE}${encodeURIComponent(place.mapQuery)}`;
  }
  return null;
}

function openMap(url) {
  Linking.openURL(url);
}

function openPhone(phoneTel) {
  Linking.openURL(`tel:${phoneTel}`);
}

function openSource(url) {
  Linking.openURL(url);
}

function DetailBody({ place, colors, scaleFont }) {
  return (
    <View style={styles.detail}>
      {place.detail ? (
        <Text style={[styles.detailText, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
          {place.detail}
        </Text>
      ) : null}
      {place.destinations ? (
        <View style={styles.block}>
          <Text style={[styles.blockTitle, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
            Güzergâhlar
          </Text>
          {place.destinations.map((item) => (
            <Text key={item} style={[styles.detailText, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
              {`· ${item}`}
            </Text>
          ))}
        </View>
      ) : null}
      {place.stops ? (
        <View style={styles.block}>
          <Text style={[styles.blockTitle, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
            Duraklar
          </Text>
          {place.stops.map((item) => (
            <Text key={item} style={[styles.detailText, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
              {`· ${item}`}
            </Text>
          ))}
          {place.stopsNote ? (
            <Text style={[styles.detailText, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
              {place.stopsNote}
            </Text>
          ) : null}
        </View>
      ) : null}
      {place.amenities ? (
        <View style={styles.block}>
          <Text style={[styles.blockTitle, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
            İmkânlar
          </Text>
          {place.amenities.map((item) => (
            <Text key={item} style={[styles.detailText, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
              {`· ${item}`}
            </Text>
          ))}
          {place.amenityNote ? (
            <Text style={[styles.detailText, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
              {place.amenityNote}
            </Text>
          ) : null}
        </View>
      ) : null}
      {place.hours ? (
        <Text style={[styles.detailText, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
          {place.hours}
        </Text>
      ) : null}
      {place.hoursNote ? (
        <Text style={[styles.detailText, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
          {place.hoursNote}
        </Text>
      ) : null}
      {place.fare ? (
        <Text style={[styles.detailText, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
          {place.fare}
        </Text>
      ) : null}
      {place.fareNote ? (
        <Text style={[styles.detailText, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
          {place.fareNote}
        </Text>
      ) : null}
      {place.sourceUrl ? (
        <ScalePressable
          accessibilityRole="link"
          accessibilityLabel={place.sourceLabel}
          onPress={() => openSource(place.sourceUrl)}
          style={[styles.source, { borderColor: colors.border }]}
        >
          <Ionicons name="open-outline" size={16} color={colors.accent} />
          <Text style={[styles.sourceLabel, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
            {place.sourceLabel}
          </Text>
        </ScalePressable>
      ) : null}
    </View>
  );
}

export default function CityPlaceCard({ place }) {
  const { colors, scaleFont } = useTheme();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;

  const directions = mapUrl(place);
  const canCall = Boolean(place.phoneTel);
  const hasPhotos = Array.isArray(place.photos) && place.photos.length > 0;
  const hasFeatures = Array.isArray(place.features) && place.features.length > 0;

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: open ? 1 : 0,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start(({ finished }) => {
      if (finished && !open) {
        setMounted(false);
      }
    });
    return () => animation.stop();
  }, [open, progress]);

  const turn = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });
  const shift = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-8, 0],
  });

  function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    setMounted(true);
    setOpen(true);
  }

  // ===== ÖZELLİK BAZLI (VAR / YOK) SOSYAL & SPOR KARTI (NOSTALJİK PALET + SADE DÜZEN) =====
  if (hasFeatures) {
    const isDark = !colors?.background || /^#?[0-5]/i.test(String(colors.background).trim());
    const p = isDark
      ? {
          cardBg: '#1E1510',
          border: 'rgba(205, 162, 92, 0.34)',
          title: '#F7EFE2',
          body: '#D4C7B8',
          muted: '#A69686',
          boxBg: 'rgba(26, 17, 11, 0.68)',
          boxBorder: 'rgba(205, 162, 92, 0.22)',
          pillBg: '#4A2C19',
          pillBorder: 'rgba(223, 192, 112, 0.45)',
          accent: '#E6C27A',
          badgeBg: '#E6C27A',
          badgeText: '#1E1510',
        }
      : {
          cardBg: '#FAF4EA',
          border: '#D4BC96',
          title: '#1E1915',
          body: '#4A3E35',
          muted: '#6E5E52',
          boxBg: '#F3E9DA',
          boxBorder: '#DFCBB0',
          pillBg: '#4A2C19',
          pillBorder: '#C48D4F',
          accent: '#7C4D25',
          badgeBg: '#E6C27A',
          badgeText: '#1E1510',
        };

    return (
      <View style={[styles.card, { backgroundColor: p.cardBg, borderColor: p.border }]}>
        <LinearGradient
          colors={['#3B2212', '#8C5930', '#C48D4F', '#8C5930', '#3B2212']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ height: 4, width: '100%' }}
        />
        {hasPhotos ? <DormPhotoSlider photos={place.photos} /> : null}

        <View style={styles.body}>
          <Text
            accessibilityRole="header"
            style={[styles.name, { color: p.title, fontSize: scaleFont(17) }]}
          >
            {place.name}
          </Text>

          <View style={styles.metaRow}>
            {place.locationTag ? (
              <View style={[styles.metaPill, { backgroundColor: p.badgeBg }]}>
                <Ionicons name="business-outline" size={13} color={p.badgeText} />
                <Text style={[styles.metaPillDark, { color: p.badgeText, fontSize: scaleFont(12) }]}>
                  {place.locationTag}
                </Text>
              </View>
            ) : null}

            {place.hours ? (
              <View
                style={[
                  styles.metaPill,
                  { backgroundColor: p.pillBg, borderWidth: 1, borderColor: p.pillBorder },
                ]}
              >
                <Ionicons name="time-outline" size={13} color="#E6C27A" />
                <Text style={[styles.metaPillLight, { color: '#FDF6E9', fontSize: scaleFont(12) }]}>
                  {place.hours}
                </Text>
              </View>
            ) : null}

            {place.rating ? (
              <View style={[styles.metaPill, { backgroundColor: p.boxBg, borderWidth: 1, borderColor: p.boxBorder }]}>
                <Ionicons name="star" size={13} color="#E6C27A" />
                <Text style={[styles.metaPillText, { color: p.title, fontSize: scaleFont(12) }]}>
                  {place.rating}
                </Text>
              </View>
            ) : null}

            {place.priceRange ? (
              <View style={[styles.metaPill, { backgroundColor: p.boxBg, borderWidth: 1, borderColor: p.boxBorder }]}>
                <Ionicons name="wallet-outline" size={13} color={p.accent} />
                <Text style={[styles.metaPillText, { color: p.title, fontSize: scaleFont(12) }]}>
                  {place.priceRange}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.featureGrid}>
            {place.features.map((item) => (
              <View key={item.label} style={styles.featureCell}>
                <View style={[styles.featureBox, { backgroundColor: p.boxBg, borderColor: p.boxBorder }]}>
                  <View style={styles.featureTextWrap}>
                    <Text style={[styles.featureLabel, { color: p.title, fontSize: scaleFont(11) }]}>
                      {item.label}
                    </Text>
                    {item.note ? (
                      <Text style={[styles.featureNote, { color: p.muted, fontSize: scaleFont(10) }]}>
                        {item.note}
                      </Text>
                    ) : null}
                  </View>
                  <View
                    style={[
                      styles.statusPill,
                      { backgroundColor: item.available ? '#15803D' : '#991B1B' },
                    ]}
                  >
                    <Text style={styles.statusText}>{item.available ? 'Var' : 'Yok'}</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>

          {place.address ? (
            <View style={styles.addressRow}>
              <Ionicons name="location-outline" size={16} color={p.accent} />
              <Text style={[styles.addressText, { color: p.body, fontSize: scaleFont(12) }]}>
                {place.address}
              </Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Haritada yol tarifi al"
              accessibilityState={{ disabled: !directions }}
              disabled={!directions}
              onPress={() => openMap(directions)}
              style={[
                styles.action,
                {
                  backgroundColor: p.pillBg,
                  borderColor: p.pillBorder,
                  opacity: directions ? 1 : 0.45,
                },
              ]}
            >
              <Ionicons name="navigate-outline" size={16} color="#E6C27A" />
              <Text numberOfLines={1} style={[styles.actionLabel, { color: '#FDF6E9', fontSize: scaleFont(13) }]}>
                Yol Tarifi Al
              </Text>
            </ScalePressable>

            {canCall ? (
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel={`Ara ${place.phoneDisplay}`}
                onPress={() => openPhone(place.phoneTel)}
                style={[styles.action, { borderColor: p.pillBorder, backgroundColor: p.boxBg }]}
              >
                <Ionicons name="call-outline" size={16} color={p.accent} />
                <Text numberOfLines={1} style={[styles.actionLabel, { color: p.title, fontSize: scaleFont(13) }]}>
                  Ara
                </Text>
              </ScalePressable>
            ) : null}
          </View>

          {place.sourceUrl ? (
            <ScalePressable
              accessibilityRole="link"
              accessibilityLabel={place.sourceLabel}
              onPress={() => openSource(place.sourceUrl)}
              style={[styles.source, { borderColor: p.boxBorder }]}
            >
              <Ionicons name="open-outline" size={16} color={p.accent} />
              <Text style={[styles.sourceLabel, { color: p.title, fontSize: scaleFont(13) }]}>
                {place.sourceLabel}
              </Text>
            </ScalePressable>
          ) : null}
        </View>
      </View>
    );
  }

  // ===== STANDART KART (ULAŞIM & GEZİLECEK YERLER) =====
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {hasPhotos ? <DormPhotoSlider photos={place.photos} /> : null}
      <View style={styles.body}>
        <Text
          accessibilityRole="header"
          style={[styles.name, { color: colors.textPrimary, fontSize: scaleFont(17) }]}
        >
          {place.name}
        </Text>

        {place.isDynamic || place.draft ? (
          <View style={styles.badges}>
            {place.isDynamic ? (
              <Text
                style={[
                  styles.badge,
                  { backgroundColor: colors.accent, color: '#0B1633', fontSize: scaleFont(12) },
                ]}
              >
                Panelden güncellenir
              </Text>
            ) : null}
            {place.draft ? (
              <Text
                style={[
                  styles.badge,
                  styles.draft,
                  { borderColor: colors.border, color: colors.textSecondary, fontSize: scaleFont(12) },
                ]}
              >
                Taslak
              </Text>
            ) : null}
          </View>
        ) : null}

        {place.summary ? (
          <Text style={[styles.summary, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
            {place.summary}
          </Text>
        ) : null}

        <View style={styles.actions}>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Yol tarifi al"
            accessibilityState={{ disabled: !directions }}
            disabled={!directions}
            onPress={() => openMap(directions)}
            style={[
              styles.action,
              {
                backgroundColor: '#12234A',
                borderColor: 'rgba(223, 192, 112, 0.55)',
                opacity: directions ? 1 : 0.45,
              },
            ]}
          >
            <Ionicons name="navigate-outline" size={16} color="#DFC070" />
            <Text numberOfLines={1} style={[styles.actionLabel, { color: '#FFFFFF', fontSize: scaleFont(13) }]}>
              Yol Tarifi Al
            </Text>
          </ScalePressable>

          {canCall ? (
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={canCall ? 'Ara' : 'Ara. Telefon henüz yazılmadı.'}
            accessibilityState={{ disabled: !canCall }}
            disabled={!canCall}
            onPress={() => openPhone(place.phoneTel)}
            style={[
              styles.action,
              { borderColor: colors.border, backgroundColor: 'transparent', opacity: canCall ? 1 : 0.45 },
            ]}
          >
            <Ionicons name="call-outline" size={16} color={colors.accent} />
            <Text numberOfLines={1} style={[styles.actionLabel, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
              Ara
            </Text>
          </ScalePressable>
          ) : null}
        </View>

        <ScalePressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={open ? 'Ayrıntıyı gizle' : 'Ayrıntıyı gör'}
          haptic="selection"
          scaleTo={0.985}
          onPress={toggle}
          style={[styles.toggle, { borderTopColor: colors.border }]}
        >
          <Text style={[styles.toggleLabel, { color: colors.accent, fontSize: scaleFont(14) }]}>
            {open ? 'Ayrıntıyı gizle' : 'Ayrıntıyı gör'}
          </Text>
          <Animated.View style={{ transform: [{ rotate: turn }] }}>
            <Ionicons name="chevron-down" size={18} color={colors.accent} />
          </Animated.View>
        </ScalePressable>

        <Animated.View style={{ opacity: progress, transform: [{ translateY: shift }] }}>
          {mounted ? <DetailBody place={place} colors={colors} scaleFont={scaleFont} /> : null}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  body: {
    padding: 14,
    gap: 10,
  },
  name: {
    fontWeight: '800',
    lineHeight: 23,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  metaPillDark: {
    color: '#0B1633',
    fontWeight: '700',
  },
  metaPillLight: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  metaPillText: {
    fontWeight: '700',
  },
  featureGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
  },
  featureCell: {
    width: '50%',
    padding: 4,
  },
  featureBox: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  featureTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  featureLabel: {
    fontWeight: '700',
  },
  featureNote: {
    lineHeight: 13,
  },
  statusPill: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    flexShrink: 0,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  addressText: {
    flex: 1,
    lineHeight: 17,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    overflow: 'hidden',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontWeight: '700',
  },
  draft: {
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  summary: {
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  action: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionLabel: {
    fontWeight: '700',
    textAlign: 'center',
  },
  toggle: {
    width: '100%',
    minHeight: 40,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleLabel: {
    fontWeight: '700',
  },
  detail: {
    gap: 8,
  },
  block: {
    gap: 4,
  },
  blockTitle: {
    fontWeight: '700',
  },
  detailText: {
    lineHeight: 20,
  },
  source: {
    width: '100%',
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sourceLabel: {
    fontWeight: '700',
  },
});
