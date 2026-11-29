/*
MİMARİ AÇIKLAMA
Bu dosya, mobil rehberdeki yurt kataloğunun yönetim paneline
taşınmış kopyasıdır. Kaynak mobile/src/data/dormsData.js içindeki
üç kayıttır: Hafız Mustafa Sümer Erkek KYK Yurdu, Nallıhan MYO
Kız Öğrenci Lojmanı ve doğrulanmamış özel erkek pansiyon taslağı.
Ücret uydurulmaz. Taslak kartın telefonu ve kapı adresi boş kalır.
Kız lojmanı özel pansiyon değildir. Türü Okul Lojmanı olarak yazılır.

REAL-TIME VERİ YÖNETİMİ
ensureDefaultDormitories, dormitories koleksiyonu boşsa bu üç
belgeyi setDoc ile bir kez yazar. Koleksiyonda herhangi bir kayıt
varsa hiçbir şey yazılmaz. Aynı kimlik ikinci kez yazılırsa belge
yerine oturur, kopya oluşmaz.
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

let pendingSeed = null

export function ensureDefaultDormitories() {
  if (pendingSeed) return pendingSeed
  pendingSeed = getDocs(collection(db, 'dormitories'))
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
      pendingSeed = null
    })
  return pendingSeed
}
