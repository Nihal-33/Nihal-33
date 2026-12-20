import crypto from 'node:crypto';
import { buildSubsetFontCss, escapeXml, wrapText } from './font.mjs';
import { getIconSvg } from './icons.mjs';
import { renderNameMask } from './pixelFont.mjs';
import { formatShortDate, levelToIndex } from './data.mjs';

const REDUCED_MOTION_CSS = `
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
  }
}`;

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shortHash(text) {
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 7);
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString('en-US');
}

async function wrapSvg({ fontsDir, width, height, title, theme, textUsed, styles, body }) {
  const fontCss = await buildSubsetFontCss(fontsDir, textUsed + title);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
  <title>${escapeXml(title)}</title>
  <style><![CDATA[
    ${fontCss}
    svg { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    text { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    ${styles}
    ${REDUCED_MOTION_CSS}
  ]]></style>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="16" fill="${theme.card}" stroke="${theme.border}" stroke-width="1.5"/>
  ${body}
</svg>
`;
}

function cardHeader(theme, title, subtitle, width, isSampleData = false) {
  let badge = '';
  let text = title + subtitle;
  if (isSampleData) {
    const label = 'Sample data';
    text += label;
    const bw = 96;
    const bx = width - 34 - bw;
    badge = `
      <rect x="${bx}" y="22" width="${bw}" height="24" rx="6" fill="${theme.cardAlt}" stroke="${theme.border}" stroke-width="1"/>
      <circle cx="${bx + 12}" cy="34" r="3" fill="${theme.accent}"/>
      <text x="${bx + 21}" y="38" font-size="11" font-weight="400" fill="${theme.muted}">${label}</text>
    `;
  }
  return {
    text,
    svg: `
      <rect x="34" y="28" width="10" height="10" rx="2.5" fill="${theme.accent}"/>
      <text x="54" y="37.5" font-size="14" font-weight="700" fill="${theme.text}">${escapeXml(title)}</text>
      <text x="${54 + title.length * 9.5 + 12}" y="37.5" font-size="13" font-weight="400" fill="${theme.muted}">${escapeXml(subtitle)}</text>
      ${badge}
    `
  };
}

export async function renderHeaderCard({ fontsDir, theme, config, portraitGrid, photoDataUri = null }) {
  const width = 1280;
  const height = 420;
  const shortName = String(config.shortName || 'DEV').toUpperCase().slice(0, 8);
  const role = config.role || 'Full stack developer';
  const location = config.location || '';
  const handle = config.username ? `@${config.username}` : '';
  const portfolioHost = config.portfolio ? config.portfolio.replace(/^https?:\/\//, '').replace(/\/$/, '') : '';

  // Left: either simple embedded photo or 40x40 pixel portrait
  let leftVisualSvg = '';
  let portraitCss = '';

  if (photoDataUri) {
    leftVisualSvg = `
      <defs>
        <clipPath id="avatar-clip">
          <rect x="38" y="35" width="350" height="350" rx="14"/>
        </clipPath>
      </defs>
      <rect x="38" y="35" width="350" height="350" rx="14" fill="${theme.cardAlt}"/>
      <image class="photo-img" href="${photoDataUri}" x="38" y="35" width="350" height="350" clip-path="url(#avatar-clip)" preserveAspectRatio="xMidYMid slice"/>
      <rect x="38" y="35" width="350" height="350" rx="14" fill="none" stroke="${theme.border}" stroke-width="2"/>
      <rect class="p-fg p-0" x="48" y="45" width="10" height="10" rx="2.5" fill="${theme.accent}"/>
      <rect class="p-fg p-2" x="62" y="45" width="10" height="10" rx="2.5" fill="${theme.squares[2]}"/>
      <rect class="p-fg p-4" x="48" y="59" width="10" height="10" rx="2.5" fill="${theme.squares[1]}"/>
    `;
    portraitCss = `.p-0 { animation-delay: 0s; } .p-2 { animation-delay: 0.08s; } .p-4 { animation-delay: 0.16s; }\n`;
  } else {
    const pX0 = 38;
    const pY0 = 35;
    const pStep = 8.75;
    const pSize = 7.3;
    let portraitRects = '';

    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < 40; x++) {
        const shade = portraitGrid[y][x];
        const bucket = Math.min(39, Math.floor((x + y) / 2));
        const xPos = (pX0 + x * pStep).toFixed(2);
        const yPos = (pY0 + y * pStep).toFixed(2);
        const cls = shade === 0 ? `p-bg p-${bucket}` : `p-fg p-${bucket}`;
        portraitRects += `<rect class="${cls}" x="${xPos}" y="${yPos}" width="${pSize}" height="${pSize}" rx="1.6" fill="${theme.portrait[shade]}"/>`;
      }
    }
    leftVisualSvg = `<g>${portraitRects}</g>`;
    for (let b = 0; b < 40; b++) {
      portraitCss += `.p-${b} { animation-delay: ${(b * 0.032).toFixed(3)}s; }\n`;
    }
  }

  // Name 5x7 grid on right
  const { mask, cols, rows } = renderNameMask(shortName, 39, 9);
  const gX0 = 428;
  const gY0 = 46;
  const gStep = 812 / cols;
  const gSq = +(gStep - 3).toFixed(2);
  const rand = seededRand(shortName.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  let nameRects = '';

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isLetter = mask[r][c];
      const xPos = (gX0 + c * gStep).toFixed(2);
      const yPos = (gY0 + r * gStep).toFixed(2);
      if (isLetter) {
        nameRects += `<rect class="n-lit nc-${c}" x="${xPos}" y="${yPos}" width="${gSq}" height="${gSq}" rx="3" fill="${theme.accent}"/>`;
      } else {
        const initShade = rand() > 0.62 ? (rand() > 0.65 ? 2 : 1) : 0;
        const cls = initShade > 0 ? `n-noise-${initShade} nc-${c}` : `n-empty`;
        nameRects += `<rect class="${cls}" x="${xPos}" y="${yPos}" width="${gSq}" height="${gSq}" rx="3" fill="${theme.squares[0]}"/>`;
      }
    }
  }

  let colCss = '';
  for (let c = 0; c < cols; c++) {
    colCss += `.nc-${c} { animation-delay: ${(c * 0.028).toFixed(3)}s; }\n`;
  }

  const styles = `
    .p-fg, .p-bg {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: sq-pop 12s cubic-bezier(0.22, 1, 0.36, 1) both infinite;
    }
    .p-bg { opacity: 0.72; animation-name: sq-pop-bg; }
    .n-lit {
      transform-box: fill-box;
      transform-origin: center;
      animation: name-reveal 12s ease both infinite;
    }
    .n-noise-1 { animation: noise-1 12s ease both infinite; }
    .n-noise-2 { animation: noise-2 12s ease both infinite; }
    .hero-meta {
      opacity: 1;
      animation: meta-fade 12s ease both infinite;
    }
    .hero-meta-2 {
      opacity: 1;
      animation: meta-fade 12s ease 0.15s both infinite;
    }
    ${portraitCss}
    ${colCss}
    @keyframes sq-pop {
      0% { opacity: 0; transform: scale(0.25); }
      3.5% { opacity: 1; transform: scale(1.1); }
      5.5% { opacity: 1; transform: scale(1); }
      84% { opacity: 1; transform: scale(1); }
      88% { opacity: 0; transform: scale(0.25); }
      100% { opacity: 0; transform: scale(0.25); }
    }
    @keyframes sq-pop-bg {
      0% { opacity: 0; transform: scale(0.4); }
      4% { opacity: 0.72; transform: scale(1); }
      84% { opacity: 0.72; transform: scale(1); }
      88% { opacity: 0; transform: scale(0.4); }
      100% { opacity: 0; transform: scale(0.4); }
    }
    @keyframes name-reveal {
      0% { fill: ${theme.squares[1]}; opacity: 0.5; transform: scale(0.86); }
      6% { fill: ${theme.squares[2]}; opacity: 0.9; transform: scale(0.95); }
      11% { fill: ${theme.accent}; opacity: 1; transform: scale(1.07); }
      14% { fill: ${theme.accent}; opacity: 1; transform: scale(1); }
      22% { fill: ${theme.accent}; transform: scale(1); }
      25.5% { fill: ${theme.sweep}; transform: scale(1.07); }
      29% { fill: ${theme.accent}; transform: scale(1); }
      57% { fill: ${theme.accent}; }
      60% { fill: ${theme.sweep}; }
      63% { fill: ${theme.accent}; }
      84% { fill: ${theme.accent}; opacity: 1; transform: scale(1); }
      88% { fill: ${theme.squares[1]}; opacity: 0.4; transform: scale(0.86); }
      100% { fill: ${theme.squares[1]}; opacity: 0.4; transform: scale(0.86); }
    }
    @keyframes noise-1 {
      0% { fill: ${theme.squares[1]}; }
      8% { fill: ${theme.squares[1]}; }
      13% { fill: ${theme.squares[0]}; }
      84% { fill: ${theme.squares[0]}; }
      89% { fill: ${theme.squares[1]}; }
      100% { fill: ${theme.squares[1]}; }
    }
    @keyframes noise-2 {
      0% { fill: ${theme.squares[2]}; }
      8% { fill: ${theme.squares[2]}; }
      13% { fill: ${theme.squares[0]}; }
      84% { fill: ${theme.squares[0]}; }
      89% { fill: ${theme.squares[2]}; }
      100% { fill: ${theme.squares[2]}; }
    }
    @keyframes meta-fade {
      0% { opacity: 0; transform: translateY(6px); }
      10% { opacity: 0; transform: translateY(6px); }
      15% { opacity: 1; transform: translateY(0); }
      84% { opacity: 1; transform: translateY(0); }
      88% { opacity: 0; transform: translateY(4px); }
      100% { opacity: 0; transform: translateY(4px); }
    }
  `;

  const footerLeft = portfolioHost || 'whoami --pixel-grid';
  const footerRight = `${handle ? handle + ' · ' : ''}5x7 pixel display`;

  const body = `
    ${leftVisualSvg}
    <g>${nameRects}</g>
    <g class="hero-meta">
      <text x="428" y="294" font-size="22" font-weight="700" fill="${theme.text}">${escapeXml(role)}</text>
    </g>
    <g class="hero-meta-2">
      <rect x="428" y="324" width="11" height="11" rx="2.5" fill="${theme.accent}"/>
      <text x="448" y="335" font-size="16" font-weight="400" fill="${theme.muted}">${escapeXml(location)}</text>
      ${handle ? `<text x="1240" y="335" text-anchor="end" font-size="14" font-weight="400" fill="${theme.muted}">${escapeXml(handle)}</text>` : ''}
    </g>
    <line x1="428" y1="364" x2="1240" y2="364" stroke="${theme.border}" stroke-width="1"/>
    <g class="hero-meta-2">
      <text x="428" y="387" font-size="12" font-weight="400" fill="${theme.muted}">${escapeXml(footerLeft)}</text>
      <text x="1240" y="387" text-anchor="end" font-size="12" font-weight="400" fill="${theme.muted}">${escapeXml(footerRight)}</text>
    </g>
  `;

  return wrapSvg({
    fontsDir,
    width,
    height,
    title: `${shortName} — ${role}`,
    theme,
    textUsed: role + location + handle + footerLeft + footerRight,
    styles,
    body
  });
}

export async function renderAboutCard({ fontsDir, theme, config }) {
  const commits = (config.about || []).slice(0, 6);
  const rowStep = 44;
  const startY = 88;
  const width = 1280;
  const height = Math.max(220, startY + commits.length * rowStep + 22);
  const header = cardHeader(theme, 'about', 'git log --graph', width);
  const lineLen = Math.max(10, (commits.length - 1) * rowStep);

  let textUsed = header.text;
  let rowsSvg = '';
  let rowCss = '';

  commits.forEach((item, idx) => {
    const y = startY + idx * rowStep;
    const hash = shortHash(`${item.message}|${item.date}|${idx}`);
    const headTag = idx === 0 ? '(HEAD -> main)' : '';
    const msg = item.message || '';
    const date = item.date || '';
    textUsed += hash + headTag + msg + date;

    const delay = (0.15 + idx * 0.28).toFixed(2);
    rowCss += `.c-row-${idx} { animation-delay: ${delay}s; }\n`;

    const msgX = idx === 0 ? 298 : 162;
    const maxChars = idx === 0 ? 74 : 88;
    const displayMsg = msg.length > maxChars ? msg.slice(0, maxChars - 1) + '…' : msg;

    rowsSvg += `
      <g class="c-row c-row-${idx}">
        <rect x="46" y="${y - 6}" width="12" height="12" rx="3" fill="${idx === 0 ? theme.accent : theme.card}" stroke="${theme.accent}" stroke-width="2"/>
        <text x="76" y="${y + 4}" font-size="14" font-weight="700" fill="${idx === 0 ? theme.accent : theme.muted}">${hash}</text>
        ${idx === 0 ? `<text x="150" y="${y + 4}" font-size="13.5" font-weight="700" fill="${theme.accent}">${escapeXml(headTag)}</text>` : ''}
        <text x="${msgX}" y="${y + 4}" font-size="14" font-weight="400" fill="${theme.text}">${escapeXml(displayMsg)}</text>
        <text x="1244" y="${y + 4}" text-anchor="end" font-size="13" font-weight="400" fill="${theme.muted}">${escapeXml(date)}</text>
      </g>
    `;
  });

  const styles = `
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: draw-line 12s ease both infinite;
    }
    .c-row {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: left center;
      animation: row-in 12s cubic-bezier(0.22, 1, 0.36, 1) both infinite;
    }
    ${rowCss}
    @keyframes draw-line {
      0% { stroke-dashoffset: ${lineLen}; }
      12% { stroke-dashoffset: 0; }
      85% { stroke-dashoffset: 0; }
      89% { stroke-dashoffset: ${lineLen}; }
      100% { stroke-dashoffset: ${lineLen}; }
    }
    @keyframes row-in {
      0% { opacity: 0; transform: translateX(-8px); }
      4% { opacity: 1; transform: translateX(0); }
      84% { opacity: 1; transform: translateX(0); }
      88% { opacity: 0; transform: translateX(-6px); }
      100% { opacity: 0; transform: translateX(-6px); }
    }
  `;

  const body = `
    ${header.svg}
    <line class="branch-line" x1="52" y1="${startY}" x2="52" y2="${startY + lineLen}" stroke="${theme.accent}" stroke-width="2.5" stroke-linecap="round"/>
    ${rowsSvg}
  `;

  return wrapSvg({
    fontsDir,
    width,
    height,
    title: 'About — git log',
    theme,
    textUsed,
    styles,
    body
  });
}

export async function renderStackCard({ fontsDir, theme, config }) {
  const items = (config.stack || []).slice(0, 16);
  const cols = 8;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const tileW = 138;
  const tileH = 114;
  const gap = 14;
  const x0 = 39;
  const y0 = 66;
  const width = 1280;
  const height = y0 + rows * tileH + (rows - 1) * gap + 30;

  const header = cardHeader(theme, 'stack', `ls ~/stack | wc -l ${items.length}`, width);
  let textUsed = header.text;
  let tilesSvg = '';
  let tileCss = '';

  items.forEach((tool, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = x0 + col * (tileW + gap);
    const y = y0 + row * (tileH + gap);
    const name = tool.name || '';
    textUsed += name;

    const iconMarkup = getIconSvg(tool.icon || name, 34, theme.text);
    tileCss += `.st-${idx} { animation-delay: ${(idx * 0.075).toFixed(3)}s; }\n`;

    tilesSvg += `
      <g class="st-tile st-${idx}">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${theme.cardAlt}" stroke="${theme.border}" stroke-width="1.2"/>
        <rect x="${x + tileW - 14}" y="${y + 8}" width="6" height="6" rx="1.5" fill="${theme.squares[2]}"/>
        <g transform="translate(${x + (tileW - 34) / 2}, ${y + 22})">
          ${iconMarkup}
        </g>
        <text x="${x + tileW / 2}" y="${y + 92}" text-anchor="middle" font-size="12.5" font-weight="700" fill="${theme.text}">${escapeXml(name)}</text>
      </g>
    `;
  });

  const styles = `
    .st-tile {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: tile-flip 12s cubic-bezier(0.22, 1, 0.36, 1) both infinite;
    }
    ${tileCss}
    @keyframes tile-flip {
      0% { opacity: 0; transform: scaleX(0.08) scaleY(0.9); }
      4% { opacity: 1; transform: scaleX(1.04) scaleY(1); }
      6% { opacity: 1; transform: scaleX(1) scaleY(1); }
      85% { opacity: 1; transform: scaleX(1) scaleY(1); }
      89% { opacity: 0; transform: scaleX(0.08) scaleY(0.9); }
      100% { opacity: 0; transform: scaleX(0.08) scaleY(0.9); }
    }
  `;

  return wrapSvg({
    fontsDir,
    width,
    height,
    title: 'Tech Stack',
    theme,
    textUsed,
    styles,
    body: `${header.svg}${tilesSvg}`
  });
}

export async function renderStatsCard({ fontsDir, theme, data }) {
  const width = 630;
  const height = 360;
  const header = cardHeader(theme, 'stats', 'gh api /user', width, data.isSampleData);

  const metrics = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'PRs', value: data.stats.pullRequests },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Repos', value: data.stats.repos }
  ];

  const maxVal = Math.max(100, ...metrics.map((m) => m.value || 0));
  const maxBlocks = 10;
  const baselineY = 300;
  const blockW = 58;
  const blockH = 14;
  const blockStep = 18;
  const centers = [88, 201, 315, 429, 542];

  let textUsed = header.text;
  let colsSvg = '';
  let animCss = '';

  metrics.forEach((m, cIdx) => {
    const cx = centers[cIdx];
    const x = cx - blockW / 2;
    const val = Math.max(0, Number(m.value) || 0);
    const blocks =
      val === 0
        ? 1
        : Math.max(1, Math.min(maxBlocks, Math.round((Math.log10(val + 1) / Math.log10(maxVal + 10)) * maxBlocks)));

    const valStr = formatNumber(val);
    textUsed += m.label + valStr;

    for (let b = 0; b < blocks; b++) {
      const by = baselineY - (b + 1) * blockStep;
      const shadeIdx = val === 0 ? 0 : Math.min(4, 1 + Math.floor((b / Math.max(1, blocks - 1)) * 3.5));
      const delay = (cIdx * 0.1 + b * 0.055).toFixed(3);
      animCss += `.sb-${cIdx}-${b} { animation-delay: ${delay}s; }\n`;
      colsSvg += `<rect class="s-blk sb-${cIdx}-${b}" x="${x}" y="${by}" width="${blockW}" height="${blockH}" rx="3.5" fill="${theme.squares[shadeIdx]}"/>`;
    }

    const topY = baselineY - blocks * blockStep - 10;
    const valDelay = (cIdx * 0.1 + blocks * 0.055 + 0.08).toFixed(3);
    animCss += `.sv-${cIdx} { animation-delay: ${valDelay}s; }\n`;

    colsSvg += `
      <text class="s-val sv-${cIdx}" x="${cx}" y="${topY}" text-anchor="middle" font-size="15" font-weight="700" fill="${theme.text}">${escapeXml(valStr)}</text>
      <text x="${cx}" y="${baselineY + 24}" text-anchor="middle" font-size="12.5" font-weight="400" fill="${theme.muted}">${escapeXml(m.label)}</text>
    `;
  });

  const styles = `
    .s-blk {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: drop-blk 12s cubic-bezier(0.22, 1, 0.36, 1) both infinite;
    }
    .s-val {
      opacity: 1;
      animation: val-pop 12s ease both infinite;
    }
    ${animCss}
    @keyframes drop-blk {
      0% { opacity: 0; transform: translateY(-28px) scale(0.92); }
      4% { opacity: 1; transform: translateY(2px) scale(1); }
      6% { opacity: 1; transform: translateY(0) scale(1); }
      85% { opacity: 1; transform: translateY(0) scale(1); }
      89% { opacity: 0; transform: translateY(-10px) scale(0.92); }
      100% { opacity: 0; transform: translateY(-10px) scale(0.92); }
    }
    @keyframes val-pop {
      0% { opacity: 0; transform: translateY(-6px); }
      4% { opacity: 1; transform: translateY(0); }
      85% { opacity: 1; transform: translateY(0); }
      89% { opacity: 0; transform: translateY(-4px); }
      100% { opacity: 0; transform: translateY(-4px); }
    }
  `;

  return wrapSvg({
    fontsDir,
    width,
    height,
    title: 'GitHub Stats',
    theme,
    textUsed,
    styles,
    body: `
      ${header.svg}
      <line x1="34" y1="${baselineY}" x2="${width - 34}" y2="${baselineY}" stroke="${theme.border}" stroke-width="1.2"/>
      ${colsSvg}
    `
  });
}

function allocate100Squares(languages) {
  const clean = (languages || []).filter((l) => l.size > 0);
  if (clean.length === 0) {
    return [{ name: 'Code', pct: 100 }];
  }
  const top = clean.slice(0, 5);
  const restSize = clean.slice(5).reduce((s, l) => s + l.size, 0);
  if (restSize > 0) top.push({ name: 'Other', size: restSize });

  const total = top.reduce((s, l) => s + l.size, 0);
  const exact = top.map((l) => (l.size / total) * 100);
  const floors = exact.map((v) => Math.floor(v));
  let remainder = 100 - floors.reduce((a, b) => a + b, 0);

  const order = exact
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < remainder; k++) {
    floors[order[k % order.length].i] += 1;
  }

  return top
    .map((l, i) => ({ name: l.name, pct: floors[i] }))
    .filter((l) => l.pct > 0);
}

export async function renderLanguagesCard({ fontsDir, theme, data }) {
  const width = 630;
  const height = 360;
  const header = cardHeader(theme, 'languages', 'top 100%', width, data.isSampleData);
  const items = allocate100Squares(data.languages);

  const sqColors = [];
  items.forEach((item, idx) => {
    const color = theme.langColors[idx % theme.langColors.length];
    item.color = color;
    for (let k = 0; k < item.pct; k++) {
      sqColors.push(color);
    }
  });

  const gx0 = 38;
  const gy0 = 76;
  const sq = 21;
  const step = 25;
  let gridSvg = '';
  let gridCss = '';

  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gx0 + c * step;
    const y = gy0 + r * step;
    const bucket = Math.floor(i / 2);
    gridSvg += `<rect class="l-sq lb-${bucket}" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="4" fill="${sqColors[i] || theme.squares[0]}"/>`;
  }
  for (let b = 0; b < 50; b++) {
    gridCss += `.lb-${b} { animation-delay: ${(b * 0.028).toFixed(3)}s; }\n`;
  }

  let textUsed = header.text;
  let legendSvg = '';
  const lx = 324;
  const ly0 = 92;
  const lStep = 40;

  items.forEach((item, idx) => {
    const y = ly0 + idx * lStep;
    const pctStr = `${item.pct}%`;
    textUsed += item.name + pctStr;
    gridCss += `.ll-${idx} { animation-delay: ${(0.2 + idx * 0.14).toFixed(2)}s; }\n`;

    legendSvg += `
      <g class="l-leg ll-${idx}">
        <rect x="${lx}" y="${y - 12}" width="15" height="15" rx="3.5" fill="${item.color}"/>
        <text x="${lx + 26}" y="${y}" font-size="14" font-weight="700" fill="${theme.text}">${escapeXml(item.name)}</text>
        <text x="${width - 38}" y="${y}" text-anchor="end" font-size="14" font-weight="400" fill="${theme.muted}">${pctStr}</text>
      </g>
    `;
  });

  const styles = `
    .l-sq {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: l-pop 12s cubic-bezier(0.22, 1, 0.36, 1) both infinite;
    }
    .l-leg {
      opacity: 1;
      animation: leg-in 12s ease both infinite;
    }
    ${gridCss}
    @keyframes l-pop {
      0% { opacity: 0; transform: scale(0.25); }
      3.5% { opacity: 1; transform: scale(1.1); }
      5.5% { opacity: 1; transform: scale(1); }
      85% { opacity: 1; transform: scale(1); }
      89% { opacity: 0; transform: scale(0.25); }
      100% { opacity: 0; transform: scale(0.25); }
    }
    @keyframes leg-in {
      0% { opacity: 0; transform: translateX(8px); }
      4% { opacity: 1; transform: translateX(0); }
      85% { opacity: 1; transform: translateX(0); }
      89% { opacity: 0; transform: translateX(6px); }
      100% { opacity: 0; transform: translateX(6px); }
    }
  `;

  return wrapSvg({
    fontsDir,
    width,
    height,
    title: 'Top Languages',
    theme,
    textUsed,
    styles,
    body: `${header.svg}${gridSvg}${legendSvg}`
  });
}

export async function renderStreakCard({ fontsDir, theme, data, streaks }) {
  const width = 1280;
  const height = 260;
  const header = cardHeader(theme, 'streak', 'cal --year', width, data.isSampleData);

  const weeks = (data.contributionCalendar?.weeks || []).slice(-53);
  const gx0 = 64;
  const gy0 = 88;
  const sq = 12;
  const step = 15;

  let textUsed = header.text + 'MonWedFri';
  let monthLabels = '';
  let lastMonth = '';
  let lastMonthCol = -4;
  let gridSvg = '';
  let streakCss = '';

  const streakOrderMap = new Map();
  let sOrder = 0;
  for (const w of weeks) {
    for (const day of w.contributionDays || []) {
      if (streaks.longest.dates.has(day.date)) {
        streakOrderMap.set(day.date, sOrder++);
      }
    }
  }

  const totalStreakDays = Math.max(1, sOrder);

  weeks.forEach((week, wIdx) => {
    const days = week.contributionDays || [];
    if (days[0]?.date) {
      const m = new Date(`${days[0].date}T00:00:00Z`).toLocaleDateString('en-US', {
        month: 'short',
        timeZone: 'UTC'
      });
      if (m !== lastMonth && wIdx - lastMonthCol >= 3 && wIdx < weeks.length - 1) {
        lastMonth = m;
        lastMonthCol = wIdx;
        textUsed += m;
        monthLabels += `<text x="${gx0 + wIdx * step}" y="${gy0 - 10}" font-size="11" font-weight="400" fill="${theme.muted}">${m}</text>`;
      } else if (m !== lastMonth) {
        lastMonth = m;
      }
    }

    days.forEach((day, dIdx) => {
      const x = gx0 + wIdx * step;
      const y = gy0 + dIdx * step;
      const lvl = levelToIndex(day.contributionLevel, day.contributionCount);
      const fill = theme.squares[lvl];
      const inStreak = streakOrderMap.has(day.date);

      const colDelay = (wIdx * 0.018).toFixed(3);
      gridSvg += `<rect class="cal-sq" style="animation-delay:${colDelay}s" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.5" fill="${fill}"/>`;

      if (inStreak) {
        const ord = streakOrderMap.get(day.date);
        const delay = (1.15 + (ord / totalStreakDays) * 1.15).toFixed(3);
        gridSvg += `<rect class="cal-streak" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.5" fill="${theme.accent}" stroke="${theme.accentStrong}" stroke-width="1.3"/>`;
      }
    });
  });

  // Day labels
  const dayLabels = `
    <text x="34" y="${gy0 + 1 * step + 10}" font-size="10.5" fill="${theme.muted}">Mon</text>
    <text x="34" y="${gy0 + 3 * step + 10}" font-size="10.5" fill="${theme.muted}">Wed</text>
    <text x="34" y="${gy0 + 5 * step + 10}" font-size="10.5" fill="${theme.muted}">Fri</text>
  `;

  // Stats panel on right
  const totalStr = formatNumber(streaks.totalContributions);
  const totalRange = `${formatShortDate(streaks.rangeStart)} - ${formatShortDate(streaks.rangeEnd)}`;
  const curStr = `${streaks.current.count} ${streaks.current.count === 1 ? 'day' : 'days'}`;
  const curRange = streaks.current.count > 0
    ? `${formatShortDate(streaks.current.startDate)} - ${formatShortDate(streaks.current.endDate)}`
    : 'No active streak';
  const longStr = `${streaks.longest.count} ${streaks.longest.count === 1 ? 'day' : 'days'}`;
  const longRange = streaks.longest.count > 0
    ? `${formatShortDate(streaks.longest.startDate)} - ${formatShortDate(streaks.longest.endDate)}`
    : '—';

  const statRows = [
    { label: 'Total Contributions', value: totalStr, sub: totalRange, highlight: false },
    { label: 'Current Streak', value: curStr, sub: curRange, highlight: false },
    { label: 'Longest Streak', value: longStr, sub: longRange, highlight: true }
  ];

  let statsSvg = '';
  statRows.forEach((st, idx) => {
    const sy = 62 + idx * 60;
    textUsed += st.label + st.value + st.sub;
    statsSvg += `
      <rect x="896" y="${sy}" width="350" height="50" rx="8" fill="${theme.cardAlt}" stroke="${st.highlight ? theme.accent : theme.border}" stroke-width="${st.highlight ? '1.3' : '1'}"/>
      <text x="912" y="${sy + 21}" font-size="12" font-weight="400" fill="${theme.muted}">${escapeXml(st.label)}</text>
      <text x="912" y="${sy + 39}" font-size="11" font-weight="400" fill="${theme.muted}">${escapeXml(st.sub)}</text>
      <text x="1230" y="${sy + 31}" text-anchor="end" font-size="16" font-weight="700" fill="${st.highlight ? theme.accent : theme.text}">${escapeXml(st.value)}</text>
    `;
  });

  // Legend bottom left
  textUsed += 'LessMoreLongest streak';
  let legend = `<text x="${gx0}" y="220" font-size="11" fill="${theme.muted}">Less</text>`;
  theme.squares.forEach((c, idx) => {
    legend += `<rect x="${gx0 + 34 + idx * 15}" y="210" width="11" height="11" rx="2" fill="${c}"/>`;
  });
  legend += `<text x="${gx0 + 114}" y="220" font-size="11" fill="${theme.muted}">More</text>`;
  legend += `<rect x="${gx0 + 170}" y="210" width="11" height="11" rx="2" fill="${theme.accent}" stroke="${theme.accentStrong}" stroke-width="1.2"/>`;
  legend += `<text x="${gx0 + 188}" y="220" font-size="11" fill="${theme.muted}">Longest streak</text>`;

  const styles = `
    .cal-sq {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: cal-pop 13s ease both infinite;
    }
    .cal-streak {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: streak-light 13s ease both infinite;
    }
    ${streakCss}
    @keyframes cal-pop {
      0% { opacity: 0; transform: scale(0.3); }
      3.5% { opacity: 1; transform: scale(1); }
      85% { opacity: 1; transform: scale(1); }
      89% { opacity: 0; transform: scale(0.3); }
      100% { opacity: 0; transform: scale(0.3); }
    }
    @keyframes streak-light {
      0% { opacity: 0; fill: ${theme.squares[2]}; stroke-opacity: 0; transform: scale(0.4); }
      3% { opacity: 1; fill: ${theme.sweep}; stroke-opacity: 1; transform: scale(1.22); }
      6% { opacity: 1; fill: ${theme.accent}; stroke-opacity: 1; transform: scale(1); }
      82% { opacity: 1; fill: ${theme.accent}; stroke-opacity: 1; transform: scale(1); }
      87% { opacity: 0; fill: ${theme.squares[2]}; stroke-opacity: 0; transform: scale(0.4); }
      100% { opacity: 0; fill: ${theme.squares[2]}; stroke-opacity: 0; transform: scale(0.4); }
    }
  `;

  return wrapSvg({
    fontsDir,
    width,
    height,
    title: 'Contribution Streak',
    theme,
    textUsed,
    styles,
    body: `${header.svg}${monthLabels}${dayLabels}${gridSvg}${legend}${statsSvg}`
  });
}

