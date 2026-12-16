/*
MİMARİ AÇIKLAMA
Dashboard, panelin kök adresidir. Dört kart duyuru, bölüm, yurt ve
personel sayılarını gösterir. Altta ulaşım, yemekhane ve akademik
takvim belgelerinin son güncellemesi durur. Kart ve Düzenle linki
ilgili sayfaya gider. Bu sayfa belge yazmaz.

REAL-TIME VERİ YÖNETİMİ
Sayılar dört koleksiyonun onSnapshot boyutudur. Duyuru sayısı
koleksiyondaki toplam kayıttır. Tarih satırları ego677, ota577,
dining/info ve academicCalendar/current belgelerinin updatedAt
alanıdır. Belge yoksa satırda kayıt yok yazar. Dinleyiciler ekran
kalkınca bırakılır.
*/
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { collection, doc, onSnapshot } from 'firebase/firestore'
import { Building, GraduationCap, Megaphone, Users } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import { CARD } from '../components/ui.js'
import { db } from '../firebase.js'

const CARDS = [
  {
    to: '/duyurular',
    title: 'Aktif Duyurular',
    note: 'Kayıtları yönet',
    countKey: 'duyurular',
    icon: Megaphone,
  },
  {
    to: '/bolumler',
    title: 'Bölümler',
    note: 'Program listesi',
    countKey: 'departments',
    icon: GraduationCap,
  },
  {
    to: '/yurtlar',
    title: 'Yurtlar ve Pansiyonlar',
    note: 'Yurt ve pansiyon listesi',
    countKey: 'dormitories',
    icon: Building,
  },
  {
    to: '/yonetim',
    title: 'Okul Yönetimi & Akademisyenler',
    note: 'Kadro listesi',
    countKey: 'staff',
    icon: Users,
  },
]

const STATUS_ROWS = [
  { id: 'ego677', label: 'Ulaşım · EGO 677', ref: doc(db, 'transportation', 'ego677'), to: '/ulasim' },
  { id: 'ota577', label: 'Ulaşım · ÖTA 577-3', ref: doc(db, 'transportation', 'ota577'), to: '/ulasim' },
  { id: 'dining', label: 'Yemekhane', ref: doc(db, 'dining', 'info'), to: '/yemekhane' },
  { id: 'calendar', label: 'Akademik Takvim', ref: doc(db, 'academicCalendar', 'current'), to: '/akademik-takvim' },
]

function formatStamp(value) {
  const date = value?.toDate ? value.toDate() : value instanceof Date ? value : null
  if (!date || Number.isNaN(date.getTime())) return ''
  const pad = (number) => String(number).padStart(2, '0')
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function stampLabel(snapshot) {
  if (!snapshot.exists()) return 'Kayıt yok'
  return formatStamp(snapshot.data()?.updatedAt) || 'Henüz güncellenmedi'
}

export default function Dashboard() {
  const [counts, setCounts] = useState({
    duyurular: null,
    departments: null,
    dormitories: null,
    staff: null,
  })
  const [stamps, setStamps] = useState({
    ego677: null,
    ota577: null,
    dining: null,
    calendar: null,
  })

  useEffect(() => {
    const collections = [
      ['duyurular', collection(db, 'duyurular')],
      ['departments', collection(db, 'departments')],
      ['dormitories', collection(db, 'dormitories')],
      ['staff', collection(db, 'staff')],
    ]
    const unsubscribers = collections.map(([key, query]) =>
      onSnapshot(
        query,
        (snapshot) => {
          setCounts((current) => ({ ...current, [key]: snapshot.size }))
        },
        () => setCounts((current) => ({ ...current, [key]: null })),
      ),
    )
    const stampUnsubscribers = STATUS_ROWS.map((row) =>
      onSnapshot(
        row.ref,
        (snapshot) => {
          setStamps((current) => ({ ...current, [row.id]: stampLabel(snapshot) }))
        },
        () => setStamps((current) => ({ ...current, [row.id]: null })),
      ),
    )
    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe())
      stampUnsubscribers.forEach((unsubscribe) => unsubscribe())
    }
  }, [])

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageHeader
        title="Hoş Geldiniz, Yönetici"
        description="Panelin özeti: kayıt sayıları ve belgelerin son güncellenme zamanı."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {CARDS.map((card) => {
          const Icon = card.icon
          const count = counts[card.countKey]
          return (
            <Link
              key={card.to}
              to={card.to}
              className={`${CARD} flex flex-col gap-3 p-4 hover:border-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2`}
            >
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary/5 text-primary">
                <Icon aria-hidden="true" size={20} />
              </span>
              <p className="text-3xl font-semibold text-primary">{count === null ? '—' : count}</p>
              <div>
                <p className="font-semibold text-primary">{card.title}</p>
                <p className="mt-1 text-sm text-slate-600">{card.note}</p>
              </div>
            </Link>
          )
        })}
      </div>

      <section className={`${CARD} overflow-hidden`}>
        <h2 className="border-b border-slate-200 px-4 py-3 text-base font-semibold text-primary">
          Son güncelleme durumu
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Kayıt</th>
                <th className="px-4 py-3 font-semibold">Son güncelleme</th>
                <th className="px-4 py-3 font-semibold">
                  <span className="sr-only">İşlem</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {STATUS_ROWS.map((row) => (
                <tr key={row.id} className="border-t border-slate-200">
                  <th className="px-4 py-3 font-semibold text-primary" scope="row">
                    {row.label}
                  </th>
                  <td className="px-4 py-3 text-slate-700">{stamps[row.id] === null ? '—' : stamps[row.id]}</td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={row.to}
                      className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
                    >
                      Düzenle
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
