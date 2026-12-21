import { escapeXml } from './font.mjs';

function renderColumn(mode, config, cardBasePath) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const cardImg = (name, alt, cls = 'w-full') =>
    `<img class="${cls}" src="${cardBasePath}/${name}-${mode}.svg" alt="${escapeXml(alt)}" />`;

  return `
    <section class="gh-frame gh-${mode}">
      <div class="gh-bar">
        <span>${escapeXml(config.username || 'profile')} / <strong>README.md</strong></span>
        <span class="mode-pill">${mode.toUpperCase()} MODE</span>
      </div>
      <div class="gh-body">
        <div class="row">${cardImg('header', 'Header')}</div>
        <div class="row">${cardImg('about', 'About')}</div>
        <div class="row">${cardImg('stack', 'Stack')}</div>
        <div class="row pair">
          ${cardImg('stats', 'Stats', 'w-half')}
          ${cardImg('languages', 'Languages', 'w-half')}
        </div>
        <div class="row">${cardImg('streak', 'Streak')}</div>
        <div class="row">${cardImg('projects-heading', 'Projects')}</div>
        <div class="row pair">
          <a class="w-half" href="${escapeXml(projects[0]?.url || '#')}" target="_blank" rel="noreferrer">${cardImg('project-1', projects[0]?.name || 'Project 1')}</a>
          <a class="w-half" href="${escapeXml(projects[1]?.url || '#')}" target="_blank" rel="noreferrer">${cardImg('project-2', projects[1]?.name || 'Project 2')}</a>
        </div>
        <div class="row pair">
          <a class="w-half" href="${escapeXml(projects[2]?.url || '#')}" target="_blank" rel="noreferrer">${cardImg('project-3', projects[2]?.name || 'Project 3')}</a>
          <a class="w-half" href="${escapeXml(projects[3]?.url || '#')}" target="_blank" rel="noreferrer">${cardImg('project-4', projects[3]?.name || 'Project 4')}</a>
        </div>
        <div class="row links">
          ${links.map((lnk, i) => `<a class="w-quarter" href="${escapeXml(lnk.url || '#')}" target="_blank" rel="noreferrer">${cardImg(`link-${i + 1}`, lnk.label || `Link ${i + 1}`)}</a>`).join('')}
        </div>
        <div class="row">${cardImg('footer', 'Footer')}</div>
      </div>
    </section>
  `;
}

