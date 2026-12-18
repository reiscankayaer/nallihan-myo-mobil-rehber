/*
================================================================================
DOSYA: mobile/app/(tabs)/_layout.js
NE YAPAR?
  Uygulamanın 5 sekmeli alt navigasyonunu (Tab Bar) tanımlar.
  Sıralama (soldan sağa):
    Yurtlar -> Yoklama -> Kampüs -> Şehir -> Ayarlar
  İlk açılış her zaman "Kampüs" (index) sekmesidir.

TASARIM ("YUVARLANAN" ÇENTİK):
  - Beyaz alt çubuk (koyu temada #0F172A) ve üst kenarında içbükey dalga
    çentiği; çentiğin içinde çubuğun üstüne taşan yuvarlak buton durur.
  - Çentik ve yuvarlak buton sabit ortada değildir: hangi sekmeye
    basılırsa Animated.spring ile yatayda kayarak o sekmenin üstüne geçer.
    Buton kayarken her sekme adımında bir tur döner (yuvarlanma hissi) ve
    yeni ikon küçükten büyüyerek oturur; telefonda hafif haptic verilir.
  - Performans: çentik 3 ekran genişliğinde tek bir SVG'dir; animasyon SVG
    yolunu yeniden çizmez, yalnızca translateX ile kaydırır (native driver).
  - Pasif sekmelerde sade ikon + kesilmeyen tek kelime 10px etiket; aktif
    sekmenin ikonu yukarıdaki çemberde, etiketi altta kalın lacivert.

YERLEŞİM (ÇAKIŞMA KORUMASI):
  - Çubuk ekran akışında, sekme içeriğinin ALTINDA durur (absolute değildir);
    ev çubuğu / gezinme alanı (insets.bottom) çubuğun kendi iç boşluğundadır.
  - Yuvarlak buton çubuğun üst çizgisinden RISE kadar yukarı taşar. Yoklama
    sekmesinde bu taşma payı da çubuğun yüksekliğine eklenir; böylece
    BurdayımAPP WebView/iframe'i butonun üst sınırında biter ve giriş butonu
    ya da kendi menüleri hiçbir şeyin altında kalmaz. Diğer sekmelerde buton
    kaydırılabilir içeriğin alt boşluğunun üstüne taşar.
================================================================================
*/

