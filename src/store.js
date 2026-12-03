/**
 * Vault Data Store
 * Pure static / browser localStorage store with default Google Drive hyperlinks
 * and JSON export/import backup support.
 */

import { detectFileType, normalizeSizeDisplay, parseSizeToBytes } from './icons.js';

const LS_ITEMS_KEY = 'vault_items_v1';
const LS_FOLDERS_KEY = 'vault_folders_v1';
const LS_SEEDED_KEY = 'vault_seeded_v1';

export const SEED_DRIVE_LINKS = [
  {
    id: 'drive-1',
    name: 'DRIVE1',
    url: 'https://drive.google.com/drive/folders/1f_HNM8Bz23j9esbc_GBXC1U2tRgxeC8h?usp=drive_link',
    type: 'drive-folder',
    folderId: null,
    size: '',
    sizeBytes: null,
    notes: 'Google Drive shared folder',
    starred: false,
    order: 1,
  },
  {
    id: 'drive-2',
    name: 'DRIVE2',
    url: 'https://drive.google.com/drive/folders/15_o8WudFeUzox4ojd0nQxssCScVqXdaz?usp=sharing',
    type: 'drive-folder',
    folderId: null,
    size: '',
    sizeBytes: null,
    notes: 'Google Drive shared folder',
    starred: false,
    order: 2,
  },
  {
    id: 'drive-3',
    name: 'DRIVE3',
    url: 'https://drive.google.com/drive/folders/15ojENU22TRK_HdyuU59W_tITigAQO2Dx?usp=drive_link',
    type: 'drive-folder',
    folderId: null,
    size: '',
    sizeBytes: null,
    notes: 'Google Drive shared folder',
    starred: false,
    order: 3,
  },
  {
    id: 'drive-4',
    name: 'DRIVE4',
    url: 'https://drive.google.com/drive/folders/19IJuu7HZYInbBSVsqOrmpbhCD3Wz-mbW?usp=drive_link',
    type: 'drive-folder',
    folderId: null,
    size: '',
    sizeBytes: null,
    notes: 'Google Drive shared folder',
    starred: false,
    order: 4,
  },
  {
    id: 'drive-5',
    name: 'DRIVE5',
    url: 'https://drive.google.com/drive/folders/1zf9nU6w-5vahEQHj1RBFQUx_sLpO9oTR?usp=drive_link',
    type: 'drive-folder',
    folderId: null,
    size: '',
    sizeBytes: null,
    notes: 'Google Drive shared folder',
    starred: false,
    order: 5,
  },
  {
    id: 'drive-6',
    name: 'DRIVE6',
    url: 'https://drive.google.com/drive/folders/125XdLXU8qWvCvg1JntSAXz9ZHgbVzLvU?usp=drive_link',
    type: 'drive-folder',
    folderId: null,
    size: '',
    sizeBytes: null,
    notes: 'Google Drive shared folder',
    starred: false,
    order: 6,
  },
  {
    id: 'drive-7',
    name: 'DRIVE7',
    url: 'https://drive.google.com/drive/folders/1LxhNw7M7dwJhDt9GGCRFRexceJ8rzsHa?usp=sharing',
    type: 'drive-folder',
    folderId: null,
    size: '',
    sizeBytes: null,
    notes: 'Google Drive shared folder',
    starred: false,
    order: 7,
  },
  {
    id: 'drive-8',
    name: 'DRIVE8',
    url: 'https://drive.google.com/drive/folders/1uTtzWA10AVnNGRLHpUetPy95VpOGbEsZ?usp=drive_link',
    type: 'drive-folder',
    folderId: null,
    size: '',
    sizeBytes: null,
    notes: 'Google Drive shared folder',
    starred: false,
    order: 8,
  },
  {
    id: 'drive-9',
    name: 'DRIVE9',
    url: 'https://drive.google.com/drive/folders/1HMAMc4HITg-E-0MJIZFBkum0l5iYqQs0?usp=sharing',
    type: 'drive-folder',
    folderId: null,
    size: '',
    sizeBytes: null,
    notes: 'Google Drive shared folder',
    starred: false,
    order: 9,
  },
  {
    id: 'drive-10',
    name: 'DRIVE10',
    url: 'https://drive.google.com/drive/folders/1SxNOkGzuBQ0Thz9Z8Zc169saEe-riHVh?usp=sharing',
    type: 'drive-folder',
    folderId: null,
    size: '',
    sizeBytes: null,
    notes: 'Google Drive shared folder',
    starred: false,
    order: 10,
  },
];

