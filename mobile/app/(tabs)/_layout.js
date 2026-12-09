/*
================================================================================
DOSYA: mobile/app/(tabs)/_layout.js
NE YAPAR?
  Uygulamanın alt navigasyon (Tab Bar) yapısını tanımlar. Tam 4 ana sekmeden
  oluşur: Üniversitemiz (index), Yurtlarımız (dorms), Şehrimiz (city) ve
  Ayarlar (settings).

VERİ AKIŞI:
  - Renkler ThemeContext'ten alınır (lacivert zemin, altın aktif vurgu).
  - Aktif sekmenin üstünde altın gösterge çizgisi (TabIcon) görünür ve
    telefonda sekme değişiminde hafif dokunsal titreşim (Haptics) tetiklenir.
================================================================================
*/

import { Platform, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../src/shared/context/ThemeContext';

const TABS = [
  { name: 'index', title: 'Üniversitemiz', icon: 'school' },
  { name: 'dorms', title: 'Yurtlarımız', icon: 'bed' },
  { name: 'city', title: 'Şehrimiz', icon: 'map' },
  { name: 'settings', title: 'Ayarlar', icon: 'settings' },
];

function TabIcon({ name, color, focused, size, accent }) {
  return (
    <View style={styles.iconWrap}>
      {focused ? <View style={[styles.indicator, { backgroundColor: accent }]} /> : null}
      <Ionicons
        name={focused ? name : `${name}-outline`}
        size={focused ? size + 1 : size}
        color={color}
      />
    </View>
  );
}

export default function TabLayout() {
  const { colors, ready } = useTheme();

  if (!ready) return null;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.tabActive,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: 'rgba(223, 192, 112, 0.35)',
          borderTopWidth: 1,
          paddingTop: 4,
          elevation: 12,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          letterSpacing: 0.2,
          marginBottom: Platform.OS === 'web' ? 4 : 2,
        },
      }}
      screenListeners={{
        tabPress: () => {
          if (Platform.OS !== 'web') {
            Haptics.selectionAsync().catch(() => {});
          }
        },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarAccessibilityLabel: tab.title,
            tabBarIcon: ({ color, focused, size }) => (
              <TabIcon
                name={tab.icon}
                color={color}
                focused={focused}
                size={size}
                accent={colors.tabActive}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 2,
  },
  indicator: {
    position: 'absolute',
    top: -6,
    width: 24,
    height: 3,
    borderRadius: 2,
  },
});
