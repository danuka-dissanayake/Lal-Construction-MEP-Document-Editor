import test from 'node:test';
import assert from 'node:assert/strict';
import { degrees, PDFDocument, PDFName, PDFNumber } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  getPdfTextRotation,
  getPdfUserUnit,
  mapNormalizedPointToPdf,
  mapNormalizedRectToPdf,
  mapViewportRectToPdf,
  normalizePageRotation,
  toPdfUserUnits,
  transformAnnotationBetweenViewports,
  transformNormalizedPointBetweenViewports,
} from '../src/pdfAnnotationGeometry.js';
import { addPageLike } from '../src/pdfPageGeometry.js';

const PAGE_SPECS = [
  { name: 'A4 portrait', width: 595.28, height: 841.89, rotation: 0, crop: [12, 18, 570, 805] },
  { name: 'A3 landscape', width: 1190.55, height: 841.89, rotation: 90 },
  { name: 'A5 portrait', width: 419.53, height: 595.28, rotation: 180 },
  { name: 'custom rotated plan', width: 1684, height: 1191, rotation: 270, crop: [8, 11, 1668, 1175] },
  { name: 'custom user-unit page', width: 900, height: 1300, rotation: 90, userUnit: 2 },
];

function assertClose(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) < 0.001, `${message}: expected ${expected}, received ${actual}`);
}

async function makePdfJsDocument() {
  const pdf = await PDFDocument.create();
  for (const spec of PAGE_SPECS) {
    const page = pdf.addPage([spec.width, spec.height]);
    if (spec.crop) page.setCropBox(...spec.crop);
    if (spec.rotation) page.setRotation(degrees(spec.rotation));
    if (spec.userUnit) page.node.set(PDFName.of('UserUnit'), PDFNumber.of(spec.userUnit));
  }
  const bytes = await pdf.save();
  return pdfjsLib.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false }).promise;
}

test('normalized annotation coordinates stay attached to A4, A3, A5, and custom pages at every zoom', async (context) => {
  const document = await makePdfJsDocument();
  context.after(() => document.destroy());
  const normalizedPoint = { x: 0.27, y: 0.63 };
  const normalizedRect = { x: 0.14, y: 0.22, width: 0.31, height: 0.17 };

  for (const [index, spec] of PAGE_SPECS.entries()) {
    const page = await document.getPage(index + 1);
    const baseViewport = page.getViewport({ scale: 1 });
    const expectedPoint = mapNormalizedPointToPdf(baseViewport, normalizedPoint);
    const expectedRect = mapNormalizedRectToPdf(baseViewport, normalizedRect);
    assert.ok(baseViewport.width > 0 && baseViewport.height > 0, `${spec.name} has a positive visible viewport`);

    for (const scale of [0.4, 0.82, 1.75]) {
      const zoomedViewport = page.getViewport({ scale });
      const point = mapNormalizedPointToPdf(zoomedViewport, normalizedPoint);
      const rect = mapNormalizedRectToPdf(zoomedViewport, normalizedRect);
      assertClose(point.x, expectedPoint.x, `${spec.name} point x at zoom ${scale}`);
      assertClose(point.y, expectedPoint.y, `${spec.name} point y at zoom ${scale}`);
      assertClose(rect.x, expectedRect.x, `${spec.name} box x at zoom ${scale}`);
      assertClose(rect.y, expectedRect.y, `${spec.name} box y at zoom ${scale}`);
      assertClose(rect.width, expectedRect.width, `${spec.name} box width at zoom ${scale}`);
      assertClose(rect.height, expectedRect.height, `${spec.name} box height at zoom ${scale}`);
    }
  }
});

test('rotated and cropped pages map their visible corners to the correct PDF crop-box corners', async (context) => {
  const document = await makePdfJsDocument();
  context.after(() => document.destroy());

  for (const [index, spec] of PAGE_SPECS.entries()) {
    const page = await document.getPage(index + 1);
    const viewport = page.getViewport({ scale: 1 });
    const rect = mapViewportRectToPdf(viewport, { x: 0, y: 0, width: viewport.width, height: viewport.height });
    const crop = spec.crop || [0, 0, spec.width, spec.height];
    assertClose(rect.x, crop[0], `${spec.name} crop left`);
    assertClose(rect.y, crop[1], `${spec.name} crop bottom`);
    assertClose(rect.width, crop[2], `${spec.name} crop width`);
    assertClose(rect.height, crop[3], `${spec.name} crop height`);
  }
});

