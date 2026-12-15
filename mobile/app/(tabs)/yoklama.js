/*
================================================================================
DOSYA: mobile/app/(tabs)/yoklama.js
NE YAPAR?
  Yoklama sekmesidir. Telefonda sekmeye basılınca BurdayımAPP açılır; yüklü
  değilse yoklama sisteminin web sayfası açılır. Geri dönen öğrenci bu ekranda
  kartı görür ve butonla yeniden geçebilir.

VERİ AKIŞI:
  - Web adresi settings/contact belgesindeki yoklamaUrl alanından okunur
    (Yönetim Paneli > Ayarlar). Alan boşsa DEFAULT_URL kullanılır.
  - Öğrenci girişi, kamera ve yoklama kaydı BurdayımAPP'indir; rehber uygulaması
    şifre, konum veya yoklama verisi görmez ve saklamaz.
================================================================================
*/

import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { doc, onSnapshot } from 'firebase/firestore';

import AttendanceNotice from '../../src/features/attendance/AttendanceNotice';
import { openAttendance } from '../../src/features/attendance/openAttendance';
import { useTheme } from '../../src/shared/context/ThemeContext';
import { db } from '../../src/shared/services/firebase';
import { attendanceScanUrl } from '../../src/shared/utils/attendanceUrl';
import { useFirestoreWithCache } from '../../src/shared/utils/offlineCache';

const DEFAULT_URL = process.env.EXPO_PUBLIC_YOKLAMA_URL || 'https://burdayimapp.vercel.app';
const IS_WEB = Platform.OS === 'web';

function listenAttendanceUrl(onNext, onError) {
  return onSnapshot(
    doc(db, 'settings', 'contact'),
    (snapshot) => onNext({ url: String(snapshot.data()?.yoklamaUrl || '') }),
    onError,
  );
}

export default function YoklamaScreen() {
  const { colors } = useTheme();
  const { data, ready } = useFirestoreWithCache('attendance-url', listenAttendanceUrl);
  const webUrl = attendanceScanUrl(data?.url || DEFAULT_URL);
  const [failed, setFailed] = useState(false);

  // Adres sonradan gelirse sekme ikinci kez kendiliğinden açılmasın diye ref'te tutulur
  const webUrlRef = useRef(webUrl);
  useEffect(() => {
    webUrlRef.current = webUrl;
  }, [webUrl]);

  const open = useCallback(async () => {
    setFailed(!(await openAttendance(webUrlRef.current)));
  }, []);

  // Telefonda sekmeye her basışta doğrudan geç. Web'de tarayıcı, butona
  // basılmadan açılan sekmeyi engellediği için yalnızca buton kullanılır.
  useFocusEffect(
    useCallback(() => {
      if (!IS_WEB) open();
    }, [open]),
  );

  const unavailable = !webUrl && (IS_WEB ? ready : failed);

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      {unavailable ? (
        <AttendanceNotice
          icon="qr-code-outline"
          title="Yoklama çok yakında"
          text={
            IS_WEB
              ? 'Derslerde QR kodla yoklama verme özelliği hazırlanıyor. Sistem açıldığında bu sekmeden kullanabileceksiniz.'
              : 'Telefonunuzda BurdayımAPP bulunamadı ve web sayfası henüz açılmadı. BurdayımAPP yüklüyse tekrar deneyin.'
          }
          actionLabel={IS_WEB ? undefined : 'Tekrar dene'}
          onAction={open}
        />
      ) : (
        <AttendanceNotice
          icon="qr-code-outline"
          title="Derste yoklama ver"
          text="Tahtaya yansıtılan QR kodu BurdayımAPP ile okutun. Üniversite e-postanızla giriş yapmanız istenir."
          actionLabel="BurdayımAPP'i aç"
          onAction={open}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
});
