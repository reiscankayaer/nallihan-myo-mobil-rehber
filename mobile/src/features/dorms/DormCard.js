/*
================================================================================
DOSYA: mobile/src/features/dorms/DormCard.js
NE YAPAR?
  Yurtlarımız sekmesindeki her bir yurt veya lojman kaydını fotoğraflı kart
  olarak çizer. Kapasite, oda düzeni, 2 sütunlu Var/Yok imkân tablosu, adres,
  haritada yol tarifi ve tek tıkla arama butonlarını içerir.

VERİ AKIŞI:
  - Dışarıdan `dorm` nesnesi alır (dormsData.js kataloğu).
  - Tüm aksiyon butonları ScalePressable ile yaylanma + titreşim geri bildirimi
    verir ve cihazın harita / telefon uygulamalarını Linking API ile açar.

ÖNEMLİ FONKSİYONLAR:
  - openMap(lat, lng): Koordinatlarla Google Haritalar yol tarifini başlatır.
  - openPhone(phoneTel): Cihazın arama ekranını yurt numarasıyla açar.
================================================================================
*/

import { Linking, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import ScalePressable from '../../shared/components/ScalePressable';
import { useTheme } from '../../shared/context/ThemeContext';
import DormPhotoSlider from './DormPhotoSlider';

const MAPS_BASE = ['https', '://maps.google.com/?q='].join('');

function openMap(latitude, longitude) {
  Linking.openURL(`${MAPS_BASE}${latitude},${longitude}`);
}

function openPhone(phoneTel) {
  Linking.openURL(`tel:${phoneTel}`);
}

function openPage(url) {
  Linking.openURL(url);
}

export default function DormCard({ dorm }) {
  const { colors, scaleFont } = useTheme();
  const canCall = Boolean(dorm.phoneTel);
  const features = Array.isArray(dorm.features) ? dorm.features : [];

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <DormPhotoSlider photos={dorm.photos} />

      <View style={styles.body}>
        <Text
          accessibilityRole="header"
          style={[styles.name, { color: colors.textPrimary, fontSize: scaleFont(17) }]}
        >
          {dorm.name}
        </Text>

        {/* Cinsiyet & Tür Rozetleri */}
        <View style={styles.badges}>
          <Text
            style={[
              styles.badge,
              { backgroundColor: colors.accent, color: '#0B1633', fontSize: scaleFont(12) },
            ]}
          >
            {dorm.gender}
          </Text>
          <Text
            style={[
              styles.badge,
              {
                backgroundColor: '#12234A',
                color: '#FFFFFF',
                borderColor: 'rgba(223, 192, 112, 0.55)',
                fontSize: scaleFont(12),
              },
            ]}
          >
            {dorm.typeLabel}
          </Text>
        </View>

        {/* Kapasite & Oda Düzeni Kutuları */}
        <View style={styles.summaryRow}>
          <View
            style={[
              styles.summaryBox,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="people-outline" size={16} color={colors.accent} />
            <View style={styles.summaryTextWrap}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary, fontSize: scaleFont(11) }]}>
                Kontenjan
              </Text>
              <Text style={[styles.summaryValue, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
                {dorm.capacity}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.summaryBox,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="bed-outline" size={16} color={colors.accent} />
            <View style={styles.summaryTextWrap}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary, fontSize: scaleFont(11) }]}>
                Oda Sistemi
              </Text>
              <Text style={[styles.summaryValue, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
                {dorm.roomLayout}
              </Text>
            </View>
          </View>
        </View>

        {/* İmkânlar: 2 Sütunlu Var / Yok Izgarası */}
        <View style={styles.featureGrid}>
          {features.map((item) => (
            <View key={item.label} style={styles.featureCell}>
              <View style={[styles.featureBox, { borderColor: colors.border }]}>
                <View style={styles.featureTextWrap}>
                  <Text
                    style={[
                      styles.featureLabel,
                      { color: colors.textPrimary, fontSize: scaleFont(11) },
                    ]}
                  >
                    {item.label}
                  </Text>
                  {item.note ? (
                    <Text
                      style={[
                        styles.featureNote,
                        { color: colors.textSecondary, fontSize: scaleFont(10) },
                      ]}
                    >
                      {item.note}
                    </Text>
                  ) : null}
                </View>

                <View
                  style={[
                    styles.statusPill,
                    { backgroundColor: item.available ? '#15803D' : '#B91C1C' },
                  ]}
                >
                  <Text style={styles.statusText}>{item.available ? 'Var' : 'Yok'}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>

        {/* Adres Satırı */}
        {dorm.address ? (
          <View style={styles.addressRow}>
            <Ionicons name="location-outline" size={16} color={colors.accent} />
            <Text style={[styles.addressText, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
              {dorm.address}
            </Text>
          </View>
        ) : null}

        {/* Aksiyon Butonları */}
        <View style={styles.actions}>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Haritada yol tarifi al"
            onPress={() => openMap(dorm.latitude, dorm.longitude)}
            style={[
              styles.action,
              { backgroundColor: '#12234A', borderColor: 'rgba(223, 192, 112, 0.55)' },
            ]}
          >
            <Ionicons name="navigate-outline" size={16} color="#DFC070" />
            <Text
              numberOfLines={1}
              style={[styles.actionLabel, { color: '#FFFFFF', fontSize: scaleFont(13) }]}
            >
              Yol Tarifi Al
            </Text>
          </ScalePressable>

          {canCall ? (
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel={`Yurdu ara ${dorm.phoneDisplay}`}
              onPress={() => openPhone(dorm.phoneTel)}
              style={[styles.action, styles.secondaryAction, { borderColor: colors.border }]}
            >
              <Ionicons name="call-outline" size={16} color={colors.accent} />
              <Text
                numberOfLines={1}
                style={[styles.actionLabel, { color: colors.textPrimary, fontSize: scaleFont(13) }]}
              >
                Yurdu Ara
              </Text>
            </ScalePressable>
          ) : null}
        </View>

        {dorm.applyUrl ? (
          <ScalePressable
            accessibilityRole="link"
            accessibilityLabel={dorm.applyLabel}
            onPress={() => openPage(dorm.applyUrl)}
            style={[
              styles.applyBtn,
              { borderColor: colors.accent, backgroundColor: colors.accentSoft },
            ]}
          >
            <Ionicons name="open-outline" size={16} color={colors.accent} />
            <Text style={[styles.applyLabel, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
              {dorm.applyLabel}
            </Text>
          </ScalePressable>
        ) : null}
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
    gap: 11,
  },
  name: {
    fontWeight: '800',
    lineHeight: 23,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    overflow: 'hidden',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontWeight: '700',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  summaryBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  summaryLabel: {
    fontWeight: '600',
  },
  summaryValue: {
    fontWeight: '800',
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryAction: {
    backgroundColor: 'transparent',
  },
  actionLabel: {
    fontWeight: '700',
  },
  applyBtn: {
    width: '100%',
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  applyLabel: {
    fontWeight: '700',
  },
});
