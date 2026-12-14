/*
================================================================================
DOSYA: mobile/app/(tabs)/settings.js
NE YAPAR?
  Uygulamanın Ayarlar sekmesidir. Görünüm (Karanlık Mod + 3 kademeli yazı
  boyutu), Çevrimdışı Önbellek yönetimi, Bildirim tercihleri, Hızlı İşlemler
  (canlı Tanıtım Turu tekrarı ve Paylaşım) ile Kurumsal / KVKK bölümlerini
  gruplu kartlar halinde sunar.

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
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../src/shared/services/firebase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from '@expo/vector-icons/Ionicons';

import OnboardingScreen from '../../src/features/onboarding/OnboardingScreen';
import DeveloperCard from '../../src/features/settings/DeveloperCard';
import ScreenFrame from '../../src/shared/components/ScreenFrame';
import ScalePressable from '../../src/shared/components/ScalePressable';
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
  { id: 'yemekhane', label: 'Yemekhane menüsü' },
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

  return (
    <View style={styles.group}>
      <Text style={[styles.groupTitle, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
        {title}
      </Text>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {children}
      </View>
    </View>
  );
}

function SwitchRow({ label, detail, value, onValueChange, last }) {
  const { colors, scaleFont } = useTheme();

  return (
    <View
      style={[
        styles.row,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
      ]}
    >
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>
          {label}
        </Text>
        {detail ? (
          <Text style={[styles.rowDetail, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
            {detail}
          </Text>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={label}
        accessibilityState={{ checked: value }}
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: '#64748B', true: colors.accent }}
        thumbColor="#FFFFFF"
        ios_backgroundColor="#64748B"
      />
    </View>
  );
}

function ActionRow({ icon, label, subtitle, onPress, last, danger = false }) {
  const { colors, scaleFont } = useTheme();

  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={label}
      haptic="selection"
      scaleTo={0.985}
      onPress={onPress}
      style={[
        styles.row,
        styles.actionRowFull,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
      ]}
    >
      {icon ? (
        <View
          style={[
            styles.rowIconWrap,
            { backgroundColor: danger ? 'rgba(220, 38, 38, 0.12)' : colors.accentSoft },
          ]}
        >
          <Ionicons
            name={icon}
            size={17}
            color={danger ? colors.danger : colors.accent}
          />
        </View>
      ) : null}
      <View style={styles.rowText}>
        <Text
          style={[
            styles.rowLabel,
            { color: danger ? colors.danger : colors.textPrimary, fontSize: scaleFont(15) },
          ]}
        >
          {label}
        </Text>
        {subtitle ? (
          <Text style={[styles.rowDetail, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </ScalePressable>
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
        setShareUrl(url || DEFAULT_APP_URL);
      },
      () => {},
    );
  }, []);

  const [notices, setNotices] = useState({
    duyurular: false,
    etkinlikler: false,
    yemekhane: false,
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
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: colors.textPrimary, fontSize: scaleFont(26) }]}
      >
        Ayarlar
      </Text>

      {/* Görünüm Ayarları */}
      <SettingsGroup title="Görünüm">
        <SwitchRow
          label="Karanlık mod"
          detail={isDark ? 'Koyu palet aktif · cihazda saklanır.' : 'Açık palet aktif · cihazda saklanır.'}
          value={isDark}
          onValueChange={toggleMode}
        />
        <View style={styles.fontBlock}>
          <Text style={[styles.rowLabel, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>
            Yazı boyutu
          </Text>
          <Text style={[styles.rowDetail, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
            Küçük (0.9x), Normal (1.0x), Büyük (1.15x) — tüm ekranlarda anında uygulanır.
          </Text>
          <View style={styles.levels}>
            {Object.keys(FONT_SIZE_LEVELS).map((level) => {
              const selected = fontSizeLevel === level;
              return (
                <ScalePressable
                  key={level}
                  accessibilityRole="button"
                  accessibilityLabel={`${LEVEL_LABEL[level]} yazı boyutu`}
                  accessibilityState={{ selected }}
                  haptic="selection"
                  scaleTo={0.95}
                  onPress={() => setFontSizeLevel(level)}
                  style={[
                    styles.levelButton,
                    {
                      backgroundColor: selected ? colors.accent : colors.surface,
                      borderColor: selected ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: selected ? '#0B1633' : colors.textPrimary,
                      fontSize: scaleFont(14),
                      fontWeight: '800',
                    }}
                  >
                    {LEVEL_LABEL[level]}
                  </Text>
                </ScalePressable>
              );
            })}
          </View>
        </View>
      </SettingsGroup>

      {/* Çevrimdışı Depolama & Önbellek */}
      <SettingsGroup title="Çevrimdışı Depolama">
        <View style={[styles.row, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
          <View style={[styles.rowIconWrap, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="cloud-done-outline" size={17} color={colors.accent} />
          </View>
          <View style={styles.rowText}>
            <Text style={[styles.rowLabel, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>
              Kayıtlı Kampüs Önbelleği
            </Text>
            <Text style={[styles.rowDetail, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
              {cacheStats.loading
                ? 'Hesaplanıyor...'
                : `${cacheStats.count} veri paketi · ${formatBytes(cacheStats.bytes)}`}
            </Text>
          </View>
        </View>
        <ActionRow
          icon="trash-outline"
          label="Önbelleği Temizle"
          subtitle="Tema tercihin ve oyun rekorların silinmez"
          onPress={handleClearCache}
          danger
          last
        />
      </SettingsGroup>

      {/* Bildirim Tercihleri */}
      <SettingsGroup title="Bildirimler">
        {NOTICE_ROWS.map((row, index) => (
          <SwitchRow
            key={row.id}
            label={row.label}
            value={notices[row.id]}
            last={index === NOTICE_ROWS.length - 1}
            onValueChange={(next) => {
              setNotices((current) => ({ ...current, [row.id]: next }));
            }}
          />
        ))}
        <Text style={[styles.footnote, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
          Bu sürümde tercihler cihazda tutulur; push bildirim izni ileride ayrıca sorulur.
        </Text>
      </SettingsGroup>

      {/* Hızlı İşlemler */}
      <SettingsGroup title="Hızlı İşlemler">
        <ActionRow
          icon="sparkles-outline"
          label="Tanıtım Turunu Tekrar İzle"
          subtitle="İlk açılış tanıtım slaytlarını açar"
          onPress={() => setTourOpen(true)}
        />
        <ActionRow
          icon="share-social-outline"
          label="Uygulamayı Arkadaşınla Paylaş"
          onPress={() => shareApp(shareUrl, setNotice)}
          last
        />
      </SettingsGroup>

      {notice ? (
        <View
          style={[
            styles.noticeBox,
            { backgroundColor: colors.card, borderColor: colors.accent },
          ]}
        >
          <Ionicons name="checkmark-circle-outline" size={17} color={colors.accent} />
          <Text style={[styles.notice, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
            {notice}
          </Text>
        </View>
      ) : null}

      {/* Kurumsal */}
      <SettingsGroup title="Kurumsal">
        <ActionRow
          icon="shield-checkmark-outline"
          label="Gizlilik Politikası ve KVKK"
          onPress={() => setPrivacyOpen(true)}
        />
        <ActionRow
          icon="mail-outline"
          label="Okul İletişim ve Geri Bildirim"
          subtitle={SCHOOL_MAIL}
          onPress={mailSchool}
          last
        />
      </SettingsGroup>

      <DeveloperCard />

      {/* KVKK ve Gizlilik Modalı */}
      <InfoModal
        visible={privacyOpen}
        title="Gizlilik ve KVKK"
        onClose={() => setPrivacyOpen(false)}
      >
        <Text style={[styles.modalText, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>
          Bu rehber hesap açmaz. Ad, telefon ve konum bilgisi bu sürümde toplanmaz.
        </Text>
        <Text style={[styles.modalText, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
          Karanlık mod, yazı boyutu, çevrimdışı veri önbelleği ve mini oyun rekorları
          yalnızca kendi cihaz hafızanızda saklanır.
        </Text>
        <Text style={[styles.modalText, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>
          Bu metin uygulama içi kısa bilgilendirme amaçlıdır; üniversitenin resmi
          kurumsal aydınlatma metninin yerine geçmez.
        </Text>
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
  title: {
    fontWeight: '800',
  },
  group: {
    gap: 8,
  },
  groupTitle: {
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginLeft: 4,
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  row: {
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  actionRowFull: {
    width: '100%',
  },
  rowIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowLabel: {
    fontWeight: '700',
  },
  rowDetail: {
    lineHeight: 17,
  },
  fontBlock: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  levels: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  levelButton: {
    flex: 1,
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  footnote: {
    lineHeight: 17,
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  noticeBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  notice: {
    flex: 1,
    lineHeight: 19,
    fontWeight: '600',
  },
  signature: {
    alignItems: 'center',
    gap: 3,
    paddingVertical: 8,
  },
  signatureText: {
    textAlign: 'center',
    lineHeight: 18,
  },
  modalText: {
    lineHeight: 22,
  },
});
