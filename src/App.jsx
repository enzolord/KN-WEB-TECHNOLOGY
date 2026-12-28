import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, matchPath, useLocation } from 'react-router-dom';

import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './i18n/LanguageContext';
import { CurrencyProvider } from './context/CurrencyContext';
import { useLanguage } from './i18n/LanguageContext';
import { trackPageView } from './lib/analytics';

import Layout from './components/Layout';
// Public pages, by route. Each one is its own chunk.
const PAGES = [
  ['/', 'src/pages/Home.jsx', () => import('./pages/Home')],
  ['/solutions', 'src/pages/Solutions.jsx', () => import('./pages/Solutions')],
  ['/solutions/:slug', 'src/pages/ServiceDetail.jsx', () => import('./pages/ServiceDetail')],
  ['/agence', 'src/pages/Agence.jsx', () => import('./pages/Agence')],
  ['/projets', 'src/pages/Projets.jsx', () => import('./pages/Projets')],
  ['/projets/:slug', 'src/pages/ProjectDetail.jsx', () => import('./pages/ProjectDetail')],
  ['/comment-nous-travaillons', 'src/pages/Process.jsx', () => import('./pages/Process')],
  ['/blog', 'src/pages/Blog.jsx', () => import('./pages/Blog')],
  ['/blog/:slug', 'src/pages/BlogArticle.jsx', () => import('./pages/BlogArticle')],
  ['/contact', 'src/pages/Contact.jsx', () => import('./pages/Contact')],
  ['/mentions-legales', 'src/pages/legal/MentionsLegales.jsx', () => import('./pages/legal/MentionsLegales')],
  ['/politique-confidentialite', 'src/pages/legal/Confidentialite.jsx', () => import('./pages/legal/Confidentialite')],
  ['/cgv', 'src/pages/legal/Cgv.jsx', () => import('./pages/legal/Cgv')],
  ['*', 'src/pages/NotFound.jsx', () => import('./pages/NotFound')],
].map(([path, source, load]) => ({ path, source, ...lazyPage(load) }));

// Like React.lazy, except that a page already preloaded renders at once. A
// prerendered page needs that: its HTML must match the very first render.
function lazyPage(load) {
  let Loaded = null;
  const preload = () =>
    load().then((module) => {
      Loaded = module.default;
      return module;
    });
  const Lazy = lazy(preload);
  function Page() {
    const [Component] = useState(() => Loaded || Lazy);
    return <Component />;
  }
  return { Page, preload };
}

/** Downloads the page of a URL. Returns its source file. */
export async function preloadPage(pathname) {
  const page = PAGES.find(({ path }) => matchPath(path, pathname));
  await page.preload();
  return page.source;
}

// The whole /admin dashboard is code-split into its own chunk so public
// visitors never download it — only someone who navigates to /admin does.
const AdminLayout = lazy(() => import('./admin/AdminLayout'));
const AdminLogin = lazy(() => import('./admin/Login'));
const AdminSetup = lazy(() => import('./admin/Setup'));
const ProtectedRoute = lazy(() => import('./admin/ProtectedRoute'));
const Dashboard = lazy(() => import('./admin/Dashboard'));
const BlogManager = lazy(() => import('./admin/pages/BlogManager'));
const BlogEditor = lazy(() => import('./admin/pages/BlogEditor'));
const ServicesManager = lazy(() => import('./admin/pages/ServicesManager'));
const TeamManager = lazy(() => import('./admin/pages/TeamManager'));
const ProjectsManager = lazy(() => import('./admin/pages/ProjectsManager'));
const BannersManager = lazy(() => import('./admin/pages/BannersManager'));
const AnnouncementsManager = lazy(() => import('./admin/pages/AnnouncementsManager'));
const FaqManager = lazy(() => import('./admin/pages/FaqManager'));
const MessagesInbox = lazy(() => import('./admin/pages/MessagesInbox'));
const SettingsPage = lazy(() => import('./admin/pages/SettingsPage'));
const PartnersManager = lazy(() => import('./admin/pages/PartnersManager'));
const HeroImagesManager = lazy(() => import('./admin/pages/HeroImagesManager'));
const TestimonialsManager = lazy(() => import('./admin/pages/TestimonialsManager'));
const AnalyticsPage = lazy(() => import('./admin/pages/AnalyticsPage'));
const SubscribersPage = lazy(() => import('./admin/pages/SubscribersPage'));
const MediaLibrary = lazy(() => import('./admin/pages/MediaLibrary'));
const BackupPage = lazy(() => import('./admin/pages/BackupPage'));

