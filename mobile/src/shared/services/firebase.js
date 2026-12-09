/*
MİMARİ AÇIKLAMA
Bu dosya, öğrenci uygulamasının Firestore kapısıdır. Yapılandırma,
yönetim panelindeki admin/src/firebase.js ile aynı projedir. Böylece
panelin yazdığı duyuru, telefonun okuduğu duyurudur. Buradan yalnızca
db dışa aktarılır. Öğrenci rehberi hesap açmaz. Authentication
başlatılmaz.

NEDEN KULLANILDI?
firebase paketi mobil projede zaten vardır. getFirestore, tarayıcı ve
Expo'nun kullandığı modüler istemcidir. apiKey bir servis hesabı
anahtarı değildir. Firebase bu değeri istemci kodunda bekler. Yazma
yetkisi bu dosyada yoktur. Okuma, Firestore kuralına bağlıdır.
*/

import { getApp, getApps, initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  throw new Error(
    'Firebase ortam değişkenleri eksik. mobile/.env dosyasını kontrol edin.'
  );
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app);