export const STROKE_WIDTH_STORAGE_KEY = 'lal-pdf-editor-stroke-widths-v1';

export const DEFAULT_STROKE_WIDTHS = Object.freeze({
  draw: 2.2,
  pen: 3.2,
  rectangle: 2.5,
  square: 2.5,
  circle: 2.5,
  oval: 2.5,
  line: 2.5,
  arrow: 2.5,
  triangle: 2.5,
  diamond: 2.5,
  pentagon: 2.5,
  hexagon: 2.5,
  star: 2.5,
});

export function getStrokeWidthKey(toolOrAnnotation) {
  const type = typeof toolOrAnnotation === 'string' ? toolOrAnnotation : toolOrAnnotation?.type;
  if (type === 'shape') {
    const shapeType = typeof toolOrAnnotation === 'string' ? '' : toolOrAnnotation?.shapeType;
    return Object.hasOwn(DEFAULT_STROKE_WIDTHS, shapeType) ? shapeType : 'rectangle';
  }
  return Object.hasOwn(DEFAULT_STROKE_WIDTHS, type) ? type : null;
}

export function isStrokeWidthTool(tool) {
  return getStrokeWidthKey(tool) !== null;
}

export function normalizeStrokeWidth(value, fallback = 2.5) {
  if (value === null || value === undefined || typeof value === 'boolean' || (typeof value === 'string' && !value.trim())) return fallback;
  let number;
  try {
    number = Number(value);
  } catch {
    return fallback;
  }
  if (!Number.isFinite(number)) return fallback;
  return Math.round(Math.min(8, Math.max(1, number)) * 10) / 10;
}

export function getStrokeWidth(toolOrAnnotation, preferences = DEFAULT_STROKE_WIDTHS) {
  const key = getStrokeWidthKey(toolOrAnnotation);
  if (!key) return 2.5;
  return normalizeStrokeWidth(preferences?.[key], DEFAULT_STROKE_WIDTHS[key] ?? 2.5);
}

function getBrowserStorage() {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readStrokeWidthPreferences(storage = getBrowserStorage()) {
  const preferences = { ...DEFAULT_STROKE_WIDTHS };
  if (!storage) return preferences;
  try {
    const saved = JSON.parse(storage.getItem(STROKE_WIDTH_STORAGE_KEY) || '{}');
    for (const key of Object.keys(DEFAULT_STROKE_WIDTHS)) {
      if (Object.hasOwn(saved || {}, key)) {
        preferences[key] = normalizeStrokeWidth(saved[key], DEFAULT_STROKE_WIDTHS[key]);
      }
    }
  } catch {
    // Ignore unavailable storage or malformed settings and keep safe defaults.
  }
  return preferences;
}

export function writeStrokeWidthPreferences(preferences, storage = getBrowserStorage()) {
  if (!storage) return false;
  const normalized = { ...DEFAULT_STROKE_WIDTHS };
  for (const key of Object.keys(DEFAULT_STROKE_WIDTHS)) {
    normalized[key] = normalizeStrokeWidth(preferences?.[key], DEFAULT_STROKE_WIDTHS[key]);
  }
  try {
    storage.setItem(STROKE_WIDTH_STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}
