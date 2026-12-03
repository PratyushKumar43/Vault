/**
 * Server-side Google Drive API v3 Integration (Service Account)
 * Reads credentials strictly from server-side environment variables (.env)
 * so secrets are never exposed to or bundled in the frontend.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
const CACHE_TTL_MS = 60 * 1000;

let cachedToken = null; // { accessToken, expiresAt, email }
const folderResultCache = new Map(); // driveId -> { expiresAt, data }

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function formatBytes(bytes) {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return '';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / 1024 ** idx;
  return `${val >= 100 || idx === 0 ? Math.round(val) : val.toFixed(val % 1 === 0 ? 0 : 1)} ${units[idx]}`;
}

export function extractDriveId(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const url = new URL(rawUrl);
    if (!url.hostname.includes('drive.google.com') && !url.hostname.includes('docs.google.com')) {
      return null;
    }
    const folderMatch = url.pathname.match(/\/folders\/([a-zA-Z0-9_-]+)/);
    if (folderMatch) return folderMatch[1];

    const fileMatch = url.pathname.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (fileMatch) return fileMatch[1];

    const idParam = url.searchParams.get('id');
    if (idParam) return idParam;
  } catch {
    return null;
  }
  return null;
}

function mimeTypeToVaultType(mimeType) {
  if (!mimeType) return 'link';
  if (mimeType === 'application/vnd.google-apps.folder') return 'drive-folder';
  if (mimeType === 'application/vnd.google-apps.document') return 'document';
  if (mimeType === 'application/vnd.google-apps.spreadsheet') return 'spreadsheet';
  if (mimeType === 'application/vnd.google-apps.presentation') return 'slides';
  if (mimeType === 'application/pdf') return 'pdf';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType.startsWith('image/')) return 'image';
  if (
    mimeType.includes('zip') ||
    mimeType.includes('rar') ||
    mimeType.includes('7z') ||
    mimeType.includes('tar') ||
    mimeType.includes('compressed')
  ) {
    return 'archive';
  }
  return 'link';
}

export function resolveServiceAccountCreds(env = process.env) {
  const jsonPath = (env.GOOGLE_SERVICE_ACCOUNT_JSON || '').trim();
  if (jsonPath) {
    const absPath = path.isAbsolute(jsonPath) ? jsonPath : path.resolve(process.cwd(), jsonPath);
    if (fs.existsSync(absPath)) {
      const parsed = JSON.parse(fs.readFileSync(absPath, 'utf8'));
      if (parsed.client_email && parsed.private_key) {
        return {
          clientEmail: String(parsed.client_email).trim(),
          privateKey: String(parsed.private_key).replace(/\\n/g, '\n'),
        };
      }
    }
  }

  const clientEmail = (env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '').trim();
  const privateKey = (env.GOOGLE_PRIVATE_KEY || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\\n/g, '\n');

  if (clientEmail && privateKey) {
    return { clientEmail, privateKey };
  }
  return null;
}

export function getServerAuthStatus(env = process.env) {
  try {
    const creds = resolveServiceAccountCreds(env);
    if (creds) {
      return { configured: true, method: 'service_account' };
    }
  } catch (err) {
    return { configured: false, method: 'error', error: err.message };
  }
  return { configured: false, method: 'none' };
}

async function getServiceAccountAccessToken(env = process.env) {
  const creds = resolveServiceAccountCreds(env);
  if (!creds) {
    throw new Error(
      'Google Drive Service Account is not configured in server .env (GOOGLE_SERVICE_ACCOUNT_EMAIL & GOOGLE_PRIVATE_KEY, or GOOGLE_SERVICE_ACCOUNT_JSON).'
    );
  }

  if (
    cachedToken &&
    cachedToken.email === creds.clientEmail &&
    Date.now() < cachedToken.expiresAt - 60_000
  ) {
    return cachedToken.accessToken;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: creds.clientEmail,
      scope: DRIVE_SCOPE,
      aud: TOKEN_URL,
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );

  const signingInput = `${header}.${payload}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(creds.privateKey));
  const jwt = `${signingInput}.${signature}`;

  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion: jwt,
  });

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || `OAuth token error (${res.status})`);
  }

  const expiresInMs = Number(data.expires_in || 3600) * 1000;
  cachedToken = {
    accessToken: data.access_token,
    expiresAt: Date.now() + expiresInMs,
    email: creds.clientEmail,
  };
  return cachedToken.accessToken;
}

async function driveFetch(pathWithQuery, accessToken) {
  const res = await fetch(`${DRIVE_API_BASE}${pathWithQuery}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    let msg = `Drive API HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) msg = errBody.error.message;
    } catch {
      // ignore parse failure
    }
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

async function listFolderChildren(folderId, accessToken) {
  const files = [];
  let pageToken = null;

  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false`,
      fields: 'nextPageToken,files(id,name,mimeType,size,modifiedTime,webViewLink)',
      pageSize: '1000',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });
    if (pageToken) params.set('pageToken', pageToken);

    const data = await driveFetch(`?${params.toString()}`, accessToken);
    if (Array.isArray(data.files)) {
      files.push(...data.files);
    }
    pageToken = data.nextPageToken || null;
  } while (pageToken);

  return files;
}

export async function syncDriveFolderOnServer(rawUrl, env = process.env, options = {}) {
  const fileId = extractDriveId(rawUrl);
  if (!fileId) {
    const err = new Error('Not a recognized Google Drive URL.');
    err.status = 400;
    throw err;
  }

  if (!options.force) {
    const cached = folderResultCache.get(fileId);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data;
    }
  }

  const accessToken = await getServiceAccountAccessToken(env);
  const metaParams = new URLSearchParams({
    fields: 'id,name,mimeType,size,modifiedTime,webViewLink',
    supportsAllDrives: 'true',
  });
  const rootMeta = await driveFetch(`/${encodeURIComponent(fileId)}?${metaParams.toString()}`, accessToken);

  const isFolder = rootMeta.mimeType === 'application/vnd.google-apps.folder';
  if (!isFolder) {
    const sizeBytes = rootMeta.size !== undefined ? Number(rootMeta.size) : null;
    const singleResult = {
      driveId: rootMeta.id,
      driveName: rootMeta.name,
      mimeType: rootMeta.mimeType,
      detectedType: mimeTypeToVaultType(rootMeta.mimeType),
      sizeBytes,
      size: sizeBytes !== null ? formatBytes(sizeBytes) : '',
      fileCount: 1,
      subfolderCount: 0,
      driveModifiedTime: rootMeta.modifiedTime || null,
      driveSyncedAt: Date.now(),
      childrenPreview: [],
    };
    folderResultCache.set(fileId, { expiresAt: Date.now() + CACHE_TTL_MS, data: singleResult });
    return singleResult;
  }

  let totalBytes = 0;
  let fileCount = 0;
  let subfolderCount = 0;
  let latestModified = rootMeta.modifiedTime || null;
  let directChildren = [];

  const visited = new Set([rootMeta.id]);
  const queue = [rootMeta.id];
  const CONCURRENCY = 4;

  while (queue.length > 0) {
    const batch = queue.splice(0, CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (currentId) => ({
        currentId,
        children: await listFolderChildren(currentId, accessToken),
      }))
    );

    for (const { currentId, children } of results) {
      if (currentId === rootMeta.id) {
        directChildren = children;
      }
      for (const child of children) {
        if (child.modifiedTime && (!latestModified || child.modifiedTime > latestModified)) {
          latestModified = child.modifiedTime;
        }
        if (child.mimeType === 'application/vnd.google-apps.folder') {
          subfolderCount += 1;
          if (!visited.has(child.id)) {
            visited.add(child.id);
            queue.push(child.id);
          }
        } else {
          fileCount += 1;
          if (child.size !== undefined) {
            totalBytes += Number(child.size) || 0;
          }
        }
      }
    }
  }

  const folderResult = {
    driveId: rootMeta.id,
    driveName: rootMeta.name,
    mimeType: rootMeta.mimeType,
    detectedType: 'drive-folder',
    sizeBytes: totalBytes,
    size: formatBytes(totalBytes),
    fileCount,
    subfolderCount,
    driveModifiedTime: latestModified,
    driveSyncedAt: Date.now(),
    childrenPreview: directChildren.slice(0, 100).map((c) => ({
      id: c.id,
      name: c.name,
      mimeType: c.mimeType,
      type: mimeTypeToVaultType(c.mimeType),
      sizeBytes: c.size !== undefined ? Number(c.size) : null,
      size: c.size !== undefined ? formatBytes(Number(c.size)) : '',
      url: c.webViewLink || `https://drive.google.com/open?id=${c.id}`,
    })),
  };

  folderResultCache.set(fileId, { expiresAt: Date.now() + CACHE_TTL_MS, data: folderResult });
  return folderResult;
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 64) {
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

export async function handleDriveApiRequest(req, res, env = process.env) {
  const url = new URL(req.url, 'http://localhost');

  if (req.method === 'GET' && url.pathname === '/api/drive/status') {
    return sendJson(res, 200, getServerAuthStatus(env));
  }

  if (req.method === 'POST' && url.pathname === '/api/drive/sync') {
    try {
      const body = await readJsonBody(req);
      if (!body.url) {
        return sendJson(res, 400, { error: 'Missing "url" field in request body.' });
      }
      const data = await syncDriveFolderOnServer(body.url, env, {
        force: Boolean(body.force),
      });
      return sendJson(res, 200, data);
    } catch (err) {
      const status = err.status || (err.message?.includes('not configured') ? 503 : 500);
      return sendJson(res, status, { error: err.message || 'Drive sync failed' });
    }
  }

  return false;
}
