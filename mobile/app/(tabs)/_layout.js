/*
================================================================================
DOSYA: mobile/app/(tabs)/_layout.js
NE YAPAR?
  Uygulamanın alt navigasyon (Tab Bar) yapısını tanımlar. Tam 5 ana sekmeden
  oluşur: Üniversitemiz (index), Yurtlarımız (dorms), Yoklama (yoklama),
  Şehrimiz (city) ve Ayarlar (settings).

VERİ AKIŞI:
  - Renkler ThemeContext'ten alınır (lacivert zemin, altın aktif vurgu).
  - Aktif sekmenin üstünde altın gösterge çizgisi (TabIcon) görünür ve
    telefonda sekme değişiminde hafif dokunsal titreşim (Haptics) tetiklenir.
================================================================================
*/

import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../src/shared/context/ThemeContext';

// Varsayılan yükseklik simge + yazıya dar geliyor ve sekme adları kayboluyordu
const TAB_BAR_HEIGHT = 62;

const TABS = [
  { name: 'index', title: 'Üniversitemiz', icon: 'school' },
  { name: 'dorms', title: 'Yurtlarımız', icon: 'bed' },
  { name: 'yoklama', title: 'Yoklama', icon: 'qr-code' },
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
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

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
          height: TAB_BAR_HEIGHT + insets.bottom,
          elevation: 12,
        },
        tabBarLabelStyle: {
          fontSize: width < 380 ? 9.5 : 10, // dar telefonda "Üniversitemiz" kesilmesin
          fontWeight: '700',
          letterSpacing: 0,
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
