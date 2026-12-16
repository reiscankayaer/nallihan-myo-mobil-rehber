/*
================================================================================
DOSYA: mobile/app/yonetim.js
NE YAPAR?
  Nallıhan MYO Akademik Kadrosunu program başlıklarına göre (Bilgisayar
  Programcılığı, Elektronik Teknolojisi, Yenilenebilir Enerji Teknikerliği,
  Elektrik Enerjisi Üretim, İletim ve Dağıtımı) ve Yönetim/İdari Kadroyu iki
  sekmede listeler. Tek dokunuşla santral araması, e-posta ve AVESİS özgeçmiş
  bağlantısı sunar. Görev/program bilgisi rozet değil sade alt satırdır;
  seçili sekme ve AVESİS düğmesi renklerini useTheme() token'larından alır.
================================================================================
*/

import { useMemo, useState } from 'react';
import {
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { collection, onSnapshot } from 'firebase/firestore';
import Ionicons from '@expo/vector-icons/Ionicons';

import { normalizeTurkish } from '../src/features/campus/CampusSearch';
import LogoWatermark from '../src/shared/components/LogoWatermark';
import ScalePressable from '../src/shared/components/ScalePressable';
import { SkeletonList } from '../src/shared/components/Skeleton';
import { db } from '../src/shared/services/firebase';
import { useTheme } from '../src/shared/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../src/shared/utils/offlineCache';

const SWITCHBOARD_DISPLAY = '0312 785 60 60';
const SWITCHBOARD_TEL = '+903127856060';

const TABS = [
  { id: 'akademisyen', label: 'Akademik Kadro', icon: 'people-outline' },
  { id: 'yonetim', label: 'Yönetim & İdari', icon: 'ribbon-outline' },
];

const OFFICIAL_FALLBACK = [
  {
    id: 'ayhan-aydin',
    category: 'akademisyen',
    title: 'Dr. Öğr. Üyesi',
    name: 'Ayhan Aydın',
    roleTitle: 'Öğretim Üyesi',
    department: 'Bilgisayar Programcılığı Programı',
    extension: '113',
    email: 'ayaydin@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/ayaydin',
    order: 10,
  },
  {
    id: 'ufuk-tanyeri',
    category: 'akademisyen',
    title: 'Öğr. Gör. Dr.',
    name: 'Ufuk Tanyeri',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Bilgisayar Programcılığı Programı',
    extension: '120',
    email: 'ufuktanyeri@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/ufuktanyeri',
    order: 20,
  },
  {
    id: 'salih-erdurucan',
    category: 'akademisyen',
    title: 'Öğr. Gör.',
    name: 'Salih Erdurucan',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Bilgisayar Programcılığı Programı',
    extension: '122',
    email: 'serdurucan@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/serdurucan',
    order: 30,
  },
  {
    id: 'taner-dindar',
    category: 'akademisyen',
    title: 'Öğr. Gör. Dr.',
    name: 'Taner Dindar',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Elektronik Teknolojisi Programı',
    extension: '126',
    email: 'tdindar@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/tdindar',
    order: 40,
  },
  {
    id: 'helin-kahriman',
    category: 'akademisyen',
    title: 'Öğr. Gör.',
    name: 'Helin Kahrıman',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Elektronik Teknolojisi Programı',
    extension: '117',
    email: 'helinkahriman@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/helinkahriman',
    order: 50,
  },
  {
    id: 'emre-alp',
    category: 'akademisyen',
    title: 'Öğr. Gör.',
    name: 'Emre Alp',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Elektronik Teknolojisi Programı',
    extension: '130',
    email: 'ealp@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/ealp',
    order: 60,
  },
  {
    id: 'kuray-yurtbay',
    category: 'akademisyen',
    title: 'Öğr. Gör.',
    name: 'Kuray Yurtbay',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Yenilenebilir Enerji Teknikerliği Programı',
    extension: '117',
    email: 'kurayyurtbay@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/kurayyurtbay',
    order: 70,
  },
  {
    id: 'ruveyda-nur-kaplan',
    category: 'akademisyen',
    title: 'Öğr. Gör.',
    name: 'Rüveyda Nur Kaplan',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Yenilenebilir Enerji Teknikerliği Programı',
    extension: '117',
    email: 'ruveydanurkaplan@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/ruveydanurkaplan',
    order: 80,
  },
  {
    id: 'izzet-yavuz',
    category: 'akademisyen',
    title: 'Öğr. Gör.',
    name: 'İzzet Yavuz',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Elektrik Enerjisi Üretim, İletim ve Dağıtımı Programı',
    extension: '117',
    email: 'izzetyavuz@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/izzetyavuz',
    order: 90,
  },
  {
    id: 'guney-ugurlu',
    category: 'akademisyen',
    title: 'Öğr. Gör.',
    name: 'Güney Uğurlu',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Elektrik Enerjisi Üretim, İletim ve Dağıtımı Programı',
    extension: '117',
    email: 'gugurlu@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/gugurlu',
    order: 100,
  },
  {
    id: 'hayrettin-portakal',
    category: 'yonetim',
    title: '',
    name: 'Hayrettin Portakal',
    roleTitle: 'Yüksekokul Sekreteri Vekili / Mali İşler',
    department: 'Bilgisayar İşletmeni',
    extension: '112 / 119',
    email: 'portakal@ankara.edu.tr',
    avesisUrl: '',
    order: 10,
  },
  {
    id: 'selcuk-vefa-koksal',
    category: 'yonetim',
    title: '',
    name: 'Selçuk Vefa Köksal',
    roleTitle: 'Öğrenci İşleri',
    department: 'Büro Personeli',
    extension: '114',
    email: '',
    avesisUrl: '',
    order: 20,
  },
  {
    id: 'sabire-sapmaz',
    category: 'yonetim',
    title: '',
    name: 'Sabire Sapmaz',
    roleTitle: 'Personel İşleri',
    department: 'Sürekli İşçi',
    extension: '111',
    email: '',
    avesisUrl: '',
    order: 30,
  },
];

function readText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function mailHref(email) {
  // Yalnızca düz adres: ?, &, %, boşluk, virgül vb. ile mailto parametresi eklenemez
  if (!/^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(email)) return '';
  return `mailto:${email}`;
}

function safeWebHref(url) {
  if (!/^https?:\/\//i.test(url)) return '';
  return url;
}

function deriveAvesisUrl(item) {
  const direct = safeWebHref(readText(item.avesisUrl));
  if (direct) return direct;
  if (item.category === 'akademisyen' && item.email.endsWith('@ankara.edu.tr')) {
    const slug = item.email.split('@')[0].trim();
    if (slug) return `https://avesis.ankara.edu.tr/${slug}`;
  }
  return '';
}

function listenStaff(onNext, onError) {
  return onSnapshot(
    collection(db, 'staff'),
    (snapshot) => {
      const items = snapshot.docs.map((item) => {
        const data = item.data();
        const order = Number(data.order);
        return {
          id: item.id,
          category: data.category === 'akademisyen' ? 'akademisyen' : 'yonetim',
          title: readText(data.title),
          name: readText(data.name),
          roleTitle: readText(data.roleTitle),
          department: readText(data.department),
          extension: readText(data.extension),
          email: readText(data.email),
          avesisUrl: readText(data.avesisUrl),
          order: Number.isFinite(order) ? order : 0,
        };
      });
      items.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'tr'));
      onNext(items);
    },
    onError,
  );
}

