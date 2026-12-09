/*
================================================================================
DOSYA: mobile/src/shared/components/InfoModal.js
NE YAPAR?
  Fiyat listesi, duyuru detayı, KVKK/Gizlilik metni gibi bilgi pencerelerinin
  ortak kapsayıcı bileşenidir. Başlık, kapatma düğmesi ve içeriden kaydırılabilir
  gövdeyi standartlaştırır.

VERİ AKIŞI:
  - useWindowDimensions() ile anlık pencere yüksekliğini dinler; ekran boyutu
    değişse veya büyük yazı modu açılsa bile kart yüksekliği ekranın %76'sını
    aşmaz, içindeki ScrollView güvenle kayar.
  - Web'de createPortal ile document.body üstüne çizilir; iOS ve Android'de
    yerel React Native Modal kullanılır (Android geri tuşu onClose tetikler).

ÖNEMLİ BİLEŞENLER:
  - ModalCard: Başlık, kapatma butonu ve kaydırılabilir içerik kartı.
  - InfoModal: Web/Mobil platform farkını soyutlayan ana modal katmanı.
================================================================================
*/

import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme } from '../context/ThemeContext';
import ScalePressable from './ScalePressable';

function ModalCard({ title, onClose, children, colors, scaleFont, maxHeight }) {
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.accent,
          maxHeight,
        },
      ]}
    >
      <View style={[styles.titleRow, { borderBottomColor: colors.border }]}>
        <Text
          accessibilityRole="header"
          numberOfLines={2}
          style={[styles.title, { color: colors.textPrimary, fontSize: scaleFont(18) }]}
        >
          {title}
        </Text>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="Kapat"
          onPress={onClose}
          scaleTo={0.9}
          haptic="selection"
          hitSlop={8}
          style={[styles.close, { backgroundColor: colors.surface }]}
        >
          <Ionicons name="close" size={20} color={colors.textPrimary} />
        </ScalePressable>
      </View>

      <ScrollView
        style={styles.bodyScroll}
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </View>
  );
}

export default function InfoModal({ visible, title, onClose, children }) {
  const { colors, scaleFont } = useTheme();
  const { height } = useWindowDimensions();

  // Ekran yüksekliği değiştikçe kart üst sınırını dinamik hesapla (taşmayı önler)
  const maxCardHeight = Math.max(260, Math.round(height * 0.76));

  const sheet = (
    <View style={[styles.backdrop, Platform.OS === 'web' ? styles.webBackdrop : null]}>
      <Pressable
        accessibilityLabel="Pencereyi kapat"
        onPress={onClose}
        style={styles.backdropHit}
      />
      <ModalCard
        title={title}
        onClose={onClose}
        colors={colors}
        scaleFont={scaleFont}
        maxHeight={maxCardHeight}
      >
        {children}
      </ModalCard>
    </View>
  );

  if (Platform.OS === 'web') {
    if (!visible || typeof document === 'undefined') {
      return null;
    }
    const { createPortal } = require('react-dom');
    return createPortal(<View style={webLayer}>{sheet}</View>, document.body);
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
      accessibilityViewIsModal
    >
      {sheet}
    </Modal>
  );
}

const webLayer = {
  position: 'fixed',
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
  zIndex: 1000,
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 15, 32, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  webBackdrop: {
    paddingBottom: 72,
  },
  backdropHit: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    overflow: 'hidden',
    zIndex: 1,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 14,
  },
  bodyScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    flex: 1,
    fontWeight: '800',
  },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: 10,
    paddingBottom: 4,
  },
});
