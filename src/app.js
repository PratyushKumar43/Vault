import {
  extractDriveId,
  fetchDriveStatus,
  syncDriveItemViaApi,
} from './drive-sync.js';
import {
  detectFileType,
  FILE_TYPES,
  FOLDER_COLORS,
  formatBytes,
  getFileTypeSvg,
} from './icons.js';
import { VaultStore } from './store.js';

const THEME_KEY = 'vault_theme_v1';
const VIEW_MODE_KEY = 'vault_view_mode_v1';
const DRIVE_PREVIEW_KEY = 'vault_drive_previews_v1';

const store = new VaultStore();

function loadDrivePreviews() {
  try {
    const raw = localStorage.getItem(DRIVE_PREVIEW_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveDrivePreview(itemId, children) {
  const previews = loadDrivePreviews();
  previews[itemId] = children;
  try {
    localStorage.setItem(DRIVE_PREVIEW_KEY, JSON.stringify(previews));
  } catch {
    // ignore quota errors
  }
}

const state = {
  // Navigation: 'root' | 'all' | 'starred' | 'folder'
  navMode: 'root',
  currentFolderId: null,
  searchQuery: '',
  typeFilter: 'all',
  sortBy: 'order',
  sortDir: 'asc',
  viewMode: localStorage.getItem(VIEW_MODE_KEY) || 'list',
  selectedIds: new Set(),
  items: [],
  folders: [],
  selectedFolderColor: FOLDER_COLORS[0].hex,
  dragItemId: null,
  syncingItemIds: new Set(),
  syncingAll: false,
  driveConfigured: false,
};

// DOM References
const el = {
  sidebar: document.getElementById('sidebar'),
  sidebarBackdrop: document.getElementById('sidebar-backdrop'),
  sidebarOpenBtn: document.getElementById('sidebar-open-btn'),
  sidebarCloseBtn: document.getElementById('sidebar-close-btn'),
  brandHome: document.getElementById('brand-home'),

  btnNewLink: document.getElementById('btn-new-link'),
  btnNewFolder: document.getElementById('btn-new-folder'),
  btnSidebarAddFolder: document.getElementById('btn-sidebar-add-folder'),
  btnExportJson: document.getElementById('btn-export-json'),
  btnImportJson: document.getElementById('btn-import-json'),
  importJsonInput: document.getElementById('import-json-input'),
  btnRestoreDefaults: document.getElementById('btn-restore-defaults'),

  navItems: document.querySelectorAll('.nav-item[data-view]'),
  countRoot: document.getElementById('count-root'),
  countAll: document.getElementById('count-all'),
  countStarred: document.getElementById('count-starred'),
  folderTree: document.getElementById('folder-tree'),

  searchInput: document.getElementById('search-input'),
  searchHint: document.getElementById('search-shortcut-hint'),
  searchClearBtn: document.getElementById('search-clear-btn'),
  typeFilter: document.getElementById('type-filter'),
  themeToggle: document.getElementById('theme-toggle'),
  btnDriveSync: document.getElementById('btn-drive-sync'),
  btnDriveSyncLabel: document.getElementById('btn-drive-sync-label'),

  breadcrumbs: document.getElementById('breadcrumbs'),
  directoryStats: document.getElementById('directory-stats'),
  sortSelect: document.getElementById('sort-select'),
  sortDirBtn: document.getElementById('sort-dir-btn'),
  viewListBtn: document.getElementById('view-list-btn'),
  viewGridBtn: document.getElementById('view-grid-btn'),

  selectionBar: document.getElementById('selection-bar'),
  selectionClearBtn: document.getElementById('selection-clear-btn'),
  selectionCount: document.getElementById('selection-count'),
  bulkMoveBtn: document.getElementById('bulk-move-btn'),
  bulkDeleteBtn: document.getElementById('bulk-delete-btn'),

  foldersSection: document.getElementById('folders-section'),
  foldersContainer: document.getElementById('folders-container'),
  filesSection: document.getElementById('files-section'),
  listViewWrap: document.getElementById('list-view-wrap'),
  gridViewWrap: document.getElementById('grid-view-wrap'),
  filesTableBody: document.getElementById('files-table-body'),
  selectAllCheckbox: document.getElementById('select-all-checkbox'),

  emptyState: document.getElementById('empty-state'),
  emptyTitle: document.getElementById('empty-title'),
  emptyDesc: document.getElementById('empty-desc'),
  emptyAddLink: document.getElementById('empty-add-link'),
  emptyClearFilter: document.getElementById('empty-clear-filter'),

  // Modals
  linkModal: document.getElementById('link-modal'),
  linkModalTitle: document.getElementById('link-modal-title'),
  linkForm: document.getElementById('link-form'),
  linkIdInput: document.getElementById('link-id-input'),
  linkNameInput: document.getElementById('link-name-input'),
  linkUrlInput: document.getElementById('link-url-input'),
  linkTypeInput: document.getElementById('link-type-input'),
  linkTypePreviewIcon: document.getElementById('link-type-preview-icon'),
  linkSizeInput: document.getElementById('link-size-input'),
  linkFolderInput: document.getElementById('link-folder-input'),
  linkStarredInput: document.getElementById('link-starred-input'),
  linkNotesInput: document.getElementById('link-notes-input'),

  folderModal: document.getElementById('folder-modal'),
  folderModalTitle: document.getElementById('folder-modal-title'),
  folderForm: document.getElementById('folder-form'),
  folderIdInput: document.getElementById('folder-id-input'),
  folderNameInput: document.getElementById('folder-name-input'),
  folderParentInput: document.getElementById('folder-parent-input'),
  folderColorPicker: document.getElementById('folder-color-picker'),

  moveModal: document.getElementById('move-modal'),
  moveForm: document.getElementById('move-form'),
  moveDesc: document.getElementById('move-desc'),
  moveTargetSelect: document.getElementById('move-target-select'),

  inspectModal: document.getElementById('inspect-modal'),
  inspectModalTitle: document.getElementById('inspect-modal-title'),
  inspectModalSub: document.getElementById('inspect-modal-sub'),
  inspectModalBody: document.getElementById('inspect-modal-body'),

  toast: document.getElementById('toast'),
  toastMessage: document.getElementById('toast-message'),
  toastActionBtn: document.getElementById('toast-action-btn'),
};

let toastTimer = null;
let moveTargetItemIds = [];

/* ==========================================================================
   Utilities
   ========================================================================== */

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message, actionLabel = null, onAction = null) {
  if (toastTimer) clearTimeout(toastTimer);
  el.toastMessage.textContent = message;

  if (actionLabel && onAction) {
    el.toastActionBtn.textContent = actionLabel;
    el.toastActionBtn.classList.remove('hidden');
    el.toastActionBtn.onclick = () => {
      onAction();
      hideToast();
    };
  } else {
    el.toastActionBtn.classList.add('hidden');
    el.toastActionBtn.onclick = null;
  }

  el.toast.classList.remove('hidden');
  toastTimer = setTimeout(hideToast, 4200);
}

function hideToast() {
  el.toast.classList.add('hidden');
}

function openExternalLink(url) {
  if (!url) return;
  window.open(url, '_blank', 'noopener,noreferrer');
}

function getFolderMap() {
  const map = new Map();
  state.folders.forEach((f) => map.set(f.id, f));
  return map;
}

function getFolderPath(folderId) {
  const map = getFolderMap();
  const path = [];
  let cursor = folderId ? map.get(folderId) : null;
  const guard = new Set();
  while (cursor && !guard.has(cursor.id)) {
    guard.add(cursor.id);
    path.unshift(cursor);
    cursor = cursor.parentId ? map.get(cursor.parentId) : null;
  }
  return path;
}

function getDescendantFolderIds(folderId) {
  const result = new Set([folderId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const f of state.folders) {
      if (f.parentId && result.has(f.parentId) && !result.has(f.id)) {
        result.add(f.id);
        changed = true;
      }
    }
  }
  return result;
}

function getFolderStats(folderId) {
  const descendants = getDescendantFolderIds(folderId);
  const matchingItems = state.items.filter((item) => descendants.has(item.folderId));
  const totalBytes = matchingItems.reduce((sum, item) => sum + (item.sizeBytes || 0), 0);
  return {
    count: matchingItems.length,
    totalBytes,
  };
}

function formatShortUrl(url) {
  try {
    const u = new URL(url);
    const shortPath = u.pathname.length > 28 ? `${u.pathname.slice(0, 28)}…` : u.pathname;
    return `${u.hostname}${shortPath}`;
  } catch {
    return url;
  }
}

/* ==========================================================================
   Filtering & Sorting
   ========================================================================== */

function getVisibleFolders() {
  const query = state.searchQuery.trim().toLowerCase();

  if (query) {
    return state.folders
      .filter((f) => f.name.toLowerCase().includes(query))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  if (state.navMode === 'all' || state.navMode === 'starred') {
    return [];
  }

  const parentId = state.navMode === 'folder' ? state.currentFolderId : null;
  return state.folders
    .filter((f) => (f.parentId || null) === parentId)
    .sort((a, b) => a.name.localeCompare(b.name));
}

function getVisibleItems() {
  const query = state.searchQuery.trim().toLowerCase();
  const folderMap = getFolderMap();

  let filtered = state.items.filter((item) => {
    // Location filter (ignored when searching globally)
    if (!query) {
      if (state.navMode === 'root') {
        if (item.folderId !== null && item.folderId !== undefined) return false;
      } else if (state.navMode === 'folder') {
        if (item.folderId !== state.currentFolderId) return false;
      } else if (state.navMode === 'starred') {
        if (!item.starred) return false;
      }
    }

    // Type filter
    if (state.typeFilter !== 'all' && item.type !== state.typeFilter) {
      return false;
    }

    // Search query
    if (query) {
      const folderName = item.folderId ? folderMap.get(item.folderId)?.name || '' : 'My Vault';
      const typeLabel = FILE_TYPES[item.type]?.label || '';
      const haystack = `${item.name} ${item.driveName || ''} ${item.url} ${item.notes || ''} ${folderName} ${typeLabel} ${item.size || ''}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  const dir = state.sortDir === 'asc' ? 1 : -1;
  filtered.sort((a, b) => {
    switch (state.sortBy) {
      case 'name':
        return a.name.localeCompare(b.name, undefined, { numeric: true }) * dir;
      case 'size': {
        const sa = a.sizeBytes ?? -1;
        const sb = b.sizeBytes ?? -1;
        if (sa === sb) return a.name.localeCompare(b.name, undefined, { numeric: true });
        return (sa - sb) * dir;
      }
      case 'type':
        return (a.type || '').localeCompare(b.type || '') * dir;
      case 'updated':
        return ((a.updatedAt || 0) - (b.updatedAt || 0)) * dir;
      case 'order':
      default:
        return ((a.order || 0) - (b.order || 0)) * dir;
    }
  });

  return filtered;
}

/* ==========================================================================
   Rendering
   ========================================================================== */

function renderAll() {
  renderDriveSyncButton();
  renderSidebar();
  renderBreadcrumbsAndStats();
  renderSelectionBar();
  renderFolders();
  renderFiles();
}

function renderDriveSyncButton() {
  if (!el.btnDriveSync) return;
  el.btnDriveSync.classList.toggle('syncing', state.syncingAll);
  el.btnDriveSyncLabel.textContent = state.syncingAll ? 'Syncing…' : 'Sync Sizes';
}

function formatItemSubtitle(item) {
  if (item.driveSyncedAt) {
    const parts = [];
    if (item.driveName && item.driveName !== item.name) {
      parts.push(item.driveName);
    }
    if (typeof item.fileCount === 'number') {
      const filePart = `${item.fileCount} file${item.fileCount === 1 ? '' : 's'}`;
      const folderPart =
        item.subfolderCount > 0
          ? `, ${item.subfolderCount} folder${item.subfolderCount === 1 ? '' : 's'}`
          : '';
      parts.push(`${filePart}${folderPart}`);
    }
    if (parts.length > 0) return parts.join(' · ');
  }
  return item.notes || formatShortUrl(item.url);
}

function renderSidebar() {
  const rootCount = state.items.filter((i) => !i.folderId).length;
  const starredCount = state.items.filter((i) => i.starred).length;

  el.countRoot.textContent = rootCount;
  el.countAll.textContent = state.items.length;
  el.countStarred.textContent = starredCount;

  el.navItems.forEach((btn) => {
    const view = btn.getAttribute('data-view');
    const isActive = state.navMode === view && !state.searchQuery;
    btn.classList.toggle('active', isActive);
  });

  // Render hierarchical folder tree
  if (state.folders.length === 0) {
    el.folderTree.innerHTML = '<div class="tree-empty">No folders yet</div>';
    return;
  }

  const childrenByParent = new Map();
  for (const folder of state.folders) {
    const pid = folder.parentId || null;
    if (!childrenByParent.has(pid)) childrenByParent.set(pid, []);
    childrenByParent.get(pid).push(folder);
  }
  for (const list of childrenByParent.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }

  const rowsHtml = [];
  function walk(parentId, depth) {
    const children = childrenByParent.get(parentId) || [];
    for (const folder of children) {
      const stats = getFolderStats(folder.id);
      const isActive = state.navMode === 'folder' && state.currentFolderId === folder.id && !state.searchQuery;
      rowsHtml.push(`
        <div
          class="tree-row ${isActive ? 'active' : ''}"
          data-folder-id="${escapeHtml(folder.id)}"
          style="padding-left: ${10 + depth * 16}px"
          role="treeitem"
          tabindex="0"
        >
          <span class="tree-folder-icon">${getFileTypeSvg('folder', folder.color || '#1a73e8')}</span>
          <span class="tree-label">${escapeHtml(folder.name)}</span>
          <span class="tree-count">${stats.count}</span>
          <span class="tree-actions">
            <button class="icon-btn-sm" data-edit-folder="${escapeHtml(folder.id)}" type="button" title="Rename folder" aria-label="Rename folder">
              <svg viewBox="0 0 24 24" fill="none"><path d="M4 20H8L18.5 9.5C19.328 8.672 19.328 7.328 18.5 6.5L17.5 5.5C16.672 4.672 15.328 4.672 14.5 5.5L4 16V20Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>
            </button>
            <button class="icon-btn-sm danger" data-delete-folder="${escapeHtml(folder.id)}" type="button" title="Delete folder" aria-label="Delete folder">
              <svg viewBox="0 0 24 24" fill="none"><path d="M6 7H18M10 11V17M14 11V17M8 7L9 4H15L16 7M7 7L8 20H16L17 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
          </span>
        </div>
      `);
      walk(folder.id, depth + 1);
    }
  }

  walk(null, 0);
  el.folderTree.innerHTML = rowsHtml.join('');

  // Wire folder tree click & drop targets
  el.folderTree.querySelectorAll('.tree-row').forEach((row) => {
    const folderId = row.getAttribute('data-folder-id');
    row.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      navigateToFolder(folderId);
    });
    attachDropTarget(row, folderId);
  });

  el.folderTree.querySelectorAll('[data-edit-folder]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openFolderModal(btn.getAttribute('data-edit-folder'));
    });
  });

  el.folderTree.querySelectorAll('[data-delete-folder]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleDeleteFolder(btn.getAttribute('data-delete-folder'));
    });
  });
}

function renderBreadcrumbsAndStats() {
  const crumbs = [];
  const query = state.searchQuery.trim();

  if (query) {
    crumbs.push({ label: 'My Vault', action: () => navigateToView('root') });
    crumbs.push({ label: `Search: "${query}"`, current: true });
  } else if (state.navMode === 'all') {
    crumbs.push({ label: 'All Links', current: true });
  } else if (state.navMode === 'starred') {
    crumbs.push({ label: 'Starred', current: true });
  } else if (state.navMode === 'folder' && state.currentFolderId) {
    crumbs.push({ label: 'My Vault', folderId: null, action: () => navigateToView('root') });
    const path = getFolderPath(state.currentFolderId);
    path.forEach((folder, idx) => {
      const isLast = idx === path.length - 1;
      crumbs.push({
        label: folder.name,
        folderId: folder.id,
        current: isLast,
        action: isLast ? null : () => navigateToFolder(folder.id),
      });
    });
  } else {
    crumbs.push({ label: 'My Vault', folderId: null, current: true });
  }

  el.breadcrumbs.innerHTML = crumbs
    .map((c, idx) => {
      const sep = idx > 0 ? '<span class="crumb-sep" aria-hidden="true">/</span>' : '';
      return `${sep}<button type="button" class="crumb-btn ${c.current ? 'current' : ''}" data-crumb-idx="${idx}">${escapeHtml(c.label)}</button>`;
    })
    .join('');

  el.breadcrumbs.querySelectorAll('.crumb-btn').forEach((btn) => {
    const idx = Number(btn.getAttribute('data-crumb-idx'));
    const crumb = crumbs[idx];
    if (crumb?.action) {
      btn.addEventListener('click', crumb.action);
    }
    if (crumb && 'folderId' in crumb && !crumb.current) {
      attachDropTarget(btn, crumb.folderId);
    }
  });

  // Compute visible item count & total visible size
  const visibleItems = getVisibleItems();
  const visibleFolders = getVisibleFolders();
  const sizedBytes = visibleItems.reduce((sum, i) => sum + (i.sizeBytes || 0), 0);
  const sizedCount = visibleItems.filter((i) => i.sizeBytes !== null && i.sizeBytes !== undefined).length;

  const parts = [];
  if (visibleFolders.length > 0) {
    parts.push(`${visibleFolders.length} folder${visibleFolders.length === 1 ? '' : 's'}`);
  }
  parts.push(`${visibleItems.length} link${visibleItems.length === 1 ? '' : 's'}`);
  if (sizedCount > 0) {
    parts.push(`Total size: ${formatBytes(sizedBytes)}`);
  }
  el.directoryStats.textContent = parts.join(' · ');
}

function renderSelectionBar() {
  const count = state.selectedIds.size;
  if (count === 0) {
    el.selectionBar.classList.add('hidden');
    return;
  }
  el.selectionBar.classList.remove('hidden');
  el.selectionCount.textContent = `${count} selected`;
}

function renderFolders() {
  const folders = getVisibleFolders();
  if (folders.length === 0) {
    el.foldersSection.classList.add('hidden');
    el.foldersContainer.innerHTML = '';
    return;
  }

  el.foldersSection.classList.remove('hidden');
  el.foldersContainer.innerHTML = folders
    .map((folder) => {
      const stats = getFolderStats(folder.id);
      const sizeStr = stats.totalBytes > 0 ? ` · ${formatBytes(stats.totalBytes)}` : '';
      return `
        <div class="folder-card" data-folder-id="${escapeHtml(folder.id)}" tabindex="0" role="button">
          <div class="folder-card-icon">${getFileTypeSvg('folder', folder.color || '#1a73e8')}</div>
          <div class="folder-card-meta">
            <div class="folder-card-name">${escapeHtml(folder.name)}</div>
            <div class="folder-card-sub">${stats.count} item${stats.count === 1 ? '' : 's'}${sizeStr}</div>
          </div>
          <div class="folder-card-actions">
            <button class="icon-btn-sm" data-edit-folder="${escapeHtml(folder.id)}" type="button" title="Rename folder" aria-label="Rename folder">
              <svg viewBox="0 0 24 24" fill="none"><path d="M4 20H8L18.5 9.5C19.328 8.672 19.328 7.328 18.5 6.5L17.5 5.5C16.672 4.672 15.328 4.672 14.5 5.5L4 16V20Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>
            </button>
            <button class="icon-btn-sm danger" data-delete-folder="${escapeHtml(folder.id)}" type="button" title="Delete folder" aria-label="Delete folder">
              <svg viewBox="0 0 24 24" fill="none"><path d="M6 7H18M10 11V17M14 11V17M8 7L9 4H15L16 7M7 7L8 20H16L17 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  el.foldersContainer.querySelectorAll('.folder-card').forEach((card) => {
    const folderId = card.getAttribute('data-folder-id');
    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      navigateToFolder(folderId);
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        navigateToFolder(folderId);
      }
    });
    attachDropTarget(card, folderId);
  });

  el.foldersContainer.querySelectorAll('[data-edit-folder]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openFolderModal(btn.getAttribute('data-edit-folder'));
    });
  });

  el.foldersContainer.querySelectorAll('[data-delete-folder]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleDeleteFolder(btn.getAttribute('data-delete-folder'));
    });
  });
}

