import { forwardRef, useImperativeHandle, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '../../shared/context/ThemeContext';

const AttendanceEmbed = forwardRef(function AttendanceEmbed({ url }, ref) {
  const { colors } = useTheme();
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
    <View style={[styles.wrap, { backgroundColor: colors.background }]}>
      <iframe
        key={reloadKey}
        title="Burdayım QR Yoklama"
        src={url}
        allow="camera; geolocation; clipboard-read; clipboard-write"
        allowFullScreen
        onLoad={() => setLoading(false)}
        style={{
          width: '100%',
          height: '100%',
          border: 'none',
          display: 'block',
          backgroundColor: '#FFFFFF',
        }}
      />
      {loading ? (
        <View style={[styles.loader, { backgroundColor: colors.background }]}>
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
    position: 'relative',
    minHeight: 0,
  },
  loader: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
});
