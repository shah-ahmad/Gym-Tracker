import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// Frontend source lives in src/ (the Vite root):
//   src/pages       one HTML file per page
//   src/components  reusable UI pieces
//   src/services    data, storage, and backend API helpers
//   src/shared      shared styles used by every page
const pages = [
  'index',
  'gym-sessions',
  'workouts',
  'exercises',
  'water',
  'weight',
  'statistics',
  'history',
  'goals',
  'profile',
  'settings',
  'register',
  'login',
  'workout-form',
  'workout-detail',
];

const fromRoot = (path) => fileURLToPath(new URL(path, import.meta.url));

// Send "/" to the dashboard so `npm run dev` and `npm run preview` open on a page.
const redirectHome = (req, res, next) => {
  if (req.url === '/' || req.url === '/index.html') {
    res.statusCode = 302;
    res.setHeader('Location', '/pages/index.html');
    res.end();
    return;
  }
  next();
};

export default defineConfig({
  root: fromRoot('./src'),
  // Read .env / .env.local (e.g. VITE_API_URL) from the project root, not src/.
  envDir: fromRoot('./'),
  publicDir: false,
  plugins: [
    {
      name: 'redirect-home',
      configureServer(server) { server.middlewares.use(redirectHome); },
      configurePreviewServer(server) { server.middlewares.use(redirectHome); },
    },
  ],
  build: {
    outDir: fromRoot('./dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: Object.fromEntries(pages.map((name) => [name, fromRoot(`./src/pages/${name}.html`)])),
    },
  },
});
