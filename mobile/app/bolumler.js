/*
================================================================================
DOSYA: mobile/app/bolumler.js
NE YAPAR?
  Nallıhan MYO'nun 4 önlisans programını kurumsal tanıtım kartları ve detaylı
  inceleme penceresi (Modal) ile sunar. Her bölüm kendine özgü ikon, kısa özet,
  3+1 / kontenjan rozetleri, laboratuvar bilgileri ve DGS geçiş alanlarıyla
  gösterilir.

VERİ AKIŞI:
- Firestore 'departments' koleksiyonu useFirestoreWithCache ile canlı dinlenir.
- Firestore verisi programsData.js içindeki ÖSYM kodu, kontenjan ve laboratuvar
  bilgileriyle eşleştirilerek zenginleştirilir.
- Firestore boşsa veya çevrimdışı ilk açılışsa FALLBACK_DEPARTMENTS devreye girer.
================================================================================
*/

import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { collection, onSnapshot } from 'firebase/firestore';
import Ionicons from '@expo/vector-icons/Ionicons';

import { PROGRAMS } from '../src/features/campus/programsData';
import LogoWatermark from '../src/shared/components/LogoWatermark';
import ScalePressable from '../src/shared/components/ScalePressable';
import { SkeletonList } from '../src/shared/components/Skeleton';
import { db } from '../src/shared/services/firebase';
import { useTheme } from '../src/shared/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../src/shared/utils/offlineCache';
import { normalizeTurkish } from '../src/shared/utils/turkishText';

const FALLBACK_DEPARTMENTS = PROGRAMS.map((program) => ({
  id: program.id,
  name: program.name,
  head: '',
  shortDesc: program.employment,
  highlights: [
    `Eğitim Süresi: ${program.duration} · ${program.sourceYear} Genel Kontenjan: ${program.quota}`,
    `ÖSYM Program Kodu: ${program.osymCode}`,
    program.labs,
  ].filter(Boolean),
}));

const DEPARTMENT_META = [
  {
    match: 'bilgisayar',
    icon: 'code-slash-outline',
    tint: '#38BDF8',
    tag: 'Yazılım & Bilişim',
    dgs: ['Bilgisayar Mühendisliği', 'Yazılım Mühendisliği', 'Yönetim Bilişim Sistemleri', 'Bilişim Sistemleri Mühendisliği'],
  },
  {
    match: 'elektrik',
    icon: 'flash-outline',
    tint: '#F59E0B',
    tag: 'Enerji & Şebeke',
    dgs: ['Elektrik Mühendisliği', 'Elektrik-Elektronik Mühendisliği', 'Enerji Sistemleri Mühendisliği', 'Kontrol ve Otomasyon Mühendisliği'],
  },
  {
    match: 'elektronik',
    icon: 'hardware-chip-outline',
    tint: '#34D399',
    tag: 'Donanım & Otomasyon',
    dgs: ['Elektrik-Elektronik Mühendisliği', 'Elektronik ve Haberleşme Mühendisliği', 'Mekatronik Mühendisliği', 'Biyomedikal Mühendisliği'],
  },
  {
    match: 'yenilenebilir',
    icon: 'sunny-outline',
    tint: '#A3E635',
    tag: 'Temiz Enerji',
    dgs: ['Enerji Sistemleri Mühendisliği', 'Elektrik-Elektronik Mühendisliği', 'Makine Mühendisliği', 'Çevre Mühendisliği'],
  },
];

function getVisualMeta(name) {
  const key = normalizeTurkish(name);
  return (
    DEPARTMENT_META.find((item) => key.includes(item.match)) || {
      icon: 'school-outline',
      tint: '#DFC070',
      tag: 'Önlisans Programı',
      dgs: ['İlgili 4 Yıllık Lisans / Mühendislik Programları'],
    }
  );
}