function StaffCard({ item, hideDeptBadge = false }) {
  const { colors, scaleFont } = useTheme();
  const href = mailHref(item.email);
  const avesis = deriveAvesisUrl(item);
  const heading = [item.title, item.name].filter(Boolean).join(' ') || 'Adsız kayıt';

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.name, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>
        {heading}
      </Text>

      {/* Görev ve program: rozet yerine sade alt satır */}
      {item.roleTitle || (item.department && !hideDeptBadge) ? (
        <Text style={[styles.meta, { fontSize: scaleFont(12.5) }]}>
          {item.roleTitle ? (
            <Text style={[styles.metaRole, { color: colors.accent }]}>{item.roleTitle}</Text>
          ) : null}
          {item.roleTitle && item.department && !hideDeptBadge ? (
            <Text style={{ color: colors.textSecondary }}>{'  ·  '}</Text>
          ) : null}
          {item.department && !hideDeptBadge ? (
            <Text style={{ color: colors.textSecondary }}>{item.department}</Text>
          ) : null}
        </Text>
      ) : null}

      {item.extension ? (
        <View style={styles.infoRow}>
          <Ionicons name="call-outline" size={14} color={colors.accent} />
          <Text style={[styles.infoText, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
            {SWITCHBOARD_DISPLAY} — Dahili {item.extension}
          </Text>
        </View>
      ) : null}

      {item.email ? (
        <View style={styles.infoRow}>
          <Ionicons name="mail-outline" size={14} color={colors.accent} />
          <Text style={[styles.infoText, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
            {item.email}
          </Text>
        </View>
      ) : null}

      <View style={styles.actionsRow}>
        {item.extension ? (
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={`${heading} için santrali ara, dahili ${item.extension}`}
            onPress={() => Linking.openURL(`tel:${SWITCHBOARD_TEL}`)}
            style={[styles.actionBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
          >
            <Ionicons name="call" size={14} color={colors.accent} />
            <Text style={[styles.actionLabel, { color: colors.textPrimary, fontSize: scaleFont(12) }]}>
              Ara ({item.extension})
            </Text>
          </ScalePressable>
        ) : null}

        {href ? (
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={`${heading} e-posta gönder`}
            onPress={() => Linking.openURL(href)}
            style={[styles.actionBtn, { borderColor: colors.accent, backgroundColor: colors.accentSoft }]}
          >
            <Ionicons name="mail" size={14} color={colors.accent} />
            <Text style={[styles.actionLabel, { color: colors.textPrimary, fontSize: scaleFont(12) }]}>
              E-posta
            </Text>
          </ScalePressable>
        ) : null}

        {avesis ? (
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={`${heading} AVESİS özgeçmişini görüntüle`}
            onPress={() => Linking.openURL(avesis)}
            style={[styles.actionBtn, { backgroundColor: colors.primary, borderColor: colors.accent }]}
          >
            <Ionicons name="school" size={14} color={colors.accentLight} />
            <Text style={[styles.avesisLabel, { color: colors.onPrimary, fontSize: scaleFont(12) }]}>
              AVESİS
            </Text>
            <Ionicons name="open-outline" size={12} color={colors.accentLight} />
          </ScalePressable>
        ) : null}
      </View>
    </View>
  );
}

export default function YonetimScreen() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  const staff = useFirestoreWithCache('staff-v3', listenStaff);
  const [tab, setTab] = useState('akademisyen');
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const remoteItems = Array.isArray(staff.data) ? staff.data : [];
  const items = remoteItems.length > 0 ? remoteItems : OFFICIAL_FALLBACK;
  const folded = normalizeTurkish(query);

  const rows = useMemo(() => {
    const group = items.filter((item) => item.category === tab);
    if (!folded) return group;
    return group.filter((item) =>
      normalizeTurkish(
        `${item.title} ${item.name} ${item.roleTitle} ${item.department} ${item.extension} ${item.email}`,
      ).includes(folded),
    );
  }, [folded, items, tab]);

  // Akademik kadroyu sitedeki gibi program başlıklarına göre grupla
  const academicGroups = useMemo(() => {
    if (tab !== 'akademisyen') return [];
    const map = new Map();
    for (const item of rows) {
      const key = item.department || 'Diğer Programlar';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    }
    return Array.from(map.entries()).map(([program, members]) => ({ program, members }));
  }, [rows, tab]);

  async function handleRefresh() {
    setRefreshing(true);
    await staff.refresh();
    setRefreshing(false);
  }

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
        <Text
          accessibilityRole="header"
          style={[styles.heading, { color: colors.textPrimary, fontSize: scaleFont(19) }]}
        >
          Okul Yönetimi ve Kadro
        </Text>
      </View>

      <OfflineBanner visible={staff.isOffline} />

      <View style={[styles.switchboardBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.sbTitle, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
            Okul Santrali: {SWITCHBOARD_DISPLAY}
          </Text>
          <Text style={[styles.sbNote, { color: colors.textSecondary, fontSize: scaleFont(11.5) }]}>
            Tüm dahili numaralara santral üzerinden ulaşabilirsiniz.
          </Text>
        </View>
        <ScalePressable
          onPress={() => Linking.openURL(`tel:${SWITCHBOARD_TEL}`)}
          style={styles.sbCallBtn}
        >
          <Ionicons name="call" size={14} color="#12234A" />
          <Text style={styles.sbCallText}>Santrali Ara</Text>
        </ScalePressable>
      </View>

      <View style={styles.tabs}>
        {TABS.map((item) => {
          const selected = tab === item.id;
          return (
            <ScalePressable
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              haptic="selection"
              onPress={() => setTab(item.id)}
              style={[
                styles.tab,
                {
                  borderColor: selected ? colors.accent : colors.border,
                  backgroundColor: selected ? colors.primary : colors.card,
                },
              ]}
            >
              <Ionicons
                name={item.icon}
                size={16}
                color={selected ? colors.accentLight : colors.textSecondary}
              />
              <Text
                style={[
                  styles.tabLabel,
                  { color: selected ? colors.onPrimary : colors.textPrimary, fontSize: scaleFont(13) },
                ]}
              >
                {item.label}
              </Text>
            </ScalePressable>
          );
        })}
      </View>

      <View style={[styles.search, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="search" size={18} color={colors.accent} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="İsim, program, görev veya dahili ara..."
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel="Kadroda isim, program veya dahili ara"
          autoCorrect={false}
          autoCapitalize="none"
          style={[
            styles.searchInput,
            { color: colors.textPrimary, fontSize: scaleFont(14) },
            Platform.OS === 'web' ? { outlineStyle: 'none' } : null,
          ]}
        />
        {query ? (
          <ScalePressable onPress={() => setQuery('')} scaleTo={0.85} style={{ flexShrink: 0 }}>
            <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
          </ScalePressable>
        ) : null}
      </View>

      {!staff.ready && remoteItems.length === 0 && items.length === 0 ? (
        <SkeletonList count={4} lines={3} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.accent}
              colors={[colors.accent]}
            />
          }
        >
          {rows.length === 0 ? (
            <Text style={[styles.empty, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>
              Bu aramayla eşleşen kayıt bulunamadı.
            </Text>
          ) : tab === 'akademisyen' ? (
            academicGroups.map((group) => (
              <View key={group.program} style={styles.programSection}>
                <View style={styles.programHeader}>
                  <View style={[styles.programAccent, { backgroundColor: colors.accent }]} />
                  <Text style={[styles.programTitle, { color: colors.textPrimary, fontSize: scaleFont(14.5) }]}>
                    {group.program}
                  </Text>
                </View>
                {group.members.map((item) => (
                  <StaffCard key={item.id} item={item} hideDeptBadge />
                ))}
              </View>
            ))
          ) : (
            rows.map((item) => <StaffCard key={item.id} item={item} />)
          )}
        </ScrollView>
      )}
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
  heading: { fontWeight: '700', flex: 1 },
  switchboardBar: {
    marginHorizontal: 16,
    marginTop: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sbTitle: { fontWeight: '800' },
  sbNote: { marginTop: 2 },
  sbCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#DFC070',
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  sbCallText: { color: '#12234A', fontSize: 12, fontWeight: '800' },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 10 },
  tab: {
    flex: 1,
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  tabLabel: { fontWeight: '700', textAlign: 'center' },
  search: {
    minHeight: 44,
    marginHorizontal: 16,
    marginTop: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  searchInput: { flex: 1, minWidth: 0, minHeight: 40 },
  list: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 28, gap: 14 },
  programSection: { gap: 10 },
  programHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  programAccent: { width: 4, height: 18, borderRadius: 2 },
  programTitle: { flex: 1, fontWeight: '800' },
  empty: { lineHeight: 22, textAlign: 'center', paddingTop: 20 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 8 },
  name: { fontWeight: '800' },
  meta: { lineHeight: 18, fontWeight: '600' },
  metaRole: { fontWeight: '800' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  infoText: { flex: 1, lineHeight: 19 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  actionBtn: {
    minHeight: 36,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  actionLabel: { fontWeight: '700' },
  avesisLabel: { fontWeight: '800' },
});
