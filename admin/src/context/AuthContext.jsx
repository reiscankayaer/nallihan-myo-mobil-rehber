/*
MİMARİ AÇIKLAMA
Admin panelinin yetkisiz erişime kapanması için state yönetimi.
onAuthStateChanged, Firebase oturumunu dinler. Oturum açan kullanıcıda
getIdTokenResult(true) ile güncel claims.admin değeri doğrulanır; yetki
yoksa oturum signOut ile kapatılır.

GÜVENLİK NOTU
Bu kontrol yalnızca arayüz (UI) katmanındaki yönlendirme içindir.
Asıl yazma koruması sunucu tarafında firestore.rules içindeki
`request.auth.token.admin == true` kuralıyla sağlanır. Jeton yerel
depoya kopyalanmaz, kullanıcı nesnesi konsola yazılmaz.

STATE YÖNETİMİ
currentUser, admin yetkisi doğrulanmış personeldir. ready, ilk
doğrulama tamamlanmadan yönlendirme yapılmaması içindir. İlk açılışta
eski bir yetkisiz oturum varsa sessizce kapatılır, boş forma hata basılmaz.
*/
import { useCallback, useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from '../firebase.js'
import { AuthContext } from './auth-state.js'

const UNAUTHORIZED_MSG = 'Bu hesabın yönetim paneline erişim yetkisi yok.'

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null)
  const [ready, setReady] = useState(false)
  const [authError, setAuthError] = useState('')

  const clearAuthError = useCallback(() => setAuthError(''), [])

  useEffect(() => {
    let active = true
    let isInitialCheck = true

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      const initial = isInitialCheck
      isInitialCheck = false

      if (!nextUser) {
        if (!active) return
        setCurrentUser(null)
        setReady(true)
        return
      }

      try {
        const tokenResult = await nextUser.getIdTokenResult(true)
        if (!active) return

        if (tokenResult?.claims?.admin === true) {
          setCurrentUser(nextUser)
          setAuthError('')
        } else {
          await signOut(auth)
          if (!active) return
          setCurrentUser(null)
          if (!initial) setAuthError(UNAUTHORIZED_MSG)
        }
      } catch {
        await signOut(auth).catch(() => {})
        if (!active) return
        setCurrentUser(null)
        if (!initial) setAuthError('Yetki bilgisi doğrulanamadı. Yeniden giriş yapın.')
      } finally {
        if (active) setReady(true)
      }
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  return (
    <AuthContext.Provider value={{ currentUser, ready, authError, clearAuthError }}>
      {children}
    </AuthContext.Provider>
  )
}
