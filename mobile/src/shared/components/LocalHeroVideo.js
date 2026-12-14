import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

export default function LocalHeroVideo({
  source,
  active = true,
  loop = true,
  controls = false,
  contentFit = 'cover',
  onEnd,
  onDuration,
}) {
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

  return (
    <View pointerEvents={controls ? 'auto' : 'none'} style={styles.fill}>
      <VideoView
        player={player}
        style={styles.fill}
        contentFit={contentFit}
        nativeControls={controls}
        allowsPictureInPicture={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
});
