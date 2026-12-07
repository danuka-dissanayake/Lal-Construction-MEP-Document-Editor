const MAX_CSS_SCALE = 4;
const MAX_DEVICE_SCALE = 2;
const MAX_CANVAS_DIMENSION = 16_384;
const MAX_CANVAS_PIXELS = 8 * 1024 * 1024;

/**
 * Calculate safe CSS and backing-canvas dimensions for a PDF.js page viewport.
 * The canvas memory budget is intentionally conservative for mobile browsers.
 */
export function calculatePdfCanvasMetrics({ pageWidth, pageHeight, cssScale = 1, devicePixelRatio = 1 }) {
  const width = Number(pageWidth);
  const height = Number(pageHeight);
  const requestedScale = Number(cssScale);
  if (![width, height, requestedScale].every(Number.isFinite) || width <= 0 || height <= 0 || requestedScale <= 0) {
    return null;
  }

  const logicalScale = Math.min(MAX_CSS_SCALE, requestedScale);
  const pixelRatio = Math.min(MAX_DEVICE_SCALE, Math.max(1, Number(devicePixelRatio) || 1));
  const requestedPixelWidth = width * logicalScale * pixelRatio;
  const requestedPixelHeight = height * logicalScale * pixelRatio;
  const maxScaleForDimension = Math.min(
    (MAX_CANVAS_DIMENSION - 1) / requestedPixelWidth,
    (MAX_CANVAS_DIMENSION - 1) / requestedPixelHeight,
  );
  // Reserve a small edge margin for rounding each canvas dimension upward.
  const safePixelBudget = MAX_CANVAS_PIXELS - 2 * MAX_CANVAS_DIMENSION;
  const maxScaleForArea = Math.sqrt(safePixelBudget / (requestedPixelWidth * requestedPixelHeight));
  const outputScale = pixelRatio * Math.min(1, maxScaleForDimension, maxScaleForArea);
  const renderScale = logicalScale * outputScale;

  return {
    cssScale: logicalScale,
    outputScale,
    renderScale,
    cssWidth: width * logicalScale,
    cssHeight: height * logicalScale,
    pixelWidth: Math.max(1, Math.ceil(width * renderScale)),
    pixelHeight: Math.max(1, Math.ceil(height * renderScale)),
  };
}

/**
 * Resolve a PDF page's CSS size and backing-canvas resolution for the current
 * viewer viewport. Dimensions should come from a PDF.js viewport at scale 1,
 * after applying the page's intrinsic and user rotation.
 */
export function calculatePdfRenderMetrics({
  pageWidth,
  pageHeight,
  containerWidth,
  containerHeight,
  fitMode = 'page',
  devicePixelRatio = 1,
  horizontalPadding = 36,
  verticalPadding = 44,
}) {
  const width = Number(pageWidth);
  const height = Number(pageHeight);
  const availableWidth = Number(containerWidth) - Number(horizontalPadding);
  const availableHeight = Number(containerHeight) - Number(verticalPadding);

  if (![width, height, availableWidth, availableHeight].every(Number.isFinite)
    || width <= 0 || height <= 0 || availableWidth <= 0 || availableHeight <= 0) {
    return null;
  }

  const widthScale = availableWidth / width;
  const heightScale = availableHeight / height;
  const requestedCssScale = fitMode === 'width' ? widthScale : Math.min(widthScale, heightScale);
  return calculatePdfCanvasMetrics({
    pageWidth: width,
    pageHeight: height,
    cssScale: requestedCssScale,
    devicePixelRatio,
  });
}

export function getPdfOpenErrorMessage(error) {
  if (error?.name === 'PasswordException') return 'This PDF is password-protected. Enter its password to open it.';
  if (error?.name === 'InvalidPDFException') return 'This file could not be read as a PDF. It may be damaged or use an unsupported format.';
  if (error?.name === 'MissingPDFException') return 'This PDF could not be found in storage.';
  if (error?.name === 'UnexpectedResponseException') return 'The PDF could not be downloaded. Check your connection and try again.';
  return error?.message || 'This PDF could not be opened. Try downloading it or re-exporting it as a standard PDF.';
}
