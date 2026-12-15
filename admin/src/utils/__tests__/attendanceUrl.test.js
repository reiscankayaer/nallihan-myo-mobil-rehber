import { describe, expect, it } from 'vitest'
import { attendanceScanUrl } from '../../../../mobile/src/shared/utils/attendanceUrl.js'

describe('attendanceUrl', () => {
  it('sistem adresinden QR okutma sayfasını üretir', () => {
    expect(attendanceScanUrl(' https://Yoklama.ankara.edu.tr/giris?x=1 ')).toBe('https://yoklama.ankara.edu.tr/ogrenci/okut')
    expect(attendanceScanUrl('https://yoklama.ankara.edu.tr')).toBe('https://yoklama.ankara.edu.tr/ogrenci/okut')
  })
  it('boş, bozuk ve güvensiz adresi reddeder', () => {
    for (const value of [undefined, '', 'yoklama', 'javascript:alert(1)', 'https://a@kotu.com', 'http://yoklama.ankara.edu.tr']) {
      expect(attendanceScanUrl(value)).toBe('')
    }
  })
})
