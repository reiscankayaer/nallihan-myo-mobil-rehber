/*
================================================================================
DOSYA: mobile/app/takvim.js
NE YAPAR?
  Admin panelinden PDF/DOCX olarak yüklenen Akademik Takvim satırlarını
  aranabilir ve filtrelenebilir kartlar hâlinde sunar. Yalnızca yaklaşan
  (bitmemiş) tarihler gösterilir ve en yakından en uzağa, aylara bölünerek
  sıralanır; her kartta "3 gün sonra" gibi kalan süre yazar. Başlamış ama
  bitmemiş uzun aralıklar (dönem boyu dersler) altta "Devam Edenler"dedir.
  Üstte sıradaki önemli tarihler (sınav, tatil, açılış) "Yaklaşan Önemli
  Tarihler" bölümündedir. Geçmiş tarihler en altta istenirse açılır.
  Tarih metinleri calendarDates.js ile gerçek tarihe çevrilir. İsteğe bağlı eklenen takvim görseli de tam ekran açılabilir.
  Etkinlikler renkli kart yerine sade bir listedir: satırlar yalnız ince
  çizgiyle ayrılır, kategori ikonu ve yazılar nötr tondadır.
================================================================================
*/

import { useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { doc, onSnapshot } from 'firebase/firestore';
import Ionicons from '@expo/vector-icons/Ionicons';

import { normalizeTurkish } from '../src/features/campus/CampusSearch';
import LogoWatermark from '../src/shared/components/LogoWatermark';
import ScalePressable from '../src/shared/components/ScalePressable';
import { SkeletonBox } from '../src/shared/components/Skeleton';
import { db } from '../src/shared/services/firebase';
import { useTheme } from '../src/shared/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../src/shared/utils/offlineCache';
import { parseRange, academicStartYear, relativeLabel, upcomingEvents } from '../src/features/calendar/calendarDates';

// Kategori adı ve ikonu (renksiz; satırlar nötr tondadır)
const CATEGORY_INFO = {
  acilis: { label: 'Okul Açılışı', icon: 'school-outline' },
  uyum: { label: 'Uyum Haftası', icon: 'sparkles-outline' },
  vize: { label: 'Vize', icon: 'document-text-outline' },
  final: { label: 'Final', icon: 'ribbon-outline' },
  butunleme: { label: 'Bütünleme', icon: 'refresh-circle-outline' },
  tatil: { label: 'Tatil', icon: 'sunny-outline' },
  kayit: { label: 'Kayıt / Ders', icon: 'clipboard-outline' },
  diger: { label: 'Genel', icon: 'calendar-outline' },
};


const MONTH_NAMES = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];
const monthKey = (date) => `${date.getFullYear()}-${date.getMonth()}`;
const monthLabel = (date) => `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;

// Aynı başlık + tarih PDF'ten birden çok kez gelebiliyor: bir kez gösterilir
function uniqueEvents(list) {
  const seen = new Set();
  return list.filter((ev) => {
    const key = `${ev.title}|${ev.dateText}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const FILTERS = [
  { id: 'all', label: 'Tümü' },
  { id: 'featured', label: 'Öne Çıkanlar' },
  { id: 'exams', label: 'Sınavlar' },
  { id: 'opening', label: 'Açılış & Uyum' },
  { id: 'tatil', label: 'Tatiller' },
];

function listenCalendar(onNext, onError) {
  return onSnapshot(
    doc(db, 'academicCalendar', 'current'),
    (snapshot) => {
      const data = snapshot.data() || {};
      const imageData =
        typeof data.imageData === 'string' && data.imageData.startsWith('data:image/')
          ? data.imageData
          : '';
      // Boş/nesne olmayan satırlar ve metin olmayan başlık/tarih alanları ekranı
      // çökertmesin diye ayıklanır (EventCard bunları <Text> içinde çizer)
      const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
      const events = Array.isArray(data.events)
        ? data.events
            .filter((ev) => ev && typeof ev === 'object')
            .map((ev) => ({ ...ev, title: asText(ev.title), dateText: asText(ev.dateText) }))
        : [];
      const title = typeof data.title === 'string' && data.title ? data.title : 'Akademik Takvim';
      onNext({ title, events, imageData });
    },
    onError,
  );
}

