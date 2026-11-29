/*
MİMARİ AÇIKLAMA
Bu dosya uygulamanın giriş düzenidir. expo-router/entry bu dosyayı ilk
ekran olarak açar. Eski App.js ve index.js görevini burası devralır:
sağlayıcılar, durum çubuğu ve kök gezgin burada kurulur. Kök gezgin bir
yığındır. Sekme grubu (tabs) yerinde kalır. Duyurular, ulaşım,
yemekhane, bölümler, akademik takvim ve okul yönetimi ayrıntısı
sekmenin üstüne itilen Stack.Screen kayıtlarıdır. Geri tuşu
ayrıntıdan sekmeye döner. Açılışta önce animasyonlu kapak oynar.
Kapak bitince nmyo_onboarding_seen true değilse tanıtım gelir.
Görüldüyse sekmeler açılır.

NEDEN KULLANILDI?
Expo Router dosya tabanlı gezgini önerir. Dizin adı rotadır, _layout
o dizindeki sayfaların nasıl dizileceğini söyler. Stack, React Navigation
yığınının Expo Router karşılığıdır ve ayrı bir gezgin paketi gerektirmez.
Kaynak: https://docs.expo.dev/router/installation/
Kaynak: https://docs.expo.dev/router/basics/navigation-layouts/
*/

import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, View } from 'react-native';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import AnimatedSplash from '../src/components/AnimatedSplash';
import OnboardingScreen from '../src/components/OnboardingScreen';
import { ThemeProvider, useTheme } from '../src/context/ThemeContext';

const ONBOARDING_KEY = 'nmyo_onboarding_seen';

/*
MİMARİ AÇIKLAMA
RootLayout yalnızca ThemeProvider'ı kurar. Asıl ağaç ThemedShell içindedir
çünkü durum çubuğu ve yığın, paleti okuyabilmek için sağlayıcının altında
olmak zorundadır. Kayıt diske inene kadar kabuk çizilmez. Böylece koyu
mod, ilk karede açık paletin üstüne binmez.

NEDEN KULLANILDI?
expo-status-bar, durum çubuğu yazısının rengini bildirim olarak değiştirir.
style="auto" işletim sisteminin görünümünü izler. Bu uygulamada görünüm,
ayarlardan seçilip cihaza yazılan tercihtir. İkisi ayrışmasın diye koyu
modda açık yazı (light), açık modda koyu yazı (dark) verilir. animated,
belgelenmiş geçiş bayrağıdır.
Kaynak: https://docs.expo.dev/versions/v58.0.0/sdk/status-bar/
*/

export default function RootLayout() {
  return (
    <ThemeProvider>
      <StartupGate />
    </ThemeProvider>
  );
}

/*
MİMARİ AÇIKLAMA
StartupGate, kapağı, tanıtımı ve sekmeleri sıraya koyar. Tanıtım
anahtarı kapakla aynı anda okunur. Kapak yaklaşık iki saniye sürer.
Okuma bu süreden önce biter. Kapak solunca anahtar true ise kabuk,
değilse tanıtım çizilir. Başla ve Geç anahtarı true yapar. Tema
kaydı da bu sırada hazır olur. Kabuk, tema hazır olmadan açılmaz.

NEDEN KULLANILDI?
AsyncStorage.getItem sözü, animasyonun süresine bağlanmaz. İkisi
paralel gider. Kapak bitmeden sekme görünmez. Böylece ilk karede
açık palet ile lacivert kapak yarışmaz.
*/

function StartupGate() {
  const { ready } = useTheme();
  const [seen, setSeen] = useState(null);
  const [splashDone, setSplashDone] = useState(false);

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
      {showApp ? <ThemedShell /> : null}
      {showOnboarding ? <OnboardingScreen onDone={() => setSeen(true)} /> : null}
      {!splashDone ? (
        <>
          <StatusBar style="light" animated />
          <AnimatedSplash onFinish={() => setSplashDone(true)} />
        </>
      ) : null}
      {splashDone && !showApp && !showOnboarding ? <View style={styles.hold} /> : null}
    </View>
  );
}

/*
MİMARİ AÇIKLAMA
ThemedShell, kayıt okunduktan sonra yığını çizer. SafeAreaProvider bu
kabuğun içinde, yalnızca iOS ve Android'de durur. Web'de Expo Router'ın
kendi sağlayıcısı yeterlidir. İkinci sağlayıcı, SDK 58'de akan sayfanın
hidrasyonunu keser. initialWindowMetrics, çentik ölçüsünü ilk karede
hazır verir. Ölçü gelene kadar sıfır pay ile başlayıp içeriğin zıplaması
bu yüzden olmaz.

NEDEN KULLANILDI?
react-native-safe-area-context, Expo'nun güvenli alan kütüphanesidir.
Belge, Expo Router kullanırken sağlayıcının normalde ayrıca eklenmediğini
söyler. Yerel cihazlarda ilk kare ölçüsünü sabitlemek için belgedeki
initialMetrics örneği burada uygulanır. Web bu örneğin dışındadır.
Kaynak: https://docs.expo.dev/versions/v58.0.0/sdk/safe-area-context/
Kaynak: https://docs.expo.dev/develop/user-interface/safe-areas/
*/

function ThemedShell() {
  const { ready, mode, colors } = useTheme();

  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  const navigation = (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} animated />
      <Stack
        screenOptions={{
          headerShown: false,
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
      </Stack>
    </>
  );

  if (Platform.OS === 'web') {
    return navigation;
  }

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      {navigation}
    </SafeAreaProvider>
  );
}

const styles = {
  gate: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#12234A',
  },
  hold: {
    flex: 1,
    backgroundColor: '#12234A',
  },
};
