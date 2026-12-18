/*
================================================================================
DOSYA: mobile/src/shared/components/SectionTitle.jsx
NE YAPAR?
  Referans tasarımdaki bölüm başlığı: kalın lacivert başlık, hemen altında
  ince 1px yatay ayırıcı çizgi. İsteğe bağlı sağda metin eylemi.
================================================================================
*/

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../context/ThemeContext';

export default function SectionTitle({ title, actionLabel, onAction, style }) {
  const { colors, scaleFont } = useTheme();
  return (
    <View style={[styles.wrap, style]}>
      <View style={styles.row}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.navy, fontSize: scaleFont(22) }]}>
          {title}
        </Text>
        {actionLabel && onAction ? (
          <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10}>
            <Text style={[styles.action, { color: colors.navy, fontSize: scaleFont(13) }]}>{actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={[styles.line, { backgroundColor: colors.divider }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  title: { fontWeight: '800', letterSpacing: 0.2 },
  action: { fontWeight: '700', paddingBottom: 3 },
  line: { height: 1, marginTop: 10 },
});
