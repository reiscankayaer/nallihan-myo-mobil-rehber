import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../shared/services/firebase';
import { isImageSource } from '../../shared/utils/safeUrl';

const LOCAL_CITY_VIDEO = require('../../../assets/videos/nallihan-intro.mp4');

const LOCAL_VIDEO_SLIDE = {
  id: 'local-nallihan-intro',
  type: 'local-video',
  source: LOCAL_CITY_VIDEO,
  url: '',
  title: 'Nallıhan',
  caption: 'Doğası, tarihi ve kültürüyle Nallıhan.',
};

export function extractYouTubeId(raw) {
  if (typeof raw !== 'string') return '';
  const match = raw
    .trim()
    .match(
      /(?:youtube\.com\/watch\?.*v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([a-zA-Z0-9_-]{11})/,
    );
  return match?.[1] || '';
}

function mapImageSlide(raw, idx) {
  if (!raw || typeof raw !== 'object') return null;
  const rawUrl = typeof raw.url === 'string' ? raw.url.trim() : '';
  // Yalnızca http(s) veya data:image/ görselleri slayta alınır
  if (!isImageSource(rawUrl) || extractYouTubeId(raw.youtubeId || rawUrl)) return null;

  return {
    id: raw.id || `slide-${idx}`,
    type: 'image',
    url: rawUrl,
    title: typeof raw.title === 'string' ? raw.title.trim() : '',
    caption: typeof raw.caption === 'string' ? raw.caption.trim() : '',
  };
}

export function useFirestoreCitySlides() {
  const [slides, setSlides] = useState([LOCAL_VIDEO_SLIDE]);

  useEffect(() => {
    if (!db) return undefined;

    const unsub = onSnapshot(
      doc(db, 'settings', 'citySlides'),
      (snap) => {
        const data = snap.exists() ? snap.data() : null;
        const imageSlides = Array.isArray(data?.slides)
          ? data.slides.map(mapImageSlide).filter(Boolean)
          : [];
        setSlides([LOCAL_VIDEO_SLIDE, ...imageSlides]);
      },
      () => {
        setSlides([LOCAL_VIDEO_SLIDE]);
      },
    );

    return () => unsub();
  }, []);

  return slides;
}
