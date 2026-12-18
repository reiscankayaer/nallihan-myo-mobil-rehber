/*
================================================================================
DOSYA: mobile/app/(tabs)/settings.js
NE YAPAR?
  Uygulamanın Ayarlar sekmesidir. Görünüm (Karanlık Mod + 3 kademeli yazı
  boyutu), Depolama, Bildirimler, Uygulama (tanıtım turu, paylaşım) ve
  Hakkında (KVKK, okul iletişimi, geliştirici) gruplarını sade listeler halinde
  sunar: beyaz zemin, ikon ve açıklama satırı yok; satırlar ince çizgiyle ayrılır.

  NOT (bildirimler): Duyurular / Etkinlikler anahtarları bu sürümde yalnızca
  ekrandaki tercihi değiştirir; push bildirim altyapısı (expo-notifications +
  sunucu tarafı gönderim) henüz yoktur, telefona bildirim düşmez.

VERİ AKIŞI:
  - Tema ve yazı boyutu ThemeContext üzerinden AsyncStorage'da saklanır.
  - inspectOfflineCache() cihazdaki AsyncStorage anahtarlarını tarar; tema,
    tanıtım ve oyun rekoru anahtarlarını (PROTECTED_KEYS) koruyarak yalnızca
    çevrimdışı kampüs önbelleğinin kayıt sayısını ve KB boyutunu hesaplar.
  - "Tanıtım turunu tekrar izle" satırı gerçek OnboardingScreen bileşenini
    tam ekran Modal içinde açar (sunum/demo sırasında uygulamayı silmeye gerek
    kalmadan ilk açılış slaytları gösterilebilir).

ÖNEMLİ FONKSİYONLAR:
  - inspectOfflineCache(): Çevrimdışı saklanan veri sayısını ve boyutunu ölçer.
  - handleClearCache(): Kullanıcı ayarlarını koruyarak yalnızca önbelleği siler.
  - shareApp(): İşletim sistemi paylaşım penceresini açar.
================================================================================
*/

import { useCallback, useEffect, useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../src/shared/services/firebase';
import AsyncStorage from '@react-native-async-storage/async-storage';

import OnboardingScreen from '../../src/features/onboarding/OnboardingScreen';
import DeveloperCard from '../../src/features/settings/DeveloperCard';
import ScreenFrame from '../../src/shared/components/ScreenFrame';
import PrivacyNotice from '../../src/features/settings/PrivacyNotice';
import InfoModal from '../../src/shared/components/InfoModal';
import { FONT_SIZE_LEVELS, useTheme } from '../../src/shared/context/ThemeContext';

const LEVEL_LABEL = {
  small: 'Küçük',
  normal: 'Normal',
  large: 'Büyük',
};

const DEFAULT_APP_URL = (process.env.EXPO_PUBLIC_APP_URL || 'https://nallihan-myo-mobil-rehber-mobile.vercel.app').trim();
const SHARE_INTRO =
  'Nallıhan MYO Mobil Rehber — Kampüs duyuruları, yemekhane menüsü, EGO 677 & ÖTA 577-3 saatleri ve akademik takvim tek uygulamada!';

function resolveShareUrl(customUrl) {
  const candidate = String(customUrl || DEFAULT_APP_URL || '').trim();
  if (/^https?:\/\//i.test(candidate)) return candidate;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const origin = window.location?.origin || '';
    if (/^https?:\/\//i.test(origin) && !/localhost|127\.0\.0\.1/i.test(origin)) {
      return origin;
    }
  }
  return '';
}
const SCHOOL_MAIL = 'nmyo@ankara.edu.tr';

// Önbellek temizlenirken ASLA silinmeyecek kullanıcı tercihi / rekor anahtarları
const PROTECTED_KEYS = new Set([
  '@nallihan-myo/gorunum',
  '@nallihan-myo/games/scores',
  'nmyo_onboarding_seen',
]);

const NOTICE_ROWS = [
  { id: 'duyurular', label: 'Duyurular' },
  { id: 'etkinlikler', label: 'Etkinlikler' },
];

function formatBytes(bytes) {
  if (bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function SettingsGroup({ title, children }) {
  const { colors, scaleFont } = useTheme();
  const items = (Array.isArray(children) ? children : [children]).flat().filter(Boolean);

  return (
    <View style={styles.group}>
      <Text style={[styles.groupTitle, { color: colors.textSecondary, fontSize: scaleFont(11.5) }]}>
        {title}
      </Text>
      <View style={[styles.list, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {items.map((child, i) => (
          <View
            key={child.key || i}
            style={i > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border } : null}
          >
            {child}
          </View>
        ))}
      </View>
    </View>
  );
}

function SwitchRow({ label, value, onValueChange }) {
  const { colors, scaleFont } = useTheme();

  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        accessibilityState={{ checked: value }}
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: '#CBD5E1', true: colors.navy }}
        thumbColor="#FFFFFF"
        ios_backgroundColor="#CBD5E1"
      />
    </View>
  );
}

function ValueRow({ label, value }) {
  const { colors, scaleFont } = useTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>{value}</Text>
    </View>
  );
}

