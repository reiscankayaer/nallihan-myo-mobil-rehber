/*
================================================================================
DOSYA: mobile/src/features/attendance/embedTheme.js
NE YAPAR?
  Yoklama sekmesinde gömülü açılan BurdayımAPP sayfasına uygulamanın
  eklediği stil ve küçük betik. BurdayımAPP'in kendisi değişmez; bunlar
  yalnızca telefondaki WebView içinde geçerlidir.

  - Lacivert kurum şeridi ve "Android uygulamasını indir" kutusu gizlenir
    (uygulama zaten yüklü; indirme bağlantısı orada anlamsız).
  - Uygulama karanlık moddaysa <html>'e "rehber-koyu" sınıfı eklenir ve
    sayfa koyu renklere çevrilir. BurdayımAPP Tailwind v4 kullandığı için
    renk değişkenleri (--color-ink, --color-line ...) yeniden tanımlanır;
    beyaz zeminler ve form alanları ayrıca koyulaştırılır. QR görselleri ve
    kamera görüntüsü olduğu gibi kalır.

  Web sürümünde sayfa başka adresten çerçeve içinde açıldığı için tarayıcı
  bu stile izin vermez; orada aynı görünümü BurdayımAPP kendisi uygular
  (iframe adresindeki ?embed=1&theme=..., bkz. AttendanceEmbed.web.jsx).
================================================================================
*/

// Koyu zemin uygulamanın karanlık mod zeminiyle aynıdır: sayfa ile sekme çubuğu arasında ayrım görünmez
export const ATTENDANCE_DARK_BG = '#0B1220';
export const ATTENDANCE_LIGHT_BG = '#FFFFFF';

const DARK = {
  card: '#111A2E',
  raised: '#162238',
  text: '#E6ECF5',
  muted: '#9AA6BF',
  line: '#273652',
  link: '#A9BDE8',
};

const HIDE_CSS = [
  '@media (max-width: 1023px) { aside.bg-brand-900 { display: none !important; } }',
  'a[href*="/api/app/apk"] { display: none !important; }',
];

const DARK_CSS = [
  `html.rehber-koyu { color-scheme: dark;
    --color-ink: ${DARK.text}; --color-muted: ${DARK.muted}; --color-line: ${DARK.line};
    --color-canvas: ${ATTENDANCE_DARK_BG};
    --color-brand-50: ${DARK.raised}; --color-brand-100: #1C2C4A; --color-brand-200: #2A3E66;
    --color-gold-100: rgba(223, 192, 112, 0.16); --color-gold-700: #E5C97C;
    --color-ok: #5FD39A; --color-ok-bg: rgba(30, 123, 79, 0.22);
    --color-warn: #F0B45A; --color-warn-bg: rgba(154, 91, 0, 0.24);
    --color-bad: #F2877E; --color-bad-bg: rgba(180, 35, 24, 0.24);
    --color-gray-50: ${DARK.card}; --color-gray-100: ${DARK.raised}; --color-gray-200: ${DARK.line};
    --color-slate-50: ${DARK.card}; --color-slate-100: ${DARK.raised}; --color-slate-200: ${DARK.line};
    --color-gray-500: ${DARK.muted}; --color-gray-600: ${DARK.muted}; --color-gray-700: #C3CCDA;
    --color-gray-800: ${DARK.text}; --color-gray-900: ${DARK.text};
    --color-slate-500: ${DARK.muted}; --color-slate-600: ${DARK.muted}; --color-slate-700: #C3CCDA;
    --color-slate-800: ${DARK.text}; --color-slate-900: ${DARK.text};
  }`,
  `html.rehber-koyu, html.rehber-koyu body, html.rehber-koyu #root { background-color: ${ATTENDANCE_DARK_BG} !important; color: ${DARK.text}; }`,
  // Beyaz yüzeyler: kartlar (.card), ikincil düğmeler (çıkış vb.), beyaz kutular
  `html.rehber-koyu .bg-white, html.rehber-koyu .bg-white\\/90, html.rehber-koyu .card, html.rehber-koyu .btn-secondary { background-color: ${DARK.card} !important; }`,
  `html.rehber-koyu .card, html.rehber-koyu .btn-secondary, html.rehber-koyu .border-\\[\\#c5cedb\\] { border-color: ${DARK.line} !important; }`,
  `html.rehber-koyu .bg-\\[\\#eef1f5\\] { background-color: ${DARK.raised} !important; }`,
  `html.rehber-koyu .text-\\[\\#3d4a5c\\] { color: #C3CCDA !important; }`,
  `html.rehber-koyu .text-brand-600, html.rehber-koyu .text-brand-700, html.rehber-koyu .text-brand-800, html.rehber-koyu .text-brand-900 { color: ${DARK.link} !important; }`,
  `html.rehber-koyu input, html.rehber-koyu select, html.rehber-koyu textarea { background-color: ${DARK.card} !important; color: ${DARK.text} !important; border-color: ${DARK.line} !important; }`,
  `html.rehber-koyu input::placeholder, html.rehber-koyu textarea::placeholder { color: #6B7891 !important; }`,
  // QR kodu okunabilir kalsın: görseller ve kamera önizlemesi beyaz/özgün zeminde durur
  'html.rehber-koyu img[src^="data:image"] { background-color: #FFFFFF; }',
];

const CSS = [...HIDE_CSS, ...DARK_CSS].join('\n');

/*
  Sayfa yüklenmeden önce ve yüklendikten sonra çalışır. Stil etiketini bir kez
  ekler, temayı uygular. İndirme kutusu bağlantı adresi değişse bile yazısından
  yakalanıp gizlenir (tek sayfalık uygulama sonradan çizdiği için izlenir).
*/
export function embedScript(isDark) {
  return `(function () {
  try {
    var doc = document;
    if (!doc.getElementById('rehber-gomulu-stil')) {
      var s = doc.createElement('style');
      s.id = 'rehber-gomulu-stil';
      s.textContent = ${JSON.stringify(CSS)};
      (doc.head || doc.documentElement).appendChild(s);
    }
    doc.documentElement.classList.toggle('rehber-koyu', ${isDark ? 'true' : 'false'});
    var hideApk = function () {
      var links = doc.querySelectorAll('a');
      for (var i = 0; i < links.length; i++) {
        var a = links[i];
        if (/uygulamas[ıi]n[ıi] indir/i.test(a.textContent || '')) a.style.setProperty('display', 'none', 'important');
      }
    };
    if (!window.__rehberGozcu && window.MutationObserver) {
      window.__rehberGozcu = new MutationObserver(hideApk);
      var start = function () {
        hideApk();
        window.__rehberGozcu.observe(doc.documentElement, { childList: true, subtree: true });
      };
      if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start);
      else start();
    }
  } catch (e) {}
})(); true;`;
}

// Tema değişince sayfayı yenilemeden sınıfı değiştiren kısa betik
export function themeToggleScript(isDark) {
  return `try { document.documentElement.classList.toggle('rehber-koyu', ${isDark ? 'true' : 'false'}); } catch (e) {} true;`;
}

export function attendancePageBg(isDark) {
  return isDark ? ATTENDANCE_DARK_BG : ATTENDANCE_LIGHT_BG;
}
