/*
MİMARİ AÇIKLAMA
Akademik Takvim, dört sekmenin dışında bir yığın ekranıdır. Ana
sayfadaki kısayol buraya iter. Geri, sekmeye döner. Gövde yalnızca
academicCalendar/current belgesindeki görseldir. Dönem tarihi bu
dosyada yazılmaz.

REAL-TIME VERİ YÖNETİMİ
Belge useFirestoreWithCache ile dinlenir. imageData önce hafızadan,
sonra canlı kayıttan gelir. Bağlantı yoksa son görsel kalır.
Yakınlaştırma üst sınırı dörttür. iOS iki parmak hareketi ScrollView
ölçeğini kullanır. Düğmeler Android ve webde aynı sınırı uygular.
*/
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { doc, onSnapshot } from 'firebase/firestore';
import Ionicons from '@expo/vector-icons/Ionicons';

import { db } from '../src/firebase';
import { useTheme } from '../src/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../src/utils/offlineCache';

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;

function listenCalendar(onNext, onError) {
  return onSnapshot(
    doc(db, 'academicCalendar', 'current'),
    (snapshot) => {
      const data = snapshot.data() || {};
      const imageData = typeof data.imageData === 'string' && data.imageData.startsWith('data:image/') ? data.imageData : '';
      onNext({ imageData });
    },
    onError,
  );
}

export default function TakvimScreen() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  const calendar = useFirestoreWithCache('academic-calendar', listenCalendar);
  const [frameWidth, setFrameWidth] = useState(0);
  const [ratio, setRatio] = useState(0.7);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [zoomKey, setZoomKey] = useState(0);
  const imageData = calendar.data?.imageData || '';
  const imageWidth = Math.max(frameWidth, 1) * zoom;
  const imageHeight = imageWidth * ratio;

  function changeZoom(next) {
    setZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next)));
  }

  function resetZoom() {
    setZoom(MIN_ZOOM);
    setZoomKey((value) => value + 1);
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.primary} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.textPrimary, fontSize: scaleFont(22) }]}>
          Akademik Takvim
        </Text>
      </View>
      <OfflineBanner visible={calendar.isOffline} />
      {!calendar.ready ? <ActivityIndicator color={colors.primary} style={styles.spinner} /> : null}
      {calendar.ready && !imageData ? (
        <Text style={[styles.empty, { color: colors.textSecondary, fontSize: scaleFont(16) }]}>
          Akademik takvim görseli henüz eklenmedi
        </Text>
      ) : null}
      {imageData ? (
        <View
          style={styles.stage}
          onLayout={(event) => setFrameWidth(event.nativeEvent.layout.width)}
        >
          <ScrollView
            key={zoomKey}
            style={styles.stageScroll}
            contentContainerStyle={styles.stageContent}
            maximumZoomScale={4}
            minimumZoomScale={1}
            bouncesZoom
            centerContent={zoom === MIN_ZOOM}
            showsVerticalScrollIndicator
          >
            <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.imageRow}>
              <Image
                source={{ uri: imageData }}
                accessibilityLabel="Akademik takvim görseli"
                resizeMode="contain"
                onLoad={(event) => {
                  const source = event?.nativeEvent?.source || event?.nativeEvent || {};
                  const width = source.width || event?.nativeEvent?.width;
                  const height = source.height || event?.nativeEvent?.height;
                  if (width > 0 && height > 0) setRatio(height / width);
                }}
                style={{ width: imageWidth, height: imageHeight }}
              />
            </ScrollView>
          </ScrollView>
          <View style={[styles.zoomDock, { backgroundColor: colors.card, borderColor: colors.accent }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Uzaklaştır"
              disabled={zoom <= MIN_ZOOM}
              onPress={() => changeZoom(Math.round((zoom - ZOOM_STEP) * 10) / 10)}
              style={styles.zoomButton}
            >
              <Text style={[styles.zoomMark, { color: colors.primary, fontSize: scaleFont(20) }]}>-</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Yakınlaştır"
              disabled={zoom >= MAX_ZOOM}
              onPress={() => changeZoom(Math.round((zoom + ZOOM_STEP) * 10) / 10)}
              style={styles.zoomButton}
            >
              <Text style={[styles.zoomMark, { color: colors.primary, fontSize: scaleFont(20) }]}>+</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Yakınlaştırmayı sıfırla" onPress={resetZoom} style={styles.resetButton}>
              <Text style={[styles.resetLabel, { color: colors.primary, fontSize: scaleFont(13) }]}>Sıfırla</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: 0 },
  topBar: {
    minHeight: 52,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heading: { fontWeight: '700', flex: 1 },
  spinner: { marginTop: 24 },
  empty: { paddingHorizontal: 16, paddingTop: 8, lineHeight: 24 },
  stage: { flex: 1, minHeight: 0 },
  stageScroll: { flex: 1, minHeight: 0 },
  stageContent: { flexGrow: 1 },
  imageRow: { flexGrow: 1, justifyContent: 'center' },
  zoomDock: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    borderWidth: 1,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  zoomButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomMark: { fontWeight: '700' },
  resetButton: {
    minHeight: 44,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetLabel: { fontWeight: '700' },
});
