// Rendu des pages publiques en HTML pendant le build (scripts/prerender.mjs).
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import App, { preloadPage } from './App.jsx';
import { setSnapshot } from './lib/snapshot';
import { publicSelect } from './lib/publicApi';
import { isSupabaseConfigured } from './lib/supabaseClient';
import { computeReadTime } from './lib/articleMeta';
import { articles as localArticles } from './data/blog';
import { articleContent } from './data/blogContent';
import { projects as localProjects } from './data/projects';
import { services as localServices } from './data/services';
import { HOME_ARTICLES } from './hooks/useContent';

const TABLES = ['services', 'team_members', 'projects', 'partners', 'hero_images', 'testimonials', 'faqs'];

/** Contenu Supabase du moment. Une table vide ou en erreur = contenu local. */
export async function loadSnapshot() {
  const snapshot = {};
  const versions = {};
  if (isSupabaseConfigured) {
    const load = async (table, params) => {
      try {
        return await publicSelect(table, params);
      } catch (error) {
        console.warn(`[prerender] « ${table} » illisible, contenu local utilisé : ${error.message}`);
        return [];
      }
    };
    await Promise.all([
      ...TABLES.map(async (table) => {
        const rows = (await load(table, { order: 'sort_order.asc' })).filter((r) => r.is_active !== false);
        if (rows.length) snapshot[table] = rows;
      }),
      load('site_settings', { select: 'key,value' }).then((rows) => {
        if (rows.length) snapshot.site_settings = rows;
      }),
      load('articles', { status: 'eq.published', order: 'published_at.desc' }).then((rows) => {
        const live = rows.filter((r) => !r.published_at || new Date(r.published_at) <= new Date());
        if (!live.length) return;
        snapshot.articles = live.map(({ content_md, ...r }) => ({ ...r, read_time: r.read_time || computeReadTime({ content_md }) }));
        snapshot[`articles:${HOME_ARTICLES}`] = snapshot.articles.slice(0, HOME_ARTICLES);
        live.forEach((row) => {
          snapshot[`article:${row.slug}`] = { row };
          versions[`/blog/${row.slug}`] = row.updated_at;
        });
      }),
    ]);
    snapshot.services?.forEach((s) => {
      versions[`/solutions/${s.slug}`] = s.updated_at;
    });
  }
  if (!snapshot.articles) {
    Object.entries(articleContent).forEach(([slug, content]) => {
      snapshot[`article:${slug}`] = { content };
    });
  }
  const slugs = (rows) => rows.map((r) => r.slug).filter(Boolean);
  const details = [
    ...slugs(snapshot.services || localServices).map((s) => `/solutions/${s}`),
    ...slugs(snapshot.projects || localProjects).map((s) => `/projets/${s}`),
    ...slugs(snapshot.articles || localArticles).map((s) => `/blog/${s}`),
  ];
  return { snapshot, versions, details };
}

/** @returns {{ head: string, body: string, data: object, page: string }} */
export async function render(path, snapshot) {
  const used = new Set();
  setSnapshot(snapshot, used);
  const page = await preloadPage(path);
  const html = renderToString(<App Router={StaticRouter} routerProps={{ location: path }} />);
  // React place les balises destinées au <head> au début du HTML
  const head = html.match(/^(?:<title[^>]*>[^<]*<\/title>|<(?:meta|link)\b[^>]*>)*/)[0];
  return {
    head,
    body: html.slice(head.length),
    data: Object.fromEntries([...used].map((key) => [key, snapshot[key]])),
    page,
  };
}
