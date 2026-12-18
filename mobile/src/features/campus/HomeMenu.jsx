/*
================================================================================
DOSYA: mobile/src/features/campus/HomeMenu.jsx
NE YAPAR?
  Ana Sayfa üst barındaki ☰ düğmesiyle sağdan açılan yan menü. Eskiden ana
  sayfada yana kayan "Hızlı Erişim" kartlarında duran bağlantılar burada,
  sade satırlar halinde iki grupta durur:
    AKADEMİK: OBS, Akademik Takvim, Bölümlerimiz, Okul Yönetimi, Duyurular
    KAMPÜS:   Ders Yoklaması, Yemekhane, Ulaşım, Oyun Merkezi
  Satırlar ince çizgiyle ayrılır; balon ve kart yoktur. Arka plana veya
  Kapat'a dokununca kapanır, Android geri tuşu da kapatır.
================================================================================
*/

import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme } from '../../shared/context/ThemeContext';

const OBS_URL = 'https://obs.ankara.edu.tr';
const APP_LOGO = require('../../../assets/ankara-logo.png');

const GROUPS = [
  {
    title: 'AKADEMİK',
    items: [
      { id: 'obs', title: 'OBS', icon: 'school-outline', href: OBS_URL },
      { id: 'takvim', title: 'Akademik Takvim', icon: 'calendar-outline', route: '/takvim' },
      { id: 'bolumler', title: 'Bölümlerimiz', icon: 'library-outline', route: '/bolumler' },
      { id: 'yonetim', title: 'Okul Yönetimi', icon: 'people-outline', route: '/yonetim' },
      { id: 'duyurular', title: 'Duyurular', icon: 'megaphone-outline', route: '/duyurular' },
    ],
  },
  {
    title: 'KAMPÜS',
    items: [
      { id: 'yoklama', title: 'Ders Yoklaması', icon: 'qr-code-outline', route: '/(tabs)/yoklama' },
      { id: 'yemekhane', title: 'Yemekhane', icon: 'restaurant-outline', route: '/yemekhane' },
      { id: 'ulasim', title: 'Ulaşım', icon: 'bus-outline', route: '/ulasim' },
      { id: 'oyunlar', title: 'Oyun Merkezi', icon: 'game-controller-outline', route: '/oyunlar' },
    ],
  },
];

export default function HomeMenu({ visible, onClose }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors, scaleFont } = useTheme();
  const panelW = Math.min(320, Math.round(width * 0.84));
  const slide = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(slide, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else if (mounted) {
      Animated.timing(slide, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(() => setMounted(false));
    }
  }, [visible, mounted, slide]);

  const go = (item) => {
    onClose();
    if (item.href) Linking.openURL(item.href).catch(() => {});
    else router.push(item.route);
  };

  if (!mounted) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: slide }]}>
        <Pressable accessibilityLabel="Menüyü kapat" style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>

      <Animated.View
        style={[
          styles.panel,
          {
            width: panelW,
            backgroundColor: colors.card,
            paddingTop: Math.max(insets.top, 12) + 6,
            paddingBottom: Math.max(insets.bottom, 12),
            transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [panelW, 0] }) }],
          },
        ]}
      >
        <View style={[styles.head, { borderBottomColor: colors.border }]}>
          <Text style={[styles.headTitle, { color: colors.navy, fontSize: scaleFont(20) }]}>Menü</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={24} color={colors.navy} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {GROUPS.map((group) => (
            <View key={group.title} style={styles.group}>
              <Text style={[styles.groupTitle, { color: colors.textSecondary, fontSize: scaleFont(11.5) }]}>
                {group.title}
              </Text>
              {group.items.map((item, index) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={item.title}
                  onPress={() => go(item)}
                  style={({ pressed }) => [
                    styles.row,
                    index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                    pressed && { opacity: 0.55 },
                  ]}
                >
                  <Ionicons name={item.icon} size={19} color={colors.navy} />
                  <Text style={[styles.rowText, { color: colors.textPrimary, fontSize: scaleFont(15.5) }]}>
                    {item.title}
                  </Text>
                  {item.href ? <Ionicons name="open-outline" size={15} color={colors.textSecondary} /> : null}
                </Pressable>
              ))}
            </View>
          ))}
        </ScrollView>

        <View style={[styles.foot, { borderTopColor: colors.border }]}>
          <Image source={APP_LOGO} style={styles.footLogo} resizeMode="contain" />
          <Text style={[styles.footText, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
            Ankara Üniversitesi · Nallıhan MYO
          </Text>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(10, 18, 38, 0.38)' },
  panel: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: -4, height: 0 },
    elevation: 16,
  },
  head: {
    minHeight: 52,
    marginHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headTitle: { fontWeight: '800' },
  body: { paddingHorizontal: 22, paddingBottom: 16 },
  group: { paddingTop: 22 },
  groupTitle: { fontWeight: '800', letterSpacing: 1, paddingBottom: 4 },
  row: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 14 },
  rowText: { flex: 1, fontWeight: '600' },
  foot: {
    marginHorizontal: 22,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  footLogo: { width: 24, height: 24 },
  footText: { flex: 1 },
});
