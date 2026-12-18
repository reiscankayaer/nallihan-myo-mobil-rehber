/**
 * GÖMÜLÜ GÖRÜNÜM (embed.ts)
 * Nallıhan MYO Rehber uygulamasının web sürümü bu siteyi bir çerçeve (iframe)
 * içinde açar. Yalnızca o durumda sade görünüm için <html>'e sınıf ekler:
 *   - "rehber-embed": lacivert kurum şeridi ve APK indirme kutusu gizlenir.
 *   - "rehber-dark":  Rehber karanlık moddaysa sayfa koyu renklerle çizilir.
 * Stiller src/embed.css dosyasındadır ve tamamen bu sınıflara bağlıdır.
 *
 * Koşullar (ikisi birden):
 *   1. Sayfa bir çerçevenin içinde açılmış olmalı (window.self !== window.top).
 *   2. Adreste ?embed=1 olmalı. Giriş ↔ kayıt geçişlerinde adres değişince
 *      kaybolmasın diye bayrak bu sekmenin sessionStorage'ında tutulur.
 * Tema yalnızca adresteki ?theme=dark ile koyulaşır (?theme=light açar); seçim
 * aynı şekilde sessionStorage'da saklanır.
 *
 * Normal tarayıcıdan ya da Android uygulamasından doğrudan girenler için hiçbir
 * şey değişmez: çerçeve yoksa fonksiyon hemen çıkar.
 */

const EMBED_KEY = "rehber-embed";
const THEME_KEY = "rehber-theme";

function inFrame(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    // Farklı kökenli üst pencereye erişilemiyorsa zaten bir çerçevenin içindeyiz
    return true;
  }
}

function sessionStore(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function applyEmbedMode(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (!inFrame()) return;

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(window.location.search);
  } catch {
    return;
  }

  const store = sessionStore();
  try {
    if (params.get("embed") === "1") store?.setItem(EMBED_KEY, "1");
  } catch {}

  let embedded = params.get("embed") === "1";
  try {
    embedded = embedded || store?.getItem(EMBED_KEY) === "1";
  } catch {}
  if (!embedded) return;

  const theme = params.get("theme");
  let savedTheme: string | null = null;
  try {
    if (theme === "dark" || theme === "light") store?.setItem(THEME_KEY, theme);
    savedTheme = store?.getItem(THEME_KEY) ?? null;
  } catch {}
  const dark = (theme === "dark" || theme === "light" ? theme : savedTheme) === "dark";

  const root = document.documentElement;
  root.classList.add("rehber-embed");
  root.classList.toggle("rehber-dark", dark);
}
