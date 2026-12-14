import { Animated, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

const NAVY = '#0B1633';
const GOLD = '#DFB967';
const INK = '#F8FAFC';

export default function OnboardingMockup({ slideId, pulse, compact }) {
  const pulseScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] });

  return (
    <View style={[styles.shell, compact && styles.shellCompact]}>
      <View style={styles.notch} />

      {slideId === 'campus' ? (
        <View style={styles.inner}>
          <Animated.View style={[styles.hero, { transform: [{ scale: pulseScale }] }]}>
            <View style={styles.heroBadge}>
              <Ionicons name="videocam" size={9} color={GOLD} />
              <Text style={styles.tinyGold}>Kampüs Tanıtım</Text>
            </View>
            <View style={styles.heroExpand}>
              <Ionicons name="expand-outline" size={10} color={GOLD} />
            </View>
            <Text style={styles.heroTitle}>Nallıhan MYO</Text>
          </Animated.View>
          <View style={styles.grid}>
            {[
              { icon: 'school-outline', label: 'OBS Giriş', hi: true },
              { icon: 'library-outline', label: 'Bölümler' },
              { icon: 'calendar-outline', label: 'Takvim' },
              { icon: 'megaphone-outline', label: 'Duyurular', hi: true },
            ].map((item) => (
              <View key={item.label} style={[styles.tile, item.hi && styles.tileHi]}>
                <Ionicons name={item.icon} size={12} color={item.hi ? GOLD : '#94A3B8'} />
                <Text style={styles.tileText}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {slideId === 'dining' ? (
        <View style={styles.inner}>
          <Animated.View style={[styles.cardHi, { transform: [{ scale: pulseScale }] }]}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Günün Menüsü</Text>
              <Text style={styles.pill}>Öğrenci</Text>
            </View>
            <View style={styles.line} />
            <View style={[styles.line, { width: '74%' }]} />
          </Animated.View>
          <View style={styles.row}>
            <View style={[styles.actionBtn, styles.tileHi]}>
              <Ionicons name="call" size={11} color={GOLD} />
              <Text style={styles.tileText}>Yurdu Ara</Text>
            </View>
            <View style={[styles.actionBtn, styles.tileHi]}>
              <Ionicons name="location" size={11} color={GOLD} />
              <Text style={styles.tileText}>Harita</Text>
            </View>
          </View>
        </View>
      ) : null}

      {slideId === 'city' ? (
        <View style={styles.inner}>
          <Animated.View style={[styles.cardHi, { transform: [{ scale: pulseScale }] }]}>
            <View style={styles.rowBetween}>
              <View style={styles.rowTight}>
                <Ionicons name="bus" size={11} color={GOLD} />
                <Text style={styles.cardTitle}>EGO 677</Text>
              </View>
              <Text style={styles.pill}>ÖTA 577-3</Text>
            </View>
            <View style={styles.timeRow}>
              <Text style={styles.timeChip}>07:30</Text>
              <Text style={[styles.timeChip, styles.timeChipActive]}>09:00</Text>
              <Text style={styles.timeChip}>11:30</Text>
            </View>
          </Animated.View>
          <View style={[styles.placeRow, styles.tileHi]}>
            <View style={styles.rowTight}>
              <Ionicons name="leaf-outline" size={12} color={GOLD} />
              <Text style={styles.tileText}>Nallıhan Kuş Cenneti</Text>
            </View>
            <Ionicons name="navigate" size={11} color={GOLD} />
          </View>
        </View>
      ) : null}

      {slideId === 'offline' ? (
        <View style={styles.inner}>
          <Animated.View style={[styles.offlineBar, { transform: [{ scale: pulseScale }] }]}>
            <Ionicons name="cloud-done" size={13} color="#34D399" />
            <Text style={styles.offlineText}>Son veriler cihazda kayıtlı</Text>
          </Animated.View>
          <View style={styles.settingRow}>
            <Text style={styles.tileText}>Koyu Tema</Text>
            <View style={styles.switchOn}><View style={styles.switchKnob} /></View>
          </View>
          <View style={styles.settingRow}>
            <Text style={styles.tileText}>Yazı Boyutu</Text>
            <View style={styles.rowTight}>
              <Text style={styles.fontBtn}>A-</Text>
              <Text style={[styles.fontBtn, styles.fontBtnActive]}>A+</Text>
            </View>
          </View>
        </View>
      ) : null}

      <View style={styles.tabBar}>
        <Ionicons name="school" size={10} color={slideId === 'campus' ? GOLD : '#64748B'} />
        <Ionicons name="bed" size={10} color={slideId === 'dining' ? GOLD : '#64748B'} />
        <Ionicons name="map" size={10} color={slideId === 'city' ? GOLD : '#64748B'} />
        <Ionicons name="settings" size={10} color={slideId === 'offline' ? GOLD : '#64748B'} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    width: 210,
    borderRadius: 20,
    backgroundColor: '#0A142B',
    borderWidth: 1.8,
    borderColor: 'rgba(223, 185, 103, 0.55)',
    paddingTop: 7,
    paddingHorizontal: 9,
    paddingBottom: 6,
    gap: 6,
  },
  shellCompact: { width: 192, paddingTop: 5, gap: 5 },
  notch: { alignSelf: 'center', width: 40, height: 3.5, borderRadius: 2, backgroundColor: 'rgba(248,250,252,0.25)' },
  inner: { gap: 6 },
  hero: { height: 54, borderRadius: 9, backgroundColor: '#162C5A', borderWidth: 1.3, borderColor: GOLD, padding: 6, justifyContent: 'space-between' },
  heroBadge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: 'rgba(11,22,51,0.78)', borderRadius: 999, paddingHorizontal: 5, paddingVertical: 1.5 },
  heroExpand: { position: 'absolute', top: 5, right: 5, width: 18, height: 18, borderRadius: 9, backgroundColor: 'rgba(11,22,51,0.78)', alignItems: 'center', justifyContent: 'center' },
  tinyGold: { color: GOLD, fontSize: 8, fontWeight: '700' },
  heroTitle: { color: INK, fontSize: 10, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  tile: { width: '48%', flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 5, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  tileHi: { borderColor: 'rgba(223,185,103,0.75)', backgroundColor: 'rgba(223,185,103,0.14)' },
  tileText: { color: INK, fontSize: 9, fontWeight: '700' },
  cardHi: { backgroundColor: 'rgba(22,44,90,0.85)', borderRadius: 9, borderWidth: 1.3, borderColor: GOLD, padding: 7, gap: 4 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', gap: 5 },
  rowTight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cardTitle: { color: INK, fontSize: 10, fontWeight: '800' },
  pill: { color: NAVY, backgroundColor: GOLD, fontSize: 8, fontWeight: '800', paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 999, overflow: 'hidden' },
  line: { height: 5, width: '90%', borderRadius: 3, backgroundColor: 'rgba(248,250,252,0.22)' },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 7, paddingVertical: 6, borderWidth: 1 },
  timeRow: { flexDirection: 'row', gap: 4, marginTop: 2 },
  timeChip: { color: 'rgba(248,250,252,0.75)', backgroundColor: 'rgba(11,22,51,0.7)', fontSize: 8.5, fontWeight: '700', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 5, overflow: 'hidden' },
  timeChipActive: { backgroundColor: GOLD, color: NAVY },
  placeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 7, paddingHorizontal: 7, paddingVertical: 6, borderWidth: 1 },
  offlineBar: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(16,185,129,0.16)', borderWidth: 1, borderColor: 'rgba(52,211,153,0.6)', borderRadius: 7, paddingHorizontal: 7, paddingVertical: 6 },
  offlineText: { color: '#A7F3D0', fontSize: 9, fontWeight: '700' },
  settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 7, paddingHorizontal: 7, paddingVertical: 5 },
  switchOn: { width: 26, height: 14, borderRadius: 7, backgroundColor: GOLD, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 2 },
  switchKnob: { width: 10, height: 10, borderRadius: 5, backgroundColor: NAVY },
  fontBtn: { color: INK, fontSize: 9, fontWeight: '800', paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  fontBtnActive: { backgroundColor: GOLD, color: NAVY },
  tabBar: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 4, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
});
