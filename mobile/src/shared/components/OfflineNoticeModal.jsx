/*
================================================================================
DOSYA: mobile/src/shared/components/OfflineNoticeModal.jsx
NE YAPAR?
  Kullanıcı uygulamaya internetsiz girdiğinde veya uygulama açıkken interneti
  koptuğunda ekrana otomatik "Çevrimdışı Moddasınız" uyarı penceresi (Modal)
  çıkarır. "Tamam, Anladım" butonuyla kapatılır; istenirse tek tıkla çevrimdışı
  çalışan Kampüs Oyun Merkezi'ne geçilebilir.

VERİ AKIŞI:
  1) Telefonda (iOS/Android): @react-native-community/netinfo kütüphanesi ile
     hem açılışta (NetInfo.fetch) hem de anlık değişimlerde (addEventListener)
     bağlantı durumu dinlenir.
  2) Tarayıcıda (Web): navigator.onLine ve window 'online'/'offline' olayları
     dinlenir (Chrome DevTools Offline testi burada yakalanır).
  3) Kullanıcı "Tamam" dediğinde dismissedRef = true yapılır; internet geri
     gelip tekrar kopana kadar aynı uyarı üst üste gösterilmez.
  4) Küçük telefon ekranlarında veya Büyük yazı boyutunda taşma olmaması için
     modal gövdesi maxHeight: '82%' ve tam genişlikli iç ScrollView ile korunur.

ÖNEMLİ FONKSİYONLAR:
  - isStateOffline(state): NetInfo nesnesinden kesin kopma bilgisini ayırır.
  - updateConnectivity(offline): Kopma/bağlanma durumuna göre modalı açar/kapatır.
  - handleDismiss(): Modalı kapatır ve o oturum için onaylandı işaretler.
  - handleOpenGames(): Modalı kapatıp /oyunlar ekranına yönlendirir.
================================================================================
*/

import { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme } from '../context/ThemeContext';
import ScalePressable from './ScalePressable';

// Yalnızca kesin bağlantı kopmasını çevrimdışı kabul eder (yanlış pozitif önlenir)
function isStateOffline(state) {
  if (!state) return false;
  return state.isConnected === false || state.isInternetReachable === false;
}

