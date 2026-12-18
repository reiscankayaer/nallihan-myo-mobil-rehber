import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { useTheme } from '../../shared/context/ThemeContext';
import { attendanceHost } from '../../shared/utils/attendanceUrl';
import { isAttendanceDownloadUrl } from '../../shared/utils/attendanceDownload';
import { attendancePageBg, embedScript, themeToggleScript } from './embedTheme';

// Gizlenen parçalar (kurum şeridi, APK indirme kutusu) ve karanlık mod stili: bkz. embedTheme.js
const AttendanceEmbed = forwardRef(function AttendanceEmbed({ url, onCanGoBackChange }, ref) {
  const { colors, isDark } = useTheme();
  const [loading, setLoading] = useState(true);
  const webRef = useRef(null);
  const pageBg = attendancePageBg(isDark);

  // Üst ekran (yoklama.js) geri gitme ve yenileme için aynı WebView'e ulaşır
  useImperativeHandle(ref, () => ({
    goBack: () => webRef.current?.goBack(),
    reload: () => webRef.current?.reload(),
    injectJavaScript: (code) => webRef.current?.injectJavaScript(code),
  }));

  // Uygulamanın teması değişince sayfa yenilenmeden koyu/açık görünüme geçer
  useEffect(() => {
    webRef.current?.injectJavaScript(themeToggleScript(isDark));
  }, [isDark]);

  const script = embedScript(isDark);

  return (
    <View style={[styles.wrap, { backgroundColor: pageBg }]}>
      <WebView
        ref={webRef}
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
        injectedJavaScriptBeforeContentLoaded={script}
        injectedJavaScript={script}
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
        style={[styles.webview, { backgroundColor: pageBg }]}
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
