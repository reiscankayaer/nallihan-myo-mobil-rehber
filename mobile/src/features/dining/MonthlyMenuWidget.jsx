/*
================================================================================
DOSYA: mobile/src/features/dining/MonthlyMenuWidget.jsx
NE YAPAR?
  Hem Ana Sayfa'da hem Yemekhane ekranında kullanılan aylık yemek menüsü
  bileşenidir. Üstte kaydırılabilir gün/tarih şeridi, altında Öğle/Akşam
  sekmeleri, sağa-sola kaydırılabilir kalori bilgili yemek listesi ve anlık
  saate göre canlı yemekhane servis durumu satırı gösterir. Servis durumu ve
  toplam kalori balon değil düz yazıdır; renkler useTheme() token'larından
  gelir (öğle noktası altın, akşam noktası lacivert / koyu modda açık mavi).

VERİ AKIŞI:
- Dışarıdan `menu` prop'u alır ({ monthLabel, days: { 'YYYY-MM-DD': { lunch, dinner } } }).
    menu null ise (o ayın menüsü yoksa) "menü henüz yüklenmedi" kutusu gösterilir.
- İlk açılışta bugünün tarihini seçer; saat 13:30 (öğle bitişi) sonrasıysa
    veya o gün öğle servisi yoksa otomatik Akşam Menüsü sekmesine geçer.
- Her 60 saniyede bir cihaz saatini kontrol ederek canlı servis durumunu
    (açık / sıradaki öğüne kalan süre / servis bitti) günceller.

ÖNEMLİ FONKSİYONLAR:
- getLiveDiningStatus(now, todayRecord): Anlık dakikaya göre canlı yemekhane
    durum metnini ve rengini hesaplar.
- formatRemaining(mins): Dakika farkını "1 sa 25 dk" veya "42 dk" biçimine çevirir.
- MealSlide: Tek bir öğünün (Öğle veya Akşam) yemek ve kalori satırlarını çizer.
================================================================================
*/

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme } from '../../shared/context/ThemeContext';

const TR_DAYS_SHORT = ['Pzr', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const TR_DAYS_FULL = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const TR_MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

const DAY_CHIP_WIDTH = 50;
const DAY_CHIP_GAP = 6;

// Servis saatleri dakika cinsinden (00:00'dan itibaren)
const LUNCH_START = 12 * 60;         // 12:00
const LUNCH_END = 13 * 60 + 30;      // 13:30
const DINNER_START = 18 * 60;        // 18:00
const DINNER_END = 19 * 60;          // 19:00

function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatRemaining(totalMins) {
  const safe = Math.max(1, Math.round(totalMins));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours > 0 && mins > 0) return `${hours} sa ${mins} dk`;
  if (hours > 0) return `${hours} saat`;
  return `${mins} dk`;
}

/*
  Canlı yemekhane durum hesaplayıcısı:
  Bugünün kaydına bakarak (örneğin hafta sonu öğle servisi yoksa öğleyi atlayarak)
  kullanıcıya o anki servis durumunu tek satırda özetler.
*/
function getLiveDiningStatus(now, todayRecord) {
  if (!todayRecord) return null;
  const hasLunch = Boolean(todayRecord?.lunch?.items?.length);
  const hasDinner = Boolean(todayRecord?.dinner?.items?.length);
  if (!hasLunch && !hasDinner) return null;

  const mins = now.getHours() * 60 + now.getMinutes();

  if (hasLunch && mins >= LUNCH_START && mins < LUNCH_END) {
    return {
      isOpen: true,
      text: `Öğle servisi açık · kapanışa ${formatRemaining(LUNCH_END - mins)}`,
    };
  }
  if (hasDinner && mins >= DINNER_START && mins < DINNER_END) {
    return {
      isOpen: true,
      text: `Akşam servisi açık · kapanışa ${formatRemaining(DINNER_END - mins)}`,
    };
  }
  if (hasLunch && mins < LUNCH_START) {
    return {
      isOpen: false,
      text: `Öğle yemeğine ${formatRemaining(LUNCH_START - mins)} kaldı`,
    };
  }
  if (hasDinner && mins < DINNER_START) {
    return {
      isOpen: false,
      text: `Akşam yemeğine ${formatRemaining(DINNER_START - mins)} kaldı`,
    };
  }
  return {
    isOpen: false,
    text: 'Bugünkü yemekhane servisi tamamlandı',
  };
}

