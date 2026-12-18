/*
================================================================================
DOSYA: mobile/src/features/games/GameIcon.jsx
NE YAPAR?
  Oyun listesinde ve Ana Sayfa şeridinde her oyunun küçük "uygulama simgesi".
  Genel çizgi ikonlar yerine oyunun kendisinden bir kesit çizer:
    - blockblast: koyu zeminde kabartmalı renkli bloklar (bir L parçası)
    - 2048: sarı taş üzerinde "2048"
    - memory: biri kapalı biri açık (kedi) iki oyun kartı
    - reflex: ortasında yeşil ışık olan basma düğmesi
  Yalnızca View ve Text kullanır; her boyutta keskin kalır.
================================================================================
*/

import { StyleSheet, Text, View } from 'react-native';

export default function GameIcon({ id, size = 50 }) {
  const radius = Math.round(size * 0.26);
  const box = { width: size, height: size, borderRadius: radius };

  if (id === 'blockblast') {
    const cell = Math.round(size * 0.24);
    const gap = Math.max(1, Math.round(size * 0.03));
    // 3x3 ızgarada dolu hücreler: L parçası + iki ayrı blok
    const cells = [
      [0, 0, '#3B82F6'],
      [1, 0, '#3B82F6'],
      [2, 0, '#3B82F6'],
      [2, 1, '#3B82F6'],
      [0, 2, '#F43F5E'],
      [1, 2, '#F59E0B'],
      [2, 2, '#22C55E'],
    ];
    const span = cell * 3 + gap * 2;
    return (
      <View style={[styles.base, box, { backgroundColor: '#13254F' }]}>
        <View style={{ width: span, height: span }}>
          {cells.map(([r, c, color]) => (
            <View
              key={`${r}-${c}`}
              style={[
                styles.block,
                {
                  top: r * (cell + gap),
                  left: c * (cell + gap),
                  width: cell,
                  height: cell,
                  borderRadius: Math.max(2, cell * 0.2),
                  backgroundColor: color,
                  borderWidth: Math.max(1, cell * 0.12),
                  borderTopColor: 'rgba(255,255,255,0.55)',
                  borderLeftColor: 'rgba(255,255,255,0.3)',
                  borderRightColor: 'rgba(0,0,0,0.18)',
                  borderBottomColor: 'rgba(0,0,0,0.3)',
                },
              ]}
            />
          ))}
        </View>
      </View>
    );
  }

  if (id === '2048') {
    return (
      <View style={[styles.base, box, { backgroundColor: '#EDC53F' }]}>
        <View style={[styles.tileShine, { borderRadius: radius }]} />
        <Text
          allowFontScaling={false}
          style={{
            color: '#FFFFFF',
            fontWeight: '900',
            fontSize: size * 0.3,
            letterSpacing: -0.5,
          }}
        >
          2048
        </Text>
      </View>
    );
  }

  if (id === 'memory') {
    const w = size * 0.44;
    const h = size * 0.58;
    return (
      <View style={[styles.base, box, { backgroundColor: '#1F6B4E' }]}>
        <View
          style={[
            styles.card,
            {
              width: w,
              height: h,
              left: size * 0.14,
              top: size * 0.2,
              borderRadius: w * 0.16,
              backgroundColor: '#12234A',
              borderColor: '#FFFFFF',
              transform: [{ rotate: '-10deg' }],
            },
          ]}
        >
          <View style={[styles.cardBackInner, { borderRadius: w * 0.1 }]} />
        </View>
        <View
          style={[
            styles.card,
            {
              width: w,
              height: h,
              left: size * 0.42,
              top: size * 0.22,
              borderRadius: w * 0.16,
              backgroundColor: '#FFFFFF',
              borderColor: '#E5E7EB',
              transform: [{ rotate: '8deg' }],
            },
          ]}
        >
          <Text allowFontScaling={false} style={{ fontSize: w * 0.62 }}>
            🐱
          </Text>
        </View>
      </View>
    );
  }

  // reflex
  const ring = size * 0.66;
  return (
    <View style={[styles.base, box, { backgroundColor: '#111827' }]}>
      <View
        style={{
          width: ring,
          height: ring,
          borderRadius: ring / 2,
          backgroundColor: '#374151',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: ring * 0.72,
            height: ring * 0.72,
            borderRadius: ring,
            backgroundColor: '#22C55E',
            borderWidth: Math.max(1, ring * 0.06),
            borderTopColor: '#86EFAC',
            borderLeftColor: '#4ADE80',
            borderRightColor: '#15803D',
            borderBottomColor: '#166534',
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  block: { position: 'absolute' },
  tileShine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  card: {
    position: 'absolute',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  cardBackInner: {
    position: 'absolute',
    top: '12%',
    left: '14%',
    right: '14%',
    bottom: '12%',
    borderWidth: 1,
    borderColor: 'rgba(223,192,112,0.8)',
  },
});
