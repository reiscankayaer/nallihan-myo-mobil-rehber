/*
================================================================================
DOSYA: mobile/src/features/announcements/SourceTabs.jsx
NE YAPAR?
  Duyurular için yatay kaydırılabilir kategori sekmeleri. Aktif kategori
  yumuşak gri-mavi hap içinde kalın lacivert, diğerleri sade gri metindir;
  altta tam genişlik ince çizgi vardır.
================================================================================
*/

import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../shared/context/ThemeContext';

export const SOURCE_FILTERS = [
  { id: 'all', label: 'Tümü' },
  { id: 'panel', label: 'Okul Paneli' },
  { id: 'myo', label: 'Nallıhan MYO' },
  { id: 'oidb', label: 'ÖİDB' },
];

export default function SourceTabs({ active, onChange, counts }) {
  const { colors, scaleFont } = useTheme();
  return (
    <View style={[styles.bar, { borderBottomColor: colors.divider }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.content}>
        {SOURCE_FILTERS.map((f) => {
          const selected = f.id === active;
          return (
            <Pressable
              key={f.id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => onChange(f.id)}
              style={[styles.tab, selected && { backgroundColor: colors.chip }]}
            >
              <Text
                style={[
                  styles.label,
                  {
                    color: selected ? colors.navy : colors.textSecondary,
                    fontWeight: selected ? '800' : '600',
                    fontSize: scaleFont(14),
                  },
                ]}
              >
                {f.label}
                {counts ? ` ${counts[f.id] ?? 0}` : ''}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: 1, paddingVertical: 8 },
  content: { paddingHorizontal: 12, gap: 6 },
  tab: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20 },
  label: { fontVariant: ['tabular-nums'] },
});
