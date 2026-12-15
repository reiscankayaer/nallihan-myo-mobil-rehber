/*
================================================================================
DOSYA: mobile/app/(tabs)/_layout.js
NE YAPAR?
  Uygulamanın 5 sekmeli, ortası kavisli ve büyük butonlu alt navigasyon
  (Tab Bar) yapısını tanımlar.
  Sıralama (soldan sağa):
    Yurtlarımız -> Yoklama -> [Üniversitemiz] -> Şehrimiz -> Ayarlar
  İlk açılış her zaman ortadaki "Üniversitemiz" (index) sekmesidir.
================================================================================
*/

import { useEffect, useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../../src/shared/context/ThemeContext';

const BAR_HEIGHT = 64;
const ARCH_HEIGHT = 24;
const CENTER_SIZE = 58;
const NATIVE = Platform.OS !== 'web';

const TABS = [
  { name: 'dorms', title: 'Yurtlarımız', icon: 'bed' },
  { name: 'yoklama', title: 'Yoklama', icon: 'qr-code' },
  { name: 'index', title: 'Üniversitemiz', icon: 'school', isCenter: true },
  { name: 'city', title: 'Şehrimiz', icon: 'map' },
  { name: 'settings', title: 'Ayarlar', icon: 'settings' },
];

function TabItem({ tab, focused, onPress, onLongPress, colors, compact }) {
  const anim = useRef(new Animated.Value(focused ? 1 : 0)).current;
  const press = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: focused ? 1 : 0,
      friction: 7,
      tension: 120,
      useNativeDriver: NATIVE,
    }).start();
  }, [focused, anim]);

  const handlePressIn = () => {
    Animated.spring(press, {
      toValue: 0.9,
      friction: 7,
      tension: 180,
      useNativeDriver: NATIVE,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(press, {
      toValue: 1,
      friction: 6,
      tension: 140,
      useNativeDriver: NATIVE,
    }).start();
  };

  if (tab.isCenter) {
    const lift = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -4] });
    const scale = anim.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.05] });

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={focused ? { selected: true } : {}}
        accessibilityLabel={tab.title}
        onPress={onPress}
        onLongPress={onLongPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={styles.centerSlot}
      >
        <Animated.View
          style={[
            styles.centerBtn,
            {
              backgroundColor: focused ? colors.tabActive : '#142954',
              borderColor: focused ? '#FFF3CC' : 'rgba(223, 192, 112, 0.75)',
              transform: [{ translateY: lift }, { scale: Animated.multiply(scale, press) }],
            },
          ]}
        >
          <Ionicons
            name={focused ? tab.icon : `${tab.icon}-outline`}
            size={26}
            color={focused ? '#0F1F42' : '#DFC070'}
          />
        </Animated.View>
        <Text
          numberOfLines={1}
          style={[
            styles.centerLabel,
            {
              color: focused ? colors.tabActive : colors.tabInactive,
              fontSize: compact ? 9.5 : 10,
            },
          ]}
        >
          {tab.title}
        </Text>
      </Pressable>
    );
  }

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -3] });
  const iconScale = anim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
  const dotOpacity = anim;
  const color = focused ? colors.tabActive : colors.tabInactive;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={focused ? { selected: true } : {}}
      accessibilityLabel={tab.title}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={styles.sideSlot}
    >
      <Animated.View
        style={[
          styles.sideInner,
          { transform: [{ translateY }, { scale: Animated.multiply(iconScale, press) }] },
        ]}
      >
        <Ionicons name={focused ? tab.icon : `${tab.icon}-outline`} size={21} color={color} />
      </Animated.View>
      <Text
        numberOfLines={1}
        style={[styles.sideLabel, { color, fontSize: compact ? 9 : 10 }]}
      >
        {tab.title}
      </Text>
      <Animated.View
        style={[
          styles.activeDot,
          {
            backgroundColor: colors.tabActive,
            opacity: dotOpacity,
            transform: [{ scaleX: dotOpacity }],
          },
        ]}
      />
    </Pressable>
  );
}

