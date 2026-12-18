/*
================================================================================
DOSYA: mobile/src/features/games/Game2048.jsx
NE YAPAR?
  %100 çevrimdışı çalışan kurumsal temalı 4x4 2048 bulmaca oyunudur.
  Telefonda parmakla kaydırma (PanResponder), web'de klavye ok tuşları/WASD,
  ayrıca ekran altı yön butonları ve 1 hamle geri alma (Undo) desteği sunar.

ALGORİTMA VE VERİ AKIŞI:
  - 4 farklı yön (sol/sağ/yukarı/aşağı) için ayrı kod yazmak yerine tüm yönler
    matris transpozu (transpose) ve satır çevirme (reverse) ile tek bir
    slideRowLeft() fonksiyonuna indirgenir. Bu sayede kod kısa ve hatasız kalır.

ÖNEMLİ FONKSİYONLAR:
  - slideRowLeft(row): Tek satırda sıfırları eler, aynı komşu sayıları birleştirir.
  - transpose(board): Satır ve sütunları yer değiştirir (dikey hamleler için).
  - moveBoard(board, dir): Seçilen yöndeki yeni tahtayı ve kazanılan puanı döner.
  - hasAnyMove(board): Boş kare veya birleşebilir komşu kalıp kalmadığını denetler.

BİRLEŞME ANİMASYONU:
  - moveBoard() birleşen hücreleri de işaretler. Birleşen taş önce büyüyüp
    küçülür, sonra titrer; sayı büyüdükçe titreme güçlenir ve uzar (8'den
    itibaren). 256 ve üstünde tüm tahta da kısa sarsılır. Yeni gelen taş
    küçükten büyüyerek belirir.

OYUN SONU:
  - Hamle kalmadığında GameOverOverlay tüm oyun alanını (skor satırı, geri al,
    tahta, yön tuşları) örter; tek yol "Tekrar Oyna" olur.
================================================================================
*/

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';

import ScalePressable from '../../shared/components/ScalePressable';
import { useTheme } from '../../shared/context/ThemeContext';
import GameOverOverlay from './GameOverOverlay';

const SIZE = 4;
const USE_NATIVE = Platform.OS !== 'web';

const TILE_COLORS = {
  0: { bg: 'rgba(148, 163, 184, 0.14)', text: 'transparent' },
  2: { bg: '#E2E8F0', text: '#0F1D3D' },
  4: { bg: '#CBD5E1', text: '#0F1D3D' },
  8: { bg: '#E6CC80', text: '#12234A' },
  16: { bg: '#D4AF37', text: '#12234A' },
  32: { bg: '#C08B3E', text: '#FFFFFF' },
  64: { bg: '#B45309', text: '#FFFFFF' },
  128: { bg: '#1E3A8A', text: '#DFC070' },
  256: { bg: '#172E6E', text: '#DFC070' },
  512: { bg: '#12234A', text: '#DFC070' },
  1024: { bg: '#0B1633', text: '#FDE68A' },
  2048: { bg: '#DFC070', text: '#0B1633' },
};

