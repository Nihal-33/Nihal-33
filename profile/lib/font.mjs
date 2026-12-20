import fs from 'node:fs/promises';
import path from 'node:path';
import subsetFont from 'subset-font';

let cachedRegular = null;
let cachedBold = null;

async function loadFonts(fontsDir) {
  if (!cachedRegular) {
    cachedRegular = await fs.readFile(path.join(fontsDir, 'JetBrainsMono-Regular.ttf'));
  }
  if (!cachedBold) {
    cachedBold = await fs.readFile(path.join(fontsDir, 'JetBrainsMono-Bold.ttf'));
  }
  return { regular: cachedRegular, bold: cachedBold };
}

export function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function wrapText(text, maxChars, maxLines = 2) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines) {
        current = '';
        break;
      }
      current = word.length > maxChars ? word.slice(0, maxChars - 1) + '…' : word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    const last = lines[maxLines - 1];
    if (!last.endsWith('…')) {
      lines[maxLines - 1] = last.slice(0, Math.max(1, maxChars - 1)) + '…';
    }
  }
  return lines;
}

export async function buildSubsetFontCss(fontsDir, textUsed) {
  const uniqueChars = Array.from(new Set((textUsed + ' 0123456789').split(''))).join('');
  const { regular, bold } = await loadFonts(fontsDir);
  const [subReg, subBold] = await Promise.all([
    subsetFont(regular, uniqueChars, { targetFormat: 'woff2' }),
    subsetFont(bold, uniqueChars, { targetFormat: 'woff2' })
  ]);

  return [
    `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;src:url('data:font/woff2;base64,${subReg.toString('base64')}') format('woff2');}`,
    `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;src:url('data:font/woff2;base64,${subBold.toString('base64')}') format('woff2');}`
  ].join('\n');
}