function CurvedTabBar({ state, descriptors, navigation }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const safeW = Math.max(width || 390, 320);
  const bottomPad = Platform.OS === 'web' ? 6 : Math.max(insets.bottom, 6);
  const totalHeight = BAR_HEIGHT + bottomPad;
  const svgHeight = totalHeight + ARCH_HEIGHT;

  // Ortadan yukarı doğru kavisli kubbe yolu
  const mid = safeW / 2;
  const archHalf = Math.min(safeW * 0.17, 68);
  const fillPath = [
    `M 0 ${ARCH_HEIGHT}`,
    `L ${mid - archHalf} ${ARCH_HEIGHT}`,
    `C ${mid - archHalf * 0.55} ${ARCH_HEIGHT}, ${mid - archHalf * 0.42} 2, ${mid} 2`,
    `C ${mid + archHalf * 0.42} 2, ${mid + archHalf * 0.55} ${ARCH_HEIGHT}, ${mid + archHalf} ${ARCH_HEIGHT}`,
    `L ${safeW} ${ARCH_HEIGHT}`,
    `L ${safeW} ${svgHeight}`,
    `L 0 ${svgHeight}`,
    'Z',
  ].join(' ');

  const strokePath = [
    `M 0 ${ARCH_HEIGHT}`,
    `L ${mid - archHalf} ${ARCH_HEIGHT}`,
    `C ${mid - archHalf * 0.55} ${ARCH_HEIGHT}, ${mid - archHalf * 0.42} 2, ${mid} 2`,
    `C ${mid + archHalf * 0.42} 2, ${mid + archHalf * 0.55} ${ARCH_HEIGHT}, ${mid + archHalf} ${ARCH_HEIGHT}`,
    `L ${safeW} ${ARCH_HEIGHT}`,
  ].join(' ');

  const compact = safeW < 380;

  return (
    <View style={[styles.barContainer, { height: totalHeight, paddingBottom: bottomPad }]}>
      <Svg
        width={safeW}
        height={svgHeight}
        style={[styles.svgBg, { top: -ARCH_HEIGHT }]}
        pointerEvents="none"
      >
        <Path d={fillPath} fill={colors.tabBar} />
        <Path d={strokePath} fill="none" stroke="rgba(223, 192, 112, 0.45)" strokeWidth={1.2} />
      </Svg>

      <View style={styles.row}>
        {state.routes.map((route, index) => {
          const tab = TABS.find((item) => item.name === route.name);
          if (!tab) return null;
          const focused = state.index === index;

          const onPress = () => {
            if (Platform.OS !== 'web') {
              Haptics.selectionAsync().catch(() => {});
            }
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <TabItem
              key={route.key}
              tab={tab}
              focused={focused}
              onPress={onPress}
              onLongPress={onLongPress}
              colors={colors}
              compact={compact}
            />
          );
        })}
      </View>
    </View>
  );
}

export default function TabLayout() {
  const { ready } = useTheme();

  if (!ready) return null;

  return (
    <Tabs
      initialRouteName="index"
      tabBar={(props) => <CurvedTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
          }}
        />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  barContainer: {
    width: '100%',
    position: 'relative',
    overflow: 'visible',
    zIndex: 20,
    elevation: 16,
  },
  svgBg: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    paddingHorizontal: 4,
  },
  sideSlot: {
    flex: 1,
    height: BAR_HEIGHT - 4,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 4,
  },
  sideInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideLabel: {
    marginTop: 3,
    fontWeight: '700',
    letterSpacing: 0,
  },
  activeDot: {
    marginTop: 3,
    width: 16,
    height: 2.5,
    borderRadius: 2,
  },
  centerSlot: {
    flex: 1.15,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 2,
    marginTop: -ARCH_HEIGHT,
  },
  centerBtn: {
    width: CENTER_SIZE,
    height: CENTER_SIZE,
    borderRadius: CENTER_SIZE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
  },
  centerLabel: {
    marginTop: 4,
    fontWeight: '800',
    letterSpacing: 0,
  },
});
