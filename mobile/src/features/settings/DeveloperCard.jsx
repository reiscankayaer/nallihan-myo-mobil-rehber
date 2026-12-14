/*
================================================================================
DOSYA: mobile/src/features/settings/DeveloperCard.jsx
NE YAPAR?
  Ayarlar sekmesinin altında geliştirici profil kartını ve dokununca açılan
  özgeçmiş / portföy penceresini sunar. GitHub, LinkedIn ve e-posta
  bağlantılarına tek dokunuşla erişim sağlar.
================================================================================
*/

import { useState } from 'react';
import { Linking, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';

import ScalePressable from '../../shared/components/ScalePressable';
import { useTheme } from '../../shared/context/ThemeContext';

const DEVELOPER = {
  initials: 'RK',
  name: 'Reiscan Kayaer',
  handle: 'ReisCode.dev',
  role: 'Full-Stack Web & Mobil Geliştirici',
  subtitle: 'Ankara Üniversitesi Nallıhan MYO · Bilgisayar Programcılığı',
  bio: 'Modern web ve mobil uygulamalar geliştiren Bilgisayar Programcılığı öğrencisi. Nallıhan MYO Mobil Rehber uygulamasını ve gerçek zamanlı Firebase Yönetim Paneli’ni uçtan uca tasarlayıp geliştirdi.',
  github: 'https://github.com/reiscankayaer',
  linkedin: 'https://www.linkedin.com/in/reiscan-kayaer-67a454381/',
  email: 'reiscankayaer@gmail.com',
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
    {
      school: 'Ankara Üniversitesi Nallıhan MYO',
      detail: 'Bilgisayar Programcılığı (Ön Lisans)',
    },
    {
      school: 'GoIT Full-Stack Developer Bootcamp',
      detail: 'React, Node.js, MongoDB & Takım Projeleri',
    },
    {
      school: 'Bilişim Teknolojileri – Yazılım Dalı',
      detail: 'Mesleki Eğitim & Ustalık Belgesi',
    },
  ],
};

function openUrl(url) {
  if (!url) return;
  Linking.openURL(url).catch(() => {});
}