/*
  Tek taş. pulse değişince (birleşme) önce büyüyüp küçülür, ardından değere
  göre titrer: 8 → hafif, 2048 → güçlü ve uzun. spawn değişince belirir.
*/
function Tile({ value, size, pulse, spawn }) {
  const scale = useRef(new Animated.Value(1)).current;
  const shake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!pulse) return;
    const level = Math.log2(value);
    scale.setValue(1);
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 1.18,
        duration: 90,
        useNativeDriver: USE_NATIVE,
      }),
      Animated.spring(scale, {
        toValue: 1,
        speed: 24,
        bounciness: 10,
        useNativeDriver: USE_NATIVE,
      }),
    ]).start();
    if (level >= 3) {
      const amp = Math.min(7, 1 + (level - 3) * 0.8);
      const shakes = Math.min(10, 3 + Math.floor(level - 3));
      const steps = [];
      for (let i = 0; i < shakes; i += 1) {
        const k = 1 - i / shakes;
        steps.push(
          Animated.timing(shake, {
            toValue: (i % 2 === 0 ? 1 : -1) * amp * k,
            duration: 38,
            easing: Easing.linear,
            useNativeDriver: USE_NATIVE,
          }),
        );
      }
      steps.push(
        Animated.timing(shake, {
          toValue: 0,
          duration: 38,
          useNativeDriver: USE_NATIVE,
        }),
      );
      shake.setValue(0);
      Animated.sequence([Animated.delay(90), ...steps]).start();
    }
  }, [pulse]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!spawn) return;
    scale.setValue(0.2);
    Animated.spring(scale, {
      toValue: 1,
      speed: 18,
      bounciness: 6,
      useNativeDriver: USE_NATIVE,
    }).start();
  }, [spawn]); // eslint-disable-line react-hooks/exhaustive-deps

  const palette = TILE_COLORS[value] || { bg: '#DFC070', text: '#0B1633' };
  const fontSize = value >= 1024 ? size * 0.26 : value >= 128 ? size * 0.31 : size * 0.38;
  const rotate = shake.interpolate({
    inputRange: [-7, 7],
    outputRange: ['-3deg', '3deg'],
  });

  return (
    <Animated.View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          backgroundColor: palette.bg,
          transform: [{ translateX: shake }, { rotate }, { scale }],
        },
        value >= 128 && styles.tileGlow,
      ]}
    >
      {value > 0 ? (
        <Text allowFontScaling={false} style={[styles.tileText, { color: palette.text, fontSize }]}>
          {value}
        </Text>
      ) : null}
    </Animated.View>
  );
}

function createEmptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function cloneBoard(board) {
  return board.map((row) => [...row]);
}

function spawnTile(board) {
  const empty = [];
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (board[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return board;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const next = cloneBoard(board);
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  next.spawned = `${r}-${c}`;
  return next;
}

function createInitialBoard() {
  return spawnTile(spawnTile(createEmptyBoard()));
}

// 2048 temel kuralı: Sıfırları sıkıştır, yan yana eşit iki taşı tek hamlede birleştir, sağa sıfır doldur
function slideRowLeft(row) {
  const nonZero = row.filter((n) => n !== 0);
  const merged = [];
  const flags = [];
  let gained = 0;
  for (let i = 0; i < nonZero.length; i += 1) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      merged.push(val);
      flags.push(1);
      gained += val;
      i += 1;
    } else {
      merged.push(nonZero[i]);
      flags.push(0);
    }
  }
  while (merged.length < SIZE) {
    merged.push(0);
    flags.push(0);
  }
  const changed = merged.some((v, idx) => v !== row[idx]);
  return { row: merged, flags, gained, changed };
}

function transpose(board) {
  const out = createEmptyBoard();
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      out[c][r] = board[r][c];
    }
  }
  return out;
}

// Tüm 4 yönü transpoz ve ters çevirme ile tek bir sola kaydırma algoritmasına indirger
function moveBoard(board, direction) {
  let working = cloneBoard(board);
  if (direction === 'up' || direction === 'down') {
    working = transpose(working);
  }
  if (direction === 'right' || direction === 'down') {
    working = working.map((row) => [...row].reverse());
  }

  let totalGained = 0;
  let moved = false;
  let flagBoard = [];
  let result = working.map((row) => {
    const step = slideRowLeft(row);
    totalGained += step.gained;
    if (step.changed) moved = true;
    flagBoard.push(step.flags);
    return step.row;
  });

  if (direction === 'right' || direction === 'down') {
    result = result.map((row) => [...row].reverse());
    flagBoard = flagBoard.map((row) => [...row].reverse());
  }
  if (direction === 'up' || direction === 'down') {
    result = transpose(result);
    flagBoard = transpose(flagBoard);
  }

  // Birleşme olan hücreler ("r-c"), animasyon için
  const merged = [];
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (flagBoard[r][c]) merged.push(`${r}-${c}`);
    }
  }
  return { board: result, gained: totalGained, moved, merged };
}

function hasAnyMove(board) {
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const val = board[r][c];
      if (val === 0) return true;
      if (c + 1 < SIZE && board[r][c + 1] === val) return true;
      if (r + 1 < SIZE && board[r + 1][c] === val) return true;
    }
  }
  return false;
}

function hasReached2048(board) {
  return board.some((row) => row.some((val) => val >= 2048));
}

