/*
================================================================================
DOSYA: mobile/src/features/dorms/dormsData.js
NE YAPAR?
  Nallıhan MYO öğrencilerinin konaklayabileceği yurt ve lojmanların yerel
  başlangıç kataloğunu (KYK, Kız Öğrenci Lojmanı vb.) tutar. Yurt ekranı
  (app/(tabs)/dorms.js) önce bu kataloğu gösterir; admin panelinden Cinsiyet
  seçilerek eklenen yurtlar (Firestore `dormitories`) remoteDorms.js ile
  kart biçimine çevrilip ilgili sekmenin altına eklenir.
================================================================================
*/

export const DORMS = [
  {
    id: 'hafiz-mustafa-sumer',
    name: 'Hafız Mustafa Sümer Erkek KYK Yurdu',
    type: 'kyk_male',
    typeLabel: 'KYK',
    gender: 'Erkek',
    institution: 'Gençlik ve Spor Bakanlığı (KYK)',
    address: 'Nasuhpaşa Mah., Ayhan Sümer Cad. No: 12, Nallıhan / Ankara',
    latitude: 40.188139,
    longitude: 31.347944,
    phoneDisplay: '0312 785 12 50',
    phoneTel: '+903127851250',
    applyUrl: 'https://www.turkiye.gov.tr/gsb-yurt-basvurusu',
    applyLabel: 'e-Devlet Yurt Başvurusu',
    capacity: '82 Kişilik',
    roomLayout: '6–8 Kişilik Odalar',
    features: [
      { label: 'Yemekhane', available: true },
      { label: 'Tuvalet & Banyo', available: true },
      { label: 'Mini Buzdolabı', available: true },
      { label: 'Çamaşır & Kurutma', available: true, note: 'Ortak kullanım' },
      { label: 'Kütüphane', available: true },
      { label: 'Oturma Alanları', available: true },
      { label: 'Bahçe & Süs Havuzu', available: true },
      { label: 'Balkon', available: true },
    ],
    photos: [
      { id: 'sumer-1', source: require('../../../assets/erkek-kyk/kyk-1.png') },
      { id: 'sumer-2', source: require('../../../assets/erkek-kyk/kyk-2.png') },
      { id: 'sumer-3', source: require('../../../assets/erkek-kyk/kyk-3.jpg') },
      { id: 'sumer-4', source: require('../../../assets/erkek-kyk/kyk-4.jpg') },
      { id: 'sumer-5', source: require('../../../assets/erkek-kyk/kyk-5.jpg') },
      { id: 'sumer-6', source: require('../../../assets/erkek-kyk/kyk-6.jpg') },
      { id: 'sumer-7', source: require('../../../assets/erkek-kyk/kyk-7.jpg') },
    ],
  },
  {
    id: 'myo-kiz-lojmani',
    name: 'Nallıhan MYO Kız Öğrenci Lojmanı',
    type: 'school_female',
    typeLabel: 'Okul Lojmanı',
    gender: 'Kız',
    institution: 'Ankara Üniversitesi Nallıhan MYO',
    address: 'Ankara–Nallıhan Yolu, Nasuhpaşa No: 13/C, Nallıhan / Ankara',
    latitude: 40.17897,
    longitude: 31.343536,
    phoneDisplay: '0312 785 60 60',
    phoneTel: '+903127856060',
    applyUrl: 'https://nallihanmyo.ankara.edu.tr/2026/09/09/kiz-ogrenci-lojmanina-yerlesim-duyurusu/',
    applyLabel: 'Yerleşim Duyurusu',
    capacity: '80 Kişilik',
    roomLayout: 'Daire (3 Oda / 8 Kişi)',
    features: [
      { label: 'Yemek İmalatı', available: false },
      { label: 'Mutfak', available: true, note: 'Her dairede' },
      { label: 'Tuvalet & Banyo', available: true, note: 'Daire içinde' },
      { label: 'Ocak & Buzdolabı', available: true, note: 'Her dairede' },
      { label: 'Çamaşır Makinesi', available: true, note: 'Her dairede' },
      { label: 'Balkon', available: true, note: 'Dairelerde' },
    ],
    photos: [
      { id: 'lojman-1', source: require('../../../assets/kiz-lojman/lojman-1.jpg') },
    ],
  },
  {
    id: 'ozel-erkek-apart',
    name: 'Nallıhan Özel Erkek Öğrenci Pansiyonu',
    type: 'private_male',
    typeLabel: 'Özel Pansiyon',
    gender: 'Erkek',
    institution: 'Özel Öğrenci Pansiyonu',
    address: 'Nallıhan İlçe Merkezi, Ankara',
    latitude: 40.176511,
    longitude: 31.334633,
    phoneDisplay: null,
    phoneTel: null,
    applyUrl: null,
    applyLabel: null,
    capacity: '120 Kişilik',
    roomLayout: '2–4–6 Kişilik Odalar',
    features: [
      { label: 'Yemekhane', available: false, note: 'Okuldan yararlanılır' },
      { label: 'Ortak Alan', available: true },
      { label: 'Tuvalet & Banyo', available: true, note: 'Katlarda ortak' },
      { label: 'Çamaşır & Kurutma', available: true, note: 'Katlarda ortak' },
      { label: 'Güvenlik', available: true },
    ],
    photos: [
      { id: 'apart-1', source: require('../../../assets/erkek-pansiyon/pansiyon-1.jpeg') },
      { id: 'apart-2', source: require('../../../assets/erkek-pansiyon/pansiyon-2.jpeg') },
      { id: 'apart-3', source: require('../../../assets/erkek-pansiyon/pansiyon-3.jpeg') },
      { id: 'apart-4', source: require('../../../assets/erkek-pansiyon/pansiyon-4.jpeg') },
    ],
  },
];

// Yurtlar sekmesinde yalnızca iki sekme vardır: Erkek ve Kız.
// Erkek sekmesinde önce KYK yurdu, altında özel erkek pansiyonu listelenir.
export const DORM_FILTERS = [
  { id: 'male', label: 'Erkek', types: ['kyk_male', 'private_male', 'remote_male'] },
  { id: 'female', label: 'Kız', types: ['school_female', 'remote_female'] },
];

// extra: admin panelinden eklenen yurtlar (remoteDorms.js); katalogdan sonra gelir
export function filterDorms(filterId, extra = []) {
  const all = [...DORMS, ...extra];
  const filter = DORM_FILTERS.find((f) => f.id === filterId);
  if (!filter) {
    return all;
  }
  return filter.types.flatMap((type) => all.filter((dorm) => dorm.type === type));
}