export default function OfflineNoticeModal() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();

  const [visible, setVisible] = useState(false);

  // Aynı kopmada kullanıcı onay verdiyse tekrar modal açılmasını engeller
  const dismissedRef = useRef(false);

  useEffect(() => {
    let active = true;

    function updateConnectivity(offline) {
      if (!active) return;

      if (offline) {
        if (!dismissedRef.current) {
          setVisible(true);
        }
      } else {
        dismissedRef.current = false;
        setVisible(false);
      }
    }

    // 1) İlk açılış kontrolü
    if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
      updateConnectivity(navigator.onLine === false);
    } else {
      NetInfo.fetch()
        .then((state) => updateConnectivity(isStateOffline(state)))
        .catch(() => {});
    }

    // 2) Mobil anlık bağlantı değişimi dinleyicisi
    const unsubscribeNetInfo = NetInfo.addEventListener((state) => {
      if (Platform.OS === 'web') return;
      updateConnectivity(isStateOffline(state));
    });

    // 3) Tarayıcı anlık online/offline olayları
    let cleanupWeb = () => {};
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const onOffline = () => updateConnectivity(true);
      const onOnline = () => updateConnectivity(false);
      window.addEventListener('offline', onOffline);
      window.addEventListener('online', onOnline);
      cleanupWeb = () => {
        window.removeEventListener('offline', onOffline);
        window.removeEventListener('online', onOnline);
      };
    }

    return () => {
      active = false;
      unsubscribeNetInfo();
      cleanupWeb();
    };
  }, []);

  function handleDismiss() {
    dismissedRef.current = true;
    setVisible(false);
  }

  function handleOpenGames() {
    dismissedRef.current = true;
    setVisible(false);
    router.push('/oyunlar');
  }

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleDismiss}
    >
      <Pressable style={styles.backdrop} onPress={handleDismiss}>
        <Pressable
          onPress={(event) => event.stopPropagation()}
          style={[
            styles.dialog,
            {
              backgroundColor: colors.card,
              borderColor: colors.accent,
            },
          ]}
        >
          <ScrollView
            style={styles.dialogScroll}
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.dialogContent}
          >
            <View style={styles.iconCircle}>
              <Ionicons name="cloud-offline-outline" size={24} color="#DFC070" />
            </View>

            <Text
              accessibilityRole="header"
              style={[
                styles.title,
                { color: colors.textPrimary, fontSize: scaleFont(17) },
              ]}
            >
              Çevrimdışı Moddasınız
            </Text>

            <Text
              style={[
                styles.message,
                { color: colors.textSecondary, fontSize: scaleFont(13) },
              ]}
            >
              İnternet bağlantısı algılanmadı. Yemek menüsü, duyurular, ulaşım ve
              bölüm bilgileri cihazınızdaki son güncel kayıtlardan gösterilir.
            </Text>

            <View
              style={[
                styles.infoBox,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.infoRow}>
                <Ionicons name="checkmark-circle" size={15} color={colors.accent} />
                <Text
                  style={[
                    styles.infoText,
                    { color: colors.textPrimary, fontSize: scaleFont(12) },
                  ]}
                >
                  Kayıtlı kampüs verileri çevrimdışı okunabilir
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="game-controller" size={15} color={colors.accent} />
                <Text
                  style={[
                    styles.infoText,
                    { color: colors.textPrimary, fontSize: scaleFont(12) },
                  ]}
                >
                  Kampüs Oyun Merkezi internetsiz çalışır
                </Text>
              </View>
            </View>

            {/* Tam genişlikli aksiyon butonları */}
            <View style={styles.actions}>
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="Tamam, anladım"
                onPress={handleDismiss}
                style={styles.primaryBtn}
              >
                <Text style={[styles.primaryBtnText, { fontSize: scaleFont(14) }]}>
                  Tamam, Anladım
                </Text>
              </ScalePressable>

              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="Oyun Merkezine Git"
                onPress={handleOpenGames}
                haptic="selection"
                style={[styles.secondaryBtn, { borderColor: colors.border }]}
              >
                <Ionicons name="game-controller-outline" size={16} color={colors.accent} />
                <Text
                  style={[
                    styles.secondaryBtnText,
                    { color: colors.textPrimary, fontSize: scaleFont(13) },
                  ]}
                >
                  Oyun Merkezine Git
                </Text>
              </ScalePressable>
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 15, 32, 0.74)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  dialog: {
    width: '100%',
    maxWidth: 320,
    maxHeight: '82%',
    borderWidth: 1.5,
    borderRadius: 18,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 16,
  },
  dialogScroll: {
    width: '100%',
  },
  dialogContent: {
    padding: 16,
    alignItems: 'center',
    gap: 9,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#12234A',
    borderWidth: 2,
    borderColor: '#C0A058',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontWeight: '800',
    textAlign: 'center',
  },
  message: {
    textAlign: 'center',
    lineHeight: 18,
  },
  infoBox: {
    width: '100%',
    alignSelf: 'stretch',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoText: {
    flex: 1,
    fontWeight: '600',
    lineHeight: 16,
  },
  actions: {
    width: '100%',
    alignSelf: 'stretch',
    gap: 8,
    marginTop: 4,
  },
  primaryBtn: {
    width: '100%',
    alignSelf: 'stretch',
    minHeight: 44,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#12234A',
    borderWidth: 1.5,
    borderColor: '#C0A058',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  secondaryBtn: {
    width: '100%',
    alignSelf: 'stretch',
    minHeight: 40,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  secondaryBtnText: {
    fontWeight: '700',
  },
});
