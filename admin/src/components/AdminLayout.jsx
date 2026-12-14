import { useCallback, useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import AdminTour, { hasSeenAdminTour } from './AdminTour.jsx'
import Header from './Header.jsx'
import Sidebar from './Sidebar.jsx'

export default function AdminLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [tourOpen, setTourOpen] = useState(() => !hasSeenAdminTour())
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia('(min-width: 768px)').matches,
  )

  useEffect(() => {
    const query = window.matchMedia('(min-width: 768px)')
    const onChange = (event) => setIsDesktop(event.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const handleEnsureMenu = useCallback(
    (wantOpen) => {
      if (!isDesktop) setMenuOpen(wantOpen)
    },
    [isDesktop],
  )

  const hiddenFromKeyboard = !isDesktop && !menuOpen

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {menuOpen ? (
        <button
          type="button"
          aria-label="Menüyü kapat"
          className="fixed inset-0 z-30 bg-slate-900/40 md:hidden"
          onClick={() => setMenuOpen(false)}
        />
      ) : null}

      <Sidebar
        hiddenFromKeyboard={hiddenFromKeyboard}
        open={menuOpen}
        onNavigate={() => setMenuOpen(false)}
      />

      <div className="relative min-h-screen md:pl-64">
        {/* Sayfa ortası büyük ve belirgin Ankara Üniversitesi filigranı */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center select-none md:pl-64"
        >
          <img
            src="/ankara-logo.png"
            alt=""
            className="h-[22rem] w-[22rem] object-contain opacity-[0.13] mix-blend-multiply md:h-[32rem] md:w-[32rem]"
          />
        </div>

        <Header
          menuOpen={menuOpen}
          onOpenMenu={() => setMenuOpen(true)}
          onStartTour={() => setTourOpen(true)}
        />

        <main className="relative z-0 p-4 md:p-6">
          <Outlet />
        </main>
      </div>

      <AdminTour
        open={tourOpen}
        onClose={() => setTourOpen(false)}
        onEnsureMenu={handleEnsureMenu}
      />
    </div>
  )
}
