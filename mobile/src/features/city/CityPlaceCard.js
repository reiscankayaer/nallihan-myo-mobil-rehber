/*
================================================================================
DOSYA: mobile/src/features/city/CityPlaceCard.js
NE YAPAR?
  Şehrimiz sekmesindeki Nallıhan ulaşım, sosyal yaşam ve gezi noktalarını
  gösteren mekan kartıdır. İki görünüm destekler:
    1) Özellik bazlı sosyal/spor mekan kartı: her özellik solda adı, sağda
       ikon + "Evet / Hayır" yazısıyla sade bir bilgi satırı olarak listelenir
    2) Açılır-kapanır ayrıntılı standart mekan kartı
  Renkler tema (useTheme) ve Ankara Üniversitesi lacivert/altın paletinden
  gelir; açık ve koyu modda okunur.

VERİ AKIŞI:
  - Dışarıdan `place` nesnesi alır (cityData.js).
  - Harita, telefon ve kaynak bağlantıları Linking API ile güvenli açılır.
  - Ayrıntı bölümü Animated.timing ile akıcı açılıp kapanır.

ÖNEMLİ FONKSİYONLAR:
  - mapUrl(place): Koordinat veya arama metninden Google Haritalar URL'i üretir.
  - DetailBody: Güzergâh, durak, imkân, saat ve ücret detaylarını listeler.
  - MetaItem: Konum, saat, puan ve fiyat bilgisini balonsuz ikon + yazı olarak
    gösterir.
  - FeatureRow: Özellik adı + Evet (yeşil onay) / Hayır (kırmızı çarpı) satırı.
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

function DetailBody({ place, colors, ink, scaleFont }) {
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
          <Ionicons name="open-outline" size={16} color={ink} />
          <Text style={[styles.sourceLabel, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
            {place.sourceLabel}
          </Text>
        </ScalePressable>
      ) : null}
    </View>
  );
}

// Balonsuz meta bilgisi: küçük ikon + düz yazı
function MetaItem({ icon, text, iconColor, textColor, scaleFont }) {
  return (
    <View style={styles.metaItem}>
      <Ionicons name={icon} size={14} color={iconColor} />
      <Text style={[styles.metaText, { color: textColor, fontSize: scaleFont(12.5) }]}>
        {text}
      </Text>
    </View>
  );
}

// Özellik satırı: solda ad (+ not), sağda onay/çarpı ikonu ve Evet/Hayır yazısı
function FeatureRow({ item, first, colors, isDark, scaleFont }) {
  const yes = Boolean(item.available);
  // Açık modda tema yeşili beyaz zeminde soluk kaldığı için bir ton koyusu kullanılır
  const statusColor = yes ? (isDark ? colors.success : '#15803D') : colors.danger;

  return (
    <View
      style={[
        styles.featureRow,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
      ]}
    >
      <View style={styles.featureTextWrap}>
        <Text style={[styles.featureLabel, { color: colors.textPrimary, fontSize: scaleFont(13.5) }]}>
          {item.label}
        </Text>
        {item.note ? (
          <Text style={[styles.featureNote, { color: colors.textSecondary, fontSize: scaleFont(11.5) }]}>
            {item.note}
          </Text>
        ) : null}
      </View>
      <View
        style={styles.featureStatus}
        accessible
        accessibilityLabel={`${item.label}: ${yes ? 'Evet' : 'Hayır'}`}
      >
        <Ionicons name={yes ? 'checkmark-circle' : 'close-circle'} size={16} color={statusColor} />
        <Text style={[styles.featureStatusText, { color: statusColor, fontSize: scaleFont(13) }]}>
          {yes ? 'Evet' : 'Hayır'}
        </Text>
      </View>
    </View>
  );
}

export default function CityPlaceCard({ place }) {
  const { colors, isDark, scaleFont } = useTheme();
  // Vurgu yazı/ikon rengi: açık modda lacivert, koyu modda altın (beyazda altın soluk kalır)
  const ink = isDark ? colors.accent : '#0B2A5B';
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

  // ===== ÖZELLİK BAZLI (EVET / HAYIR) SOSYAL & SPOR KARTI =====
  if (hasFeatures) {
    return (
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.goldLine, { backgroundColor: colors.accent }]} />
        {hasPhotos ? <DormPhotoSlider photos={place.photos} /> : null}

        <View style={styles.body}>
          <Text
            accessibilityRole="header"
            style={[styles.name, { color: colors.textPrimary, fontSize: scaleFont(17) }]}
          >
            {place.name}
          </Text>

          {place.locationTag || place.hours || place.rating || place.priceRange ? (
            <View style={styles.metaRow}>
              {place.locationTag ? (
                <MetaItem icon="business-outline" text={place.locationTag} iconColor={ink} textColor={colors.textSecondary} scaleFont={scaleFont} />
              ) : null}
              {place.hours ? (
                <MetaItem icon="time-outline" text={place.hours} iconColor={ink} textColor={colors.textSecondary} scaleFont={scaleFont} />
              ) : null}
              {place.rating ? (
                <MetaItem icon="star" text={place.rating} iconColor={colors.accent} textColor={colors.textSecondary} scaleFont={scaleFont} />
              ) : null}
              {place.priceRange ? (
                <MetaItem icon="wallet-outline" text={place.priceRange} iconColor={ink} textColor={colors.textSecondary} scaleFont={scaleFont} />
              ) : null}
            </View>
          ) : null}

          <View style={[styles.featureList, { borderColor: colors.border }]}>
            {place.features.map((item, idx) => (
              <FeatureRow
                key={item.label}
                item={item}
                first={idx === 0}
                colors={colors}
                isDark={isDark}
                scaleFont={scaleFont}
              />
            ))}
          </View>

          {place.address ? (
            <View style={styles.addressRow}>
              <Ionicons name="location-outline" size={16} color={ink} />
              <Text style={[styles.addressText, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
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
                accessibilityLabel={`Ara ${place.phoneDisplay}`}
                onPress={() => openPhone(place.phoneTel)}
                style={[styles.action, { borderColor: colors.border, backgroundColor: 'transparent' }]}
              >
                <Ionicons name="call-outline" size={16} color={ink} />
                <Text numberOfLines={1} style={[styles.actionLabel, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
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
              style={[styles.source, { borderColor: colors.border }]}
            >
              <Ionicons name="open-outline" size={16} color={ink} />
              <Text style={[styles.sourceLabel, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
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
            <Ionicons name="call-outline" size={16} color={ink} />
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
          <Text style={[styles.toggleLabel, { color: ink, fontSize: scaleFont(14) }]}>
            {open ? 'Ayrıntıyı gizle' : 'Ayrıntıyı gör'}
          </Text>
          <Animated.View style={{ transform: [{ rotate: turn }] }}>
            <Ionicons name="chevron-down" size={18} color={ink} />
          </Animated.View>
        </ScalePressable>

        <Animated.View style={{ opacity: progress, transform: [{ translateY: shift }] }}>
          {mounted ? <DetailBody place={place} colors={colors} ink={ink} scaleFont={scaleFont} /> : null}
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
  goldLine: {
    height: 2,
    width: '100%',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 14,
    rowGap: 4,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontWeight: '600',
  },
  featureList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  featureRow: {
    minHeight: 38,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  featureTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  featureLabel: {
    fontWeight: '600',
  },
  featureNote: {
    lineHeight: 15,
  },
  featureStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  featureStatusText: {
    fontWeight: '700',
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
