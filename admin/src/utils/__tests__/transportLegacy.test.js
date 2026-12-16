import { describe, expect, it } from 'vitest'
import { isWeekend, pickLineRecord } from '../../../../mobile/src/shared/utils/transportLegacy.js'

// 2026-12-16 Çarşamba, 2026-12-19 Cumartesi, 2026-12-20 Pazar
const WEDNESDAY = new Date(2026, 11, 16, 10, 0)
const SATURDAY = new Date(2026, 11, 19, 10, 0)
const SUNDAY = new Date(2026, 11, 20, 10, 0)

const LEGACY = {
  studentPrice: '20 TL',
  civilPrice: '40 TL',
  nallihanDeparture: '13.00',
  ankaraDeparture: '12.00',
  estimatedDuration: '2 saat',
  updatedAtMs: 1,
}

const PANEL = {
  weekdayFromNallihan: '09:30, 18:00',
  weekdayToNallihan: '06:30, 15:00',
  weekendFromNallihan: '10:00',
  weekendToNallihan: '16:00',
  studentPrice: '25 TL',
  civilPrice: '50 TL',
  isVisible: true,
  updatedAtMs: 2,
}

describe('transportLegacy', () => {
  it('hafta sonunu Cumartesi ve Pazar olarak tanır', () => {
    expect(isWeekend(WEDNESDAY)).toBe(false)
    expect(isWeekend(SATURDAY)).toBe(true)
    expect(isWeekend(SUNDAY)).toBe(true)
  })

  it('panel belgesi varsa onu hafta içi saatleriyle kullanır', () => {
    const record = pickLineRecord({ ego677: LEGACY, 'ankara-ego-677': PANEL }, 'ego677', WEDNESDAY)
    expect(record).toEqual({
      studentPrice: '25 TL',
      civilPrice: '50 TL',
      nallihanDeparture: '09:30, 18:00',
      ankaraDeparture: '06:30, 15:00',
      // Panel formunda süre alanı yok; süre eski belgeden tamamlanır
      estimatedDuration: '2 saat',
      updatedAtMs: 2,
    })
  })

  it('hafta sonu hafta sonu alanlarını seçer', () => {
    const record = pickLineRecord({ 'ankara-ego-677': PANEL }, 'ego677', SUNDAY)
    expect(record.nallihanDeparture).toBe('10:00')
    expect(record.ankaraDeparture).toBe('16:00')
  })

  it('hafta sonu alanı boşsa hafta içi saatlerine düşer', () => {
    const panel = { ...PANEL, weekendFromNallihan: '', weekendToNallihan: '  ' }
    const record = pickLineRecord({ 'ankara-ego-677': panel }, 'ego677', SATURDAY)
    expect(record.nallihanDeparture).toBe('09:30, 18:00')
    expect(record.ankaraDeparture).toBe('06:30, 15:00')
  })

  it('panelde boş ücret ve süre eski belgeden tamamlanır, saatler panelden gelir', () => {
    const docs = {
      ego677: LEGACY,
      'ankara-ego-677': { ...PANEL, studentPrice: '', civilPrice: '' },
    }
    const record = pickLineRecord(docs, 'ego677', WEDNESDAY)
    expect(record.studentPrice).toBe('20 TL')
    expect(record.civilPrice).toBe('40 TL')
    expect(record.estimatedDuration).toBe('2 saat')
    expect(record.nallihanDeparture).toBe('09:30, 18:00')
    expect(record.ankaraDeparture).toBe('06:30, 15:00')
  })

  it('panelde ücret yazılıysa eski belgedeki ücret kullanılmaz', () => {
    const docs = { ego677: LEGACY, 'ankara-ego-677': PANEL }
    const record = pickLineRecord(docs, 'ego677', WEDNESDAY)
    expect(record.studentPrice).toBe('25 TL')
    expect(record.civilPrice).toBe('50 TL')
  })

  it('panel belgesi gizliyse eski belgeyi kullanır', () => {
    const docs = { ego677: LEGACY, 'ankara-ego-677': { ...PANEL, isVisible: false } }
    expect(pickLineRecord(docs, 'ego677', WEDNESDAY)).toBe(LEGACY)
  })

  it('panel belgesi yoksa eski belgeyi kullanır', () => {
    expect(pickLineRecord({ ego677: LEGACY }, 'ego677', WEDNESDAY)).toBe(LEGACY)
  })

  it('iki belge de yoksa null döner', () => {
    expect(pickLineRecord({}, 'ego677', WEDNESDAY)).toBeNull()
    expect(pickLineRecord(null, 'ego677', WEDNESDAY)).toBeNull()
  })

  it('ÖTA 577-3 her zaman eski belgeden okunur', () => {
    const ota = { ...LEGACY, nallihanDeparture: '07:00' }
    expect(pickLineRecord({ ota577: ota, 'ankara-ego-677': PANEL }, 'ota577', WEDNESDAY)).toBe(ota)
  })
})
