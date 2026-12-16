/*
================================================================================
DOSYA: mobile/app/oyunlar.js
NE YAPAR?
  Kampüs Oyun Merkezi ekranıdır. İnternet olmadan da oynanabilen 4 mini oyunu
  (Block Blast, 2048, Nallıhan Hafıza, Refleks Testi) tek menüde toplar ve
  kullanıcının cihazındaki kişisel rekorlarını gösterir.

VERİ AKIŞI:
  - Oyun rekorları gameStorage.js aracılığıyla AsyncStorage'dan okunur/yazılır.
  - Block Blast veya 2048 oynanırken parmakla kaydırma hareketinin sayfayı
    kaydırmaması için ScrollView (lockScroll) otomatik kilitlenir.
================================================================================
*/

import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import BlockBlastGame from '../src/features/games/BlockBlastGame';
import Game2048 from '../src/features/games/Game2048';
import MemoryGame from '../src/features/games/MemoryGame';
import ReflexGame from '../src/features/games/ReflexGame';
import { loadGameScores, saveGameScores } from '../src/features/games/gameStorage';
import LogoWatermark from '../src/shared/components/LogoWatermark';
import ScalePressable from '../src/shared/components/ScalePressable';
import { useTheme } from '../src/shared/context/ThemeContext';

const GAMES = [
  {
    id: 'blockblast',
    title: 'Kampüs Block Blast',
    desc: '8×8 tahtaya blokları yerleştir, satır ve sütunları patlat.',
    icon: 'cube-outline',
    badge: 'Popüler',
  },
  {
    id: '2048',
    title: 'Kampüs 2048',
    desc: 'Sayıları kaydırıp birleştirerek 2048 taşına ulaş.',
    icon: 'grid-outline',
    badge: 'Strateji',
  },
  {
    id: 'memory',
    title: 'Nallıhan Hafıza',
    desc: '16 kampüs kartını en az hamlede eşleştir.',
    icon: 'albums-outline',
    badge: 'Hafıza',
  },
  {
    id: 'reflex',
    title: 'Refleks Testi',
    desc: 'Altın ışık yandığı an kaç milisaniyede basabilirsin?',
    icon: 'flash-outline',
    badge: 'Hız',
  },
];

export default function OyunlarScreen() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  const [activeGame, setActiveGame] = useState(null);
  const [scores, setScores] = useState({
    bestBlockBlast: 0,
    best2048: 0,
    bestMemoryMoves: null,
    bestReflexMs: null,
  });

  useEffect(() => {
    loadGameScores().then(setScores);
  }, []);

  async function updateScore(patch) {
    const next = await saveGameScores(patch);
    setScores(next);
  }

  function handleBack() {
    if (activeGame) {
      setActiveGame(null);
      return;
    }
    router.back();
  }

  const currentMeta = GAMES.find((g) => g.id === activeGame);
  const lockScroll = activeGame === 'blockblast' || activeGame === '2048';

  function scoreSummary(id) {
    if (id === 'blockblast') {
      return scores.bestBlockBlast > 0
        ? `Rekor: ${scores.bestBlockBlast}`
        : 'Henüz skor yok';
    }
    if (id === '2048') {
      return scores.best2048 > 0 ? `Rekor: ${scores.best2048}` : 'Henüz skor yok';
    }
    if (id === 'memory') {
      return scores.bestMemoryMoves !== null
        ? `En iyi: ${scores.bestMemoryMoves} hamle`
        : 'Henüz skor yok';
    }
    return scores.bestReflexMs !== null
      ? `En hızlı: ${scores.bestReflexMs} ms`
      : 'Henüz skor yok';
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
          onPress={handleBack}
          scaleTo={0.9}
          style={[styles.back, { backgroundColor: colors.surface }]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
        </ScalePressable>
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          style={[styles.heading, { color: colors.textPrimary, fontSize: scaleFont(20) }]}
        >
          {currentMeta ? currentMeta.title : 'Oyun Merkezi'}
        </Text>
        <View style={[styles.offlinePill, { backgroundColor: colors.accentSoft }]}>
          <Ionicons name="airplane-outline" size={13} color={colors.accent} />
          <Text style={[styles.offlineText, { color: colors.accent }]}>Çevrimdışı</Text>
        </View>
      </View>

      <ScrollView
        scrollEnabled={!lockScroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {!activeGame ? (
          <>
            <Text style={[styles.lead, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
              İnternetsiz de çalışan mini oyunlar. Rekorların yalnızca cihazında saklanır.
            </Text>

            {GAMES.map((game) => (
              <ScalePressable
                key={game.id}
                onPress={() => setActiveGame(game.id)}
                style={[
                  styles.gameCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <View style={[styles.gameIconWrap, { backgroundColor: '#12234A' }]}>
                  <Ionicons name={game.icon} size={24} color="#DFC070" />
                </View>
                <View style={styles.gameInfo}>
                  <View style={styles.gameTitleRow}>
                    <Text
                      style={[
                        styles.gameTitle,
                        { color: colors.textPrimary, fontSize: scaleFont(16) },
                      ]}
                    >
                      {game.title}
                    </Text>
                    <Text style={[styles.gameBadge, { color: colors.accent }]}>
                      {game.badge}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.gameDesc,
                      { color: colors.textSecondary, fontSize: scaleFont(13) },
                    ]}
                  >
                    {game.desc}
                  </Text>
                  <Text style={[styles.gameRecord, { color: colors.accent }]}>
                    {scoreSummary(game.id)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
              </ScalePressable>
            ))}
          </>
        ) : activeGame === 'blockblast' ? (
          <BlockBlastGame
            bestScore={scores.bestBlockBlast}
            onBestScore={(val) => updateScore({ bestBlockBlast: val })}
          />
        ) : activeGame === '2048' ? (
          <Game2048
            bestScore={scores.best2048}
            onBestScore={(val) => updateScore({ best2048: val })}
          />
        ) : activeGame === 'memory' ? (
          <MemoryGame
            bestMoves={scores.bestMemoryMoves}
            onBestMoves={(val) => updateScore({ bestMemoryMoves: val })}
          />
        ) : (
          <ReflexGame
            bestMs={scores.bestReflexMs}
            onBestMs={(val) => updateScore({ bestReflexMs: val })}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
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
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  offlineText: { fontSize: 11, fontWeight: '800' },
  content: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 32, gap: 14 },
  lead: { lineHeight: 20 },
  gameCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  gameIconWrap: {
    width: 50,
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(223, 192, 112, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gameInfo: { flex: 1, gap: 3 },
  gameTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  gameTitle: { fontWeight: '800' },
  gameBadge: { fontSize: 11, fontWeight: '700' },
  gameDesc: { lineHeight: 18 },
  gameRecord: { fontSize: 12, fontWeight: '700', marginTop: 2 },
});
