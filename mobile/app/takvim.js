/*
================================================================================
DOSYA: mobile/app/takvim.js
NE YAPAR?
  Admin panelinden PDF/DOCX olarak yüklenen Akademik Takvim satırlarını
  aranabilir ve filtrelenebilir kartlar hâlinde sunar. Okul açılışı, uyum
  haftası, vizeler, finaller ve tatiller üstte "Öne Çıkan Tarihler" bölümünde
  vurgulanır. İsteğe bağlı eklenen takvim görseli de tam ekran açılabilir.
  Kartlarda kategori ve tarih balonsuz, düz yazıdır; kategori rengi yalnız
  ikon ve sol çizgidedir ve tema token'larından (useTheme) gelir.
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

// Kategori tonu: mor/turuncu yerine tema token'ları (lacivert-altın kimliği).
// tone değeri EventCard içinde colors'tan çözülür; açık/koyu modda okunur kalır.
const CATEGORY_INFO = {
  acilis: { label: 'Okul Açılışı', icon: 'school-outline', tone: 'accent' },
  uyum: { label: 'Uyum Haftası', icon: 'sparkles-outline', tone: 'accent' },
  vize: { label: 'Vize', icon: 'document-text-outline', tone: 'danger' },
  final: { label: 'Final', icon: 'ribbon-outline', tone: 'danger' },
  butunleme: { label: 'Bütünleme', icon: 'refresh-circle-outline', tone: 'danger' },
  tatil: { label: 'Tatil', icon: 'sunny-outline', tone: 'success' },
  kayit: { label: 'Kayıt / Ders', icon: 'clipboard-outline', tone: 'navy' },
  diger: { label: 'Genel', icon: 'calendar-outline', tone: 'muted' },
};

function toneColor(tone, colors, isDark) {
  if (tone === 'accent') return colors.accent;
  if (tone === 'danger') return colors.danger;
  if (tone === 'success') return colors.success;
  if (tone === 'navy') return isDark ? '#8FB0EA' : '#12234A';
  return colors.textSecondary;
}

const TERM_ORDER = [
  { key: 'guz', label: 'Güz Yarıyılı' },
  { key: 'bahar', label: 'Bahar Yarıyılı' },
  { key: 'genel', label: 'Genel ve Resmi Tatiller' },
];

const FILTERS = [
  { id: 'all', label: 'Tümü' },
  { id: 'featured', label: 'Öne Çıkanlar' },
  { id: 'exams', label: 'Sınavlar' },
  { id: 'opening', label: 'Açılış & Uyum' },
  { id: 'tatil', label: 'Tatiller' },
  { id: 'guz', label: 'Güz' },
  { id: 'bahar', label: 'Bahar' },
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

function EventCard({ item, highlight }) {
  const { colors, isDark, scaleFont } = useTheme();
  const meta = CATEGORY_INFO[item.category] || CATEGORY_INFO.diger;
  const tone = toneColor(meta.tone, colors, isDark);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: highlight ? colors.accent : colors.border,
          borderLeftColor: tone,
        },
      ]}
    >
      {/* Kategori ve tarih: balon yok, etiket + değer düz yazı */}
      <View style={styles.cardTop}>
        <View style={styles.catRow}>
          <Ionicons name={meta.icon} size={14} color={tone} />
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

  const title = calendar.data?.title || 'Akademik Takvim';
  const events = calendar.data?.events || [];
  const imageData = calendar.data?.imageData || '';

  const featuredEvents = useMemo(
    () => events.filter((ev) => ev.featured),
    [events],
  );

  const filteredEvents = useMemo(() => {
    const q = normalizeTurkish(query);
    return events.filter((ev) => {
      if (filter === 'featured' && !ev.featured) return false;
      if (filter === 'exams' && !['vize', 'final', 'butunleme'].includes(ev.category)) return false;
      if (filter === 'opening' && !['acilis', 'uyum'].includes(ev.category)) return false;
      if (filter === 'tatil' && ev.category !== 'tatil') return false;
      if (filter === 'guz' && ev.term !== 'guz') return false;
      if (filter === 'bahar' && ev.term !== 'bahar') return false;
      if (!q) return true;

      const meta = CATEGORY_INFO[ev.category] || CATEGORY_INFO.diger;
      const hay = normalizeTurkish(`${ev.title} ${ev.dateText} ${meta.label} ${ev.term}`);
      return hay.includes(q);
    });
  }, [events, query, filter]);

  const groupedByTerm = useMemo(() => {
    return TERM_ORDER.map((term) => ({
      ...term,
      items: filteredEvents.filter((ev) => (ev.term || 'genel') === term.key),
    })).filter((g) => g.items.length > 0);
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
          onPress={() => router.back()}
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
                <Ionicons name="star" size={16} color={colors.accent} />
                <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: scaleFont(15.5) }]}>
                  Öne Çıkan Tarihler
                </Text>
              </View>
              <Text style={[styles.sectionHint, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
                Okul açılışı, uyum haftası, vizeler, finaller ve resmi tatiller
              </Text>
              <View style={styles.list}>
                {featuredEvents.map((ev) => (
                  <EventCard key={`feat-${ev.id}`} item={ev} highlight />
                ))}
              </View>
            </View>
          ) : null}

          {/* Dönemlere göre tüm / filtrelenmiş liste */}
          {groupedByTerm.length === 0 && events.length > 0 ? (
            <Text style={[styles.noResult, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
              Aramanızla eşleşen akademik takvim kaydı bulunamadı.
            </Text>
          ) : (
            groupedByTerm.map((group) => (
              <View key={group.key} style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: scaleFont(15.5) }]}>
                  {group.label} ({group.items.length})
                </Text>
                <View style={styles.list}>
                  {group.items.map((ev) => (
                    <EventCard key={ev.id} item={ev} highlight={false} />
                  ))}
                </View>
              </View>
            ))
          )}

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
  list: { gap: 8 },
  card: {
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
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
