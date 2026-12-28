/**
 * Écrit le HTML complet des pages publiques dans dist/ (dernière étape de
 * `npm run build`), avec le contenu Supabase du moment.
 *
 *   dist/index.html, dist/agence/index.html…   pages servies telles quelles
 *   dist/prerender/blog/<slug>.html            articles et solutions, servis par
 *   dist/prerender/solutions/<slug>.html       edge/core.js s'ils sont à jour
 *   dist/404.html                              page introuvable
 *   dist/app.html                              coquille vide (admin, nouvelles pages)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, process.argv[2] || 'dist');
const server = path.join(root, 'node_modules/.prerender/entry-server.js');

const PAGES = [
  '/', '/solutions', '/agence', '/projets', '/comment-nous-travaillons', '/blog', '/contact',
  '/mentions-legales', '/politique-confidentialite', '/cgv',
];

const { loadSnapshot, render } = await import(pathToFileURL(server));
const manifestFile = path.join(dist, '.vite/manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
const shell = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');

const readStyles = (file) => fs.readFileSync(path.join(dist, file), 'utf8').trim();

const styleTag = (file) => `<style>${fs.readFileSync(path.join(dist, file), 'utf8').trim()}</style>`;

/**
 * La coquille avec ses styles directement dans la page (~12 Ko compressés) :
 * plus aucun fichier à attendre avant l'affichage. Ses scripts sont retirés,
 * `startScript` les lance juste après.
 */
const entry = shell.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/)[1];
const entryPreloads = [...shell.matchAll(/<link rel="modulepreload" crossorigin href="([^"]+)">/g)].map((m) => m[1]);
const pageShell = shell
  .replace(/<link rel="stylesheet" crossorigin href="\/([^"]+)">/g, (_, file) => styleTag(file))
  .replace(/^.*<(?:link rel="modulepreload"|script type="module").*\n/gm, '');

/**
 * La page est lisible sans JavaScript : on l'affiche d'abord, pour que textes,
 * polices et images n'attendent pas derrière les scripts. Le délai évite qu'une
 * image très lente ne retarde le menu, les formulaires, etc.
 */
const startScript = (preloads) => `<script>
      (function () {
        var started = false;
        function start() {
          if (started) return;
          started = true;
          ${JSON.stringify([...entryPreloads, ...preloads])}.forEach(function (href) {
            var link = document.createElement('link');
            link.rel = 'modulepreload';
            link.crossOrigin = '';
            link.href = href;
            document.head.appendChild(link);
          });
          var script = document.createElement('script');
          script.type = 'module';
          script.crossOrigin = '';
          script.src = '${entry}';
          document.head.appendChild(script);
        }
        addEventListener('load', function () { setTimeout(start); });
        setTimeout(start, 2500);
      })();
    </script>`;

/** Styles et scripts propres à une page, absents de la coquille. */
function pageAssets(source) {
  const css = new Set();
  const js = new Set();
  const visit = (key) => {
    const chunk = manifest[key];
    if (!chunk || js.has(chunk.file)) return;
    js.add(chunk.file);
    chunk.css?.forEach((f) => css.add(f));
    chunk.imports?.forEach(visit);
  };
  if (!manifest[source]) throw new Error(`[prerender] ${source} absent du manifeste`);
  visit(source);
  const isNew = (f) => !shell.includes(`/${f}"`);
  return {
    css: [...css].filter(isNew).map(styleTag).join(''),
    js: [...js].filter(isNew).map((f) => `/${f}`),
  };
}

const { snapshot, versions, details } = await loadSnapshot();

async function write(url, file) {
  const { head, body, data, page } = await render(url, snapshot);
  const version = versions[url] ? `<meta name="kn-version" content="${versions[url]}">` : '';
  const assets = pageAssets(page);
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  const html = pageShell
    .replace(/^.*data-seo[^>]*>.*\n/gm, '')
    .replace('</head>', () => `  ${head}${version}\n    ${assets.css}\n  </head>`)
    .replace('<div id="root"></div>', () =>
      `<div id="root" data-path="${url}">${body}</div>\n    <script id="kn-data" type="application/json">${json}</script>\n    ${startScript(assets.js)}`
    );
  if (!body.includes('<h1') || !head.includes('<title>')) throw new Error(`[prerender] ${url} : page incomplète`);
  const target = path.join(dist, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, html);
}

fs.writeFileSync(path.join(dist, 'app.html'), shell);
for (const url of PAGES) await write(url, `${url === '/' ? '' : url}/index.html`);
for (const url of details) await write(url, url.startsWith('/projets/') ? `${url}/index.html` : `prerender${url}.html`);
await write('/404', '404.html');

// Sur Vercel, un fichier sitemap.xml passerait avant le sitemap en direct
// (api/seo.js), qui se rabat sur cette copie si Supabase ne répond pas.
if (process.env.VERCEL) fs.renameSync(path.join(dist, 'sitemap.xml'), path.join(dist, 'sitemap-static.xml'));

fs.rmSync(path.join(dist, '.vite'), { recursive: true });
console.log(`✓ ${PAGES.length + details.length + 1} pages pré-rendues`);
