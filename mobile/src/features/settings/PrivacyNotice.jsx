/*
================================================================================
DOSYA: mobile/src/features/settings/PrivacyNotice.jsx
NE YAPAR?
  Ayarlar > "Gizlilik ve KVKK" penceresinin içeriği. Uygulamanın ne yaptığını
  ve hangi bilgilerin nerede işlendiğini sade bölümler halinde anlatır.
  Metin uygulamanın gerçek davranışına göre yazılmıştır; bir özellik veri
  toplamaya başlarsa (ör. push bildirim, analiz) bu metin de güncellenmelidir.
================================================================================
*/

import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../shared/context/ThemeContext';

const UPDATED = 'Aralık 2026';

const SECTIONS = [
  {
    title: 'Bu uygulama nedir?',
    body: [
      'Nallıhan MYO Mobil Rehber, Ankara Üniversitesi Nallıhan Meslek Yüksekokulu öğrencilerinin günlük okul hayatını kolaylaştırmak için geliştirilmiş bir rehber uygulamasıdır.',
      'Duyurular ve haberler, yemekhane menüsü, akademik takvim, EGO ve şehirlerarası ulaşım saatleri, yurtlar, şehir ve kampüs rehberi ile ders yoklama sistemine (BurdayımAPP) erişim tek yerde sunulur.',
    ],
  },
  {
    title: 'Hesap ve kişisel bilgi',
    body: [
      'Rehberi kullanmak için hesap açmanız, giriş yapmanız ya da adınızı, e-postanızı, telefonunuzu vermeniz gerekmez.',
      'Uygulama konumunuzu, rehberinizi, fotoğraflarınızı veya cihaz kimliğinizi toplamaz. Reklam, kullanıcı takibi ya da kullanım analizi aracı bulunmaz.',
    ],
  },
  {
    title: 'Cihazınızda saklananlar',
    body: [
      'Karanlık mod ve yazı boyutu tercihiniz, tanıtım ekranını gördüğünüz bilgisi, mini oyun rekorlarınız ve internet yokken de çalışabilmesi için indirilen herkese açık içerikler (duyurular, menü, takvim gibi) yalnızca telefonunuzun kendi hafızasında tutulur.',
      'Bu bilgiler hiçbir sunucuya gönderilmez. İndirilen içerikleri Ayarlar > Önbelleği temizle ile silebilirsiniz (tercihleriniz ve rekorlarınız korunur); uygulamayı kaldırdığınızda hepsi birlikte silinir.',
    ],
  },
  {
    title: 'İnternetten alınan içerik',
    body: [
      'Okul panelindeki duyuru, menü, takvim ve iletişim bilgileri Google Firebase üzerinden yalnızca okunur. Uygulama bu sisteme sizinle ilgili bir bilgi yazmaz.',
      'Resmi duyurular nallihanmyo.ankara.edu.tr ve oidb.ankara.edu.tr adreslerindeki herkese açık sayfalardan çekilir.',
      'Her internet bağlantısında olduğu gibi bu hizmetler, isteği yanıtlayabilmek için IP adresi gibi teknik bağlantı bilgilerini kendi kuralları çerçevesinde işleyebilir.',
    ],
  },
  {
    title: 'Ders yoklaması (BurdayımAPP)',
    body: [
      'Yoklama sekmesi, BurdayımAPP ders yoklama sistemini uygulama içinde açar. Bu ayrı bir sistemdir: girdiğiniz e-posta ve şifre ile yoklama kayıtlarınız doğrudan BurdayımAPP’e iletilir; rehber uygulaması bunları görmez ve saklamaz.',
      'QR kodu okutmak için kamera, derslikte bulunduğunuzu doğrulamak için konum izni yalnızca yoklama sırasında istenir. İzinleri dilediğiniz zaman telefonunuzun ayarlarından geri alabilirsiniz.',
    ],
  },
  {
    title: 'Dış bağlantılar',
    body: [
      'Yol tarifi, telefonla arama, e-posta ve web sitesi bağlantıları telefonunuzdaki ilgili uygulamada açılır. Bu hizmetlerde o hizmetlerin kendi gizlilik kuralları geçerlidir.',
    ],
  },
  {
    title: 'Haklarınız',
    body: [
      '6698 sayılı Kişisel Verilerin Korunması Kanunu’nun 11. maddesi kapsamında verilerinizin işlenip işlenmediğini öğrenme, düzeltilmesini veya silinmesini isteme gibi haklarınız vardır.',
      'Rehber uygulaması sizi tanımlayan bir veri tutmadığı için cihazınızdaki her şeyi kendiniz silebilirsiniz. Sorularınız için okulun nmyo@ankara.edu.tr adresine ya da geliştiriciye reiscankayaer@gmail.com adresinden yazabilirsiniz.',
    ],
  },
];

export default function PrivacyNotice() {
  const { colors, scaleFont } = useTheme();

  return (
    <View style={styles.wrap}>
      {SECTIONS.map((section, i) => (
        <View
          key={section.title}
          style={[styles.section, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}
        >
          <Text style={[styles.title, { color: colors.navy, fontSize: scaleFont(15.5) }]}>{section.title}</Text>
          {section.body.map((para) => (
            <Text key={para.slice(0, 24)} style={[styles.para, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
              {para}
            </Text>
          ))}
        </View>
      ))}
      <Text style={[styles.note, { color: colors.textSecondary, fontSize: scaleFont(12.5) }]}>
        Son güncelleme: {UPDATED}. Bu metin uygulamaya özel bilgilendirmedir; Ankara Üniversitesi’nin resmi
        aydınlatma metinlerinin yerine geçmez. Uygulama yeni bir veri işlemeye başlarsa bu metin önceden
        güncellenir.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 0 },
  section: { paddingVertical: 14, gap: 6 },
  title: { fontWeight: '800' },
  para: { lineHeight: 21 },
  note: { lineHeight: 18, paddingTop: 10 },
});
