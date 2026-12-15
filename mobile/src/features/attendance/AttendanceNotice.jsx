/*
================================================================================
DOSYA: mobile/src/features/attendance/AttendanceNotice.jsx
NE YAPAR?
  Yoklama sekmesinin ortak bilgi kartıdır: simge, başlık, açıklama ve isteğe
  bağlı tek buton.
================================================================================
*/

import { StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import ScalePressable from '../../shared/components/ScalePressable';
import { useTheme } from '../../shared/context/ThemeContext';

export default function AttendanceNotice({ icon, title, text, actionLabel, onAction }) {
  const { colors, scaleFont } = useTheme();

  return (
    <View style={styles.wrap}>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.iconCircle, { backgroundColor: colors.accentSoft }]}>
          <Ionicons name={icon} size={40} color={colors.accent} />
        </View>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.textPrimary, fontSize: scaleFont(20) }]}
        >
          {title}
        </Text>
        <Text style={[styles.text, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>
          {text}
        </Text>
        {actionLabel ? (
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            onPress={onAction}
            style={[styles.button, { backgroundColor: '#12234A' }]}
          >
            <Text style={[styles.buttonText, { fontSize: scaleFont(16) }]}>{actionLabel}</Text>
          </ScalePressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 18,
    padding: 24,
    gap: 12,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontWeight: '800',
    textAlign: 'center',
  },
  text: {
    lineHeight: 22,
    textAlign: 'center',
  },
  button: {
    width: '100%',
    minHeight: 48,
    marginTop: 4,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
