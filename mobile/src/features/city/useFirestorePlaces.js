import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../../shared/services/firebase';
import { isImageSource } from '../../shared/utils/safeUrl';

export const TOURISM_FILTERS = [
  { id: 'all', label: 'Tümü' },
  { id: 'gezi', label: 'Gezi & Tarih' },
  { id: 'piknik', label: 'Piknik & Mangal' },
  { id: 'kamp', label: 'Kamp & Doğa' },
];

const FALLBACK_CATALOG = [
  {
    id: 'kocahan',
    name: 'Kocahan (Nasuh Paşa Hanı)',
    categoryKey: 'gezi',
    categoryLabel: 'Gezi & Tarih',
    distanceLabel: 'İlçe Merkezinde',
    tags: ['Gezilecek Yer', 'Tarihi Mekan', 'Kafe & Çay'],
    latitude: 40.1864,
    longitude: 31.3519,
    description:
      '1599 yılında Nasuh Paşa tarafından yaptırılan tarihi Osmanlı hanı. Restore edilmiş taş avlusu ve ahşap dokusuyla ilçenin kalbinde nefes alınabilecek en otantik mekanlardan biridir.',
    studentTip:
      'Ders aralarında veya akşamüstü avlusunda çay-kahve içmek için birebir; merkeze yürüme mesafesinde.',
    photos: [],
  },
  {
    id: 'tarihi-nallihan-evleri',
    name: 'Tarihi Nallıhan Evleri & Nasuh Paşa Camii',
    categoryKey: 'gezi',
    categoryLabel: 'Gezi & Tarih',
    distanceLabel: 'İlçe Merkezinde',
    tags: ['Gezilecek Yer', 'Tarihi Mekan', 'Fotoğraf Noktası'],
    latitude: 40.1869,
    longitude: 31.3526,
    description:
      '18. ve 19. yüzyıldan kalma cumbalı, ahşap oymalı geleneksel Osmanlı konakları ve hemen yanındaki kesme taş mimarili 1599 tarihli Nasuh Paşa Camii.',
    studentTip:
      'Gün batımından hemen önce sokaklarda yürüyüş ve fotoğraf çekimi için harika ışık verir.',
    photos: [],
  },
  {
    id: 'hosebe-mesire',
    name: 'Hoşebe Mesire Alanı',
    categoryKey: 'piknik',
    categoryLabel: 'Piknik & Mangal',
    distanceLabel: 'Merkeze ~3 km',
    tags: ['Piknik Alanı', 'Mangal Serbest', 'Ücretsiz Giriş'],
    latitude: 40.2058,
    longitude: 31.3392,
    description:
      'Çam ormanlarının içinde, temiz havası ve hazır kamelyalarıyla hafta sonları mangal ve piknik yapmak için ilçe merkezine en yakın mesire alanı.',
    studentTip:
      'Sınıfça veya arkadaş grubuyla mangala gitmek için en pratik yer; merkeze çok yakın olduğu için ulaşımı kolay.',
    photos: [],
  },
  {
    id: 'kus-cenneti',
    name: 'Nallıhan Kuş Cenneti (Davutoğlan)',
    categoryKey: 'gezi',
    categoryLabel: 'Gezi & Tarih',
    distanceLabel: 'Merkeze ~28 km',
    tags: ['Gezilecek Yer', 'Fotoğraf Noktası', 'Ateş Yakılmaz'],
    latitude: 40.1145,
    longitude: 31.6082,
    description:
      'Aladağ Çayı’nın Sarıyar Barajı’na döküldüğü noktada yer alan, yaklaşık 179 kuş türüne ev sahipliği yapan koruma altındaki sulak alan ve gözlem kuleleri.',
    studentTip:
      'Koruma alanı olduğu için ateş ve mangal yasaktır. Sabah erken saatlerde gitmek gözlem için en iyisidir.',
    photos: [],
  },
  {
    id: 'uyuzsuyu-selalesi',
    name: 'Uyuzsuyu (Ilıca) Şelalesi',
    categoryKey: 'kamp',
    categoryLabel: 'Kamp & Doğa',
    distanceLabel: 'Merkeze ~30 km',
    tags: ['Piknik Alanı', 'Kamp Uygun', 'Kontrollü Ateş', 'Doğa Yürüyüşü'],
    latitude: 40.2642,
    longitude: 31.5471,
    description:
      'Sarıçalı Dağı eteklerinde yaklaşık 50 metre yükseklikten dökülen şelale ve ormanlık vadi. Serin havası, yürüyüş parkuru ve kamp imkanıyla doğaseverlerin gözdesidir.',
    studentTip:
      'Bahar sonunda su debisi en yüksek halindedir. Orman içi patika için rahat spor ayakkabı giy.',
    photos: [],
  },
];

