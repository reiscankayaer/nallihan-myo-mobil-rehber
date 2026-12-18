/*
================================================================================
DOSYA: mobile/src/features/games/BlockBlastGame.jsx
NE YAPAR?
  %100 çevrimdışı çalışan 8x8 ızgaralı Block Blast (Kampüs Blok) oyunudur.
  3'lü parça tepsisi, sürükle-bırak (veya dokun-yerleştir), canlı satır/sütun
  patlama önizlemesi, patlama efekti ve katlanan kombo puanlama sistemi içerir.

KOMBO VE PUAN:
  - Her yerleştirilen hücre 1 puan.
  - Hat patlatan her hamle komboyu 1 artırır. Arka arkaya 3 hamle hiç hat
    patlamazsa kombo sıfırlanır.
  - Hat puanı: 10 × hat² (aynı anda 2 hat 40, 3 hat 90) × kombo çarpanı.
  - Tahta tamamen boşalırsa: 300 × kombo "TAHTA TEMİZ" bonusu.

PATLAMA EFEKTİ:
  - Temizlenen her blok kısa bir an parlar, sonra dört parçaya bölünüp
    kendi renginde dağılır, düşerek kaybolur (BurstLayer). Hatlar uçtan uca
    dalga gibi patlar. Blok renkleri değişmez; parçalar bloğun rengindedir.

ALGORİTMA VE VERİ AKIŞI:
  - Tahta 8x8 boyutlu iki boyutlu bir dizidir (boş hücre null, dolu hücre renk).
  - Parçalar 25 farklı şablondan (PIECE_TEMPLATES) seçilir; generateTray() her
    yeni 3'lüde tahtada yer varsa en az 1 sığan parça olmasını garanti eder.
  - Sürükleme sırasında parmağın/farenin ekran koordinatı measureInWindow() ile
    ölçülen tahta kutusuna oranlanarak satır/sütun indeksine dönüştürülür.

ÖNEMLİ FONKSİYONLAR:
  - canPlace(grid, piece, row, col): Sınır ve çakışma kontrolü yapar.
  - findCompletedLines(grid): Tam dolan satır ve sütunları tespit eder.
  - simulatePlacement(): Parçayı yerleştirip patlayacak hatları temizler.
  - computePreviewAt(): Sürüklenen parçanın tahtada oturacağı konumu hesaplar.
  - applyPlacement(): Hamleyi işler, kombo/skor hesaplar ve rekoru günceller.

OYUN SONU:
  - Hiçbir parça sığmadığında GameOverOverlay tüm oyun alanını (skor satırı,
    tahta, tepsi) örter; sürükleme kapanır ve tek yol "Tekrar Oyna" olur.
================================================================================
*/

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ScalePressable from '../../shared/components/ScalePressable';
import { useTheme } from '../../shared/context/ThemeContext';
import GameOverOverlay from './GameOverOverlay';

const GRID_SIZE = 8;
const USE_NATIVE = Platform.OS !== 'web';
const BURST_MS = 950;
// Arka arkaya bu kadar hamle hat patlamazsa kombo biter
const COMBO_GRACE = 3;

const COLORS = ['#DFC070', '#38BDF8', '#FB7185', '#4ADE80', '#A78BFA', '#F59E0B', '#60A5FA'];

const RAW_SHAPES = [
  // Tekli & Cizgiler
  [[0, 0]],
  [
    [0, 0],
    [0, 1],
  ],
  [
    [0, 0],
    [1, 0],
  ],
  [
    [0, 0],
    [0, 1],
    [0, 2],
  ],
  [
    [0, 0],
    [1, 0],
    [2, 0],
  ],
  [
    [0, 0],
    [0, 1],
    [0, 2],
    [0, 3],
  ],
  [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
  ],
  [
    [0, 0],
    [0, 1],
    [0, 2],
    [0, 3],
    [0, 4],
  ],
  [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
    [4, 0],
  ],
  // Kare & Dikdortgenler
  [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ],
  [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 0],
    [1, 1],
    [1, 2],
  ],
  [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
    [2, 0],
    [2, 1],
  ],
  [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 0],
    [1, 1],
    [1, 2],
    [2, 0],
    [2, 1],
    [2, 2],
  ],
  // Kucuk L Sekilleri
  [
    [0, 0],
    [1, 0],
    [1, 1],
  ],
  [
    [0, 1],
    [1, 0],
    [1, 1],
  ],
  [
    [0, 0],
    [0, 1],
    [1, 0],
  ],
  [
    [0, 0],
    [0, 1],
    [1, 1],
  ],
  // Buyuk L Sekilleri
  [
    [0, 0],
    [1, 0],
    [2, 0],
    [2, 1],
  ],
  [
    [0, 1],
    [1, 1],
    [2, 1],
    [2, 0],
  ],
  [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 0],
  ],
  [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 2],
  ],
  // T & Z Sekilleri
  [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 1],
  ],
  [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, 2],
  ],
  [
    [0, 0],
    [0, 1],
    [1, 1],
    [1, 2],
  ],
  [
    [0, 1],
    [0, 2],
    [1, 0],
    [1, 1],
  ],
];

