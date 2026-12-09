/*
================================================================================
DOSYA: admin/src/App.jsx
NE YAPAR?
  Yönetim panelinin React Router sayfa haritasıdır. /login haricindeki tüm
  yönetim sayfalarını ProtectedRoute ve AdminLayout içine alır.

VERİ AKIŞI:
  - Gezilecek Yerler sayfası `/gezilecek-yerler` rotasıyla panele bağlıdır.
  - Oturum kontrolü AuthProvider üzerinden yapılır; yazma güvenliği Firestore
    kurallarıyla (`firestore.rules`) garanti edilir.
================================================================================
*/
import { Route, Routes } from 'react-router-dom'
import AdminLayout from './components/AdminLayout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import AkademikTakvim from './pages/AkademikTakvim.jsx'
import Ayarlar from './pages/Ayarlar.jsx'
import Bolumler from './pages/Bolumler.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Duyurular from './pages/Duyurular.jsx'
import GezilecekYerler from './pages/GezilecekYerler.jsx'
import Login from './pages/Login.jsx'
import Ulasim from './pages/Ulasim.jsx'
import Yemekhane from './pages/Yemekhane.jsx'
import Yonetim from './pages/Yonetim.jsx'
import Yurtlar from './pages/Yurtlar.jsx'

export default function App() {
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="duyurular" element={<Duyurular />} />
        <Route path="yemekhane" element={<Yemekhane />} />
        <Route path="yurtlar" element={<Yurtlar />} />
        <Route path="ulasim" element={<Ulasim />} />
        <Route path="gezilecek-yerler" element={<GezilecekYerler />} />
        <Route path="bolumler" element={<Bolumler />} />
        <Route path="akademik-takvim" element={<AkademikTakvim />} />
        <Route path="yonetim" element={<Yonetim />} />
        <Route path="ayarlar" element={<Ayarlar />} />
      </Route>
    </Routes>
  )
}
