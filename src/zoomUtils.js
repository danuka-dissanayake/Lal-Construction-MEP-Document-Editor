export const MIN_EDITOR_ZOOM = 25;
export const MAX_EDITOR_ZOOM = 500;
const WHEEL_ZOOM_SENSITIVITY = 0.001;

export function clampEditorZoom(value) {
  const zoom = Number(value);
  if (!Number.isFinite(zoom)) return 100;
  return Math.round(Math.min(MAX_EDITOR_ZOOM, Math.max(MIN_EDITOR_ZOOM, zoom)) * 10) / 10;
}

export function zoomEditorFromWheel(currentZoom, deltaY, deltaMode = 0, pageSize = 800) {
  const unit = deltaMode === 1 ? 16 : deltaMode === 2 ? Math.max(1, Number(pageSize) || 800) : 1;
  const delta = Number(deltaY) * unit;
  if (!Number.isFinite(delta)) return clampEditorZoom(currentZoom);
  return clampEditorZoom(Number(currentZoom) * Math.exp(-delta * WHEEL_ZOOM_SENSITIVITY));
}

export function getPinchDistance(firstTouch, secondTouch) {
  return Math.hypot(secondTouch.clientX - firstTouch.clientX, secondTouch.clientY - firstTouch.clientY);
}
