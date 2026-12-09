/*
================================================================================
DOSYA: admin/src/utils/seedDefaults.js
NE YAPAR?
  Uygulamanın ve admin panelinin ilk kurulumda boş ekran göstermemesi için
  yurtların (DEFAULT_DORMITORIES) ve 4 bölümün (DEFAULT_DEPARTMENTS) başlangıç
  verilerini barındırır.

VERİ AKIŞI:
  - ensureDefaultDormitories() ve ensureDefaultDepartments() ilgili Firestore
    koleksiyonunu kontrol eder; yalnızca koleksiyon boşsa belgeleri sabit ID
    ile (setDoc) bir kez yazar, böylece kopya kayıt oluşmaz.
  - seedMissingDepartments(existingIds): Mevcut ID listesinde olmayan varsayılan
    bölümleri tek seferde ekler.
================================================================================
*/

import { collection, doc, getDocs, setDoc } from 'firebase/firestore'
import { db } from '../firebase.js'

export const DEFAULT_DORMITORIES = [
  {
    id: 'hafiz-mustafa-sumer',
    name: 'Hafız Mustafa Sümer Erkek KYK Yurdu',
    type: 'KYK',
    phone: '0312 785 12 50',
    address: 'Nasuhpaşa Mahallesi, Ayhan Sümer Caddesi No: 12, Nallıhan / Ankara',
    mapUrl: '',
    features: 'Sabah ve akşam yemek, Çamaşırhane, Çalışma salonu, 7/24 güvenlik',
    capacityNote: 'Yüksekokul sayfası bu yurdun kapasitesini 82 öğrenci olarak yazar.',
    note: 'Nasuhpaşa Mahallesi, Ayhan Sümer Caddesi No: 12, Nallıhan / Ankara. Yüksekokul sayfası kapasiteyi 82 öğrenci yazar.',
    status: 'Yayında',
  },
  {
    id: 'myo-kiz-lojmani',
    name: 'Nallıhan MYO Kız Öğrenci Lojmanı',
    type: 'Okul Lojmanı',
    phone: '0312 785 60 60',
    address: 'Ankara–Nallıhan Yolu, Nasuhpaşa No: 13/C, Nallıhan / Ankara',
    mapUrl: '',
    features: '32 öğrenci kapasitesi, Başvuru öğrenci işleri üzerinden, İletişim yüksekokul santrali',
    capacityNote:
      'Kapasite 32 öğrencidir. 2026-2027 yerleşim duyurusu 16 Eylül 2026 tarihini yazar. Başvuru öğrenci işlerine yapılır.',
    note: 'Ankara–Nallıhan Yolu, Nasuhpaşa No: 13/C. Kapasite 32 öğrencidir. Başvuru öğrenci işlerine yapılır.',
    status: 'Yayında',
  },
  {
    id: 'ozel-erkek-apart',
    name: 'Nallıhan Özel Erkek Öğrenci Pansiyonu / Apart',
    type: 'Pansiyon',
    phone: '',
    address: '',
    mapUrl: '',
    features: '',
    capacityNote: 'İşletme adı, kapı adresi ve telefon yayımlanmış bir kaynaktan doğrulanmadı. Ücret yazılmaz.',
    note: 'Taslak. Kapı adresi ve telefon doğrulanmadı.',
    status: 'Taslak',
  },
]

