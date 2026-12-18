/*
================================================================================
DOSYA: mobile/app/yonetim.js
NE YAPAR?
  Nallıhan MYO kadrosunu iki sekmede listeler. İlk sekme "Yönetim": en üstte
  sabit olarak Yüksekokul Müdürü ve iki Müdür Yardımcısı, altında idari personel. İkinci sekme
  "Akademik Kadro": program başlıklarına göre (Bilgisayar Programcılığı,
  Elektronik Teknolojisi, Yenilenebilir Enerji, Elektrik Enerjisi).
  Diğer ekranlarla aynı sade dil: kart, balon ve altın rozet yok; kişiler ince
  çizgilerle ayrılır, Ara / E-posta / AVESİS düz metin bağlantılarıdır.

  YÖNETİM GÖREVİ: Müdür ve müdür yardımcıları admin panelindeki "Yönetim
  Görevi" alanından (staff.leadership: 'mudur' | 'mudur_yardimcisi') gelir.
  Hiçbir kayıtta bu alan yoksa LEADERSHIP listesi isimle eşlenir (yedek).
  Kişi akademisyen olarak kayıtlı olsa da Yönetim sekmesinin başına alınır ve
  görevi her iki sekmede de "Müdür" / "Müdür Yardımcısı" olarak gösterilir.
================================================================================
*/

import { useMemo, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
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

import PillTabs from '../src/shared/components/PillTabs';
import { normalizeTurkish } from '../src/features/campus/CampusSearch';
import { joinKeepWords } from '../src/shared/components/FeatureList';
import LogoWatermark from '../src/shared/components/LogoWatermark';
import { SkeletonList } from '../src/shared/components/Skeleton';
import { db } from '../src/shared/services/firebase';
import { useTheme } from '../src/shared/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../src/shared/utils/offlineCache';

const SWITCHBOARD_DISPLAY = '0312 785 60 60';
const SWITCHBOARD_TEL = '+903127856060';

const TABS = [
  { id: 'yonetim', label: 'Yönetim' },
  { id: 'akademisyen', label: 'Akademik Kadro' },
];

// Yedek yönetim listesi: admin panelinde hiçbir kişiye görev atanmamışsa kullanılır
const LEADERSHIP = [
  { name: 'Ayhan Aydın', roleTitle: 'Yüksekokul Müdürü' },
  { name: 'Helin Kahrıman', roleTitle: 'Müdür Yardımcısı' },
  { name: 'Emre Alp', roleTitle: 'Müdür Yardımcısı' },
];

const LEADERSHIP_TITLES = { mudur: 'Yüksekokul Müdürü', mudur_yardimcisi: 'Müdür Yardımcısı' };
const LEADERSHIP_RANK = { mudur: 0, mudur_yardimcisi: 1 };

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
          leadership: LEADERSHIP_TITLES[data.leadership] ? data.leadership : '',
          order: Number.isFinite(order) ? order : 0,
        };
      });
      items.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'tr'));
      onNext(items);
    },
    onError,
  );
}

function leaderFor(item) {
  const key = normalizeTurkish(item.name);
  return LEADERSHIP.findIndex((leader) => normalizeTurkish(leader.name) === key);
}

// Müdür / müdür yardımcısı görevini kişinin kaydına işler (iki sekmede de görünür).
// Admin panelinde görev atanmışsa o kullanılır; yoksa yedek LEADERSHIP listesi.
function withLeadership(items) {
  if (items.some((item) => item.leadership)) {
    return items.map((item) =>
      item.leadership
        ? { ...item, roleTitle: LEADERSHIP_TITLES[item.leadership], leaderRank: LEADERSHIP_RANK[item.leadership] }
        : item,
    );
  }
  return items.map((item) => {
    const index = leaderFor(item);
    return index === -1
      ? item
      : { ...item, roleTitle: LEADERSHIP[index].roleTitle, leaderRank: index === 0 ? 0 : 1 };
  });
}

