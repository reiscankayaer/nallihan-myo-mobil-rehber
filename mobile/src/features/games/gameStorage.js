/*
================================================================================
DOSYA: mobile/src/features/games/gameStorage.js
NE YAPAR?
  Tüm çevrimdışı mini oyunların (Block Blast, 2048, Hafıza, Refleks) kişisel
  rekorlarını cihaz hafızasında (@react-native-async-storage/async-storage)
  tek bir JSON anahtarı altında saklar ve okur.

ÖNEMLİ FONKSİYONLAR:
  - loadGameScores(): Kayıtlı rekorları okur; bozuk/boşsa varsayılanları döner.
  - saveGameScores(patch): Yalnızca değişen oyun rekorunu mevcut kayıtla birleştirir.
================================================================================
*/

import AsyncStorage from '@react-native-async-storage/async-storage';

const SCORES_KEY = '@nallihan-myo/games/scores';

const DEFAULT_SCORES = {
  bestBlockBlast: 0,
  best2048: 0,
  bestMemoryMoves: null,
  bestReflexMs: null,
};

export async function loadGameScores() {
  try {
    const raw = await AsyncStorage.getItem(SCORES_KEY);
    if (!raw) return { ...DEFAULT_SCORES };
    const parsed = JSON.parse(raw);
    return {
      bestBlockBlast:
        typeof parsed.bestBlockBlast === 'number' ? parsed.bestBlockBlast : 0,
      best2048: typeof parsed.best2048 === 'number' ? parsed.best2048 : 0,
      bestMemoryMoves:
        typeof parsed.bestMemoryMoves === 'number' ? parsed.bestMemoryMoves : null,
      bestReflexMs:
        typeof parsed.bestReflexMs === 'number' ? parsed.bestReflexMs : null,
    };
  } catch {
    return { ...DEFAULT_SCORES };
  }
}

export async function saveGameScores(patch) {
  try {
    const current = await loadGameScores();
    const next = { ...current, ...patch };
    await AsyncStorage.setItem(SCORES_KEY, JSON.stringify(next));
    return next;
  } catch {
    return { ...DEFAULT_SCORES, ...patch };
  }
}
