/*
================================================================================
DOSYA: mobile/src/features/dining/DailyMenuCard.jsx
NE YAPAR?
  Ana Sayfa'nın takvim + günün menüsü kartı:
  - Üstte hafta başlığı (‹ 14 – 20 Aralık ›) ile hafta hafta gezilen 7 günlük
    şerit; günler tek harfle (P S Ç P C C P) yazılır, dar ekranda çakışmaz.
    Seçili gün altın/bej kutuda beyaz rakamla vurgulanır, menüsüz günler soluktur.
  - Altında 2 sekme: "Günün Menüsü" / "Takvim". Takvim sekmesi akademik
    takvimden sıradaki etkinlikleri en yakından uzağa gösterir (geçmiş yok),
    her birinin yanında "2 hafta sonra" gibi kalan süre yazar.
  - Günün Menüsü içinde Öğle | Akşam geçişi: saate göre otomatik seçilir
    (13:30'dan sonra ya da o gün öğle yoksa Akşam), dokunarak değiştirilir.
  - Öğle | Akşam geçişinin sağında seçili öğünün servis saati yazar; ayrıca
    fotoğraf/ikon satırı yoktur. Kalori ilk ekranda gösterilmez (akşam
    menüsünde kalori verisi olmadığı için öğünler arasında tutarsız duruyordu).
  - Yemek satırları (nokta, BÜYÜK HARF ad) ve en altta "Yemek Listesi" butonu.

VERİ AKIŞI:
  - `menu` prop'u ({ days: { 'YYYY-MM-DD': { lunch, dinner } } }) Ana Sayfa'daki
    Firestore + önbellek + Aralık yedeği zincirinden gelir; burada veri çekilmez.
================================================================================
*/

import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme } from '../../shared/context/ThemeContext';
import { upperTr } from '../../shared/utils/turkishText';
import { useCalendarHighlights } from '../calendar/useCalendarHighlights';
import { relativeLabel } from '../calendar/calendarDates';

const DAY_LETTERS = ['P', 'S', 'Ç', 'P', 'C', 'C', 'P'];
const DAY_NAMES = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const LUNCH_END = 13 * 60 + 30;
const SERVICE_HOURS = { lunch: '12:00–13:30', dinner: '18:00–19:00' };