function ActionRow({ label, value, onPress, danger = false }) {
  const { colors, scaleFont } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.chip }]}
    >
      <Text
        style={[
          styles.rowLabel,
          { color: danger ? colors.danger : colors.textPrimary, fontSize: scaleFont(15) },
        ]}
      >
        {label}
      </Text>
      {value ? (
        <Text style={[styles.rowValue, { color: colors.navy, fontSize: scaleFont(14) }]}>{value}</Text>
      ) : null}
    </Pressable>
  );
}

async function shareApp(customUrl, setNotice) {
  const url = resolveShareUrl(customUrl);
  const message = url ? `${SHARE_INTRO}\n${url}` : SHARE_INTRO;

  if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(
          url
            ? { title: 'Nallıhan MYO Mobil Rehber', text: SHARE_INTRO, url }
            : { title: 'Nallıhan MYO Mobil Rehber', text: SHARE_INTRO },
        );
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(message);
        setNotice(url ? `Uygulama bağlantısı kopyalandı: ${url}` : 'Paylaşım metni panoya kopyalandı.');
        return;
      }
    } catch {}
    setNotice(message);
    return;
  }

  try {
    await Share.share(
      url
        ? { title: 'Nallıhan MYO Mobil Rehber', message, url }
        : { title: 'Nallıhan MYO Mobil Rehber', message },
    );
  } catch (error) {
    if (String(error?.message || '').includes('not supported')) {
      setNotice(message);
    }
  }
}

function mailSchool() {
  const subject = encodeURIComponent('Nallıhan MYO Mobil Rehber geri bildirim');
  Linking.openURL(`mailto:${SCHOOL_MAIL}?subject=${subject}`);
}

