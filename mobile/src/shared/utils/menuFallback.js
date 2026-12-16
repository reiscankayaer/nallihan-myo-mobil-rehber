/*
================================================================================
DOSYA: mobile/src/shared/utils/menuFallback.js
NE YAPAR?
  Ana sayfa ve Yemekhane ekranının hangi aylık menüyü göstereceğine karar
  verir. React Native import'u içermez; admin/ altındaki Vitest ile test edilir.

KURAL:
- Firestore'daki o ayın menüsü (dining/menu_YYYY-MM) varsa o gösterilir.
- Yoksa yerel yedek menü yalnızca kendi ayı içindeyken (monthKey bugünün
    ayına eşitse) gösterilir. Aksi halde null döner ve ekran "menü henüz
    yüklenmedi" durumunu gösterir; eski ayın menüsü güncelmiş gibi görünmez.
================================================================================
*/

// new Date(2027, 0, 5) -> "2027-01" (cihazın yerel saatine göre)
export function monthKeyOf(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

// Gösterilecek menüyü seçer; uygun menü yoksa null
export function pickMenu(remoteMenu, fallback, now = new Date()) {
  if (remoteMenu?.days) return remoteMenu;
  if (fallback?.days && fallback.monthKey === monthKeyOf(now)) return fallback;
  return null;
}
