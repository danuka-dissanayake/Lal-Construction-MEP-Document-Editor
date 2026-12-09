function toPdfPoint(viewport, x, y) {
  if (!viewport || typeof viewport.convertToPdfPoint !== 'function') {
    throw new TypeError('A PDF.js viewport is required to map annotation coordinates.');
  }
  const [pdfX, pdfY] = viewport.convertToPdfPoint(x, y);
  return { x: pdfX, y: pdfY };
}

export function mapViewportPointToPdf(viewport, point) {
  return toPdfPoint(viewport, point.x, point.y);
}

export function mapNormalizedPointToPdf(viewport, point) {
  return toPdfPoint(viewport, point.x * viewport.width, point.y * viewport.height);
}

export function mapViewportRectToPdf(viewport, rectangle) {
  const x1 = rectangle.x;
  const y1 = rectangle.y;
  const x2 = x1 + rectangle.width;
  const y2 = y1 + rectangle.height;
  const corners = [
    toPdfPoint(viewport, x1, y1),
    toPdfPoint(viewport, x2, y1),
    toPdfPoint(viewport, x1, y2),
    toPdfPoint(viewport, x2, y2),
  ];
  const xs = corners.map(({ x }) => x);
  const ys = corners.map(({ y }) => y);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const bottom = Math.min(...ys);
  const top = Math.max(...ys);
  return { x: left, y: bottom, width: right - left, height: top - bottom };
}

export function mapNormalizedRectToPdf(viewport, rectangle) {
  return mapViewportRectToPdf(viewport, {
    x: rectangle.x * viewport.width,
    y: rectangle.y * viewport.height,
    width: rectangle.width * viewport.width,
    height: rectangle.height * viewport.height,
  });
}

export function getPdfTextRotation(viewport) {
  const start = toPdfPoint(viewport, 0, 0);
  const alongDisplayX = toPdfPoint(viewport, 1, 0);
  return Math.atan2(alongDisplayX.y - start.y, alongDisplayX.x - start.x) * (180 / Math.PI);
}

export function getPdfUserUnit(pageOrValue) {
  const rawValue = typeof pageOrValue === 'object' && pageOrValue !== null
    ? pageOrValue.userUnit
    : pageOrValue;
  const value = Number(rawValue);
  return Number.isFinite(value) && value > 0 ? value : 1;
}

export function toPdfUserUnits(displayValue, userUnit = 1) {
  return displayValue / getPdfUserUnit(userUnit);
}
