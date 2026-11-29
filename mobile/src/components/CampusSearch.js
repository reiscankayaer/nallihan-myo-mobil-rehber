/*
MİMARİ GEREKÇE
Arama kutusu sayfanın kaydırıcısı değildir. Kampüs şeridinin hemen
altında durur. Birim, yer ve bölüm aynı kutuda aranır. Boş kutu bütün
binayı dökmez. Sonuç, kutunun altında açılır ve sayfayla birlikte kayar.
İkinci bir dikey liste kurulmaz.

PERFORMANS NOTU
Türkçe sadeleştirme her tuşta bütün cümleler için yeniden yapılmaz.
Katalog, birim ve bölüm sayısı kadar bir kez kurulur. Telefon değişince
yalnızca Öğrenci İşleri satırı yenilenir. Sonuçlar düz View olarak
basılır. FlatList, dıştaki sayfa kaydırıcısının içine girmez.

NASIL ÇALIŞIR?
normalizeTurkish harfi katlar. filterCampusUnits boş sorguda boş dizi
döner. Öğrenci İşleri satırında Ara, tel bağlantısını açar. Numara
settings/contact belgesinden gelir. Belge yoksa yüksekokulun yayımlı
santrali kullanılır.
*/
import { useMemo, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import { CAMPUS_UNITS } from '../data/campusData';
import { PROGRAMS } from '../data/programsData';
import { useTheme } from '../context/ThemeContext';

const PLACE_CATEGORIES = new Set(['derslik', 'lab', 'sosyal']);

/*
MİMARİ GEREKÇE
Türkçe aramada iki ayrı sorun vardır. Birincisi İ/i ve I/ı ayrımıdır.
İkincisi öğrencinin ç yerine c, ğ yerine g yazmasıdır. İkisi de katlanır.
Böylece "ogrenci", "Öğrenci" ve "OGRENCI" aynı kapıya çıkar.

PERFORMANS NOTU
Fonksiyon kısadır ve safdır. Ağ, bellek veya çizim yapmaz.

NASIL ÇALIŞIR?
Önce büyük İ, noktası korunarak i yapılır. Sonra tr-TR küçük harfe çevrilir.
Ardından ı ve i tek i'de birleşir. ç, ğ, ö, ş, ü noktasız karşılığına iner.
*/
export function normalizeTurkish(value) {
  return String(value ?? '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .trim();
}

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
  return [...units, ...programs];
}

export function filterCampusUnits(rawQuery) {
  const query = normalizeTurkish(rawQuery);
  if (!query) return [];
  return buildCatalog(null).filter((item) => item.kind !== 'program' && item.searchKey.includes(query));
}

function SearchRow({ item, onOpenPrograms }) {
  const { colors, scaleFont } = useTheme();
  const router = useRouter();

  return (
    <View style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.rowTop}>
        <Text style={[styles.rowTitle, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>{item.title}</Text>
        <View style={[styles.badge, { backgroundColor: colors.accent }]}>
          <Text style={[styles.badgeText, { color: colors.primary, fontSize: scaleFont(12) }]}>{item.badge}</Text>
        </View>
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
            style={[styles.call, { backgroundColor: colors.primary }]}
          >
            <Ionicons name="call" size={16} color={colors.onPrimary} />
            <Text style={[styles.callLabel, { color: colors.onPrimary, fontSize: scaleFont(14) }]}>Ara</Text>
          </Pressable>
        </View>
      ) : null}
      {item.kind === 'program' ? (
        <Pressable accessibilityRole="button" onPress={() => (onOpenPrograms ? onOpenPrograms() : router.push('/bolumler'))}>
          <Text style={[styles.link, { color: colors.accent, fontSize: scaleFont(13) }]}>Bölümlerimiz</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default function CampusSearch({ phone, onOpenPrograms }) {
  const { colors, scaleFont } = useTheme();
  const [query, setQuery] = useState('');
  const catalog = useMemo(() => buildCatalog(phone), [phone]);
  const results = useMemo(() => {
    const folded = normalizeTurkish(query);
    if (!folded) return [];
    return catalog.filter((item) => item.searchKey.includes(folded));
  }, [catalog, query]);

  return (
    <View style={styles.wrap}>
      <Text accessibilityRole="header" style={[styles.section, { color: colors.textPrimary, fontSize: scaleFont(22) }]}>
        Ara
      </Text>
      <View style={[styles.field, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="search" size={20} color={colors.accent} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Öğrenci işleri, bölüm, derslik"
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel="Kampüste birim, bölüm veya yer ara"
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          style={[
            styles.input,
            { color: colors.textPrimary, fontSize: scaleFont(16) },
            Platform.OS === 'web' ? { outlineStyle: 'none' } : null,
          ]}
        />
        {query.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Aramayı temizle"
            onPress={() => setQuery('')}
            hitSlop={8}
            style={styles.clear}
          >
            <Ionicons name="close" size={20} color={colors.textPrimary} />
          </Pressable>
        ) : null}
      </View>
      {query.length > 0 ? (
        <Text style={[styles.count, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
          {results.length === 0 ? 'Bu aramayla eşleşen kayıt yok.' : `${results.length} kayıt bulundu.`}
        </Text>
      ) : (
        <Text style={[styles.count, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
          Birim, yer veya bölüm adı yazın.
        </Text>
      )}
      <View style={styles.results}>
        {results.map((item) => (
          <SearchRow key={`${item.kind}-${item.id}`} item={item} onOpenPrograms={onOpenPrograms} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  section: {
    fontWeight: '700',
  },
  field: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    minHeight: 44,
    paddingVertical: 8,
  },
  clear: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    lineHeight: 18,
  },
  results: {
    gap: 8,
  },
  row: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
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
  badge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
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
    minHeight: 44,
    borderRadius: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  callLabel: {
    fontWeight: '700',
  },
  link: {
    marginTop: 4,
    fontWeight: '700',
  },
});
