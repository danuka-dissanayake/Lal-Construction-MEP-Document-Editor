import test from 'node:test';
import assert from 'node:assert/strict';
import { degrees, PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';

test('PDF.js returns correct viewports for landscape and rotated portrait pages', async () => {
  const source = await PDFDocument.create();
  source.addPage([792, 612]);
  const rotatedPortraitPage = source.addPage([612, 792]);
  rotatedPortraitPage.setRotation(degrees(90));

  const loadingTask = pdfjs.getDocument({
    data: await source.save(),
    useSystemFonts: true,
    isEvalSupported: false,
  });
  const document = await loadingTask.promise;

  try {
    const landscapePage = await document.getPage(1);
    const landscapeViewport = landscapePage.getViewport({ scale: 1, rotation: landscapePage.rotate });
    assert.equal(landscapeViewport.width, 792);
    assert.equal(landscapeViewport.height, 612);
    const userRotatedViewport = landscapePage.getViewport({ scale: 1, rotation: 90 });
    assert.equal(userRotatedViewport.width, 612);
    assert.equal(userRotatedViewport.height, 792);

    const rotatedPage = await document.getPage(2);
    const rotatedViewport = rotatedPage.getViewport({ scale: 1, rotation: rotatedPage.rotate });
    assert.equal(rotatedPage.rotate, 90);
    assert.equal(rotatedViewport.width, 792);
    assert.equal(rotatedViewport.height, 612);
  } finally {
    await loadingTask.destroy();
  }
});
