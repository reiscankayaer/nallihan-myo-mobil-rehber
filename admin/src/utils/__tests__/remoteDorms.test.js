import { describe, expect, it } from 'vitest'
import { mapRemoteDorm, phoneToTel, pickRemoteDorms } from '../../../../mobile/src/shared/utils/remoteDorms.js'

const catalog = [{ id: 'hafiz-mustafa-sumer', name: 'Hafız Mustafa Sümer Erkek KYK Yurdu' }]

describe('remoteDorms', () => {
  it('cinsiyeti olmayan veya taslak kaydı almaz', () => {
    expect(mapRemoteDorm('a', { name: 'X Yurdu' })).toBeNull()
    expect(mapRemoteDorm('a', { name: 'X Yurdu', gender: 'Kız', status: 'Taslak' })).toBeNull()
  })

  it('kaydı karta çevirir; yalnız güvenli fotoğrafları alır', () => {
    const dorm = mapRemoteDorm('yeni', {
      name: 'Yeni Kız Yurdu',
      gender: 'Kız',
      type: 'Özel Yurt',
      phone: '0312 785 12 50',
      features: 'Wi-Fi, Yemekhane',
      photos: ['data:image/jpeg;base64,AAA', 'javascript:alert(1)', 'http://x.com/a.jpg', 'https://x.com/b.jpg'],
    })
    expect(dorm.type).toBe('remote_female')
    expect(dorm.phoneTel).toBe('+903127851250')
    expect(dorm.features.map((f) => f.label)).toEqual(['Wi-Fi', 'Yemekhane'])
    expect(dorm.photos.map((p) => p.url)).toEqual(['data:image/jpeg;base64,AAA', 'https://x.com/b.jpg'])
  })

  it('katalogda olan yurdu (kimlik veya ad) tekrar eklemez', () => {
    const docs = [
      { id: 'hafiz-mustafa-sumer', data: { name: 'Başka ad', gender: 'Erkek' } },
      { id: 'kopya', data: { name: 'Hafız Mustafa Sümer Erkek KYK Yurdu', gender: 'Erkek' } },
      { id: 'yeni', data: { name: 'Yeni Erkek Pansiyonu', gender: 'Erkek' } },
    ]
    expect(pickRemoteDorms(docs, catalog).map((d) => d.sourceId)).toEqual(['yeni'])
  })

  it('telefonu tel: biçimine çevirir', () => {
    expect(phoneToTel('05321234567')).toBe('+905321234567')
    expect(phoneToTel('123')).toBeNull()
  })
})
