/*
================================================================================
DOSYA: mobile/src/features/dorms/DormCard.js
NE YAPAR?
  Yurtlarımız sekmesindeki her bir yurt veya lojman kaydını fotoğraflı kart
  olarak çizer. Cinsiyet / tür alt başlığı, kapasite, oda düzeni, imkân
  listesi (solda özellik, sağda ikon + Evet / Hayır; balon yok), adres,
  haritada yol tarifi ve tek tıkla arama butonlarını içerir. Renkler
  useTheme() token'larından gelir; açık ve koyu modda aynı düzen okunur.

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

        {/* Cinsiyet & Tür: Rozet yerine sade alt başlık satırı */}
        <Text style={[styles.meta, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
          {[dorm.gender, dorm.typeLabel].filter(Boolean).join(' · ')}
        </Text>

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

        {/* İmkânlar: Solda özellik adı, sağda ikon + Evet / Hayır (balonsuz satırlar) */}
        {features.length > 0 ? (
          <View style={[styles.featureList, { borderTopColor: colors.border }]}>
            {features.map((item) => {
              const statusColor = item.available ? colors.success : colors.danger;
              return (
                <View
                  key={item.label}
                  accessibilityLabel={`${item.label}: ${item.available ? 'Evet' : 'Hayır'}`}
                  style={[styles.featureRow, { borderBottomColor: colors.border }]}
                >
                  <View style={styles.featureTextWrap}>
                    <Text
                      style={[
                        styles.featureLabel,
                        { color: colors.textPrimary, fontSize: scaleFont(13) },
                      ]}
                    >
                      {item.label}
                    </Text>
                    {item.note ? (
                      <Text
                        style={[
                          styles.featureNote,
                          { color: colors.textSecondary, fontSize: scaleFont(11) },
                        ]}
                      >
                        {item.note}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.featureStatus}>
                    <Ionicons
                      name={item.available ? 'checkmark' : 'close'}
                      size={16}
                      color={statusColor}
                    />
                    <Text
                      style={[styles.statusText, { color: statusColor, fontSize: scaleFont(13) }]}
                    >
                      {item.available ? 'Evet' : 'Hayır'}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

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
              { backgroundColor: colors.primary, borderColor: colors.primary },
            ]}
          >
            <Ionicons name="navigate-outline" size={16} color={colors.accentLight} />
            <Text
              numberOfLines={1}
              style={[styles.actionLabel, { color: colors.onPrimary, fontSize: scaleFont(13) }]}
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
  meta: {
    fontWeight: '600',
    marginTop: -6,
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
  featureList: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  featureRow: {
    minHeight: 40,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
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
    minWidth: 62,
    justifyContent: 'flex-end',
  },
  statusText: {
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
