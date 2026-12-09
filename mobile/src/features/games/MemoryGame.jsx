/*
================================================================================
DOSYA: mobile/src/features/games/MemoryGame.jsx
NE YAPAR?
  Kampüs temalı 8 farklı ikonun çiftlerinden (16 kart) oluşan çevrimdışı hafıza
  eşleştirme oyunudur. Hamle sayacı, kronometre ve en az hamle rekoru tutar.

ÖNEMLİ FONKSİYONLAR:
  - createDeck(): 8 ikonu çiftleyip Fisher-Yates algoritmasıyla rastgele karıştırır.
  - handleFlip(index): İki kartı karşılaştırır; eşleşmezse 650 ms bekleyip kapatır
    ve bu sürede 3. karta basılmasını locked kilidiyle engeller.
================================================================================
*/

import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';

import ScalePressable from '../../shared/components/ScalePressable';
import { useTheme } from '../../shared/context/ThemeContext';

const SYMBOLS = [
  { key: 'code', icon: 'code-slash', label: 'Yazılım', color: '#38BDF8' },
  { key: 'chip', icon: 'hardware-chip', label: 'Elektronik', color: '#F59E0B' },
  { key: 'flash', icon: 'flash', label: 'Enerji', color: '#FACC15' },
  { key: 'leaf', icon: 'leaf', label: 'Yenilenebilir', color: '#4ADE80' },
  { key: 'food', icon: 'restaurant', label: 'Yemekhane', color: '#FB7185' },
  { key: 'bus', icon: 'bus', label: 'EGO 677', color: '#60A5FA' },
  { key: 'school', icon: 'school', label: 'Kampüs', color: '#DFC070' },
  { key: 'trophy', icon: 'trophy', label: 'Başarı', color: '#C084FC' },
];

