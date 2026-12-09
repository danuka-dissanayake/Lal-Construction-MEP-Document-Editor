import { PDFName, PDFNumber } from 'pdf-lib';

/** Add a blank page that has the same physical/display geometry as a source page. */
export function addPageLike(document, pageIndex) {
  const sourcePage = document.getPage(pageIndex);
  const mediaBox = sourcePage.getMediaBox();
  const page = document.addPage([mediaBox.width, mediaBox.height]);
  page.setMediaBox(mediaBox.x, mediaBox.y, mediaBox.width, mediaBox.height);

  const cropBox = sourcePage.getCropBox();
  page.setCropBox(cropBox.x, cropBox.y, cropBox.width, cropBox.height);
  const bleedBox = sourcePage.getBleedBox();
  page.setBleedBox(bleedBox.x, bleedBox.y, bleedBox.width, bleedBox.height);
  const trimBox = sourcePage.getTrimBox();
  page.setTrimBox(trimBox.x, trimBox.y, trimBox.width, trimBox.height);
  const artBox = sourcePage.getArtBox();
  page.setArtBox(artBox.x, artBox.y, artBox.width, artBox.height);
  page.setRotation(sourcePage.getRotation());

  const userUnit = sourcePage.node.get(PDFName.of('UserUnit'));
  if (userUnit) {
    page.node.set(PDFName.of('UserUnit'), PDFNumber.of(Number(userUnit.toString())));
  }
  return page;
}
