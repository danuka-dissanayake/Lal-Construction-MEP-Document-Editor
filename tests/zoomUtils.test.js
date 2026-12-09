import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampEditorZoom,
  getPinchDistance,
  MAX_EDITOR_ZOOM,
  MIN_EDITOR_ZOOM,
  zoomEditorFromWheel,
} from '../src/zoomUtils.js';

test('editor zoom is clamped to its supported range and keeps tenth-percent precision', () => {
  assert.equal(MIN_EDITOR_ZOOM, 25);
  assert.equal(MAX_EDITOR_ZOOM, 500);
  assert.equal(clampEditorZoom(12), 25);
  assert.equal(clampEditorZoom(840), 500);
  assert.equal(clampEditorZoom(87.26), 87.3);
  assert.equal(clampEditorZoom(Number.NaN), 100);
});

test('Ctrl/Meta-wheel zoom responds exponentially and accounts for wheel delta units', () => {
  assert.ok(zoomEditorFromWheel(100, -120) > 100);
  assert.ok(zoomEditorFromWheel(100, 120) < 100);
  assert.ok(zoomEditorFromWheel(100, -1, 1) > zoomEditorFromWheel(100, -1, 0));
  assert.equal(zoomEditorFromWheel(490, -1000), 500);
  assert.equal(zoomEditorFromWheel(30, 1000), 25);
  assert.equal(zoomEditorFromWheel(100, Number.NaN), 100);
});

test('pinch distance works with touch points and plain coordinate objects', () => {
  assert.equal(getPinchDistance({ clientX: 0, clientY: 0 }, { clientX: 3, clientY: 4 }), 5);
  assert.equal(getPinchDistance({ clientX: 8, clientY: 12 }, { clientX: 8, clientY: 12 }), 0);
});
