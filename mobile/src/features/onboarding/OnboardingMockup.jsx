/*
================================================================================
DOSYA: mobile/src/features/onboarding/OnboardingMockup.jsx
NE YAPAR?
  Tanıtım (onboarding) slaytlarındaki sade, temsili ekran çizimlerini üretir.
  Gerçek ekran görüntüsü değildir: yalnızca düz View'lar, Ionicons ve iskelet
  çizgileriyle ilgili bölümün "neye benzediğini" anlatır. Metin ve sahte
  veri (saat, fiyat vb.) içermez; böylece yanıltıcı olmaz ve eskimez.

  Renkler Ankara Üniversitesi lacivert/altın paletinden gelir ve iki modda da
  sabittir (çizim, lacivert bir kart üzerinde durur).

PROPS:
  - slideId: 'campus' | 'dorms' | 'city' | 'offline'
  - height:  Çizim alanının yüksekliği (px). Küçük alanlarda satır sayısı azalır.
================================================================================
*/

import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';

const NAVY = '#0B2A5B';
const NAVY_DEEP = '#12234A';
const GOLD = '#DFC070';
const LINE = 'rgba(248,250,252,0.16)';
const LINE_SOFT = 'rgba(248,250,252,0.09)';

// Tek satırlık iskelet: solda ikon kutusu, sağda iki çizgi
function Row({ icon, accent, short }) {
  return (
    <View style={[styles.row, accent && styles.rowAccent]}>
      <View style={[styles.rowIcon, accent && styles.rowIconAccent]}>
        <Ionicons name={icon} size={13} color={accent ? NAVY : GOLD} />
      </View>
      <View style={styles.rowLines}>
        <View style={[styles.line, { width: short ? '55%' : '78%' }]} />
        <View style={[styles.lineSoft, { width: short ? '35%' : '52%' }]} />
      </View>
    </View>
  );
}

function Tile({ icon }) {
  return (
    <View style={styles.tile}>
      <Ionicons name={icon} size={14} color={GOLD} />
      <View style={[styles.lineSoft, { width: '60%' }]} />
    </View>
  );
}

function CampusArt({ roomy }) {
  return (
    <>
      <Row icon="megaphone-outline" accent />
      <Row icon="restaurant-outline" short />
      {roomy ? (
        <View style={styles.tiles}>
          <Tile icon="school-outline" />
          <Tile icon="library-outline" />
          <Tile icon="calendar-outline" />
        </View>
      ) : null}
    </>
  );
}

function DormsArt({ roomy }) {
  return (
    <>
      <Row icon="bed-outline" />
      {roomy ? <Row icon="home-outline" short /> : null}
      <View style={styles.qrRow}>
        <View style={styles.qrBox}>
          <Ionicons name="qr-code-outline" size={30} color={GOLD} />
        </View>
        <View style={styles.qrCheck}>
          <Ionicons name="checkmark" size={14} color={NAVY} />
        </View>
      </View>
    </>
  );
}

function CityArt({ roomy }) {
  return (
    <>
      <Row icon="bus-outline" accent />
      <View style={styles.chips}>
        <View style={styles.chip} />
        <View style={[styles.chip, styles.chipActive]} />
        <View style={styles.chip} />
      </View>
      {roomy ? <Row icon="location-outline" short /> : null}
    </>
  );
}

function OfflineArt({ roomy }) {
  return (
    <>
      <Row icon="cloud-done-outline" accent short />
      <Row icon="game-controller-outline" short />
      {roomy ? (
        <View style={styles.setting}>
          <View style={[styles.line, { width: '40%' }]} />
          <View style={styles.switchTrack}>
            <View style={styles.switchKnob} />
          </View>
        </View>
      ) : null}
    </>
  );
}

const ART = {
  campus: CampusArt,
  dorms: DormsArt,
  city: CityArt,
  offline: OfflineArt,
};

export default function OnboardingMockup({ slideId, height }) {
  const Art = ART[slideId] || CampusArt;
  const roomy = height >= 210;

  return (
    <LinearGradient
      colors={[NAVY, NAVY_DEEP]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, { height }]}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {/* Arka planda çok hafif altın halka: kurumsal ama sessiz bir vurgu */}
      <View style={styles.halo} pointerEvents="none" />
      <View style={styles.panel}>
        <View style={styles.panelHead}>
          <View style={styles.panelDot} />
          <View style={[styles.line, { width: 54 }]} />
        </View>
        <Art roomy={roomy} />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(223,192,112,0.22)',
  },
  halo: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    right: -90,
    top: -110,
    borderWidth: 1,
    borderColor: 'rgba(223,192,112,0.18)',
  },
  panel: {
    width: '72%',
    maxWidth: 260,
    gap: 8,
    padding: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  panelHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  panelDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: GOLD },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 8,
    borderRadius: 10,
    backgroundColor: LINE_SOFT,
  },
  rowAccent: { backgroundColor: 'rgba(223,192,112,0.12)' },
  rowIcon: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(223,192,112,0.14)',
  },
  rowIconAccent: { backgroundColor: GOLD },
  rowLines: { flex: 1, gap: 5 },
  line: { height: 5, borderRadius: 3, backgroundColor: LINE },
  lineSoft: { height: 4, borderRadius: 2, backgroundColor: LINE_SOFT },
  tiles: { flexDirection: 'row', gap: 6 },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: LINE_SOFT,
  },
  qrRow: { alignItems: 'center', justifyContent: 'center', paddingVertical: 4 },
  qrBox: {
    width: 58,
    height: 58,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(223,192,112,0.45)',
  },
  qrCheck: {
    position: 'absolute',
    right: '30%',
    bottom: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GOLD,
  },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, height: 18, borderRadius: 6, backgroundColor: LINE_SOFT },
  chipActive: { backgroundColor: GOLD },
  setting: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 9,
    borderRadius: 10,
    backgroundColor: LINE_SOFT,
  },
  switchTrack: {
    width: 30,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 2,
    alignItems: 'flex-end',
    justifyContent: 'center',
    backgroundColor: GOLD,
  },
  switchKnob: { width: 12, height: 12, borderRadius: 6, backgroundColor: NAVY },
});