function findStaticProgram(name) {
  const key = normalizeTurkish(name);
  return PROGRAMS.find((p) => {
    const pKey = normalizeTurkish(p.name);
    return pKey === key || pKey.includes(key) || key.includes(pKey.split(' ')[0]);
  });
}

function readText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function storedText(data, key, legacy) {
  if (typeof data?.[key] === 'string') return data[key].trim();
  if (typeof data?.[legacy] === 'string') return data[legacy].trim();
  return '';
}

function readHighlights(value) {
  if (Array.isArray(value)) {
    return value.map((line) => readText(line)).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  }
  return [];
}

function listenDepartments(onNext, onError) {
  return onSnapshot(
    collection(db, 'departments'),
    (snapshot) => {
      const items = snapshot.docs.map((item) => ({
        id: item.id,
        name: storedText(item.data(), 'name', 'ad'),
        head: storedText(item.data(), 'head', 'baskan'),
        shortDesc: storedText(item.data(), 'shortDesc', 'aciklama'),
        highlights: readHighlights(item.data().highlights),
      }));
      items.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
      onNext(items);
    },
    onError,
  );
}

function DepartmentCard({ item, onPress }) {
  const { colors, scaleFont } = useTheme();
  const meta = getVisualMeta(item.name);
  const program = findStaticProgram(item.name);
  const summary =
    item.shortDesc ||
    program?.employment ||
    'Uygulamalı mesleki eğitim ve sektör odaklı 3+1 müfredat programı.';

  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name || 'Bölüm'} detaylarını incele`}
      onPress={onPress}
      haptic="selection"
      scaleTo={0.985}
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
      ]}
    >
      {/* Üst Renk Şeridi */}
      <View style={[styles.cardAccentBar, { backgroundColor: meta.tint }]} />

      <View style={styles.cardBody}>
        <View style={styles.cardTopRow}>
          <View
            style={[
              styles.iconWrap,
              { backgroundColor: `${meta.tint}1F`, borderColor: `${meta.tint}55` },
            ]}
          >
            <Ionicons name={meta.icon} size={22} color={meta.tint} />
          </View>

          <View style={styles.cardTitleWrap}>
            <Text style={[styles.tagText, { color: meta.tint, fontSize: scaleFont(11) }]}>
              {meta.tag}
            </Text>
            <Text style={[styles.cardTitle, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>
              {item.name || 'Adsız Bölüm'}
            </Text>
          </View>
        </View>

        <Text
          numberOfLines={2}
          style={[styles.cardSummary, { color: colors.textSecondary, fontSize: scaleFont(13) }]}
        >
          {summary}
        </Text>

        {/* Hızlı Bilgi Rozetleri */}
        <View style={styles.chipsRow}>
          <View style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="time-outline" size={12} color={colors.accent} />
            <Text style={[styles.chipText, { color: colors.textPrimary, fontSize: scaleFont(11) }]}>
              {program?.duration || '2 Yıl · Önlisans'}
            </Text>
          </View>

          <View style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="briefcase-outline" size={12} color={colors.accent} />
            <Text style={[styles.chipText, { color: colors.textPrimary, fontSize: scaleFont(11) }]}>
              3+1 Eğitim
            </Text>
          </View>

          {program?.quota ? (
            <View style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="people-outline" size={12} color={colors.accent} />
              <Text style={[styles.chipText, { color: colors.textPrimary, fontSize: scaleFont(11) }]}>
                Kontenjan: {program.quota}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Alt İncele Satırı */}
        <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
          <Text style={[styles.footerHint, { color: colors.accent, fontSize: scaleFont(13) }]}>
            Program Detayları ve DGS Geçişleri
          </Text>
          <Ionicons name="arrow-forward" size={16} color={colors.accent} />
        </View>
      </View>
    </ScalePressable>
  );
}

function DepartmentDetailModal({ item, onClose }) {
  const { colors, scaleFont } = useTheme();
  if (!item) return null;

  const meta = getVisualMeta(item.name);
  const program = findStaticProgram(item.name);

  return (
    <Modal
      visible={Boolean(item)}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.modalBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            styles.modalSheet,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          {/* Modal Üst Başlık */}
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <View
              style={[
                styles.iconWrap,
                { backgroundColor: `${meta.tint}1F`, borderColor: `${meta.tint}55` },
              ]}
            >
              <Ionicons name={meta.icon} size={22} color={meta.tint} />
            </View>
            <View style={styles.modalHeaderText}>
              <Text style={[styles.tagText, { color: meta.tint, fontSize: scaleFont(11) }]}>
                {meta.tag}
              </Text>
              <Text style={[styles.modalTitle, { color: colors.textPrimary, fontSize: scaleFont(17) }]}>
                {item.name}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kapat"
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.surface }]}
            >
              <Ionicons name="close" size={20} color={colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.modalContent}
          >
            {/* Özet Bilgi Kutuları */}
            <View style={styles.statsGrid}>
              <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.statLabel, { color: colors.textSecondary, fontSize: scaleFont(11) }]}>
                  Eğitim Modeli
                </Text>
                <Text style={[styles.statValue, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
                  {program?.duration || '2 Yıl'} · 3+1
                </Text>
              </View>

              {program?.quota ? (
                <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.statLabel, { color: colors.textSecondary, fontSize: scaleFont(11) }]}>
                    Kontenjan ({program.sourceYear})
                  </Text>
                  <Text style={[styles.statValue, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
                    {program.quota} Öğrenci
                  </Text>
                </View>
              ) : null}

              {program?.osymCode ? (
                <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.statLabel, { color: colors.textSecondary, fontSize: scaleFont(11) }]}>
                    ÖSYM Kodu
                  </Text>
                  <Text style={[styles.statValue, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
                    {program.osymCode}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Program Başkanı */}
            {item.head ? (
              <View style={[styles.sectionBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.sectionHead}>
                  <Ionicons name="person-circle-outline" size={17} color={colors.accent} />
                  <Text style={[styles.sectionTitle, { color: colors.accent, fontSize: scaleFont(13) }]}>
                    Program Başkanı
                  </Text>
                </View>
                <Text style={[styles.bodyText, { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '600' }]}>
                  {item.head}
                </Text>
              </View>
            ) : null}

            {/* Bölüm Hakkında & Kariyer */}
            {item.shortDesc || program?.employment ? (
              <View style={[styles.sectionBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.sectionHead}>
                  <Ionicons name="information-circle-outline" size={17} color={colors.accent} />
                  <Text style={[styles.sectionTitle, { color: colors.accent, fontSize: scaleFont(13) }]}>
                    Program Hakkında ve Kariyer Olanakları
                  </Text>
                </View>
                <Text style={[styles.bodyText, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
                  {item.shortDesc || program?.employment}
                </Text>
              </View>
            ) : null}

            {/* Öne Çıkanlar & Laboratuvarlar */}
            {item.highlights.length > 0 ? (
              <View style={[styles.sectionBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.sectionHead}>
                  <Ionicons name="flask-outline" size={17} color={colors.accent} />
                  <Text style={[styles.sectionTitle, { color: colors.accent, fontSize: scaleFont(13) }]}>
                    Öne Çıkan Özellikler ve Altyapı
                  </Text>
                </View>
                <View style={styles.pointsList}>
                  {item.highlights.map((line, index) => (
                    <View key={`${index}-${line}`} style={styles.pointRow}>
                      <View style={[styles.dot, { backgroundColor: meta.tint }]} />
                      <Text style={[styles.pointText, { color: colors.textPrimary, fontSize: scaleFont(13.5) }]}>
                        {line}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {/* DGS Geçiş Bölümleri */}
            <View style={[styles.sectionBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.sectionHead}>
                <Ionicons name="trending-up-outline" size={17} color={colors.accent} />
                <Text style={[styles.sectionTitle, { color: colors.accent, fontSize: scaleFont(13) }]}>
                  DGS ile Geçiş Yapılabilen Lisans Bölümleri
                </Text>
              </View>
              <View style={styles.dgsWrap}>
                {meta.dgs.map((target) => (
                  <View
                    key={target}
                    style={[styles.dgsChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  >
                    <Text style={[styles.dgsText, { color: colors.textPrimary, fontSize: scaleFont(12) }]}>
                      {target}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export default function BolumlerScreen() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  const departments = useFirestoreWithCache('departments', listenDepartments);
  const [selectedItem, setSelectedItem] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const remoteItems = Array.isArray(departments.data) ? departments.data : [];
  const items = useMemo(
    () => (remoteItems.length > 0 ? remoteItems : FALLBACK_DEPARTMENTS),
    [remoteItems],
  );

  async function handleRefresh() {
    setRefreshing(true);
    await departments.refresh();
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
          style={[styles.heading, { color: colors.textPrimary, fontSize: scaleFont(20) }]}
        >
          Bölümlerimiz
        </Text>
        <View style={[styles.countBadge, { backgroundColor: colors.accentSoft }]}>
          <Text style={[styles.countText, { color: colors.accent, fontSize: scaleFont(12) }]}>
            {items.length} Program
          </Text>
        </View>
      </View>

      <OfflineBanner visible={departments.isOffline} />

      {!departments.ready && remoteItems.length === 0 ? (
        <SkeletonList count={4} lines={3} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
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
          {/* Kurumsal Tanıtım Bandı */}
          <View
            style={[
              styles.heroCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.heroHeader}>
              <Ionicons name="school-outline" size={18} color={colors.accent} />
              <Text style={[styles.heroTitle, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>
                Ankara Üniversitesi Nallıhan MYO
              </Text>
            </View>
            <Text style={[styles.heroDesc, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
              Sektör odaklı 3+1 İşletmede Mesleki Eğitim modeliyle öğrencilerimiz 3 dönem kampüste
              uygulamalı eğitim, 1 dönem tam zamanlı iş yeri deneyimi kazanır. Detayları görmek için
              ilgili programa dokunun.
            </Text>
          </View>

          {items.map((item) => (
            <DepartmentCard
              key={item.id}
              item={item}
              onPress={() => setSelectedItem(item)}
            />
          ))}
        </ScrollView>
      )}

      <DepartmentDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
      />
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
  back: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { fontWeight: '700', flex: 1 },
  countBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countText: { fontWeight: '700' },
  list: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 32, gap: 14 },

  heroCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 15,
    gap: 6,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroTitle: { fontWeight: '700' },
  heroDesc: { lineHeight: 20 },

  card: {
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  cardAccentBar: {
    height: 3,
    width: '100%',
  },
  cardBody: {
    padding: 14,
    gap: 11,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitleWrap: {
    flex: 1,
    gap: 2,
  },
  tagText: {
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  cardTitle: {
    fontWeight: '700',
    lineHeight: 22,
  },
  cardSummary: {
    lineHeight: 20,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipText: {
    fontWeight: '600',
  },
  cardFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerHint: {
    fontWeight: '700',
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 10, 24, 0.72)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalHeaderText: {
    flex: 1,
    gap: 2,
  },
  modalTitle: {
    fontWeight: '700',
    lineHeight: 22,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalContent: {
    padding: 16,
    paddingBottom: 30,
    gap: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statBox: {
    flexGrow: 1,
    minWidth: '30%',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 3,
  },
  statLabel: {
    fontWeight: '600',
  },
  statValue: {
    fontWeight: '700',
  },
  sectionBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 9,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionTitle: {
    fontWeight: '700',
  },
  bodyText: {
    lineHeight: 21,
  },
  pointsList: {
    gap: 8,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
  },
  pointText: {
    flex: 1,
    lineHeight: 20,
    fontWeight: '500',
  },
  dgsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  dgsChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dgsText: {
    fontWeight: '600',
  },
});
