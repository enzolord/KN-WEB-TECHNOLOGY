import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The homepage's main image is only known once React has run. This starts its
// download right away — on the homepage only, since every route shares index.html.
const HERO_IMAGE = 'src/assets/images/projets/poussin-sarl.webp'; // first entry of src/data/heroImages.js
function preloadHeroImage() {
  return {
    name: 'preload-hero-image',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const asset = Object.values(bundle).find((f) => f.originalFileNames?.includes(HERO_IMAGE));
        if (!asset) throw new Error(`[preload-hero-image] ${HERO_IMAGE} introuvable`);
        const code =
          "if(location.pathname==='/'){var l=document.createElement('link');l.rel='preload';l.as='image';" +
          `l.fetchPriority='high';l.href='/${asset.fileName}';document.head.appendChild(l)}`;
        return [{ tag: 'script', children: code, injectTo: 'head-prepend' }];
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), preloadHeroImage()],
  build: {
    chunkSizeWarningLimit: 350,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('framer-motion') || id.includes('motion-dom') || id.includes('motion-utils')) return 'vendor-motion';
          if (id.includes('@supabase')) return 'vendor-supabase';
          if (id.includes('react-router') || id.includes('@remix-run')) return 'vendor-router';
          if (id.includes('react-icons')) return 'vendor-icons';
          if (id.includes('marked')) return 'vendor-marked';
          if (id.includes('react-dom') || id.includes('node_modules/react/') || id.includes('scheduler') || id.includes('react-helmet')) return 'vendor-react';
        },
      },
    },
  },
});
