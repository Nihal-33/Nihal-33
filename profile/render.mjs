import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEMES } from './lib/palette.mjs';
import { buildPortraitGrid, buildSimplePhotoDataUri } from './lib/portrait.mjs';
import { computeStreaks, loadGithubData } from './lib/data.mjs';
import { escapeXml } from './lib/font.mjs';
import { buildShowcaseHtml } from './lib/site.mjs';
import {
  renderAboutCard,
  renderFooterCard,
  renderHeaderCard,
  renderLanguagesCard,
  renderLinkCard,
  renderProjectCard,
  renderProjectsHeadingCard,
  renderStackCard,
  renderStatsCard,
  renderStreakCard
} from './lib/cards.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const dataPath = path.join(__dirname, 'data', 'github.json');
const cardsDir = path.join(__dirname, 'cards');
const fontsDir = path.join(__dirname, 'fonts');

function pictureTag(name, alt, widthAttr) {
  return [
    `<picture>`,
    `  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" />`,
    `  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg" />`,
    `  <img src="profile/cards/${name}-light.svg" alt="${escapeXml(alt)}" width="${widthAttr}" />`,
    `</picture>`
  ].join('\n');
}

function buildReadme(config) {
  const shortName = config.shortName || config.username || 'Profile';
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const projectPair = (startIdx) => {
    const pair = projects.slice(startIdx, startIdx + 2);
    if (pair.length === 0) return '';
    const items = pair.map((proj, offset) => {
      const idx = startIdx + offset + 1;
      const pic = pictureTag(`project-${idx}`, `${proj.name} project card`, '49%').replace(/\n/g, '');
      return `<a href="${escapeXml(proj.url)}">${pic}</a>`;
    });
    return `<p align="center">\n${items.join('\n')}\n</p>`;
  };

  const linkRow = links
    .map((lnk, i) => {
      const pic = pictureTag(`link-${i + 1}`, `${lnk.label}: ${lnk.handle}`, '23%').replace(/\n/g, '');
      return `<a href="${escapeXml(lnk.url)}">${pic}</a>`;
    })
    .join('\n');

  return [
    `<p align="center">`,
    pictureTag('header', `${shortName} — ${config.role || 'Developer'} profile header`, '100%'),
    `</p>`,
    ``,
    `<p align="center">`,
    pictureTag('about', 'About me git log', '100%'),
    `</p>`,
    ``,
    `<p align="center">`,
    pictureTag('stack', 'Tech stack grid', '100%'),
    `</p>`,
    ``,
    `<p align="center">`,
    pictureTag('stats', 'GitHub stats towers', '49%').replace(/\n/g, ''),
    pictureTag('languages', 'Top languages 10x10 grid', '49%').replace(/\n/g, ''),
    `</p>`,
    ``,
    `<p align="center">`,
    pictureTag('streak', 'Contribution streak and calendar', '100%'),
    `</p>`,
    ``,
    `<p align="center">`,
    pictureTag('projects-heading', 'Projects section header', '100%'),
    `</p>`,
    ``,
    projectPair(0),
    ``,
    projectPair(2),
    ``,
    `<p align="center">`,
    linkRow,
    `</p>`,
    ``,
    `<p align="center">`,
    pictureTag('footer', 'git push origin main — Everything up-to-date', '100%'),
    `</p>`,
    ``
  ].join('\n');
}

async function main() {
  const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
  const avatarPath = path.resolve(rootDir, config.avatar || 'profile/avatar.jpg');
  const useSimplePhoto = config.photoMode !== 'pixel';
  const portraitGrids = useSimplePhoto ? null : await buildPortraitGrid(avatarPath, config.avatarCrop || null);
  const photoDataUri = useSimplePhoto ? await buildSimplePhotoDataUri(avatarPath) : null;
  const data = await loadGithubData(dataPath);
  const streaks = computeStreaks(data.contributionCalendar);

  await fs.mkdir(cardsDir, { recursive: true });

  const jobs = [];
  for (const mode of ['light', 'dark']) {
    const theme = THEMES[mode];
    const write = async (fileBase, promise) => {
      const svg = await promise;
      await fs.writeFile(path.join(cardsDir, `${fileBase}-${mode}.svg`), svg, 'utf8');
    };

    jobs.push(write('header', renderHeaderCard({
      fontsDir,
      theme,
      config,
      portraitGrid: portraitGrids?.[mode],
      photoDataUri
    })));
    jobs.push(write('about', renderAboutCard({ fontsDir, theme, config })));
    jobs.push(write('stack', renderStackCard({ fontsDir, theme, config })));
    jobs.push(write('stats', renderStatsCard({ fontsDir, theme, data })));
    jobs.push(write('languages', renderLanguagesCard({ fontsDir, theme, data })));
    jobs.push(write('streak', renderStreakCard({ fontsDir, theme, data, streaks })));
    jobs.push(write('projects-heading', renderProjectsHeadingCard({ fontsDir, theme, count: (config.projects || []).length })));

    (config.projects || []).slice(0, 4).forEach((project, index) => {
      jobs.push(write(`project-${index + 1}`, renderProjectCard({ fontsDir, theme, project, index })));
    });

    (config.links || []).slice(0, 4).forEach((link, index) => {
      jobs.push(write(`link-${index + 1}`, renderLinkCard({ fontsDir, theme, link, index })));
    });

    jobs.push(write('footer', renderFooterCard({ fontsDir, theme })));
  }

  await Promise.all(jobs);
  await fs.writeFile(path.join(rootDir, 'README.md'), buildReadme(config), 'utf8');
  await fs.writeFile(path.join(rootDir, 'index.html'), buildShowcaseHtml(config, './profile/cards'), 'utf8');

  console.log(`Rendered ${jobs.length} SVG cards (${data.isSampleData ? 'sample data' : 'live GitHub data'}), README.md, and index.html`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
