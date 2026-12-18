/*
================================================================================
DOSYA: mobile/src/features/dorms/DormCard.js
NE YAPAR?
  Yurtlarımız sekmesindeki her yurt / lojman kaydını KARTSIZ, düz bir anlatımla
  çizer: yuvarlatılmış fotoğraf şeridi, lacivert ad, gri tür satırı, tek satırda
  kontenjan ve oda düzeni; ince çizgiyle ayrılmış "İmkânlar" paragrafı
  (alt alta liste: olanlar koyu, olmayanlar soluk ve yanında "yok"; uzun Evet/Hayır
  listesi yok), adres ve en altta çizgilerle bölünmüş metin eylemleri
  (Yol tarifi · Ara · Başvuru). Kayıtlar arası ayırma dorms.js'tedir.

VERİ AKIŞI:
  - Dışarıdan `dorm` nesnesi alır (dormsData.js kataloğu).
  - Eylemler cihazın harita / telefon / tarayıcı uygulamalarını Linking ile açar.
================================================================================
*/

import { Fragment } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import FeatureList, { joinKeepWords } from '../../shared/components/FeatureList';
import { useTheme } from '../../shared/context/ThemeContext';
import DormPhotoSlider from './DormPhotoSlider';

const MAPS_BASE = ['https', '://maps.google.com/?q='].join('');

function open(url) {
  Linking.openURL(url).catch(() => {});
}

function featureText(item) {
  return item.note ? `${item.label} (${item.note.toLocaleLowerCase('tr')})` : item.label;
}

export default function DormCard({ dorm }) {
  const { colors, scaleFont } = useTheme();
  const features = Array.isArray(dorm.features) ? dorm.features : [];
  const has = features.filter((f) => f.available).map(featureText);
  const missing = features.filter((f) => !f.available).map(featureText);

  const actions = [
    {
      id: 'map',
      icon: 'navigate-outline',
      label: 'Yol tarifi',
      onPress: () =>
        open(
          dorm.latitude && dorm.longitude
            ? `${MAPS_BASE}${dorm.latitude},${dorm.longitude}`
            : dorm.mapUrl || `${MAPS_BASE}${encodeURIComponent(dorm.address || '')}`,
        ),
      show: Boolean((dorm.latitude && dorm.longitude) || dorm.mapUrl || dorm.address),
    },
    {
      id: 'call',
      icon: 'call-outline',
      label: 'Ara',
      a11y: `Yurdu ara ${dorm.phoneDisplay || ''}`,
      onPress: () => open(`tel:${dorm.phoneTel}`),
      show: Boolean(dorm.phoneTel),
    },
    {
      id: 'apply',
      icon: 'open-outline',
      label: 'Başvuru',
      a11y: dorm.applyLabel,
      onPress: () => open(dorm.applyUrl),
      show: Boolean(dorm.applyUrl),
    },
  ].filter((a) => a.show);

  const line = { backgroundColor: colors.border };

  return (
    <View style={styles.wrap}>
      {Array.isArray(dorm.photos) && dorm.photos.length > 0 ? (
        <View style={styles.photo}>
          <DormPhotoSlider photos={dorm.photos} />
        </View>
      ) : null}

      <View style={styles.head}>
        <Text accessibilityRole="header" style={[styles.name, { color: colors.navy, fontSize: scaleFont(18) }]}>
          {dorm.name}
        </Text>
        <Text style={[styles.meta, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
          {joinKeepWords([dorm.gender, dorm.typeLabel, dorm.capacity, dorm.roomLayout])}
        </Text>
      </View>

      {features.length > 0 ? (
        <>
          <View style={[styles.rule, line]} />
          <View style={styles.block}>
            <Text style={[styles.label, { color: colors.textSecondary, fontSize: scaleFont(11.5) }]}>İMKÂNLAR</Text>
            <FeatureList items={has} missing={missing} />
          </View>
        </>
      ) : null}

      {dorm.address ? (
        <>
          <View style={[styles.rule, line]} />
          <Text style={[styles.para, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
            {dorm.address}
          </Text>
        </>
      ) : null}

      {dorm.note ? (
        <Text style={[styles.para, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>{dorm.note}</Text>
      ) : null}

      {actions.length > 0 ? (
        <>
          <View style={[styles.rule, line]} />
          <View style={styles.actions}>
            {actions.map((a, i) => (
              <Fragment key={a.id}>
                {i > 0 ? <View style={[styles.vRule, line]} /> : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={a.a11y || a.label}
                  onPress={a.onPress}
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
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  photo: { borderRadius: 14, overflow: 'hidden' },
  head: { gap: 4 },
  name: { fontWeight: '800', lineHeight: 24 },
  meta: { fontWeight: '600', lineHeight: 18 },
  rule: { height: 1 },
  block: { gap: 6 },
  label: { fontWeight: '800', letterSpacing: 1 },
  para: { lineHeight: 21 },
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
