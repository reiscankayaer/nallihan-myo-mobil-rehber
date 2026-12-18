/*
================================================================================
DOSYA: mobile/src/features/games/gamesMeta.js
NE YAPAR?
  Mini oyunların ortak listesi (kimlik, ad, kısa açıklama; simgeler GameIcon'da) ve cihazdaki
  rekoru tek satırlık metne çeviren scoreSummary(). Hem Oyun Merkezi ekranı
  hem Ana Sayfa'daki "Oyunlar" şeridi buradan okur.
================================================================================
*/

export const GAMES = [
  {
    id: 'blockblast',
    title: 'Kampüs Block Blast',
    short: 'Block Blast',
    desc: '8×8 tahtaya blokları yerleştir, satırları patlat, komboyu büyüt.',
    badge: 'Popüler',
  },
  {
    id: '2048',
    title: 'Kampüs 2048',
    short: '2048',
    desc: 'Sayıları kaydırıp birleştirerek 2048 taşına ulaş.',
    badge: 'Strateji',
  },
  {
    id: 'memory',
    title: 'Hafıza Kartları',
    short: 'Hafıza',
    desc: '16 hayvan kartını çevir, çiftleri en az hamlede bul.',
    badge: 'Hafıza',
  },
  {
    id: 'reflex',
    title: 'Refleks Testi',
    short: 'Refleks',
    desc: 'Altın ışık yandığı an kaç milisaniyede basabilirsin?',
    badge: 'Hız',
  },
];

export const GAME_IDS = GAMES.map((game) => game.id);

export function scoreSummary(id, scores = {}) {
  if (id === 'blockblast') {
    return scores.bestBlockBlast > 0 ? `Rekor: ${scores.bestBlockBlast}` : 'Henüz skor yok';
  }
  if (id === '2048') {
    return scores.best2048 > 0 ? `Rekor: ${scores.best2048}` : 'Henüz skor yok';
  }
  if (id === 'memory') {
    return scores.bestMemoryMoves != null ? `En iyi: ${scores.bestMemoryMoves} hamle` : 'Henüz skor yok';
  }
  return scores.bestReflexMs != null ? `En hızlı: ${scores.bestReflexMs} ms` : 'Henüz skor yok';
}
