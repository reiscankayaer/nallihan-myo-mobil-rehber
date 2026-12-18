/*
================================================================================
DOSYA: mobile/src/features/games/MemoryGame.jsx
NE YAPAR?
  8 farklı hayvanın çiftlerinden (16 kart) oluşan çevrimdışı hafıza
  eşleştirme oyunudur. Kartlar gerçek bir kart gibi döner (arka yüz lacivert
  desenli, ön yüz beyaz üzerinde hayvan). Hamle sayacı, kronometre ve en az
  hamle rekoru tutar.

ÖNEMLİ FONKSİYONLAR:
  - createDeck(): 8 hayvanı çiftleyip Fisher-Yates algoritmasıyla rastgele karıştırır.
  - handleFlip(index): İki kartı karşılaştırır; eşleşmezse 650 ms bekleyip kapatır
    ve bu sürede 3. karta basılmasını locked kilidiyle engeller.

OYUN SONU:
  - 8 çiftin hepsi bulununca GameOverOverlay tüm oyun alanını örter; hamle,
    süre ve en iyi skor gösterilir, tek yol "Tekrar Oyna" olur.
================================================================================
*/

import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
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

const SYMBOLS = [
  { key: 'cat', emoji: '🐱', label: 'Kedi' },
  { key: 'dog', emoji: '🐶', label: 'Köpek' },
  { key: 'rabbit', emoji: '🐰', label: 'Tavşan' },
  { key: 'fox', emoji: '🦊', label: 'Tilki' },
  { key: 'bear', emoji: '🐻', label: 'Ayı' },
  { key: 'panda', emoji: '🐼', label: 'Panda' },
  { key: 'frog', emoji: '🐸', label: 'Kurbağa' },
  { key: 'lion', emoji: '🦁', label: 'Aslan' },
];

const USE_NATIVE = Platform.OS !== 'web';

