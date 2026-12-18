/*
================================================================================
DOSYA: mobile/app/(tabs)/yoklama.js
NE YAPAR?
  BurdayımAPP QR yoklama sistemini doğrudan sekme içinde (telefonda WebView,
  tarayıcıda iframe) açar. Hem öğrenci hem öğretim elemanı girişi ve QR
  oluşturma/okutma akışları uygulama içinden yürütülür.
  Alt sekme çubuğu bu sekmede de görünür; diğer sekmelere tek dokunuşla
  dönülür. Çubuk ekran akışında içeriğin altında durduğu için WebView/iframe
  tam çubuğun üst sınırında biter ve BurdayımAPP'in kendi alt menüsünü,
  butonlarını veya formlarını kapatmaz (bkz. _layout.js).
  Üstte kendi şeridimiz yoktur: ekran doğrudan BurdayımAPP'in giriş sayfasıyla
  başlar (telefonda onun kurum şeridi de gizlenir, bkz. AttendanceEmbed.jsx).
  Diğer sekmelere alt menüden dönülür. Android geri tuşu önce gömülü sayfada
  geri gider, gidemiyorsa ana sekmeye döner.

VERİ AKIŞI:
- Adres settings/contact belgesindeki yoklamaUrl alanından okunur
  (Yönetim Paneli > Ayarlar). Alan boşsa DEFAULT_URL kullanılır.
- Kayıtlı adres izinli alan adlarından değilse (bkz. attendanceUrl.js) yok
  sayılır ve yine DEFAULT_URL açılır; böylece kamera/konum izni verilen
  gömülü sayfa başka bir siteye yönlendirilemez.
================================================================================
*/

import { useCallback, useRef, useState } from 'react';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { doc, onSnapshot } from 'firebase/firestore';

import AttendanceEmbed from '../../src/features/attendance/AttendanceEmbed';
import AttendanceNotice from '../../src/features/attendance/AttendanceNotice';
import { attendancePageBg } from '../../src/features/attendance/embedTheme';
import { useTheme } from '../../src/shared/context/ThemeContext';
import { db } from '../../src/shared/services/firebase';
import { attendanceBaseUrl, attendanceHost } from '../../src/shared/utils/attendanceUrl';
import { useFirestoreWithCache } from '../../src/shared/utils/offlineCache';

const DEFAULT_URL = process.env.EXPO_PUBLIC_YOKLAMA_URL || 'https://burdayimapp.vercel.app';
// Derleme anındaki varsayılan adresin alan adı her zaman izinlidir
const EXTRA_HOSTS = [attendanceHost(DEFAULT_URL)];

function listenAttendanceUrl(onNext, onError) {
  return onSnapshot(
    doc(db, 'settings', 'contact'),
    (snapshot) => onNext({ url: String(snapshot.data()?.yoklamaUrl || '') }),
    onError,
  );
}


export default function YoklamaScreen() {
  const { data, ready } = useFirestoreWithCache('attendance-url', listenAttendanceUrl);
  // Firestore adresi geçersiz veya izinsizse varsayılan adrese dönülür
  const appUrl =
    attendanceBaseUrl(data?.url, EXTRA_HOSTS) || attendanceBaseUrl(DEFAULT_URL, EXTRA_HOSTS);
  const embedRef = useRef(null);
  const { isDark } = useTheme();
  // Çevre, gömülü sayfanın zeminiyle aynı renktedir; ayrı bir şerit görünmez
  const pageBg = attendancePageBg(isDark);
  const router = useRouter();
  const [canGoBack, setCanGoBack] = useState(false);

  const goHome = useCallback(() => router.replace('/'), [router]);

  // Sekmeler arka planda bağlı kaldığı için geri tuşu yalnızca bu sekme odaktayken dinlenir
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (canGoBack) embedRef.current?.goBack?.();
        else goHome();
        return true;
      });
      return () => sub.remove();
    }, [canGoBack, goHome]),
  );

  const Container = Platform.OS === 'web' ? View : SafeAreaView;
  // Alt kenar boşaltılmaz: alt güvenli alanı (ev çubuğu / gezinme çubuğu) sekme
  // çubuğu kendi içinde karşılar; WebView çubuğun üst sınırında biter
  const containerProps = Platform.OS === 'web' ? {} : { edges: ['top', 'left', 'right'] };

  return (
    <Container
      {...containerProps}
      style={[styles.screen, { backgroundColor: pageBg }]}
    >
      <View style={[styles.body, { backgroundColor: pageBg }]}>
        {appUrl ? (
          <AttendanceEmbed
            ref={embedRef}
            url={appUrl}
            onCanGoBackChange={setCanGoBack}
          />
        ) : ready ? (
          <AttendanceNotice
            icon="qr-code-outline"
            title="Yoklama çok yakında"
            text="Derslerde QR kodla yoklama verme özelliği hazırlanıyor. Sistem adresi yönetim panelinden tanımlandığında burada doğrudan açılacaktır."
          />
        ) : null}
      </View>
    </Container>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    width: '100%',
    minHeight: 0,
  },
  body: {
    flex: 1,
    width: '100%',
    minHeight: 0,
  },
});
