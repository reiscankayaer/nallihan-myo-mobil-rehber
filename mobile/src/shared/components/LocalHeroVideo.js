/*
  Yerel (assets) video oynatıcı. Kartta sessiz ve döngüde oynar.
  ref.enterFullscreen(): videoyu YATAY tam ekranda, sesli ve kontrollü açar
  (Android/iOS: expo-video fullscreenOptions.orientation = 'landscape';
  web: tarayıcı tam ekranı + destekleyen telefonlarda yatay kilit).
  Tam ekrandan çıkınca video yeniden sessize alınır.
*/
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

function lockWebLandscape() {
  if (Platform.OS !== 'web' || typeof screen === 'undefined') return;
  try {
    screen.orientation?.lock?.('landscape')?.catch?.(() => {});
  } catch (_) {}
}

function unlockWebOrientation() {
  if (Platform.OS !== 'web' || typeof screen === 'undefined') return;
  try {
    screen.orientation?.unlock?.();
  } catch (_) {}
}

function LocalHeroVideo(
  { source, active = true, loop = true, controls = false, contentFit = 'cover', onEnd, onDuration },
  ref,
) {
  const viewRef = useRef(null);
  // Tam ekranda oynatma kontrolleri (duraklat, ses, ilerleme) görünür
  const [fullscreen, setFullscreen] = useState(false);
  const onEndRef = useRef(onEnd);
  const onDurationRef = useRef(onDuration);
  onEndRef.current = onEnd;
  onDurationRef.current = onDuration;

  const player = useVideoPlayer(source, (p) => {
    p.loop = loop;
    p.muted = true;
    if (active) p.play();
  });

  useEffect(() => {
    if (!player) return undefined;

    const reportDuration = () => {
      if (
        typeof player.duration === 'number' &&
        Number.isFinite(player.duration) &&
        player.duration > 0
      ) {
        onDurationRef.current?.(Math.round(player.duration * 1000));
      }
    };

    reportDuration();
    const subs = [];
    try {
      subs.push(player.addListener('playToEnd', () => onEndRef.current?.()));
    } catch (_) {}
    try {
      subs.push(player.addListener('statusChange', () => reportDuration()));
    } catch (_) {}
    try {
      subs.push(player.addListener('sourceLoad', () => reportDuration()));
    } catch (_) {}

    return () => subs.forEach((s) => s?.remove?.());
  }, [player]);

  useEffect(() => {
    if (!player) return;
    try {
      player.muted = true;
      player.loop = loop;
      if (active) {
        if (
          !loop &&
          typeof player.duration === 'number' &&
          player.duration > 0 &&
          player.currentTime >= player.duration - 0.3
        ) {
          player.currentTime = 0;
        }
        player.play();
      } else {
        player.pause();
      }
    } catch (_) {}
  }, [active, loop, player]);

  useImperativeHandle(ref, () => ({
    async enterFullscreen() {
      try {
        setFullscreen(true);
        player.muted = false;
        player.play();
        await viewRef.current?.enterFullscreen?.();
        lockWebLandscape();
      } catch (_) {}
    },
  }));

  const handleExit = () => {
    setFullscreen(false);
    try {
      player.muted = true;
      if (active) player.play();
    } catch (_) {}
    unlockWebOrientation();
  };

  return (
    <View pointerEvents={controls ? 'auto' : 'none'} style={styles.fill}>
      <VideoView
        ref={viewRef}
        player={player}
        style={styles.fill}
        contentFit={contentFit}
        nativeControls={controls || fullscreen}
        allowsPictureInPicture={false}
        fullscreenOptions={{ enable: true, orientation: 'landscape' }}
        onFullscreenExit={handleExit}
      />
    </View>
  );
}

export default forwardRef(LocalHeroVideo);

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
});
