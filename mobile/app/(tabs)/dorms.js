/*
================================================================================
DOSYA: mobile/app/(tabs)/dorms.js
NE YAPAR?
  Yurtlarımız ana sekmesidir. Üstte başlık, yana kayan hap sekmeli yurt türü seçiciyi
  (PillTabs) ve seçilen süzgece göre yurt/lojman kartlarını (DormCard) listeler.

VERİ AKIŞI:
  - DORM_FILTERS ve filterDorms() (dormsData.js) üzerinden seçilen türe göre
    bellekte anlık filtreleme yapılır; çevrimdışı ortamda da eksiksiz çalışır.
  - Admin panelinden eklenen yurtlar Firestore 'dormitories' koleksiyonundan
    okunur (önbellekli), remoteDorms.js ile karta çevrilip sekmeye eklenir.
  - ScreenFrame bileşeni ortak güvenli alan (SafeAreaView) ve arka plandaki
    yarım şeffaf Ankara Üniversitesi logosunu (LogoWatermark) sağlar.

ÖNEMLİ BİLEŞENLER VE FONKSİYONLAR:
  - FILTER_ICONS: Erkek sekmesinde ♂, Kız sekmesinde ♀ simgesi. Yalnızca iki
    sekme vardır; Erkek sekmesi KYK yurdunu ve altında özel pansiyonu gösterir.
  - PillTabs: Duyurular sekmeleriyle aynı sade hap sekmeler.
================================================================================
*/

import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { collection, onSnapshot } from 'firebase/firestore';

import ScreenFrame from '../../src/shared/components/ScreenFrame';
import PillTabs from '../../src/shared/components/PillTabs';
import DormCard from '../../src/features/dorms/DormCard';
import { DORMS, DORM_FILTERS, filterDorms } from '../../src/features/dorms/dormsData';
import { useTheme } from '../../src/shared/context/ThemeContext';
import { db } from '../../src/shared/services/firebase';
import { useFirestoreWithCache } from '../../src/shared/utils/offlineCache';
import { pickRemoteDorms } from '../../src/shared/utils/remoteDorms';

// Admin panelinden eklenen yurtlar; yalnızca katalogda olmayanlar saklanır
function listenRemoteDorms(onNext, onError) {
  return onSnapshot(
    collection(db, 'dormitories'),
    (snapshot) => onNext(pickRemoteDorms(snapshot.docs.map((d) => ({ id: d.id, data: d.data() })), DORMS)),
    onError,
  );
}

// Filtre kimliğine veya etiketine göre MaterialCommunityIcons adını belirler
const FILTER_ICONS = { male: 'gender-male', female: 'gender-female' };

const FILTER_TABS = DORM_FILTERS.map((f) => ({ id: f.id, label: f.label, icon: FILTER_ICONS[f.id] }));

export default function YurtlarScreen() {
  const { colors, scaleFont } = useTheme();
  const [filter, setFilter] = useState('male');
  const remote = useFirestoreWithCache('remote-dorms-v1', listenRemoteDorms);
  const remoteDorms = Array.isArray(remote.data) ? remote.data : [];
  const dorms = useMemo(() => filterDorms(filter, remoteDorms), [filter, remoteDorms]);

  return (
    <ScreenFrame>
      <View>
        <View style={styles.headerRow}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.navy, fontSize: scaleFont(24) }]}>
            Yurtlarımız
          </Text>
        </View>
        <View style={[styles.titleLine, { backgroundColor: colors.divider }]} />
      </View>

      {/* Yurt türü sekmeleri (yana kayar) */}
      <PillTabs items={FILTER_TABS} active={filter} onChange={setFilter} underline />

      {dorms.length === 0 ? (
        <Text style={[styles.empty, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>
          Bu süzgeçte kayıt yok.
        </Text>
      ) : (
        dorms.map((dorm, i) => (
          <View key={dorm.id} style={styles.entry}>
            {i > 0 ? <View style={[styles.entryRule, { backgroundColor: colors.divider }]} /> : null}
            <DormCard dorm={dorm} />
          </View>
        ))
      )}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: { fontWeight: '800' },
  titleLine: { height: 1, marginTop: 10 },
  empty: { lineHeight: 22 },
  entry: { gap: 22 },
  entryRule: { height: 1, marginTop: 8 },
});
