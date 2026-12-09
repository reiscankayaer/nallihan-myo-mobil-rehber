/*
================================================================================
DOSYA: mobile/src/shared/components/ScreenFrame.js
NE YAPAR?
  Sekme ekranlarının ortak iskeletidir. Çentik/durum çubuğu güvenli alanını
  (SafeAreaView), arka plan şeffaf logosunu (LogoWatermark) ve kaydırılabilir
  içerik alanını (ScrollView) tek yerde standartlaştırır.
================================================================================
*/

import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../context/ThemeContext';
import LogoWatermark from './LogoWatermark';

export default function ScreenFrame({ children, refreshControl, contentStyle }) {
  const { colors } = useTheme();

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.frame, { backgroundColor: colors.background }]}
    >
      <LogoWatermark />
      <ScrollView
        style={styles.scroller}
        contentContainerStyle={[styles.content, contentStyle]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  frame: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  scroller: {
    flex: 1,
    minHeight: 0,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 28,
    gap: 14,
  },
});
