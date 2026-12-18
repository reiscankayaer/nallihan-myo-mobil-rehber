import { normalizeTurkish } from '../../shared/utils/turkishText';
/*
================================================================================
DOSYA: mobile/src/features/campus/CampusSearch.js
NE YAPAR?
  Üst bardaki büyüteç ikonuna basınca açılan hızlı kampüs arama modalıdır.
  Bölümler, iletişim ve kampüs başlıklarında Türkçe karakter duyarsız (ç/c,
  ğ/g, ı/i, ö/o, ş/s, ü/u) anlık filtreleme yapar.

ÖNEMLİ FONKSİYONLAR:
  - normalizeTurkish(text): Türkçe harfleri standart küçük harfe indirger;
    Okul Yönetimi ekranı da akademisyen aramasında bu fonksiyonu ortak kullanır.
================================================================================
*/

import { useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import LogoWatermark from '../../shared/components/LogoWatermark';

import { CAMPUS_UNITS } from './campusData';
import { PROGRAMS } from './programsData';
import { useTheme } from '../../shared/context/ThemeContext';

const PLACE_CATEGORIES = new Set(['derslik', 'lab', 'sosyal']);

const QUICK_SUGGESTIONS = ['Öğrenci İşleri', 'Bilgisayar', 'Kütüphane', 'Takvim', 'Yönetim'];

const QUICK_PAGES = [
  {
    id: 'page-yoklama',
    kind: 'page',
    title: 'Yoklama',
    subtitle: 'QR kodla derse katılım',
    description: 'Derste tahtaya yansıtılan QR kodu okutarak yoklama ver.',
    badge: 'Sayfa',
    route: '/yoklama',
    keywords: ['yoklama', 'qr', 'karekod', 'devamsizlik', 'burdayim', 'katilim'],
  },
  {
    id: 'page-takvim',
    kind: 'page',
    title: 'Akademik Takvim',
    subtitle: 'Sınav, kayıt ve tatil tarihleri',
    description: 'Güncel eğitim-öğretim yılı akademik takvimine git.',
    badge: 'Sayfa',
    route: '/takvim',
    keywords: ['takvim', 'sinav', 'vize', 'final', 'tatil', 'kayit'],
  },
  {
    id: 'page-yonetim',
    kind: 'page',
    title: 'Okul Yönetimi & Akademisyenler',
    subtitle: 'İdari kadro ve öğretim elemanları',
    description: 'Müdür, müdür yardımcıları ve bölüm hocalarını görüntüle.',
    badge: 'Sayfa',
    route: '/yonetim',
    keywords: ['yonetim', 'mudur', 'hoca', 'akademisyen', 'ogretim', 'kadro'],
  },
  {
    id: 'page-obs',
    kind: 'page',
    title: 'OBS Öğrenci Bilgi Sistemi',
    subtitle: 'obs.ankara.edu.tr',
    description: 'Ders seçimi, not görüntüleme ve transkript portalını aç.',
    badge: 'Bağlantı',
    href: 'https://obs.ankara.edu.tr',
    keywords: ['obs', 'not', 'ders', 'transkript', 'giris'],
  },
];

export { normalizeTurkish };

function kindOf(unit) {
  if (unit.id === 'ogrenci-isleri') return 'affairs';
  if (PLACE_CATEGORIES.has(unit.category)) return 'place';
  return 'unit';
}

function badgeOf(kind) {
  if (kind === 'affairs') return 'Öğrenci İşleri';
  if (kind === 'place') return 'Yer';
  if (kind === 'program') return 'Bölüm';
  return 'Birim';
}

function buildCatalog(phone) {
  const units = CAMPUS_UNITS.map((unit) => {
    const kind = kindOf(unit);
    return {
      id: unit.id,
      kind,
      title: unit.name,
      subtitle: `${unit.floor} · ${unit.workingHours}`,
      description: unit.description,
      badge: badgeOf(kind),
      phone: kind === 'affairs' ? phone : null,
      searchKey: normalizeTurkish(
        [unit.name, unit.floor, unit.category, unit.description, unit.workingHours, ...(unit.keywords || [])].join(' '),
      ),
    };
  });

  const programs = PROGRAMS.map((program) => ({
    id: program.id,
    kind: 'program',
    title: program.name,
    subtitle: `${program.duration} · ÖSYM ${program.osymCode}`,
    description: program.employment,
    badge: 'Bölüm',
    phone: null,
    searchKey: normalizeTurkish([program.name, program.osymCode, program.labs, program.employment].join(' ')),
  }));

  const pages = QUICK_PAGES.map((page) => ({
    ...page,
    phone: null,
    searchKey: normalizeTurkish([page.title, page.subtitle, page.description, ...page.keywords].join(' ')),
  }));

  return [...units, ...programs, ...pages];
}

export function filterCampusUnits(rawQuery) {
  const query = normalizeTurkish(rawQuery);
  if (!query) return [];
  return buildCatalog(null).filter((item) => item.kind !== 'program' && item.kind !== 'page' && item.searchKey.includes(query));
}

function SearchRow({ item, onClose, onOpenPrograms }) {
  const { colors, scaleFont } = useTheme();
  const router = useRouter();

  const handlePress = () => {
    if (item.kind === 'program') {
      onClose();
      if (onOpenPrograms) onOpenPrograms();
      else router.push('/bolumler');
      return;
    }
    if (item.route) {
      onClose();
      router.push(item.route);
      return;
    }
    if (item.href) {
      onClose();
      Linking.openURL(item.href);
    }
  };

  const clickable = item.kind === 'program' || Boolean(item.route) || Boolean(item.href);

  return (
    <Pressable
      disabled={!clickable}
      onPress={clickable ? handlePress : undefined}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.border },
        pressed && clickable && { backgroundColor: colors.chip },
      ]}
    >
      <View style={styles.rowTop}>
        <Text style={[styles.rowTitle, { color: colors.navy, fontSize: scaleFont(16) }]}>{item.title}</Text>
        <Text style={[styles.badgeText, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>{item.badge}</Text>
      </View>

      <Text style={[styles.meta, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>{item.subtitle}</Text>
      <Text numberOfLines={2} style={[styles.description, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
        {item.description}
      </Text>

      {item.phone ? (
        <View style={styles.phoneRow}>
          <Text style={[styles.phone, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>{item.phone.display}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Öğrenci İşleri ${item.phone.display} ara`}
            onPress={() => Linking.openURL(`tel:${item.phone.tel}`)}
            hitSlop={8}
            style={styles.call}
          >
            <Ionicons name="call-outline" size={16} color={colors.navy} />
            <Text style={[styles.callLabel, { color: colors.navy, fontSize: scaleFont(14) }]}>Ara</Text>
          </Pressable>
        </View>
      ) : null}

      {clickable ? (
        <View style={styles.goRow}>
          <Text style={[styles.link, { color: colors.navy, fontSize: scaleFont(13) }]}>
            {item.kind === 'program' ? 'Bölümlerimize git' : 'Aç'}
          </Text>
          <Ionicons name="chevron-forward" size={15} color={colors.navy} />
        </View>
      ) : null}
    </Pressable>
  );
}

export default function CampusSearch({ visible = false, onClose = () => {}, phone, onOpenPrograms }) {
  const insets = useSafeAreaInsets();
  const { colors, scaleFont } = useTheme();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!visible) setQuery('');
  }, [visible]);

  const catalog = useMemo(() => buildCatalog(phone), [phone]);
  const results = useMemo(() => {
    const folded = normalizeTurkish(query);
    if (!folded) return [];
    return catalog.filter((item) => item.searchKey.includes(folded));
  }, [catalog, query]);

  return (
    <Modal visible={visible} animationType="fade" transparent={false} onRequestClose={onClose}>
      <View style={[styles.modalRoot, { backgroundColor: colors.background }]}>
        {/* Arka planda yarısı görünen saydam üniversite logosu */}
        <LogoWatermark />
        {/* Kurumsal Lacivert Üst Arama Çubuğu */}
        <View style={[styles.searchHeader, { paddingTop: Math.max(insets.top, 12) }]}>
          <View style={styles.inputBox}>
            <Ionicons name="search" size={19} color="rgba(255, 255, 255, 0.8)" />
            <TextInput
              autoFocus
              value={query}
              onChangeText={setQuery}
              placeholder="Birim, bölüm, derslik veya sayfa ara..."
              placeholderTextColor="rgba(255, 255, 255, 0.65)"
              accessibilityLabel="Kampüste birim, bölüm veya yer ara"
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              style={[
                styles.input,
                { fontSize: scaleFont(15) },
                Platform.OS === 'web' ? { outlineStyle: 'none' } : null,
              ]}
            />
            {query.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Aramayı temizle"
                onPress={() => setQuery('')}
                hitSlop={8}
                style={styles.clearBtn}
              >
                <Ionicons name="close-circle" size={19} color="rgba(255,255,255,0.75)" />
              </Pressable>
            ) : null}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Aramayı kapat"
            onPress={onClose}
            style={styles.cancelBtn}
          >
            <Text style={[styles.cancelText, { fontSize: scaleFont(14) }]}>Vazgeç</Text>
          </Pressable>
        </View>

        {/* Harf Harf Canlı Sonuç Listesi */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          {query.trim().length === 0 ? (
            <View style={styles.emptyBlock}>
              <Text style={[styles.emptyTitle, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
                Hızlı Aramalar
              </Text>
              <View style={[styles.list, { borderTopColor: colors.border }]}>
                {QUICK_SUGGESTIONS.map((word) => (
                  <Pressable
                    key={word}
                    accessibilityRole="button"
                    accessibilityLabel={`${word} ara`}
                    onPress={() => setQuery(word)}
                    style={({ pressed }) => [
                      styles.suggestRow,
                      { borderBottomColor: colors.border },
                      pressed && { backgroundColor: colors.chip },
                    ]}
                  >
                    <Ionicons name="search-outline" size={17} color={colors.textSecondary} />
                    <Text style={[styles.suggestText, { color: colors.textPrimary, fontSize: scaleFont(15.5) }]}>
                      {word}
                    </Text>
                    <Ionicons name="arrow-up-outline" size={16} color={colors.textSecondary} style={styles.fillArrow} />
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            <>
              <Text style={[styles.count, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
                {results.length === 0 ? `"${query}" için eşleşen kayıt bulunamadı.` : `${results.length} sonuç bulundu`}
              </Text>
              <View style={[styles.results, { borderTopColor: colors.border }]}>
                {results.map((item) => (
                  <SearchRow
                    key={`${item.kind}-${item.id}`}
                    item={item}
                    onClose={onClose}
                    onOpenPrograms={onOpenPrograms}
                  />
                ))}
              </View>
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
  },
  searchHeader: {
    backgroundColor: '#12234A',
    paddingHorizontal: 14,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inputBox: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    minHeight: 42,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    minWidth: 0,
    color: '#FFFFFF',
    minHeight: 40,
    paddingVertical: 6,
  },
  clearBtn: {
    flexShrink: 0,
    padding: 4,
  },
  cancelBtn: {
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  cancelText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 32,
  },
  emptyBlock: {
    gap: 10,
  },
  emptyTitle: {
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  suggestRow: {
    minHeight: 52,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  suggestText: {
    flex: 1,
    fontWeight: '500',
  },
  fillArrow: {
    transform: [{ rotate: '-45deg' }],
  },
  count: {
    fontWeight: '600',
  },
  results: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  row: {
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowTitle: {
    flex: 1,
    fontWeight: '700',
  },
  badgeText: {
    fontWeight: '700',
  },
  meta: {
    lineHeight: 18,
  },
  description: {
    lineHeight: 20,
  },
  phoneRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  phone: {
    flex: 1,
    fontWeight: '700',
  },
  call: {
    minHeight: 36,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  callLabel: {
    fontWeight: '700',
  },
  goRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  link: {
    fontWeight: '700',
  },
});