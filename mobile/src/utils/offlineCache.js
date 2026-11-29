/*
MİMARİ AÇIKLAMA
Bu dosya, Firestore dinleyicisinin önüne telefon hafızasını koyar.
Ekran açılınca son kayıt hemen çizilir. Ağdan gelen görüntü hem
ekranı hem hafızayı yeniler. Bağlantı koparsa veya dinleyici hata
verirse son kayıt ekranda kalır ve isOffline true olur. Ulaşım ve
yurt ekranları aynı yardımcıyı kullanır. Başka bir ekran, kendi
cacheKey değeri ve kendi dinleyicisiyle aynı kapıdan geçer.

NEDEN KULLANILDI?
@react-native-async-storage/async-storage projede zaten vardır.
Tema tercihi de bu depoyu kullanır. Ayrı bir çevrimdışı kütüphane
eklenmedi. Firestore anlık görüntüsü JSON'a çevrilmiş düz veri
olmalıdır. Tarih nesnesi bu dosyada çözülmez. Çağıran ekran, yazmadan
önce sayıyı milisaniyeye çevirir.
Kaynak: https://docs.expo.dev/versions/v58.0.0/sdk/async-storage/
*/
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme } from '../context/ThemeContext';

const PREFIX = '@nallihan-myo/cache/';

function storageKey(cacheKey) {
  return `${PREFIX}${cacheKey}`;
}

function readCache(cacheKey) {
  return AsyncStorage.getItem(storageKey(cacheKey)).then((raw) => {
    if (!raw) return null;
    return JSON.parse(raw);
  });
}

function writeCache(cacheKey, value) {
  return AsyncStorage.setItem(storageKey(cacheKey), JSON.stringify(value));
}

/*
MİMARİ AÇIKLAMA
subscribeWithCache dinleyiciyi kurar ve aboneliği söker. Önce
hafızadaki JSON ekrana gider. Canlı görüntü gelince hafıza yazılır
ve geç gelen eski kopya canlı verinin üstüne binmez. Hata ve
tarayıcıdaki offline olayı aynı kapıdan isOffline bildirir.

NEDEN KULLANILDI?
Dinleyici, çağıranın verdiği fonksiyondur. Bu dosya koleksiyon
adını bilmez. Böylece ulaşım belgesi ile yurt listesi aynı sırayı
kullanır. window offline olayı yalnız tarayıcıda vardır. Telefonda
kopukluk, Firestore hata geri çağrısından gelir.
*/
export function subscribeWithCache(cacheKey, listen, handlers) {
  let cancelled = false;
  let sawLive = false;

  readCache(cacheKey)
    .then((cached) => {
      if (cancelled || sawLive || cached == null) return;
      handlers.onData(cached, { fromCache: true });
    })
    .catch(() => {});

  const unsubscribe = listen(
    (value) => {
      sawLive = true;
      if (cancelled) return;
      handlers.onData(value, { fromCache: false });
      writeCache(cacheKey, value).catch(() => {});
    },
    () => {
      if (!cancelled) handlers.onOffline();
    },
  );

  let removeOffline = () => {};
  if (typeof window !== 'undefined' && window.addEventListener) {
    const markOffline = () => {
      if (!cancelled) handlers.onOffline();
    };
    window.addEventListener('offline', markOffline);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      handlers.onOffline();
    }
    removeOffline = () => window.removeEventListener('offline', markOffline);
  }

  return () => {
    cancelled = true;
    unsubscribe();
    removeOffline();
  };
}

/*
MİMARİ AÇIKLAMA
useFirestoreWithCache, subscribeWithCache sonucunu state'e yazar.
data, ekranın çizeceği son kayıttır. ready, ilk hafıza veya ilk
ağ cevabı gelince true olur. isOffline, şeridin görünmesi içindir.
Canlı kayıt düşünce isOffline kapanır. refresh, dinleyiciyi aynı
anahtarla yeniden kurar. Aşağı çekerek yenileme bu sözü bekler.

NEDEN KULLANILDI?
Dinleyici fonksiyonu her çizimde yeni kimlik alabilir. Etki cacheKey
veya yenileme sayacı değişince kurulur. Güncel dinleyici, etki
çalıştığı anda ref'ten okunur. Söz, canlı kayıtta veya çevrimdışı
bildiriminde biter. Hafızadaki eski kopya çekmeyi erken kapatmaz.
*/
export function useFirestoreWithCache(cacheKey, listen) {
  const [data, setData] = useState(null);
  const [ready, setReady] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [tick, setTick] = useState(0);
  const listenRef = useRef(listen);
  const pendingRef = useRef(null);
  listenRef.current = listen;

  const finishRefresh = () => {
    const resolve = pendingRef.current;
    pendingRef.current = null;
    if (resolve) resolve();
  };

  useEffect(() => {
    return subscribeWithCache(
      cacheKey,
      (onNext, onError) => listenRef.current(onNext, onError),
      {
        onData: (value, meta) => {
          setData(value);
          setReady(true);
          if (!meta.fromCache) {
            setIsOffline(false);
            finishRefresh();
          }
        },
        onOffline: () => {
          setIsOffline(true);
          setReady(true);
          finishRefresh();
        },
      },
    );
  }, [cacheKey, tick]);

  const refresh = useCallback(
    () =>
      new Promise((resolve) => {
        pendingRef.current = resolve;
        setTick((value) => value + 1);
      }),
    [],
  );

  return { data, ready, isOffline, refresh };
}

/*
MİMARİ AÇIKLAMA
Şerit, çevrimdışı ekranın en üstündeki ince satırdır. Metin sabittir.
Görünürlük isOffline değerine bağlıdır. Şerit veri taşımaz.

NEDEN KULLANILDI?
Aynı cümle ulaşım ve yurt ekranında tekrar yazılmasın diye bileşen
burada durur. Lacivert zemin ve altın çizgi, panelin renkleridir.
*/
export function OfflineBanner({ visible }) {
  const { colors, scaleFont } = useTheme();
  if (!visible) return null;

  return (
    <View
      accessibilityRole="text"
      style={[styles.banner, { backgroundColor: colors.primary, borderBottomColor: colors.accent }]}
    >
      <Ionicons name="cloud-offline-outline" size={16} color={colors.accent} />
      <Text style={[styles.bannerText, { color: colors.onPrimary, fontSize: scaleFont(13) }]}>
        Çevrimdışı mod — son güncel veriler gösteriliyor
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderBottomWidth: 2,
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bannerText: {
    flex: 1,
    fontWeight: '600',
    lineHeight: 18,
  },
});
