/*
================================================================================
DOSYA: mobile/src/shared/components/LogoWatermark.jsx
NE YAPAR?
  Tüm ana ve alt ekranların sağ alt arka planında Ankara Üniversitesi logosunun
  yarısını düşük şeffaflıkta (watermark) gösteren dekoratif katmandır.
  pointerEvents="none" sayesinde dokunma/kaydırma olaylarını asla engellemez.
================================================================================
*/

import { Image, StyleSheet, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';

const APP_LOGO = require('../../../assets/ankara-logo.png');

export default function LogoWatermark() {
  const { isDark } = useTheme();

  return (
    <View pointerEvents="none" style={styles.layer}>
      <View style={[styles.crestMask, { opacity: isDark ? 0.08 : 0.065 }]}>
        <Image source={APP_LOGO} style={styles.crestImg} resizeMode="cover" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  crestMask: {
    position: 'absolute',
    right: -165,
    bottom: 36,
    width: 340,
    height: 340,
    borderRadius: 170,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  crestImg: {
    width: 340,
    height: 340,
    transform: [{ scale: 1.18 }],
  },
});
