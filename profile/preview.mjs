import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildShowcaseHtml } from './lib/site.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.join(__dirname, 'config.json');
const cardsDir = path.join(__dirname, 'cards');

const PORT = Number(process.env.PORT || 4173);

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = (req.url || '/').split('?')[0];
    if (urlPath === '/' || urlPath === '/index.html') {
      const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(buildShowcaseHtml(config, '/profile/cards'));
      return;
    }

    if ((urlPath.startsWith('/profile/cards/') || urlPath.startsWith('/cards/')) && urlPath.endsWith('.svg')) {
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
