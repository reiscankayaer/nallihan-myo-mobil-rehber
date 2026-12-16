import { describe, expect, it } from 'vitest'
import { isAllowedAttendanceHost, isAllowedAttendanceUrl } from '../attendanceHost.js'
import {
  attendanceBaseUrl,
  isAllowedAttendanceHost as mobileIsAllowedHost,
} from '../../../../mobile/src/shared/utils/attendanceUrl.js'

// Panel ve mobil kopyası aynı listeden geçirilir; kural birinde değişirse test kırılır
const HOSTS = [
  ['burdayimapp.vercel.app', true],
  ['BurdayimApp.Vercel.App', true],
  ['ankara.edu.tr', true],
  ['yoklama.ankara.edu.tr', true],
  ['yoklama.ankara.edu.tr:8443', true],
  ['evil.example', false],
  ['burdayimapp.vercel.app.evil.example', false],
  ['ankara.edu.tr.evil.example', false],
  ['xankara.edu.tr', false],
  ['vercel.app', false],
  ['', false],
]

const URLS = [
  ['https://burdayimapp.vercel.app', true],
  ['https://burdayimapp.vercel.app/giris?x=1', true],
  [' https://Yoklama.Ankara.edu.tr/ ', true],
  ['https://ankara.edu.tr:8443/a', true],
  ['https://evil.example', false],
  ['https://burdayimapp.vercel.app.evil.example', false],
  ['https://ankara.edu.tr.evil.example/', false],
  ['https://xankara.edu.tr', false],
  ['https://a@kotu.com', false],
  ['https://kullanici@yoklama.ankara.edu.tr', false],
  ['http://yoklama.ankara.edu.tr', false],
  ['javascript:alert(1)', false],
  ['yoklama.ankara.edu.tr', false],
  ['', false],
]

describe('attendanceHost (panel)', () => {
  it.each(HOSTS)('alan adı %s -> %s, mobil ile aynı', (host, expected) => {
    expect(isAllowedAttendanceHost(host)).toBe(expected)
    expect(mobileIsAllowedHost(host)).toBe(expected)
  })
  it.each(URLS)('adres %s -> %s, mobil ile aynı', (value, expected) => {
    expect(isAllowedAttendanceUrl(value)).toBe(expected)
    expect(attendanceBaseUrl(value) !== '').toBe(expected)
  })
})