test('view-only page rotations keep annotations attached to the same PDF content', async (context) => {
  const document = await makePdfJsDocument();
  context.after(() => document.destroy());
  const sourcePoint = { x: 0.23, y: 0.37 };
  const sourcePolygonPoints = [sourcePoint, { x: 0.61, y: 0.42 }, { x: 0.48, y: 0.76 }];

  for (let index = 0; index < PAGE_SPECS.length; index += 1) {
    const page = await document.getPage(index + 1);
    const startingRotation = normalizePageRotation(Number(page.rotate) || 0);
    const sourceViewport = page.getViewport({ scale: 1, rotation: startingRotation });
    for (const step of [90, 180, 270]) {
      const targetViewport = page.getViewport({ scale: 1, rotation: normalizePageRotation(startingRotation + step) });
      const transformedPoint = transformNormalizedPointBetweenViewports(sourcePoint, sourceViewport, targetViewport);
      const originalPdfPoint = mapNormalizedPointToPdf(sourceViewport, sourcePoint);
      const transformedPdfPoint = mapNormalizedPointToPdf(targetViewport, transformedPoint);
      assertClose(transformedPdfPoint.x, originalPdfPoint.x, `${PAGE_SPECS[index].name} rotated point x at ${step}`);
      assertClose(transformedPdfPoint.y, originalPdfPoint.y, `${PAGE_SPECS[index].name} rotated point y at ${step}`);

      const transformedAnnotation = transformAnnotationBetweenViewports({
        pageIndex: index,
        type: 'pen',
        x: 0.23,
        y: 0.37,
        w: 0.38,
        h: 0.39,
        points: sourcePolygonPoints,
      }, sourceViewport, targetViewport);
      assert.equal(transformedAnnotation.pageIndex, index);
      for (const [pointIndex, transformed] of transformedAnnotation.points.entries()) {
        const expected = mapNormalizedPointToPdf(sourceViewport, sourcePolygonPoints[pointIndex]);
        const actual = mapNormalizedPointToPdf(targetViewport, transformed);
        assertClose(actual.x, expected.x, `${PAGE_SPECS[index].name} polygon point ${pointIndex} x at ${step}`);
        assertClose(actual.y, expected.y, `${PAGE_SPECS[index].name} polygon point ${pointIndex} y at ${step}`);
      }
    }
  }
});

test('page rotation values normalize to quarter turns', () => {
  assert.equal(normalizePageRotation(90), 90);
  assert.equal(normalizePageRotation(-90), 270);
  assert.equal(normalizePageRotation(450), 90);
  assert.equal(normalizePageRotation(83), 90);
  assert.equal(normalizePageRotation(Number.NaN), 0);
});

test('export rotation composes with a page\'s existing PDF rotation', async (context) => {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  page.setRotation(degrees(90));
  page.setRotation(degrees(normalizePageRotation(page.getRotation().angle + 90)));
  const loaded = await pdfjsLib.getDocument({ data: new Uint8Array(await pdf.save()), isEvalSupported: false }).promise;
  context.after(() => loaded.destroy());
  const rotatedPage = await loaded.getPage(1);
  const viewport = rotatedPage.getViewport({ scale: 1, rotation: rotatedPage.rotate });
  assert.equal(rotatedPage.rotate, 180);
  assert.equal(viewport.width, 612);
  assert.equal(viewport.height, 792);
});

test('PDF text baseline rotation follows the page viewport so exported text stays upright', async (context) => {
  const document = await makePdfJsDocument();
  context.after(() => document.destroy());
  const expected = [0, 90, 180, -90, 90];

  for (const [index, expectedAngle] of expected.entries()) {
    const page = await document.getPage(index + 1);
    assertClose(getPdfTextRotation(page.getViewport({ scale: 1 })), expectedAngle, `${PAGE_SPECS[index].name} text angle`);
  }
});

test('non-default UserUnit is respected when mapping export stroke and text sizes', async (context) => {
  const document = await makePdfJsDocument();
  context.after(() => document.destroy());
  const page = await document.getPage(PAGE_SPECS.length);

  assert.equal(getPdfUserUnit(page), 2);
  assert.equal(toPdfUserUnits(8, getPdfUserUnit(page)), 4);
  assert.equal(getPdfUserUnit({ userUnit: 0 }), 1);
  assert.equal(getPdfUserUnit(undefined), 1);
});

test('new blank pages inherit the selected page size, crop, rotation, and user unit', async (context) => {
  const pdf = await PDFDocument.create();
  const source = pdf.addPage([1684, 1191]);
  source.setMediaBox(4, 7, 1684, 1191);
  source.setCropBox(24, 47, 1600, 1100);
  source.setBleedBox(34, 57, 1580, 1080);
  source.setTrimBox(44, 67, 1560, 1060);
  source.setArtBox(54, 77, 1540, 1040);
  source.setRotation(degrees(270));
  source.node.set(PDFName.of('UserUnit'), PDFNumber.of(2));

  const added = addPageLike(pdf, 0);
  assert.deepEqual(added.getMediaBox(), source.getMediaBox());
  assert.deepEqual(added.getCropBox(), source.getCropBox());
  assert.deepEqual(added.getBleedBox(), source.getBleedBox());
  assert.deepEqual(added.getTrimBox(), source.getTrimBox());
  assert.deepEqual(added.getArtBox(), source.getArtBox());
  assert.equal(added.getRotation().angle, source.getRotation().angle);
  assert.equal(Number(added.node.get(PDFName.of('UserUnit')).toString()), 2);

  const loaded = await pdfjsLib.getDocument({ data: new Uint8Array(await pdf.save()), isEvalSupported: false }).promise;
  context.after(() => loaded.destroy());
  const originalViewport = (await loaded.getPage(1)).getViewport({ scale: 1 });
  const addedViewport = (await loaded.getPage(2)).getViewport({ scale: 1 });
  assertClose(addedViewport.width, originalViewport.width, 'added page viewport width');
  assertClose(addedViewport.height, originalViewport.height, 'added page viewport height');
});
