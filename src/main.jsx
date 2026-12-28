import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import './styles/index.css';
import App, { preloadPage } from './App.jsx';
import { preloadStoredLanguage } from './i18n/LanguageContext';
import { readPageSnapshot } from './lib/snapshot';

const root = document.getElementById('root');
const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

const path = window.location.pathname.replace(/(.)\/+$/, '$1');
const isPrerendered = root.dataset.path === path;
if (isPrerendered) readPageSnapshot();

Promise.all([preloadStoredLanguage(), isPrerendered && preloadPage(path)]).then(([lang]) => {
  if (isPrerendered && lang === 'fr') {
    hydrateRoot(root, app);
    return;
  }
  // Rendered from scratch (prerendered pages only exist in French, and 404.html
  // answers for any address): its SEO tags would duplicate those of <Seo>.
  if (root.dataset.path) {
    document.head
      .querySelectorAll('title, link[rel="canonical"], meta:is([name="description"], [name="robots"], [name^="twitter:"], [property^="og:"])')
      .forEach((el) => el.remove());
  }
  createRoot(root).render(app);
});
