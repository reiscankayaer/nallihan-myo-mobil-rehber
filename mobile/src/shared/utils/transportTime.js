/*
================================================================================
DOSYA: mobile/src/shared/utils/transportTime.js
NE YAPAR?
  React Native bağımlılığı olmadan EGO 677 / ÖTA 577-3 kalkış saatlerinden
  sıradaki seferi ve kalan süreyi hesaplar.
================================================================================
*/

export function formatDiff(mins) {
  const safe = Math.max(1, Math.round(mins));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h > 0 && m > 0) return `${h} sa ${m} dk`;
  if (h > 0) return `${h} saat`;
  return `${m} dk`;
}

export function findNextDeparture(rawText, now) {
  if (!rawText) return null;
  const matches = rawText.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/g);
  if (!matches || matches.length === 0) return null;

  const times = matches
    .map((token) => {
      const [h, m] = token.replace('.', ':').split(':').map(Number);
      return {
        label: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
        totalMins: h * 60 + m,
      };
    })
    .sort((a, b) => a.totalMins - b.totalMins);

  const nowMins = now.getHours() * 60 + now.getMinutes();
  const upcoming = times.find((t) => t.totalMins > nowMins);

  if (upcoming) {
    return {
      timeLabel: upcoming.label,
      remainingText: `${formatDiff(upcoming.totalMins - nowMins)} sonra`,
      isTomorrow: false,
    };
  }

  // Bugünkü tüm seferler geçtiyse yarının ilk seferini göster
  const first = times[0];
  return {
    timeLabel: first.label,
    remainingText: 'Yarın ilk sefer',
    isTomorrow: true,
  };
}
