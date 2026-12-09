/*
================================================================================
DOSYA: mobile/src/shared/utils/offlineCache.js
NE YAPAR?
  Uygulamanın "Çevrimdışı Öncelikli (Offline-First)" veri motorudur. Her
  Firestore dinleyicisini AsyncStorage önbelleği ve NetInfo bağlantı takibiyle
  birleştirir.

VERİ AKIŞI:
  1) Ekran açıldığında önce cihazdaki AsyncStorage önbelleği okunup anında
     ekrana basılır (sıfır bekleme).
  2) Eşzamanlı olarak Firestore canlı dinleyicisi (onSnapshot) başlatılır.
  3) Güncel veri geldikçe hem state hem AsyncStorage güncellenir.
  4) İnternet koparsa son kayıt ekranda kalır ve OfflineBanner görünür.

ÖNEMLİ BİLEŞEN VE KANCALAR:
  - useFirestoreWithCache(cacheKey, subscribe): Önbellekli canlı veri kancası.
  - OfflineBanner: Bağlantı yokken ekran üstünde görünen ince bilgi şeridi.
================================================================================
*/

import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme } from '../context/ThemeContext';

const PREFIX = '@nallihan-myo/cache/';
const FALLBACK_TIMEOUT_MS = 4000;

function storageKey(cacheKey) {
  return `${PREFIX}${cacheKey}`;
}

async function readCache(cacheKey) {
  const raw = await AsyncStorage.getItem(storageKey(cacheKey));
  if (!raw) return null;
  return JSON.parse(raw);
}

async function writeCache(cacheKey, value) {
  await AsyncStorage.setItem(storageKey(cacheKey), JSON.stringify(value));
}

export function subscribeWithCache(cacheKey, listen, handlers) {
  let cancelled = false;
  let sawLive = false;
  let settled = false;

  const markSettled = () => {
    settled = true;
  };

  readCache(cacheKey)
    .then((cached) => {
      if (cancelled || sawLive || cached == null) return;
      markSettled();
      handlers.onData(cached, { fromCache: true });
    })
    .catch(() => {});

  const timeoutId = setTimeout(() => {
    if (!cancelled && !sawLive && !settled) {
      handlers.onOffline();
    }
  }, FALLBACK_TIMEOUT_MS);

  const unsubscribeFirestore = listen(
    (value) => {
      sawLive = true;
      markSettled();
      clearTimeout(timeoutId);
      if (cancelled) return;
      handlers.onData(value, { fromCache: false });
      writeCache(cacheKey, value).catch(() => {});
    },
    () => {
      clearTimeout(timeoutId);
      if (!cancelled) handlers.onOffline();
    },
  );

  const unsubscribeNetInfo = NetInfo.addEventListener((state) => {
    if (cancelled) return;
    const offline = state.isConnected === false || state.isInternetReachable === false;
    if (offline) {
      clearTimeout(timeoutId);
      handlers.onOffline();
    }
  });

  return () => {
    cancelled = true;
    clearTimeout(timeoutId);
    unsubscribeFirestore();
    unsubscribeNetInfo();
  };
}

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

export function OfflineBanner({ visible }) {
  const { colors, scaleFont } = useTheme();
  if (!visible) return null;

  return (
    <View
      accessibilityRole="text"
      style={[
        styles.banner,
        { backgroundColor: '#12234A', borderBottomColor: colors.accent },
      ]}
    >
      <Ionicons name="cloud-offline-outline" size={16} color={colors.accent} />
      <Text style={[styles.bannerText, { color: '#FFFFFF', fontSize: scaleFont(13) }]}>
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