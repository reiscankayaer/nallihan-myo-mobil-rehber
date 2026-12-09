import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../../shared/services/firebase';

const CATEGORY_PHOTOS = {
  doga: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&h=750&q=80',
  tarihi: 'https://images.unsplash.com/photo-1555881400-74d7acaacd8b?auto=format&fit=crop&w=1200&h=750&q=80',
  park: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&h=750&q=80',
  genel: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&h=750&q=80',
};

function cleanImageUrl(raw, categoryKey) {
  let url = typeof raw === 'string' ? raw.trim() : '';
  if (url.includes('google.') && url.includes('imgurl=')) {
    try {
      const parsed = new URL(url);
      const inner = parsed.searchParams.get('imgurl');
      if (inner) url = decodeURIComponent(inner).trim();
    } catch (_) {}
  }
  if (!url) {
    return CATEGORY_PHOTOS[categoryKey] || CATEGORY_PHOTOS.genel;
  }
  if (url.startsWith('http://')) {
    return 'https://' + url.slice(7);
  }
  return url;
}

function mapFirestoreDocToCityPlace(docSnap) {
  const data = docSnap.data() || {};
  const categoryKey = typeof data.categoryKey === 'string' ? data.categoryKey : 'genel';
  const rawPhoto =
    (typeof data.customImage === 'string' && data.customImage.trim()) ||
    (typeof data.wikiImage === 'string' && data.wikiImage.trim()) ||
    '';
  const photoUrl = cleanImageUrl(rawPhoto, categoryKey);

  const customDesc =
    typeof data.customDescription === 'string' ? data.customDescription.trim() : '';
  const wikiExtract =
    typeof data.wikiExtract === 'string' ? data.wikiExtract.trim() : '';
  const categoryLabel =
    typeof data.categoryLabel === 'string' && data.categoryLabel.trim()
      ? data.categoryLabel.trim()
      : 'Gezilecek Yer';

  const summaryText =
    customDesc ||
    (wikiExtract ? `${wikiExtract.slice(0, 115).trim()}...` : `${categoryLabel} · Nallıhan`);

  const baseDetail =
    customDesc && wikiExtract
      ? `${customDesc}\n\n${wikiExtract}`
      : customDesc || wikiExtract || `${data.name || 'Nallıhan'} noktası rehber kaydı.`;

  const tipText =
    typeof data.studentTip === 'string' && data.studentTip.trim()
      ? `\n\nÖğrenci Tavsiyesi: ${data.studentTip.trim()}`
      : '';

  const lat = typeof data.latitude === 'number' ? data.latitude : null;
  const lon = typeof data.longitude === 'number' ? data.longitude : null;

  return {
    id: docSnap.id,
    category: 'tourism',
    name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : 'İsimsiz Yer',
    locationTag: categoryLabel,
    summary: summaryText,
    detail: `${baseDetail}${tipText}`,
    photos: [{ id: `${docSnap.id}-0`, url: photoUrl }],
    features: null,
    latitude: lat,
    longitude: lon,
    mapQuery:
      lat !== null && lon !== null
        ? `${lat},${lon}`
        : `${data.name || ''} Nallıhan Ankara`,
    isDynamic: true,
    draft: false,
    hours: null,
    hoursNote: null,
    fare: null,
    fareNote: null,
    stops: null,
    stopsNote: null,
    amenities: null,
    amenityNote: null,
    destinations: null,
    address: 'Nallıhan, Ankara',
    phoneDisplay: null,
    phoneTel: null,
    rating: null,
    priceRange: null,
    sourceUrl: data.wikiTitle
      ? `https://tr.wikipedia.org/wiki/${encodeURIComponent(String(data.wikiTitle).replace(/ /g, '_'))}`
      : null,
    sourceLabel: data.wikiTitle ? 'Türkçe Vikipedi' : null,
  };
}

export function useFirestoreCityPlaces() {
  const [firestorePlaces, setFirestorePlaces] = useState([]);

  useEffect(() => {
    if (!db) return undefined;

    const unsubscribe = onSnapshot(
      collection(db, 'places'),
      (snapshot) => {
        const items = snapshot.docs
          .filter((d) => d.data()?.isVisible !== false)
          .map(mapFirestoreDocToCityPlace)
          .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
        setFirestorePlaces(items);
      },
      () => {
        setFirestorePlaces([]);
      },
    );

    return () => unsubscribe();
  }, []);

  return firestorePlaces;
}
