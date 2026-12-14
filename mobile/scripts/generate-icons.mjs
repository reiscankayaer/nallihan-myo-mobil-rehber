import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ASSETS = path.resolve('mobile/assets');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const LOGO_B64 = fs.readFileSync(path.join(ASSETS, 'ankara-logo.png')).toString('base64');

function buildSvg({ bg = true, scale = 1 }) {
  return `<!doctype html>
<html>
<head><meta charset="utf-8"><style>
  html,body{margin:0;padding:0;width:1024px;height:1024px;overflow:hidden;background:transparent;}
</style></head>
<body>
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <radialGradient id="navyBg" cx="30%" cy="22%" r="85%">
      <stop offset="0%" stop-color="#1E3B75"/>
      <stop offset="56%" stop-color="#112247"/>
      <stop offset="100%" stop-color="#071024"/>
    </radialGradient>
    <linearGradient id="goldRing" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FCEBB8"/>
      <stop offset="50%" stop-color="#D7B263"/>
      <stop offset="100%" stop-color="#9E792D"/>
    </linearGradient>
    <filter id="badgeShadow" x="-18%" y="-18%" width="136%" height="136%">
      <feDropShadow dx="0" dy="18" stdDeviation="20" flood-color="#030816" flood-opacity="0.55"/>
    </filter>
    <clipPath id="logoClip">
      <circle cx="512" cy="512" r="326"/>
    </clipPath>
  </defs>

  ${bg ? `
    <rect width="1024" height="1024" fill="url(#navyBg)"/>
    <circle cx="512" cy="512" r="446" fill="none" stroke="rgba(223,192,112,0.22)" stroke-width="5"/>
    <circle cx="512" cy="512" r="410" fill="none" stroke="rgba(223,192,112,0.1)" stroke-width="2"/>
  ` : ''}

  <g transform="translate(512 512) scale(${scale}) translate(-512 -512)" filter="url(#badgeShadow)">
    <!-- Altın dış çerçeve ve beyaz madalyon -->
    <circle cx="512" cy="512" r="356" fill="url(#goldRing)"/>
    <circle cx="512" cy="512" r="334" fill="#FFFFFF"/>
    <image
      href="data:image/png;base64,${LOGO_B64}"
      x="170"
      y="170"
      width="684"
      height="684"
      preserveAspectRatio="xMidYMid slice"
      clip-path="url(#logoClip)"
    />
    <circle cx="512" cy="512" r="334" fill="none" stroke="rgba(16,33,69,0.16)" stroke-width="5"/>
  </g>
</svg>
</body>
</html>`;
}

function renderPng(html, outFile) {
  const tmpHtml = path.join(os.tmpdir(), `au-icon-${Date.now()}-${Math.random().toString(36).slice(2)}.html`);
  fs.writeFileSync(tmpHtml, html, 'utf8');
  try {
    execFileSync(
      CHROME,
      [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        '--window-size=1024,1024',
        '--default-background-color=00000000',
        `--screenshot=${outFile}`,
        `file://${tmpHtml}`,
      ],
      { stdio: 'ignore' },
    );
    execFileSync('sips', ['-z', '1024', '1024', outFile], { stdio: 'ignore' });
  } finally {
    fs.unlinkSync(tmpHtml);
  }
  console.log('IKON HAZIR:', path.relative(process.cwd(), outFile));
}

renderPng(buildSvg({ bg: true, scale: 1 }), path.join(ASSETS, 'icon.png'));
renderPng(buildSvg({ bg: true, scale: 0.92 }), path.join(ASSETS, 'splash-icon.png'));
renderPng(buildSvg({ bg: false, scale: 0.72 }), path.join(ASSETS, 'android-icon-foreground.png'));
renderPng(
  `<!doctype html><html><body style="margin:0;width:1024px;height:1024px;background:radial-gradient(circle at 30% 22%,#1E3B75 0%,#112247 56%,#071024 100%);"></body></html>`,
  path.join(ASSETS, 'android-icon-background.png'),
);
