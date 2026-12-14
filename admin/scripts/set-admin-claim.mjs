/* global process, console */
/*
================================================================================
KULLANIM:
  GOOGLE_APPLICATION_CREDENTIALS=/tam/yol/servis-hesabi.json \
    node scripts/set-admin-claim.mjs personel@ornek.com

NOTLAR:
  - Servis hesabı JSON dosyasını repo dışındaki güvenli bir klasörde tutun.
  - Script çalıştırıldıktan sonra claim'in aktif olması için yönetim panelinde
    çıkış yapıp yeniden giriş yapılması gerekir.
================================================================================
*/

import { applicationDefault, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

const email = (process.argv[2] || '').trim()

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error('Hata: GOOGLE_APPLICATION_CREDENTIALS ortam değişkeni tanımlı değil.')
  console.error('Örnek: GOOGLE_APPLICATION_CREDENTIALS=/yol/anahtar.json node scripts/set-admin-claim.mjs personel@ornek.com')
  process.exit(1)
}

if (!email || !email.includes('@')) {
  console.error('Hata: Geçerli bir e-posta adresi verin.')
  console.error('Kullanım: node scripts/set-admin-claim.mjs personel@ornek.com')
  process.exit(1)
}

initializeApp({ credential: applicationDefault() })

async function main() {
  const auth = getAuth()
  const user = await auth.getUserByEmail(email)
  const existingClaims = user.customClaims || {}
  await auth.setCustomUserClaims(user.uid, { ...existingClaims, admin: true })
  console.log(`Başarılı: ${email} (uid: ${user.uid}) kullanıcısına { admin: true } yetkisi atandı.`)
  console.log('Yetkinin geçerli olması için panelde çıkış yapıp yeniden giriş yapın.')
}

main().catch((err) => {
  console.error('Claim atanamadı:', err?.message || err)
  process.exit(1)
})