export function buildShowcaseHtml(config, cardBasePath = './profile/cards') {
  const name = config.shortName || config.username || 'GitHub';
  const ghUrl = `https://github.com/${config.username || ''}`;
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeXml(name)} — Interactive GitHub Profile</title>
  <style>
    :root {
      --page-bg: #0D1117;
      --surface-bg: #161B22;
      --surface-border: #30363D;
      --text-primary: #E6EDF3;
      --text-muted: #8B949E;
      --btn-bg: #21262D;
      --btn-hover: #30363D;
      --accent: #E1141A;
    }
    html[data-theme="light"] {
      --page-bg: #F6F8FA;
      --surface-bg: #FFFFFF;
      --surface-border: #D0D7DE;
      --text-primary: #1F2328;
      --text-muted: #656D76;
      --btn-bg: #F3F4F6;
      --btn-hover: #E5E7EB;
      --accent: #E1141A;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px 18px 56px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      background: var(--page-bg);
      color: var(--text-primary);
      transition: background 0.2s ease, color 0.2s ease;
    }
    .topbar {
      max-width: 1840px;
      margin: 0 auto 22px;
      padding: 14px 18px;
      background: var(--surface-bg);
      border: 1px solid var(--surface-border);
      border-radius: 10px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
    }
    .brand {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .brand h1 { font-size: 15px; margin: 0; font-weight: 600; }
    .brand p { font-size: 12.5px; margin: 0; color: var(--text-muted); }
    .brand a { color: var(--accent); text-decoration: none; font-weight: 500; }
    .brand a:hover { text-decoration: underline; }
    .controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .tabs {
      display: inline-flex;
      background: var(--btn-bg);
      border: 1px solid var(--surface-border);
      border-radius: 8px;
      padding: 3px;
      gap: 3px;
    }
    .tabs button {
      background: transparent;
      color: var(--text-primary);
      border: none;
      border-radius: 6px;
      padding: 7px 13px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .tabs button:hover:not(.active) {
      background: var(--btn-hover);
    }
    .tabs button.active {
      background: var(--accent);
      color: #FFFFFF;
    }
    .grid {
      max-width: 1840px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: minmax(300px, 896px);
      justify-content: center;
      gap: 28px;
    }
    .grid.split {
      grid-template-columns: repeat(auto-fit, minmax(340px, 896px));
    }
    .gh-frame {
      width: 100%;
      max-width: 896px;
      border-radius: 10px;
      overflow: hidden;
    }
    .gh-dark {
      background: #0D1117;
      color: #E6EDF3;
      border: 1px solid #30363D;
    }
    .gh-light {
      background: #FFFFFF;
      color: #1F2328;
      border: 1px solid #D0D7DE;
    }
    .gh-bar {
      padding: 12px 18px;
      font-size: 13px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .gh-dark .gh-bar { border-bottom: 1px solid #30363D; color: #8B949E; }
    .gh-light .gh-bar { border-bottom: 1px solid #D0D7DE; color: #656D76; }
    .gh-dark .gh-bar strong { color: #E6EDF3; }
    .gh-light .gh-bar strong { color: #1F2328; }
    .mode-pill {
      font-size: 11px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid currentColor;
      opacity: 0.85;
    }
    .gh-body {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .row { width: 100%; }
    .pair { display: flex; justify-content: space-between; gap: 2%; }
    .links { display: flex; justify-content: space-between; gap: 2.6%; }
    .w-full { width: 100%; display: block; }
    .w-half { width: 49%; display: block; }
    .w-quarter { width: 23%; display: block; }
    a { text-decoration: none; }
    a img { width: 100%; display: block; }
    .hidden { display: none; }
    @media (max-width: 640px) {
      .gh-body { padding: 14px; gap: 10px; }
      .topbar { padding: 12px 14px; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="brand">
      <h1>${escapeXml(name)} — GitHub Profile Showcase</h1>
      <p>${escapeXml(config.role || 'Developer')} · <a href="${escapeXml(ghUrl)}" target="_blank" rel="noreferrer">@${escapeXml(config.username || '')}</a></p>
    </div>
    <div class="controls">
      <div class="tabs" role="group" aria-label="Theme mode">
        <button data-mode="dark" onclick="setMode('dark')">&#x1F319; Dark</button>
        <button data-mode="light" onclick="setMode('light')">&#x2600;&#xFE0F; Light</button>
        <button data-mode="both" onclick="setMode('both')">&#x21C4; Side by Side</button>
        <button data-mode="auto" onclick="setMode('auto')">Auto</button>
      </div>
    </div>
  </header>
  <main class="grid" id="grid">
    <div id="col-dark">${renderColumn('dark', config, cardBasePath)}</div>
    <div id="col-light">${renderColumn('light', config, cardBasePath)}</div>
  </main>
  <script>
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    function applyMode(mode) {
      const resolved = mode === 'auto' ? (media.matches ? 'dark' : 'light') : mode;
      const pageTheme = resolved === 'light' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', pageTheme);

      const grid = document.getElementById('grid');
      grid.classList.toggle('split', mode === 'both');

      document.getElementById('col-dark').classList.toggle('hidden', resolved === 'light');
      document.getElementById('col-light').classList.toggle('hidden', resolved === 'dark');

      document.querySelectorAll('.tabs button').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
      });
    }
    function setMode(mode) {
      try { localStorage.setItem('profile-theme-mode', mode); } catch {}
      applyMode(mode);
    }
    media.addEventListener('change', () => {
      let saved = 'dark';
      try { saved = localStorage.getItem('profile-theme-mode') || 'dark'; } catch {}
      if (saved === 'auto') applyMode('auto');
    });
    let initial = 'dark';
    try { initial = localStorage.getItem('profile-theme-mode') || 'dark'; } catch {}
    applyMode(initial);
  </script>
</body>
</html>
`;
}
