/*
================================================================================
DOSYA: mobile/src/features/games/BlockBlastGame.jsx
NE YAPAR?
  %100 çevrimdışı çalışan 8x8 ızgaralı Block Blast (Kampüs Blok) oyunudur.
  3'lü parça tepsisi, sürükle-bırak (veya dokun-yerleştir), canlı satır/sütun
  patlama önizlemesi ve ardışık kombo puanlama sistemi içerir.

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
================================================================================
*/

import { useEffect, useMemo, useRef, useState } from 'react';
import {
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

import ScalePressable from '../../shared/components/ScalePressable';
import { useTheme } from '../../shared/context/ThemeContext';

const GRID_SIZE = 8;

const COLORS = [
  '#DFC070',
  '#38BDF8',
  '#FB7185',
  '#4ADE80',
  '#A78BFA',
  '#F59E0B',
  '#60A5FA',
];

const RAW_SHAPES = [
  // Tekli & Cizgiler
  [[0, 0]],
  [[0, 0], [0, 1]],
  [[0, 0], [1, 0]],
  [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [0, 2], [0, 3]],
  [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
  // Kare & Dikdortgenler
  [[0, 0], [0, 1], [1, 0], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]],
  [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
  // Kucuk L Sekilleri
  [[0, 0], [1, 0], [1, 1]],
  [[0, 1], [1, 0], [1, 1]],
  [[0, 0], [0, 1], [1, 0]],
  [[0, 0], [0, 1], [1, 1]],
  // Buyuk L Sekilleri
  [[0, 0], [1, 0], [2, 0], [2, 1]],
  [[0, 1], [1, 1], [2, 1], [2, 0]],
  [[0, 0], [0, 1], [0, 2], [1, 0]],
  [[0, 0], [0, 1], [0, 2], [1, 2]],
  // T & Z Sekilleri
  [[0, 0], [0, 1], [0, 2], [1, 1]],
  [[0, 1], [1, 0], [1, 1], [1, 2]],
  [[0, 0], [0, 1], [1, 1], [1, 2]],
  [[0, 1], [0, 2], [1, 0], [1, 1]],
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
            borderRadius: Math.max(3, Math.floor(cellSize * 0.22)),
            backgroundColor: piece.color,
            borderWidth: 1,
            borderColor: 'rgba(255, 255, 255, 0.35)',
          }}
        />
      ))}
    </View>
  );
}

