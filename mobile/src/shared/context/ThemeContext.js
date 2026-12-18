/*
================================================================================
DOSYA: mobile/src/shared/context/ThemeContext.js
NE YAPAR?
  Uygulamanın merkezi tema (Açık / Koyu mod) ve yazı boyutu (Küçük / Normal /
  Büyük) yönetim katmanıdır. Tüm ekranlar renklerini useTheme() üzerinden alır.

VERİ AKIŞI:
  - Kullanıcı tercihi '@nallihan-myo/gorunum' anahtarıyla AsyncStorage'da
    kalıcı saklanır.
  - ready bayrağı, kayıtlı tema diskten okunmadan varsayılan açık modun eski
    tercihin üzerine yazılmasını engeller.

ÖNEMLİ FONKSİYONLAR:
  - ThemeProvider: Kök düzeni saran Context sağlayıcı.
  - useTheme(): colors, isDark, toggleMode, scaleFont yardımcılarını döndürür.
================================================================================
*/

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@nallihan-myo/gorunum';

export const FONT_SIZE_LEVELS = {
  small: 0.9,
  normal: 1.0,
  large: 1.15,
};

const PALETTES = {
  light: {
    primary: '#12234A',
    headerBg: '#12234A',
    accent: '#C0A058',
    accentLight: '#DFC070',
    accentSoft: 'rgba(192, 160, 88, 0.14)',
    // Referans kart dili: kurumsal lacivert, sıcak altın/bej, ince çizgiler
    navy: '#162C5B',
    gold: '#DFC88A',
    chip: '#ECEFF4',
    dot: '#9AA6BF',
    divider: '#D5DCE6',
    background: '#F4F6F9',
    surface: '#EDF1F7',
    card: '#FFFFFF',
    textPrimary: '#0F1D3D',
    textSecondary: '#64748B',
    border: '#E4E9F0',
    tabBar: '#12234A',
    tabActive: '#DFC070',
    tabInactive: '#94A3B8',
    onPrimary: '#F8FAFC',
    skeletonBase: '#E2E8F0',
    danger: '#DC2626',
    success: '#16A34A',
  },
  dark: {
    primary: '#1E3366',
    headerBg: '#0B1633',
    accent: '#DFC070',
    accentLight: '#EAD28E',
    accentSoft: 'rgba(223, 192, 112, 0.16)',
    navy: '#A9BDE8',
    gold: '#C9AE63',
    chip: '#1F2A3F',
    dot: '#5D6B86',
    divider: '#2A3650',
    background: '#0B1220',
    surface: '#111A2E',
    card: '#162238',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    border: '#273652',
    tabBar: '#0E1930',
    tabActive: '#DFC070',
    tabInactive: '#94A3B8',
    onPrimary: '#F8FAFC',
    skeletonBase: '#1F2E4A',
    danger: '#F87171',
    success: '#4ADE80',
  },
};

const ThemeContext = createContext(null);

function isMode(value) {
  return value === 'light' || value === 'dark';
}

function isFontLevel(value) {
  return Object.prototype.hasOwnProperty.call(FONT_SIZE_LEVELS, value);
}

export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState('light');
  const [fontSizeLevel, setFontSizeLevelState] = useState('normal');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (cancelled || !raw) return;
        const saved = JSON.parse(raw);
        if (isMode(saved.mode)) setModeState(saved.mode);
        if (isFontLevel(saved.fontSizeLevel)) setFontSizeLevelState(saved.fontSizeLevel);
      } catch {
        // Varsayilan ayarlarla devam edilir.
      } finally {
        if (!cancelled) setReady(true);
      }
    }

    hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const payload = JSON.stringify({ mode, fontSizeLevel });
    AsyncStorage.setItem(STORAGE_KEY, payload).catch(() => {});
  }, [ready, mode, fontSizeLevel]);

  const value = useMemo(() => {
    const fontScale = FONT_SIZE_LEVELS[fontSizeLevel];
    return {
      ready,
      mode,
      isDark: mode === 'dark',
      fontSizeLevel,
      fontScale,
      colors: PALETTES[mode],
      setMode(next) {
        if (isMode(next)) setModeState(next);
      },
      setFontSizeLevel(next) {
        if (isFontLevel(next)) setFontSizeLevelState(next);
      },
      toggleMode() {
        setModeState((current) => (current === 'dark' ? 'light' : 'dark'));
      },
      scaleFont(size) {
        return Math.round(size * fontScale);
      },
    };
  }, [ready, mode, fontSizeLevel]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error('useTheme yalnızca ThemeProvider içinde çağrılır.');
  }
  return value;
}
