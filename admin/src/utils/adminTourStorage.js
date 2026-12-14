const STORAGE_KEY = 'nmyo_admin_tour_seen'

export function hasSeenAdminTour() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export function markAdminTourSeen() {
  try {
    window.localStorage.setItem(STORAGE_KEY, 'true')
    return true
  } catch {
    return false
  }
}