export default function Game2048({ bestScore = 0, onBestScore }) {
  const { colors, scaleFont } = useTheme();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const [board, setBoard] = useState(createInitialBoard);
  const [prevState, setPrevState] = useState(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(bestScore);
  const [wonBanner, setWonBanner] = useState(false);
  // fx: birleşen hücreler ve yeni taşın yeri; tick her hamlede artar (animasyon tetikleyici)
  const [fx, setFx] = useState({ tick: 0, merged: [], spawned: null });
  const boardShake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (bestScore > best) setBest(bestScore);
  }, [bestScore, best]);

  const gameOver = useMemo(() => !hasAnyMove(board), [board]);
  // Tahta ekrana sığar: skor satırı ve yön tuşları için yükseklikten pay bırakılır
  const boardSize = Math.max(240, Math.min(windowWidth - 40, 380, windowHeight - 380));
  const tileGap = 8;
  const tileSize = Math.floor((boardSize - tileGap * (SIZE + 1)) / SIZE);

  const performMove = useCallback(
    (direction) => {
      const { board: nextRaw, gained, moved, merged } = moveBoard(board, direction);
      if (!moved) return;
      const nextBoard = spawnTile(nextRaw);
      setFx((cur) => ({
        tick: cur.tick + 1,
        merged,
        spawned: nextBoard.spawned || null,
      }));
      // 256 ve üstü birleşmede tüm tahta kısa sarsılır
      const biggest = merged.reduce((max, key) => {
        const [r, c] = key.split('-').map(Number);
        return Math.max(max, nextBoard[r][c]);
      }, 0);
      if (biggest >= 256) {
        boardShake.setValue(0);
        Animated.timing(boardShake, {
          toValue: 1,
          duration: 420,
          easing: Easing.linear,
          useNativeDriver: USE_NATIVE,
        }).start();
      }
      const nextScore = score + gained;

      setPrevState({ board, score });
      setBoard(nextBoard);
      setScore(nextScore);

      if (Platform.OS !== 'web' && gained > 0) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }

      if (nextScore > best) {
        setBest(nextScore);
        onBestScore?.(nextScore);
      }

      if (!wonBanner && hasReached2048(nextBoard)) {
        setWonBanner(true);
      }
    },
    [board, score, best, onBestScore, wonBanner, boardShake],
  );

  const moveRef = useRef(performMove);
  moveRef.current = performMove;

  // Web klavye destegi (Ok tuslari + WASD)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const onKeyDown = (event) => {
      const map = {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowUp: 'up',
        ArrowDown: 'down',
        a: 'left',
        A: 'left',
        d: 'right',
        D: 'right',
        w: 'up',
        W: 'up',
        s: 'down',
        S: 'down',
      };
      const dir = map[event.key];
      if (!dir) return;
      event.preventDefault();
      moveRef.current(dir);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 || Math.abs(g.dy) > 12,
      onPanResponderRelease: (_, g) => {
        const absX = Math.abs(g.dx);
        const absY = Math.abs(g.dy);
        if (Math.max(absX, absY) < 22) return;
        if (absX > absY) {
          moveRef.current(g.dx > 0 ? 'right' : 'left');
        } else {
          moveRef.current(g.dy > 0 ? 'down' : 'up');
        }
      },
    }),
  ).current;

  function resetGame() {
    setBoard(createInitialBoard());
    setPrevState(null);
    setScore(0);
    setWonBanner(false);
    setFx((cur) => ({ tick: cur.tick + 1, merged: [], spawned: null }));
  }

  function handleUndo() {
    if (!prevState) return;
    setBoard(prevState.board);
    setScore(prevState.score);
    setPrevState(null);
  }

  return (
    <View style={styles.wrap}>
      {/* Skor ve Aksiyon Satiri */}
      <View style={styles.statsRow}>
        <View
          style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>SKOR</Text>
          <Text style={[styles.statVal, { color: colors.textPrimary, fontSize: scaleFont(18) }]}>
            {score}
          </Text>
        </View>
        <View
          style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.accent }]}
        >
          <Text style={[styles.statLabel, { color: colors.accent }]}>REKOR</Text>
          <Text style={[styles.statVal, { color: colors.textPrimary, fontSize: scaleFont(18) }]}>
            {best}
          </Text>
        </View>
        <ScalePressable
          onPress={handleUndo}
          disabled={!prevState}
          style={[
            styles.toolBtn,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              opacity: prevState ? 1 : 0.45,
            },
          ]}
        >
          <Ionicons name="arrow-undo-outline" size={20} color={colors.textPrimary} />
        </ScalePressable>
        <ScalePressable
          onPress={resetGame}
          style={[styles.toolBtn, { backgroundColor: '#12234A', borderColor: '#C0A058' }]}
        >
          <Ionicons name="refresh" size={20} color="#DFC070" />
        </ScalePressable>
      </View>

      {wonBanner ? (
        <View style={[styles.banner, { backgroundColor: '#12234A', borderColor: '#DFC070' }]}>
          <Ionicons name="trophy" size={18} color="#DFC070" />
          <Text style={styles.bannerText}>2048 oldu — oynamaya devam edebilirsin</Text>
        </View>
      ) : null}

      {/* 4x4 Oyun Tahtasi (büyük birleşmede yatay sarsılır) */}
      <Animated.View
        style={{
          transform: [
            {
              translateX: boardShake.interpolate({
                inputRange: [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1],
                outputRange: [0, -7, 6, -4, 3, -1, 0],
              }),
            },
          ],
        }}
      >
        <View
          {...panResponder.panHandlers}
          style={[
            styles.board,
            {
              width: boardSize,
              height: boardSize,
              padding: tileGap,
              gap: tileGap,
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          {board.map((row, r) => (
            <View key={r} style={[styles.boardRow, { gap: tileGap }]}>
              {row.map((val, c) => {
                const key = `${r}-${c}`;
                return (
                  <Tile
                    key={key}
                    value={val}
                    size={tileSize}
                    pulse={val > 0 && fx.merged.includes(key) ? fx.tick : 0}
                    spawn={fx.spawned === key ? fx.tick : 0}
                  />
                );
              })}
            </View>
          ))}
        </View>
      </Animated.View>

      {/* Yon Tuslari (Hem Web hem tek el kullanim icin) */}
      <View style={styles.dpad}>
        <ScalePressable
          onPress={() => performMove('up')}
          haptic="selection"
          style={[styles.dpadBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Ionicons name="chevron-up" size={22} color={colors.textPrimary} />
        </ScalePressable>
        <View style={styles.dpadMiddle}>
          <ScalePressable
            onPress={() => performMove('left')}
            haptic="selection"
            style={[styles.dpadBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
          </ScalePressable>
          <ScalePressable
            onPress={() => performMove('down')}
            haptic="selection"
            style={[styles.dpadBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="chevron-down" size={22} color={colors.textPrimary} />
          </ScalePressable>
          <ScalePressable
            onPress={() => performMove('right')}
            haptic="selection"
            style={[styles.dpadBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="chevron-forward" size={22} color={colors.textPrimary} />
          </ScalePressable>
        </View>
      </View>

      <Text style={[styles.hint, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
        Aynı sayıları birleştirerek 2048 hedefine ulaş. Kaydırabilir, yön tuşlarını veya klavyeyi
        kullanabilirsin.
      </Text>

      {/* Oyun Sonu: tüm oyun alanını örten tek katman (en son çizilir) */}
      {gameOver ? (
        <GameOverOverlay
          icon="grid-outline"
          title="Hamle Kalmadı"
          message="Tahta doldu ve birleşebilecek komşu taş kalmadı."
          stats={[
            { label: 'SKOR', value: score },
            { label: 'REKOR', value: best, highlight: true },
          ]}
          onRestart={resetGame}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 14, position: 'relative' },
  statsRow: {
    width: '100%',
    maxWidth: 340,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  statBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  statLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  statVal: { fontWeight: '800' },
  toolBtn: {
    width: 46,
    height: 46,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  banner: {
    width: '100%',
    maxWidth: 340,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bannerText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  board: { borderWidth: 1.5, borderRadius: 16 },
  boardRow: { flexDirection: 'row' },
  tile: { borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tileGlow: {
    shadowColor: '#DFC070',
    shadowOpacity: 0.55,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  tileText: { fontWeight: '800' },
  dpad: { alignItems: 'center', gap: 8 },
  dpadMiddle: { flexDirection: 'row', gap: 8 },
  dpadBtn: {
    width: 52,
    height: 44,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: { textAlign: 'center', lineHeight: 18, maxWidth: 320 },
});