export async function renderProjectsHeadingCard({ fontsDir, theme, count }) {
  const width = 1280;
  const height = 66;
  const title = 'projects';
  const subtitle = `ls -la ~/repos (${count})`;

  let dots = '';
  for (let i = 0; i < 8; i++) {
    dots += `<rect class="hd-sq" style="animation-delay:${(i * 0.1).toFixed(2)}s" x="${width - 34 - (8 - i) * 16}" y="27" width="10" height="10" rx="2.5" fill="${theme.squares[1 + (i % 4)]}"/>`;
  }

  const styles = `
    .hd-sq {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: hd-pop 11s ease both infinite;
    }
    @keyframes hd-pop {
      0% { opacity: 0.15; transform: scale(0.5); }
      5% { opacity: 1; transform: scale(1.1); }
      8% { opacity: 1; transform: scale(1); }
      84% { opacity: 1; transform: scale(1); }
      89% { opacity: 0.15; transform: scale(0.5); }
      100% { opacity: 0.15; transform: scale(0.5); }
    }
  `;

  return wrapSvg({
    fontsDir,
    width,
    height,
    title: 'Projects',
    theme,
    textUsed: title + subtitle,
    styles,
    body: `
      <rect x="34" y="28" width="10" height="10" rx="2.5" fill="${theme.accent}"/>
      <text x="54" y="38" font-size="14" font-weight="700" fill="${theme.text}">${title}</text>
      <text x="140" y="38" font-size="13" font-weight="400" fill="${theme.muted}">${escapeXml(subtitle)}</text>
      ${dots}
    `
  });
}

