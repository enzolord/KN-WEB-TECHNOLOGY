import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/**
 * react-icons/fa6 is a single file, so its icons all end up in one chunk. The
 * admin gets its own copy: visitors no longer download the dashboard's icons.
 */
function separateAdminIcons() {
  return {
    name: 'separate-admin-icons',
    apply: 'build',
    enforce: 'pre',
    async resolveId(source, importer) {
      if (source !== 'react-icons/fa6' || !importer?.includes('/src/admin/')) return null;
      const icons = await this.resolve(source, importer, { skipSelf: true });
      return icons && !icons.external ? { ...icons, id: `${icons.id}?admin` } : icons;
    },
  };
}

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [separateAdminIcons(), react()],
  build: {
    chunkSizeWarningLimit: 350,
    // Read, then removed, by scripts/prerender.mjs
    manifest: !isSsrBuild,
    copyPublicDir: !isSsrBuild,
    rollupOptions: isSsrBuild
      ? {}
      : {
          output: {
            manualChunks(id) {
              if (!id.includes('node_modules')) return;
              if (id.includes('@supabase')) return 'vendor-supabase';
              if (id.includes('react-router') || id.includes('@remix-run')) return 'vendor-router';
              if (id.includes('react-icons')) return id.includes('?admin') ? 'vendor-icons-admin' : 'vendor-icons';
              if (id.includes('marked')) return 'vendor-marked';
              if (id.includes('react-dom') || id.includes('node_modules/react/') || id.includes('scheduler')) return 'vendor-react';
            },
          },
        },
  },
}));