function createDeck() {
  const doubled = [...SYMBOLS, ...SYMBOLS].map((item, idx) => ({
    uid: `${item.key}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    ...item,
    matched: false,
  }));
  for (let i = doubled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled;
}

export default function MemoryGame({ bestMoves = null, onBestMoves }) {
  const { colors, scaleFont } = useTheme();
  const { width: windowWidth } = useWindowDimensions();

  const [deck, setDeck] = useState(createDeck);
  const [opened, setOpened] = useState([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [locked, setLocked] = useState(false);
  const [best, setBest] = useState(bestMoves);

  const timerRef = useRef(null);
  const flipBackRef = useRef(null);

  const matchedPairs = deck.filter((c) => c.matched).length / 2;
  const completed = matchedPairs === SYMBOLS.length;

  useEffect(() => {
    if (bestMoves !== null && (best === null || bestMoves < best)) {
      setBest(bestMoves);
    }
  }, [bestMoves, best]);

  useEffect(() => {
    if (!started || completed) return undefined;
    timerRef.current = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [started, completed]);

  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      clearTimeout(flipBackRef.current);
    };
  }, []);

  function resetGame() {
    clearInterval(timerRef.current);
    clearTimeout(flipBackRef.current);
    setDeck(createDeck());
    setOpened([]);
    setMoves(0);
    setSeconds(0);
    setStarted(false);
    setLocked(false);
  }

  function handleFlip(index) {
    if (locked || completed) return;
    if (opened.includes(index) || deck[index].matched) return;

    if (!started) setStarted(true);
    const nextOpened = [...opened, index];
    setOpened(nextOpened);

    if (nextOpened.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [firstIdx, secondIdx] = nextOpened;

      if (deck[firstIdx].key === deck[secondIdx].key) {
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
        const nextDeck = deck.map((card, i) =>
          i === firstIdx || i === secondIdx ? { ...card, matched: true } : card,
        );
        setDeck(nextDeck);
        setOpened([]);

        const finished = nextDeck.every((c) => c.matched);
        if (finished && (best === null || nextMoves < best)) {
          setBest(nextMoves);
          onBestMoves?.(nextMoves);
        }
      } else {
        setLocked(true);
        flipBackRef.current = setTimeout(() => {
          setOpened([]);
          setLocked(false);
        }, 650);
      }
    }
  }

  const gridWidth = Math.min(windowWidth - 36, 348);
  const gap = 8;
  const cardSize = Math.floor((gridWidth - gap * 3) / 4);

  return (
    <View style={styles.wrap}>
      <View style={[styles.statsRow, { maxWidth: gridWidth }]}>
        <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>HAMLE</Text>
          <Text style={[styles.statVal, { color: colors.textPrimary, fontSize: scaleFont(17) }]}>
            {moves}
          </Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>SÜRE</Text>
          <Text style={[styles.statVal, { color: colors.textPrimary, fontSize: scaleFont(17) }]}>
            {seconds}s
          </Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.accent }]}>
          <Text style={[styles.statLabel, { color: colors.accent }]}>EN İYİ</Text>
          <Text style={[styles.statVal, { color: colors.textPrimary, fontSize: scaleFont(17) }]}>
            {best !== null ? best : '—'}
          </Text>
        </View>
        <ScalePressable
          onPress={resetGame}
          style={[styles.resetBtn, { backgroundColor: '#12234A', borderColor: '#C0A058' }]}
        >
          <Ionicons name="refresh" size={20} color="#DFC070" />
        </ScalePressable>
      </View>

      <View style={[styles.grid, { width: gridWidth, gap }]}>
        {deck.map((card, index) => {
          const revealed = card.matched || opened.includes(index);
          return (
            <ScalePressable
              key={card.uid}
              onPress={() => handleFlip(index)}
              haptic="selection"
              scaleTo={0.94}
              style={[
                styles.card,
                {
                  width: cardSize,
                  height: cardSize,
                  backgroundColor: card.matched
                    ? '#12234A'
                    : revealed
                    ? colors.card
                    : '#162850',
                  borderColor: card.matched
                    ? '#DFC070'
                    : revealed
                    ? colors.accent
                    : 'rgba(192, 160, 88, 0.35)',
                },
              ]}
            >
              {revealed ? (
                <Ionicons name={card.icon} size={28} color={card.color} />
              ) : (
                <Ionicons name="help" size={24} color="rgba(223, 192, 112, 0.55)" />
              )}
            </ScalePressable>
          );
        })}
      </View>

      {completed ? (
        <View style={[styles.winBox, { backgroundColor: '#12234A', borderColor: '#DFC070' }]}>
          <Ionicons name="trophy" size={24} color="#DFC070" />
          <View style={styles.winTextWrap}>
            <Text style={styles.winTitle}>Tebrikler — Hepsi Eşleşti</Text>
            <Text style={styles.winSub}>
              {moves} hamlede, {seconds} saniyede tamamladın.
            </Text>
          </View>
          <ScalePressable onPress={resetGame} style={styles.winBtn}>
            <Text style={styles.winBtnText}>Yeni</Text>
          </ScalePressable>
        </View>
      ) : (
        <Text style={[styles.hint, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
          {matchedPairs}/{SYMBOLS.length} çift bulundu — en az hamleyle tüm kampüs ikonlarını eşleştir.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 14 },
  statsRow: { width: '100%', flexDirection: 'row', gap: 8, alignItems: 'center' },
  statBox: { flex: 1, borderWidth: 1, borderRadius: 12, paddingVertical: 8, alignItems: 'center' },
  statLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  statVal: { fontWeight: '800' },
  resetBtn: { width: 46, height: 46, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  card: { borderWidth: 1.5, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  winBox: { width: '100%', maxWidth: 348, borderWidth: 1, borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  winTextWrap: { flex: 1, gap: 2 },
  winTitle: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  winSub: { color: '#CBD5E1', fontSize: 12 },
  winBtn: { backgroundColor: '#DFC070', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  winBtnText: { color: '#0B1633', fontWeight: '800', fontSize: 13 },
  hint: { textAlign: 'center', lineHeight: 18 },
});
