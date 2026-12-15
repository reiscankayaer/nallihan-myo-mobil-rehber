/** Oturum bazlı basit olay yayını (tek sunucu örneği için yeterli). SSE bağlantıları buraya abone olur. */
type Listener = (event: string, data: unknown) => void;

const listeners = new Map<string, Set<Listener>>();

export function subscribe(sessionId: string, fn: Listener) {
  let set = listeners.get(sessionId);
  if (!set) listeners.set(sessionId, (set = new Set()));
  set.add(fn);
  return () => {
    set!.delete(fn);
    if (set!.size === 0) listeners.delete(sessionId);
  };
}

export function publish(sessionId: string, event: string, data: unknown) {
  listeners.get(sessionId)?.forEach((fn) => fn(event, data));
}
