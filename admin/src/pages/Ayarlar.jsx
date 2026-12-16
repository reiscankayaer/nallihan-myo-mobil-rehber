/*
MİMARİ AÇIKLAMA
Ayarlar, /ayarlar adresindedir. Sayfa tek bir ayar formudur; bu yüzden
ekleme penceresi kullanılmaz, iki kart her zaman açık durur. Üst kart settings/contact belgesini
yazar. Alanlar öğrenci işleri telefonu, santral, kurumsal e-posta,
adres, OBS linki ve Burdayım yoklama sistemi adresidir. Alt kart Firebase Authentication şifresini
değiştirir. En altta sürüm şeridi durur. Çıkış hâlâ üst çubuktadır.

GÜVENLİK NOTU
İletişim setDoc ile birleştirilir. Şifre Firestore'a yazılmaz.
Yeni şifreden önce mevcut şifre ile oturum tazelenir. Şifre state'te
durur ve başarıdan sonra silinir. Ham Firebase metni ekrana basılmaz.
OBS linki boş kalabilir. Doluysa yalnızca http veya https kabul edilir.
Yoklama adresi boş kalabilir. Doluysa yalnızca https kabul edilir, çünkü
telefon kamerası güvenli olmayan adreste açılmaz. Ayrıca yalnız
burdayimapp.vercel.app veya ankara.edu.tr alan adları kabul edilir; mobil
uygulama başka alan adını açmaz (utils/attendanceHost.js).

REAL-TIME VERİ YÖNETİMİ
settings/contact onSnapshot ile dinlenir. Personel yazmaya başlamadan
gelen kayıt forma oturur. Yazarken gelen görüntü taslağı silmez.
updatedAt, kayıt anındaki new Date() değeridir. Başarı yazısı dört
saniye durur.
*/
import { useEffect, useRef, useState } from 'react'
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth'
import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import PageHeader from '../components/PageHeader.jsx'
import StatusMessage from '../components/StatusMessage.jsx'
import { BTN_PRIMARY, CARD, FIELD, HINT, LABEL, TEXTAREA } from '../components/ui.js'
import { db } from '../firebase.js'
import { useAuth } from '../context/auth-state.js'
import { isAllowedAttendanceUrl } from '../utils/attendanceHost.js'

const DEFAULT_OBS = 'https://obs.ankara.edu.tr'
const DEFAULT_SHARE_URL = 'https://nallihan-myo-mobil-rehber-mobile.vercel.app'
const CONTACT_REF = doc(db, 'settings', 'contact')

function readText(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function emptyContact() {
  return {
    studentAffairsPhone: '',
    schoolPhone: '',
    schoolEmail: '',
    address: '',
    obsUrl: DEFAULT_OBS,
    appShareUrl: DEFAULT_SHARE_URL,
    yoklamaUrl: '',
  }
}

function contactFromDocument(data) {
  const form = emptyContact()
  if (!data) return form
  form.studentAffairsPhone = Object.prototype.hasOwnProperty.call(data, 'studentAffairsPhone')
    ? readText(data.studentAffairsPhone)
    : readText(data.phone) || readText(data.telefon) || readText(data.ogrenciIsleri)
  form.schoolPhone = readText(data.schoolPhone)
  form.schoolEmail = readText(data.schoolEmail)
  form.address = readText(data.address)
  form.obsUrl = Object.prototype.hasOwnProperty.call(data, 'obsUrl') ? readText(data.obsUrl) : DEFAULT_OBS
  form.appShareUrl = Object.prototype.hasOwnProperty.call(data, 'appShareUrl') ? readText(data.appShareUrl) : DEFAULT_SHARE_URL
  form.yoklamaUrl = readText(data.yoklamaUrl)
  return form
}

function httpUrl(value) {
  const trimmed = value.trim()
  if (!trimmed) return ''
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.toString()
  } catch {
    return null
  }
}

function writeError(code) {
  if (code === 'permission-denied') return 'Firestore yazmayı reddetti. Kural, bu oturuma izin vermiyor.'
  if (code === 'unavailable') return 'Bağlantı kurulamadı. Yeniden deneyin.'
  return 'Kayıt tamamlanamadı.'
}

function passwordError(code) {
  if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') return 'Mevcut şifre hatalı.'
  if (code === 'auth/weak-password') return 'Yeni şifre en az 6 karakter olmalıdır.'
  if (code === 'auth/too-many-requests') return 'Çok fazla deneme yapıldı. Bir süre sonra yeniden deneyin.'
  if (code === 'auth/requires-recent-login') return 'Oturum tazelenemedi. Çıkış yapıp yeniden girin.'
  return 'Şifre güncellenemedi.'
}