function renderFiles() {
  const items = getVisibleItems();
  const folderMap = getFolderMap();

  const hasFilters = Boolean(state.searchQuery.trim() || state.typeFilter !== 'all');
  if (items.length === 0) {
    el.listViewWrap.classList.add('hidden');
    el.gridViewWrap.classList.add('hidden');
    el.emptyState.classList.remove('hidden');

    if (hasFilters) {
      el.emptyTitle.textContent = 'No matching links';
      el.emptyDesc.textContent = 'Try adjusting your search query or file type filter.';
      el.emptyClearFilter.classList.remove('hidden');
    } else {
      el.emptyTitle.textContent = 'This folder is empty';
      el.emptyDesc.textContent = 'Add a Google Drive folder or link here, or move existing links into this folder.';
      el.emptyClearFilter.classList.add('hidden');
    }
    el.selectAllCheckbox.checked = false;
    return;
  }

  el.emptyState.classList.add('hidden');

  const allSelected = items.every((i) => state.selectedIds.has(i.id));
  el.selectAllCheckbox.checked = allSelected;

  if (state.viewMode === 'grid') {
    el.listViewWrap.classList.add('hidden');
    el.gridViewWrap.classList.remove('hidden');
    renderFilesGrid(items, folderMap);
  } else {
    el.gridViewWrap.classList.add('hidden');
    el.listViewWrap.classList.remove('hidden');
    renderFilesList(items, folderMap);
  }
}

