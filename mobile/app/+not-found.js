/*
================================================================================
DOSYA: mobile/app/+not-found.js
NE YAPAR?
  Tanımsız bir adrese (ör. /olmayan-sayfa) gidildiğinde Expo Router'ın
  İngilizce "Unmatched Route" sayfası yerine gösterilen Türkçe ekrandır.
  Tek bir buton kullanıcıyı ana sekmeye (Üniversitemiz) geri götürür.
================================================================================
*/

import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import ScalePressable from '../src/shared/components/ScalePressable';
import { useTheme } from '../src/shared/context/ThemeContext';

export default function NotFoundScreen() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Ionicons name="compass-outline" size={44} color={colors.accent} />
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: colors.textPrimary, fontSize: scaleFont(20) }]}
      >
        Sayfa bulunamadı
      </Text>
      <Text style={[styles.text, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
        Aradığınız sayfa taşınmış veya hiç var olmamış olabilir.
      </Text>
      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel="Ana sayfaya dön"
        onPress={() => router.replace('/')}
        style={[styles.button, { backgroundColor: colors.headerBg, borderColor: colors.accent }]}
      >
        <Ionicons name="home-outline" size={18} color="#DFC070" />
        <Text style={[styles.buttonText, { fontSize: scaleFont(15) }]}>Ana Sayfaya Dön</Text>
      </ScalePressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 12,
  },
  title: {
    fontWeight: '700',
    textAlign: 'center',
  },
  text: {
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 360,
  },
  button: {
    marginTop: 8,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
