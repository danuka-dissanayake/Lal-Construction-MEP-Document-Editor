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

export function mapPdfPointToNormalized(viewport, point) {
  if (!viewport || typeof viewport.convertToViewportPoint !== 'function') {
    throw new TypeError('A PDF.js viewport is required to map page coordinates.');
  }
  const [x, y] = viewport.convertToViewportPoint(point.x, point.y);
  return { x: x / viewport.width, y: y / viewport.height };
}

export function transformNormalizedPointBetweenViewports(point, sourceViewport, targetViewport) {
  return mapPdfPointToNormalized(targetViewport, mapNormalizedPointToPdf(sourceViewport, point));
}

export function transformAnnotationBetweenViewports(annotation, sourceViewport, targetViewport) {
  const corners = [
    { x: annotation.x, y: annotation.y },
    { x: annotation.x + annotation.w, y: annotation.y },
    { x: annotation.x, y: annotation.y + annotation.h },
    { x: annotation.x + annotation.w, y: annotation.y + annotation.h },
  ].map((point) => transformNormalizedPointBetweenViewports(point, sourceViewport, targetViewport));
  const minX = Math.min(...corners.map(({ x }) => x));
  const maxX = Math.max(...corners.map(({ x }) => x));
  const minY = Math.min(...corners.map(({ y }) => y));
  const maxY = Math.max(...corners.map(({ y }) => y));
  return {
    ...annotation,
    x: minX,
    y: minY,
    w: maxX - minX,
    h: maxY - minY,
    points: Array.isArray(annotation.points)
      ? annotation.points.map((point) => transformNormalizedPointBetweenViewports(point, sourceViewport, targetViewport))
      : annotation.points,
  };
}

export function normalizePageRotation(value) {
  const angle = Number(value);
  if (!Number.isFinite(angle)) return 0;
  return ((Math.round(angle / 90) * 90) % 360 + 360) % 360;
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
