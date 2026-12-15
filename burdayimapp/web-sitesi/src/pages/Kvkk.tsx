import { Link } from "react-router-dom";
import { Logo, Notice } from "../components/ui";

export function KvkkPage() {
  return (
    <div className="min-h-screen bg-canvas">
      <header className="bg-white">
        <div className="hidden bg-brand-900 text-[12px] text-white/80 sm:block">
          <div className="mx-auto flex h-8 max-w-3xl items-center px-6">T.C. Ankara Üniversitesi · Nallıhan Meslek Yüksekokulu</div>
        </div>
        <div className="border-b border-line">
          <div className="mx-auto flex h-14 max-w-3xl items-center px-4 sm:h-16 sm:px-6">
            <Link to="/" className="flex min-h-11 min-w-0 items-center gap-2.5">
              <Logo className="h-9 w-9 sm:h-10 sm:w-10" />
              <span className="min-w-0 leading-tight">
                <span className="block text-[15px] font-semibold text-brand-900">Burdayım</span>
                <span className="block truncate text-xs text-muted">Yoklama Sistemi</span>
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
        <article className="rounded-[10px] border border-line bg-white p-5 text-[15px] leading-relaxed text-ink sm:p-8">
          <div className="eyebrow mb-2">KVKK</div>
          <h1 className="text-[22px] leading-snug font-semibold tracking-tight text-brand-900 sm:text-2xl">
            Kişisel Verilerin İşlenmesine İlişkin Aydınlatma Metni
          </h1>
          <Notice tone="warn" className="mt-4">
            Bu metin bir dönem projesi prototipi için hazırlanmış örnek metindir; gerçek kullanımda üniversitenin veri sorumlusu birimi tarafından onaylanmalıdır.
          </Notice>

          <h2 className="mt-8 mb-2 text-lg font-semibold text-brand-900">İşlenen veriler</h2>
          <ul className="list-disc space-y-2 pl-5 marker:text-muted">
            <li><strong className="font-semibold">Kimlik ve iletişim:</strong> ad soyad, öğrenci numarası, üniversite e-posta adresi.</li>
            <li><strong className="font-semibold">Yoklama kayıtları:</strong> hangi ders oturumuna hangi saatte katıldığınız.</li>
            <li>
              <strong className="font-semibold">Konum:</strong> yalnızca QR kod okuttuğunuz anda alınır. <strong className="font-semibold">Ham koordinatlarınız saklanmaz</strong>; sadece dersliğe olan uzaklık (metre) ve
              konum doğruluğu kaydedilir. Sürekli konum takibi yapılmaz.
            </li>
            <li><strong className="font-semibold">Cihaz:</strong> tarayıcınızda üretilen bir açık anahtar ve cihaz türü özeti (ör. "Android • Chrome"). Telefon numarası, IMEI vb. alınmaz.</li>
            <li><strong className="font-semibold">Güvenlik günlüğü:</strong> okutma denemeleri, IP adresi ve tarayıcı bilgisi (suistimalin tespiti için).</li>
          </ul>

          <h2 className="mt-8 mb-2 text-lg font-semibold text-brand-900">Amaç ve hukuki sebep</h2>
          <p>
            Veriler; ders devam durumunun tespiti, yoklama suistimalinin önlenmesi ve devamsızlık raporlarının hazırlanması amacıyla, 6698 sayılı KVKK
            m.5/2 kapsamındaki meşru menfaat ve ilgili mevzuattan doğan yükümlülükler çerçevesinde işlenir.
          </p>

          <h2 className="mt-8 mb-2 text-lg font-semibold text-brand-900">Saklama süresi</h2>
          <p>Yoklama kayıtları ilgili akademik dönem sonuna kadar, güvenlik günlükleri en fazla 6 ay saklanır ve ardından silinir/anonimleştirilir.</p>

          <h2 className="mt-8 mb-2 text-lg font-semibold text-brand-900">Haklarınız</h2>
          <p>KVKK m.11 uyarınca verilerinize erişme, düzeltilmesini veya silinmesini talep etme haklarına sahipsiniz.</p>
        </article>
      </main>
    </div>
  );
}
