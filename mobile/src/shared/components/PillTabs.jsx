/*
================================================================================
DOSYA: mobile/src/shared/components/PillTabs.jsx
NE YAPAR?
  Uygulama genelindeki sade kategori sekmeleri (Duyurular sekmeleriyle aynı
  dil): yatay kaydırılabilir; aktif seçenek yumuşak gri-mavi hap içinde kalın
  lacivert, diğerleri sade gri metin. İsteğe bağlı küçük ikon ve alt çizgi.
  Yurtlar, Şehir ve filtre satırlarında kullanılır.

  items: [{ id, label, icon? }]  (icon: MaterialCommunityIcons adı)
  size: 'md' (ana kategori) | 'sm' (alt filtre)
================================================================================
*/

import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { useTheme } from '../context/ThemeContext';

export default function PillTabs({ items, active, onChange, size = 'md', underline = false, inset = 0 }) {
  const { colors, scaleFont } = useTheme();
  const small = size === 'sm';

  const row = (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingHorizontal: inset, gap: small ? 4 : 6 }]}
    >
      {items.map((item) => {
        const selected = item.id === active;
        const color = selected ? colors.navy : colors.textSecondary;
        return (
          <Pressable
            key={item.id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => {
              if (selected) return;
              if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
              onChange(item.id);
            }}
            style={[
              styles.tab,
              small ? styles.tabSm : styles.tabMd,
              selected && { backgroundColor: colors.chip },
            ]}
          >
            {item.icon ? (
              <MaterialCommunityIcons name={item.icon} size={small ? 15 : 17} color={color} />
            ) : null}
            <Text
              numberOfLines={1}
              style={{
                color,
                fontWeight: selected ? '800' : '600',
                fontSize: scaleFont(small ? 13 : 14),
              }}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );

  if (!underline) return row;
  return <View style={[styles.bar, { borderBottomColor: colors.divider }]}>{row}</View>;
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: 1, paddingBottom: 8 },
  content: { alignItems: 'center' },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 20 },
  tabMd: { paddingHorizontal: 14, paddingVertical: 9 },
  tabSm: { paddingHorizontal: 12, paddingVertical: 7 },
});
