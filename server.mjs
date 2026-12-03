/**
 * Standalone production server for Vault.
 * Serves the built static `dist/` bundle and `/api/drive/*` endpoints
 * using server-only credentials from `.env`.
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { handleDriveApiRequest } from './server/drive-api.mjs';

const ROOT_DIR = process.cwd();
const ENV_PATH = path.join(ROOT_DIR, '.env');
if (fs.existsSync(ENV_PATH) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(ENV_PATH);
}

const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT || 4173);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const server = http.createServer(async (req, res) => {
  const reqPath = (req.url || '/').split('?')[0];

  if (reqPath.startsWith('/api/drive/')) {
    const handled = await handleDriveApiRequest(req, res, process.env);
    if (handled !== false) return;
  }

  let filePath = path.join(DIST_DIR, reqPath === '/' ? 'index.html' : reqPath);
  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.statusCode = 404;
      res.end('Not Found — run `npm run build` first.');
      return;
    }
    const ext = path.extname(filePath);
    res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log(`Vault production server listening on http://localhost:${PORT}`);
});
