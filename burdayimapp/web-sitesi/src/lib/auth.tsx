/**
 * OTURUM (kim giriş yaptı?)
 *   1. AuthProvider: site açılınca sunucuya "ben kimim?" diye sorar, cevabı tüm sayfalara dağıtır.
 *   2. homeFor: role göre ana sayfa adresi (/giris, /ogrenci, /hoca).
 *   3. RequireRole: sayfanın bekçisi; yetkisi olmayanı başka sayfaya yollar.
 */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { api, type User } from "./api";

type AuthCtx = {
  user: User | null;
  loading: boolean;
  setUser: (u: User | null) => void;
  logout: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>(null!);

// ── 1. OTURUM SAĞLAYICI ── giriş yapan kullanıcıyı (user) ve çıkış fonksiyonunu tüm sayfalara verir
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // 1a. Site açılınca: tarayıcıdaki oturum çerezi geçerli mi? Geçerliyse kullanıcı bilgisi gelir.
  useEffect(() => {
    api<{ user: User | null }>("/api/auth/me")
      .then((r) => setUser(r.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  // 1b. Çıkış: sunucudaki oturumu kapat, kullanıcıyı sil
  const logout = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
  }, []);

  return <Ctx.Provider value={{ user, loading, setUser, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

// ── 2. ROLE GÖRE ANA SAYFA ── giriş yoksa /giris, öğrenci /ogrenci, hoca /hoca
export function homeFor(user: User | null) {
  if (!user) return "/giris";
  return user.role === "student" ? "/ogrenci" : "/hoca";
}

// ── 3. SAYFA BEKÇİSİ ── giriş yapmamışsa giriş sayfasına, rolü uymuyorsa kendi ana sayfasına yollar
export function RequireRole({ roles, children }: { roles: User["role"][]; children: ReactNode }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <FullPageSpinner />;
  if (!user) return <Navigate to={`/giris?next=${encodeURIComponent(loc.pathname)}`} replace />;
  if (!roles.includes(user.role) && user.role !== "admin") return <Navigate to={homeFor(user)} replace />;
  return <>{children}</>;
}

// ── 4. YÜKLENİYOR SİMGESİ ── oturum bilgisi beklenirken ekranın ortasında dönen halka
export function FullPageSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center" role="status" aria-label="Yükleniyor">
      <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-brand-100 border-t-brand-700" />
    </div>
  );
}