function AdminSplash() {
  return (
    <div className="admin-splash">
      <div className="admin-spinner" />
    </div>
  );
}

function PageViewTracker() {
  const { pathname } = useLocation();
  const { lang } = useLanguage();
  useEffect(() => {
    // Laisse le temps à la page (et à son <title>) de se charger.
    const t = setTimeout(() => trackPageView(pathname, lang), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  return null;
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
      return undefined;
    }
    // Anchors (/#contact, /agence#vision — also reached from old .html URLs):
    // pages are lazy-loaded, so retry briefly until the target exists.
    const id = decodeURIComponent(hash.slice(1));
    let tries = 0;
    const timer = setInterval(() => {
      const el = document.getElementById(id);
      if (el || ++tries > 30) {
        clearInterval(timer);
        if (el) el.scrollIntoView({ block: 'start' });
      }
    }, 100);
    return () => clearInterval(timer);
  }, [pathname, hash]);
  return null;
}

function Admin(Component) {
  return (
    <Suspense fallback={<AdminSplash />}>
      <Component />
    </Suspense>
  );
}

/** `Router` is only replaced for prerendering (src/entry-server.jsx). */
export default function App({ Router = BrowserRouter, routerProps }) {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <CurrencyProvider>
        <AuthProvider>
          <Router {...routerProps}>
            <ScrollToTop />
            <PageViewTracker />
            <Routes>
              {/* Public site */}
              <Route element={<Layout />}>
                {PAGES.map(({ path, Page }) => (
                  <Route key={path} path={path} element={<Page />} />
                ))}
              </Route>

              {/* Admin dashboard (lazy-loaded, protected) */}
              <Route path="/admin/login" element={Admin(AdminLogin)} />
              <Route path="/admin/setup" element={Admin(AdminSetup)} />
              <Route
                path="/admin"
                element={
                  <Suspense fallback={<AdminSplash />}>
                    <ProtectedRoute>
                      <AdminLayout />
                    </ProtectedRoute>
                  </Suspense>
                }
              >
                <Route index element={Admin(Dashboard)} />
                <Route path="blog" element={Admin(BlogManager)} />
                <Route path="blog/new" element={Admin(BlogEditor)} />
                <Route path="blog/:id" element={Admin(BlogEditor)} />
                <Route path="services" element={Admin(ServicesManager)} />
                <Route path="team" element={Admin(TeamManager)} />
                <Route path="projects" element={Admin(ProjectsManager)} />
                <Route path="banners" element={Admin(BannersManager)} />
                <Route path="announcements" element={Admin(AnnouncementsManager)} />
                <Route path="faq" element={Admin(FaqManager)} />
                <Route path="messages" element={Admin(MessagesInbox)} />
                <Route path="partners" element={Admin(PartnersManager)} />
                <Route path="hero-images" element={Admin(HeroImagesManager)} />
                <Route path="testimonials" element={Admin(TestimonialsManager)} />
                <Route path="settings" element={Admin(SettingsPage)} />
                <Route path="analytics" element={Admin(AnalyticsPage)} />
                <Route path="subscribers" element={Admin(SubscribersPage)} />
                <Route path="media" element={Admin(MediaLibrary)} />
                <Route path="backup" element={Admin(BackupPage)} />
              </Route>
            </Routes>
          </Router>
        </AuthProvider>
        </CurrencyProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
