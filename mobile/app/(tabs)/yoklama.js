/*
================================================================================
DOSYA: mobile/app/(tabs)/yoklama.js
NE YAPAR?
  BurdayımAPP QR yoklama sistemini doğrudan sekme içinde (telefonda WebView,
  tarayıcıda iframe) açar. Hem öğrenci hem öğretim elemanı girişi ve QR
  oluşturma/okutma akışları uygulama içinden yürütülür.

VERİ AKIŞI:
- Adres settings/contact belgesindeki yoklamaUrl alanından okunur
  (Yönetim Paneli > Ayarlar). Alan boşsa DEFAULT_URL kullanılır.
- Kayıtlı adres izinli alan adlarından değilse (bkz. attendanceUrl.js) yok
  sayılır ve yine DEFAULT_URL açılır; böylece kamera/konum izni verilen
  gömülü sayfa başka bir siteye yönlendirilemez.
================================================================================
*/

import { useCallback, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
  const [canGoBack, setCanGoBack] = useState(false);

  const handleOpenExternal = useCallback(() => {
    if (appUrl) openAttendance(appUrl);
  }, [appUrl]);

  const handleReload = useCallback(() => {
    embedRef.current?.reload?.();
  }, []);

  const handleBack = useCallback(() => {
    embedRef.current?.goBack?.();
  }, []);

  const Container = Platform.OS === 'web' ? View : SafeAreaView;
  const containerProps = Platform.OS === 'web' ? {} : { edges: ['top', 'left', 'right'] };

  return (
    <Container
      {...containerProps}
      style={[styles.screen, { backgroundColor: colors.headerBg }]}
    >
      <View style={[styles.topBar, { backgroundColor: colors.headerBg }]}>
        <View style={styles.titleRow}>
          {canGoBack && Platform.OS !== 'web' ? (
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Geri"
              onPress={handleBack}
              scaleTo={0.92}
              style={styles.iconBtn}
            >
              <Ionicons name="chevron-back" size={19} color="#FFFFFF" />
            </ScalePressable>
          ) : (
            <View style={styles.badgeIcon}>
              <Ionicons name="qr-code-outline" size={17} color="#DFC070" />
            </View>
          )}
          <View>
            <Text style={styles.eyebrow}>BURDAYIM</Text>
            <Text style={[styles.heading, { fontSize: scaleFont(15.5) }]}>
              QR Yoklama Sistemi
            </Text>
          </View>
        </View>

        {appUrl ? (
          <View style={styles.actions}>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Yenile"
              onPress={handleReload}
              scaleTo={0.92}
              style={styles.iconBtn}
            >
              <Ionicons name="refresh-outline" size={18} color="#FFFFFF" />
            </ScalePressable>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Harici tarayıcıda aç"
              onPress={handleOpenExternal}
              scaleTo={0.92}
              style={styles.iconBtn}
            >
              <Ionicons name="open-outline" size={18} color="#DFC070" />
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
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(223, 192, 112, 0.35)',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  badgeIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(223, 192, 112, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(223, 192, 112, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    color: '#DFC070',
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  heading: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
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