function keyOf(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function weekOf(date) {
  // Pazartesi başlangıçlı hafta
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - offset);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

function weekLabel(days) {
  const a = days[0];
  const b = days[6];
  if (a.getMonth() === b.getMonth()) return `${a.getDate()} – ${b.getDate()} ${MONTHS[b.getMonth()]}`;
  return `${a.getDate()} ${MONTHS[a.getMonth()]} – ${b.getDate()} ${MONTHS[b.getMonth()]}`;
}

function hasItems(meal) {
  return Array.isArray(meal?.items) && meal.items.length > 0;
}

export default function DailyMenuCard({ menu, onOpenFullMenu, onOpenPrices, onOpenCalendar }) {
  const { colors, isDark, scaleFont } = useTheme();
  const [now, setNow] = useState(() => new Date());
  const todayKey = keyOf(now);
  const [weekOffset, setWeekOffset] = useState(0);
  const week = useMemo(() => {
    const base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + weekOffset * 7);
    return weekOf(base);
  }, [todayKey, weekOffset]); // eslint-disable-line react-hooks/exhaustive-deps
  const [selectedKey, setSelectedKey] = useState(todayKey);
  const [tab, setTab] = useState('menu');
  const [chosenMeal, setChosenMeal] = useState(null);
  const calendar = useCalendarHighlights();

  // Dakikada bir: gün değişirse şerit ve otomatik öğün güncellenir
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const record = menu?.days?.[selectedKey] || null;
  const lunchOk = hasItems(record?.lunch);
  const dinnerOk = hasItems(record?.dinner);
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const autoMeal =
    selectedKey === todayKey
      ? lunchOk && nowMins < LUNCH_END
        ? 'lunch'
        : dinnerOk
          ? 'dinner'
          : 'lunch'
      : lunchOk
        ? 'lunch'
        : 'dinner';
  // Kullanıcının seçtiği öğün o gün yoksa otomatik olana dönülür
  const mealKey =
    chosenMeal && ((chosenMeal === 'lunch' && lunchOk) || (chosenMeal === 'dinner' && dinnerOk))
      ? chosenMeal
      : autoMeal;
  const meal = record?.[mealKey];
  const items = hasItems(meal) ? meal.items : [];
  const mealLabel = mealKey === 'lunch' ? 'Öğle' : 'Akşam';
  const dimDay = isDark ? '#4B5A78' : '#B8C1D1';

  function shiftWeek(step) {
    const next = weekOffset + step;
    setWeekOffset(next);
    setChosenMeal(null);
    if (next === 0) {
      setSelectedKey(todayKey);
    } else {
      const base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + next * 7);
      setSelectedKey(keyOf(weekOf(base)[0]));
    }
  }

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {/* Hafta başlığı + 7 günlük şerit */}
      <View style={[styles.weekWrap, { backgroundColor: isDark ? colors.surface : '#F1F3F6' }]}>
        <View style={styles.weekHead}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Önceki hafta"
            onPress={() => shiftWeek(-1)}
            hitSlop={10}
            style={styles.weekArrow}
          >
            <Ionicons name="chevron-back" size={18} color={colors.navy} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Bu haftaya dön"
            onPress={() => weekOffset !== 0 && shiftWeek(-weekOffset)}
            style={styles.weekTitleBtn}
          >
            <Text numberOfLines={1} style={[styles.weekTitle, { color: colors.navy, fontSize: scaleFont(14) }]}>
              {weekLabel(week)}
            </Text>
            {weekOffset !== 0 ? (
              <Text style={[styles.weekToday, { color: colors.textSecondary, fontSize: scaleFont(11.5) }]}>
                Bu haftaya dön
              </Text>
            ) : null}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sonraki hafta"
            onPress={() => shiftWeek(1)}
            hitSlop={10}
            style={styles.weekArrow}
          >
            <Ionicons name="chevron-forward" size={18} color={colors.navy} />
          </Pressable>
        </View>
        <View style={styles.week}>
          {week.map((d, i) => {
            const key = keyOf(d);
            const selected = key === selectedKey;
            const isToday = key === todayKey;
            const dayRec = menu?.days?.[key];
            const available = hasItems(dayRec?.lunch) || hasItems(dayRec?.dinner);
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${DAY_NAMES[i]} ${d.getDate()}`}
                onPress={() => {
                  setSelectedKey(key);
                  setChosenMeal(null);
                }}
                style={styles.dayCol}
              >
                <Text style={[styles.dayLabel, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
                  {DAY_LETTERS[i]}
                </Text>
                <View
                  style={[
                    styles.dayNumBox,
                    selected && { backgroundColor: colors.gold },
                    !selected && isToday && { borderWidth: 1.5, borderColor: colors.gold },
                  ]}
                >
                  <Text
                    style={[
                      styles.dayNum,
                      {
                        fontSize: scaleFont(15),
                        color: selected ? '#FFFFFF' : available ? colors.navy : dimDay,
                      },
                    ]}
                  >
                    {d.getDate()}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Sekmeler */}
      <View style={[styles.tabs, { borderBottomColor: colors.divider }]}>
        {[
          { id: 'menu', label: 'Günün Menüsü' },
          { id: 'calendar', label: 'Takvim' },
        ].map((t) => {
          const active = t.id === tab;
          return (
            <Pressable
              key={t.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => setTab(t.id)}
              style={styles.tabBtn}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: active ? colors.navy : colors.dot, fontSize: scaleFont(15.5) },
                ]}
              >
                {t.label}
              </Text>
              <View style={[styles.tabLine, { backgroundColor: active ? colors.gold : 'transparent' }]} />
            </Pressable>
          );
        })}
      </View>

      {tab === 'menu' ? (
        <View style={styles.body}>
          {/* Öğle | Akşam ve sağında seçili öğünün servis saati */}
          <View style={styles.mealBar}>
          <View style={[styles.segment, { backgroundColor: colors.chip }]}>
            {[
              { id: 'lunch', label: 'Öğle', ok: lunchOk },
              { id: 'dinner', label: 'Akşam', ok: dinnerOk },
            ].map((m) => {
              const active = m.id === mealKey;
              return (
                <Pressable
                  key={m.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active, disabled: !m.ok }}
                  disabled={!m.ok}
                  onPress={() => setChosenMeal(m.id)}
                  style={[styles.segBtn, active && { backgroundColor: colors.card }]}
                >
                  <Text
                    style={{
                      fontSize: scaleFont(13.5),
                      color: active ? colors.navy : m.ok ? colors.textSecondary : dimDay,
                      fontWeight: active ? '800' : '600',
                    }}
                  >
                    {m.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
            <Text
              accessibilityLabel={`${mealLabel} servis saati ${SERVICE_HOURS[mealKey]}`}
              style={[styles.hours, { color: colors.navy, fontSize: scaleFont(14) }]}
            >
              {SERVICE_HOURS[mealKey]}
            </Text>
          </View>

          {items.length > 0 ? (
            <>
              <View style={styles.list}>
                {items.map((item, idx) => (
                  <View key={`${item.name}-${idx}`} style={styles.row}>
                    <View style={[styles.bullet, { backgroundColor: colors.dot }]} />
                    <Text style={[styles.food, { color: colors.navy, fontSize: scaleFont(15) }]}>
                      {upperTr(item.name)}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          ) : (
            <View style={styles.empty}>
              <Ionicons name="restaurant-outline" size={26} color={colors.dot} />
              <Text style={[styles.emptyText, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
                {menu ? 'Bu gün için menü kaydı yok.' : 'Bu ayın menüsü henüz yüklenmedi.'}
              </Text>
            </View>
          )}

          <Pressable
            accessibilityRole="button"
            onPress={onOpenFullMenu}
            style={({ pressed }) => [
              styles.listBtn,
              { borderColor: colors.divider, backgroundColor: isDark ? colors.surface : '#F8FAFC' },
              pressed && { opacity: 0.8 },
            ]}
          >
            <Ionicons name="restaurant-outline" size={19} color={colors.navy} />
            <Text style={[styles.listBtnText, { color: colors.navy, fontSize: scaleFont(16) }]}>Yemek Listesi</Text>
          </Pressable>
          {onOpenPrices ? (
            <Pressable accessibilityRole="button" onPress={onOpenPrices} hitSlop={8} style={styles.pricesLink}>
              <Text style={[styles.pricesText, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
                Yemek fiyatlarını gör
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={styles.body}>
          {calendar.events.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
              {calendar.ready ? 'Yaklaşan bir takvim etkinliği yok.' : 'Takvim yükleniyor…'}
            </Text>
          ) : (
            <View style={styles.list}>
              {calendar.events.map((ev, idx) => (
                <View key={`${ev.title}-${idx}`} style={styles.eventRow}>
                  <View style={[styles.bullet, { backgroundColor: colors.dot, marginTop: 7 }]} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.eventTitle, { color: colors.navy, fontSize: scaleFont(15) }]}>{ev.title}</Text>
                    {ev.dateText ? (
                      <Text style={[styles.eventDate, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
                        {ev.dateText}
                        <Text style={{ color: colors.navy, fontWeight: '700' }}>{`  ·  ${relativeLabel(ev)}`}</Text>
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={onOpenCalendar}
            style={({ pressed }) => [
              styles.listBtn,
              { borderColor: colors.divider, backgroundColor: isDark ? colors.surface : '#F8FAFC' },
              pressed && { opacity: 0.8 },
            ]}
          >
            <Ionicons name="calendar-outline" size={19} color={colors.navy} />
            <Text style={[styles.listBtnText, { color: colors.navy, fontSize: scaleFont(16) }]}>Akademik Takvim</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  weekWrap: { paddingTop: 10, paddingBottom: 12, paddingHorizontal: 6 },
  weekHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  weekArrow: { width: 34, height: 30, alignItems: 'center', justifyContent: 'center' },
  weekTitleBtn: { flex: 1, alignItems: 'center' },
  weekTitle: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  weekToday: { fontWeight: '600', marginTop: 1 },
  week: { flexDirection: 'row' },
  dayCol: { flex: 1, alignItems: 'center', gap: 6 },
  dayLabel: { fontWeight: '700' },
  dayNumBox: {
    width: '84%',
    maxWidth: 40,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNum: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  tabs: { flexDirection: 'row', borderBottomWidth: 1 },
  tabBtn: { flex: 1, alignItems: 'center', paddingTop: 16 },
  tabText: { fontWeight: '800' },
  tabLine: { marginTop: 13, height: 4, width: '62%', borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  body: { padding: 16, gap: 16 },
  segment: { flex: 1, flexDirection: 'row', borderRadius: 10, padding: 3 },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8 },
  mealBar: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  hours: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  list: { gap: 13, paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  bullet: { width: 9, height: 9, borderRadius: 5 },
  food: { flex: 1, fontWeight: '800', letterSpacing: 0.4 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 18 },
  emptyText: { fontWeight: '600', textAlign: 'center' },
  listBtn: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  listBtnText: { fontWeight: '800' },
  pricesLink: { alignSelf: 'center', marginTop: -6 },
  pricesText: { fontWeight: '600', textDecorationLine: 'underline' },
  eventRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  eventTitle: { fontWeight: '800' },
  eventDate: { fontWeight: '600' },
});
