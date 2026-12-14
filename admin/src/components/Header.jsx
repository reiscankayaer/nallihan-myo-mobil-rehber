import { useState } from 'react'
import { signOut } from 'firebase/auth'
import { HelpCircle, Menu } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { auth } from '../firebase.js'

const STAFF_LABEL = 'Okul Yönetimi'

export default function Header({ menuOpen, onOpenMenu, onStartTour }) {
  const navigate = useNavigate()
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSignOut() {
    setNotice('')
    setBusy(true)
    try {
      await signOut(auth)
      navigate('/login', { replace: true })
    } catch {
      setNotice('Çıkış tamamlanamadı. Yeniden deneyin.')
      setBusy(false)
    }
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm">
      <button
        type="button"
        className="inline-flex h-11 w-11 items-center justify-center rounded-md text-primary hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary md:hidden"
        aria-label="Menüyü aç"
        aria-controls="panel-menu"
        aria-expanded={menuOpen}
        onClick={onOpenMenu}
      >
        <Menu aria-hidden="true" size={22} />
      </button>

      <p className="hidden text-sm font-medium text-slate-600 md:block">
        Nallıhan MYO yönetim paneli
      </p>

      <div className="ml-auto flex items-center gap-2.5">
        <button
          type="button"
          data-tour="header-tour"
          onClick={onStartTour}
          className="inline-flex h-10 items-center gap-1.5 rounded-md border border-secondary/80 bg-secondary/10 px-3 text-xs font-semibold text-primary hover:bg-secondary/20"
        >
          <HelpCircle size={15} />
          <span className="hidden sm:inline">Rehber Turu</span>
        </button>

        <div className="hidden text-right sm:block">
          <p className="text-sm font-semibold text-primary">{STAFF_LABEL}</p>
          {notice ? (
            <p className="max-w-56 text-xs text-slate-600" role="status">
              {notice}
            </p>
          ) : null}
        </div>

        <button
          type="button"
          className="h-10 rounded-md border border-primary px-3 text-sm font-semibold text-primary hover:bg-primary hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:opacity-60"
          disabled={busy}
          onClick={handleSignOut}
        >
          Çıkış Yap
        </button>
      </div>
    </header>
  )
}
