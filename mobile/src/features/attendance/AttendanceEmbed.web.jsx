import { forwardRef, useImperativeHandle, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '../../shared/context/ThemeContext';
import { attendancePageBg } from './embedTheme';

/*
  BurdayımAPP'e çerçeve içinde açıldığını ve Rehber'in temasını bildirir.
  ?embed=1 → kurum şeridi ve APK indirme kutusu gizlenir; ?theme=dark|light →
  sayfa Rehber'in temasıyla açılır. Bu ayarları BurdayımAPP yalnızca çerçeve
  içinde uygular (bkz. burdayimapp/web-sitesi/src/lib/embed.ts).
*/
function embedUrl(url, isDark) {
  try {
    const u = new URL(url);
    u.searchParams.set('embed', '1');
    u.searchParams.set('theme', isDark ? 'dark' : 'light');
    return u.toString();
  } catch {
    return url;
  }
}

const AttendanceEmbed = forwardRef(function AttendanceEmbed({ url }, ref) {
  const { colors, isDark } = useTheme();
  const src = useMemo(() => embedUrl(url, isDark), [url, isDark]);
  const pageBg = attendancePageBg(isDark);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);

  useImperativeHandle(ref, () => ({
    reload: () => {
      setLoading(true);
      setReloadKey((k) => k + 1);
    },
    goBack: () => {},
  }));

  return (
    <View style={[styles.wrap, { backgroundColor: pageBg }]}>
      <iframe
        key={reloadKey}
        title="Burdayım QR Yoklama"
        src={src}
        width="100%"
        height="100%"
        allow="camera; geolocation; clipboard-read; clipboard-write"
        allowFullScreen
        onLoad={() => setLoading(false)}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          width: '100%',
          height: '100%',
          minWidth: '100%',
          border: 0,
          display: 'block',
          backgroundColor: pageBg,
        }}
      />
      {loading ? (
        <View style={[styles.loader, { backgroundColor: pageBg }]}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : null}
    </View>
  );
});

export default AttendanceEmbed;

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    width: '100%',
    height: '100%',
    position: 'relative',
    minHeight: 0,
    overflow: 'hidden',
  },
  loader: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
});
