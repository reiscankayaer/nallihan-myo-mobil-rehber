/*
================================================================================
DOSYA: mobile/app/takvim.js
NE YAPAR?
  Admin panelinden yüklenen resmi Akademik Takvim görselini yüksek
  çözünürlüklü ve yakınlaştırılabilir (1x - 4x) biçimde gösterir.

VERİ AKIŞI:
  - Firestore `academicCalendar/current` belgesindeki `imageData` (base64 veri
    URI) alanını `useFirestoreWithCache` ile dinler.
  - İnternet yoksa cihazdaki son kayıtlı takvim görseli gösterilir.
  - iOS'ta iki parmakla yakınlaştırma, Android ve Web'de sağ alttaki +/-/Sıfırla
    kontrolleri aynı 1x–4x aralığını yönetir.

ÖNEMLİ FONKSİYONLAR:
  - listenCalendar(onNext, onError): Firestore dinleyicisi; yalnızca güvenli
    `data:image/` önekli görselleri kabul eder.
  - changeZoom(next) / resetZoom(): Görsel ölçeğini güvenli sınırda tutar.
================================================================================
*/

import { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { doc, onSnapshot } from 'firebase/firestore';
import Ionicons from '@expo/vector-icons/Ionicons';

import LogoWatermark from '../src/shared/components/LogoWatermark';
import ScalePressable from '../src/shared/components/ScalePressable';
import { SkeletonBox } from '../src/shared/components/Skeleton';
import { db } from '../src/shared/services/firebase';
import { useTheme } from '../src/shared/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../src/shared/utils/offlineCache';

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;

function listenCalendar(onNext, onError) {
  return onSnapshot(
    doc(db, 'academicCalendar', 'current'),
    (snapshot) => {
      const data = snapshot.data() || {};
      const imageData =
        typeof data.imageData === 'string' && data.imageData.startsWith('data:image/')
          ? data.imageData
          : '';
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
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <LogoWatermark />

      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Geri"
          onPress={() => router.back()}
          scaleTo={0.9}
          style={[styles.back, { backgroundColor: colors.surface }]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
        </ScalePressable>
        <Text
          accessibilityRole="header"
          style={[styles.heading, { color: colors.textPrimary, fontSize: scaleFont(20) }]}
        >
          Akademik Takvim
        </Text>
        {imageData ? (
          <View style={[styles.zoomBadge, { backgroundColor: colors.accentSoft }]}>
            <Text style={[styles.zoomBadgeText, { color: colors.accent }]}>
              {Math.round(zoom * 100)}%
            </Text>
          </View>
        ) : null}
      </View>

      <OfflineBanner visible={calendar.isOffline} />

      {!calendar.ready ? (
        <View style={styles.skeletonWrap}>
          <SkeletonBox width="100%" height={360} radius={16} />
        </View>
      ) : null}

      {calendar.ready && !imageData ? (
        <View style={styles.emptyWrap}>
          <Ionicons name="calendar-outline" size={34} color={colors.accent} />
          <Text style={[styles.empty, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>
            Akademik takvim görseli henüz eklenmedi. Admin panelinden yüklendiğinde burada görünecektir.
          </Text>
        </View>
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
            maximumZoomScale={MAX_ZOOM}
            minimumZoomScale={MIN_ZOOM}
            bouncesZoom
            centerContent={zoom === MIN_ZOOM}
            showsVerticalScrollIndicator
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator
              contentContainerStyle={styles.imageRow}
            >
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

          {/* Sağ Alt Yakınlaştırma Kontrol Çubuğu */}
          <View
            style={[
              styles.zoomDock,
              { backgroundColor: colors.card, borderColor: colors.accent },
            ]}
          >
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Uzaklaştır"
              disabled={zoom <= MIN_ZOOM}
              haptic="selection"
              onPress={() => changeZoom(Math.round((zoom - ZOOM_STEP) * 10) / 10)}
              style={[styles.zoomButton, zoom <= MIN_ZOOM && { opacity: 0.4 }]}
            >
              <Ionicons name="remove" size={20} color={colors.textPrimary} />
            </ScalePressable>

            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Yakınlaştır"
              disabled={zoom >= MAX_ZOOM}
              haptic="selection"
              onPress={() => changeZoom(Math.round((zoom + ZOOM_STEP) * 10) / 10)}
              style={[styles.zoomButton, zoom >= MAX_ZOOM && { opacity: 0.4 }]}
            >
              <Ionicons name="add" size={20} color={colors.textPrimary} />
            </ScalePressable>

            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Yakınlaştırmayı sıfırla"
              haptic="selection"
              onPress={resetZoom}
              style={[styles.resetButton, { borderLeftColor: colors.border }]}
            >
              <Text style={[styles.resetLabel, { color: colors.accent, fontSize: scaleFont(13) }]}>
                Sıfırla
              </Text>
            </ScalePressable>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: 0 },
  topBar: {
    minHeight: 56,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  back: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { fontWeight: '700', flex: 1 },
  zoomBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  zoomBadgeText: { fontSize: 12, fontWeight: '800' },
  skeletonWrap: { padding: 16 },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 12,
  },
  empty: { textAlign: 'center', lineHeight: 22 },
  stage: { flex: 1, minHeight: 0 },
  stageScroll: { flex: 1, minHeight: 0 },
  stageContent: { flexGrow: 1 },
  imageRow: { flexGrow: 1, justifyContent: 'center' },
  zoomDock: {
    position: 'absolute',
    right: 14,
    bottom: 16,
    borderWidth: 1.5,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    elevation: 8,
  },
  zoomButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetButton: {
    minHeight: 44,
    paddingHorizontal: 13,
    borderLeftWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetLabel: { fontWeight: '800' },
});