function MealSlide({ type, meal, width, onSwitchMeal }) {
  const { colors, scaleFont } = useTheme();
  const isLunch = type === 'lunch';
  const timeText = isLunch ? '12:00 – 13:30' : '18:00 – 19:00';
  const iconName = isLunch ? 'sunny-outline' : 'moon-outline';

  if (!meal || !Array.isArray(meal.items) || meal.items.length === 0) {
    return (
      <View style={[styles.slide, { width }]}>
        <View style={styles.emptyBox}>
          <Ionicons
            name={isLunch ? 'calendar-outline' : 'moon-outline'}
            size={24}
            color={colors.accent}
          />
          <Text
            style={[
              styles.emptyTitle,
              { color: colors.textPrimary, fontSize: scaleFont(14) },
            ]}
          >
            {isLunch
              ? 'Bu gün öğle yemeği servisi yok'
              : 'Bu gün akşam yemeği kaydı yok'}
          </Text>
          <Text
            style={[
              styles.emptySub,
              { color: colors.textSecondary, fontSize: scaleFont(12) },
            ]}
          >
            {isLunch
              ? 'Hafta sonları yalnızca akşam yemeği servisi yapılmaktadır.'
              : 'Güncel menü yüklendiğinde burada görünecektir.'}
          </Text>
          {isLunch ? (
            <Pressable
              onPress={() => onSwitchMeal(1)}
              style={[styles.switchPill, { borderColor: colors.accent }]}
            >
              <Text style={[styles.switchPillText, { color: colors.accent }]}>
                Akşam Menüsüne Geç
              </Text>
              <Ionicons name="arrow-forward" size={14} color={colors.accent} />
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.slide, { width }]}>
      <View style={styles.metaBar}>
        <View style={styles.metaLeft}>
          <Ionicons name={iconName} size={14} color={colors.accent} />
          <Text
            style={[
              styles.metaTime,
              { color: colors.textSecondary, fontSize: scaleFont(12) },
            ]}
          >
            {isLunch ? 'Öğle Servisi' : 'Akşam Servisi'} · {timeText}
          </Text>
        </View>
        {meal.totalKcal ? (
          <Text style={[styles.totalKcalText, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
            Toplam{' '}
            <Text style={[styles.totalKcalValue, { color: colors.textPrimary }]}>
              {meal.totalKcal} kkal
            </Text>
          </Text>
        ) : null}
      </View>

      <View style={styles.list}>
        {meal.items.map((item, idx) => (
          <View key={`${item.name}-${idx}`} style={styles.row}>
            <View style={[styles.bullet, { backgroundColor: colors.accent }]} />
            <Text
              style={[
                styles.foodName,
                { color: colors.textPrimary, fontSize: scaleFont(14) },
              ]}
            >
              {item.name}
            </Text>
            {item.kcal ? (
              <Text
                style={[
                  styles.foodKcal,
                  { color: colors.textSecondary, fontSize: scaleFont(12) },
                ]}
              >
                ({item.kcal} kkal)
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

export default function MonthlyMenuWidget({
  menu,
  onOpenPrices,
  onOpenFullMenu,
}) {
  const { colors, isDark, scaleFont } = useTheme();
  const [pagerWidth, setPagerWidth] = useState(0);
  // Akşam noktası: lacivert; koyu modda ve seçili (lacivert zemin) hücrede açık mavi
  const dinnerDot = isDark ? '#8FB0EA' : '#12234A';
  const [now, setNow] = useState(() => new Date());

  const dateStripRef = useRef(null);
  const pagerRef = useRef(null);
  const programmaticTargetRef = useRef(null);
  const programmaticTimerRef = useRef(null);

  // Canlı geri sayım rozetini dakikada bir güncelle
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (programmaticTimerRef.current) {
        clearTimeout(programmaticTimerRef.current);
      }
    };
  }, []);

  const todayKey = useMemo(() => getTodayKey(), [now]);
  const dateKeys = useMemo(() => {
    if (!menu?.days) return [];
    return Object.keys(menu.days).sort();
  }, [menu]);

  const initialDateKey = useMemo(() => {
    if (dateKeys.length === 0) return null;
    if (dateKeys.includes(todayKey)) return todayKey;
    return dateKeys[0];
  }, [dateKeys, todayKey]);

  const [selectedDate, setSelectedDate] = useState(initialDateKey);

  // Öğle servisi bittiyse (13:30 sonrası) veya o gün öğle yemeği yoksa doğrudan Akşam sekmesinde aç
  const [activeTab, setActiveTab] = useState(() => {
    const rec = initialDateKey ? menu?.days?.[initialDateKey] : null;
    const current = new Date();
    const nowMins = current.getHours() * 60 + current.getMinutes();
    if (!rec?.lunch || nowMins >= LUNCH_END) return 1;
    return 0;
  });

  useEffect(() => {
    if (initialDateKey && !dateKeys.includes(selectedDate)) {
      setSelectedDate(initialDateKey);
    }
  }, [initialDateKey, dateKeys, selectedDate]);

  // Seçilen günü yatay tarih şeridinin ortasına kaydır
  useEffect(() => {
    const idx = dateKeys.indexOf(selectedDate);
    if (idx < 0 || !dateStripRef.current || !pagerWidth) return;
    const offset = Math.max(
      0,
      idx * (DAY_CHIP_WIDTH + DAY_CHIP_GAP) - pagerWidth / 2 + DAY_CHIP_WIDTH / 2,
    );
    const timer = setTimeout(() => {
      dateStripRef.current?.scrollTo({ x: offset, animated: true });
    }, 80);
    return () => clearTimeout(timer);
  }, [selectedDate, dateKeys, pagerWidth]);

  useEffect(() => {
    if (!pagerWidth || !pagerRef.current) return;
    pagerRef.current.scrollTo({ x: activeTab * pagerWidth, animated: false });
  }, [pagerWidth]);

  function syncTabFromOffset(offsetX) {
    if (!pagerWidth) return;
    const page = offsetX >= pagerWidth * 0.5 ? 1 : 0;

    if (programmaticTargetRef.current !== null) {
      if (Math.abs(offsetX - programmaticTargetRef.current * pagerWidth) < 4) {
        programmaticTargetRef.current = null;
      }
      return;
    }

    setActiveTab((prev) => (prev === page ? prev : page));
  }

  function handleScrollSettled(offsetX) {
    if (!pagerWidth) return;
    programmaticTargetRef.current = null;
    const page = Math.round(offsetX / pagerWidth) >= 1 ? 1 : 0;
    setActiveTab((prev) => (prev === page ? prev : page));
  }

  function switchMeal(index) {
    setActiveTab(index);
    if (pagerWidth && pagerRef.current) {
      programmaticTargetRef.current = index;
      if (programmaticTimerRef.current) {
        clearTimeout(programmaticTimerRef.current);
      }
      programmaticTimerRef.current = setTimeout(() => {
        programmaticTargetRef.current = null;
      }, 450);
      pagerRef.current.scrollTo({ x: index * pagerWidth, animated: true });
    }
  }

  function handleSelectDate(key) {
    setSelectedDate(key);
    const rec = menu?.days?.[key];
    // Hafta sonu gibi öğle yemeği olmayan bir gün seçilirse akşama geç
    if (!rec?.lunch && rec?.dinner && activeTab === 0) {
      switchMeal(1);
    }
  }

  const dayRecord = selectedDate ? menu?.days?.[selectedDate] : null;
  const todayRecord = menu?.days?.[todayKey] || null;
  const liveStatus = useMemo(
    () => getLiveDiningStatus(now, todayRecord),
    [now, todayRecord],
  );

  const selectedObj = selectedDate ? parseDateKey(selectedDate) : null;
  const dateLabel = selectedObj
    ? `${selectedObj.getDate()} ${TR_MONTHS[selectedObj.getMonth()]} ${TR_DAYS_FULL[selectedObj.getDay()]}`
    : '';

  const showTodayBtn = dateKeys.includes(todayKey) && selectedDate !== todayKey;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      {/* Üst Başlık: Ay + Seçili Gün / Bugüne Dön */}
      <View style={styles.headerRow}>
        <Text
          style={[
            styles.monthLabel,
            { color: colors.textPrimary, fontSize: scaleFont(16) },
          ]}
        >
          {menu?.monthLabel || 'Yemek Menüsü'}
        </Text>
        {showTodayBtn ? (
          <Pressable
            onPress={() => handleSelectDate(todayKey)}
            style={[styles.todayChip, { borderColor: colors.accent }]}
          >
            <Text style={[styles.todayChipText, { color: colors.accent }]}>
              Bugüne Dön
            </Text>
          </Pressable>
        ) : (
          <Text
            style={[
              styles.dateLabel,
              { color: colors.textSecondary, fontSize: scaleFont(12) },
            ]}
          >
            {selectedDate === todayKey ? `Bugün · ${dateLabel}` : dateLabel}
          </Text>
        )}
      </View>

      {/* Canlı Yemekhane Servis Durumu: zeminsiz, nokta + düz yazı */}
      {liveStatus ? (
        <View style={styles.liveStrip}>
          <View
            style={[
              styles.liveDot,
              { backgroundColor: liveStatus.isOpen ? colors.success : colors.accent },
            ]}
          />
          <Text
            style={[
              styles.liveText,
              {
                color: liveStatus.isOpen ? colors.success : colors.textSecondary,
                fontSize: scaleFont(12),
              },
            ]}
          >
            {liveStatus.text}
          </Text>
        </View>
      ) : null}

      {/* Menü yoksa (ay yüklenmediyse) tarih şeridi yerine bilgi kutusu */}
      {dateKeys.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="restaurant-outline" size={24} color={colors.accent} />
          <Text
            style={[
              styles.emptyTitle,
              { color: colors.textPrimary, fontSize: scaleFont(14) },
            ]}
          >
            Bu ayın menüsü henüz yüklenmedi
          </Text>
          <Text
            style={[
              styles.emptySub,
              { color: colors.textSecondary, fontSize: scaleFont(12) },
            ]}
          >
            Güncel menü yüklendiğinde burada görünecektir.
          </Text>
        </View>
      ) : (
        <>
          {/* Yatay Gün & Tarih Şeridi */}
          <View
            style={[
              styles.stripContainer,
              { borderBottomColor: colors.border },
            ]}
          >
            <ScrollView
              ref={dateStripRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.dateStrip}
            >
              {dateKeys.map((key) => {
                const dt = parseDateKey(key);
                const isSelected = key === selectedDate;
                const isToday = key === todayKey;
                const rec = menu?.days?.[key];
                const hasLunch = Boolean(rec?.lunch);
                const hasDinner = Boolean(rec?.dinner);

                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => handleSelectDate(key)}
                    style={[
                      styles.dayCell,
                      isSelected && [
                        styles.dayCellActive,
                        { backgroundColor: colors.primary, borderColor: colors.accent },
                      ],
                      !isSelected && isToday && { borderColor: colors.accent, borderWidth: 1 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayShort,
                        {
                          color: isSelected
                            ? colors.accentLight
                            : !hasLunch
                            ? colors.textSecondary
                            : colors.textPrimary,
                          fontSize: scaleFont(11),
                        },
                      ]}
                    >
                      {TR_DAYS_SHORT[dt.getDay()]}
                    </Text>
                    <Text
                      style={[
                        styles.dayNum,
                        {
                          color: isSelected
                            ? colors.onPrimary
                            : !hasLunch
                            ? colors.textSecondary
                            : colors.textPrimary,
                          fontSize: scaleFont(15),
                        },
                      ]}
                    >
                      {dt.getDate()}
                    </Text>
                    <View style={styles.dots}>
                      {hasLunch ? (
                        <View
                          style={[
                            styles.dot,
                            { backgroundColor: isSelected ? colors.accentLight : colors.accent },
                          ]}
                        />
                      ) : null}
                      {hasDinner ? (
                        <View
                          style={[
                            styles.dot,
                            { backgroundColor: isSelected ? '#8FB0EA' : dinnerDot },
                          ]}
                        />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Öğle / Akşam Alt Çizgili Sekmeler */}
          <View style={[styles.tabsRow, { borderBottomColor: colors.border }]}>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === 0 }}
              onPress={() => switchMeal(0)}
              style={[
                styles.tabBtn,
                activeTab === 0 && { borderBottomColor: colors.accent, borderBottomWidth: 2.5 },
              ]}
            >
              <Ionicons
                name="sunny-outline"
                size={15}
                color={activeTab === 0 ? colors.accent : colors.textSecondary}
              />
              <Text
                style={[
                  styles.tabText,
                  {
                    color: activeTab === 0 ? colors.textPrimary : colors.textSecondary,
                    fontSize: scaleFont(14),
                  },
                ]}
              >
                Öğle Menüsü
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === 1 }}
              onPress={() => switchMeal(1)}
              style={[
                styles.tabBtn,
                activeTab === 1 && { borderBottomColor: colors.accent, borderBottomWidth: 2.5 },
              ]}
            >
              <Ionicons
                name="moon-outline"
                size={15}
                color={activeTab === 1 ? colors.accent : colors.textSecondary}
              />
              <Text
                style={[
                  styles.tabText,
                  {
                    color: activeTab === 1 ? colors.textPrimary : colors.textSecondary,
                    fontSize: scaleFont(14),
                  },
                ]}
              >
                Akşam Menüsü
              </Text>
            </Pressable>
          </View>

          {/* Sağa-Sola Kaydırılabilir Kart İçeriği */}
          <View
            style={styles.pagerWrap}
            onLayout={(e) => {
              const w = Math.round(e.nativeEvent.layout.width);
              if (w > 0 && w !== pagerWidth) setPagerWidth(w);
            }}
          >
            {pagerWidth > 0 ? (
              <ScrollView
                ref={pagerRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                decelerationRate="fast"
                snapToInterval={pagerWidth}
                disableIntervalMomentum
                scrollEventThrottle={16}
                onScroll={(e) => syncTabFromOffset(e.nativeEvent.contentOffset.x)}
                onScrollEndDrag={(e) => handleScrollSettled(e.nativeEvent.contentOffset.x)}
                onMomentumScrollEnd={(e) => handleScrollSettled(e.nativeEvent.contentOffset.x)}
              >
                <MealSlide
                  type="lunch"
                  meal={dayRecord?.lunch}
                  width={pagerWidth}
                  onSwitchMeal={switchMeal}
                />
                <MealSlide
                  type="dinner"
                  meal={dayRecord?.dinner}
                  width={pagerWidth}
                  onSwitchMeal={switchMeal}
                />
              </ScrollView>
            ) : null}
          </View>
        </>
      )}

      {/* Alt Aksiyon Butonları (Yalnızca Ana Sayfada Gösterilir) */}
      {onOpenPrices || onOpenFullMenu ? (
        <View style={[styles.footerActions, { borderTopColor: colors.border }]}>
          {onOpenFullMenu ? (
            <Pressable
              accessibilityRole="button"
              onPress={onOpenFullMenu}
              style={[
                styles.actionBtn,
                { backgroundColor: colors.primary, borderColor: colors.primary },
              ]}
            >
              <Ionicons name="restaurant-outline" size={16} color={colors.accentLight} />
              <Text
                style={[styles.primaryActionText, { color: colors.onPrimary, fontSize: scaleFont(13) }]}
              >
                Yemek Listesi
              </Text>
            </Pressable>
          ) : null}

          {onOpenPrices ? (
            <Pressable
              accessibilityRole="button"
              onPress={onOpenPrices}
              style={[
                styles.actionBtn,
                { borderColor: colors.border },
              ]}
            >
              <Ionicons name="wallet-outline" size={16} color={colors.accent} />
              <Text
                style={[
                  styles.secondaryActionText,
                  { color: colors.textPrimary, fontSize: scaleFont(13) },
                ]}
              >
                Fiyatlar
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 6,
  },
  monthLabel: {
    fontWeight: '700',
  },
  dateLabel: {
    fontWeight: '600',
  },
  todayChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  todayChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  liveStrip: {
    marginHorizontal: 14,
    marginBottom: 4,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  liveText: {
    fontWeight: '700',
    flex: 1,
  },
  stripContainer: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
  },
  dateStrip: {
    paddingHorizontal: 12,
    gap: DAY_CHIP_GAP,
  },
  dayCell: {
    width: DAY_CHIP_WIDTH,
    paddingVertical: 7,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  dayCellActive: {
    borderWidth: 1,
  },
  dayShort: {
    fontWeight: '600',
  },
  dayNum: {
    fontWeight: '700',
  },
  dots: {
    flexDirection: 'row',
    gap: 3,
    height: 5,
    alignItems: 'center',
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  tabsRow: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
  },
  tabText: {
    fontWeight: '700',
  },
  pagerWrap: {
    width: '100%',
  },
  slide: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
  },
  metaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaTime: {
    fontWeight: '600',
  },
  totalKcalText: {
    fontWeight: '600',
  },
  totalKcalValue: {
    fontWeight: '800',
  },
  list: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  foodName: {
    flex: 1,
    fontWeight: '700',
    lineHeight: 20,
  },
  foodKcal: {
    fontWeight: '600',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 16,
    gap: 6,
  },
  emptyTitle: {
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySub: {
    textAlign: 'center',
    lineHeight: 18,
  },
  switchPill: {
    marginTop: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  switchPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  footerActions: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryActionText: {
    fontWeight: '700',
  },
  secondaryActionText: {
    fontWeight: '700',
  },
});
