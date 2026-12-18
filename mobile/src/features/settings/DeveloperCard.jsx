/*
================================================================================
DOSYA: mobile/src/features/settings/DeveloperCard.jsx
NE YAPAR?
  Ayarlar listesindeki "Geliştirici — Reiscan Kayaer" satırı ve dokununca
  açılan özgeçmiş penceresi. Pencere de Ayarlar ile aynı sade dildedir:
  beyaz zemin, ikon ve balon yok; bölümler yalnızca ince çizgilerle ayrılır.
  GitHub, LinkedIn ve e-posta bağlantıları düz metin satırlarıdır.
================================================================================
*/

import { useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { joinKeepWords } from '../../shared/components/FeatureList';
import { useTheme } from '../../shared/context/ThemeContext';

const DEVELOPER = {
  name: 'Reiscan Kayaer',
  role: 'Full-Stack Web & Mobil Geliştirici',
  subtitle: 'Ankara Üniversitesi Nallıhan MYO · Bilgisayar Programcılığı',
  bio: 'Modern web ve mobil uygulamalar geliştiren Bilgisayar Programcılığı öğrencisi. Nallıhan MYO Mobil Rehber uygulamasını ve gerçek zamanlı Firebase Yönetim Paneli’ni uçtan uca tasarlayıp geliştirdi.',
  links: [
    { label: 'GitHub', value: 'github.com/reiscankayaer', url: 'https://github.com/reiscankayaer' },
    {
      label: 'LinkedIn',
      value: 'linkedin.com/in/reiscan-kayaer',
      url: 'https://www.linkedin.com/in/reiscan-kayaer-67a454381/',
    },
    { label: 'E-posta', value: 'reiscankayaer@gmail.com', url: 'mailto:reiscankayaer@gmail.com' },
  ],
  skills: [
    'React',
    'React Native (Expo)',
    'JavaScript (ES6+)',
    'Redux Toolkit',
    'Node.js',
    'Firebase',
    'MongoDB',
    'Tailwind CSS',
    'HTML5 & CSS3',
    'SQL',
    'Vite',
    'Git & GitHub',
  ],
  projects: [
    {
      name: 'Nallıhan MYO Mobil Rehber & Admin Paneli',
      role: 'Kurucu & Geliştirici',
      stack: 'React Native (Expo) · Vite · Firebase · WordPress API',
      summary: 'Canlı duyuru entegrasyonu, PDF/DOCX akademik takvim ayrıştırıcı, çevrimdışı önbellek ve yönetim paneli.',
    },
    {
      name: 'Money Guard',
      role: 'Team Lead',
      stack: 'React · Redux Toolkit · REST API',
      summary: 'Gelir-gider takibi ve grafiksel analiz sunan kişisel finans web uygulaması.',
    },
    {
      name: 'Cinemania',
      role: 'Team Lead',
      stack: 'JavaScript · TMDB API · GitHub Pages',
      summary: 'Anlık arama, trend listeleri ve kişisel kütüphane içeren film keşif platformu.',
    },
    {
      name: 'Green Harvest',
      role: 'Team Lead',
      stack: 'HTML5 · CSS3 · Responsive UI',
      summary: 'Çok cihaz uyumlu modern ürün vitrini ve ekip çalışması web projesi.',
    },
  ],
  education: [
    { school: 'Ankara Üniversitesi Nallıhan MYO', detail: 'Bilgisayar Programcılığı (Ön Lisans)' },
    { school: 'GoIT Full-Stack Developer Bootcamp', detail: 'React, Node.js, MongoDB & Takım Projeleri' },
    { school: 'Bilişim Teknolojileri – Yazılım Dalı', detail: 'Mesleki Eğitim & Ustalık Belgesi' },
  ],
};

function openUrl(url) {
  if (url) Linking.openURL(url).catch(() => {});
}

function Section({ title, children }) {
  const { colors, scaleFont } = useTheme();
  return (
    <View style={[styles.section, { borderTopColor: colors.border }]}>
      <Text style={[styles.sectionHead, { color: colors.textSecondary, fontSize: scaleFont(11.5) }]}>{title}</Text>
      {children}
    </View>
  );
}

// Ayarlar grubundaki tek satır: solda "Geliştirici", sağda ad. Dokununca özgeçmiş açılır.
export default function DeveloperCard({ rowStyle }) {
  const { colors, scaleFont } = useTheme();
  const [cvOpen, setCvOpen] = useState(false);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Geliştirici Reiscan Kayaer, özgeçmişi aç"
        onPress={() => setCvOpen(true)}
        style={({ pressed }) => [rowStyle, pressed && { backgroundColor: colors.chip }]}
      >
        <Text style={[styles.rowLabel, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>Geliştirici</Text>
        <Text style={[styles.rowValue, { color: colors.navy, fontSize: scaleFont(15) }]}>{DEVELOPER.name}</Text>
      </Pressable>

      <Modal visible={cvOpen} animationType="slide" onRequestClose={() => setCvOpen(false)}>
        <SafeAreaView
          edges={['top', 'left', 'right', 'bottom']}
          style={[styles.modalRoot, { backgroundColor: colors.card }]}
        >
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.navy, fontSize: scaleFont(16) }]}>Özgeçmiş</Text>
            <Pressable accessibilityRole="button" onPress={() => setCvOpen(false)} hitSlop={10}>
              <Text style={[styles.close, { color: colors.navy, fontSize: scaleFont(15) }]}>Kapat</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.modalBody} showsVerticalScrollIndicator={false}>
            <View style={styles.hero}>
              <Text style={[styles.heroName, { color: colors.navy, fontSize: scaleFont(26) }]}>{DEVELOPER.name}</Text>
              <Text style={[styles.heroRole, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>
                {DEVELOPER.role}
              </Text>
              <Text style={[styles.heroSub, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
                {DEVELOPER.subtitle}
              </Text>
            </View>

            <Section title="BAĞLANTILAR">
              {DEVELOPER.links.map((link, i) => (
                <Pressable
                  key={link.label}
                  accessibilityRole="link"
                  onPress={() => openUrl(link.url)}
                  style={({ pressed }) => [
                    styles.linkRow,
                    i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                    pressed && { opacity: 0.6 },
                  ]}
                >
                  <Text style={[styles.rowLabel, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>
                    {link.label}
                  </Text>
                  <Text numberOfLines={1} style={[styles.linkValue, { color: colors.navy, fontSize: scaleFont(14) }]}>
                    {link.value}
                  </Text>
                </Pressable>
              ))}
            </Section>

            <Section title="HAKKIMDA">
              <Text style={[styles.para, { color: colors.textPrimary, fontSize: scaleFont(14.5) }]}>{DEVELOPER.bio}</Text>
            </Section>

            <Section title="TEKNOLOJİLER">
              <Text style={[styles.para, { color: colors.textPrimary, fontSize: scaleFont(14.5) }]}>
                {joinKeepWords(DEVELOPER.skills)}
              </Text>
            </Section>

            <Section title="PROJELER">
              {DEVELOPER.projects.map((proj, i) => (
                <View
                  key={proj.name}
                  style={[
                    styles.item,
                    i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                  ]}
                >
                  <Text style={[styles.itemTitle, { color: colors.navy, fontSize: scaleFont(15) }]}>{proj.name}</Text>
                  <Text style={[styles.itemMeta, { color: colors.textSecondary, fontSize: scaleFont(12.5) }]}>
                    {proj.role} · {proj.stack}
                  </Text>
                  <Text style={[styles.para, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>{proj.summary}</Text>
                </View>
              ))}
            </Section>

            <Section title="EĞİTİM">
              {DEVELOPER.education.map((ed, i) => (
                <View
                  key={ed.school}
                  style={[
                    styles.item,
                    i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                  ]}
                >
                  <Text style={[styles.itemTitle, { color: colors.navy, fontSize: scaleFont(15) }]}>{ed.school}</Text>
                  <Text style={[styles.itemMeta, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
                    {ed.detail}
                  </Text>
                </View>
              ))}
            </Section>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  rowLabel: { fontWeight: '600' },
  rowValue: { fontWeight: '700' },
  modalRoot: { flex: 1 },
  modalHeader: {
    minHeight: 52,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: { fontWeight: '800' },
  close: { fontWeight: '700' },
  modalBody: { paddingHorizontal: 20, paddingBottom: 36 },
  hero: { paddingVertical: 24, gap: 4 },
  heroName: { fontWeight: '800' },
  heroRole: { fontWeight: '600' },
  heroSub: { lineHeight: 18 },
  section: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 18, gap: 10 },
  sectionHead: { fontWeight: '800', letterSpacing: 1 },
  para: { lineHeight: 22 },
  linkRow: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  linkValue: { flexShrink: 1, fontWeight: '600', textAlign: 'right' },
  item: { paddingVertical: 10, gap: 3 },
  itemTitle: { fontWeight: '800' },
  itemMeta: { lineHeight: 18 },
});
