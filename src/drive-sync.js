/**
 * Frontend Drive Sync Client
 * Communicates strictly with the backend `/api/drive/*` proxy so no Google Drive
 * credentials or secrets ever exist in or pass through the browser.
 */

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

export async function fetchDriveStatus() {
  try {
    const res = await fetch('/api/drive/status');
    if (!res.ok) return { configured: false, method: 'none' };
    return await res.json();
  } catch {
    return { configured: false, method: 'none' };
  }
}

export async function syncDriveItemViaApi(rawUrl, { force = false } = {}) {
  const res = await fetch('/api/drive/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: rawUrl, force }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Drive sync failed (HTTP ${res.status})`);
  }
  return data;
}
