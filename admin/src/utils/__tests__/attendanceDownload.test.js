import { describe, expect, it } from 'vitest'
import { isAttendanceDownloadUrl } from '../../../../mobile/src/shared/utils/attendanceDownload.js'

describe('isAttendanceDownloadUrl', () => {
  it('izinli alan adındaki APK indirme adreslerini tanır', () => {
    for (const url of [
      'https://burdayimapp.vercel.app/api/app/apk',
      'https://burdayimapp.vercel.app/api/app/apk/',
      'https://BurdayimApp.vercel.app/api/app/apk?x=1',
      'https://burdayimapp.vercel.app/indir/burdayim-1.0.0-4.apk',
      'https://yoklama.ankara.edu.tr/indir/Uygulama.APK#son',
    ]) {
      expect(isAttendanceDownloadUrl(url)).toBe(true)
    }
  })
  it('normal sayfa gezinmelerine ve izinsiz alan adlarına dokunmaz', () => {
    for (const url of [
      'https://burdayimapp.vercel.app',
      'https://burdayimapp.vercel.app/',
      'https://burdayimapp.vercel.app/giris',
      'https://burdayimapp.vercel.app/ogrenci/okut',
      'https://burdayimapp.vercel.app/api/app/updates',
      'https://burdayimapp.vercel.app/api/app/apkx',
      'https://burdayimapp.vercel.app/sayfa?dosya=a.apk',
      'https://evil.example/api/app/apk',
      'https://evil.example/x.apk',
      'http://burdayimapp.vercel.app/api/app/apk',
      'about:blank',
      '',
      undefined,
    ]) {
      expect(isAttendanceDownloadUrl(url)).toBe(false)
    }
  })
  it('çağıranın ek alan adını kabul eder', () => {
    expect(isAttendanceDownloadUrl('https://yoklama.okul.test/api/app/apk', ['yoklama.okul.test'])).toBe(true)
  })
})
