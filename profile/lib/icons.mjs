import * as simpleIcons from 'simple-icons';

const FALLBACK_LINE_ICONS = {
  linkedin: {
    type: 'line',
    elements: `
      <rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="1.8"/>
      <line x1="8" y1="11" x2="8" y2="16.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="8" cy="7.8" r="1.1" fill="currentColor"/>
      <path d="M12 16.5v-3.3a2.2 2.2 0 0 1 4.4 0v3.3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="12" y1="11" x2="12" y2="16.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    `
  },
  email: {
    type: 'line',
    elements: `
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/>
      <path d="M3.5 6.5l8.5 6.5 8.5-6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    `
  },
  portfolio: {
    type: 'line',
    elements: `
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/>
      <ellipse cx="12" cy="12" rx="4.2" ry="9" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <line x1="3" y1="12" x2="21" y2="12" stroke="currentColor" stroke-width="1.6"/>
    `
  },
  repo: {
    type: 'line',
    elements: `
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v16H6.5a2.5 2.5 0 0 0-2.5 2.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H19" fill="none" stroke="currentColor" stroke-width="1.8"/>
      <line x1="8.5" y1="7.5" x2="15" y2="7.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    `
  },
  generic: {
    type: 'line',
    elements: `
      <rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/>
      <path d="M8 9.5l3 2.5-3 2.5M12.5 14.5H16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    `
  }
};

function normalizeSlug(slug) {
  return String(slug || '')
    .trim()
    .toLowerCase()
    .replace(/\+/g, 'plus')
    .replace(/\./g, 'dot')
    .replace(/[^a-z0-9]/g, '');
}

export function getIconSvg(slugOrName, size = 28, color = 'currentColor') {
  const normalized = normalizeSlug(slugOrName);
  if (normalized && normalized !== 'mail' && normalized !== 'email') {
    const key = 'si' + normalized.charAt(0).toUpperCase() + normalized.slice(1);
    const si = simpleIcons[key];
    if (si?.path) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}" aria-hidden="true"><path d="${si.path}"/></svg>`;
    }
  }

  const key = normalized === 'mail' ? 'email' : normalized;
  const fallback = FALLBACK_LINE_ICONS[key] || FALLBACK_LINE_ICONS.generic;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="color:${color}" aria-hidden="true">${fallback.elements}</svg>`;
}
