import { defineConfig, loadEnv } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '');
  const devAppUrl = (env.DEV_APP_URL || '').trim().replace(/\/+$/, '');

  return {
    base: './',
    plugins: [
      svelte(),
      {
        name: 'production-docs-placeholder',
        closeBundle() {
          if (mode !== 'production') return;
          const distDocs = path.resolve(__dirname, 'dist/docs');
          const placeholderSrc = path.resolve(__dirname, 'src/docs-placeholder.html');
          fs.rmSync(distDocs, { recursive: true, force: true });
          fs.mkdirSync(distDocs, { recursive: true });
          fs.copyFileSync(placeholderSrc, path.join(distDocs, 'index.html'));

          if (devAppUrl) {
            const cfgPath = path.resolve(__dirname, 'dist/staticwebapp.config.json');
            if (fs.existsSync(cfgPath)) {
              const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
              cfg.routes = [
                { route: '/dev/docs', redirect: `${devAppUrl}/docs/`, statusCode: 302 },
                { route: '/dev/docs/*', redirect: `${devAppUrl}/docs/`, statusCode: 302 },
                { route: '/dev', redirect: `${devAppUrl}/`, statusCode: 302 },
                { route: '/dev/*', redirect: `${devAppUrl}/`, statusCode: 302 },
                ...(cfg.routes || [])
              ];
              const exclude = new Set(cfg.navigationFallback?.exclude || []);
              exclude.add('/dev');
              exclude.add('/dev/*');
              if (cfg.navigationFallback) {
                cfg.navigationFallback.exclude = Array.from(exclude);
              }
              fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
            }
          }
        }
      }
    ],
    server: {
      port: 5173
    },
    resolve: {
      conditions: ['browser', 'module', 'import', 'default']
    }
  };
});
