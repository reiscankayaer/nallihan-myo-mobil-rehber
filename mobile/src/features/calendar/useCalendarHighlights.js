/*
================================================================================
DOSYA: mobile/src/features/calendar/useCalendarHighlights.js
NE YAPAR?
  Ana Sayfa menü kartının "Takvim" sekmesi için academicCalendar/current
  belgesini çevrimdışı önbellekli dinler ve sıradaki etkinlikleri verir:
  geçmiş tarihler atılır, en yakın tarih başta olacak şekilde sıralanır.
  Önce yeni başlayacak öne çıkan etkinlikler (sınav, tatil, açılış) gelir;
  yer kalırsa hâlâ süren etkinlikler eklenir. Aynı başlık+tarih bir kez yazılır.
================================================================================
*/

import { useMemo } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';

import { db } from '../../shared/services/firebase';
import { useFirestoreWithCache } from '../../shared/utils/offlineCache';
import { upcomingEvents } from './calendarDates';

const LIMIT = 4;
const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

function listenHighlights(onNext, onError) {
  return onSnapshot(
    doc(db, 'academicCalendar', 'current'),
    (snapshot) => {
      const data = snapshot.data() || {};
      const events = Array.isArray(data.events)
        ? data.events
            .filter((ev) => ev && typeof ev === 'object')
            .map((ev) => ({ title: asText(ev.title), dateText: asText(ev.dateText), featured: ev.featured === true }))
            .filter((ev) => ev.title && ev.dateText)
        : [];
      onNext({ title: asText(data.title), events });
    },
    onError,
  );
}

export function useCalendarHighlights() {
  const { data, ready } = useFirestoreWithCache('calendar-highlights-v2', listenHighlights);

  const events = useMemo(() => {
    const all = Array.isArray(data?.events) ? data.events : [];
    const upcoming = upcomingEvents(all, { title: data?.title || '' });
    const seen = new Set();
    const unique = upcoming.filter((ev) => {
      const key = `${ev.title}|${ev.dateText}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const starting = unique.filter((ev) => ev.daysLeft >= 0);
    const ordered = [
      ...starting.filter((ev) => ev.featured),
      ...starting.filter((ev) => !ev.featured),
      ...unique.filter((ev) => ev.daysLeft < 0),
    ];
    // Öne çıkanlar önce seçilir ama ekranda yine tarih sırasıyla gösterilir
    return ordered.slice(0, LIMIT).sort((a, b) => a.start - b.start);
  }, [data]);

  return { events, ready };
}
