import { defineConfig, loadEnv } from 'vite';
import { handleDriveApiRequest } from './server/drive-api.mjs';

function driveApiPlugin(env) {
  const middleware = async (req, res, next) => {
    if (req.url && req.url.startsWith('/api/drive/')) {
      const handled = await handleDriveApiRequest(req, res, env);
      if (handled !== false) return;
    }
    next();
  };

  return {
    name: 'vault-drive-api',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig(({ mode }) => {
  // Load ALL .env variables strictly in Node (only VITE_* are exposed to client)
  const env = loadEnv(mode, process.cwd(), '');
  const port = Number(env.PORT || 4173);

  return {
    plugins: [driveApiPlugin(env)],
    server: {
      port,
      strictPort: true,
    },
    preview: {
      port,
      strictPort: true,
    },
  };
});
