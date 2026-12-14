/*
================================================================================
DOSYA: mobile/app/_layout.js
NE YAPAR?
  Uygulamanın kök (en dış) düzen ve açılış kapısıdır. Tüm ekranlar buradan
  geçerek açılır. Açılış sırasını yönetir:
    1) ErrorBoundary (beklenmeyen hatalarda uygulamanın çökmesini engeller)
    2) AnimatedSplash (gradyanlı kurumsal açılış ekranı)
    3) İlk kurulumsa OnboardingScreen (tanıtım slaytları)
    4) ThemedShell (ana navigasyon yığını + global çevrimdışı uyarı modalı)

VERİ AKIŞI:
  - ThemeProvider tüm uygulamaya açık/koyu renk paleti ve yazı boyutunu dağıtır.
  - AsyncStorage üzerinden 'nmyo_onboarding_seen' anahtarı okunarak kullanıcının
    tanıtım ekranını daha önce görüp görmediği belirlenir.
  - OfflineNoticeModal, ThemedShell içinde durduğu için hangi ekranda olunursa
    olunsun internet koptuğunda otomatik devreye girer.

ÖNEMLİ BİLEŞENLER:
  - RootLayout: En dış sarmalayıcı (ErrorBoundary + ThemeProvider).
  - StartupGate: Splash -> Onboarding -> Ana Uygulama geçiş kontrolü.
  - ThemedShell: Expo Router Stack navigasyonu + OfflineNoticeModal.
================================================================================
*/

import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, StyleSheet, View } from 'react-native';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import AnimatedSplash from '../src/features/onboarding/AnimatedSplash';
import { preloadOfficialAnnouncements } from '../src/features/announcements/useOfficialAnnouncements';
import OnboardingScreen from '../src/features/onboarding/OnboardingScreen';
import ErrorBoundary from '../src/shared/components/ErrorBoundary';
import OfflineNoticeModal from '../src/shared/components/OfflineNoticeModal';
import { ThemeProvider, useTheme } from '../src/shared/context/ThemeContext';

const ONBOARDING_KEY = 'nmyo_onboarding_seen';

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <StartupGate />
      </ThemeProvider>
    </ErrorBoundary>
  );
}

function StartupGate() {
  const { ready } = useTheme();
  const [seen, setSeen] = useState(null);
  const [splashDone, setSplashDone] = useState(false);

  // Açılış animasyonu oynarken resmi duyuruları arka planda önceden çek
  useEffect(() => {
    preloadOfficialAnnouncements().catch(() => {});
  }, []);

  // Kullanıcının tanıtım ekranını daha önce tamamlayıp tamamlamadığını oku
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(ONBOARDING_KEY)
      .then((value) => {
        if (!cancelled) setSeen(value === 'true');
      })
      .catch(() => {
        if (!cancelled) setSeen(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const showOnboarding = splashDone && seen === false;
  const showApp = splashDone && seen === true && ready;

  return (
    <View style={styles.gate}>
      {!splashDone ? (
        <>
          <StatusBar style="light" animated />
          <AnimatedSplash onFinish={() => setSplashDone(true)} />
        </>
      ) : showApp ? (
        <ThemedShell />
      ) : showOnboarding ? (
        <OnboardingScreen onDone={() => setSeen(true)} />
      ) : (
        <View style={styles.hold} />
      )}
    </View>
  );
}

function ThemedShell() {
  const { ready, isDark, colors } = useTheme();

  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  const navigation = (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} animated />

      {/* Tüm ekranları yöneten Expo Router yığın (Stack) navigasyonu */}
      <Stack
        screenOptions={{
          headerShown: false,
          animation: Platform.OS === 'web' ? 'fade' : 'slide_from_right',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="duyurular" options={{ headerShown: false }} />
        <Stack.Screen name="ulasim" options={{ headerShown: false }} />
        <Stack.Screen name="yemekhane" options={{ headerShown: false }} />
        <Stack.Screen name="bolumler" options={{ headerShown: false }} />
        <Stack.Screen name="takvim" options={{ headerShown: false }} />
        <Stack.Screen name="yonetim" options={{ headerShown: false }} />
        <Stack.Screen name="oyunlar" options={{ headerShown: false }} />
      </Stack>

      {/* Global Çevrimdışı Uyarı Modalı: tüm ekranların üstünde çalışır */}
      <OfflineNoticeModal />
    </>
  );

  // Web ortamında SafeAreaProvider gerekmediği için doğrudan döndürülür
  if (Platform.OS === 'web') {
    return navigation;
  }

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      {navigation}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  gate: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#0B1633',
  },
  hold: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#0B1633',
  },
});