function createId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export class VaultStore {
  constructor() {
    this.items = [];
    this.folders = [];
    this.listeners = new Set();
  }

  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  emit() {
    const snapshot = {
      items: [...this.items],
      folders: [...this.folders],
    };
    this.listeners.forEach((cb) => cb(snapshot));
  }

  init() {
    this.loadLocal();
  }

  loadLocal() {
    const wasSeeded = localStorage.getItem(LS_SEEDED_KEY) === 'true';
    try {
      const rawItems = localStorage.getItem(LS_ITEMS_KEY);
      const rawFolders = localStorage.getItem(LS_FOLDERS_KEY);

      this.folders = rawFolders ? JSON.parse(rawFolders) : [];

      if (rawItems) {
        this.items = JSON.parse(rawItems);
      } else if (!wasSeeded) {
        const now = Date.now();
        this.items = SEED_DRIVE_LINKS.map((item, idx) => ({
          ...item,
          createdAt: now - (SEED_DRIVE_LINKS.length - idx) * 60000,
          updatedAt: now - (SEED_DRIVE_LINKS.length - idx) * 60000,
        }));
        localStorage.setItem(LS_SEEDED_KEY, 'true');
        this.saveLocal();
      } else {
        this.items = [];
      }
    } catch {
      this.folders = [];
      this.items = [];
    }

    this.emit();
  }

  saveLocal() {
    localStorage.setItem(LS_ITEMS_KEY, JSON.stringify(this.items));
    localStorage.setItem(LS_FOLDERS_KEY, JSON.stringify(this.folders));
  }

  addItem({ name, url, folderId = null, type = '', size = '', notes = '', starred = false }) {
    const cleanUrl = url.trim();
    const resolvedType = type || detectFileType(cleanUrl);
    const normalizedSize = normalizeSizeDisplay(size);
    const sizeBytes = parseSizeToBytes(normalizedSize);
    const now = Date.now();

    const item = {
      id: createId('item'),
      name: name.trim(),
      url: cleanUrl,
      type: resolvedType,
      folderId: folderId || null,
      size: normalizedSize,
      sizeBytes,
      notes: (notes || '').trim(),
      starred: Boolean(starred),
      order: this.items.length + 1,
      createdAt: now,
      updatedAt: now,
    };

    this.items.push(item);
    this.saveLocal();
    this.emit();
    return item;
  }

  updateItem(id, patch) {
    const existing = this.items.find((i) => i.id === id);
    if (!existing) return null;

    const updatedFields = { ...patch, updatedAt: Date.now() };
    if ('size' in patch) {
      const norm = normalizeSizeDisplay(patch.size);
      updatedFields.size = norm;
      updatedFields.sizeBytes = parseSizeToBytes(norm);
    }
    if ('url' in patch && !patch.type) {
      updatedFields.type = existing.type || detectFileType(patch.url);
    }

    this.items = this.items.map((item) =>
      item.id === id ? { ...item, ...updatedFields } : item
    );
    this.saveLocal();
    this.emit();
    return { ...existing, ...updatedFields };
  }

  deleteItems(ids) {
    const idSet = new Set(Array.isArray(ids) ? ids : [ids]);
    if (idSet.size === 0) return;

    this.items = this.items.filter((item) => !idSet.has(item.id));
    this.saveLocal();
    this.emit();
  }

  moveItemsToFolder(ids, targetFolderId) {
    const idSet = new Set(Array.isArray(ids) ? ids : [ids]);
    if (idSet.size === 0) return;
    const now = Date.now();

    this.items = this.items.map((item) =>
      idSet.has(item.id)
        ? { ...item, folderId: targetFolderId || null, updatedAt: now }
        : item
    );
    this.saveLocal();
    this.emit();
  }

  addFolder({ name, parentId = null, color = '#1a73e8' }) {
    const now = Date.now();
    const folder = {
      id: createId('fld'),
      name: name.trim(),
      parentId: parentId || null,
      color,
      createdAt: now,
      updatedAt: now,
    };

    this.folders.push(folder);
    this.saveLocal();
    this.emit();
    return folder;
  }

  updateFolder(id, patch) {
    const updatedFields = { ...patch, updatedAt: Date.now() };
    this.folders = this.folders.map((f) =>
      f.id === id ? { ...f, ...updatedFields } : f
    );
    this.saveLocal();
    this.emit();
  }

  /**
   * Deletes a folder and moves any items inside it to the parent folder (or root).
   * Also re-parents child folders safely.
   */
  deleteFolder(id) {
    const target = this.folders.find((f) => f.id === id);
    if (!target) return;
    const fallbackParent = target.parentId || null;
    const now = Date.now();

    this.folders = this.folders
      .filter((f) => f.id !== id)
      .map((f) =>
        f.parentId === id ? { ...f, parentId: fallbackParent, updatedAt: now } : f
      );
    this.items = this.items.map((item) =>
      item.folderId === id
        ? { ...item, folderId: fallbackParent, updatedAt: now }
        : item
    );
    this.saveLocal();
    this.emit();
  }

  restoreDefaults() {
    const existingUrls = new Set(this.items.map((i) => i.url));
    const missing = SEED_DRIVE_LINKS.filter((seed) => !existingUrls.has(seed.url));
    const now = Date.now();

    if (missing.length === 0) return 0;

    missing.forEach((item, idx) => {
      this.items.push({
        ...item,
        id: createId('item'),
        createdAt: now + idx * 1000,
        updatedAt: now + idx * 1000,
      });
    });
    this.saveLocal();
    this.emit();
    return missing.length;
  }

  exportSnapshot() {
    return {
      app: 'Vault',
      version: 1,
      exportedAt: new Date().toISOString(),
      folders: [...this.folders],
      items: [...this.items],
    };
  }

  importSnapshot(payload) {
    if (!payload || !Array.isArray(payload.items)) {
      throw new Error('Invalid Vault JSON format: expected an "items" array.');
    }

    const incomingFolders = Array.isArray(payload.folders) ? payload.folders : [];
    const folderIds = new Set();
    const cleanFolders = [];

    for (const f of incomingFolders) {
      if (!f || !f.name) continue;
      const id = String(f.id || createId('fld'));
      folderIds.add(id);
      cleanFolders.push({
        id,
        name: String(f.name).trim(),
        parentId: f.parentId || null,
        color: f.color || '#1a73e8',
        createdAt: f.createdAt || Date.now(),
        updatedAt: Date.now(),
      });
    }

    const cleanItems = [];
    for (let idx = 0; idx < payload.items.length; idx += 1) {
      const item = payload.items[idx];
      if (!item || !item.name || !item.url) continue;
      const cleanUrl = String(item.url).trim();
      const normSize = normalizeSizeDisplay(item.size || '');
      const sizeBytes =
        typeof item.sizeBytes === 'number' ? item.sizeBytes : parseSizeToBytes(normSize);

      cleanItems.push({
        id: String(item.id || createId('item')),
        name: String(item.name).trim(),
        url: cleanUrl,
        type: item.type || detectFileType(cleanUrl),
        folderId: item.folderId && folderIds.has(item.folderId) ? item.folderId : null,
        size: normSize,
        sizeBytes,
        notes: String(item.notes || '').trim(),
        starred: Boolean(item.starred),
        order: typeof item.order === 'number' ? item.order : idx + 1,
        driveName: item.driveName || undefined,
        fileCount: typeof item.fileCount === 'number' ? item.fileCount : undefined,
        subfolderCount:
          typeof item.subfolderCount === 'number' ? item.subfolderCount : undefined,
        driveModifiedTime: item.driveModifiedTime || undefined,
        driveSyncedAt: item.driveSyncedAt || undefined,
        createdAt: item.createdAt || Date.now(),
        updatedAt: Date.now(),
      });
    }

    this.folders = cleanFolders;
    this.items = cleanItems;
    localStorage.setItem(LS_SEEDED_KEY, 'true');
    this.saveLocal();
    this.emit();

    return {
      foldersCount: cleanFolders.length,
      itemsCount: cleanItems.length,
    };
  }
}