const PIECE_TEMPLATES = RAW_SHAPES.map((cells) => {
  const rows = Math.max(...cells.map(([r]) => r)) + 1;
  const cols = Math.max(...cells.map(([, c]) => c)) + 1;
  return { cells, rows, cols };
});

function createEmptyGrid() {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
}

function makePiece(template) {
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    cells: template.cells,
    rows: template.rows,
    cols: template.cols,
    color,
  };
}

// Parçanın her hücresinin 8x8 tahta sınırları içinde ve boş karede olduğunu doğrular
function canPlace(grid, piece, startRow, startCol) {
  if (!piece) return false;
  for (let i = 0; i < piece.cells.length; i += 1) {
    const r = startRow + piece.cells[i][0];
    const c = startCol + piece.cells[i][1];
    if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) return false;
    if (grid[r][c] !== null) return false;
  }
  return true;
}

function canFitAnywhere(grid, piece) {
  if (!piece) return false;
  for (let r = 0; r <= GRID_SIZE - piece.rows; r += 1) {
    for (let c = 0; c <= GRID_SIZE - piece.cols; c += 1) {
      if (canPlace(grid, piece, r, c)) return true;
    }
  }
  return false;
}

function generateTray(grid) {
  const pickRandom = () =>
    makePiece(PIECE_TEMPLATES[Math.floor(Math.random() * PIECE_TEMPLATES.length)]);

  const tray = [pickRandom(), pickRandom(), pickRandom()];

  // En az 1 parcanin tahtaya sigmasini sagla (tahtada yer varsa)
  const anyFits = tray.some((p) => canFitAnywhere(grid, p));
  if (!anyFits) {
    const fitting = PIECE_TEMPLATES.filter((tpl) => canFitAnywhere(grid, tpl));
    if (fitting.length > 0) {
      tray[0] = makePiece(fitting[Math.floor(Math.random() * fitting.length)]);
    }
  }
  return tray;
}

// Tüm hücreleri dolu olan satır ve sütun indekslerini tarayıp patlatılacak hatları listeler
function findCompletedLines(grid) {
  const fullRows = [];
  const fullCols = [];
  for (let r = 0; r < GRID_SIZE; r += 1) {
    let allFilled = true;
    for (let c = 0; c < GRID_SIZE; c += 1) {
      if (grid[r][c] === null) {
        allFilled = false;
        break;
      }
    }
    if (allFilled) fullRows.push(r);
  }
  for (let c = 0; c < GRID_SIZE; c += 1) {
    let allFilled = true;
    for (let r = 0; r < GRID_SIZE; r += 1) {
      if (grid[r][c] === null) {
        allFilled = false;
        break;
      }
    }
    if (allFilled) fullCols.push(c);
  }
  return { fullRows, fullCols };
}

function simulatePlacement(grid, piece, startRow, startCol) {
  const nextGrid = grid.map((row) => [...row]);
  for (let i = 0; i < piece.cells.length; i += 1) {
    const r = startRow + piece.cells[i][0];
    const c = startCol + piece.cells[i][1];
    nextGrid[r][c] = piece.color;
  }
  const { fullRows, fullCols } = findCompletedLines(nextGrid);
  for (const r of fullRows) {
    for (let c = 0; c < GRID_SIZE; c += 1) nextGrid[r][c] = null;
  }
  for (const c of fullCols) {
    for (let r = 0; r < GRID_SIZE; r += 1) nextGrid[r][c] = null;
  }
  return { nextGrid, fullRows, fullCols };
}

// #RRGGBB rengini aç (amt > 0) ya da koyulaştır (amt < 0)
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (v) => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt));
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `rgb(${r}, ${g}, ${b})`;
}

