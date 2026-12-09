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
================================================================================
*/

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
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

const SIZE = 4;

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
  return next;
}

function createInitialBoard() {
  return spawnTile(spawnTile(createEmptyBoard()));
}

// 2048 temel kuralı: Sıfırları sıkıştır, yan yana eşit iki taşı tek hamlede birleştir, sağa sıfır doldur
function slideRowLeft(row) {
  const nonZero = row.filter((n) => n !== 0);
  const merged = [];
  let gained = 0;
  for (let i = 0; i < nonZero.length; i += 1) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      merged.push(val);
      gained += val;
      i += 1;
    } else {
      merged.push(nonZero[i]);
    }
  }
  while (merged.length < SIZE) merged.push(0);
  const changed = merged.some((v, idx) => v !== row[idx]);
  return { row: merged, gained, changed };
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
  let result = working.map((row) => {
    const step = slideRowLeft(row);
    totalGained += step.gained;
    if (step.changed) moved = true;
    return step.row;
  });

  if (direction === 'right' || direction === 'down') {
    result = result.map((row) => [...row].reverse());
  }
  if (direction === 'up' || direction === 'down') {
    result = transpose(result);
  }

  return { board: result, gained: totalGained, moved };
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
  const { width: windowWidth } = useWindowDimensions();

  const [board, setBoard] = useState(createInitialBoard);
  const [prevState, setPrevState] = useState(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(bestScore);
  const [wonBanner, setWonBanner] = useState(false);

  useEffect(() => {
    if (bestScore > best) setBest(bestScore);
  }, [bestScore, best]);

  const gameOver = useMemo(() => !hasAnyMove(board), [board]);
  const boardSize = Math.min(windowWidth - 40, 340);
  const tileGap = 8;
  const tileSize = Math.floor((boardSize - tileGap * (SIZE + 1)) / SIZE);

  const performMove = useCallback(
    (direction) => {
      const { board: nextRaw, gained, moved } = moveBoard(board, direction);
      if (!moved) return;

      const nextBoard = spawnTile(nextRaw);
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
    [board, score, best, onBestScore, wonBanner],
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
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 12 || Math.abs(g.dy) > 12,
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
        <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>SKOR</Text>
          <Text style={[styles.statVal, { color: colors.textPrimary, fontSize: scaleFont(18) }]}>
            {score}
          </Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.accent }]}>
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

      {/* 4x4 Oyun Tahtasi */}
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
              const palette = TILE_COLORS[val] || { bg: '#DFC070', text: '#0B1633' };
              const fontSize = val >= 1024 ? 18 : val >= 128 ? 22 : 26;
              return (
                <View
                  key={`${r}-${c}`}
                  style={[
                    styles.tile,
                    {
                      width: tileSize,
                      height: tileSize,
                      backgroundColor: palette.bg,
                    },
                  ]}
                >
                  {val > 0 ? (
                    <Text style={[styles.tileText, { color: palette.text, fontSize }]}>
                      {val}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        ))}

        {gameOver ? (
          <View style={styles.overlay}>
            <Text style={styles.overlayTitle}>Hamle Kalmadı</Text>
            <Text style={styles.overlaySub}>Skorun: {score}</Text>
            <ScalePressable onPress={resetGame} style={styles.overlayBtn}>
              <Text style={styles.overlayBtnText}>Tekrar Oyna</Text>
            </ScalePressable>
          </View>
        ) : null}
      </View>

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
        Aynı sayıları birleştirerek 2048 hedefine ulaş. Kaydırabilir, yön tuşlarını veya klavyeyi kullanabilirsin.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 14 },
  statsRow: { width: '100%', maxWidth: 340, flexDirection: 'row', gap: 8, alignItems: 'center' },
  statBox: { flex: 1, borderWidth: 1, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10, alignItems: 'center' },
  statLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  statVal: { fontWeight: '800' },
  toolBtn: { width: 46, height: 46, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  banner: { width: '100%', maxWidth: 340, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  bannerText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  board: { borderWidth: 1.5, borderRadius: 16, position: 'relative' },
  boardRow: { flexDirection: 'row' },
  tile: { borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tileText: { fontWeight: '800' },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(11, 22, 51, 0.86)', borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 8 },
  overlayTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  overlaySub: { color: '#DFC070', fontSize: 16, fontWeight: '700' },
  overlayBtn: { marginTop: 6, backgroundColor: '#DFC070', borderRadius: 999, paddingHorizontal: 22, paddingVertical: 10 },
  overlayBtnText: { color: '#0B1633', fontWeight: '800', fontSize: 14 },
  dpad: { alignItems: 'center', gap: 8 },
  dpadMiddle: { flexDirection: 'row', gap: 8 },
  dpadBtn: { width: 52, height: 44, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  hint: { textAlign: 'center', lineHeight: 18, maxWidth: 320 },
});
