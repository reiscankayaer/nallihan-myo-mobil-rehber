/**
 * SİTENİN GİRİŞ NOKTASI (main.tsx)
 * Tarayıcı siteyi açınca ilk bu dosya çalışır. Üç iş yapar:
 *   1. Gerekli sayfaları içe aktarır.
 *   2. Kullanıcı ana adrese (/) gelince rolüne göre doğru sayfaya yollar.
 *   3. Hangi adreste (URL) hangi sayfanın açılacağını tanımlar (yönlendirme tablosu).
 */

// ── 1. İÇE AKTARMALAR ────────────────────────────────────────────────────────
// React ve sayfa yönlendirme (router) kütüphaneleri
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
// Sitenin tüm renk ve yazı stilleri
import "./index.css";
// Rehber uygulamasında çerçeve içinde açılınca kullanılan sade/koyu görünüm (yalnız ?embed=1)
import "./embed.css";
import { applyEmbedMode } from "./lib/embed";
// Oturum: kim giriş yaptı, hangi role izin var
import { AuthProvider, FullPageSpinner, RequireRole, homeFor, useAuth } from "./lib/auth";
// Herkese açık sayfalar: giriş, kayıt, KVKK metni
import { LoginPage, RegisterPage } from "./pages/Auth";
import { KvkkPage } from "./pages/Kvkk";
// Akademik kadro (hoca ve öğrenci görebilir)
import { StaffPage } from "./pages/Staff";
// Öğrenci sayfaları (pages/ogrenci/)
import { StudentHome } from "./pages/ogrenci/Home";
import { ScanPage } from "./pages/ogrenci/Scan";
import { DeepLinkPage } from "./pages/ogrenci/DeepLink";
// Hoca sayfaları (pages/hoca/)
import { InstructorHome } from "./pages/hoca/Courses";
import { CoursePage } from "./pages/hoca/Course";
import { LiveSessionPage } from "./pages/hoca/LiveSession";
import { ClassroomsPage } from "./pages/hoca/Classrooms";
import { DevicesPage } from "./pages/hoca/Devices";
import { ImportPage } from "./pages/hoca/Import";

// ── 2. ANA ADRES (/) ─────────────────────────────────────────────────────────
// Oturum bilgisi gelene kadar dönen simge gösterilir; sonra kullanıcı rolüne göre
// yönlendirilir: giriş yoksa /giris, hoca ise /hoca, öğrenci ise /ogrenci.
function Root() {
  const { user, loading } = useAuth();
  if (loading) return <FullPageSpinner />;
  return <Navigate to={homeFor(user)} replace />;
}

// ── 3. YÖNLENDİRME TABLOSU ───────────────────────────────────────────────────
// Her <Route> satırı "bu adreste bu sayfa açılsın" der.
// <RequireRole> bekçidir: sayfayı yalnız izin verilen role açar, diğerlerini giriş sayfasına yollar.
applyEmbedMode();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      {/* AuthProvider: giriş yapan kullanıcıyı tüm sayfalara dağıtır */}
      <AuthProvider>
        <Routes>
          {/* 3a. Herkese açık adresler */}
          <Route path="/" element={<Root />} />
          <Route path="/giris" element={<LoginPage />} />
          <Route path="/kayit" element={<RegisterPage />} />
          <Route path="/kvkk" element={<KvkkPage />} />
          {/* Telefonun normal kamerasıyla okutulan QR bu adrese getirir */}
          <Route path="/s/:token" element={<DeepLinkPage />} />
          {/* 3b. Öğrenci sayfaları: ana sayfa ve QR okutma */}
          <Route path="/ogrenci" element={<RequireRole roles={["student"]}><StudentHome /></RequireRole>} />
          <Route path="/ogrenci/okut" element={<RequireRole roles={["student"]}><ScanPage /></RequireRole>} />
          {/* 3c. Hoca sayfaları: Derslerim, ders ayrıntısı, canlı QR ekranı, derslikler, dosya yükleme, cihaz onayları */}
          <Route path="/hoca" element={<RequireRole roles={["instructor"]}><InstructorHome /></RequireRole>} />
          <Route path="/hoca/ders/:id" element={<RequireRole roles={["instructor"]}><CoursePage /></RequireRole>} />
          <Route path="/hoca/oturum/:id" element={<RequireRole roles={["instructor"]}><LiveSessionPage /></RequireRole>} />
          <Route path="/hoca/derslikler" element={<RequireRole roles={["instructor"]}><ClassroomsPage /></RequireRole>} />
          <Route path="/hoca/yukle" element={<RequireRole roles={["instructor"]}><ImportPage /></RequireRole>} />
          <Route path="/hoca/cihazlar" element={<RequireRole roles={["instructor"]}><DevicesPage /></RequireRole>} />
          {/* Giriş yapmış herkes: akademik kadro */}
          <Route path="/hocalar" element={<RequireRole roles={["student", "instructor"]}><StaffPage /></RequireRole>} />
          {/* 3d. Bilinmeyen adres → ana adrese dön */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
