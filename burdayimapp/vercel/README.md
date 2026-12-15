# Burdayım'ı Vercel'de yayınlama

Vercel hesabı olan kişi bir kez yapar:

1. Vercel'de **Add New → Project** ile bu repoyu seçin.
2. **Root Directory** olarak bu klasörü (`burdayimapp`) seçin. Diğer ayarlara dokunmayın; `vercel.json` hepsini belirler.
3. **Environment Variables** bölümüne şunları ekleyin:

| Ad | Değer |
|---|---|
| `AUTH_SECRET` | En az 32 karakterlik rastgele metin. Üretmek için: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `INSTRUCTOR_INVITE_CODE` | Hocaların kayıt olurken yazacağı, tahmin edilmesi zor bir kod |
| `ALLOWED_EMAIL_DOMAINS` | `ankara.edu.tr,ogrenci.ankara.edu.tr` |
| `DEMO_PASSWORD` | Demo hesaplarının şifresi. Yazılmazsa demo hesaplarına girilemez. |

4. **Storage → Create Database → Neon (Postgres)** ile ücretsiz veritabanı oluşturup projeye bağlayın. `DATABASE_URL` kendiliğinden eklenir. Veritabanı bağlanmadan yapılan ilk derleme "Eksik ayar" diyerek durur; bağladıktan sonra **Redeploy** deyin.
5. Verilen `https://....vercel.app` adresini rehberin yönetim panelinde **Ayarlar → Yoklama Sistemi Adresi** kutusuna yazın. BurdayımAPP'in giriş ekranındaki **Sunucu** kısmına da aynı adres yazılır.

İlk derleme tabloları kurar, ders programını ve demo hesaplarını yükler. Sonraki derlemeler veriye dokunmaz.

## Vercel'de olmayanlar

- Ders programını **PDF'ten** yükleme (Python gerektirir). Excel şablonu çalışır.
- 4,5 MB'tan büyük dosya yükleme.
- Telefon uygulamasının kendiliğinden güncellenmesi. Yeni sürüm yeni APK ile verilir (aşağıya bakın).

## Android uygulaması (APK)

`vercel/uygulama/` klasöründe APK ve `latest.json` varsa giriş ve kayıt sayfalarında **Android uygulamasını indir** düğmesi çıkar. Klasör yoksa düğme gizlenir.

```json
{ "version": "1.0.0", "file": "burdayim-1.0.0-4.apk", "size": 66000000, "notes": "", "publishedAt": "2026-12-16T00:00:00.000Z" }
```

`size` bayt cinsindendir. APK 100 MB'tan küçük olmalı (Vercel sınırı). APK dosyaları `.gitignore` ile repo dışında tutulur; bu yüzden APK'lı yayın bilgisayardan `vercel deploy` ile yapılır. Yayın GitHub'dan yapılırsa APK'yı repoya eklemek gerekir: `git add -f vercel/uygulama/*.apk`.

Gerçek öğrenci verisiyle kullanmadan önce okulun onayı gerekir: veriler Vercel ve Neon'un sunucularında tutulur.
