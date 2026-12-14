import { StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

export default function YouTubeFrame({ uri, interactive = false }) {
  return (
    <WebView
      source={{ uri }}
      style={styles.webView}
      scrollEnabled={false}
      bounces={false}
      javaScriptEnabled
      domStorageEnabled
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      allowsFullscreenVideo={interactive}
    />
  );
}

const styles = StyleSheet.create({
  webView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
