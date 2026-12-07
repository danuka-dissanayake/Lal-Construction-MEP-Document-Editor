import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePdfCanvasMetrics, calculatePdfRenderMetrics, getPdfOpenErrorMessage } from '../src/pdfManager/pdfViewerUtils.js';

test('fit-page scales landscape pages to fit both available dimensions', () => {
  const metrics = calculatePdfRenderMetrics({
    pageWidth: 792,
    pageHeight: 612,
    containerWidth: 820,
    containerHeight: 680,
    fitMode: 'page',
    devicePixelRatio: 1,
  });

  assert.ok(metrics);
  assert.ok(metrics.cssWidth <= 820 - 36);
  assert.ok(metrics.cssHeight <= 680 - 44);
  assert.ok(metrics.cssWidth > metrics.cssHeight);
});

test('fit-width fills the viewer width while retaining page proportions', () => {
  const metrics = calculatePdfRenderMetrics({
    pageWidth: 792,
    pageHeight: 612,
    containerWidth: 820,
    containerHeight: 450,
    fitMode: 'width',
    devicePixelRatio: 1,
  });

  assert.ok(metrics);
  assert.ok(Math.abs(metrics.cssWidth - (820 - 36)) < 0.01);
  assert.ok(Math.abs(metrics.cssWidth / metrics.cssHeight - 792 / 612) < 0.0001);
  assert.ok(metrics.cssHeight > 450 - 44);
});

test('device-pixel scaling sharpens output without changing the CSS layout size', () => {
  const input = {
    pageWidth: 612,
    pageHeight: 792,
    containerWidth: 900,
    containerHeight: 1000,
    fitMode: 'page',
  };
  const standard = calculatePdfRenderMetrics({ ...input, devicePixelRatio: 1 });
  const retina = calculatePdfRenderMetrics({ ...input, devicePixelRatio: 2 });

  assert.equal(retina.cssWidth, standard.cssWidth);
  assert.equal(retina.cssHeight, standard.cssHeight);
  assert.equal(retina.outputScale, 2);
  assert.ok(Math.abs(retina.pixelWidth - standard.pixelWidth * 2) <= 1);
});

test('manual editor zoom is preserved while backing-store resolution is capped', () => {
  const metrics = calculatePdfCanvasMetrics({
    pageWidth: 612 * 2,
    pageHeight: 792 * 2,
    cssScale: 1,
    devicePixelRatio: 3,
  });

  assert.ok(metrics);
  assert.equal(metrics.cssWidth, 1224);
  assert.equal(metrics.cssHeight, 1584);
  assert.ok(metrics.outputScale <= 2);
  assert.ok(metrics.pixelWidth <= 16_384);
  assert.ok(metrics.pixelHeight <= 16_384);
});

test('very large pages stay within conservative canvas dimension and memory limits', () => {
  const metrics = calculatePdfRenderMetrics({
    pageWidth: 20_000,
    pageHeight: 20_000,
    containerWidth: 16_000,
    containerHeight: 16_000,
    fitMode: 'width',
    devicePixelRatio: 2,
  });

  assert.ok(metrics);
  assert.ok(metrics.pixelWidth <= 16_384);
  assert.ok(metrics.pixelHeight <= 16_384);
  assert.ok(metrics.pixelWidth * metrics.pixelHeight <= 8 * 1024 * 1024);
});

test('invalid viewer or page dimensions are rejected safely', () => {
  assert.equal(calculatePdfRenderMetrics({ pageWidth: 0, pageHeight: 612, containerWidth: 800, containerHeight: 600 }), null);
  assert.equal(calculatePdfRenderMetrics({ pageWidth: 612, pageHeight: 792, containerWidth: 20, containerHeight: 30 }), null);
});

test('PDF open errors explain password and damaged-file cases', () => {
  assert.match(getPdfOpenErrorMessage({ name: 'PasswordException' }), /password-protected/i);
  assert.match(getPdfOpenErrorMessage({ name: 'InvalidPDFException' }), /damaged/i);
});
