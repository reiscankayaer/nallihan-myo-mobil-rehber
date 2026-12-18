/*
================================================================================
DOSYA: mobile/src/features/announcements/AnnouncementCard.jsx
NE YAPAR?
  Duyuru akışının yatay beyaz kartı: SOLDA yuvarlatılmış duyuru fotoğrafı
  (WordPress öne çıkan görseli / içerikteki ilk görsel / panel görseli),
  SAĞDA 3 satıra kadar kalın lacivert başlık ve altında YYYY-AA-GG tarih.
  Görsel yoksa ya da yüklenemezse bozuk ikon yerine kurumsal logo gösterilir.
  Ana Sayfa ve Duyurular ekranı ortak kullanır.
================================================================================
*/

import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../shared/context/ThemeContext';
import { isoDay } from '../../shared/utils/turkishText';

const FALLBACK_LOGO = require('../../../assets/ankara-logo.png');

export function AnnouncementThumb({ uri, width, height, radius = 10 }) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);
  const showPhoto = Boolean(uri) && !failed;
  return (
    <View
      style={[
        styles.thumb,
        { width, height, borderRadius: radius, backgroundColor: colors.chip },
      ]}
    >
      {showPhoto ? (
        <Image
          source={{ uri }}
          resizeMode="cover"
          onError={() => setFailed(true)}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <Image source={FALLBACK_LOGO} resizeMode="contain" style={styles.logo} />
      )}
    </View>
  );
}

export default function AnnouncementCard({ item, onPress }) {
  const { colors, scaleFont } = useTheme();
  const date = isoDay(item.timestampMs || item.publishedMs || item.createdAtMs);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.baslik || 'Duyuru'}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
        pressed && { opacity: 0.85 },
      ]}
    >
      <AnnouncementThumb uri={item.gorsel} width={96} height={88} />
      <View style={styles.body}>
        {item.urgent ? (
          <Text style={[styles.urgent, { color: colors.danger, fontSize: scaleFont(11) }]}>ACİL</Text>
        ) : null}
        <Text numberOfLines={3} style={[styles.title, { color: colors.navy, fontSize: scaleFont(15) }]}>
          {item.baslik || 'Başlıksız duyuru'}
        </Text>
        {date ? (
          <Text style={[styles.date, { color: colors.textSecondary, fontSize: scaleFont(12.5) }]}>{date}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 8,
    paddingRight: 14,
    borderRadius: 12,
    borderWidth: 1,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  thumb: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: { width: '56%', height: '56%', opacity: 0.9 },
  body: { flex: 1, gap: 6 },
  urgent: { fontWeight: '800', letterSpacing: 0.8 },
  title: { fontWeight: '800', lineHeight: 20 },
  date: { fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: 0.4 },
});
