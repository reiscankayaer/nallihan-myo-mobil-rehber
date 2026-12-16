/*
================================================================================
DOSYA: mobile/src/features/games/GameOverOverlay.jsx
NE YAPAR?
  Oyun bittiğinde (yer kalmadı, hamle kalmadı, tüm kartlar eşleşti) oyun
  alanının TAMAMINI örten ortak "oyun sonu" katmanıdır. Ortadaki panelde başlık,
  skor kutuları (skor, rekor vb.) ve tek bir "Tekrar Oyna" butonu bulunur.

YERLEŞİM VE KATMAN (STACKING) KURALLARI:
  - Oyunun en dış kapsayıcısının (position: 'relative') SON çocuğu olarak
    çizilmelidir; böylece skor satırı, tepsi, yön tuşları dahil her şeyin
    üstünde kalır. zIndex web'de ve iOS'ta kardeşlerin önüne geçirir.
  - Perde (scrim) dokunmaları kendisi üstlenir (onStartShouldSetResponder),
    altındaki hücreler, sürüklenebilir parçalar ve butonlar basılamaz.
  - Panel opaktır: tahtadaki taşlar yazıların arkasından görünüp karışmaz.
  - Yazılar numberOfLines ile sınırlıdır; dar ekranda ve büyük yazı boyutunda
    taşmaz.
================================================================================
*/

import { StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import ScalePressable from '../../shared/components/ScalePressable';
import { useTheme } from '../../shared/context/ThemeContext';

export default function GameOverOverlay({
  icon = 'flag-outline',
  title,
  message,
  stats = [],
  onRestart,
  buttonLabel = 'Tekrar Oyna',
}) {
  const { colors, isDark, scaleFont } = useTheme();

  return (
    <View
      style={[
        styles.scrim,
        { backgroundColor: isDark ? 'rgba(3, 7, 18, 0.82)' : 'rgba(11, 22, 51, 0.72)' },
      ]}
      onStartShouldSetResponder={() => true}
      accessibilityViewIsModal
      accessibilityLiveRegion="polite"
    >
      <View style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.accent }]}>
        <View style={styles.iconCircle}>
          <Ionicons name={icon} size={28} color="#DFC070" />
        </View>

        <Text
          accessibilityRole="header"
          numberOfLines={2}
          style={[styles.title, { color: colors.textPrimary, fontSize: scaleFont(21) }]}
        >
          {title}
        </Text>

        {message ? (
          <Text
            numberOfLines={3}
            style={[styles.message, { color: colors.textSecondary, fontSize: scaleFont(13) }]}
          >
            {message}
          </Text>
        ) : null}

        {stats.length > 0 ? (
          <View style={styles.statsRow}>
            {stats.map((stat) => (
              <View
                key={stat.label}
                style={[
                  styles.statBox,
                  {
                    backgroundColor: colors.surface,
                    borderColor: stat.highlight ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.statLabel,
                    { color: stat.highlight ? colors.accent : colors.textSecondary },
                  ]}
                >
                  {stat.label}
                </Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.6}
                  style={[styles.statVal, { color: colors.textPrimary, fontSize: scaleFont(18) }]}
                >
                  {stat.value}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel={buttonLabel}
          onPress={onRestart}
          style={styles.button}
        >
          <Ionicons name="refresh" size={18} color="#0B1633" />
          <Text numberOfLines={1} style={[styles.buttonText, { fontSize: scaleFont(15) }]}>
            {buttonLabel}
          </Text>
        </ScalePressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 16,
  },
  panel: {
    width: '100%',
    maxWidth: 320,
    borderWidth: 1.5,
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 20,
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#12234A',
    borderWidth: 1,
    borderColor: 'rgba(223, 192, 112, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontWeight: '800', textAlign: 'center' },
  message: { textAlign: 'center', lineHeight: 19 },
  statsRow: { width: '100%', flexDirection: 'row', gap: 8 },
  statBox: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  statLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  statVal: { fontWeight: '800', marginTop: 2 },
  button: {
    width: '100%',
    minHeight: 48,
    marginTop: 4,
    borderRadius: 999,
    backgroundColor: '#DFC070',
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonText: { color: '#0B1633', fontWeight: '800' },
});