function renderFilesList(items, folderMap) {
  el.filesTableBody.innerHTML = items
    .map((item) => {
      const typeMeta = FILE_TYPES[item.type] || FILE_TYPES.link;
      const folder = item.folderId ? folderMap.get(item.folderId) : null;
      const folderLabel = folder ? folder.name : 'My Vault';
      const isSelected = state.selectedIds.has(item.id);
      const sizeDisplay = item.size ? item.size : '—';
      const isDriveLink = Boolean(extractDriveId(item.url));
      const isSyncing = state.syncingItemIds.has(item.id);
      const hasPreview = Boolean(loadDrivePreviews()[item.id]?.length);

      return `
        <tr
          class="${isSelected ? 'selected' : ''}"
          data-item-id="${escapeHtml(item.id)}"
          data-url="${escapeHtml(item.url)}"
          draggable="true"
          tabindex="0"
        >
          <td class="col-check no-open">
            <input
              type="checkbox"
              class="checkbox item-checkbox"
              data-check-id="${escapeHtml(item.id)}"
              ${isSelected ? 'checked' : ''}
              aria-label="Select ${escapeHtml(item.name)}"
            />
          </td>
          <td class="col-name">
            <div class="file-name-cell">
              <span class="file-icon-box type-color-${escapeHtml(item.type || 'link')}">
                ${getFileTypeSvg(item.type)}
              </span>
              <div class="file-title-group">
                <div class="file-title-row">
                  <span class="file-name-text">${escapeHtml(item.name)}</span>
                  <svg class="external-indicator" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M14 5H19V10M19 5L10 14M10 7H6C4.895 7 4 7.895 4 9V18C4 19.105 4.895 20 6 20H15C16.105 20 17 19.105 17 18V14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </div>
                <span class="file-sub-url" title="${escapeHtml(item.url)}">${escapeHtml(formatItemSubtitle(item))}</span>
              </div>
            </div>
          </td>
          <td class="col-type">
            <span class="type-pill">${escapeHtml(typeMeta.label)}</span>
          </td>
          <td class="col-folder">
            <span class="folder-badge">
              ${folder ? getFileTypeSvg('folder', folder.color || '#1a73e8') : ''}
              <span>${escapeHtml(folderLabel)}</span>
            </span>
          </td>
          <td class="col-size no-open">
            <button
              type="button"
              class="size-btn ${item.size ? '' : 'empty'}"
              data-edit-size="${escapeHtml(item.id)}"
              title="Click to edit size"
            >${escapeHtml(sizeDisplay)}</button>
          </td>
          <td class="col-actions no-open">
            <div class="row-actions">
              ${
                isDriveLink
                  ? `<button class="icon-btn-sm ${isSyncing ? 'syncing' : ''}" data-sync-drive-id="${escapeHtml(item.id)}" type="button" title="Sync live size &amp; metadata from Google Drive" aria-label="Sync from Google Drive">
                      <svg viewBox="0 0 24 24" fill="none"><path d="M20 12A8 8 0 0 0 6.3 6.3L4 8.5M4 4V8.5H8.5M4 12A8 8 0 0 0 17.7 17.7L20 15.5M20 20V15.5H15.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
                    </button>`
                  : ''
              }
              ${
                hasPreview
                  ? `<button class="icon-btn-sm" data-inspect-id="${escapeHtml(item.id)}" type="button" title="Inspect Drive folder contents" aria-label="Inspect folder contents">
                      <svg viewBox="0 0 24 24" fill="none"><path d="M2 12C4.5 7.5 8 5.5 12 5.5C16 5.5 19.5 7.5 22 12C19.5 16.5 16 18.5 12 18.5C8 18.5 4.5 16.5 2 12Z" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.8" stroke="currentColor" stroke-width="1.6"/></svg>
                    </button>`
                  : ''
              }
              <button class="icon-btn-sm ${item.starred ? 'starred' : ''}" data-star-id="${escapeHtml(item.id)}" type="button" title="${item.starred ? 'Unstar' : 'Star'}" aria-label="Toggle star">
                <svg viewBox="0 0 24 24" fill="${item.starred ? 'currentColor' : 'none'}"><path d="M12 4L14.47 9.01L20 9.81L16 13.71L16.94 19.21L12 16.61L7.06 19.21L8 13.71L4 9.81L9.53 9.01L12 4Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>
              </button>
              <button class="icon-btn-sm" data-copy-id="${escapeHtml(item.id)}" type="button" title="Copy link" aria-label="Copy link">
                <svg viewBox="0 0 24 24" fill="none"><rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="M5 15H4C2.895 15 2 14.105 2 13V4C2 2.895 2.895 2 4 2H13C14.105 2 15 2.895 15 4V5" stroke="currentColor" stroke-width="1.6"/></svg>
              </button>
              <button class="icon-btn-sm" data-move-id="${escapeHtml(item.id)}" type="button" title="Move to folder" aria-label="Move to folder">
                <svg viewBox="0 0 24 24" fill="none"><path d="M3 7C3 5.895 3.895 5 5 5H9.5L11.5 7H19C20.105 7 21 7.895 21 9V17C21 18.105 20.105 19 19 19H5C3.895 19 3 18.105 3 17V7Z" stroke="currentColor" stroke-width="1.6"/><path d="M10 13H15M15 13L13 11M15 13L13 15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </button>
              <button class="icon-btn-sm" data-edit-id="${escapeHtml(item.id)}" type="button" title="Edit" aria-label="Edit item">
                <svg viewBox="0 0 24 24" fill="none"><path d="M4 20H8L18.5 9.5C19.328 8.672 19.328 7.328 18.5 6.5L17.5 5.5C16.672 4.672 15.328 4.672 14.5 5.5L4 16V20Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>
              </button>
              <button class="icon-btn-sm danger" data-delete-id="${escapeHtml(item.id)}" type="button" title="Delete" aria-label="Delete item">
                <svg viewBox="0 0 24 24" fill="none"><path d="M6 7H18M10 11V17M14 11V17M8 7L9 4H15L16 7M7 7L8 20H16L17 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  wireItemContainers(el.filesTableBody, 'tr[data-item-id]');
}

function renderFilesGrid(items, folderMap) {
  el.gridViewWrap.innerHTML = items
    .map((item) => {
      const typeMeta = FILE_TYPES[item.type] || FILE_TYPES.link;
      const folder = item.folderId ? folderMap.get(item.folderId) : null;
      const folderLabel = folder ? folder.name : 'My Vault';
      const isSelected = state.selectedIds.has(item.id);
      const sizeDisplay = item.size ? item.size : '—';
      const isDriveLink = Boolean(extractDriveId(item.url));
      const isSyncing = state.syncingItemIds.has(item.id);
      const hasPreview = Boolean(loadDrivePreviews()[item.id]?.length);

      return `
        <article
          class="file-card ${isSelected ? 'selected' : ''}"
          data-item-id="${escapeHtml(item.id)}"
          data-url="${escapeHtml(item.url)}"
          draggable="true"
          tabindex="0"
        >
          <div class="file-card-top">
            <span class="file-card-icon type-color-${escapeHtml(item.type || 'link')}">
              ${getFileTypeSvg(item.type)}
            </span>
            <div class="file-card-top-right no-open">
              ${
                isDriveLink
                  ? `<button class="icon-btn-sm ${isSyncing ? 'syncing' : ''}" data-sync-drive-id="${escapeHtml(item.id)}" type="button" title="Sync from Google Drive" aria-label="Sync from Google Drive">
                      <svg viewBox="0 0 24 24" fill="none"><path d="M20 12A8 8 0 0 0 6.3 6.3L4 8.5M4 4V8.5H8.5M4 12A8 8 0 0 0 17.7 17.7L20 15.5M20 20V15.5H15.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
                    </button>`
                  : ''
              }
              <button class="icon-btn-sm ${item.starred ? 'starred' : ''}" data-star-id="${escapeHtml(item.id)}" type="button" title="Toggle star" aria-label="Toggle star">
                <svg viewBox="0 0 24 24" fill="${item.starred ? 'currentColor' : 'none'}"><path d="M12 4L14.47 9.01L20 9.81L16 13.71L16.94 19.21L12 16.61L7.06 19.21L8 13.71L4 9.81L9.53 9.01L12 4Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>
              </button>
              <button class="icon-btn-sm" data-edit-id="${escapeHtml(item.id)}" type="button" title="Edit" aria-label="Edit">
                <svg viewBox="0 0 24 24" fill="none"><path d="M4 20H8L18.5 9.5C19.328 8.672 19.328 7.328 18.5 6.5L17.5 5.5C16.672 4.672 15.328 4.672 14.5 5.5L4 16V20Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>
              </button>
              <button class="icon-btn-sm danger" data-delete-id="${escapeHtml(item.id)}" type="button" title="Delete" aria-label="Delete">
                <svg viewBox="0 0 24 24" fill="none"><path d="M6 7H18M10 11V17M14 11V17M8 7L9 4H15L16 7M7 7L8 20H16L17 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </button>
              <input
                type="checkbox"
                class="checkbox item-checkbox"
                data-check-id="${escapeHtml(item.id)}"
                ${isSelected ? 'checked' : ''}
                aria-label="Select ${escapeHtml(item.name)}"
              />
            </div>
          </div>

          <div class="file-card-body">
            <div class="file-card-title">
              <span>${escapeHtml(item.name)}</span>
              <svg class="external-indicator" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M14 5H19V10M19 5L10 14M10 7H6C4.895 7 4 7.895 4 9V18C4 19.105 4.895 20 6 20H15C16.105 20 17 19.105 17 18V14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <div class="file-card-notes">${escapeHtml(formatItemSubtitle(item))}</div>
          </div>

          <div class="file-card-footer">
            <span class="type-pill">${escapeHtml(typeMeta.badge)} · ${escapeHtml(folderLabel)}</span>
            <button
              type="button"
              class="size-btn no-open ${item.size ? '' : 'empty'}"
              data-edit-size="${escapeHtml(item.id)}"
              title="Click to edit size"
            >${escapeHtml(sizeDisplay)}</button>
          </div>
        </article>
      `;
    })
    .join('');

  wireItemContainers(el.gridViewWrap, 'article[data-item-id]');
}

function wireItemContainers(container, selector) {
  container.querySelectorAll(selector).forEach((node) => {
    const id = node.getAttribute('data-item-id');
    const url = node.getAttribute('data-url');

    node.addEventListener('click', (e) => {
      if (e.target.closest('.no-open') || e.target.closest('button') || e.target.closest('input')) {
        return;
      }
      openExternalLink(url);
    });

    node.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target === node) {
        openExternalLink(url);
      }
    });

    node.addEventListener('dragstart', (e) => {
      state.dragItemId = id;
      e.dataTransfer.setData('text/plain', id);
      e.dataTransfer.effectAllowed = 'move';
    });

    node.addEventListener('dragend', () => {
      state.dragItemId = null;
    });
  });

  container.querySelectorAll('.item-checkbox').forEach((cb) => {
    cb.addEventListener('change', (e) => {
      const id = cb.getAttribute('data-check-id');
      if (e.target.checked) state.selectedIds.add(id);
      else state.selectedIds.delete(id);
      renderSelectionBar();
      renderFiles();
    });
  });

  container.querySelectorAll('[data-sync-drive-id]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-sync-drive-id');
      const item = state.items.find((i) => i.id === id);
      if (item) await handleSyncSingleDriveItem(item);
    });
  });

  container.querySelectorAll('[data-inspect-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-inspect-id');
      const item = state.items.find((i) => i.id === id);
      if (item) openInspectModal(item);
    });
  });

  container.querySelectorAll('[data-star-id]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-star-id');
      const item = state.items.find((i) => i.id === id);
      if (item) {
        await store.updateItem(id, { starred: !item.starred });
      }
    });
  });

  container.querySelectorAll('[data-copy-id]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-copy-id');
      const item = state.items.find((i) => i.id === id);
      if (item && navigator.clipboard) {
        await navigator.clipboard.writeText(item.url);
        showToast(`Copied link for ${item.name}`);
      }
    });
  });

  container.querySelectorAll('[data-move-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openMoveModal([btn.getAttribute('data-move-id')]);
    });
  });

  container.querySelectorAll('[data-edit-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openLinkModal(btn.getAttribute('data-edit-id'));
    });
  });

  container.querySelectorAll('[data-edit-size]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openLinkModal(btn.getAttribute('data-edit-size'), { focusSize: true });
    });
  });

  container.querySelectorAll('[data-delete-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleDeleteSingle(btn.getAttribute('data-delete-id'));
    });
  });
}

function attachDropTarget(element, targetFolderId) {
  element.addEventListener('dragover', (e) => {
    if (!state.dragItemId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    element.classList.add('drag-over');
  });

  element.addEventListener('dragleave', () => {
    element.classList.remove('drag-over');
  });

  element.addEventListener('drop', async (e) => {
    e.preventDefault();
    element.classList.remove('drag-over');
    const itemId = state.dragItemId || e.dataTransfer.getData('text/plain');
    if (!itemId) return;
    await store.moveItemsToFolder([itemId], targetFolderId || null);
    const folder = targetFolderId ? getFolderMap().get(targetFolderId) : null;
    showToast(`Moved to ${folder ? folder.name : 'My Vault'}`);
  });
}

/* ==========================================================================
   Navigation & Actions
   ========================================================================== */

function navigateToView(view) {
  state.navMode = view;
  state.currentFolderId = null;
  state.selectedIds.clear();
  closeMobileSidebar();
  renderAll();
}

function navigateToFolder(folderId) {
  state.navMode = 'folder';
  state.currentFolderId = folderId;
  state.selectedIds.clear();
  closeMobileSidebar();
  renderAll();
}

function openMobileSidebar() {
  el.sidebar.classList.add('open');
  el.sidebarBackdrop.classList.add('open');
}

function closeMobileSidebar() {
  el.sidebar.classList.remove('open');
  el.sidebarBackdrop.classList.remove('open');
}

async function handleDeleteSingle(id) {
  const item = state.items.find((i) => i.id === id);
  if (!item) return;

  state.selectedIds.delete(id);
  await store.deleteItems([id]);
  showToast(`Deleted "${item.name}"`, 'Undo', async () => {
    await store.addItem({
      name: item.name,
      url: item.url,
      folderId: item.folderId,
      type: item.type,
      size: item.size,
      notes: item.notes,
      starred: item.starred,
    });
  });
}

async function handleDeleteFolder(folderId) {
  const folder = getFolderMap().get(folderId);
  if (!folder) return;
  const confirmed = window.confirm(
    `Delete folder "${folder.name}"? Any links inside it will be moved up to the parent folder.`
  );
  if (!confirmed) return;

  if (state.currentFolderId === folderId) {
    if (folder.parentId) {
      state.currentFolderId = folder.parentId;
    } else {
      state.navMode = 'root';
      state.currentFolderId = null;
    }
  }
  await store.deleteFolder(folderId);
  showToast(`Deleted folder "${folder.name}"`);
}

/* ==========================================================================
   Modals
   ========================================================================== */

function populateFolderSelect(selectEl, selectedId = null, excludeIds = new Set(), rootLabel = 'My Vault (Root)') {
  const options = [`<option value="">${escapeHtml(rootLabel)}</option>`];
  const childrenByParent = new Map();

  for (const f of state.folders) {
    if (excludeIds.has(f.id)) continue;
    const pid = f.parentId || null;
    if (!childrenByParent.has(pid)) childrenByParent.set(pid, []);
    childrenByParent.get(pid).push(f);
  }
  for (const list of childrenByParent.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }

  function walk(parentId, prefix) {
    const list = childrenByParent.get(parentId) || [];
    for (const f of list) {
      const sel = f.id === selectedId ? 'selected' : '';
      options.push(`<option value="${escapeHtml(f.id)}" ${sel}>${escapeHtml(prefix + f.name)}</option>`);
      walk(f.id, `${prefix}— `);
    }
  }

  walk(null, '');
  selectEl.innerHTML = options.join('');
}

function updateLinkTypePreview() {
  const type = el.linkTypeInput.value;
  el.linkTypePreviewIcon.className = `type-preview-badge type-color-${type}`;
  el.linkTypePreviewIcon.innerHTML = getFileTypeSvg(type);
}

function openLinkModal(editItemId = null, options = {}) {
  const item = editItemId ? state.items.find((i) => i.id === editItemId) : null;

  el.linkModalTitle.textContent = item ? 'Edit Link' : 'Add Link';
  el.linkIdInput.value = item ? item.id : '';
  el.linkNameInput.value = item ? item.name : '';
  el.linkUrlInput.value = item ? item.url : '';
  el.linkTypeInput.value = item ? item.type : 'drive-folder';
  el.linkSizeInput.value = item ? item.size || '' : '';
  el.linkNotesInput.value = item ? item.notes || '' : '';
  el.linkStarredInput.checked = item ? Boolean(item.starred) : false;

  const defaultFolderId = item
    ? item.folderId
    : state.navMode === 'folder'
      ? state.currentFolderId
      : null;

  populateFolderSelect(el.linkFolderInput, defaultFolderId);
  updateLinkTypePreview();
  el.linkModal.classList.remove('hidden');

  setTimeout(() => {
    if (options.focusSize) {
      el.linkSizeInput.focus();
      el.linkSizeInput.select();
    } else {
      el.linkNameInput.focus();
    }
  }, 40);
}

function renderColorPicker() {
  el.folderColorPicker.innerHTML = FOLDER_COLORS.map(
    (c) => `
      <button
        type="button"
        class="color-swatch ${state.selectedFolderColor === c.hex ? 'selected' : ''}"
        style="background:${c.hex}"
        data-color="${c.hex}"
        title="${escapeHtml(c.label)}"
        aria-label="${escapeHtml(c.label)}"
      ></button>
    `
  ).join('');

  el.folderColorPicker.querySelectorAll('.color-swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedFolderColor = btn.getAttribute('data-color');
      renderColorPicker();
    });
  });
}

function openFolderModal(editFolderId = null) {
  const folder = editFolderId ? getFolderMap().get(editFolderId) : null;

  el.folderModalTitle.textContent = folder ? 'Rename Folder' : 'New Folder';
  el.folderIdInput.value = folder ? folder.id : '';
  el.folderNameInput.value = folder ? folder.name : '';
  state.selectedFolderColor = folder?.color || FOLDER_COLORS[0].hex;

  const excludeIds = folder ? getDescendantFolderIds(folder.id) : new Set();
  const defaultParent = folder
    ? folder.parentId
    : state.navMode === 'folder'
      ? state.currentFolderId
      : null;

  populateFolderSelect(el.folderParentInput, defaultParent, excludeIds);
  renderColorPicker();
  el.folderModal.classList.remove('hidden');

  setTimeout(() => el.folderNameInput.focus(), 40);
}

function openMoveModal(itemIds) {
  moveTargetItemIds = itemIds;
  el.moveDesc.textContent =
    itemIds.length === 1
      ? 'Choose a destination folder for this link:'
      : `Choose a destination folder for ${itemIds.length} selected links:`;
  populateFolderSelect(el.moveTargetSelect, state.currentFolderId);
  el.moveModal.classList.remove('hidden');
}

function openInspectModal(item) {
  const children = loadDrivePreviews()[item.id] || [];
  el.inspectModalTitle.textContent = item.driveName || item.name;
  const statsParts = [];
  if (item.size) statsParts.push(item.size);
  if (typeof item.fileCount === 'number') statsParts.push(`${item.fileCount} files`);
  if (item.subfolderCount > 0) statsParts.push(`${item.subfolderCount} subfolders`);
  el.inspectModalSub.textContent = statsParts.join(' · ') || 'Synced folder preview';

  if (children.length === 0) {
    el.inspectModalBody.innerHTML = '<p class="modal-note">This folder has no direct items or has not been synced yet.</p>';
  } else {
    el.inspectModalBody.innerHTML = children
      .map(
        (child) => `
          <a class="inspect-row" href="${escapeHtml(child.url)}" target="_blank" rel="noopener noreferrer">
            <span class="inspect-row-left">
              <span class="inspect-row-icon type-color-${escapeHtml(child.type || 'link')}">
                ${getFileTypeSvg(child.type)}
              </span>
              <span class="inspect-row-name">${escapeHtml(child.name)}</span>
            </span>
            <span class="inspect-row-size">${escapeHtml(child.size || (child.type === 'drive-folder' ? 'Folder' : 'Google Doc'))}</span>
          </a>
        `
      )
      .join('');
  }

  el.inspectModal.classList.remove('hidden');
}

async function syncOneItemFromServer(item, { force = false } = {}) {
  state.syncingItemIds.add(item.id);
  renderFiles();
  try {
    const result = await syncDriveItemViaApi(item.url, { force });
    saveDrivePreview(item.id, result.childrenPreview);

    const patch = {
      driveName: result.driveName,
      fileCount: result.fileCount,
      subfolderCount: result.subfolderCount,
      driveModifiedTime: result.driveModifiedTime,
      driveSyncedAt: result.driveSyncedAt,
      size: result.size || item.size || '',
      sizeBytes: result.sizeBytes,
      type: result.detectedType || item.type,
    };

    store.updateItem(item.id, patch);
    return { ok: true, result };
  } finally {
    state.syncingItemIds.delete(item.id);
    renderAll();
  }
}

async function handleSyncSingleDriveItem(item) {
  try {
    const { result } = await syncOneItemFromServer(item, { force: true });
    showToast(
      `Synced ${item.name}: ${result.size || '0 B'} (${result.fileCount} file${result.fileCount === 1 ? '' : 's'})`
    );
  } catch (err) {
    showToast(`Sync failed for ${item.name}: ${err.message}`);
  }
}

async function syncAllDriveItems({ force = true, silent = false } = {}) {
  const driveItems = state.items.filter((i) => Boolean(extractDriveId(i.url)));
  if (driveItems.length === 0) {
    if (!silent) showToast('No Google Drive links found in Vault');
    return;
  }

  state.syncingAll = true;
  renderDriveSyncButton();

  let successCount = 0;
  let lastError = '';
  try {
    for (let idx = 0; idx < driveItems.length; idx += 1) {
      const item = driveItems[idx];
      if (!silent) {
        showToast(`Syncing ${idx + 1}/${driveItems.length}: ${item.name}…`);
      }
      try {
        await syncOneItemFromServer(item, { force });
        successCount += 1;
      } catch (err) {
        lastError = err.message;
      }
    }

    if (!silent) {
      if (successCount === driveItems.length) {
        showToast(`Synced real-time sizes for ${successCount} Drive links`);
      } else if (successCount > 0) {
        showToast(`Synced ${successCount}/${driveItems.length} items (${lastError})`);
      } else {
        showToast(`Drive sync failed: ${lastError || 'Check server .env Service Account'}`);
      }
    }
  } finally {
    state.syncingAll = false;
    renderAll();
  }
}

function closeModal(modalId) {
  const node = document.getElementById(modalId);
  if (node) node.classList.add('hidden');
}

/* ==========================================================================
   Event Wiring & Initialization
   ========================================================================== */

function bindEvents() {
  // Mobile sidebar drawer
  el.sidebarOpenBtn.addEventListener('click', openMobileSidebar);
  el.sidebarCloseBtn.addEventListener('click', closeMobileSidebar);
  el.sidebarBackdrop.addEventListener('click', closeMobileSidebar);

  el.brandHome.addEventListener('click', (e) => {
    e.preventDefault();
    state.searchQuery = '';
    el.searchInput.value = '';
    updateSearchClearUi();
    navigateToView('root');
  });

  // Nav views
  el.navItems.forEach((btn) => {
    btn.addEventListener('click', () => {
      navigateToView(btn.getAttribute('data-view'));
    });
  });

  // Primary create buttons
  el.btnNewLink.addEventListener('click', () => openLinkModal());
  el.emptyAddLink.addEventListener('click', () => openLinkModal());
  el.btnNewFolder.addEventListener('click', () => openFolderModal());
  el.btnSidebarAddFolder.addEventListener('click', () => openFolderModal());

  // Export & Import JSON Backup
  el.btnExportJson.addEventListener('click', () => {
    const snapshot = store.exportSnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vault-links-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${snapshot.items.length} link${snapshot.items.length === 1 ? '' : 's'}`);
  });

  el.btnImportJson.addEventListener('click', () => {
    el.importJsonInput.value = '';
    el.importJsonInput.click();
  });

  el.importJsonInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const { itemsCount, foldersCount } = store.importSnapshot(parsed);
      navigateToView('root');
      showToast(
        `Imported ${itemsCount} link${itemsCount === 1 ? '' : 's'} and ${foldersCount} folder${foldersCount === 1 ? '' : 's'}`
      );
    } catch (err) {
      showToast(`Import failed: ${err.message || 'Invalid JSON file'}`);
    }
  });
  el.btnDriveSync.addEventListener('click', () => {
    syncAllDriveItems({ force: true, silent: false });
  });

  el.btnRestoreDefaults.addEventListener('click', async () => {
    const added = await store.restoreDefaults();
    showToast(
      added > 0
        ? `Restored ${added} default Drive link${added === 1 ? '' : 's'}`
        : 'All 10 default Drive links are already present'
    );
  });

  // Search
  function updateSearchClearUi() {
    const hasText = Boolean(el.searchInput.value);
    el.searchClearBtn.classList.toggle('hidden', !hasText);
    el.searchHint.classList.toggle('hidden', hasText);
  }

  el.searchInput.addEventListener('input', () => {
    state.searchQuery = el.searchInput.value;
    updateSearchClearUi();
    renderAll();
  });

  el.searchClearBtn.addEventListener('click', () => {
    state.searchQuery = '';
    el.searchInput.value = '';
    updateSearchClearUi();
    renderAll();
    el.searchInput.focus();
  });

  el.typeFilter.addEventListener('change', () => {
    state.typeFilter = el.typeFilter.value;
    renderAll();
  });

  el.emptyClearFilter.addEventListener('click', () => {
    state.searchQuery = '';
    el.searchInput.value = '';
    state.typeFilter = 'all';
    el.typeFilter.value = 'all';
    updateSearchClearUi();
    renderAll();
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (e.key === '/' && !isTyping) {
      e.preventDefault();
      el.searchInput.focus();
    } else if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop:not(.hidden)').forEach((m) => {
        m.classList.add('hidden');
      });
      if (document.activeElement === el.searchInput && el.searchInput.value) {
        state.searchQuery = '';
        el.searchInput.value = '';
        updateSearchClearUi();
        renderAll();
      }
    }
  });

  // Theme Toggle
  el.themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(THEME_KEY, next);
  });

  // Sort Controls
  el.sortSelect.addEventListener('change', () => {
    state.sortBy = el.sortSelect.value;
    renderAll();
  });

  el.sortDirBtn.addEventListener('click', () => {
    state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
    el.sortDirBtn.style.transform = state.sortDir === 'desc' ? 'rotate(180deg)' : '';
    renderAll();
  });

  // View Toggle
  function syncViewButtons() {
    el.viewListBtn.classList.toggle('active', state.viewMode === 'list');
    el.viewGridBtn.classList.toggle('active', state.viewMode === 'grid');
  }
  syncViewButtons();

  el.viewListBtn.addEventListener('click', () => {
    state.viewMode = 'list';
    localStorage.setItem(VIEW_MODE_KEY, 'list');
    syncViewButtons();
    renderFiles();
  });

  el.viewGridBtn.addEventListener('click', () => {
    state.viewMode = 'grid';
    localStorage.setItem(VIEW_MODE_KEY, 'grid');
    syncViewButtons();
    renderFiles();
  });

  // Bulk Selection
  el.selectAllCheckbox.addEventListener('change', (e) => {
    const visible = getVisibleItems();
    if (e.target.checked) {
      visible.forEach((i) => state.selectedIds.add(i.id));
    } else {
      visible.forEach((i) => state.selectedIds.delete(i.id));
    }
    renderSelectionBar();
    renderFiles();
  });

  el.selectionClearBtn.addEventListener('click', () => {
    state.selectedIds.clear();
    renderSelectionBar();
    renderFiles();
  });

  el.bulkMoveBtn.addEventListener('click', () => {
    openMoveModal([...state.selectedIds]);
  });

  el.bulkDeleteBtn.addEventListener('click', async () => {
    const ids = [...state.selectedIds];
    if (ids.length === 0) return;
    if (!window.confirm(`Delete ${ids.length} selected link${ids.length === 1 ? '' : 's'}?`)) return;
    state.selectedIds.clear();
    await store.deleteItems(ids);
    showToast(`Deleted ${ids.length} link${ids.length === 1 ? '' : 's'}`);
  });

  // Modal close buttons & backdrop click
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close-modal')));
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.add('hidden');
    });
  });

  // Auto-detect file type as URL is pasted/typed for new links
  el.linkUrlInput.addEventListener('input', () => {
    if (!el.linkIdInput.value) {
      el.linkTypeInput.value = detectFileType(el.linkUrlInput.value);
      updateLinkTypePreview();
    }
  });
  el.linkTypeInput.addEventListener('change', updateLinkTypePreview);

  // Link Form Submit
  el.linkForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = el.linkIdInput.value;
    const payload = {
      name: el.linkNameInput.value,
      url: el.linkUrlInput.value,
      type: el.linkTypeInput.value,
      size: el.linkSizeInput.value,
      folderId: el.linkFolderInput.value || null,
      starred: el.linkStarredInput.checked,
      notes: el.linkNotesInput.value,
    };

    if (id) {
      await store.updateItem(id, payload);
      showToast(`Updated "${payload.name}"`);
    } else {
      await store.addItem(payload);
      showToast(`Added "${payload.name}"`);
    }
    closeModal('link-modal');
  });

  // Folder Form Submit
  el.folderForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = el.folderIdInput.value;
    const name = el.folderNameInput.value.trim();
    const parentId = el.folderParentInput.value || null;
    if (!name) return;

    if (id) {
      await store.updateFolder(id, {
        name,
        parentId,
        color: state.selectedFolderColor,
      });
      showToast(`Updated folder "${name}"`);
    } else {
      await store.addFolder({
        name,
        parentId,
        color: state.selectedFolderColor,
      });
      showToast(`Created folder "${name}"`);
    }
    closeModal('folder-modal');
  });

  // Move Form Submit
  el.moveForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const targetFolderId = el.moveTargetSelect.value || null;
    await store.moveItemsToFolder(moveTargetItemIds, targetFolderId);
    state.selectedIds.clear();
    const folder = targetFolderId ? getFolderMap().get(targetFolderId) : null;
    showToast(`Moved to ${folder ? folder.name : 'My Vault'}`);
    closeModal('move-modal');
  });
}

async function init() {
  store.subscribe((snapshot) => {
    state.items = snapshot.items;
    state.folders = snapshot.folders;
    renderAll();
  });

  bindEvents();
  store.init();

  const status = await fetchDriveStatus();
  state.driveConfigured = Boolean(status.configured);
  if (state.driveConfigured) {
    // Background sync on load using server-side .env Service Account (with 60s server cache)
    syncAllDriveItems({ force: false, silent: true });
  }
}

init();
