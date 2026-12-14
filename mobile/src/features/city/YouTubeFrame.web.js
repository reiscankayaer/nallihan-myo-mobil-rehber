export default function YouTubeFrame({ uri, title, interactive = false }) {
  return (
    <iframe
      src={uri}
      title={title || 'YouTube Video'}
      allow={
        interactive
          ? 'autoplay; encrypted-media; fullscreen; picture-in-picture'
          : 'autoplay; encrypted-media; picture-in-picture'
      }
      style={{
        width: '100%',
        height: '100%',
        border: 'none',
        pointerEvents: interactive ? 'auto' : 'none',
      }}
    />
  );
}