// Kabartmalı blok görünümü: üst/sol kenar açık, alt/sağ kenar koyu
function blockStyle(color, size) {
  const bevel = Math.max(2, Math.round(size * 0.11));
  return {
    backgroundColor: color,
    borderWidth: bevel,
    borderTopColor: shade(color, 0.45),
    borderLeftColor: shade(color, 0.25),
    borderRightColor: shade(color, -0.2),
    borderBottomColor: shade(color, -0.35),
    borderRadius: Math.max(3, Math.round(size * 0.18)),
  };
}

/*
  Patlama katmanı: temizlenen her hücre için 4 parça. Tek bir Animated.Value
  (0→1) tüm parçaları sürer; her hücrenin başlangıcı hattaki sırasına göre
  gecikir. Parça önce yerinde durur (blok bütün görünür), kısa bir parlamadan
  sonra dışa savrulur, yerçekimiyle düşer, döner ve solar.
*/
function BurstLayer({ burst, cellSize, step, pad }) {
  const t = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(t, {
      toValue: 1,
      duration: BURST_MS,
      easing: Easing.linear,
      useNativeDriver: USE_NATIVE,
    }).start();
  }, [t]);

  const half = cellSize / 2;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {burst.cells.map((cell) => {
        const start = Math.min(0.45, cell.delay);
        const x0 = pad + cell.c * step;
        const y0 = pad + cell.r * step;
        const flash = t.interpolate({
          inputRange: [0, start, start + 0.07, start + 0.2, 1],
          outputRange: [0, 0, 0.85, 0, 0],
          extrapolate: 'clamp',
        });
        return (
          <View key={`${cell.r}-${cell.c}`} style={{ position: 'absolute', left: x0, top: y0 }}>
            {cell.shards.map((shard, i) => {
              const fly = start + 0.12;
              const tx = t.interpolate({
                inputRange: [0, fly, 1],
                outputRange: [0, 0, shard.vx],
                extrapolate: 'clamp',
              });
              const ty = t.interpolate({
                inputRange: [0, fly, fly + (1 - fly) * 0.45, 1],
                outputRange: [0, 0, shard.vy * 0.75, shard.vy + shard.fall],
                extrapolate: 'clamp',
              });
              const rot = t.interpolate({
                inputRange: [0, fly, 1],
                outputRange: ['0deg', '0deg', `${shard.spin}deg`],
                extrapolate: 'clamp',
              });
              const scale = t.interpolate({
                inputRange: [0, fly, 1],
                outputRange: [1, 1.08, 0.35],
                extrapolate: 'clamp',
              });
              const opacity = t.interpolate({
                inputRange: [0, fly + (1 - fly) * 0.5, 1],
                outputRange: [1, 1, 0],
                extrapolate: 'clamp',
              });
              return (
                <Animated.View
                  key={i}
                  style={{
                    position: 'absolute',
                    left: (i % 2) * half,
                    top: Math.floor(i / 2) * half,
                    width: half,
                    height: half,
                    backgroundColor: cell.color,
                    borderRadius: Math.max(2, half * 0.25),
                    borderTopWidth: 2,
                    borderTopColor: shade(cell.color, 0.4),
                    borderBottomWidth: 2,
                    borderBottomColor: shade(cell.color, -0.3),
                    opacity,
                    transform: [{ translateX: tx }, { translateY: ty }, { rotate: rot }, { scale }],
                  }}
                />
              );
            })}
            <Animated.View
              style={{
                position: 'absolute',
                width: cellSize,
                height: cellSize,
                borderRadius: Math.max(3, cellSize * 0.18),
                backgroundColor: '#FFFFFF',
                opacity: flash,
              }}
            />
          </View>
        );
      })}
    </View>
  );
}

// Temizlenen hücrelerden patlama verisi: hat merkezinden uzaklığa göre gecikme ve rastgele parçalar
function buildBurst(grid, fullRows, fullCols, cellSize) {
  const seen = new Map();
  const add = (r, c, order) => {
    const key = `${r}-${c}`;
    const prev = seen.get(key);
    if (prev && prev.order <= order) return;
    seen.set(key, { r, c, order, color: grid[r][c] });
  };
  const mid = (GRID_SIZE - 1) / 2;
  for (const r of fullRows) for (let c = 0; c < GRID_SIZE; c += 1) add(r, c, Math.abs(c - mid));
  for (const c of fullCols) for (let r = 0; r < GRID_SIZE; r += 1) add(r, c, Math.abs(r - mid));

  const cells = [...seen.values()]
    .filter((cell) => cell.color)
    .map((cell) => ({
      ...cell,
      delay: cell.order * 0.035,
      shards: [0, 1, 2, 3].map((i) => {
        const dirX = i % 2 === 0 ? -1 : 1;
        const dirY = i < 2 ? -1 : 1;
        return {
          vx: dirX * cellSize * (0.6 + Math.random() * 1.1),
          vy: dirY * cellSize * (0.3 + Math.random() * 0.6) - cellSize * 0.9,
          fall: cellSize * (1.6 + Math.random() * 1.2),
          spin: (Math.random() * 2 - 1) * 260,
        };
      }),
    }));
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    cells,
  };
}