export async function renderProjectCard({ fontsDir, theme, project, index }) {
  const width = 630;
  const height = 205;
  const name = project.name || `project-${index + 1}`;
  const descLines = wrapText(project.description || '', 54, 2);
  const lang = project.language || 'Code';
  const langColor = project.languageColor || theme.accent;
  const tags = (project.tags || []).slice(0, 3);

  let textUsed = name + descLines.join('') + lang + tags.join('') + '↗';

  // Decorative animated square strip on top right
  let cornerSquares = '';
  for (let i = 0; i < 4; i++) {
    const shade = theme.squares[1 + ((index + i) % 4)];
    cornerSquares += `<rect class="p-sq" style="animation-delay:${(0.12 + i * 0.1).toFixed(2)}s" x="${width - 32 - (4 - i) * 14}" y="28" width="10" height="10" rx="2.5" fill="${shade}"/>`;
  }

  // Tags right-aligned from right edge
  let tagX = width - 30;
  let tagsSvg = '';
  for (let i = tags.length - 1; i >= 0; i--) {
    const t = String(tags[i]);
    const tw = Math.max(46, t.length * 7.8 + 20);
    tagX -= tw;
    tagsSvg += `
      <g class="p-tag" style="animation-delay:${(0.35 + i * 0.1).toFixed(2)}s">
        <rect x="${tagX}" y="150" width="${tw}" height="24" rx="6" fill="${theme.cardAlt}" stroke="${theme.border}" stroke-width="1"/>
        <text x="${tagX + tw / 2}" y="166" text-anchor="middle" font-size="11.5" font-weight="400" fill="${theme.muted}">${escapeXml(t)}</text>
      </g>
    `;
    tagX -= 8;
  }

  const descSvg = descLines
    .map((line, i) => `<text x="32" y="${96 + i * 22}" font-size="13.5" font-weight="400" fill="${theme.muted}">${escapeXml(line)}</text>`)
    .join('');

  const styles = `
    .p-sq {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: p-pop 12s ease both infinite;
    }
    .p-main, .p-tag {
      opacity: 1;
      animation: p-fade 12s ease both infinite;
    }
    @keyframes p-pop {
      0% { opacity: 0; transform: scale(0.3); }
      5% { opacity: 1; transform: scale(1.12); }
      8% { opacity: 1; transform: scale(1); }
      85% { opacity: 1; transform: scale(1); }
      89% { opacity: 0; transform: scale(0.3); }
      100% { opacity: 0; transform: scale(0.3); }
    }
    @keyframes p-fade {
      0% { opacity: 0; transform: translateY(5px); }
      6% { opacity: 1; transform: translateY(0); }
      85% { opacity: 1; transform: translateY(0); }
      89% { opacity: 0; transform: translateY(4px); }
      100% { opacity: 0; transform: translateY(4px); }
    }
  `;

  const body = `
    <g class="p-main" style="animation-delay:${(index * 0.08).toFixed(2)}s">
      <g transform="translate(32, 24)">
        ${getIconSvg('repo', 20, theme.accent)}
      </g>
      <text x="62" y="39" font-size="17" font-weight="700" fill="${theme.text}">${escapeXml(name)}</text>
      ${descSvg}
      <circle cx="38" cy="162" r="5.5" fill="${escapeXml(langColor)}"/>
      <text x="51" y="166" font-size="12.5" font-weight="700" fill="${theme.text}">${escapeXml(lang)}</text>
    </g>
    ${cornerSquares}
    ${tagsSvg}
  `;

  return wrapSvg({
    fontsDir,
    width,
    height,
    title: `Project: ${name}`,
    theme,
    textUsed,
    styles,
    body
  });
}

