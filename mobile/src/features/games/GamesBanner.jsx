/*
================================================================================
DOSYA: mobile/src/features/games/GamesBanner.jsx
NE YAPAR?
  Ana sayfanın alt bölümünde yer alan lacivert-altın gradyanlı "Kampüs Oyun
  Merkezi" giriş kartıdır. Basıldığında /oyunlar ekranına yönlendirir.
================================================================================
*/

import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';

import ScalePressable from '../../shared/components/ScalePressable';
import { useTheme } from '../../shared/context/ThemeContext';

export default function GamesBanner({ onPress }) {
  const { scaleFont } = useTheme();

  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel="Kampüs Oyun Merkezi"
      onPress={onPress}
      scaleTo={0.98}
    >
      <LinearGradient
        colors={['#0E1C3D', '#162C5B', '#1E3A73']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.card}
      >
        <View style={styles.iconBox}>
          <Ionicons name="game-controller" size={24} color="#DFC070" />
        </View>
        <View style={styles.textWrap}>
          <Text style={styles.eyebrow}>MOLA ZAMANI · ÇEVRİMDIŞI</Text>
          <Text style={[styles.title, { fontSize: scaleFont(16) }]}>
            Kampüs Oyun Merkezi
          </Text>
          <Text style={[styles.sub, { fontSize: scaleFont(12) }]}>
            Block Blast · 2048 · Hafıza · Refleks
          </Text>
        </View>
        <View style={styles.cta}>
          <Text style={styles.ctaText}>Oyna</Text>
          <Ionicons name="chevron-forward" size={14} color="#0B1633" />
        </View>
      </LinearGradient>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(223, 192, 112, 0.55)',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: 'rgba(223, 192, 112, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(223, 192, 112, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: { flex: 1, gap: 2 },
  eyebrow: { color: '#DFC070', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  title: { color: '#FFFFFF', fontWeight: '800' },
  sub: { color: 'rgba(248, 250, 252, 0.8)', fontWeight: '500' },
  cta: {
    backgroundColor: '#DFC070',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ctaText: { color: '#0B1633', fontSize: 12, fontWeight: '800' },
});
