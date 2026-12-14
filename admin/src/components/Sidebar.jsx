import {
  Building,
  Bus,
  CalendarDays,
  GraduationCap,
  LayoutDashboard,
  MapPin,
  Megaphone,
  Settings,
  Users,
  Utensils,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'

const ITEMS = [
  { to: '/', tourId: 'nav-dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/duyurular', tourId: 'nav-duyurular', label: 'Duyurular', icon: Megaphone },
  { to: '/yemekhane', tourId: 'nav-yemekhane', label: 'Yemekhane', icon: Utensils },
  { to: '/yurtlar', tourId: 'nav-yurtlar', label: 'Yurtlar ve Pansiyonlar', icon: Building },
  { to: '/ulasim', tourId: 'nav-ulasim', label: 'Ulaşım ve Fiyatlar', icon: Bus },
  { to: '/gezilecek-yerler', tourId: 'nav-gezilecek', label: 'Gezilecek Yerler', icon: MapPin },
  { to: '/bolumler', tourId: 'nav-bolumler', label: 'Bölümler', icon: GraduationCap },
  { to: '/akademik-takvim', tourId: 'nav-takvim', label: 'Akademik Takvim', icon: CalendarDays },
  { to: '/yonetim', tourId: 'nav-yonetim', label: 'Okul Yönetimi', icon: Users },
  { to: '/ayarlar', tourId: 'nav-ayarlar', label: 'Ayarlar', icon: Settings },
]

export default function Sidebar({ open, hiddenFromKeyboard, onNavigate }) {
  return (
    <aside
      id="panel-menu"
      inert={hiddenFromKeyboard ? true : undefined}
      className={[
        'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform',
        open ? 'translate-x-0' : '-translate-x-full',
        'md:translate-x-0',
      ].join(' ')}
    >
      <div className="flex items-center gap-3 border-b-2 border-secondary px-4 py-4">
        <img
          src="/ankara-logo.png"
          alt="Ankara Üniversitesi Logosu"
          className="h-14 w-14 shrink-0 rounded-full border-2 border-secondary/75 bg-white object-contain p-0.5 shadow-sm"
        />
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-secondary">
            Ankara Üniversitesi
          </p>
          <p className="truncate text-base font-bold text-primary">Nallıhan MYO</p>
          <p className="text-xs font-medium text-slate-500">Yönetim Paneli</p>
        </div>
      </div>

      <nav aria-label="Panel menüsü" className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
        {ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              data-tour={item.tourId}
              onClick={onNavigate}
              className={({ isActive }) =>
                [
                  'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium',
                  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary',
                  isActive ? 'bg-primary text-white' : 'text-slate-700 hover:bg-slate-100',
                ].join(' ')
              }
            >
              <Icon aria-hidden="true" size={18} />
              {item.label}
            </NavLink>
          )
        })}
      </nav>
    </aside>
  )
}