// Yükselip solan puan yazısı (tahtada patlayan bölgenin ortasında)
function ScorePopup({ popup }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, {
      toValue: 1,
      duration: 1100,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE,
    }).start();
  }, [t]);
  const ty = t.interpolate({ inputRange: [0, 1], outputRange: [0, -46] });
  const scale = t.interpolate({
    inputRange: [0, 0.15, 0.3, 1],
    outputRange: [0.4, 1.25, 1, 1],
  });
  const opacity = t.interpolate({
    inputRange: [0, 0.1, 0.7, 1],
    outputRange: [0, 1, 1, 0],
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.popup,
        {
          left: popup.x - 80,
          top: popup.y - 20,
          opacity,
          transform: [{ translateY: ty }, { scale }],
        },
      ]}
    >
      <Text style={styles.popupText}>{popup.text}</Text>
      {popup.sub ? <Text style={styles.popupSub}>{popup.sub}</Text> : null}
    </Animated.View>
  );
}

function MiniPiece({ piece, cellSize, dimmed = false }) {
  if (!piece) return null;
  const gap = 2;
  const width = piece.cols * cellSize + (piece.cols - 1) * gap;
  const height = piece.rows * cellSize + (piece.rows - 1) * gap;

  return (
    <View style={{ width, height, position: 'relative', opacity: dimmed ? 0.3 : 1 }}>
      {piece.cells.map(([r, c], idx) => (
        <View
          key={idx}
          style={{
            position: 'absolute',
            top: r * (cellSize + gap),
            left: c * (cellSize + gap),
            width: cellSize,
            height: cellSize,
            ...blockStyle(piece.color, cellSize),
          }}
        />
      ))}
    </View>
  );
}

