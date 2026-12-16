import { forwardRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { useTheme } from '../../shared/context/ThemeContext';
import { attendanceHost } from '../../shared/utils/attendanceUrl';
import { isAttendanceDownloadUrl } from '../../shared/utils/attendanceDownload';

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
        allowsBackForwardNavigationGestures
        onShouldStartLoadWithRequest={(request) => {
          // APK indirmesi WebView'de sayfayı bozar: sistem tarayıcısına verilir, WebView yerinde kalır
          if (!isAttendanceDownloadUrl(request.url, [attendanceHost(url)])) return true;
          Linking.openURL(request.url).catch(() => {});
          return false;
        }}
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
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
