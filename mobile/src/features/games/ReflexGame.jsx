/*
================================================================================
DOSYA: mobile/src/features/games/ReflexGame.jsx
NE YAPAR?
  Kullanıcının tepki hızını milisaniye (ms) cinsinden ölçen çevrimdışı refleks
  oyunudur. Son 5 denemenin ortalamasını ve en hızlı rekoru saklar.

ALGORİTMA VE VERİ AKIŞI:
  - Durum makinesi 5 aşamadan oluşur: idle -> waiting -> ready -> result / tooSoon.
  - waiting aşamasında 1.4 – 3.8 saniye arası rastgele gecikme kurulur; kullanıcı
    ekran altın olmadan basarsa erken basma (tooSoon) yakalanır.
================================================================================
*/

import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../shared/context/ThemeContext';

function ratingFor(ms) {
  if (ms < 210) return 'Şimşek Gibi';
  if (ms < 280) return 'Çok Hızlı';
  if (ms < 360) return 'İyi Refleks';
  return 'Isınman Lazım';
}

export default function ReflexGame({ bestMs = null, onBestMs }) {
  const { colors, scaleFont } = useTheme();
  const [phase, setPhase] = useState('idle');
  const [lastMs, setLastMs] = useState(null);
  const [history, setHistory] = useState([]);
  const [best, setBest] = useState(bestMs);

  const timerRef = useRef(null);
  const readyAtRef = useRef(0);

  useEffect(() => {
    if (bestMs !== null && (best === null || bestMs < best)) {
      setBest(bestMs);
    }
  }, [bestMs, best]);

  useEffect(() => {
    return () => clearTimeout(timerRef.current);
  }, []);

  function startRound() {
    clearTimeout(timerRef.current);
    setPhase('waiting');
    const delay = 1400 + Math.floor(Math.random() * 2400);
    timerRef.current = setTimeout(() => {
      readyAtRef.current = Date.now();
      setPhase('ready');
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }
    }, delay);
  }

  function handlePadPress() {
    if (phase === 'idle' || phase === 'result' || phase === 'tooSoon') {
      startRound();
      return;
    }

    if (phase === 'waiting') {
      clearTimeout(timerRef.current);
      setPhase('tooSoon');
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      }
      return;
    }

    if (phase === 'ready') {
      const elapsed = Math.max(1, Date.now() - readyAtRef.current);
      setLastMs(elapsed);
      setHistory((prev) => [elapsed, ...prev].slice(0, 5));
      setPhase('result');
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      if (best === null || elapsed < best) {
        setBest(elapsed);
        onBestMs?.(elapsed);
      }
    }
  }

  const avgMs =
    history.length > 0
      ? Math.round(history.reduce((sum, n) => sum + n, 0) / history.length)
      : null;

  const padConfig = {
    idle: {
      bg: '#12234A',
      border: '#C0A058',
      icon: 'flash-outline',
      iconColor: '#DFC070',
      title: 'Başlamak İçin Dokun',
      sub: 'Ekran altın rengine döndüğü an bas.',
      textColor: '#FFFFFF',
    },
    waiting: {
      bg: '#7F1D1D',
      border: '#EF4444',
      icon: 'hourglass-outline',
      iconColor: '#FCA5A5',
      title: 'Bekle...',
      sub: 'Altın rengi görünce hemen dokun.',
      textColor: '#FFFFFF',
    },
    ready: {
      bg: '#DFC070',
      border: '#FFFFFF',
      icon: 'hand-left',
      iconColor: '#0B1633',
      title: 'ŞİMDİ BAS',
      sub: 'Hemen dokun',
      textColor: '#0B1633',
    },
    tooSoon: {
      bg: '#334155',
      border: '#F87171',
      icon: 'alert-circle-outline',
      iconColor: '#FCA5A5',
      title: 'Çok Erken Bastın',
      sub: 'Tekrar denemek için dokun.',
      textColor: '#FFFFFF',
    },
    result: {
      bg: '#12234A',
      border: '#4ADE80',
      icon: 'stopwatch-outline',
      iconColor: '#4ADE80',
      title: `${lastMs} ms`,
      sub: `${ratingFor(lastMs || 0)} · Yeni tur için dokun`,
      textColor: '#FFFFFF',
    },
  }[phase];

  return (
    <View style={styles.wrap}>
      <View style={styles.statsRow}>
        <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.accent }]}>
          <Text style={[styles.statLabel, { color: colors.accent }]}>EN HIZLI</Text>
          <Text numberOfLines={1} style={[styles.statVal, { color: colors.textPrimary, fontSize: scaleFont(17) }]}>
            {best !== null ? `${best} ms` : '—'}
          </Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>SON 5 ORT.</Text>
          <Text numberOfLines={1} style={[styles.statVal, { color: colors.textPrimary, fontSize: scaleFont(17) }]}>
            {avgMs !== null ? `${avgMs} ms` : '—'}
          </Text>
        </View>
      </View>

      <Pressable
        onPress={handlePadPress}
        style={[
          styles.pad,
          { backgroundColor: padConfig.bg, borderColor: padConfig.border },
        ]}
      >
        <Ionicons name={padConfig.icon} size={46} color={padConfig.iconColor} />
        <Text style={[styles.padTitle, { color: padConfig.textColor }]}>
          {padConfig.title}
        </Text>
        <Text
          style={[
            styles.padSub,
            {
              color:
                phase === 'ready'
                  ? 'rgba(11, 22, 51, 0.8)'
                  : 'rgba(255, 255, 255, 0.82)',
            },
          ]}
        >
          {padConfig.sub}
        </Text>
      </Pressable>

      {history.length > 0 ? (
        <View style={styles.historyRow}>
          {history.map((ms, idx) => (
            <View
              key={`${ms}-${idx}`}
              style={[
                styles.historyPill,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.historyText, { color: colors.textPrimary }]}>
                {ms} ms
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', alignItems: 'center', gap: 14 },
  statsRow: { width: '100%', maxWidth: 348, flexDirection: 'row', gap: 10 },
  statBox: { flex: 1, borderWidth: 1, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  statLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.9 },
  statVal: { fontWeight: '800', marginTop: 2 },
  pad: { width: '100%', maxWidth: 348, height: 270, borderWidth: 2, borderRadius: 20, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 10 },
  padTitle: { fontSize: 28, fontWeight: '800', textAlign: 'center' },
  padSub: { fontSize: 14, fontWeight: '600', textAlign: 'center' },
  historyRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, maxWidth: 348 },
  historyPill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  historyText: { fontSize: 12, fontWeight: '700' },
});