export async function renderLinkCard({ fontsDir, theme, link, index }) {
  const width = 300;
  const height = 84;
  const label = link.label || 'Link';
  const handle = link.handle || '';
  const iconSvg = getIconSvg(link.icon || label, 22, theme.text);

  let miniGrid = '';
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const shade = theme.squares[1 + ((index + r + c) % 4)];
      const delay = (0.1 + (r * 3 + c) * 0.08).toFixed(2);
      miniGrid += `<rect class="lk-sq" style="animation-delay:${delay}s" x="${248 + c * 11}" y="${31 + r * 11}" width="8" height="8" rx="2" fill="${shade}"/>`;
    }
  }

  const styles = `
    .lk-sq {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: lk-pop 11s ease both infinite;
    }
    .lk-body {
      opacity: 1;
      animation: lk-in 11s ease both infinite;
    }
    @keyframes lk-pop {
      0% { opacity: 0; transform: scale(0.3); }
      5% { opacity: 1; transform: scale(1.1); }
      8% { opacity: 1; transform: scale(1); }
      85% { opacity: 1; transform: scale(1); }
      89% { opacity: 0; transform: scale(0.3); }
      100% { opacity: 0; transform: scale(0.3); }
    }
    @keyframes lk-in {
      0% { opacity: 0; transform: translateX(-4px); }
      6% { opacity: 1; transform: translateX(0); }
      85% { opacity: 1; transform: translateX(0); }
      89% { opacity: 0; transform: translateX(-4px); }
      100% { opacity: 0; transform: translateX(-4px); }
    }
  `;

  const handleFontSize = handle.length > 20 ? 9.5 : 11;
  const displayHandle = handle.length > 26 ? handle.slice(0, 25) + '…' : handle;

  const body = `
    <g class="lk-body" style="animation-delay:${(index * 0.07).toFixed(2)}s">
      <rect x="16" y="18" width="48" height="48" rx="10" fill="${theme.cardAlt}" stroke="${theme.border}" stroke-width="1"/>
      <g transform="translate(29, 31)">${iconSvg}</g>
      <text x="76" y="38" font-size="14.5" font-weight="700" fill="${theme.text}">${escapeXml(label)}</text>
      <text x="76" y="57" font-size="${handleFontSize}" font-weight="400" fill="${theme.muted}">${escapeXml(displayHandle)}</text>
    </g>
    ${miniGrid}
  `;

  return wrapSvg({
    fontsDir,
    width,
    height,
    title: `${label}: ${handle}`,
    theme,
    textUsed: label + handle,
    styles,
    body
  });
}