export default function AyarlarScreen() {
  const { colors, isDark, fontSizeLevel, setFontSizeLevel, toggleMode, scaleFont } = useTheme();
  const [shareUrl, setShareUrl] = useState(DEFAULT_APP_URL);

  useEffect(() => {
    if (!db) return undefined;
    return onSnapshot(
      doc(db, 'settings', 'contact'),
      (snap) => {
        const url = snap.exists() ? String(snap.data()?.appShareUrl || '').trim() : '';
        // Yalnızca http(s) bağlantısı paylaşılır; aksi hâlde yerleşik adres kullanılır
        setShareUrl(/^https?:\/\//i.test(url) ? url : DEFAULT_APP_URL);
      },
      () => {},
    );
  }, []);

  const [notices, setNotices] = useState({
    duyurular: false,
    etkinlikler: false,
  });
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [cacheStats, setCacheStats] = useState({ count: 0, bytes: 0, loading: true });

  // Cihazdaki çevrimdışı veri önbelleğini tarayıp kayıt sayısı ve boyutunu hesaplar
  const inspectOfflineCache = useCallback(async () => {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const cacheKeys = allKeys.filter((k) => !PROTECTED_KEYS.has(k));
      if (cacheKeys.length === 0) {
        setCacheStats({ count: 0, bytes: 0, loading: false });
        return;
      }
      const pairs = await AsyncStorage.multiGet(cacheKeys);
      let totalBytes = 0;
      for (const [, val] of pairs) {
        if (typeof val === 'string') totalBytes += val.length * 2;
      }
      setCacheStats({ count: cacheKeys.length, bytes: totalBytes, loading: false });
    } catch {
      setCacheStats({ count: 0, bytes: 0, loading: false });
    }
  }, []);

  useEffect(() => {
    inspectOfflineCache();
  }, [inspectOfflineCache]);

  async function handleClearCache() {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const cacheKeys = allKeys.filter((k) => !PROTECTED_KEYS.has(k));
      if (cacheKeys.length === 0) {
        setNotice('Temizlenecek çevrimdışı önbellek bulunmuyor.');
        return;
      }
      await AsyncStorage.multiRemove(cacheKeys);
      await inspectOfflineCache();
      setNotice('Çevrimdışı önbellek temizlendi. Tema ve oyun rekorların korundu.');
    } catch {
      setNotice('Önbellek temizlenirken bir sorun oluştu.');
    }
  }

  return (
    <ScreenFrame>
      <View>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.navy, fontSize: scaleFont(24) }]}>
          Ayarlar
        </Text>
        <View style={[styles.titleLine, { backgroundColor: colors.divider }]} />
      </View>

      <SettingsGroup title="GÖRÜNÜM">
        <SwitchRow key="dark" label="Karanlık mod" value={isDark} onValueChange={toggleMode} />
        <View key="font" style={styles.row}>
          <Text style={[styles.rowLabel, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>Yazı boyutu</Text>
          <View style={[styles.segment, { backgroundColor: colors.chip }]}>
            {Object.keys(FONT_SIZE_LEVELS).map((level) => {
              const selected = fontSizeLevel === level;
              return (
                <Pressable
                  key={level}
                  accessibilityRole="button"
                  accessibilityLabel={`${LEVEL_LABEL[level]} yazı boyutu`}
                  accessibilityState={{ selected }}
                  onPress={() => setFontSizeLevel(level)}
                  style={[styles.segBtn, selected && { backgroundColor: colors.card }]}
                >
                  <Text
                    style={{
                      color: selected ? colors.navy : colors.textSecondary,
                      fontSize: scaleFont(13),
                      fontWeight: selected ? '800' : '600',
                    }}
                  >
                    {LEVEL_LABEL[level]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </SettingsGroup>

      <SettingsGroup title="DEPOLAMA">
        <ValueRow
          key="cache"
          label="Kampüs önbelleği"
          value={cacheStats.loading ? '…' : `${cacheStats.count} paket · ${formatBytes(cacheStats.bytes)}`}
        />
        <ActionRow key="clear" label="Önbelleği temizle" onPress={handleClearCache} danger />
      </SettingsGroup>

      <SettingsGroup title="BİLDİRİMLER">
        {NOTICE_ROWS.map((row) => (
          <SwitchRow
            key={row.id}
            label={row.label}
            value={notices[row.id]}
            onValueChange={(next) => {
              setNotices((current) => ({ ...current, [row.id]: next }));
            }}
          />
        ))}
      </SettingsGroup>

      <SettingsGroup title="UYGULAMA">
        <ActionRow key="tour" label="Tanıtım turunu izle" onPress={() => setTourOpen(true)} />
        <ActionRow key="share" label="Uygulamayı paylaş" onPress={() => shareApp(shareUrl, setNotice)} />
      </SettingsGroup>

      {notice ? (
        <Text style={[styles.notice, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>{notice}</Text>
      ) : null}

      <SettingsGroup title="HAKKINDA">
        <ActionRow key="kvkk" label="Gizlilik ve KVKK" onPress={() => setPrivacyOpen(true)} />
        <ActionRow key="mail" label="Okul iletişim" onPress={mailSchool} />
        <DeveloperCard key="dev" rowStyle={styles.row} />
      </SettingsGroup>

      <Text style={[styles.version, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
        Nallıhan MYO Mobil Rehber · v1.0.0
      </Text>

      {/* KVKK ve Gizlilik Modalı */}
      <InfoModal
        visible={privacyOpen}
        title="Gizlilik ve KVKK"
        onClose={() => setPrivacyOpen(false)}
      >
        <PrivacyNotice />
      </InfoModal>

      {/* Tam Ekran Tanıtım Turu Tekrarı */}
      <Modal
        visible={tourOpen}
        animationType="slide"
        onRequestClose={() => setTourOpen(false)}
      >
        <OnboardingScreen onDone={() => setTourOpen(false)} />
      </Modal>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: '800' },
  titleLine: { height: 1, marginTop: 10 },
  group: { gap: 8 },
  groupTitle: { fontWeight: '800', letterSpacing: 1, marginLeft: 2 },
  list: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  row: {
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowLabel: { flexShrink: 1, fontWeight: '600' },
  rowValue: { fontWeight: '600', fontVariant: ['tabular-nums'], textAlign: 'right' },
  segment: { flexDirection: 'row', borderRadius: 10, padding: 3 },
  segBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  notice: { lineHeight: 19, paddingHorizontal: 2 },
  version: { textAlign: 'center', paddingVertical: 4 },
});
