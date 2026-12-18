/*
================================================================================
DOSYA: mobile/src/features/city/PlaceEntry.jsx
NE YAPAR?
  Şehrimiz sekmesindeki kafe / sosyal mekan ve gezilecek yer kayıtlarını
  Yurtlar ekranıyla aynı KARTSIZ, düz dille çizer: yuvarlatılmış fotoğraf
  şeridi, lacivert ad, gri tek satır bilgi (konum · saat ya da kategori ·
  uzaklık), en fazla 2 satır kısa açıklama ve "Devamını gör" bağlantısı.
  Açılınca ince çizgilerle ayrılmış ayrıntılar (imkânlar, etiketler,
  öğrenci notu, puan/fiyat, adres) ve çizgilerle bölünmüş metin eylemleri
  (Yol tarifi · Ara · Kaynak) görünür. Göz yormaması için renkli balon yok.

VERİ AKIŞI:
  - `place`: cityData.js (sosyal) ya da Firestore cityPlaces (gezi) kaydı.
  - `variant`: 'social' | 'tourism'.
================================================================================
*/

import { Fragment, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import FeatureList, { joinKeepWords } from '../../shared/components/FeatureList';
import { useTheme } from '../../shared/context/ThemeContext';
import DormPhotoSlider from '../dorms/DormPhotoSlider';

function open(url) {
  if (url) Linking.openURL(url).catch(() => {});
}

function directionsUrl(place) {
  const query =
    typeof place.latitude === 'number' && typeof place.longitude === 'number'
      ? `${place.latitude},${place.longitude}`
      : encodeURIComponent(place.mapQuery || `${place.name} Nallıhan Ankara`);
  return Platform.OS === 'ios'
    ? `https://maps.apple.com/?daddr=${query}`
    : `https://www.google.com/maps/search/?api=1&query=${query}`;
}

const asList = (v) => (Array.isArray(v) ? v : []);

export default function PlaceEntry({ place, variant = 'social' }) {
  const { colors, scaleFont } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const tourism = variant === 'tourism';

  const features = asList(place.features);
  // Konum etiketi zaten üst satırda yazdığı için imkânlarda tekrar edilmez
  const sameAsLocation = (label) =>
    place.locationTag && String(label).toLocaleLowerCase('tr') === String(place.locationTag).toLocaleLowerCase('tr');
  const has = features.filter((f) => f?.available && !sameAsLocation(f.label)).map((f) => f.label);
  const missing = features.filter((f) => f && !f.available).map((f) => f.label);
  const tags = asList(place.tags).filter((t) => typeof t === 'string' && t.trim());

  const meta = tourism
    ? [place.categoryLabel, place.distanceLabel]
    : [place.locationTag, place.hours];

  const description = tourism
    ? place.description
    : place.summary || place.detail || '';

  const details = [];
  if (!tourism) {
    if (place.rating) details.push({ k: 'Puan', v: place.rating });
    if (place.priceRange) details.push({ k: 'Fiyat', v: place.priceRange });
    if (place.hoursNote) details.push({ k: 'Saat', v: place.hoursNote });
    // İmkânlar alt alta liste: olanlar koyu, olmayanlar soluk ve yanında "yok"
    if (has.length || missing.length) details.push({ k: 'İmkânlar', list: has, missing });
  } else {
    if (tags.length) details.push({ k: 'Öne çıkanlar', list: tags });
    if (place.studentTip) details.push({ k: 'Öğrenci notu', v: place.studentTip });
  }
  if (place.address) details.push({ k: 'Adres', v: place.address, muted: true });

  const actions = [
    { id: 'map', icon: 'navigate-outline', label: 'Yol tarifi', url: directionsUrl(place) },
    place.phoneTel ? { id: 'call', icon: 'call-outline', label: 'Ara', url: `tel:${place.phoneTel}` } : null,
    place.sourceUrl ? { id: 'src', icon: 'open-outline', label: 'Kaynak', url: place.sourceUrl } : null,
  ].filter(Boolean);

  const photos = asList(place.photos).filter((p) => p && (p.source || p.url));
  const canExpand = details.length > 0 || (description && description.length > 90);
  const line = { backgroundColor: colors.border };

  return (
    <View style={styles.wrap}>
      {photos.length > 0 ? (
        <View style={styles.photo}>
          <DormPhotoSlider photos={photos} />
        </View>
      ) : null}

      <View style={styles.head}>
        <Text accessibilityRole="header" style={[styles.name, { color: colors.navy, fontSize: scaleFont(18) }]}>
          {place.name}
        </Text>
        {meta.filter(Boolean).length ? (
          <Text style={[styles.meta, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
            {joinKeepWords(meta)}
          </Text>
        ) : null}
        {description ? (
          <Text
            numberOfLines={expanded ? undefined : 2}
            style={[styles.para, { color: colors.textPrimary, fontSize: scaleFont(14) }]}
          >
            {description}
          </Text>
        ) : null}
        {canExpand ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            onPress={() => setExpanded((v) => !v)}
            hitSlop={8}
            style={styles.more}
          >
            <Text style={[styles.moreText, { color: colors.navy, fontSize: scaleFont(13.5) }]}>
              {expanded ? 'Daha az göster' : 'Devamını gör'}
            </Text>
            <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={14} color={colors.navy} />
          </Pressable>
        ) : null}
      </View>

      {expanded && details.length > 0 ? (
        <>
          <View style={[styles.rule, line]} />
          <View style={styles.details}>
            {details.map((d) => (
              <View key={d.k} style={styles.detailRow}>
                <Text style={[styles.detailKey, { color: colors.textSecondary, fontSize: scaleFont(11.5) }]}>
                  {d.k.toLocaleUpperCase('tr')}
                </Text>
                {d.list ? (
                  <FeatureList items={d.list} missing={d.missing} />
                ) : (
                  <Text
                    style={[
                      styles.para,
                      { color: d.muted ? colors.textSecondary : colors.textPrimary, fontSize: scaleFont(13.5) },
                    ]}
                  >
                    {d.v}
                  </Text>
                )}
              </View>
            ))}
          </View>
        </>
      ) : null}

      <View style={[styles.rule, line]} />
      <View style={styles.actions}>
        {actions.map((a, i) => (
          <Fragment key={a.id}>
            {i > 0 ? <View style={[styles.vRule, line]} /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${place.name}: ${a.label}`}
              onPress={() => open(a.url)}
              style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}
            >
              <Ionicons name={a.icon} size={16} color={colors.navy} />
              <Text numberOfLines={1} style={[styles.actionText, { color: colors.navy, fontSize: scaleFont(14) }]}>
                {a.label}
              </Text>
            </Pressable>
          </Fragment>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  photo: { borderRadius: 14, overflow: 'hidden' },
  head: { gap: 5 },
  name: { fontWeight: '800', lineHeight: 24 },
  meta: { fontWeight: '600', lineHeight: 18 },
  para: { lineHeight: 21 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingTop: 2 },
  moreText: { fontWeight: '700' },
  rule: { height: 1 },
  details: { gap: 12 },
  detailRow: { gap: 6 },
  detailKey: { fontWeight: '800', letterSpacing: 1 },
  actions: { flexDirection: 'row', alignItems: 'center' },
  vRule: { width: 1, height: 20 },
  action: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionText: { fontWeight: '700' },
});
