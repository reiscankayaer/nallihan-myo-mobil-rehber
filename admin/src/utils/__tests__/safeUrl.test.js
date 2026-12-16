import { describe, expect, it } from 'vitest'
import { isHttpUrl, isImageSource } from '../../../../mobile/src/shared/utils/safeUrl.js'

describe('safeUrl', () => {
  it('http ve https bağlantılarını kabul eder', () => {
    expect(isHttpUrl('https://nallihan.example/foto.jpg')).toBe(true)
    expect(isHttpUrl(' http://ornek.com ')).toBe(true)
  })

  it('güvensiz, boş ve metin olmayan değerleri reddeder', () => {
    for (const value of [undefined, null, 42, {}, '', '   ', 'javascript:alert(1)', 'file:///etc/passwd', 'ornek.com', 'https://']) {
      expect(isHttpUrl(value)).toBe(false)
      expect(isImageSource(value)).toBe(false)
    }
  })

  it('görsel kaynağı olarak data:image/ değerini de kabul eder', () => {
    expect(isImageSource('data:image/png;base64,AAAA')).toBe(true)
    expect(isImageSource('https://ornek.com/a.png')).toBe(true)
    expect(isImageSource('data:text/html,<b>x</b>')).toBe(false)
    expect(isHttpUrl('data:image/png;base64,AAAA')).toBe(false)
  })
})
