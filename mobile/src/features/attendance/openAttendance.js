/*
================================================================================
DOSYA: mobile/src/features/attendance/openAttendance.js
NE YAPAR?
  Öğrenciyi yoklama için BurdayımAPP'e yönlendirir:
    1) Telefonda BurdayımAPP yüklüyse uygulamayı açar.
    2) Yüklü değilse yoklama sisteminin web sayfasını açar.
  Hiçbiri açılamazsa false döner; ekran bilgi kartını gösterir.
================================================================================
*/

import { Linking, Platform } from 'react-native';

import { ATTENDANCE_APP_URL } from '../../shared/utils/attendanceUrl';

async function tryOpen(url) {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false; // Bu adresi açacak uygulama yok
  }
}

export async function openAttendance(webUrl) {
  if (Platform.OS !== 'web' && (await tryOpen(ATTENDANCE_APP_URL))) return true;
  return webUrl ? tryOpen(webUrl) : false;
}
