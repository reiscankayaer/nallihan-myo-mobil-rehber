import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../../shared/services/firebase';

export const TRANSPORT_CITIES = [
  { id: 'all', label: 'Tümü' },
  { id: 'ankara', label: 'Ankara' },
  { id: 'bolu', label: 'Bolu' },
  { id: 'eskisehir', label: 'Eskişehir' },
  { id: 'istanbul', label: 'İstanbul' },
];

const CITY_ORDER = ['ankara', 'bolu', 'eskisehir', 'istanbul'];

const FALLBACK_ROUTES = [
  {
    id: 'ankara-ego-677',
    cityKey: 'ankara',
    cityLabel: 'Ankara',
    serviceType: 'ego',
    companyName: 'EGO 677 (Ulus – Nallıhan)',
    routeSummary: 'Nallıhan · Çayırhan · Beypazarı · Ayaş · İstanbul Yolu · Ulus',
    activeDays: 'Hafta İçi · Cumartesi · Pazar',
    weekdayFromNallihan: '09:30, 18:00',
    weekdayToNallihan: '06:30, 15:00',
    weekendFromNallihan: '09:30, 18:00',
    weekendToNallihan: '06:30, 15:00',
    studentPrice: '',
    civilPrice: '',
    phones: '',
    notes: 'Sadece Ankara hattında EGO bulunur. Başkentkart / EGO Kartı geçerlidir (nakit kabul edilmez). Karşı yön Ulus’tan kalkar.',
    posterImage: '',
  },
  {
    id: 'ankara-nallihan-birlik',
    cityKey: 'ankara',
    cityLabel: 'Ankara',
    serviceType: 'seyahat',
    companyName: 'Nallıhan Birlik',
    routeSummary: 'Nallıhan ↔ Çayırhan ↔ Ankara',
    activeDays: 'Hafta İçi & Hafta Sonu',
    weekdayFromNallihan: '06:30, 08:45, 10:45, 14:30, 17:30',
    weekdayToNallihan: '07:00, 11:00, 14:00, 16:00, 18:00',
    weekendFromNallihan: '08:45, 10:45, 14:30, 17:30',
    weekendToNallihan: 'Cumartesi: 08:00, 11:00, 14:00, 16:00, 18:00 | Pazar: 11:00, 14:00, 16:00, 18:00',
    studentPrice: '',
    civilPrice: '',
    phones: 'Nallıhan: 0544 785 06 90, Çayırhan: 0544 785 06 89, Ankara: 0544 785 06 87',
    notes: 'Pazar günü Ankara’dan 08:00 seferi yapılmaz.',
    posterImage: '',
  },
  {
    id: 'bolu-seyahat',
    cityKey: 'bolu',
    cityLabel: 'Bolu',
    serviceType: 'seyahat',
    companyName: 'Nallıhan – Bolu Seyahat Firmaları',
    routeSummary: 'Nallıhan ↔ Seben / Mudurnu ↔ Bolu',
    activeDays: 'Hafta İçi & Hafta Sonu',
    weekdayFromNallihan: 'Panelden tarife fotoğrafı veya belge yüklendiğinde güncellenir',
    weekdayToNallihan: '',
    weekendFromNallihan: '',
    weekendToNallihan: '',
    studentPrice: '',
    civilPrice: '',
    phones: '',
    notes: 'Bolu hattında EGO bulunmaz; yalnızca özel seyahat firmaları hizmet verir.',
    posterImage: '',
  },
  {
    id: 'eskisehir-seyahat',
    cityKey: 'eskisehir',
    cityLabel: 'Eskişehir',
    serviceType: 'seyahat',
    companyName: 'Nallıhan – Eskişehir Seyahat Firmaları',
    routeSummary: 'Nallıhan ↔ Sarıcakaya / Mihalıççık ↔ Eskişehir',
    activeDays: 'Hafta İçi & Hafta Sonu',
    weekdayFromNallihan: 'Panelden tarife fotoğrafı veya belge yüklendiğinde güncellenir',
    weekdayToNallihan: '',
    weekendFromNallihan: '',
    weekendToNallihan: '',
    studentPrice: '',
    civilPrice: '',
    phones: '',
    notes: 'Eskişehir hattında EGO bulunmaz; yalnızca özel seyahat firmaları hizmet verir.',
    posterImage: '',
  },
  {
    id: 'istanbul-ozturk-seyahat',
    cityKey: 'istanbul',
    cityLabel: 'İstanbul',
    serviceType: 'seyahat',
    companyName: 'Öztürk Seyahat',
    routeSummary: 'Beypazarı · Çayırhan · Nallıhan ↔ Adapazarı · İzmit · Samandıra · İstanbul',
    activeDays: 'Salı · Cuma · Pazar',
    weekdayFromNallihan: 'Salı & Cuma: 08:30 (Çayırhan 07:50, Beypazarı 07:30)',
    weekdayToNallihan: 'Salı & Cuma: İstanbul 14:30 (Samandıra 16:00, İzmit 17:00, Adapazarı 17:30)',
    weekendFromNallihan: 'Pazar: 10:00 (Çayırhan 09:30, Beypazarı 09:00)',
    weekendToNallihan: 'Pazar: İstanbul 15:30 (Samandıra 17:00, İzmit 18:00, Adapazarı 18:30)',
    studentPrice: '',
    civilPrice: '',
    phones: 'Rezervasyon: 0546 796 03 05',
    notes: 'İstanbul hattında EGO bulunmaz; seyahat firması ile rezervasyon önerilir.',
    posterImage: '',
  },
  {
    id: 'istanbul-zeytinburnu',
    cityKey: 'istanbul',
    cityLabel: 'İstanbul',
    serviceType: 'seyahat',
    companyName: 'İstanbul (Zeytinburnu) Seyahat',
    routeSummary: 'Nallıhan ↔ İstanbul Zeytinburnu',
    activeDays: 'Salı · Cuma · Cumartesi',
    weekdayFromNallihan: 'Salı & Cuma seferleri (Güncel afiş panelden yüklenecek)',
    weekdayToNallihan: '',
    weekendFromNallihan: 'Cumartesi seferi (Güncel afiş panelden yüklenecek)',
    weekendToNallihan: '',
    studentPrice: '',
    civilPrice: '',
    phones: '',
    notes: 'Salı, Cuma ve Cumartesi günleri Zeytinburnu seferi düzenlenir.',
    posterImage: '',
  },
];

