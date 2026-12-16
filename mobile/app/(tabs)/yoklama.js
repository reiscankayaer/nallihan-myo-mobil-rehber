/*
================================================================================
DOSYA: mobile/app/(tabs)/yoklama.js
NE YAPAR?
  BurdayımAPP QR yoklama sistemini doğrudan sekme içinde (telefonda WebView,
  tarayıcıda iframe) açar. Hem öğrenci hem öğretim elemanı girişi ve QR
  oluşturma/okutma akışları uygulama içinden yürütülür.
  BurdayımAPP kendi üst ve alt menüsünü çizdiği için bu sekmede alt sekme çubuğu
  gizlenir (bkz. _layout.js) ve uzun başlık yerine tek satırlık ince lacivert
  şerit gösterilir: solda "‹ Rehber" (ana sekmeye döner; iPhone'da tek çıkış
  yolu), sağda yenile ve tarayıcıda aç. Android geri tuşu önce gömülü sayfada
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
import { BackHandler, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { doc, onSnapshot } from 'firebase/firestore';
import Ionicons from '@expo/vector-icons/Ionicons';

import AttendanceEmbed from '../../src/features/attendance/AttendanceEmbed';
import AttendanceNotice from '../../src/features/attendance/AttendanceNotice';
import { openAttendance } from '../../src/features/attendance/openAttendance';
import ScalePressable from '../../src/shared/components/ScalePressable';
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
  const { colors, scaleFont } = useTheme();
  const { data, ready } = useFirestoreWithCache('attendance-url', listenAttendanceUrl);
  // Firestore adresi geçersiz veya izinsizse varsayılan adrese dönülür
  const appUrl =
    attendanceBaseUrl(data?.url, EXTRA_HOSTS) || attendanceBaseUrl(DEFAULT_URL, EXTRA_HOSTS);
  const embedRef = useRef(null);
  const router = useRouter();
  const [canGoBack, setCanGoBack] = useState(false);

  const handleOpenExternal = useCallback(() => {
    if (appUrl) openAttendance(appUrl);
  }, [appUrl]);

  const handleReload = useCallback(() => {
    embedRef.current?.reload?.();
  }, []);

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
  // Alt sekme çubuğu bu sekmede yok: iPhone'da sayfa ekran altına uzanır (BurdayımAPP
  // menüsü env(safe-area-inset-bottom) ile ev çubuğunu kendisi boşaltır); Android'de
  // WebView sistem gezinme çubuğunun üstünde biter
  const containerProps =
    Platform.OS === 'web'
      ? {}
      : { edges: Platform.OS === 'ios' ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom'] };

  return (
    <Container
      {...containerProps}
      style={[styles.screen, { backgroundColor: colors.headerBg }]}
    >
      <View style={[styles.topBar, { backgroundColor: colors.headerBg }]}>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Rehbere dön"
          onPress={goHome}
          scaleTo={0.95}
          style={styles.homeBtn}
        >
          <Ionicons name="chevron-back" size={20} color="#DFC070" />
          <Text style={[styles.homeText, { fontSize: scaleFont(15) }]}>Rehber</Text>
        </ScalePressable>

        {appUrl ? (
          <View style={styles.actions}>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Yenile"
              onPress={handleReload}
              scaleTo={0.92}
              hitSlop={6}
              style={styles.iconBtn}
            >
              <Ionicons name="refresh-outline" size={17} color="#FFFFFF" />
            </ScalePressable>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Harici tarayıcıda aç"
              onPress={handleOpenExternal}
              scaleTo={0.92}
              hitSlop={6}
              style={styles.iconBtn}
            >
              <Ionicons name="open-outline" size={17} color="#DFC070" />
            </ScalePressable>
          </View>
        ) : null}
      </View>

      <View style={[styles.body, { backgroundColor: colors.background }]}>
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
  topBar: {
    minHeight: 44,
    paddingLeft: 4,
    paddingRight: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(223, 192, 112, 0.35)',
  },
  homeBtn: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  homeText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(223, 192, 112, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    width: '100%',
    minHeight: 0,
  },
});
