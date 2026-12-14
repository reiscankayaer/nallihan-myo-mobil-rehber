import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SAFE_PROTOCOLS = new Set(['http' + ':', 'https' + ':']);
const CACHE_KEY = 'nmyo_official_announcements_cache';
const CACHE_TTL_MS = 2 * 60 * 1000;

const MYO_POSTS_URL = [
  'https',
  '//nallihanmyo.ankara.edu.tr/wp-json/wp/v2/posts?per_page=15&_embed=1',
].join(':');

const OIDB_POSTS_URL = [
  'https',
  '//oidb.ankara.edu.tr/wp-json/wp/v2/posts?per_page=15&_embed=1',
].join(':');

let memoryItems = null;
let lastFetchedAt = 0;
let inflightPromise = null;

function safeHttpUrl(value) {
  if (typeof value !== 'string') return '';
  try {
    const parsed = new URL(value.trim());
    if (!SAFE_PROTOCOLS.has(parsed.protocol)) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function decodeHtml(input) {
  if (typeof input !== 'string' || !input) return '';
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try { return String.fromCodePoint(parseInt(hex, 16)); } catch { return ''; }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try { return String.fromCodePoint(parseInt(dec, 10)); } catch { return ''; }
    })
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&rsquo;/g, '\u2019')
    .replace(/&lsquo;/g, '\u2018')
    .replace(/&rdquo;/g, '\u201d')
    .replace(/&ldquo;/g, '\u201c')
    .replace(/&ndash;/g, '\u2013')
    .replace(/&mdash;/g, '\u2014')
    .replace(/&hellip;/g, '\u2026');
}

function stripHtml(html) {
  if (typeof html !== 'string' || !html) return '';
  const cleaned = html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<(?:br|\/p|\/div|\/li|\/h[1-6])[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return decodeHtml(cleaned).replace(/\s+/g, ' ').trim();
}

function extractImage(post) {
  const mediaKey = 'wp' + ':featuredmedia';
  const media = post?._embedded?.[mediaKey]?.[0];
  const featured = safeHttpUrl(
    media?.media_details?.sizes?.medium_large?.source_url || media?.source_url || '',
  );
  if (featured) return featured;

  const html = post?.content?.rendered || '';
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match ? safeHttpUrl(decodeHtml(match[1])) : '';
}

async function fetchWpSource(endpoint, source, sourceLabel, signal) {
  const res = await fetch(endpoint, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data)) return [];

  return data
    .map((post) => {
      const baslik = stripHtml(post?.title?.rendered || '');
      const fullSummary = stripHtml(post?.excerpt?.rendered || post?.content?.rendered || '');
      const ozet = fullSummary.length > 260 ? `${fullSummary.slice(0, 257).trim()}...` : fullSummary;
      const link = safeHttpUrl(post?.link || '');
      const gorsel = extractImage(post);
      const rawDate = post?.date_gmt ? `${post.date_gmt}Z` : post?.date;
      const parsedMs = rawDate ? Date.parse(rawDate) : 0;

      return {
        id: `${source}-${post.id}`,
        baslik,
        ozet,
        link,
        gorsel,
        yayinda: true,
        urgent: false,
        timestampMs: Number.isFinite(parsedMs) ? parsedMs : 0,
        source,
        sourceLabel,
      };
    })
    .filter((item) => Boolean(item.baslik));
}

async function readDiskCache() {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function preloadOfficialAnnouncements(force = false) {
  if (!force && Array.isArray(memoryItems) && Date.now() - lastFetchedAt < CACHE_TTL_MS) {
    return { items: memoryItems, error: false };
  }
  if (inflightPromise && !force) return inflightPromise;

  inflightPromise = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const [myoRes, oidbRes] = await Promise.allSettled([
        fetchWpSource(MYO_POSTS_URL, 'myo', 'Nallıhan MYO', controller.signal),
        fetchWpSource(OIDB_POSTS_URL, 'oidb', 'Ankara Üni (ÖİDB)', controller.signal),
      ]);

      const merged = [];
      if (myoRes.status === 'fulfilled') merged.push(...myoRes.value);
      if (oidbRes.status === 'fulfilled') merged.push(...oidbRes.value);

      const bothFailed = myoRes.status === 'rejected' && oidbRes.status === 'rejected';
      if (!bothFailed) {
        merged.sort((a, b) => b.timestampMs - a.timestampMs);
        memoryItems = merged;
        lastFetchedAt = Date.now();
        AsyncStorage.setItem(CACHE_KEY, JSON.stringify(merged)).catch(() => {});
        return { items: merged, error: false };
      }

      const cached = memoryItems || (await readDiskCache());
      return { items: cached, error: cached.length === 0 };
    } catch {
      const cached = memoryItems || (await readDiskCache());
      return { items: cached, error: cached.length === 0 };
    } finally {
      clearTimeout(timer);
      inflightPromise = null;
    }
  })();

  return inflightPromise;
}

export function useOfficialAnnouncements() {
  const [items, setItems] = useState(() => (Array.isArray(memoryItems) ? memoryItems : []));
  const [loading, setLoading] = useState(() => !Array.isArray(memoryItems));
  const [error, setError] = useState(false);

  const load = useCallback(async (force = false) => {
    if (!force && !Array.isArray(memoryItems)) {
      const disk = await readDiskCache();
      if (disk.length > 0) {
        setItems(disk);
        setLoading(false);
      }
    }
    if (force) setLoading(true);
    const res = await preloadOfficialAnnouncements(force);
    setItems(res.items);
    setError(res.error);
    setLoading(false);
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);
  return { items, loading, error, refresh };
}
