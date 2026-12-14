import { describe, expect, it } from 'vitest'
import { normalizeTurkish } from '../../../../mobile/src/shared/utils/turkishText.js'

describe('normalizeTurkish', () => {
  it('büyük ve küçük Türkçe karakterleri ASCII karşılığına indirger', () => {
    expect(normalizeTurkish('İstanbul Iğdır Öğretim Şubesi Çayırhan')).toBe(
      'istanbul igdir ogretim subesi cayirhan',
    )
  })

  it('büyük İ ve I ayrımını bozmadan küçültür', () => {
    expect(normalizeTurkish('BİLGİSAYAR PROGRAMCILIĞI')).toBe('bilgisayar programciligi')
    expect(normalizeTurkish('NALLIHAN YÜKSEKOKULU')).toBe('nallihan yuksekokulu')
  })

  it('baştaki/sondaki boşlukları temizler ve null/undefined değerlerde çökmez', () => {
    expect(normalizeTurkish('  Ümit Özcan  ')).toBe('umit ozcan')
    expect(normalizeTurkish(null)).toBe('')
    expect(normalizeTurkish(undefined)).toBe('')
  })

  it('karmaşık bölüm/isim aramasında eşleşme üretir', () => {
    const haystack = normalizeTurkish('Dr. Öğr. Üyesi Çağrı Şahin — Siber Güvenlik')
    expect(haystack.includes(normalizeTurkish('cagri sahin'))).toBe(true)
    expect(haystack.includes(normalizeTurkish('SİBER GÜVENLİK'))).toBe(true)
  })
})