function EventCard({ item, last }) {
  const { colors, scaleFont } = useTheme();
  const meta = CATEGORY_INFO[item.category] || CATEGORY_INFO.diger;

  return (
    <View
      style={[
        styles.card,
        { borderBottomColor: colors.border, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth },
      ]}
    >
      {/* Kategori ve tarih: balon yok, etiket + değer düz yazı */}
      <View style={styles.cardTop}>
        <View style={styles.catRow}>
          <Ionicons name={meta.icon} size={14} color={colors.textSecondary} />
          <Text style={[styles.catText, { color: colors.textSecondary, fontSize: scaleFont(11.5) }]}>
            {meta.label}
          </Text>
        </View>
        {item.dateText ? (
          <Text style={[styles.dateText, { color: colors.textPrimary, fontSize: scaleFont(12.5) }]}>
            {item.dateText}
          </Text>
        ) : null}
      </View>
      {item.start && !item.past ? (
        <Text style={[styles.relText, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>{relativeLabel(item)}</Text>
      ) : null}

      <Text style={[styles.cardTitle, { color: colors.textPrimary, fontSize: scaleFont(14.5) }]}>
        {item.title}
      </Text>
    </View>
  );
}

export default function TakvimScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, scaleFont } = useTheme();
  const calendar = useFirestoreWithCache('academic-calendar-v2', listenCalendar);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [imageOpen, setImageOpen] = useState(false);
  const [showPast, setShowPast] = useState(false);

  const title = calendar.data?.title || 'Akademik Takvim';
  const events = calendar.data?.events || [];
  const imageData = calendar.data?.imageData || '';

  // Yaklaşan (bitmemiş) etkinlikler en yakın tarih başta; geçmişler ayrıca, yeniden eskiye
  const upcoming = useMemo(() => uniqueEvents(upcomingEvents(events, { title })), [events, title]);
  const pastEvents = useMemo(() => {
    const startYear = academicStartYear(title, events);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return uniqueEvents(
      events
        .map((ev) => {
          const range = parseRange(ev.dateText, startYear);
          return range && range.end < today ? { ...ev, ...range, past: true } : null;
        })
        .filter(Boolean)
        .sort((a, b) => b.start - a.start),
    );
  }, [events, title]);

  // Bugünden sonra başlayanlar ana listede; dönem boyu süren aralıklar ayrı "Devam Edenler"de
  const starting = useMemo(() => upcoming.filter((ev) => ev.daysLeft >= 0), [upcoming]);
  const ongoing = useMemo(() => upcoming.filter((ev) => ev.daysLeft < 0), [upcoming]);
  const featuredEvents = useMemo(() => starting.filter((ev) => ev.featured).slice(0, 5), [starting]);

  const matches = (ev) => {
    if (filter === 'featured' && !ev.featured) return false;
    if (filter === 'exams' && !['vize', 'final', 'butunleme'].includes(ev.category)) return false;
    if (filter === 'opening' && !['acilis', 'uyum'].includes(ev.category)) return false;
    if (filter === 'tatil' && ev.category !== 'tatil') return false;
    const q = normalizeTurkish(query);
    if (!q) return true;
    const meta = CATEGORY_INFO[ev.category] || CATEGORY_INFO.diger;
    return normalizeTurkish(`${ev.title} ${ev.dateText} ${meta.label}`).includes(q);
  };

  const filteredEvents = useMemo(() => starting.filter(matches), [starting, query, filter]);
  const filteredOngoing = useMemo(() => ongoing.filter(matches), [ongoing, query, filter]);
  const filteredPast = useMemo(() => pastEvents.filter(matches), [pastEvents, query, filter]);

  // Yaklaşanlar aylara bölünür: "Aralık 2026", "Ocak 2027"… (devam edenler içinde bulunulan ayda)
  const groupedByMonth = useMemo(() => {
    const groups = [];
    const byKey = new Map();
    for (const ev of filteredEvents) {
      const anchor = ev.start;
      const key = monthKey(anchor);
      if (!byKey.has(key)) {
        const group = { key, label: monthLabel(anchor), items: [] };
        byKey.set(key, group);
        groups.push(group);
      }
      byKey.get(key).items.push(ev);
    }
    return groups;
  }, [filteredEvents]);

  const isSearchingOrFiltered = query.trim().length > 0 || filter !== 'all';

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <LogoWatermark />

      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Geri"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          scaleTo={0.9}
          style={[styles.back, { backgroundColor: colors.surface }]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
        </ScalePressable>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={1}
            accessibilityRole="header"
            style={[styles.heading, { color: colors.textPrimary, fontSize: scaleFont(19) }]}
          >
            Akademik Takvim
          </Text>
          {title !== 'Akademik Takvim' ? (
            <Text numberOfLines={1} style={[styles.subHeading, { color: colors.textSecondary, fontSize: scaleFont(11.5) }]}>
              {title}
            </Text>
          ) : null}
        </View>
        {imageData ? (
          <ScalePressable
            onPress={() => setImageOpen(true)}
            style={[styles.imgBtn, { backgroundColor: colors.accentSoft }]}
          >
            <Ionicons name="image-outline" size={16} color={colors.accent} />
            <Text style={[styles.imgBtnText, { color: colors.accent }]}>Görsel</Text>
          </ScalePressable>
        ) : null}
      </View>

      <OfflineBanner visible={calendar.isOffline} />

      {/* Arama Çubuğu */}
      {events.length > 0 ? (
        <View style={styles.controlsWrap}>
          <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Ionicons name="search" size={18} color={colors.accent} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Vize, final, uyum, tatil veya ay ara..."
              placeholderTextColor={colors.textSecondary}
              autoCorrect={false}
              style={[
                styles.searchInput,
                { color: colors.textPrimary, fontSize: scaleFont(14) },
                Platform.OS === 'web' ? { outlineStyle: 'none' } : null,
              ]}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8} style={styles.clearBtn}>
                <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {FILTERS.map((f) => {
              const active = filter === f.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => setFilter(f.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.accent : colors.card,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? '#12234A' : colors.textPrimary, fontSize: scaleFont(12.5) },
                    ]}
                  >
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {!calendar.ready ? (
        <View style={styles.skeletonWrap}>
          <SkeletonBox width="100%" height={92} radius={12} />
          <SkeletonBox width="100%" height={92} radius={12} />
          <SkeletonBox width="100%" height={92} radius={12} />
        </View>
      ) : events.length === 0 && !imageData ? (
        <View style={styles.emptyWrap}>
          <Ionicons name="calendar-outline" size={36} color={colors.accent} />
          <Text style={[styles.empty, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>
            Akademik takvim henüz eklenmedi. Admin panelinden PDF veya Word dosyası yüklendiğinde burada aranabilir olarak görünecektir.
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          {/* Arama/filtre yokken en üstte Öne Çıkan Tarihler */}
          {!isSearchingOrFiltered && featuredEvents.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: scaleFont(15.5) }]}>
                  Yaklaşan Önemli Tarihler
                </Text>
              </View>
              <Text style={[styles.sectionHint, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
                Sıradaki sınavlar, tatiller ve açılışlar; en yakın tarih en üstte
              </Text>
              <View style={styles.list}>
                {featuredEvents.map((ev, i) => (
                  <EventCard key={`feat-${ev.id}-${i}`} item={ev} last={i === featuredEvents.length - 1} />
                ))}
              </View>
            </View>
          ) : null}

          {/* Tüm yaklaşan tarihler, aylara göre ve en yakından uzağa */}
          {groupedByMonth.length === 0 && events.length > 0 ? (
            <Text style={[styles.noResult, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
              {isSearchingOrFiltered
                ? 'Aramanızla eşleşen yaklaşan bir tarih bulunamadı.'
                : 'Bu eğitim yılında yaklaşan bir tarih kalmadı.'}
            </Text>
          ) : (
            groupedByMonth.map((group) => (
              <View key={group.key} style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: scaleFont(15.5) }]}>
                  {group.label}
                </Text>
                <View style={styles.list}>
                  {group.items.map((ev, i) => (
                    <EventCard key={`${ev.id}-${i}`} item={ev} last={i === group.items.length - 1} />
                  ))}
                </View>
              </View>
            ))
          )}

          {/* Başlamış ama bitmemiş uzun aralıklar (ör. dönem boyu dersler) */}
          {filteredOngoing.length > 0 ? (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: scaleFont(15.5) }]}>
                Devam Edenler
              </Text>
              <View style={styles.list}>
                {filteredOngoing.map((ev, i) => (
                  <EventCard key={`on-${ev.id}-${i}`} item={ev} last={i === filteredOngoing.length - 1} />
                ))}
              </View>
            </View>
          ) : null}

          {/* Geçmiş tarihler varsayılan olarak gizli; istenirse en altta açılır */}
          {filteredPast.length > 0 ? (
            <View style={styles.section}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: showPast }}
                onPress={() => setShowPast((v) => !v)}
                hitSlop={8}
                style={styles.pastToggle}
              >
                <Text style={[styles.pastToggleText, { color: colors.textSecondary, fontSize: scaleFont(13.5) }]}>
                  {showPast ? 'Geçmiş tarihleri gizle' : `Geçmiş tarihleri göster (${filteredPast.length})`}
                </Text>
                <Ionicons name={showPast ? 'chevron-up' : 'chevron-down'} size={15} color={colors.textSecondary} />
              </Pressable>
              {showPast ? (
                <View style={[styles.list, { opacity: 0.6 }]}>
                  {filteredPast.map((ev, i) => (
                    <EventCard key={`past-${ev.id}-${i}`} item={ev} last={i === filteredPast.length - 1} />
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}

          {events.length === 0 && imageData ? (
            <Pressable onPress={() => setImageOpen(true)} style={[styles.imageCard, { borderColor: colors.border }]}>
              <Image source={{ uri: imageData }} resizeMode="contain" style={styles.inlineImg} />
            </Pressable>
          ) : null}
        </ScrollView>
      )}

      {/* İsteğe Bağlı Takvim Görseli Modalı */}
      <Modal visible={imageOpen} transparent animationType="fade" onRequestClose={() => setImageOpen(false)}>
        {/* Modal tüm ekranı kaplar: kapat düğmesi çentik/Dynamic Island altına itilir */}
        <View style={[styles.modalBackdrop, { paddingTop: insets.top + 46, paddingBottom: insets.bottom }]}>
          <Pressable onPress={() => setImageOpen(false)} style={[styles.modalClose, { top: Math.max(44, insets.top + 8) }]}>
            <Ionicons name="close" size={22} color="#12234A" />
          </Pressable>
          <ScrollView maximumZoomScale={4} minimumZoomScale={1} contentContainerStyle={styles.modalScroll}>
            {imageData ? (
              <Image source={{ uri: imageData }} resizeMode="contain" style={styles.modalImg} />
            ) : null}
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  relText: { fontWeight: '700', marginTop: 2 },
  pastToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 6 },
  pastToggleText: { fontWeight: '700' },
  screen: { flex: 1, minHeight: 0 },
  topBar: {
    minHeight: 56,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  back: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  heading: { fontWeight: '800' },
  subHeading: { marginTop: 1 },
  imgBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  imgBtnText: { fontSize: 12, fontWeight: '700' },
  controlsWrap: { paddingTop: 10, gap: 8 },
  searchBox: {
    marginHorizontal: 14,
    minHeight: 42,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  searchInput: { flex: 1, minWidth: 0, paddingVertical: 6 },
  clearBtn: { flexShrink: 0, padding: 2 },
  chipsRow: { paddingHorizontal: 14, gap: 7, paddingBottom: 4 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontWeight: '700' },
  skeletonWrap: { padding: 16, gap: 10 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 12 },
  empty: { textAlign: 'center', lineHeight: 22 },
  scrollContent: { padding: 14, gap: 18, paddingBottom: 32 },
  section: { gap: 8 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: { fontWeight: '800' },
  sectionHint: { marginTop: -4 },
  list: {},
  card: { paddingVertical: 12, gap: 5 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  catText: { fontWeight: '700', letterSpacing: 0.3, textTransform: 'uppercase' },
  dateText: { fontWeight: '800', textAlign: 'right', flexShrink: 1 },
  cardTitle: { fontWeight: '700', lineHeight: 20 },
  noResult: { textAlign: 'center', marginTop: 28 },
  imageCard: { borderWidth: 1, borderRadius: 12, overflow: 'hidden', padding: 8 },
  inlineImg: { width: '100%', height: 420 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(5,8,16,0.95)' },
  modalClose: {
    position: 'absolute',
    right: 16,
    zIndex: 10,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#DFC070',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScroll: { flexGrow: 1, justifyContent: 'center', padding: 12 },
  modalImg: { width: '100%', height: 560 },
});