export default function Ayarlar() {
  const { currentUser } = useAuth()
  const [contact, setContact] = useState(emptyContact)
  const [contactError, setContactError] = useState('')
  const [contactNotice, setContactNotice] = useState('')
  const [contactSaving, setContactSaving] = useState(false)
  const dirtyRef = useRef(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [nextPassword, setNextPassword] = useState('')
  const [repeatPassword, setRepeatPassword] = useState('')
  const [passwordErrorText, setPasswordErrorText] = useState('')
  const [passwordNotice, setPasswordNotice] = useState('')
  const [passwordSaving, setPasswordSaving] = useState(false)
  const usesPassword = currentUser?.providerData?.some((item) => item.providerId === 'password')

  useEffect(() => {
    const unsubscribe = onSnapshot(
      CONTACT_REF,
      (snapshot) => {
        if (dirtyRef.current) return
        setContact(contactFromDocument(snapshot.exists() ? snapshot.data() : null))
        setContactError('')
      },
      () => setContactError('İletişim kaydı okunamadı.'),
    )
    return unsubscribe
  }, [])

  useEffect(() => {
    if (!contactNotice && !passwordNotice) return undefined
    const timer = window.setTimeout(() => {
      setContactNotice('')
      setPasswordNotice('')
    }, 4000)
    return () => window.clearTimeout(timer)
  }, [contactNotice, passwordNotice])

  function setContactField(key, value) {
    dirtyRef.current = true
    setContactError('')
    setContact((current) => ({ ...current, [key]: value }))
  }

  async function handleContact(event) {
    event.preventDefault()
    const studentAffairsPhone = contact.studentAffairsPhone.trim().slice(0, 40)
    const schoolPhone = contact.schoolPhone.trim().slice(0, 40)
    const schoolEmail = contact.schoolEmail.trim().slice(0, 160)
    const address = contact.address.trim().slice(0, 240)
    const obsUrl = httpUrl(contact.obsUrl)
    const appShareUrl = httpUrl(contact.appShareUrl)
    const yoklamaUrl = httpUrl(contact.yoklamaUrl)
    if (schoolEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(schoolEmail)) {
      setContactError('Kurumsal e-posta boş kalabilir. Doluysa geçerli bir adres olmalıdır.')
      return
    }
    if (obsUrl === null) {
      setContactError('OBS linki boş kalabilir. Doluysa http veya https adresi olmalıdır.')
      return
    }
    if (appShareUrl === null) {
      setContactError('Paylaşım linki http veya https ile başlamalıdır.')
      return
    }
    if (yoklamaUrl === null || (yoklamaUrl && !yoklamaUrl.startsWith('https://'))) {
      setContactError('Yoklama adresi boş kalabilir. Doluysa https ile başlamalıdır.')
      return
    }
    if (yoklamaUrl && !isAllowedAttendanceUrl(yoklamaUrl)) {
      setContactError('Yoklama adresi yalnızca burdayimapp.vercel.app veya ankara.edu.tr alan adlarında olabilir.')
      return
    }
    setContactSaving(true)
    try {
      await setDoc(
        CONTACT_REF,
        {
          studentAffairsPhone,
          schoolPhone,
          schoolEmail,
          address,
          obsUrl: obsUrl || DEFAULT_OBS,
          appShareUrl: appShareUrl || DEFAULT_SHARE_URL,
          yoklamaUrl,
          updatedAt: new Date(),
        },
        { merge: true },
      )
      dirtyRef.current = false
      setContactNotice('Başarıyla Güncellendi')
      setContactError('')
    } catch (error) {
      setContactError(writeError(error?.code))
    } finally {
      setContactSaving(false)
    }
  }

  async function handlePassword(event) {
    event.preventDefault()
    setPasswordErrorText('')
    setPasswordNotice('')
    if (!currentUser?.email || !usesPassword) {
      setPasswordErrorText('Bu hesapta e-posta şifresi yok.')
      return
    }
    if (nextPassword.length < 6) {
      setPasswordErrorText('Yeni şifre en az 6 karakter olmalıdır.')
      return
    }
    if (nextPassword !== repeatPassword) {
      setPasswordErrorText('Yeni şifre tekrarı eşleşmiyor.')
      return
    }
    if (nextPassword === currentPassword) {
      setPasswordErrorText('Yeni şifre mevcut şifreden farklı olmalıdır.')
      return
    }
    setPasswordSaving(true)
    try {
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword)
      await reauthenticateWithCredential(currentUser, credential)
      await updatePassword(currentUser, nextPassword)
      setCurrentPassword('')
      setNextPassword('')
      setRepeatPassword('')
      setPasswordNotice('Başarıyla Güncellendi')
    } catch (error) {
      setPasswordErrorText(passwordError(error?.code))
    } finally {
      setPasswordSaving(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <PageHeader title="Ayarlar" description="Mobil uygulamada görünen iletişim bilgileri, bağlantılar ve yönetici şifresi." />

      <section className={`${CARD} p-5`}>
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-base font-semibold text-primary">Okul ve öğrenci işleri iletişim bilgileri</h2>
          <p className="mt-0.5 text-sm text-slate-600">Kaydedince mobil uygulamadaki iletişim ve kısayol ekranlarına yansır.</p>
        </div>
        <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={handleContact}>
          <label className={LABEL}>
            Öğrenci İşleri Telefonu
            <input
              className={FIELD}
              inputMode="tel"
              autoComplete="tel"
              value={contact.studentAffairsPhone}
              maxLength={40}
              onChange={(event) => setContactField('studentAffairsPhone', event.target.value)}
            />
          </label>
          <label className={LABEL}>
            Okul Santral Telefonu
            <input
              className={FIELD}
              inputMode="tel"
              autoComplete="tel"
              placeholder="0312 785 60 60"
              value={contact.schoolPhone}
              maxLength={40}
              onChange={(event) => setContactField('schoolPhone', event.target.value)}
            />
          </label>
          <label className={`${LABEL} sm:col-span-2`}>
            Kurumsal E-posta
            <input
              className={FIELD}
              type="email"
              autoComplete="email"
              placeholder="nmyo@ankara.edu.tr"
              value={contact.schoolEmail}
              maxLength={160}
              onChange={(event) => setContactField('schoolEmail', event.target.value)}
            />
          </label>
          <label className={`${LABEL} sm:col-span-2`}>
            Okul Adresi
            <textarea
              className={`${TEXTAREA} min-h-24`}
              value={contact.address}
              maxLength={240}
              onChange={(event) => setContactField('address', event.target.value)}
            />
          </label>
          <label className={LABEL}>
            Hızlı Kısayol Resmi Site Linki
            <input
              className={FIELD}
              type="url"
              inputMode="url"
              value={contact.obsUrl}
              maxLength={300}
              onChange={(event) => setContactField('obsUrl', event.target.value)}
            />
          </label>
          <label className={LABEL}>
            Uygulama Paylaşım Linki (Arkadaşınla Paylaş)
            <input
              className={FIELD}
              type="url"
              inputMode="url"
              placeholder="https://nallihan-myo-mobil-rehber-mobile.vercel.app"
              value={contact.appShareUrl}
              maxLength={300}
              onChange={(event) => setContactField('appShareUrl', event.target.value)}
            />
          </label>
          <label className={`${LABEL} sm:col-span-2`}>
            Yoklama Sistemi Adresi (BurdayımAPP)
            <input
              className={FIELD}
              type="url"
              inputMode="url"
              placeholder="https://"
              value={contact.yoklamaUrl}
              maxLength={300}
              onChange={(event) => setContactField('yoklamaUrl', event.target.value)}
            />
            <span className={HINT}>
              Telefonunda BurdayımAPP yüklü olmayanlara ve web sürümünde bu adres açılır. Yalnızca burdayimapp.vercel.app veya ankara.edu.tr alan adları kabul edilir. Boşsa uygulamanın varsayılan yoklama adresi açılır.
            </span>
          </label>
          <div className="flex flex-col gap-3 sm:col-span-2">
            <StatusMessage tone="error">{contactError}</StatusMessage>
            <StatusMessage tone="success">{contactNotice}</StatusMessage>
            <button type="submit" disabled={contactSaving} className={`${BTN_PRIMARY} sm:self-end`}>
              {contactSaving ? 'Kaydediliyor' : 'İletişim bilgilerini kaydet'}
            </button>
          </div>
        </form>
      </section>

      <section className={`${CARD} p-5`}>
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-base font-semibold text-primary">Yönetici şifresini değiştir</h2>
          <p className="mt-0.5 text-sm text-slate-600">Yeni şifre en az 6 karakter olmalı ve mevcut şifreden farklı olmalıdır.</p>
        </div>
        <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={handlePassword}>
          <label className={`${LABEL} sm:col-span-2`}>
            Mevcut Şifre
            <input
              className={FIELD}
              type="password"
              name="current-password"
              autoComplete="current-password"
              value={currentPassword}
              required
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </label>
          <label className={LABEL}>
            Yeni Şifre
            <input
              className={FIELD}
              type="password"
              name="new-password"
              autoComplete="new-password"
              value={nextPassword}
              required
              minLength={6}
              onChange={(event) => setNextPassword(event.target.value)}
            />
          </label>
          <label className={LABEL}>
            Yeni Şifre (Tekrar)
            <input
              className={FIELD}
              type="password"
              name="repeat-password"
              autoComplete="new-password"
              value={repeatPassword}
              required
              minLength={6}
              onChange={(event) => setRepeatPassword(event.target.value)}
            />
          </label>
          <div className="flex flex-col gap-3 sm:col-span-2">
            <StatusMessage tone="error">{passwordErrorText}</StatusMessage>
            <StatusMessage tone="success">{passwordNotice}</StatusMessage>
            <button type="submit" disabled={passwordSaving} className={`${BTN_PRIMARY} sm:self-end`}>
              {passwordSaving ? 'Kaydediliyor' : 'Şifreyi güncelle'}
            </button>
          </div>
        </form>
      </section>

      <p className="text-center text-xs text-slate-500">Nallıhan MYO Yönetim Paneli v1.0.0</p>
    </div>
  )
}
