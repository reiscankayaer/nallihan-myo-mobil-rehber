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
import { ArrowUpRight, Building, ChevronRight, GraduationCap, Megaphone, Users } from 'lucide-react'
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

// Durum noktası: tarih varsa yeşil, kayıt yok / güncellenmedi ise amber, bilinmiyorsa gri
function stampTone(label) {
  if (label === null || label === undefined) return 'bg-slate-300'
  return /^\d/.test(label) ? 'bg-emerald-500' : 'bg-amber-400'
}

function greeting(date) {
  const hour = date.getHours()
  if (hour < 6) return 'İyi geceler'
  if (hour < 12) return 'Günaydın'
  if (hour < 18) return 'İyi günler'
  return 'İyi akşamlar'
}

const TODAY_FORMAT = new Intl.DateTimeFormat('tr-TR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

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

  const now = new Date()

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      {/* Karşılama bandı: lacivert, ince altın halkalar, tarih */}
      <section className="relative overflow-hidden rounded-2xl bg-[#0E1C3D] px-6 py-7 text-white sm:px-8 sm:py-8">
        <svg
          aria-hidden="true"
          viewBox="0 0 400 200"
          preserveAspectRatio="xMaxYMid slice"
          className="pointer-events-none absolute inset-y-0 right-0 h-full w-2/3 select-none"
        >
          <g fill="none" stroke="rgba(223,200,138,0.18)" strokeWidth="1">
            <circle cx="330" cy="40" r="120" />
            <circle cx="400" cy="170" r="150" stroke="rgba(223,200,138,0.1)" />
            <circle cx="300" cy="100" r="70" strokeDasharray="1.5 8" strokeLinecap="round" strokeWidth="1.5" />
          </g>
        </svg>
        <div className="relative">
          <p className="text-xs font-medium tracking-wide text-white/55 first-letter:uppercase">
            {TODAY_FORMAT.format(now)}
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-[28px]">
            {greeting(now)}, Yönetici
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-white/65">
            Panelde yaptığınız her değişiklik öğrenci uygulamasına anında yansır.
          </p>
        </div>
      </section>

      {/* Kayıt sayıları: tek şerit, ince çizgilerle ayrılmış dört hücre */}
      <section
        aria-label="Kayıt sayıları"
        className="grid grid-cols-2 overflow-hidden rounded-2xl border border-slate-200 bg-white xl:grid-cols-4"
      >
        {CARDS.map((card, index) => {
          const Icon = card.icon
          const count = counts[card.countKey]
          return (
            <Link
              key={card.to}
              to={card.to}
              className={[
                'group relative flex flex-col gap-4 p-5 transition hover:bg-slate-50 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-secondary',
                index % 2 === 1 ? 'border-l border-slate-200' : '',
                index >= 2 ? 'border-t border-slate-200 xl:border-t-0' : '',
                index === 2 ? 'xl:border-l' : '',
              ].join(' ')}
            >
              <div className="flex items-center justify-between">
                <Icon aria-hidden="true" size={19} className="text-slate-400" />
                <ArrowUpRight
                  aria-hidden="true"
                  size={16}
                  className="text-slate-300 transition group-hover:text-primary"
                />
              </div>
              <div>
                <p className="text-[32px] leading-none font-bold tracking-tight text-primary tabular-nums">
                  {count === null ? '—' : count}
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-800">{card.title}</p>
                <p className="mt-0.5 text-xs text-slate-500">{card.note}</p>
              </div>
            </Link>
          )
        })}
      </section>

      {/* Son güncellemeler: düz liste, durum noktası ve ok */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-baseline justify-between px-5 pt-5 pb-3">
          <h2 className="text-base font-semibold text-primary">Son güncellemeler</h2>
          <p className="hidden text-xs text-slate-500 sm:block">Belgelerin son düzenlenme zamanı</p>
        </div>
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {STATUS_ROWS.map((row) => {
            const label = stamps[row.id]
            return (
              <li key={row.id}>
                <Link
                  to={row.to}
                  className="group flex items-center gap-3 px-5 py-3.5 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-secondary"
                >
                  <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${stampTone(label)}`} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{row.label}</span>
                  <span className="text-sm text-slate-500 tabular-nums">{label === null ? '—' : label}</span>
                  <span className="sr-only">Düzenle</span>
                  <ChevronRight
                    aria-hidden="true"
                    size={16}
                    className="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-primary"
                  />
                </Link>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
