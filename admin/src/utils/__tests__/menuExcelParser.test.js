import { describe, expect, it } from 'vitest'
import {
  formatMonthLabel,
  mergeMonthlyDays,
  parseExcelDateCell,
  parseItemAndKcal,
  parseTotalKcal,
} from '../menuExcelParser.js'

describe('menuExcelParser', () => {
  it('ISO tarih metnini YYYY-MM-DD biçiminde korur', () => {
    expect(parseExcelDateCell('2026-12-15')).toBe('2026-12-15')
  })

  it('Türkçe GG.AA.YYYY ve GG/AA/YYYY tarihlerini çevirir', () => {
    expect(parseExcelDateCell('5.12.2026')).toBe('2026-12-05')
    expect(parseExcelDateCell('15/03/2026')).toBe('2026-03-15')
  })

  it('Excel seri tarih sayısını ve Date nesnesini çözer', () => {
    expect(parseExcelDateCell(46000)).toBe('2025-12-09')
    expect(parseExcelDateCell(new Date('2026-10-05T00:00:00Z'))).toBe('2026-10-05')
  })

  it('boş veya geçersiz tarihlerde null döndürür', () => {
    expect(parseExcelDateCell('')).toBeNull()
    expect(parseExcelDateCell(null)).toBeNull()
    expect(parseExcelDateCell('TARİH')).toBeNull()
  })

  it('yemek adı ve kalori bilgisini ayırıp Türkçe başlık düzenine çevirir', () => {
    expect(parseItemAndKcal('YAYLA ÇORBASI (168 kkal)')).toEqual({
      name: 'Yayla Çorbası',
      kcal: 168,
    })
    expect(parseItemAndKcal('İZMİR KÖFTE / PİLAV 320 KKAL')).toEqual({
      name: 'İzmir Köfte / Pilav',
      kcal: 320,
    })
  })

  it('kalorisiz yemek metnini ve toplam kalori hücresini çözer', () => {
    expect(parseItemAndKcal('MEVSİM SALATA')).toEqual({
      name: 'Mevsim Salata',
      kcal: null,
    })
    expect(parseTotalKcal('Toplam: 980 kkal')).toBe(980)
    expect(parseTotalKcal('')).toBeNull()
  })

  it('öğle ve akşam menülerini diğer öğünü ezmeden birleştirir ve ay etiketi üretir', () => {
    const existing = {
      '2026-12-15': { lunch: { items: [{ name: 'Çorba', kcal: 120 }], totalKcal: 120 }, dinner: null },
    }
    const dinnerMap = {
      '2026-12-15': { items: [{ name: 'Makarna', kcal: 300 }], totalKcal: 300 },
    }
    const merged = mergeMonthlyDays(existing, null, dinnerMap)
    expect(merged['2026-12-15'].lunch.items[0].name).toBe('Çorba')
    expect(merged['2026-12-15'].dinner.items[0].name).toBe('Makarna')
    expect(formatMonthLabel('2026-12')).toBe('Aralık 2026')
  })
})