export async function renderFooterCard({ fontsDir, theme }) {
  const width = 1280;
  const height = 114;
  const cmd = '$ git push origin main';
  const status = 'Everything up-to-date';
  const barCount = 40;
  const bx0 = 36;
  const by = 64;
  const bw = 18;
  const bStep = 22;

  let barSvg = '';
  for (let i = 0; i < barCount; i++) {
    const x = bx0 + i * bStep;
    const shade = theme.squares[1 + Math.min(3, Math.floor((i / barCount) * 4))];
    const delay = (0.2 + i * 0.036).toFixed(3);
    barSvg += `
      <rect x="${x}" y="${by}" width="${bw}" height="14" rx="3" fill="${theme.squares[0]}"/>
      <rect class="ft-sq" style="animation-delay:${delay}s" x="${x}" y="${by}" width="${bw}" height="14" rx="3" fill="${shade}"/>
    `;
  }

  const styles = `
    .ft-sq {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: ft-fill 11s ease both infinite;
    }
    .ft-done {
      opacity: 1;
      animation: ft-status 11s ease both infinite;
    }
    @keyframes ft-fill {
      0% { opacity: 0; transform: scale(0.35); }
      4% { opacity: 1; transform: scale(1.08); }
      6% { opacity: 1; transform: scale(1); }
      85% { opacity: 1; transform: scale(1); }
      89% { opacity: 0; transform: scale(0.35); }
      100% { opacity: 0; transform: scale(0.35); }
    }
    @keyframes ft-status {
      0% { opacity: 0; transform: translateX(-6px); }
      16% { opacity: 0; transform: translateX(-6px); }
      20% { opacity: 1; transform: translateX(0); }
      85% { opacity: 1; transform: translateX(0); }
      89% { opacity: 0; transform: translateX(-4px); }
      100% { opacity: 0; transform: translateX(-4px); }
    }
  `;

  const body = `
    <rect x="36" y="28" width="10" height="10" rx="2.5" fill="${theme.accent}"/>
    <text x="56" y="38" font-size="14" font-weight="700" fill="${theme.text}">${escapeXml(cmd)}</text>
    ${barSvg}
    <g class="ft-done">
      <rect x="936" y="65" width="12" height="12" rx="3" fill="${theme.accent}"/>
      <text x="958" y="76" font-size="14" font-weight="700" fill="${theme.text}">${escapeXml(status)}</text>
    </g>
  `;

  return wrapSvg({
    fontsDir,
    width,
    height,
    title: 'Footer — git push origin main',
    theme,
    textUsed: cmd + status,
    styles,
    body
  });
}
