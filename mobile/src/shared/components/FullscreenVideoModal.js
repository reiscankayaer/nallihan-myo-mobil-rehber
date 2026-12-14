import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import LocalHeroVideo from './LocalHeroVideo';

export default function FullscreenVideoModal({ visible, source, title, onClose }) {
  return (
    <Modal
      visible={Boolean(visible && source)}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View style={styles.header}>
          <Text numberOfLines={1} style={styles.title}>
            {title || 'Tanıtım Videosu'}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Videoyu kapat"
            onPress={onClose}
            style={styles.closeBtn}
            hitSlop={10}
          >
            <Ionicons name="close" size={22} color="#1E1510" />
          </Pressable>
        </View>

        <View style={styles.playerBox}>
          {visible && source ? (
            <LocalHeroVideo
              source={source}
              active
              loop
              controls
              contentFit="contain"
            />
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 8, 16, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  header: {
    width: '100%',
    maxWidth: 720,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 4,
    gap: 12,
  },
  title: {
    flex: 1,
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E6C27A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerBox: {
    width: '100%',
    maxWidth: 720,
    aspectRatio: 16 / 9,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
});
