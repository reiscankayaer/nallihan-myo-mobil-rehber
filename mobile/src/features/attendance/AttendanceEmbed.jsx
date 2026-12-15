import { forwardRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { useTheme } from '../../shared/context/ThemeContext';

const AttendanceEmbed = forwardRef(function AttendanceEmbed({ url, onCanGoBackChange }, ref) {
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);

  return (
    <View style={[styles.wrap, { backgroundColor: colors.background }]}>
      <WebView
        ref={ref}
        source={{ uri: url }}
        originWhitelist={['https://*']}
        javaScriptEnabled
        domStorageEnabled
        geolocationEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onNavigationStateChange={(nav) => {
          if (onCanGoBackChange) onCanGoBackChange(Boolean(nav.canGoBack));
        }}
        style={styles.webview}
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
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loader: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
