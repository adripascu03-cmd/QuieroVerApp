import { defineConfig, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';
import pkg from './package.json' with { type: 'json' };

// Dos formas de construir la app:
//  - `npm run build`          → la app real (PWA instalable, con service worker).
//  - `npm run build:preview`  → un único HTML con datos de ejemplo, para enseñarla sin desplegar.
export default defineConfig(({ mode }) => {
  const isPreview = mode === 'preview';
  const plugins: PluginOption[] = [react(), tailwindcss()];

  if (isPreview) {
    plugins.push(viteSingleFile());
  } else {
    plugins.push(
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png'],
        manifest: {
          name: 'Hucha',
          short_name: 'Hucha',
          description: 'Tus gastos, ordenados y a la vista.',
          lang: 'es',
          start_url: '/',
          display: 'standalone',
          background_color: '#f2f3f5',
          theme_color: '#f2f3f5',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          navigateFallbackDenylist: [/^\/api\//],
        },
      }),
    );
  }

  return {
    plugins,
    define: { __PREVIEW__: JSON.stringify(isPreview), __APP_VERSION__: JSON.stringify(pkg.version) },
    build: {
      outDir: isPreview ? 'dist-preview' : 'dist',
      assetsInlineLimit: isPreview ? 100_000_000 : 4096,
      chunkSizeWarningLimit: 1500,
    },
    server: { proxy: { '/api': 'http://localhost:8787' } },
    test: { environment: 'node' },
  };
});
