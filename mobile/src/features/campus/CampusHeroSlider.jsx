/*
================================================================================
DOSYA: mobile/src/features/campus/CampusHeroSlider.jsx
NE YAPAR?
  Ana Sayfa'nın en üstündeki kampüs tanıtım videosu. Yalnızca video vardır
  (fotoğraf geçişi, sayaç ve rozet yok): kartta sessiz ve döngüde oynar,
  sol altta sade "Nallıhan MYO" yazısı durur. Sağ üstteki düğme ya da videoya
  dokunmak videoyu YATAY tam ekranda, sesli ve kontrollü açar.
  Sekme odakta değilken video durur (pil ve veri tasarrufu).
================================================================================
*/

import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme } from '../../shared/context/ThemeContext';
import LocalHeroVideo from '../../shared/components/LocalHeroVideo';

const CAMPUS_VIDEO = require('../../../assets/videos/campus-intro.mp4');

export default function CampusHeroSlider() {
  const { scaleFont } = useTheme();
  const [isFocused, setIsFocused] = useState(true);
  const videoRef = useRef(null);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );

  const openLandscape = () => videoRef.current?.enterFullscreen();

  return (
    <View style={styles.frame}>
      <LocalHeroVideo ref={videoRef} source={CAMPUS_VIDEO} active={isFocused} loop />

      <LinearGradient
        pointerEvents="none"
        colors={['rgba(8, 12, 24, 0)', 'rgba(8, 12, 24, 0.62)']}
        style={styles.shade}
      />

      {/* Videonun tamamı dokunulabilir: yatay tam ekranda aç */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Kampüs videosunu yatay tam ekranda izle"
        onPress={openLandscape}
        style={StyleSheet.absoluteFill}
      />

      <Text pointerEvents="none" style={[styles.caption, { fontSize: scaleFont(14) }]}>
        Nallıhan MYO
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Yatay tam ekran"
        onPress={openLandscape}
        hitSlop={8}
        style={styles.expandBtn}
      >
        <Ionicons name="expand-outline" size={16} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#0E1629',
  },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%' },
  caption: {
    position: 'absolute',
    left: 14,
    bottom: 12,
    color: '#FFFFFF',
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  expandBtn: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(8, 12, 24, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