function sortRoutes(list) {
  return [...list].sort((a, b) => {
    const diff = CITY_ORDER.indexOf(a.cityKey) - CITY_ORDER.indexOf(b.cityKey);
    if (diff !== 0) return diff;
    if (a.serviceType === 'ego' && b.serviceType !== 'ego') return -1;
    if (b.serviceType === 'ego' && a.serviceType !== 'ego') return 1;
    return String(a.companyName || '').localeCompare(String(b.companyName || ''), 'tr');
  });
}

export function useFirestoreTransportRoutes() {
  const [routes, setRoutes] = useState(FALLBACK_ROUTES);

  useEffect(() => {
    if (!db) return undefined;

    const unsubscribe = onSnapshot(
      collection(db, 'transportation'),
      (snapshot) => {
        const items = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((r) => Boolean(r.cityKey) && r.isVisible !== false)
          .map((r) => ({
            ...r,
            serviceType: r.cityKey === 'ankara' && r.serviceType === 'ego' ? 'ego' : 'seyahat',
          }));

        setRoutes(items.length > 0 ? sortRoutes(items) : FALLBACK_ROUTES);
      },
      () => {
        setRoutes(FALLBACK_ROUTES);
      },
    );

    return () => unsubscribe();
  }, []);

  return routes;
}
