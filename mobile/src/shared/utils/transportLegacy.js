/*
================================================================================
DOSYA: mobile/src/shared/utils/transportLegacy.js
NE YAPAR?
  React Native bağımlılığı olmadan /ulasim ekranındaki hat kartı için hangi
  Firestore belgesinin kullanılacağını seçer.
  - EGO 677: Admin panelinin yazdığı `ankara-ego-677` belgesi varsa ve gizli
    değilse (isVisible !== false) o kullanılır. Cihazın gününe göre hafta içi
    ya da hafta sonu (Cumartesi/Pazar) saatleri seçilir; hafta sonu alanı boşsa
    hafta içi saatleri gösterilir. "Nallıhan'dan Kalkış" → nallihanDeparture,
    "Ulus'tan Dönüş" (Nallıhan'a gelen) → ankaraDeparture.
  - Panel belgesinde ücret boşsa ya da süre alanı yoksa (panel formunda süre
    alanı bulunmuyor) bu alanlar eski `ego677` belgesinden tamamlanır; saatler
    her zaman panel belgesinden gelir.
  - Yeni belge yoksa (veya gizliyse) eski `ego677` belgesine düşülür.
  - ÖTA 577-3'ün yeni şemada karşılığı olmadığından `ota577` belgesi kullanılır.
================================================================================
*/

const NEW_SCHEMA_IDS = {
  ego677: 'ankara-ego-677',
};

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function isWeekend(now) {
  const day = now instanceof Date ? now.getDay() : new Date().getDay();
  return day === 0 || day === 6;
}

export function pickLineRecord(docs, line, now = new Date()) {
  if (!docs || typeof docs !== 'object') return null;

  const newId = NEW_SCHEMA_IDS[line];
  const fresh = newId ? docs[newId] : null;
  if (fresh && typeof fresh === 'object' && fresh.isVisible !== false) {
    const weekend = isWeekend(now);
    // Panelde boş bırakılan ücret ve süre eski belgeden tamamlanır
    const old = docs[line] && typeof docs[line] === 'object' ? docs[line] : {};
    return {
      studentPrice: text(fresh.studentPrice) || text(old.studentPrice),
      civilPrice:
        text(fresh.civilPrice) ||
        text(fresh.civilianPrice) ||
        text(old.civilPrice) ||
        text(old.civilianPrice),
      nallihanDeparture:
        (weekend && text(fresh.weekendFromNallihan)) || text(fresh.weekdayFromNallihan),
      ankaraDeparture:
        (weekend && text(fresh.weekendToNallihan)) || text(fresh.weekdayToNallihan),
      estimatedDuration: text(fresh.estimatedDuration) || text(old.estimatedDuration),
      updatedAtMs: typeof fresh.updatedAtMs === 'number' ? fresh.updatedAtMs : null,
    };
  }

  const legacy = docs[line];
  return legacy && typeof legacy === 'object' ? legacy : null;
}
