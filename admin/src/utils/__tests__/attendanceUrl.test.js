import { describe, expect, it } from 'vitest'
import {
  attendanceBaseUrl,
  attendanceHost,
  attendanceScanUrl,
  isAllowedAttendanceHost,
} from '../../../../mobile/src/shared/utils/attendanceUrl.js'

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
  it('izinli alan adlarını kabul eder', () => {
    expect(attendanceBaseUrl('https://burdayimapp.vercel.app/giris')).toBe('https://burdayimapp.vercel.app')
    expect(attendanceBaseUrl('https://ankara.edu.tr')).toBe('https://ankara.edu.tr')
    expect(attendanceBaseUrl('https://Yoklama.Ankara.edu.tr:8443/x')).toBe('https://yoklama.ankara.edu.tr:8443')
  })
  it('izin listesi dışındaki ve benzer görünen alan adlarını reddeder', () => {
    for (const value of [
      'https://evil.example',
      'https://burdayimapp.vercel.app.evil.example',
      'https://ankara.edu.tr.evil.example',
      'https://xankara.edu.tr',
      'https://burdayimapp-vercel.app',
    ]) {
      expect(attendanceBaseUrl(value)).toBe('')
      expect(attendanceScanUrl(value)).toBe('')
    }
  })
  it('çağıranın verdiği ek alan adlarına izin verir', () => {
    const extra = [attendanceHost('https://Yoklama.Example.com/giris')]
    expect(extra).toEqual(['yoklama.example.com'])
    expect(attendanceBaseUrl('https://yoklama.example.com/a', extra)).toBe('https://yoklama.example.com')
    expect(attendanceBaseUrl('https://evil.yoklama.example.com', extra)).toBe('')
    expect(attendanceBaseUrl('https://yoklama.example.com')).toBe('')
    expect(isAllowedAttendanceHost('yoklama.example.com:444', ['yoklama.example.com'])).toBe(true)
    expect(isAllowedAttendanceHost('kotu.com', ['', null, undefined])).toBe(false)
    expect(isAllowedAttendanceHost('', [''])).toBe(false)
  })
})