export const DEFAULT_DEPARTMENTS = [
  {
    id: 'bilgisayar-programciligi',
    name: 'Bilgisayar Programcılığı',
    head: '',
    shortDesc:
      'Yazılım geliştirme, veri tabanı, web ve mobil programlama alanlarında uygulamalı 3+1 eğitim modeliyle tekniker yetiştirir.',
    highlights: [
      'Eğitim Süresi: 2 yıl (3 dönem okul + 1 dönem işletmede mesleki eğitim)',
      'ÖSYM Program Kodu: 101150783 · 2026 Genel Kontenjan: 65',
      'Uygulama: 2. kattaki bilgisayar laboratuvarları ve 3+1 işletme stajı',
      'Kariyer: Kamu ve özel sektör bilgi işlem birimleri, yazılım geliştirme ve DGS ile mühendislik geçişi',
    ],
  },
  {
    id: 'elektronik-teknolojisi',
    name: 'Elektronik Teknolojisi',
    head: '',
    shortDesc:
      'Elektronik devre tasarımı, ölçme, otomasyon ve teknik bakım alanlarında sektör odaklı 3+1 mesleki eğitim sunar.',
    highlights: [
      'Eğitim Süresi: 2 yıl (3 dönem okul + 1 dönem işletmede mesleki eğitim)',
      'ÖSYM Program Kodu: 101150792 · 2026 Genel Kontenjan: 65',
      'Uygulama: Elektronik laboratuvar dersleri ve işletmede mesleki eğitim',
      'Kariyer: Elektronik üretim, bakım, otomasyon ve teknik servis alanlarında teknikerlik',
    ],
  },
  {
    id: 'elektrik-enerjisi',
    name: 'Elektrik Enerjisi Üretim, İletim ve Dağıtımı',
    head: '',
    shortDesc:
      'Elektrik enerjisinin üretimi, iletimi ve dağıtımı süreçlerinde saha ve tesis deneyimine sahip nitelikli teknikerler yetiştirir.',
    highlights: [
      'Eğitim Süresi: 2 yıl (3 dönem okul + 1 dönem işletmede mesleki eğitim)',
      'ÖSYM Program Kodu: 101190780 · 2026 Genel Kontenjan: 35',
      'Uygulama: Saha uygulaması ve son dönem 3+1 işletmede mesleki eğitim',
      'Kariyer: Elektrik üretim santralleri, iletim ve dağıtım tesislerinde teknikerlik',
    ],
  },
  {
    id: 'yenilenebilir-enerji',
    name: 'Yenilenebilir Enerji Teknikerliği',
    head: '',
    shortDesc:
      'Güneş, rüzgâr ve temiz enerji sistemlerinin kurulumu, işletimi ve enerji verimliliği alanında uygulamalı eğitim verir.',
    highlights: [
      'Eğitim Süresi: 2 yıl (ilk 3 dönem ders ve uygulama + 14 haftalık işletme eğitimi)',
      'ÖSYM Program Kodu: 101190787 · 2026 Genel Kontenjan: 35',
      'Uygulama: Temiz enerji sistemleri ve saha uygulamaları',
      'Kariyer: Güneş, rüzgâr ve diğer yenilenebilir enerji tesisleri ile enerji verimliliği projeleri',
    ],
  },
]

let pendingDormSeed = null
let pendingDeptSeed = null

export function ensureDefaultDormitories() {
  if (pendingDormSeed) return pendingDormSeed
  pendingDormSeed = getDocs(collection(db, 'dormitories'))
    .then((snapshot) => {
      if (!snapshot.empty) return
      const createdAtMs = Date.now()
      return Promise.all(
        DEFAULT_DORMITORIES.map((item) => {
          const { id, ...data } = item
          return setDoc(doc(db, 'dormitories', id), { ...data, createdAtMs })
        }),
      )
    })
    .finally(() => {
      pendingDormSeed = null
    })
  return pendingDormSeed
}

export function ensureDefaultDepartments() {
  if (pendingDeptSeed) return pendingDeptSeed
  pendingDeptSeed = getDocs(collection(db, 'departments'))
    .then((snapshot) => {
      if (!snapshot.empty) return
      const createdAtMs = Date.now()
      return Promise.all(
        DEFAULT_DEPARTMENTS.map((item) => {
          const { id, ...data } = item
          return setDoc(doc(db, 'departments', id), { ...data, createdAtMs })
        }),
      )
    })
    .finally(() => {
      pendingDeptSeed = null
    })
  return pendingDeptSeed
}

export async function seedMissingDepartments(existingIds = []) {
  const existingSet = new Set(existingIds)
  const missing = DEFAULT_DEPARTMENTS.filter((item) => !existingSet.has(item.id))
  if (missing.length === 0) return 0
  const createdAtMs = Date.now()
  await Promise.all(
    missing.map((item) => {
      const { id, ...data } = item
      return setDoc(doc(db, 'departments', id), { ...data, createdAtMs })
    }),
  )
  return missing.length
}
