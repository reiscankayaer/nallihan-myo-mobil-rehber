/*
================================================================================
DOSYA: mobile/src/features/campus/CampusSearchModal.jsx
NE YAPAR?
  Kampüs içi arama sonuçlarını modal pencere olarak sunan yardımcı arayüz
  bileşenidir. Kullanıcı yazdıkça eşleşen kampüs kayıtlarını anlık listeler.
================================================================================
*/

import React, { useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import { CAMPUS_UNITS } from './campusData';
import { PROGRAMS } from './programsData';
import { DORMS } from '../dorms/dormsData';
import { CITY_PLACES } from '../city/cityData';
import { useTheme } from '../../shared/context/ThemeContext';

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

export default function CampusSearchModal({ visible, onClose, announcements = [] }) {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();
  const [query, setQuery] = useState('');

  const catalog = useMemo(() => {
    const units = CAMPUS_UNITS.map((u) => ({
      id: `unit-${u.id}`,
      title: u.name,
      subtitle: `${u.floor} · ${u.workingHours}`,
      description: u.description,
      badge: 'Birim',
      action: () => { onClose(); router.push('/(tabs)'); },
      searchKey: normalizeTurkish([u.name, u.floor, u.category, u.description, u.workingHours, ...(u.keywords || [])].join(' ')),
    }));
    const programs = PROGRAMS.map((p) => ({
      id: `program-${p.id}`,
      title: p.name,
      subtitle: `${p.duration} · ÖSYM ${p.osymCode}`,
      description: p.employment,
      badge: 'Bölüm',
      action: () => { onClose(); router.push('/bolumler'); },
      searchKey: normalizeTurkish([p.name, p.osymCode, p.labs, p.employment].join(' ')),
    }));
    const dorms = DORMS.map((d) => ({
      id: `dorm-${d.id}`,
      title: d.name,
      subtitle: `${d.gender} · ${d.institution}`,
      description: d.address,
      badge: 'Yurt',
      action: () => { onClose(); router.push('/(tabs)/dorms'); },
      searchKey: normalizeTurkish([d.name, d.gender, d.institution, d.address, ...(d.amenities || [])].join(' ')),
    }));
    const cityPlaces = CITY_PLACES.map((cp) => ({
      id: `city-${cp.id}`,
      title: cp.name,
      subtitle: cp.summary,
      description: cp.detail,
      badge: 'Şehir',
      action: () => { onClose(); router.push('/(tabs)/city'); },
      searchKey: normalizeTurkish([cp.name, cp.summary, cp.detail].join(' ')),
    }));
    const news = announcements.map((a) => ({
      id: `announcement-${a.id}`,
      title: a.baslik || 'Duyuru',
      subtitle: a.ozet || 'Kampüs duyurusu',
      description: a.govde || a.ozet,
      badge: 'Duyuru',
      action: () => { onClose(); router.push('/duyurular'); },
      searchKey: normalizeTurkish([a.baslik, a.ozet, a.govde].join(' ')),
    }));
    const shortcuts = [
      { id: 'sc-obs', title: 'OBS Giriş', subtitle: 'Öğrenci Bilgi Sistemi', description: 'Notlar, ders kayıtları.', badge: 'Kısayol', action: () => { onClose(); Linking.openURL('https://obs.ankara.edu.tr'); }, searchKey: normalizeTurkish('obs giris ogrenci bilgi sistemi') },
      { id: 'sc-yoklama', title: 'Yoklama', subtitle: 'QR kodla derse katılım', description: 'Derste yansıtılan QR kodu okutarak yoklama ver.', badge: 'Kısayol', action: () => { onClose(); router.push('/yoklama'); }, searchKey: normalizeTurkish('yoklama qr karekod devamsizlik burdayim') },
      { id: 'sc-yemekhane', title: 'Yemekhane Menüsü', subtitle: 'Günün yemeği ve fiyatlar', description: 'Öğle ve akşam yemek listeleri.', badge: 'Yemekhane', action: () => { onClose(); router.push('/yemekhane'); }, searchKey: normalizeTurkish('yemekhane gunun yemegi menu fiyatlar') },
      { id: 'sc-takvim', title: 'Akademik Takvim', subtitle: 'Dönem ve sınav tarihleri', description: 'Akademik takvim.', badge: 'Kısayol', action: () => { onClose(); router.push('/takvim'); }, searchKey: normalizeTurkish('akademik takvim donem sinav') },
      { id: 'sc-yonetim', title: 'Okul Yönetimi', subtitle: 'Yönetim ve kadro', description: 'Yüksekokul idari kadrosu.', badge: 'Kısayol', action: () => { onClose(); router.push('/yonetim'); }, searchKey: normalizeTurkish('okul yonetimi mudur idare') },
      { id: 'sc-ulasim', title: 'Ulaşım Hatları', subtitle: 'EGO ve otobüs saatleri', description: 'Nallıhan ulaşım hatları.', badge: 'Ulaşım', action: () => { onClose(); router.push('/ulasim'); }, searchKey: normalizeTurkish('ulasim ego otobus saatleri') },
    ];
    return [...units, ...programs, ...dorms, ...cityPlaces, ...news, ...shortcuts];
  }, [announcements, onClose, router]);

  const results = useMemo(() => {
    const folded = normalizeTurkish(query);
    if (!folded) return [];
    return catalog.filter((item) => item.searchKey.includes(folded));
  }, [catalog, query]);
  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.headerBar, { backgroundColor: '#12234A', borderBottomColor: colors.border }]}>
          <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Ionicons name="search" size={20} color={colors.accent} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Birim, yer, bölüm, yemekhane, yurt veya duyuru..."
              placeholderTextColor={colors.textSecondary}
              autoFocus={true}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              style={[styles.input, { color: colors.textPrimary, fontSize: scaleFont(16) }, Platform.OS === 'web' ? { outlineStyle: 'none' } : null]}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8} style={styles.clearBtn}>
                <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.cancelBtn}>
            <Text style={[styles.cancelText, { fontSize: scaleFont(15) }]}>Vazgeç</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled">
          {query.length === 0 ? (
            <View style={styles.promptWrap}>
              <Ionicons name="search-outline" size={48} color={colors.accent} style={styles.promptIcon} />
              <Text style={[styles.promptTitle, { color: colors.textPrimary, fontSize: scaleFont(18) }]}>Canlı Arama</Text>
              <Text style={[styles.promptText, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>
                Birim, yer, bölüm, yemekhane, yurt, duyuru veya kısayol adı yazarak anında arayın.
              </Text>
            </View>
          ) : results.length === 0 ? (
            <View style={styles.promptWrap}>
              <Ionicons name="alert-circle-outline" size={44} color={colors.textSecondary} style={styles.promptIcon} />
              <Text style={[styles.promptTitle, { color: colors.textPrimary, fontSize: scaleFont(17) }]}>Sonuç Bulunamadı</Text>
              <Text style={[styles.promptText, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
                "{query}" aramasıyla eşleşen kayıt bulunamadı.
              </Text>
            </View>
          ) : (
            <>
              <Text style={[styles.countText, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
                {results.length} kayıt bulundu
              </Text>
              {results.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  onPress={item.action}
                  style={[styles.rowCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                >
                  <View style={styles.rowTop}>
                    <Text style={[styles.rowTitle, { color: colors.textPrimary, fontSize: scaleFont(16) }]}>{item.title}</Text>
                    <View style={[styles.badge, { backgroundColor: colors.accent }]}>
                      <Text style={[styles.badgeText, { color: colors.primary, fontSize: scaleFont(11) }]}>{item.badge}</Text>
                    </View>
                  </View>
                  {item.subtitle ? (
                    <Text style={[styles.rowSubtitle, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>{item.subtitle}</Text>
                  ) : null}
                  {item.description ? (
                    <Text numberOfLines={2} style={[styles.rowDesc, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>{item.description}</Text>
                  ) : null}
                </Pressable>
              ))}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

