# BurdayımAPP — QR kodla ders yoklaması

Hoca projeksiyona 5 saniyede bir değişen QR kod yansıtır, öğrenciler telefonlarıyla okutur, isimler hocanın ekranına düşer. Rehber uygulamasındaki **Yoklama** sekmesi bu sisteme yönlendirir.

| Klasör | İçinde ne var |
|---|---|
| `web-sitesi/` | Tarayıcıda görünen sayfalar (React, Vite) |
| `sunucu/` | API ve veritabanı (Express, Prisma, PostgreSQL) |
| `vercel/` | Vercel derlemesi. Yayınlama adımları: [vercel/README.md](vercel/README.md) |

Rehberin `mobile/` ve `admin/` klasörlerinden bağımsızdır; kendi paketlerini kullanır.

## Bilgisayarda çalıştırma

Gereken: Node 24, pnpm 9. Komutlar bu klasörde çalıştırılır.

```bash
pnpm install
cp sunucu/.env.example sunucu/.env
pnpm db          # 1. terminal, açık kalır
pnpm db:setup    # 2. terminal, yalnız ilk seferde
pnpm dev         # http://localhost:5173
```

Testler: `pnpm test`