export default function BlockBlastGame({ bestScore = 0, onBestScore }) {
  const { scaleFont } = useTheme();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [grid, setGrid] = useState(createEmptyGrid);
  const [tray, setTray] = useState(() => generateTray(createEmptyGrid()));
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(bestScore);
  // streak: kombo sayısı; dry: son patlamadan beri hat patlatmayan hamle sayısı
  const [streak, setStreak] = useState(0);
  const [dry, setDry] = useState(0);
  const [bursts, setBursts] = useState([]);
  const [popups, setPopups] = useState([]);
  const comboPop = useRef(new Animated.Value(1)).current;
  const boardShake = useRef(new Animated.Value(0)).current;
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [comboText, setComboText] = useState('');

  // Surukleme state'leri
  const [dragState, setDragState] = useState(null);
  const [dragPreview, setDragPreview] = useState(null);

  const wrapRef = useRef(null);
  const boardRef = useRef(null);
  const wrapBoxRef = useRef({ x: 0, y: 0, width: 0, height: 0 });
  const boardBoxRef = useRef({ x: 0, y: 0, width: 0, height: 0 });
  const comboTimerRef = useRef(null);

  useEffect(() => {
    if (bestScore > best) setBest(bestScore);
  }, [bestScore, best]);

  const fxTimersRef = useRef([]);
  useEffect(() => {
    const timers = fxTimersRef.current;
    return () => {
      clearTimeout(comboTimerRef.current);
      timers.forEach(clearTimeout);
    };
  }, []);

  // Tahta ekrana sığar: genişlik ya da (üst bar, skor, kombo satırı ve tepsi düşüldükten sonra) yükseklik
  const boardSize = Math.max(
    240,
    Math.min(windowWidth - 56, 420, windowHeight - insets.top - insets.bottom - 330),
  );
  const cellGap = 3;
  const boardPad = 6;
  const cellSize = Math.floor((boardSize - boardPad * 2 - cellGap * (GRID_SIZE - 1)) / GRID_SIZE);
  const stepSize = cellSize + cellGap;

  const gameOver = useMemo(() => {
    const remaining = tray.filter(Boolean);
    if (remaining.length === 0) return false;
    return !remaining.some((piece) => canFitAnywhere(grid, piece));
  }, [grid, tray]);

  function measureBoxes() {
    wrapRef.current?.measureInWindow?.((x, y, width, height) => {
      wrapBoxRef.current = { x, y, width, height };
    });
    boardRef.current?.measureInWindow?.((x, y, width, height) => {
      boardBoxRef.current = { x, y, width, height };
    });
  }

  function showComboMessage(msg) {
    clearTimeout(comboTimerRef.current);
    setComboText(msg);
    comboTimerRef.current = setTimeout(() => setComboText(''), 1400);
  }

  function applyPlacement(slotIdx, startRow, startCol) {
    const piece = latestRef.current.tray[slotIdx];
    const currentGrid = latestRef.current.grid;
    if (!piece || !canPlace(currentGrid, piece, startRow, startCol)) return false;

    const { nextGrid, fullRows, fullCols } = simulatePlacement(
      currentGrid,
      piece,
      startRow,
      startCol,
    );

    const lines = fullRows.length + fullCols.length;
    const prevStreak = latestRef.current.streak;
    const prevDry = latestRef.current.dry;
    let nextStreak = prevStreak;
    let nextDry = prevDry;
    if (lines > 0) {
      nextStreak = prevStreak + 1;
      nextDry = 0;
    } else {
      nextDry = prevDry + 1;
      if (nextDry >= COMBO_GRACE) nextStreak = 0;
    }

    let gained = piece.cells.length;
    if (lines > 0) {
      const multiplier = Math.max(1, nextStreak);
      const lineScore = 10 * lines * lines * multiplier;
      const boardClear = nextGrid.every((row) => row.every((cell) => cell === null));
      const clearBonus = boardClear ? 300 * multiplier : 0;
      gained += lineScore + clearBonus;

      // Patlama: yerleştirilen parça dahil, temizlenmeden önceki renklerle
      const filled = currentGrid.map((row) => [...row]);
      for (const [dr, dc] of piece.cells) filled[startRow + dr][startCol + dc] = piece.color;
      const burst = buildBurst(filled, fullRows, fullCols, cellSize);
      setBursts((cur) => [...cur, burst]);
      fxTimersRef.current.push(
        setTimeout(() => setBursts((cur) => cur.filter((x) => x.id !== burst.id)), BURST_MS + 60),
      );

      // Puan yazısı: patlayan hücrelerin ortası
      const pts = burst.cells.length ? burst.cells : [{ r: startRow, c: startCol }];
      const cx =
        boardPad + (pts.reduce((sum, p) => sum + p.c, 0) / pts.length) * stepSize + cellSize / 2;
      const cy =
        boardPad + (pts.reduce((sum, p) => sum + p.r, 0) / pts.length) * stepSize + cellSize / 2;
      const popup = {
        id: burst.id,
        x: cx,
        y: cy,
        text: `+${gained}`,
        sub: boardClear
          ? 'TAHTA TEMİZ!'
          : nextStreak >= 2
            ? `KOMBO x${nextStreak}`
            : lines >= 2
              ? `${lines} HAT`
              : '',
      };
      setPopups((cur) => [...cur, popup]);
      fxTimersRef.current.push(
        setTimeout(() => setPopups((cur) => cur.filter((x) => x.id !== popup.id)), 1150),
      );

      if (boardClear) {
        showComboMessage(`TAHTA TEMİZ · +${gained}`);
      } else if (nextStreak >= 2) {
        showComboMessage(`KOMBO x${nextStreak} · puanlar ${nextStreak} katı`);
      } else if (lines >= 2) {
        showComboMessage(`${lines} HAT BİRDEN · +${gained}`);
      }

      // Kombo rozeti zıplar; büyük patlamalarda tahta kısa titrer
      comboPop.setValue(1.35);
      Animated.spring(comboPop, {
        toValue: 1,
        speed: 14,
        bounciness: 14,
        useNativeDriver: USE_NATIVE,
      }).start();
      if (lines >= 2 || boardClear) {
        boardShake.setValue(0);
        Animated.timing(boardShake, {
          toValue: 1,
          duration: 380,
          easing: Easing.linear,
          useNativeDriver: USE_NATIVE,
        }).start();
      }

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    } else if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }

    const nextScore = latestRef.current.score + gained;
    const nextTray = [...latestRef.current.tray];
    nextTray[slotIdx] = null;
    const finalTray = nextTray.every((p) => p === null) ? generateTray(nextGrid) : nextTray;

    setGrid(nextGrid);
    setTray(finalTray);
    setScore(nextScore);
    setStreak(nextStreak);
    setDry(nextDry);
    setSelectedIdx(null);

    if (nextScore > latestRef.current.best) {
      setBest(nextScore);
      onBestScore?.(nextScore);
    }

    return true;
  }

  // Parmak/fare ekran koordinatını tahtanın pencere konumundan çıkarıp en yakın satır/sütuna yuvarlar
  function computePreviewAt(piece, pointerX, pointerY) {
    const b = boardBoxRef.current;
    if (!b.width) return null;

    const liftY = Platform.OS === 'web' ? 0 : -68;
    const piecePixelW = piece.cols * stepSize - cellGap;
    const piecePixelH = piece.rows * stepSize - cellGap;

    const topLeftX = pointerX - piecePixelW / 2;
    const topLeftY = pointerY + liftY - piecePixelH / 2;

    const col = Math.round((topLeftX - (b.x + boardPad)) / stepSize);
    const row = Math.round((topLeftY - (b.y + boardPad)) / stepSize);

    if (!canPlace(latestRef.current.grid, piece, row, col)) return null;

    const { fullRows, fullCols } = simulatePlacement(latestRef.current.grid, piece, row, col);

    return { row, col, piece, fullRows, fullCols };
  }

  const latestRef = useRef({});
  latestRef.current = {
    grid,
    tray,
    score,
    best,
    streak,
    dry,
    selectedIdx,
    dragPreview,
    gameOver,
    applyPlacement,
    computePreviewAt,
    measureBoxes,
  };

  // 3 tepsi slotu icin PanResponder dizisi
  const panResponders = useRef(
    [0, 1, 2].map((slotIdx) =>
      PanResponder.create({
        // Oyun bittiyse tepsideki parçalar sürüklenemez
        onStartShouldSetPanResponder: () =>
          !latestRef.current.gameOver && Boolean(latestRef.current.tray[slotIdx]),
        onMoveShouldSetPanResponder: () =>
          !latestRef.current.gameOver && Boolean(latestRef.current.tray[slotIdx]),
        onPanResponderGrant: (evt) => {
          const piece = latestRef.current.tray[slotIdx];
          if (!piece) return;
          latestRef.current.measureBoxes();
          const px = evt.nativeEvent.pageX;
          const py = evt.nativeEvent.pageY;
          setDragState({ slotIdx, piece, x: px, y: py });
          setDragPreview(latestRef.current.computePreviewAt(piece, px, py));
        },
        onPanResponderMove: (evt, gs) => {
          const piece = latestRef.current.tray[slotIdx];
          if (!piece) return;
          const px = gs.moveX || evt.nativeEvent.pageX;
          const py = gs.moveY || evt.nativeEvent.pageY;
          setDragState({ slotIdx, piece, x: px, y: py });
          setDragPreview(latestRef.current.computePreviewAt(piece, px, py));
        },
        onPanResponderRelease: (_, gs) => {
          const piece = latestRef.current.tray[slotIdx];
          const movedDist = Math.hypot(gs.dx, gs.dy);
          const preview = latestRef.current.dragPreview;

          setDragState(null);
          setDragPreview(null);

          if (!piece) return;

          if (movedDist < 10) {
            // Dokunma: parcayi sec/birak
            setSelectedIdx((cur) => (cur === slotIdx ? null : slotIdx));
            if (Platform.OS !== 'web') {
              Haptics.selectionAsync().catch(() => {});
            }
            return;
          }

          if (preview && preview.piece.id === piece.id) {
            latestRef.current.applyPlacement(slotIdx, preview.row, preview.col);
          }
        },
        onPanResponderTerminate: () => {
          setDragState(null);
          setDragPreview(null);
        },
      }),
    ),
  ).current;

  function handleCellPress(r, c) {
    if (selectedIdx === null) return;
    const piece = tray[selectedIdx];
    if (!piece) return;

    const centeredR = r - Math.floor(piece.rows / 2);
    const centeredC = c - Math.floor(piece.cols / 2);
    const candidates = [
      [centeredR, centeredC],
      [r, c],
      [centeredR - 1, centeredC],
      [centeredR + 1, centeredC],
      [centeredR, centeredC - 1],
      [centeredR, centeredC + 1],
    ];

    for (const [tr, tc] of candidates) {
      if (canPlace(grid, piece, tr, tc)) {
        applyPlacement(selectedIdx, tr, tc);
        return;
      }
    }
  }

  function resetGame() {
    const empty = createEmptyGrid();
    setGrid(empty);
    setTray(generateTray(empty));
    setScore(0);
    setStreak(0);
    setDry(0);
    setBursts([]);
    setPopups([]);
    setSelectedIdx(null);
    setDragState(null);
    setDragPreview(null);
    setComboText('');
  }

  // Onizleme hucre haritasi
  const previewCellSet = useMemo(() => {
    const set = new Set();
    if (!dragPreview) return set;
    for (const [dr, dc] of dragPreview.piece.cells) {
      set.add(`${dragPreview.row + dr}-${dragPreview.col + dc}`);
    }
    return set;
  }, [dragPreview]);

  const clearRowSet = useMemo(() => new Set(dragPreview?.fullRows || []), [dragPreview]);
  const clearColSet = useMemo(() => new Set(dragPreview?.fullCols || []), [dragPreview]);

  // Suruklenen hayalet parca konumu
  const liftY = Platform.OS === 'web' ? 0 : -68;
  const ghostStyle = dragState
    ? {
        left: dragState.x - wrapBoxRef.current.x - (dragState.piece.cols * stepSize - cellGap) / 2,
        top:
          dragState.y +
          liftY -
          wrapBoxRef.current.y -
          (dragState.piece.rows * stepSize - cellGap) / 2,
      }
    : null;

  const shakeX = boardShake.interpolate({
    inputRange: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 1],
    outputRange: [0, -6, 5, -4, 3, -1, 0],
  });
  const comboActive = streak >= 1;

  return (
    <View
      ref={wrapRef}
      onLayout={measureBoxes}
      style={[styles.wrap, Platform.OS === 'web' && styles.noSelect]}
    >
      {/* Oyun alanı: lacivert degrade zemin, ortada hafif altın parıltı */}
      <LinearGradient
        colors={['#0B1736', '#13295C', '#0B1736']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.field}
      >
        <View pointerEvents="none" style={styles.fieldGlow} />

        {/* Skor satırı */}
        <View style={[styles.statsRow, { width: boardSize }]}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>SKOR</Text>
            <Text style={[styles.statVal, { fontSize: scaleFont(20) }]}>{score}</Text>
          </View>
          <Animated.View
            style={[
              styles.comboBox,
              comboActive && styles.comboBoxOn,
              { transform: [{ scale: comboPop }] },
            ]}
          >
            <Ionicons
              name="flame"
              size={15}
              color={comboActive ? '#0B1633' : 'rgba(255,255,255,0.35)'}
            />
            <Text style={[styles.comboVal, comboActive && { color: '#0B1633' }]}>
              x{Math.max(1, streak)}
            </Text>
          </Animated.View>
          <View style={styles.statBox}>
            <Text style={[styles.statLabel, { color: '#DFC070' }]}>REKOR</Text>
            <Text style={[styles.statVal, { fontSize: scaleFont(20) }]}>{best}</Text>
          </View>
          <ScalePressable onPress={resetGame} style={styles.resetBtn}>
            <Ionicons name="refresh" size={20} color="#DFC070" />
          </ScalePressable>
        </View>

        {/* Kombo / bilgi şeridi */}
        <View style={styles.comboSlot}>
          {comboText ? (
            <View style={styles.comboBadge}>
              <Ionicons name="sparkles" size={14} color="#0B1633" />
              <Text style={styles.comboText}>{comboText}</Text>
            </View>
          ) : selectedIdx !== null ? (
            <Text style={[styles.tipText, { color: '#DFC070' }]}>
              Parça seçildi — yerleştirmek için tahtadaki bir kareye dokun
            </Text>
          ) : comboActive && dry > 0 ? (
            <Text style={styles.tipText}>
              Komboyu korumak için {COMBO_GRACE - dry} hamle içinde bir hat patlat
            </Text>
          ) : (
            <Text style={styles.tipText}>Parçaları sürükleyip bırak veya seçip tahtaya dokun</Text>
          )}
        </View>

        {/* 8x8 oyun tahtası */}
        <Animated.View style={{ transform: [{ translateX: shakeX }] }}>
          <View
            ref={boardRef}
            onLayout={measureBoxes}
            style={[
              styles.board,
              {
                width: boardSize,
                height: boardSize,
                padding: boardPad,
                gap: cellGap,
              },
            ]}
          >
            {grid.map((row, r) => (
              <View key={r} style={[styles.boardRow, { gap: cellGap }]}>
                {row.map((cellColor, c) => {
                  const key = `${r}-${c}`;
                  const isPreview = previewCellSet.has(key);
                  const willClear = clearRowSet.has(r) || clearColSet.has(c);
                  const color = isPreview ? dragPreview.piece.color : cellColor;

                  return (
                    <Pressable
                      key={key}
                      onPress={() => handleCellPress(r, c)}
                      style={[
                        styles.cell,
                        { width: cellSize, height: cellSize },
                        color ? blockStyle(color, cellSize) : styles.emptyCell,
                        isPreview && { opacity: 0.6 },
                        willClear && color && styles.clearHighlight,
                      ]}
                    />
                  );
                })}
              </View>
            ))}

            {/* Patlama parçaları ve puan yazıları tahtanın üstünde */}
            {bursts.map((burst) => (
              <BurstLayer
                key={burst.id}
                burst={burst}
                cellSize={cellSize}
                step={stepSize}
                pad={boardPad}
              />
            ))}
            {popups.map((popup) => (
              <ScorePopup key={popup.id} popup={popup} />
            ))}
          </View>
        </Animated.View>

        {/* 3'lü parça tepsisi */}
        <View style={[styles.tray, { width: boardSize }]}>
          {tray.map((piece, idx) => {
            const isDraggingThis = dragState?.slotIdx === idx;
            const isSelected = selectedIdx === idx;
            const fits = piece ? canFitAnywhere(grid, piece) : false;

            return (
              <View
                key={piece ? piece.id : `empty-${idx}`}
                {...panResponders[idx].panHandlers}
                style={[
                  styles.traySlot,
                  isSelected && {
                    borderColor: '#DFC070',
                    backgroundColor: 'rgba(223,192,112,0.12)',
                  },
                ]}
              >
                {piece && !isDraggingThis ? (
                  <MiniPiece
                    piece={piece}
                    cellSize={Math.min(18, Math.floor(boardSize / 20))}
                    dimmed={!fits}
                  />
                ) : null}
              </View>
            );
          })}
        </View>
      </LinearGradient>

      {/* Sürüklenen hayalet parça */}
      {dragState && ghostStyle && !gameOver ? (
        <View pointerEvents="none" style={[styles.ghost, ghostStyle]}>
          <MiniPiece piece={dragState.piece} cellSize={cellSize} />
        </View>
      ) : null}

      {/* Oyun Sonu: tüm oyun alanını örten tek katman (en son çizilir) */}
      {gameOver ? (
        <GameOverOverlay
          icon="cube-outline"
          title="Yer Kalmadı"
          message="Tepsideki parçaların hiçbiri tahtaya sığmıyor."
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
  wrap: {
    width: '100%',
    alignItems: 'center',
    position: 'relative',
  },
  noSelect: {
    userSelect: 'none',
  },
  field: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 10,
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(223, 192, 112, 0.25)',
  },
  fieldGlow: {
    position: 'absolute',
    width: 420,
    height: 420,
    borderRadius: 210,
    top: '18%',
    alignSelf: 'center',
    backgroundColor: 'rgba(223, 192, 112, 0.07)',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  statBox: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 7,
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    color: 'rgba(255,255,255,0.6)',
  },
  statVal: { fontWeight: '800', color: '#FFFFFF' },
  comboBox: {
    minWidth: 62,
    height: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  comboBoxOn: { backgroundColor: '#DFC070' },
  comboVal: {
    fontSize: 16,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.45)',
  },
  resetBtn: {
    width: 46,
    height: 46,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12234A',
    borderColor: 'rgba(192, 160, 88, 0.7)',
  },
  comboSlot: {
    minHeight: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  comboBadge: {
    backgroundColor: '#DFC070',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  comboText: {
    color: '#0B1633',
    fontSize: 12,
    fontWeight: '800',
  },
  tipText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    color: 'rgba(255, 255, 255, 0.6)',
  },
  board: {
    borderRadius: 14,
    backgroundColor: 'rgba(3, 9, 26, 0.55)',
    borderWidth: 1.5,
    borderColor: 'rgba(223, 192, 112, 0.35)',
  },
  boardRow: {
    flexDirection: 'row',
  },
  cell: {
    borderRadius: 6,
  },
  emptyCell: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
  },
  clearHighlight: {
    shadowColor: '#FDE68A',
    shadowOpacity: 0.95,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
  popup: {
    position: 'absolute',
    width: 160,
    alignItems: 'center',
  },
  popupText: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900',
    textShadowColor: 'rgba(0, 0, 0, 0.55)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  popupSub: {
    color: '#FDE68A',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
    textShadowColor: 'rgba(0, 0, 0, 0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  tray: {
    borderRadius: 16,
    padding: 8,
    flexDirection: 'row',
    gap: 8,
    minHeight: 96,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  traySlot: {
    flex: 1,
    minHeight: 80,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghost: {
    position: 'absolute',
    zIndex: 50,
    elevation: 20,
    opacity: 0.94,
  },
});
