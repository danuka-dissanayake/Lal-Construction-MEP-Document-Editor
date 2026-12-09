import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STROKE_WIDTHS,
  STROKE_WIDTH_STORAGE_KEY,
  getStrokeWidth,
  getStrokeWidthKey,
  isStrokeWidthTool,
  normalizeStrokeWidth,
  readStrokeWidthPreferences,
  writeStrokeWidthPreferences,
} from '../src/toolStylePreferences.js';

class MemoryStorage {
  values = new Map();

  getItem(key) {
    return this.values.get(key) ?? null;
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }
}

test('stroke-width defaults remain distinct for freehand tools and shapes', () => {
  assert.equal(getStrokeWidth('draw'), 2.2);
  assert.equal(getStrokeWidth('pen'), 3.2);
  assert.equal(getStrokeWidth('shape'), 2.5);
  assert.equal(getStrokeWidth('line'), 2.5);
  assert.equal(getStrokeWidth({ type: 'shape', shapeType: 'star' }), 2.5);

  assert.equal(getStrokeWidthKey('shape'), 'rectangle');
  assert.equal(getStrokeWidthKey({ type: 'shape', shapeType: 'circle' }), 'circle');
  assert.equal(getStrokeWidthKey({ type: 'shape', shapeType: 'unknown' }), 'rectangle');
  assert.equal(isStrokeWidthTool('pen'), true);
  assert.equal(isStrokeWidthTool('text'), false);
});

test('stroke widths are clamped to the editor range and normalized to a tenth of a pixel', () => {
  assert.equal(normalizeStrokeWidth(2.26), 2.3);
  assert.equal(normalizeStrokeWidth(1.24), 1.2);
  assert.equal(normalizeStrokeWidth(8.9), 8);
  assert.equal(normalizeStrokeWidth(Number.NaN, 3.2), 3.2);
  assert.equal(normalizeStrokeWidth(null, 3.2), 3.2);
  assert.equal(normalizeStrokeWidth('not a width', 2.2), 2.2);
});

test('tool thickness preferences persist independently and reload from storage', () => {
  const storage = new MemoryStorage();
  const preferences = { ...DEFAULT_STROKE_WIDTHS, draw: 1.5, pen: 5.5, rectangle: 4 };

  assert.equal(writeStrokeWidthPreferences(preferences, storage), true);
  assert.ok(storage.getItem(STROKE_WIDTH_STORAGE_KEY));

  const reloaded = readStrokeWidthPreferences(storage);
  assert.equal(getStrokeWidth('draw', reloaded), 1.5);
  assert.equal(getStrokeWidth('pen', reloaded), 5.5);
  assert.equal(getStrokeWidth('shape', reloaded), 4);
  assert.equal(getStrokeWidth('circle', reloaded), 2.5);
});

test('invalid or out-of-range stored values fall back safely', () => {
  const storage = new MemoryStorage();
  storage.setItem(STROKE_WIDTH_STORAGE_KEY, JSON.stringify({ draw: 0.2, pen: 12, circle: 'invalid', unknown: 6 }));

  const preferences = readStrokeWidthPreferences(storage);
  assert.equal(preferences.draw, 1);
  assert.equal(preferences.pen, 8);
  assert.equal(preferences.circle, DEFAULT_STROKE_WIDTHS.circle);
  assert.equal(Object.hasOwn(preferences, 'unknown'), false);

  storage.setItem(STROKE_WIDTH_STORAGE_KEY, '{not valid JSON');
  assert.deepEqual(readStrokeWidthPreferences(storage), { ...DEFAULT_STROKE_WIDTHS });
});

test('storage failures do not break editor defaults', () => {
  const blockedStorage = {
    getItem() { throw new Error('storage denied'); },
    setItem() { throw new Error('storage denied'); },
  };

  assert.deepEqual(readStrokeWidthPreferences(blockedStorage), { ...DEFAULT_STROKE_WIDTHS });
  assert.equal(writeStrokeWidthPreferences(DEFAULT_STROKE_WIDTHS, blockedStorage), false);
  assert.equal(writeStrokeWidthPreferences(DEFAULT_STROKE_WIDTHS, null), false);
});
