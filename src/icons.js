/**
 * File-type SVG icon library, URL type detection, and size parsing utilities.
 */

export const FILE_TYPES = {
  'drive-folder': {
    label: 'Drive Folder',
    badge: 'GDrive',
    colorVar: '--type-drive',
  },
  folder: {
    label: 'Folder',
    badge: 'Folder',
    colorVar: '--type-folder',
  },
  document: {
    label: 'Document',
    badge: 'Doc',
    colorVar: '--type-doc',
  },
  spreadsheet: {
    label: 'Spreadsheet',
    badge: 'Sheet',
    colorVar: '--type-sheet',
  },
  slides: {
    label: 'Presentation',
    badge: 'Slides',
    colorVar: '--type-slides',
  },
  pdf: {
    label: 'PDF',
    badge: 'PDF',
    colorVar: '--type-pdf',
  },
  video: {
    label: 'Video',
    badge: 'Video',
    colorVar: '--type-video',
  },
  audio: {
    label: 'Audio',
    badge: 'Audio',
    colorVar: '--type-audio',
  },
  image: {
    label: 'Image',
    badge: 'Image',
    colorVar: '--type-image',
  },
  archive: {
    label: 'Archive',
    badge: 'Zip',
    colorVar: '--type-archive',
  },
  code: {
    label: 'Code / Repo',
    badge: 'Code',
    colorVar: '--type-code',
  },
  link: {
    label: 'Web Link',
    badge: 'Link',
    colorVar: '--type-link',
  },
};

export const FOLDER_COLORS = [
  { id: 'blue', label: 'Google Blue', hex: '#1a73e8' },
  { id: 'slate', label: 'Slate', hex: '#5f6368' },
  { id: 'emerald', label: 'Emerald', hex: '#1e8e3e' },
  { id: 'amber', label: 'Amber', hex: '#e37400' },
  { id: 'rose', label: 'Rose', hex: '#d93025' },
  { id: 'violet', label: 'Violet', hex: '#8430ce' },
  { id: 'teal', label: 'Teal', hex: '#00897b' },
];

/**
 * Returns crisp, minimal SVG markup for a given file type.
 */