import { useEffect, useRef, useState } from 'react';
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
import { Tabs, usePathname, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../../src/shared/context/ThemeContext';
import { attendancePageBg } from '../../src/features/attendance/embedTheme';

const NATIVE = Platform.OS !== 'web';
const BAR_HEIGHT = 52; // içerik yüksekliği (alt güvenli alan hariç)
const CIRCLE = 44; // yuvarlak butonun çapı
const RISE = 18; // butonun çubuk üst çizgisinden yukarı taşma payı
const NOTCH_DEPTH = 29; // çentiğin çubuk içine inme derinliği
const NOTCH_HALF = 47; // çentiğin üst kenardaki yarı genişliği

const TAB_THEME = {
  light: {
    surface: '#FFFFFF',
    line: '#E4E9F0',
    inactive: '#64748B',
    active: '#162C5B',
    circle: '#FFFFFF',
    ring: '#162C5B',
  },
  dark: {
    surface: '#0F172A',
    line: '#1E293B',
    inactive: '#7C8AA5',
    active: '#E5B84B',
    circle: '#0F172A',
    ring: '#E5B84B',
  },
};

const TABS = [
  { name: 'dorms', title: 'Yurtlar', icon: 'bed', route: '/(tabs)/dorms' },
  { name: 'yoklama', title: 'Yoklama', icon: 'qr-code', route: '/(tabs)/yoklama' },
  { name: 'index', title: 'Kampüs', icon: 'school', route: '/(tabs)' },
  { name: 'city', title: 'Şehir', icon: 'map', route: '/(tabs)/city' },
  { name: 'settings', title: 'Ayarlar', icon: 'settings', route: '/(tabs)/settings' },
];

function isTabFocused(tabName, pathname) {
  const clean = (pathname || '').replace(/\/+$/, '');
  if (tabName === 'index') {
    return clean === '' || clean === '/' || clean === '/(tabs)' || clean === '/index';
  }
  return clean === `/(tabs)/${tabName}` || clean === `/${tabName}`;
}

// Ortası (cx) çentikli çubuk yolu. Genişlik 3W çizilir, translateX ile kaydırılır.
function notchPath(totalW, height) {
  const cx = totalW / 2;
  const y = 0.5; // 1px üst çizginin tam piksele oturması için
  const s = NOTCH_HALF;
  const d = NOTCH_DEPTH;
  return [
    `M 0 ${y}`,
    `L ${cx - s} ${y}`,
    `C ${cx - s * 0.55} ${y}, ${cx - s * 0.62} ${d}, ${cx} ${d}`,
    `C ${cx + s * 0.62} ${d}, ${cx + s * 0.55} ${y}, ${cx + s} ${y}`,
    `L ${totalW} ${y}`,
    `L ${totalW} ${height}`,
    `L 0 ${height}`,
    'Z',
  ].join(' ');
}

function notchStroke(totalW) {
  const cx = totalW / 2;
  const y = 0.5;
  const s = NOTCH_HALF;
  const d = NOTCH_DEPTH;
  return [
    `M 0 ${y}`,
    `L ${cx - s} ${y}`,
    `C ${cx - s * 0.55} ${y}, ${cx - s * 0.62} ${d}, ${cx} ${d}`,
    `C ${cx + s * 0.62} ${d}, ${cx + s * 0.55} ${y}, ${cx + s} ${y}`,
    `L ${totalW} ${y}`,
  ].join(' ');
}

function AppTabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowW } = useWindowDimensions();
  const [barW, setBarW] = useState(windowW || 390);
  const palette = isDark ? TAB_THEME.dark : TAB_THEME.light;
  // Yoklama'da çubuğun arkası ve taşma payı gömülü sayfanın zeminiyle aynı renktedir
  const yoklamaBg = attendancePageBg(isDark);

  const activeIndex = Math.max(0, TABS.findIndex((tab) => isTabFocused(tab.name, pathname)));
  const onYoklama = isTabFocused('yoklama', pathname);
  const bottomPad = Platform.OS === 'web' ? 6 : Math.max(insets.bottom, 6);
  const barH = BAR_HEIGHT + bottomPad;
  const slotW = barW / TABS.length;

  // pos: aktif sekme sırası (0-4) üzerinde yaylı kayma; pop: yeni ikonun oturması
  const pos = useRef(new Animated.Value(activeIndex)).current;
  const pop = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(pos, {
      toValue: activeIndex,
      tension: 70,
      friction: 11,
      useNativeDriver: NATIVE,
    }).start();
    pop.setValue(0.55);
    Animated.spring(pop, {
      toValue: 1,
      tension: 160,
      friction: 7,
      useNativeDriver: NATIVE,
    }).start();
  }, [activeIndex, pos, pop]);

  const notchX = Animated.add(Animated.multiply(pos, slotW), slotW / 2 - barW * 1.5);
  const circleX = Animated.add(Animated.multiply(pos, slotW), slotW / 2 - CIRCLE / 2);
  // Her sekme adımında tam bir tur: duruşta ikon hep dik kalır
  const spin = pos.interpolate({
    inputRange: [0, TABS.length - 1],
    outputRange: ['0deg', `${360 * (TABS.length - 1)}deg`],
  });

  // Durum çubuğu rengi kök düzende temaya göre ayarlanır: Kampüs'teki adalı üst bar
  // açık zeminin üstünde yüzdüğü için artık ayrıca açık renk istemez
  const activeTab = TABS[activeIndex];

  return (
    <View
      // Yoklama'da çubuğun arkası (yuvarlak butonun çukuru) da sayfanın zemin rengindedir
      style={[styles.wrap, onYoklama ? { backgroundColor: yoklamaBg } : null]}
      onLayout={(e) => {
        const w = Math.round(e.nativeEvent.layout.width);
        if (w > 0 && w !== barW) setBarW(w);
      }}
    >
      {/* Yoklama: butonun taşma payı akışa dahil edilir, iframe bunun üstünde biter.
          Pay, BurdayımAPP sayfasıyla aynı renktedir; ayrı bir şerit gibi görünmez. */}
      {onYoklama ? (
        <View style={{ height: RISE, backgroundColor: yoklamaBg }} pointerEvents="none" />
      ) : null}

      <View style={[styles.barArea, { height: barH }]}>
        <Animated.View
          pointerEvents="none"
          style={[styles.svgHolder, { width: barW * 3, transform: [{ translateX: notchX }] }]}
        >
          <Svg width={barW * 3} height={barH}>
            <Path d={notchPath(barW * 3, barH)} fill={palette.surface} />
            <Path d={notchStroke(barW * 3)} fill="none" stroke={palette.line} strokeWidth={1} />
          </Svg>
        </Animated.View>

        <View style={[styles.row, { paddingBottom: bottomPad }]}>
          {TABS.map((tab, index) => {
            const focused = index === activeIndex;
            const color = focused ? palette.active : palette.inactive;
            return (
              <Pressable
                key={tab.name}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={tab.title}
                onPress={() => {
                  if (NATIVE) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  if (!focused) router.replace(tab.route);
                }}
                style={styles.slot}
              >
                <Ionicons
                  name={`${tab.icon}-outline`}
                  size={19}
                  color={color}
                  style={{ opacity: focused ? 0 : 1 }}
                />
                <Text
                  numberOfLines={1}
                  style={[styles.label, { color, fontWeight: focused ? '800' : '500' }]}
                >
                  {tab.title}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Çentiğin içinde kayıp yuvarlanan yükseltilmiş buton */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.circle,
          {
            top: onYoklama ? 0 : -RISE,
            backgroundColor: palette.circle,
            borderColor: palette.ring,
            transform: [{ translateX: circleX }, { rotate: spin }],
          },
        ]}
      >
        <Animated.View style={{ transform: [{ scale: pop }] }}>
          <Ionicons name={activeTab.icon} size={19} color={palette.active} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

export default function TabLayout() {
  const { ready } = useTheme();

  if (!ready) return null;

  return (
    <Tabs
      initialRouteName="index"
      tabBar={() => <AppTabBar />}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.title }} />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    position: 'relative',
    overflow: 'visible',
    zIndex: 20,
  },
  barArea: {
    width: '100%',
    overflow: 'hidden',
  },
  svgHolder: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
  },
  slot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 5,
    gap: 3,
  },
  label: {
    fontSize: 10,
    letterSpacing: 0,
  },
  circle: {
    position: 'absolute',
    left: 0,
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