export default function BlockBlastGame({ bestScore = 0, onBestScore }) {
  const { colors, scaleFont } = useTheme();
  const { width: windowWidth } = useWindowDimensions();

  const [grid, setGrid] = useState(createEmptyGrid);
  const [tray, setTray] = useState(() => generateTray(createEmptyGrid()));
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(bestScore);
  const [streak, setStreak] = useState(0);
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

  useEffect(() => {
    return () => clearTimeout(comboTimerRef.current);
  }, []);

  const boardSize = Math.min(windowWidth - 36, 336);
  const cellGap = 3;
  const boardPad = 6;
  const cellSize = Math.floor(
    (boardSize - boardPad * 2 - cellGap * (GRID_SIZE - 1)) / GRID_SIZE,
  );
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
    const nextStreak = lines > 0 ? latestRef.current.streak + 1 : 0;

    let gained = piece.cells.length;
    if (lines > 0) {
      gained += lines * 10 * lines + (nextStreak > 1 ? nextStreak * 15 : 0);
      if (lines >= 2 && nextStreak >= 2) {
        showComboMessage(`SÜPER KOMBO x${nextStreak} · +${gained}`);
      } else if (lines >= 2) {
        showComboMessage(`${lines} HAT PATLADI · +${gained}`);
      } else if (nextStreak >= 2) {
        showComboMessage(`KOMBO x${nextStreak} · +${gained}`);
      } else {
        showComboMessage(`+${gained}`);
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
    const finalTray = nextTray.every((p) => p === null)
      ? generateTray(nextGrid)
      : nextTray;

    setGrid(nextGrid);
    setTray(finalTray);
    setScore(nextScore);
    setStreak(nextStreak);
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

    const { fullRows, fullCols } = simulatePlacement(
      latestRef.current.grid,
      piece,
      row,
      col,
    );

    return { row, col, piece, fullRows, fullCols };
  }

  const latestRef = useRef({});
  latestRef.current = {
    grid,
    tray,
    score,
    best,
    streak,
    selectedIdx,
    dragPreview,
    applyPlacement,
    computePreviewAt,
    measureBoxes,
  };

  // 3 tepsi slotu icin PanResponder dizisi
  const panResponders = useRef(
    [0, 1, 2].map((slotIdx) =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => Boolean(latestRef.current.tray[slotIdx]),
        onMoveShouldSetPanResponder: () => Boolean(latestRef.current.tray[slotIdx]),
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

  const clearRowSet = useMemo(
    () => new Set(dragPreview?.fullRows || []),
    [dragPreview],
  );
  const clearColSet = useMemo(
    () => new Set(dragPreview?.fullCols || []),
    [dragPreview],
  );

  // Suruklenen hayalet parca konumu
  const liftY = Platform.OS === 'web' ? 0 : -68;
  const ghostStyle = dragState
    ? {
        left:
          dragState.x -
          wrapBoxRef.current.x -
          (dragState.piece.cols * stepSize - cellGap) / 2,
        top:
          dragState.y +
          liftY -
          wrapBoxRef.current.y -
          (dragState.piece.rows * stepSize - cellGap) / 2,
      }
    : null;

  return (
    <View
      ref={wrapRef}
      onLayout={measureBoxes}
      style={[styles.wrap, Platform.OS === 'web' && styles.noSelect]}
    >
      {/* Skor Satiri */}
      <View style={[styles.statsRow, { maxWidth: boardSize }]}>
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
          onPress={resetGame}
          style={[styles.resetBtn, { backgroundColor: '#12234A', borderColor: '#C0A058' }]}
        >
          <Ionicons name="refresh" size={20} color="#DFC070" />
        </ScalePressable>
      </View>

      {/* Kombo / Bilgi Seridi */}
      <View style={styles.comboSlot}>
        {comboText ? (
          <View style={styles.comboBadge}>
            <Ionicons name="sparkles" size={14} color="#0B1633" />
            <Text style={styles.comboText}>{comboText}</Text>
          </View>
        ) : selectedIdx !== null ? (
          <Text style={[styles.tipText, { color: colors.accent }]}>
            Parça seçildi — yerleştirmek için tahtadaki bir kareye dokun
          </Text>
        ) : (
          <Text style={[styles.tipText, { color: colors.textSecondary }]}>
            Parçaları sürükleyip bırak veya seçip tahtaya dokun
          </Text>
        )}
      </View>

      {/* 8x8 Oyun Tahtasi */}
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
            backgroundColor: '#0E1A36',
            borderColor: 'rgba(223, 192, 112, 0.45)',
          },
        ]}
      >
        {grid.map((row, r) => (
          <View key={r} style={[styles.boardRow, { gap: cellGap }]}>
            {row.map((cellColor, c) => {
              const key = `${r}-${c}`;
              const isPreview = previewCellSet.has(key);
              const willClear = clearRowSet.has(r) || clearColSet.has(c);

              let bg = 'rgba(255, 255, 255, 0.06)';
              let borderColor = 'rgba(255, 255, 255, 0.04)';

              if (cellColor) {
                bg = cellColor;
                borderColor = 'rgba(255, 255, 255, 0.35)';
              }
              if (isPreview) {
                bg = dragPreview.piece.color;
                borderColor = '#FFFFFF';
              }
              if (willClear) {
                borderColor = '#DFC070';
              }

              return (
                <Pressable
                  key={key}
                  onPress={() => handleCellPress(r, c)}
                  style={[
                    styles.cell,
                    {
                      width: cellSize,
                      height: cellSize,
                      backgroundColor: bg,
                      borderColor,
                      opacity: isPreview ? 0.72 : 1,
                    },
                    willClear && styles.clearHighlight,
                  ]}
                />
              );
            })}
          </View>
        ))}

        {gameOver ? (
          <View style={styles.overlay}>
            <Ionicons name="cube-outline" size={34} color="#DFC070" />
            <Text style={styles.overlayTitle}>Yer Kalmadı</Text>
            <Text style={styles.overlaySub}>Skorun: {score}</Text>
            <ScalePressable onPress={resetGame} style={styles.overlayBtn}>
              <Text style={styles.overlayBtnText}>Tekrar Oyna</Text>
            </ScalePressable>
          </View>
        ) : null}
      </View>

      {/* 3'lu Parca Tepsisi */}
      <View
        style={[
          styles.tray,
          {
            width: boardSize,
            backgroundColor: colors.card,
            borderColor: colors.border,
          },
        ]}
      >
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
                  borderColor: colors.accent,
                  backgroundColor: colors.accentSoft,
                },
              ]}
            >
              {piece && !isDraggingThis ? (
                <MiniPiece piece={piece} cellSize={16} dimmed={!fits} />
              ) : null}
            </View>
          );
        })}
      </View>

      {/* Suruklenen Hayalet Parca */}
      {dragState && ghostStyle ? (
        <View pointerEvents="none" style={[styles.ghost, ghostStyle]}>
          <MiniPiece piece={dragState.piece} cellSize={cellSize} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
    position: 'relative',
  },
  noSelect: {
    userSelect: 'none',
  },
  statsRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  statBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  statLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  statVal: { fontWeight: '800' },
  resetBtn: {
    width: 46,
    height: 46,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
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
  },
  board: {
    borderWidth: 1.5,
    borderRadius: 14,
    position: 'relative',
  },
  boardRow: {
    flexDirection: 'row',
  },
  cell: {
    borderRadius: 6,
    borderWidth: 1,
  },
  clearHighlight: {
    borderWidth: 2,
    shadowColor: '#DFC070',
    shadowOpacity: 0.7,
    shadowRadius: 4,
  },
  tray: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 8,
    flexDirection: 'row',
    gap: 8,
    minHeight: 104,
  },
  traySlot: {
    flex: 1,
    minHeight: 88,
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
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(11, 22, 51, 0.88)',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  overlayTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  overlaySub: { color: '#DFC070', fontSize: 16, fontWeight: '700' },
  overlayBtn: {
    marginTop: 6,
    backgroundColor: '#DFC070',
    borderRadius: 999,
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
  overlayBtnText: { color: '#0B1633', fontWeight: '800', fontSize: 14 },
});