export default function DeveloperCard() {
  const { colors, scaleFont } = useTheme();
  const [cvOpen, setCvOpen] = useState(false);

  return (
    <View style={styles.wrap}>
      <LinearGradient
        colors={['#0E1C3D', '#152B5C']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.card}
      >
        <ScalePressable onPress={() => setCvOpen(true)} style={styles.topTap}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{DEVELOPER.initials}</Text>
          </View>

          <View style={styles.identity}>
            <View style={styles.nameRow}>
              <Text style={[styles.name, { fontSize: scaleFont(15.5) }]}>{DEVELOPER.name}</Text>
              <View style={styles.handlePill}>
                <Text style={styles.handleText}>{DEVELOPER.handle}</Text>
              </View>
            </View>
            <Text style={[styles.role, { fontSize: scaleFont(12.5) }]}>{DEVELOPER.role}</Text>
            <Text style={[styles.dept, { fontSize: scaleFont(11) }]}>Bilgisayar Programcılığı</Text>
          </View>

          <Ionicons name="chevron-forward" size={18} color="#DFC070" />
        </ScalePressable>

        <View style={styles.quickRow}>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="GitHub profilini aç"
            onPress={() => openUrl(DEVELOPER.github)}
            style={styles.socialBtn}
          >
            <Ionicons name="logo-github" size={15} color="#F8FAFC" />
            <Text style={styles.socialText}>GitHub</Text>
          </ScalePressable>

          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="LinkedIn profilini aç"
            onPress={() => openUrl(DEVELOPER.linkedin)}
            style={styles.socialBtn}
          >
            <Ionicons name="logo-linkedin" size={15} color="#60A5FA" />
            <Text style={styles.socialText}>LinkedIn</Text>
          </ScalePressable>

          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Geliştirici özgeçmişini aç"
            onPress={() => setCvOpen(true)}
            style={styles.cvBtn}
          >
            <Ionicons name="document-text-outline" size={15} color="#0E1C3D" />
            <Text style={styles.cvBtnText}>Özgeçmiş</Text>
          </ScalePressable>
        </View>
      </LinearGradient>

      <Text style={[styles.versionNote, { color: colors.textSecondary, fontSize: scaleFont(11.5) }]}>
        Ankara Üniversitesi Nallıhan MYO · v1.0.0
      </Text>

      {/* Tam Ekran Geliştirici & Özgeçmiş Modalı */}
      <Modal visible={cvOpen} animationType="slide" onRequestClose={() => setCvOpen(false)}>
        <SafeAreaView
          edges={['top', 'left', 'right', 'bottom']}
          style={[styles.modalRoot, { backgroundColor: colors.background }]}
        >
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary, fontSize: scaleFont(17) }]}>
              Geliştirici & Özgeçmiş
            </Text>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Kapat"
              onPress={() => setCvOpen(false)}
              style={[styles.closeBtn, { backgroundColor: colors.surface }]}
            >
              <Ionicons name="close" size={20} color={colors.textPrimary} />
            </ScalePressable>
          </View>

          <ScrollView contentContainerStyle={styles.modalBody} showsVerticalScrollIndicator={false}>
            <LinearGradient colors={['#0B1633', '#183166']} style={styles.heroBox}>
              <View style={styles.heroAvatar}>
                <Text style={styles.heroAvatarText}>{DEVELOPER.initials}</Text>
              </View>
              <Text style={[styles.heroName, { fontSize: scaleFont(21) }]}>{DEVELOPER.name}</Text>
              <Text style={[styles.heroRole, { fontSize: scaleFont(13.5) }]}>{DEVELOPER.role}</Text>
              <Text style={[styles.heroSub, { fontSize: scaleFont(12) }]}>{DEVELOPER.handle}</Text>

              <View style={styles.heroActions}>
                <ScalePressable onPress={() => openUrl(DEVELOPER.linkedin)} style={styles.heroBtnGold}>
                  <Ionicons name="logo-linkedin" size={16} color="#0B1633" />
                  <Text style={styles.heroBtnGoldText}>LinkedIn</Text>
                </ScalePressable>
                <ScalePressable onPress={() => openUrl(DEVELOPER.github)} style={styles.heroBtnDark}>
                  <Ionicons name="logo-github" size={16} color="#FFFFFF" />
                  <Text style={styles.heroBtnDarkText}>GitHub</Text>
                </ScalePressable>
                <ScalePressable
                  onPress={() => openUrl(`mailto:${DEVELOPER.email}`)}
                  style={styles.heroBtnDark}
                >
                  <Ionicons name="mail-outline" size={16} color="#DFC070" />
                  <Text style={styles.heroBtnDarkText}>E-posta</Text>
                </ScalePressable>
              </View>
            </LinearGradient>

            {/* Hakkımda */}
            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.sectionHead, { color: colors.accent, fontSize: scaleFont(12.5) }]}>
                HAKKIMDA
              </Text>
              <Text style={[styles.bioText, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
                {DEVELOPER.bio}
              </Text>
            </View>

            {/* Teknolojiler */}
            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.sectionHead, { color: colors.accent, fontSize: scaleFont(12.5) }]}>
                TEKNOLOJİ YIĞINI
              </Text>
              <View style={styles.chipWrap}>
                {DEVELOPER.skills.map((skill) => (
                  <View
                    key={skill}
                    style={[styles.skillChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  >
                    <Text style={[styles.skillText, { color: colors.textPrimary, fontSize: scaleFont(12) }]}>
                      {skill}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Öne Çıkan Projeler */}
            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.sectionHead, { color: colors.accent, fontSize: scaleFont(12.5) }]}>
                ÖNE ÇIKAN PROJELER
              </Text>
              <View style={styles.stackList}>
                {DEVELOPER.projects.map((proj) => (
                  <View
                    key={proj.name}
                    style={[styles.projectItem, { borderColor: colors.border, backgroundColor: colors.surface }]}
                  >
                    <View style={styles.projTop}>
                      <Text style={[styles.projName, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
                        {proj.name}
                      </Text>
                      <Text style={styles.projRole}>{proj.role}</Text>
                    </View>
                    <Text style={[styles.projStack, { color: colors.accent, fontSize: scaleFont(11.5) }]}>
                      {proj.stack}
                    </Text>
                    <Text style={[styles.projSummary, { color: colors.textSecondary, fontSize: scaleFont(12.5) }]}>
                      {proj.summary}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Eğitim */}
            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.sectionHead, { color: colors.accent, fontSize: scaleFont(12.5) }]}>
                EĞİTİM & PROGRAMLAR
              </Text>
              <View style={styles.stackList}>
                {DEVELOPER.education.map((ed) => (
                  <View key={ed.school} style={styles.eduRow}>
                    <View style={styles.eduDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.eduSchool, { color: colors.textPrimary, fontSize: scaleFont(13.5) }]}>
                        {ed.school}
                      </Text>
                      <Text style={[styles.eduDetail, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
                        {ed.detail}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10, paddingTop: 4 },
  card: {
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: 'rgba(223, 192, 112, 0.45)',
    padding: 14,
    gap: 12,
  },
  topTap: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(223, 192, 112, 0.16)',
    borderWidth: 1.8,
    borderColor: '#DFC070',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#DFC070', fontSize: 17, fontWeight: '900', letterSpacing: 1 },
  identity: { flex: 1, minWidth: 0, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  name: { color: '#FFFFFF', fontWeight: '800' },
  handlePill: {
    backgroundColor: 'rgba(223, 192, 112, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(223, 192, 112, 0.5)',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
  },
  handleText: { color: '#DFC070', fontSize: 10.5, fontWeight: '800' },
  role: { color: 'rgba(248, 250, 252, 0.9)', fontWeight: '600' },
  dept: { color: 'rgba(248, 250, 252, 0.62)' },
  quickRow: { flexDirection: 'row', gap: 8 },
  socialBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  socialText: { color: '#F8FAFC', fontSize: 12.5, fontWeight: '700' },
  cvBtn: {
    flex: 1.1,
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: '#DFC070',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  cvBtnText: { color: '#0E1C3D', fontSize: 12.5, fontWeight: '800' },
  versionNote: { textAlign: 'center', paddingBottom: 6 },
  modalRoot: { flex: 1 },
  modalHeader: {
    minHeight: 54,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: { fontWeight: '800' },
  closeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  modalBody: { padding: 16, gap: 14, paddingBottom: 32 },
  heroBox: {
    borderRadius: 18,
    borderWidth: 1.2,
    borderColor: 'rgba(223, 192, 112, 0.5)',
    padding: 20,
    alignItems: 'center',
    gap: 5,
  },
  heroAvatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(223, 192, 112, 0.16)',
    borderWidth: 2,
    borderColor: '#DFC070',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  heroAvatarText: { color: '#DFC070', fontSize: 24, fontWeight: '900', letterSpacing: 1.5 },
  heroName: { color: '#FFFFFF', fontWeight: '900' },
  heroRole: { color: '#DFC070', fontWeight: '700', textAlign: 'center' },
  heroSub: { color: 'rgba(248, 250, 252, 0.7)' },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 10 },
  heroBtnGold: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#DFC070',
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  heroBtnGoldText: { color: '#0B1633', fontSize: 13, fontWeight: '800' },
  heroBtnDark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  heroBtnDarkText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  sectionCard: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 10 },
  sectionHead: { fontWeight: '800', letterSpacing: 0.8 },
  bioText: { lineHeight: 21 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  skillChip: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  skillText: { fontWeight: '700' },
  stackList: { gap: 10 },
  projectItem: { borderWidth: 1, borderRadius: 11, padding: 11, gap: 4 },
  projTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  projName: { fontWeight: '800', flexShrink: 1 },
  projRole: {
    backgroundColor: '#DFC070',
    color: '#0B1633',
    fontSize: 10.5,
    fontWeight: '800',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  projStack: { fontWeight: '700' },
  projSummary: { lineHeight: 18 },
  eduRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  eduDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#DFC070', marginTop: 6 },
  eduSchool: { fontWeight: '800' },
  eduDetail: { marginTop: 2 },
});