/*
  Tek bir oyun kartı. revealed değişince kart 180° döner: 0-90° arası arka yüz,
  90-180° arası ön yüz görünür. Eşleşince kısa bir "zıplama" yapar.
*/
function FlipCard({ card, revealed, size, onPress }) {
  const flip = useRef(new Animated.Value(revealed ? 1 : 0)).current;
  const pop = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(flip, {
      toValue: revealed ? 1 : 0,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE,
    }).start();
  }, [revealed, flip]);

  useEffect(() => {
    if (!card.matched) return;
    Animated.sequence([
      Animated.delay(260),
      Animated.spring(pop, {
        toValue: 1.1,
        speed: 40,
        bounciness: 12,
        useNativeDriver: USE_NATIVE,
      }),
      Animated.spring(pop, {
        toValue: 1,
        speed: 20,
        bounciness: 8,
        useNativeDriver: USE_NATIVE,
      }),
    ]).start();
  }, [card.matched, pop]);

  const backRotate = flip.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });
  const frontRotate = flip.interpolate({
    inputRange: [0, 1],
    outputRange: ['180deg', '360deg'],
  });
  const backOpacity = flip.interpolate({
    inputRange: [0, 0.5, 0.51, 1],
    outputRange: [1, 1, 0, 0],
  });
  const frontOpacity = flip.interpolate({
    inputRange: [0, 0.5, 0.51, 1],
    outputRange: [0, 0, 1, 1],
  });
  const radius = Math.round(size * 0.14);
  const face = { width: size, height: size * 1.22, borderRadius: radius };

  return (
    <ScalePressable
      onPress={onPress}
      haptic="selection"
      scaleTo={0.95}
      accessibilityRole="button"
      accessibilityLabel={revealed ? card.label : 'Kapalı kart'}
      style={{ width: size, height: size * 1.22 }}
    >
      <Animated.View style={{ flex: 1, transform: [{ scale: pop }] }}>
        {/* Arka yüz: lacivert, altın çerçeve ve baklava deseni */}
        <Animated.View
          style={[
            styles.face,
            styles.back,
            face,
            {
              opacity: backOpacity,
              transform: [{ perspective: 800 }, { rotateY: backRotate }],
            },
          ]}
        >
          <View style={[styles.backFrame, { borderRadius: radius * 0.7 }]}>
            {[0, 1, 2].map((i) => (
              <View
                key={i}
                style={[
                  styles.diamond,
                  {
                    width: size * 0.16,
                    height: size * 0.16,
                    marginVertical: size * 0.035,
                  },
                ]}
              />
            ))}
          </View>
        </Animated.View>

        {/* Ön yüz: beyaz kart üzerinde hayvan */}
        <Animated.View
          style={[
            styles.face,
            styles.front,
            face,
            card.matched && styles.frontMatched,
            {
              opacity: frontOpacity,
              transform: [{ perspective: 800 }, { rotateY: frontRotate }],
            },
          ]}
        >
          <Text allowFontScaling={false} style={{ fontSize: size * 0.52 }}>
            {card.emoji}
          </Text>
        </Animated.View>
      </Animated.View>
    </ScalePressable>
  );
}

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
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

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
        }, 900);
      }
    }
  }

  // Kartlar hem genişliğe hem yüksekliğe sığar: 4 satır kart + üst skor satırı ve ipucu
  const gap = 8;
  const byWidth = Math.floor((Math.min(windowWidth - 36, 348) - gap * 3) / 4);
  const byHeight = Math.floor((windowHeight - 250 - gap * 3) / (4 * 1.22));
  const cardSize = Math.max(54, Math.min(byWidth, byHeight));
  const gridWidth = cardSize * 4 + gap * 3;

  return (
    <View style={styles.wrap}>
      <View style={[styles.statsRow, { maxWidth: gridWidth }]}>
        <View
          style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>HAMLE</Text>
          <Text
            numberOfLines={1}
            style={[styles.statVal, { color: colors.textPrimary, fontSize: scaleFont(17) }]}
          >
            {moves}
          </Text>
        </View>
        <View
          style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>SÜRE</Text>
          <Text
            numberOfLines={1}
            style={[styles.statVal, { color: colors.textPrimary, fontSize: scaleFont(17) }]}
          >
            {seconds}s
          </Text>
        </View>
        <View
          style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.accent }]}
        >
          <Text style={[styles.statLabel, { color: colors.accent }]}>EN İYİ</Text>
          <Text
            numberOfLines={1}
            style={[styles.statVal, { color: colors.textPrimary, fontSize: scaleFont(17) }]}
          >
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
        {deck.map((card, index) => (
          <FlipCard
            key={card.uid}
            card={card}
            size={cardSize}
            revealed={card.matched || opened.includes(index)}
            onPress={() => handleFlip(index)}
          />
        ))}
      </View>

      <Text style={[styles.hint, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
        {matchedPairs}/{SYMBOLS.length} çift bulundu — en az hamleyle tüm hayvanları eşleştir.
      </Text>

      {/* Oyun Sonu: tüm oyun alanını örten tek katman (en son çizilir) */}
      {completed ? (
        <GameOverOverlay
          icon="trophy"
          title="Tebrikler, Hepsi Eşleşti"
          stats={[
            { label: 'HAMLE', value: moves },
            { label: 'SÜRE', value: `${seconds}s` },
            {
              label: 'EN İYİ',
              value: best !== null ? best : '—',
              highlight: true,
            },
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
  statLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  statVal: { fontWeight: '800' },
  resetBtn: {
    width: 46,
    height: 46,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  face: {
    position: 'absolute',
    top: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backfaceVisibility: 'hidden',
    shadowColor: '#0B1633',
    shadowOpacity: 0.22,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  back: { backgroundColor: '#12234A', padding: 5 },
  backFrame: {
    flex: 1,
    alignSelf: 'stretch',
    borderWidth: 1.5,
    borderColor: 'rgba(223, 192, 112, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  diamond: {
    backgroundColor: 'rgba(223, 192, 112, 0.55)',
    transform: [{ rotate: '45deg' }],
  },
  front: { backgroundColor: '#FFFDF7', borderWidth: 1, borderColor: '#E7E1D2' },
  frontMatched: {
    borderWidth: 2,
    borderColor: '#D4AF37',
    backgroundColor: '#FFF8E6',
  },
  hint: { textAlign: 'center', lineHeight: 18 },
});
