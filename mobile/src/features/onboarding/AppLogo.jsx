/*
================================================================================
DOSYA: mobile/src/features/onboarding/AppLogo.jsx
NE YAPAR?
  Nallıhan MYO'nun birbirine geçmiş NM monogramını ve sağ üst köşesine eğik
  yerleşen altın mezuniyet kepini vektör netliğinde çizer.
================================================================================
*/

import { Animated, StyleSheet, Text, View } from 'react-native';

const NAVY = '#102145';
const GOLD = '#DFB967';
const GOLD_BRIGHT = '#F7E3A8';
const WHITE = '#F8FAFC';

export function GraduationCap({ size = 34, style }) {
  const boardW = Math.round(size * 0.78);
  const boardH = Math.round(size * 0.78);
  return (
    <Animated.View pointerEvents="none" style={[styles.capRoot, { width: size * 1.4, height: size * 1.15 }, style]}>
      {/* Alt kafa bandı */}
      <View
        style={[
          styles.capBase,
          {
            width: Math.round(size * 0.66),
            height: Math.round(size * 0.34),
            top: Math.round(size * 0.44),
            borderBottomLeftRadius: Math.round(size * 0.22),
            borderBottomRightRadius: Math.round(size * 0.22),
          },
        ]}
      />
      {/* Üst elmas tabla */}
      <View
        style={[
          styles.capBoard,
          {
            width: boardW,
            height: boardH,
            top: Math.round(size * 0.04),
            transform: [{ scaleY: 0.52 }, { rotate: '45deg' }],
          },
        ]}
      />
      {/* Püskül ipi ve ucu */}
      <View
        style={[
          styles.tasselCord,
          {
            height: Math.round(size * 0.46),
            right: Math.round(size * 0.22),
            top: Math.round(size * 0.42),
          },
        ]}
      />
      <View
        style={[
          styles.tasselDot,
          {
            width: Math.round(size * 0.16),
            height: Math.round(size * 0.16),
            borderRadius: Math.round(size * 0.08),
            right: Math.round(size * 0.16),
            top: Math.round(size * 0.82),
          },
        ]}
      />
    </Animated.View>
  );
}

export default function AppLogo({ size = 86, showCap = true, capStyle }) {
  const fontSize = Math.round(size * 0.46);
  const radius = Math.round(size * 0.28);

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="Nallıhan MYO NM logosu"
      style={[styles.wrap, { width: size, height: size }]}
    >
      <View style={[styles.badge, { width: size, height: size, borderRadius: radius }]}>
        <View style={[styles.innerRing, { borderRadius: Math.max(8, radius - 4) }]} />
        <View style={styles.lettersRow}>
          <Text style={[styles.letterN, { fontSize, lineHeight: Math.round(fontSize * 1.08) }]}>
            N
          </Text>
          <Text
            style={[
              styles.letterM,
              {
                fontSize,
                lineHeight: Math.round(fontSize * 1.08),
                marginLeft: -Math.round(fontSize * 0.16),
              },
            ]}
          >
            M
          </Text>
        </View>
        <View style={[styles.accentLine, { width: Math.round(size * 0.46) }]} />
      </View>

      {showCap ? (
        <GraduationCap
          size={Math.round(size * 0.44)}
          style={[
            styles.capAnchor,
            {
              top: -Math.round(size * 0.15),
              right: -Math.round(size * 0.22),
            },
            capStyle,
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    backgroundColor: NAVY,
    borderWidth: 2,
    borderColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  innerRing: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 4,
    bottom: 4,
    borderWidth: 1,
    borderColor: 'rgba(247, 227, 168, 0.22)',
  },
  lettersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  letterN: {
    color: WHITE,
    fontWeight: '900',
    letterSpacing: -1,
    zIndex: 1,
  },
  letterM: {
    color: GOLD,
    fontWeight: '900',
    letterSpacing: -1,
    zIndex: 2,
    textShadowColor: NAVY,
    textShadowOffset: { width: -2, height: 0 },
    textShadowRadius: 2,
  },
  accentLine: {
    height: 2.5,
    borderRadius: 2,
    backgroundColor: GOLD,
    opacity: 0.85,
    marginTop: 2,
  },
  capAnchor: {
    position: 'absolute',
    zIndex: 5,
  },
  capRoot: {
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  capBase: {
    position: 'absolute',
    backgroundColor: NAVY,
    borderWidth: 2,
    borderColor: GOLD,
  },
  capBoard: {
    position: 'absolute',
    backgroundColor: GOLD,
    borderWidth: 1.5,
    borderColor: GOLD_BRIGHT,
    borderRadius: 3,
  },
  tasselCord: {
    position: 'absolute',
    width: 2.2,
    backgroundColor: GOLD_BRIGHT,
    transform: [{ rotate: '-10deg' }],
  },
  tasselDot: {
    position: 'absolute',
    backgroundColor: GOLD_BRIGHT,
  },
});
