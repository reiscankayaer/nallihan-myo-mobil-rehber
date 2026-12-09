/*
================================================================================
DOSYA: mobile/src/shared/components/ScalePressable.jsx
NE YAPAR?
  Standart Pressable bileşeninin geliştirilmiş halidir. Basıldığında Animated.spring
  ile yumuşak içeri yaylanma animasyonu yapar ve mobil cihazlarda hafif dokunsal
  titreşim (expo-haptics) verir (Web'de titreşim sessizce atlanır).

YERLEŞİM (LAYOUT) KORUMASI:
  width, flex, alignSelf ve margin gibi dış yerleşim stilleri dıştaki Pressable'a
  aktarılır; renk, kenarlık, dolgu ve iç hizalama stilleri ise animasyonlu
  Animated.View üzerinde kalır. Böylece ortalanmış kutuların (ör. Modal) içinde
  tam genişlikli butonlar daralıp yazıya yapışmaz.
================================================================================
*/

import { useRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';

const USE_NATIVE = Platform.OS !== 'web';

// Dıştaki Pressable'a uygulanması gereken yerleşim özellikleri
const OUTER_LAYOUT_KEYS = new Set([
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'width',
  'minWidth',
  'maxWidth',
  'alignSelf',
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginHorizontal',
  'marginVertical',
  'position',
  'top',
  'bottom',
  'left',
  'right',
  'zIndex',
]);

function triggerHaptic(type) {
  if (Platform.OS === 'web' || type === 'none') return;
  try {
    if (type === 'selection') {
      Haptics.selectionAsync().catch(() => {});
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  } catch {
    // Haptic desteklenmiyorsa sessizce devam edilir.
  }
}

export default function ScalePressable({
  children,
  style,
  scaleTo = 0.97,
  haptic = 'light',
  onPress,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}) {
  const scale = useRef(new Animated.Value(1)).current;

  // Gelen stil dizisini düzleştirip dış yerleşim ve iç görsel stilleri ayır
  const flatStyle = StyleSheet.flatten(style) || {};
  const outerStyle = {};
  const innerStyle = {};

  for (const [key, value] of Object.entries(flatStyle)) {
    if (OUTER_LAYOUT_KEYS.has(key)) {
      outerStyle[key] = value;
    } else {
      innerStyle[key] = value;
    }
  }

  // Dış Pressable tam genişlik, stretch veya flex alıyorsa iç kutu o alanı doldursun
  if (
    outerStyle.width !== undefined ||
    outerStyle.alignSelf === 'stretch' ||
    outerStyle.flex !== undefined ||
    outerStyle.flexGrow !== undefined
  ) {
    innerStyle.width = '100%';
  }

  function handlePressIn(event) {
    if (!disabled) {
      Animated.spring(scale, {
        toValue: scaleTo,
        speed: 38,
        bounciness: 4,
        useNativeDriver: USE_NATIVE,
      }).start();
    }
    onPressIn?.(event);
  }

  function handlePressOut(event) {
    Animated.spring(scale, {
      toValue: 1,
      speed: 26,
      bounciness: 6,
      useNativeDriver: USE_NATIVE,
    }).start();
    onPressOut?.(event);
  }

  function handlePress(event) {
    if (!disabled) {
      triggerHaptic(haptic);
      onPress?.(event);
    }
  }

  return (
    <Pressable
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
      style={outerStyle}
      {...rest}
    >
      <Animated.View style={[innerStyle, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