export function getFileTypeSvg(type, customColor = null) {
  const safeType = FILE_TYPES[type] ? type : 'link';

  switch (safeType) {
    case 'drive-folder':
      return `
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M3 6.5C3 5.395 3.895 4.5 5 4.5H9.379C9.909 4.5 10.418 4.711 10.793 5.086L12.207 6.5H19C20.105 6.5 21 7.395 21 8.5V17.5C21 18.605 20.105 19.5 19 19.5H5C3.895 19.5 3 18.605 3 17.5V6.5Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M12 10.2L9.4 14.7H14.6L12 10.2Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
          <path d="M8.6 16.1H15.4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
        </svg>`;

    case 'folder':
      return `
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" ${customColor ? `style="color:${customColor}"` : ''}>
          <path d="M3 6.5C3 5.395 3.895 4.5 5 4.5H9.379C9.909 4.5 10.418 4.711 10.793 5.086L12.207 6.5H19C20.105 6.5 21 7.395 21 8.5V17.5C21 18.605 20.105 19.5 19 19.5H5C3.895 19.5 3 18.605 3 17.5V6.5Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
        </svg>`;

    case 'document':
      return `
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 3.5H14.5L18.5 7.5V19.5C18.5 20.052 18.052 20.5 17.5 20.5H6C5.448 20.5 5 20.052 5 19.5V4.5C5 3.948 5.448 3.5 6 3.5Z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M14.5 3.5V7.5H18.5" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M8.5 11.5H15M8.5 14.5H15M8.5 17.5H12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>`;

    case 'spreadsheet':
      return `
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="4.5" y="4" width="15" height="16" rx="2" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.6"/>
          <path d="M4.5 9.5H19.5M4.5 14.5H19.5M10 9.5V20" stroke="currentColor" stroke-width="1.5"/>
        </svg>`;

    case 'slides':
      return `
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.5" y="4.5" width="17" height="12" rx="2" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.6"/>
          <path d="M8.5 20L12 16.5L15.5 20M12 16.5V20.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="7" y="8" width="10" height="5" rx="0.75" stroke="currentColor" stroke-width="1.3"/>
        </svg>`;

    case 'pdf':
      return `
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 3.5H14.5L18.5 7.5V19.5C18.5 20.052 18.052 20.5 17.5 20.5H6C5.448 20.5 5 20.052 5 19.5V4.5C5 3.948 5.448 3.5 6 3.5Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M14.5 3.5V7.5H18.5" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M8.2 15.5V12.5H9.7C10.4 12.5 10.8 12.9 10.8 13.5C10.8 14.1 10.4 14.5 9.7 14.5H8.2M12.5 15.5V12.5H13.8C14.8 12.5 15.4 13.1 15.4 14C15.4 14.9 14.8 15.5 13.8 15.5H12.5Z" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;

    case 'video':
      return `
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="14" rx="2.5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.6"/>
          <path d="M10 9.2L15.2 12L10 14.8V9.2Z" fill="currentColor"/>
        </svg>`;

    case 'audio':
      return `
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="8.5" cy="17.5" r="2.5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.6"/>
          <circle cx="16.5" cy="15.5" r="2.5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.6"/>
          <path d="M11 17.5V6.5L19 4.5V15.5M11 10L19 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;

    case 'image':
      return `
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.6"/>
          <circle cx="9" cy="9.5" r="1.5" fill="currentColor"/>
          <path d="M4.5 17.5L9.5 12.5L13 15.8L15.8 13.2L19.5 17.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;

    case 'archive':
      return `
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4.5 6.5C4.5 5.395 5.395 4.5 6.5 4.5H17.5C18.605 4.5 19.5 5.395 19.5 6.5V8.5H4.5V6.5Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.6"/>
          <path d="M5.5 8.5H18.5V17.5C18.5 18.605 17.605 19.5 16.5 19.5H7.5C6.395 19.5 5.5 18.605 5.5 17.5V8.5Z" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.6"/>
          <path d="M10 12.5H14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
        </svg>`;

    case 'code':
      return `
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.6"/>
          <path d="M9.5 9.5L6.5 12L9.5 14.5M14.5 9.5L17.5 12L14.5 14.5M12.8 8.5L11.2 15.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;

    case 'link':
    default:
      return `
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M10.5 13.5L13.5 10.5M9 15L7.5 16.5C5.843 18.157 5.843 20.843 7.5 22.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0"/>
          <path d="M10 13.5C10.429 14.075 10.977 14.549 11.606 14.89C12.235 15.23 12.931 15.429 13.646 15.472C14.361 15.515 15.078 15.401 15.744 15.138C16.411 14.875 17.012 14.47 17.507 13.95L19.507 11.95C20.418 11.007 20.922 9.744 20.91 8.433C20.899 7.122 20.373 5.868 19.446 4.941C18.519 4.014 17.265 3.488 15.954 3.477C14.643 3.465 13.38 3.969 12.437 4.88L11.293 6.017" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M14 10.5C13.571 9.925 13.023 9.451 12.394 9.11C11.765 8.77 11.069 8.571 10.354 8.528C9.639 8.485 8.922 8.599 8.256 8.862C7.589 9.125 6.988 9.53 6.493 10.05L4.493 12.05C3.582 12.993 3.078 14.256 3.09 15.567C3.101 16.878 3.627 18.132 4.554 19.059C5.481 19.986 6.735 20.512 8.046 20.523C9.357 20.535 10.62 20.031 11.563 19.12L12.707 17.983" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
  }
}

/**
 * Infers a file type from a URL.
 */
export function detectFileType(rawUrl) {
  if (!rawUrl) return 'link';
  const url = rawUrl.toLowerCase();

  if (url.includes('drive.google.com/drive/folders') || url.includes('drive.google.com/drive/u/') && url.includes('/folders/')) {
    return 'drive-folder';
  }
  if (url.includes('docs.google.com/document')) return 'document';
  if (url.includes('docs.google.com/spreadsheets')) return 'spreadsheet';
  if (url.includes('docs.google.com/presentation')) return 'slides';
  if (url.includes('github.com') || url.includes('gitlab.com') || url.includes('codepen.io')) return 'code';
  if (url.includes('youtube.com') || url.includes('youtu.be') || url.includes('vimeo.com')) return 'video';

  if (/\.(pdf)(\?|#|$)/.test(url)) return 'pdf';
  if (/\.(mp4|mov|mkv|webm|avi)(\?|#|$)/.test(url)) return 'video';
  if (/\.(mp3|wav|flac|aac|ogg|m4a)(\?|#|$)/.test(url)) return 'audio';
  if (/\.(png|jpe?g|webp|gif|svg|bmp)(\?|#|$)/.test(url)) return 'image';
  if (/\.(zip|rar|7z|tar|gz|bz2)(\?|#|$)/.test(url)) return 'archive';
  if (/\.(docx?|rtf|txt|md)(\?|#|$)/.test(url)) return 'document';
  if (/\.(xlsx?|csv)(\?|#|$)/.test(url)) return 'spreadsheet';
  if (/\.(pptx?)(\?|#|$)/.test(url)) return 'slides';
  if (/\.(js|ts|jsx|tsx|py|go|rs|java|json|html|css)(\?|#|$)/.test(url)) return 'code';

  if (url.includes('drive.google.com')) return 'drive-folder';
  return 'link';
}

/**
 * Parses human-readable size strings like "15 GB", "420 MB", "1.5 TB" into bytes.
 * Returns null if empty or unparseable.
 */
export function parseSizeToBytes(sizeStr) {
  if (!sizeStr || typeof sizeStr !== 'string') return null;
  const trimmed = sizeStr.trim();
  if (!trimmed || trimmed === '—' || trimmed === '-') return null;

  const match = trimmed.match(/^(\d+(?:\.\d+)?)\s*(b|bytes|kb|mb|gb|tb|pb)?$/i);
  if (!match) return null;

  const value = parseFloat(match[1]);
  const unit = (match[2] || 'MB').toUpperCase();
  const multipliers = {
    B: 1,
    BYTES: 1,
    KB: 1024,
    MB: 1024 ** 2,
    GB: 1024 ** 3,
    TB: 1024 ** 4,
    PB: 1024 ** 5,
  };
  return Math.round(value * (multipliers[unit] || 1));
}

/**
 * Formats a byte count into a clean human-readable string (e.g. "14.2 GB").
 */
export function formatBytes(bytes) {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return '—';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / 1024 ** idx;
  return `${val >= 100 || idx === 0 ? Math.round(val) : val.toFixed(val % 1 === 0 ? 0 : 1)} ${units[idx]}`;
}

/**
 * Normalizes a user-typed size string (e.g. "15gb" -> "15 GB") or returns "" if empty.
 */
export function normalizeSizeDisplay(sizeStr) {
  if (!sizeStr || !sizeStr.trim()) return '';
  const bytes = parseSizeToBytes(sizeStr);
  if (bytes === null) return sizeStr.trim();
  const match = sizeStr.trim().match(/^(\d+(?:\.\d+)?)\s*(b|bytes|kb|mb|gb|tb|pb)?$/i);
  if (!match) return sizeStr.trim();
  const num = match[1];
  const unit = (match[2] || 'MB').toUpperCase();
  return `${num} ${unit === 'BYTES' ? 'B' : unit}`;
}
