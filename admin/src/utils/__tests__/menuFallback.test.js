import { describe, expect, it } from 'vitest'
import { monthKeyOf, pickMenu } from '../../../../mobile/src/shared/utils/menuFallback.js'

const fallback = { monthKey: '2026-12', monthLabel: 'Aralık 2026', days: { '2026-12-01': {} } }
const remote = { monthLabel: 'Ocak 2027', days: { '2027-01-04': {} } }

describe('menuFallback', () => {
  it('ay anahtarını yerel tarihten üretir', () => {
    expect(monthKeyOf(new Date(2027, 0, 1))).toBe('2027-01')
    expect(monthKeyOf(new Date(2026, 11, 31, 23, 59))).toBe('2026-12')
  })
  it('uzak menü varsa her zaman onu seçer', () => {
    expect(pickMenu(remote, fallback, new Date(2027, 0, 5))).toBe(remote)
    expect(pickMenu(remote, fallback, new Date(2026, 11, 5))).toBe(remote)
  })
  it('yedek menüyü yalnız kendi ayında kullanır', () => {
    expect(pickMenu(null, fallback, new Date(2026, 11, 16))).toBe(fallback)
    expect(pickMenu({}, fallback, new Date(2026, 11, 31))).toBe(fallback)
    expect(pickMenu(null, fallback, new Date(2027, 0, 1))).toBeNull()
    expect(pickMenu(undefined, fallback, new Date(2026, 10, 30))).toBeNull()
  })
  it('yedek de yoksa null döner', () => {
    expect(pickMenu(null, null, new Date(2026, 11, 16))).toBeNull()
  })
})