// Yönetim sekmesi: önce müdür, sonra yardımcıları (kayıtları akademik kadrodan da gelebilir), sonra idari personel
function managementList(items) {
  const seen = new Set();
  const leaders = items
    .filter((item) => item.leaderRank !== undefined)
    .filter((item) => {
      const key = normalizeTurkish(item.name);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.leaderRank - b.leaderRank);
  const rest = items.filter((item) => item.category === 'yonetim' && item.leaderRank === undefined);
  return [...leaders, ...rest];
}

function StaffEntry({ item, hideDept = false, first = false }) {
  const { colors, scaleFont } = useTheme();
  const href = mailHref(item.email);
  const avesis = deriveAvesisUrl(item);
  const heading = [item.title, item.name].filter(Boolean).join(' ') || 'Adsız kayıt';
  const showDept = item.department && !hideDept;
  const contact = joinKeepWords([item.extension ? `Dahili ${item.extension}` : '', item.email]);

  const actions = [
    item.extension
      ? {
          key: 'call',
          label: 'Ara',
          a11y: `${heading} için santrali ara, dahili ${item.extension}`,
          onPress: () => Linking.openURL(`tel:${SWITCHBOARD_TEL}`),
        }
      : null,
    href ? { key: 'mail', label: 'E-posta', a11y: `${heading} e-posta gönder`, onPress: () => Linking.openURL(href) } : null,
    avesis
      ? { key: 'avesis', label: 'AVESİS', a11y: `${heading} AVESİS özgeçmişi`, onPress: () => Linking.openURL(avesis) }
      : null,
  ].filter(Boolean);

  return (
    <View style={[styles.entry, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
      <Text style={[styles.name, { color: colors.navy, fontSize: scaleFont(16) }]}>{heading}</Text>

      {item.roleTitle || showDept ? (
        <Text style={[styles.meta, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
          {item.roleTitle ? (
            <Text style={[styles.metaRole, { color: colors.textPrimary }]}>{item.roleTitle}</Text>
          ) : null}
          {item.roleTitle && showDept ? '  ·  ' : ''}
          {showDept ? item.department : ''}
        </Text>
      ) : null}

      {contact ? (
        <Text style={[styles.contact, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>{contact}</Text>
      ) : null}

      {actions.length > 0 ? (
        <View style={styles.actionsRow}>
          {actions.map((action, index) => (
            <View key={action.key} style={styles.actionWrap}>
              {index > 0 ? <View style={[styles.actionRule, { backgroundColor: colors.border }]} /> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={action.a11y}
                onPress={action.onPress}
                hitSlop={6}
                style={({ pressed }) => [styles.action, pressed && { opacity: 0.55 }]}
              >
                <Text style={[styles.actionText, { color: colors.navy, fontSize: scaleFont(14) }]}>{action.label}</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export default function YonetimScreen() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  const staff = useFirestoreWithCache('staff-v3', listenStaff);
  const [tab, setTab] = useState('yonetim');
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const remoteItems = Array.isArray(staff.data) ? staff.data : [];
  const items = useMemo(
    () => withLeadership(remoteItems.length > 0 ? remoteItems : OFFICIAL_FALLBACK),
    [remoteItems],
  );
  const folded = normalizeTurkish(query);

  const rows = useMemo(() => {
    const group = tab === 'yonetim' ? managementList(items) : items.filter((item) => item.category === tab);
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

      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Geri"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          hitSlop={10}
          style={({ pressed }) => [styles.back, pressed && { opacity: 0.5 }]}
        >
          <Ionicons name="chevron-back" size={24} color={colors.navy} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.navy, fontSize: scaleFont(22) }]}>
          Okul Yönetimi
        </Text>
      </View>

      <OfflineBanner visible={staff.isOffline} />

      <View style={[styles.switchboard, { borderColor: colors.border }]}>
        <Text style={[styles.sbLabel, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
          Okul santrali <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>{SWITCHBOARD_DISPLAY}</Text>
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Okul santralini ara"
          onPress={() => Linking.openURL(`tel:${SWITCHBOARD_TEL}`)}
          hitSlop={8}
          style={({ pressed }) => pressed && { opacity: 0.55 }}
        >
          <Text style={[styles.sbCall, { color: colors.navy, fontSize: scaleFont(14) }]}>Ara</Text>
        </Pressable>
      </View>

      <View style={styles.tabsWrap}>
        <PillTabs items={TABS} active={tab} onChange={setTab} underline inset={16} />
      </View>

      <View style={[styles.search, { borderBottomColor: colors.border }]}>
        <Ionicons name="search" size={17} color={colors.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="İsim, program veya dahili ara"
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel="Kadroda isim, program veya dahili ara"
          autoCorrect={false}
          autoCapitalize="none"
          style={[
            styles.searchInput,
            { color: colors.textPrimary, fontSize: scaleFont(15) },
            Platform.OS === 'web' ? { outlineStyle: 'none' } : null,
          ]}
        />
        {query ? (
          <Pressable accessibilityLabel="Aramayı temizle" onPress={() => setQuery('')} hitSlop={8}>
            <Ionicons name="close" size={18} color={colors.textSecondary} />
          </Pressable>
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
              tintColor={colors.navy}
              colors={[colors.navy]}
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
                <Text style={[styles.programTitle, { color: colors.textSecondary, fontSize: scaleFont(11.5) }]}>
                  {group.program.toLocaleUpperCase('tr')}
                </Text>
                {group.members.map((item, index) => (
                  <StaffEntry key={item.id} item={item} hideDept first={index === 0} />
                ))}
              </View>
            ))
          ) : (
            rows.map((item, index) => <StaffEntry key={item.id} item={item} hideDept={item.leaderRank !== undefined} first={index === 0} />)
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
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  back: { width: 36, height: 40, alignItems: 'center', justifyContent: 'center' },
  heading: { fontWeight: '800', flex: 1 },
  switchboard: {
    marginHorizontal: 16,
    minHeight: 48,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sbLabel: { flex: 1, fontWeight: '700' },
  sbCall: { fontWeight: '800' },
  tabsWrap: { paddingTop: 12 },
  search: {
    minHeight: 46,
    marginHorizontal: 16,
    marginTop: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: { flex: 1, minWidth: 0, minHeight: 40 },
  list: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 32 },
  programSection: { paddingTop: 18 },
  programTitle: { fontWeight: '800', letterSpacing: 1, paddingBottom: 4 },
  empty: { lineHeight: 22, textAlign: 'center', paddingTop: 20 },
  entry: { paddingVertical: 14, gap: 4 },
  name: { fontWeight: '800' },
  meta: { lineHeight: 19 },
  metaRole: { fontWeight: '700' },
  contact: { lineHeight: 19 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  actionWrap: { flexDirection: 'row', alignItems: 'center' },
  actionRule: { width: 1, height: 16, marginHorizontal: 14 },
  action: { minHeight: 32, justifyContent: 'center' },
  actionText: { fontWeight: '700' },
});
