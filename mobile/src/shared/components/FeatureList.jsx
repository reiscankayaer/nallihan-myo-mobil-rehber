/*
================================================================================
DOSYA: mobile/src/shared/components/FeatureList.jsx
NE YAPAR?
  Yurt imkânları, mekân özellikleri gibi kısa maddeleri alt alta, her satırda
  tek madde olacak şekilde listeler (solda küçük nokta). Maddeler " · " ile
  tek paragrafa dizildiğinde satır ortasında bölünüp dağınık görünüyordu.

  items:  olan maddeler (koyu yazı)
  missing: olmayan maddeler (soluk yazı, sağda küçük "yok")

  ayrıca joinKeepWords(parts): " · " ile birleştirir ama her parçanın içindeki
  boşlukları bölünmez boşluğa çevirir; satır yalnızca ayraçlarda kırılır.
================================================================================
*/

import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../context/ThemeContext';

export function joinKeepWords(parts, separator = '  ·  ') {
  return parts
    .filter(Boolean)
    // Boşluklar bölünmez boşluk; tire ve eğik çizginin iki yanına "kelime birleştirici":
    // "2–4–6 Kişilik Odalar" gibi parçalar satır sonunda ikiye ayrılmaz
    .map((part) => String(part).replace(/ /g, '\u00A0').replace(/([–\-/])/g, '\u2060$1\u2060'))
    .join(separator);
}

export default function FeatureList({ items = [], missing = [] }) {
  const { colors, scaleFont } = useTheme();
  if (items.length === 0 && missing.length === 0) return null;

  return (
    <View style={styles.list}>
      {items.map((item) => (
        <View key={`v-${item}`} style={styles.row}>
          <View style={[styles.dot, { backgroundColor: colors.navy }]} />
          <Text style={[styles.text, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>{item}</Text>
        </View>
      ))}
      {missing.map((item) => (
        <View key={`y-${item}`} style={styles.row}>
          <View style={[styles.dot, { backgroundColor: colors.dot }]} />
          <Text style={[styles.text, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>{item}</Text>
          <Text style={[styles.no, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>yok</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 7 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 4, height: 4, borderRadius: 2 },
  text: { flex: 1, lineHeight: 20 },
  no: { fontWeight: '600' },
});
