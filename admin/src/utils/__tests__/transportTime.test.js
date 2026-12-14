import { describe, expect, it } from 'vitest'
import { findNextDeparture, formatDiff } from '../../../../mobile/src/shared/utils/transportTime.js'

describe('transportTime', () => {
  it('dakika farkını okunabilir Türkçe süreye çevirir', () => {
    expect(formatDiff(45)).toBe('45 dk')
    expect(formatDiff(60)).toBe('1 saat')
    expect(formatDiff(135)).toBe('2 sa 15 dk')
  })

  it('gün içindeki sıradaki en yakın kalkış saatini ve kalan süreyi bulur', () => {
    const now = new Date(2026, 11, 15, 9, 10)
    const result = findNextDeparture('07:00, 09:30, 14:00, 17:30', now)
    expect(result).toEqual({
      timeLabel: '09:30',
      remainingText: '20 dk sonra',
      isTomorrow: false,
    })
  })

  it('nokta ayracıyla ve sırasız yazılmış saatleri doğru sıralar', () => {
    const now = new Date(2026, 11, 15, 11, 0)
    const result = findNextDeparture('17.30 - 07.15 - 12.30', now)
    expect(result).toEqual({
      timeLabel: '12:30',
      remainingText: '1 sa 30 dk sonra',
      isTomorrow: false,
    })
  })

  it('bugünkü tüm seferler geçtiyse yarının ilk seferini döndürür', () => {
    const now = new Date(2026, 11, 15, 21, 0)
    const result = findNextDeparture('06:45, 10:00, 18:30', now)
    expect(result).toEqual({
      timeLabel: '06:45',
      remainingText: 'Yarın ilk sefer',
      isTomorrow: true,
    })
  })

  it('boş veya saat içermeyen metinlerde null döndürür', () => {
    const now = new Date(2026, 11, 15, 10, 0)
    expect(findNextDeparture('', now)).toBeNull()
    expect(findNextDeparture('Hafta sonu sefer yok', now)).toBeNull()
  })
})
