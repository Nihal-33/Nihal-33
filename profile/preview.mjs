import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const cardsDir = path.join(__dirname, 'cards');

const PORT = Number(process.env.PORT || 4173);

function renderColumn(mode, config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);
  const bg = mode === 'dark' ? '#0D1117' : '#FFFFFF';
  const border = mode === 'dark' ? '#30363D' : '#D0D7DE';
  const fg = mode === 'dark' ? '#E6EDF3' : '#1F2328';
  const muted = mode === 'dark' ? '#8B949E' : '#656D76';

  const cardImg = (name, alt, cls = 'w-full') =>
    `<img class="${cls}" src="/cards/${name}-${mode}.svg" alt="${alt}" />`;

  return `
    <section class="gh-frame" style="--gh-bg:${bg};--gh-border:${border};--gh-fg:${fg};--gh-muted:${muted};">
      <div class="gh-bar">
        <span>${config.username || 'profile'} / <strong>README.md</strong></span>
        <span class="mode-pill">${mode.toUpperCase()}</span>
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
          <a class="w-half" href="${projects[0]?.url || '#'}" target="_blank" rel="noreferrer">${cardImg('project-1', projects[0]?.name || 'Project 1')}</a>
          <a class="w-half" href="${projects[1]?.url || '#'}" target="_blank" rel="noreferrer">${cardImg('project-2', projects[1]?.name || 'Project 2')}</a>
        </div>
        <div class="row pair">
          <a class="w-half" href="${projects[2]?.url || '#'}" target="_blank" rel="noreferrer">${cardImg('project-3', projects[2]?.name || 'Project 3')}</a>
          <a class="w-half" href="${projects[3]?.url || '#'}" target="_blank" rel="noreferrer">${cardImg('project-4', projects[3]?.name || 'Project 4')}</a>
        </div>
        <div class="row links">
          ${links.map((lnk, i) => `<a class="w-quarter" href="${lnk.url || '#'}" target="_blank" rel="noreferrer">${cardImg(`link-${i + 1}`, lnk.label || `Link ${i + 1}`)}</a>`).join('')}
        </div>
        <div class="row">${cardImg('footer', 'Footer')}</div>
      </div>
    </section>
  `;
}

function buildHtml(config) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${config.shortName || 'GitHub'} — Profile README Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px 20px 60px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      background: #161B22;
      color: #E6EDF3;
    }
    .topbar {
      max-width: 1840px;
      margin: 0 auto 22px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .topbar h1 { font-size: 16px; margin: 0; font-weight: 600; }
    .topbar p { font-size: 13px; margin: 0; color: #8B949E; }
    .tabs { display: flex; gap: 8px; }
    .tabs button {
      background: #21262D;
      color: #E6EDF3;
      border: 1px solid #30363D;
      border-radius: 6px;
      padding: 6px 12px;
      font-size: 13px;
      cursor: pointer;
    }
    .tabs button.active {
      background: #E1141A;
      border-color: #E1141A;
      color: #FFFFFF;
    }
    .grid {
      max-width: 1840px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(340px, 896px));
      justify-content: center;
      gap: 28px;
    }
    .gh-frame {
      width: 100%;
      max-width: 896px;
      background: var(--gh-bg);
      color: var(--gh-fg);
      border: 1px solid var(--gh-border);
      border-radius: 8px;
      overflow: hidden;
    }
    .gh-bar {
      padding: 12px 18px;
      border-bottom: 1px solid var(--gh-border);
      font-size: 13px;
      color: var(--gh-muted);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .gh-bar strong { color: var(--gh-fg); }
    .mode-pill {
      font-size: 11px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid var(--gh-border);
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
  </style>
</head>
<body>
  <div class="topbar">
    <div>
      <h1>GitHub Profile README Preview (896px README column width)</h1>
      <p>Animated SVGs loaded as &lt;img&gt; tags · Light &amp; Dark mode</p>
    </div>
    <div class="tabs">
      <button class="active" onclick="setView('both', this)">Side by Side</button>
      <button onclick="setView('dark', this)">Dark Only</button>
      <button onclick="setView('light', this)">Light Only</button>
    </div>
  </div>
  <main class="grid" id="grid">
    <div id="col-dark">${renderColumn('dark', config)}</div>
    <div id="col-light">${renderColumn('light', config)}</div>
  </main>
  <script>
    function setView(mode, btn) {
      document.querySelectorAll('.tabs button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('col-dark').classList.toggle('hidden', mode === 'light');
      document.getElementById('col-light').classList.toggle('hidden', mode === 'dark');
    }
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = (req.url || '/').split('?')[0];
    if (urlPath === '/' || urlPath === '/index.html') {
      const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(buildHtml(config));
      return;
    }

    if (urlPath.startsWith('/cards/') && urlPath.endsWith('.svg')) {
      const fileName = path.basename(urlPath);
      const filePath = path.join(cardsDir, fileName);
      const svg = await fs.readFile(filePath, 'utf8');
      res.writeHead(200, {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(svg);
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    res.writeHead(500);
    res.end(String(err));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}`);
});