function cleanUrl(raw) {
  let url = typeof raw === 'string' ? raw.trim() : '';
  if (!url) return '';
  if (url.startsWith('http://')) {
    url = 'https://' + url.slice(7);
  }
  // Yalnızca https:// veya data:image/ kabul edilir; diğerleri "fotoğraf yok" sayılır
  return isImageSource(url) ? url : '';
}

function normalizeCategoryKey(key) {
  if (key === 'gezi' || key === 'piknik' || key === 'kamp') return key;
  if (key === 'park') return 'piknik';
  if (key === 'doga') return 'kamp';
  return 'gezi';
}

function mapDoc(docSnap) {
  const data = docSnap.data() || {};
  const rawList = Array.isArray(data.photos) && data.photos.length > 0
    ? data.photos
    : data.customImage
      ? [data.customImage]
      : [];

  const photos = rawList
    .map((u, idx) => {
      const cleaned = cleanUrl(typeof u === 'string' ? u : u?.url);
      return cleaned ? { id: `${docSnap.id}-${idx}`, url: cleaned } : null;
    })
    .filter(Boolean);

  const categoryKey = normalizeCategoryKey(data.categoryKey);
  const categoryLabel =
    categoryKey === 'piknik'
      ? 'Piknik & Mangal'
      : categoryKey === 'kamp'
        ? 'Kamp & Doğa'
        : 'Gezi & Tarih';

  const lat = typeof data.latitude === 'number' ? data.latitude : null;
  const lon = typeof data.longitude === 'number' ? data.longitude : null;

  return {
    id: docSnap.id,
    category: 'tourism',
    categoryKey,
    categoryLabel,
    name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : 'Nallıhan Noktası',
    distanceLabel: typeof data.distanceLabel === 'string' ? data.distanceLabel.trim() : '',
    // Metin olmayan etiketler (nesne vb.) <Text> içinde çizilince ekranı çökertir; elenir
    tags: Array.isArray(data.tags) && data.tags.some((t) => typeof t === 'string' && t.trim())
      ? data.tags.filter((t) => typeof t === 'string' && t.trim())
      : ['Gezilecek Yer'],
    description:
      (typeof data.customDescription === 'string' && data.customDescription.trim()) ||
      (typeof data.wikiExtract === 'string' && data.wikiExtract.trim()) ||
      '',
    studentTip: typeof data.studentTip === 'string' ? data.studentTip.trim() : '',
    photos,
    latitude: lat,
    longitude: lon,
    mapQuery: lat !== null && lon !== null ? `${lat},${lon}` : `${data.name || ''} Nallıhan Ankara`,
  };
}

export function useFirestoreCityPlaces() {
  const [places, setPlaces] = useState(FALLBACK_CATALOG);

  useEffect(() => {
    if (!db) return undefined;

    const unsubscribe = onSnapshot(
      collection(db, 'places'),
      (snapshot) => {
        const items = snapshot.docs
          .filter((d) => d.data()?.isVisible !== false)
          .map(mapDoc)
          .sort((a, b) => a.name.localeCompare(b.name, 'tr'));

        setPlaces(items.length > 0 ? items : FALLBACK_CATALOG);
      },
      () => {
        setPlaces(FALLBACK_CATALOG);
      },
    );

    return () => unsubscribe();
  }, []);

  return places;
}
