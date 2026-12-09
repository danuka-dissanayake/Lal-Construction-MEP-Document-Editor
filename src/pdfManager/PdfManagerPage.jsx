import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlertCircle, LoaderCircle } from 'lucide-react';
import { calculatePdfRenderMetrics, getPdfOpenErrorMessage } from './pdfViewerUtils.js';

function normalizeRotation(value) {
  const angle = Number(value);
  if (!Number.isFinite(angle)) return 0;
  return ((Math.round(angle / 90) * 90) % 360 + 360) % 360;
}

export const PdfManagerPage = React.memo(function PdfManagerPage({ pdfDocument, pageNumber, bodyRef, bodySize, fitMode, rotation = 0, active = false }) {
  const recordRef = useRef(null);
  const canvasRefs = useRef([null, null]);
  const setFirstCanvasRef = useCallback((node) => { canvasRefs.current[0] = node; }, []);
  const setSecondCanvasRef = useCallback((node) => { canvasRefs.current[1] = node; }, []);
  const renderTaskRef = useRef(null);
  const renderSequenceRef = useRef(0);
  const visibleCanvasIndexRef = useRef(0);
  const displayedCanvasIndexRef = useRef(0);
  const [visibleCanvasIndex, setVisibleCanvasIndex] = useState(0);
  const [near, setNear] = useState(pageNumber === 1);
  const [pdfPage, setPdfPage] = useState(null);
  const [knownPageSize, setKnownPageSize] = useState({ width: 612, height: 792 });
  const [pageLoadError, setPageLoadError] = useState('');
  const [hasRenderedPage, setHasRenderedPage] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState('');
  const [pageLoadVersion, setPageLoadVersion] = useState(0);
  const [renderVersion, setRenderVersion] = useState(0);
  const shouldLoad = near || active;
  const pageRotation = normalizeRotation((Number(pdfPage?.rotate) || 0) + rotation);
  const baseViewport = pdfPage?.getViewport({ scale: 1, rotation: pageRotation }) || null;
  const basePageWidth = baseViewport?.width;
  const basePageHeight = baseViewport?.height;

  useLayoutEffect(() => {
    if (!Number.isFinite(basePageWidth) || !Number.isFinite(basePageHeight)) return;
    setKnownPageSize((current) => (Math.abs(current.width - basePageWidth) < 0.01 && Math.abs(current.height - basePageHeight) < 0.01
      ? current
      : { width: basePageWidth, height: basePageHeight }));
  }, [basePageWidth, basePageHeight]);

  const metrics = baseViewport && bodySize.width > 0 && bodySize.height > 0
    ? calculatePdfRenderMetrics({
      pageWidth: baseViewport.width,
      pageHeight: baseViewport.height,
      containerWidth: bodySize.width,
      containerHeight: bodySize.height,
      fitMode,
      devicePixelRatio: window.devicePixelRatio || 1,
    })
    : null;
  const estimatedMetrics = bodySize.width > 0 && bodySize.height > 0
    ? calculatePdfRenderMetrics({
      pageWidth: knownPageSize.width,
      pageHeight: knownPageSize.height,
      containerWidth: bodySize.width,
      containerHeight: bodySize.height,
      fitMode,
      devicePixelRatio: 1,
    })
    : null;
  const frameWidth = metrics?.cssWidth || estimatedMetrics?.cssWidth || 612;
  const frameHeight = metrics?.cssHeight || estimatedMetrics?.cssHeight || 792;

  useEffect(() => {
    const node = recordRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (entry) setNear(entry.isIntersecting);
    }, { root: bodyRef.current || null, rootMargin: '1600px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [bodyRef]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') setNear(pageNumber === 1 || active);
  }, [pageNumber, active]);

  useEffect(() => {
    let current = true;
    setPdfPage(null);
    setPageLoadError('');
    setRenderError('');
    if (!pdfDocument || !shouldLoad) return () => { current = false; };
    pdfDocument.getPage(pageNumber).then((page) => {
      if (current) setPdfPage(page);
    }).catch((error) => {
      if (current) {
        console.warn(`Could not load PDF Manager page ${pageNumber}`, error);
        setPageLoadError(getPdfOpenErrorMessage(error));
      }
    });
    return () => { current = false; };
  }, [pdfDocument, pageNumber, shouldLoad, pageLoadVersion]);

  useLayoutEffect(() => {
    if (!shouldLoad) {
      visibleCanvasIndexRef.current = 0;
      displayedCanvasIndexRef.current = 0;
      if (visibleCanvasIndex !== 0) setVisibleCanvasIndex(0);
      if (hasRenderedPage) setHasRenderedPage(false);
      return;
    }
    const previousIndex = displayedCanvasIndexRef.current;
    if (previousIndex === visibleCanvasIndex) return;
    const previousCanvas = canvasRefs.current[previousIndex];
    if (previousCanvas) {
      previousCanvas.width = 0;
      previousCanvas.height = 0;
    }
    displayedCanvasIndexRef.current = visibleCanvasIndex;
  }, [visibleCanvasIndex, shouldLoad, hasRenderedPage]);

  useEffect(() => {
    if (!pdfDocument || !shouldLoad || !pdfPage || !metrics) {
      setRendering(false);
      return undefined;
    }

    let current = true;
    let renderTask;
    let targetIndex = -1;
    const renderId = renderSequenceRef.current + 1;
    renderSequenceRef.current = renderId;
    const isCurrentRender = () => current && renderSequenceRef.current === renderId;

    const renderPage = async () => {
      setRendering(true);
      setRenderError('');
      try {
        // PDF.js keeps a canvas busy until a canceled task's promise settles.
        const previousTask = renderTaskRef.current;
        if (previousTask) {
          previousTask.cancel();
          try { await previousTask.promise; } catch {}
          if (renderTaskRef.current === previousTask) renderTaskRef.current = null;
        }
        if (!isCurrentRender()) return;

        targetIndex = visibleCanvasIndexRef.current === 0 ? 1 : 0;
        const canvas = canvasRefs.current[targetIndex];
        if (!canvas) throw new Error('The PDF viewer could not allocate a display buffer.');
        canvas.width = metrics.pixelWidth;
        canvas.height = metrics.pixelHeight;
        const context = canvas.getContext('2d', { alpha: false });
        if (!context) throw new Error('Your browser could not allocate a canvas for this PDF page.');
        const viewport = pdfPage.getViewport({ scale: metrics.renderScale, rotation: pageRotation });
        renderTask = pdfPage.render({ canvasContext: context, viewport, background: 'rgb(255, 255, 255)' });
        renderTaskRef.current = renderTask;
        await renderTask.promise;
        if (renderTaskRef.current === renderTask) renderTaskRef.current = null;
        if (!isCurrentRender() || !canvasRefs.current[targetIndex]) return;

        visibleCanvasIndexRef.current = targetIndex;
        setVisibleCanvasIndex(targetIndex);
        setHasRenderedPage(true);
      } catch (error) {
        if (renderTask && renderTaskRef.current === renderTask) renderTaskRef.current = null;
        if (targetIndex >= 0 && targetIndex !== visibleCanvasIndexRef.current) {
          const failedCanvas = canvasRefs.current[targetIndex];
          if (failedCanvas) {
            failedCanvas.width = 0;
            failedCanvas.height = 0;
          }
        }
        if (isCurrentRender() && error?.name !== 'RenderingCancelledException') {
          console.warn(`Could not render PDF Manager page ${pageNumber}`, error);
          setRenderError(error?.message || 'This page could not be displayed. Try rotating the page or changing the fit mode.');
        }
      } finally {
        if (isCurrentRender()) setRendering(false);
      }
    };

    void renderPage();
    return () => {
      current = false;
      renderTask?.cancel();
      if (renderSequenceRef.current === renderId) renderSequenceRef.current += 1;
    };
  }, [pdfDocument, pageNumber, shouldLoad, pdfPage, bodySize.width, bodySize.height, fitMode, pageRotation, renderVersion]);

  return (
    <article className="manager-viewer-page-record" data-page-number={pageNumber} ref={recordRef}>
      <div
        className="manager-viewer-page-frame"
        style={{ width: `${frameWidth}px`, height: `${frameHeight}px` }}
        role="img"
        aria-label={`Page ${pageNumber}`}
      >
        {!hasRenderedPage && !pageLoadError && !renderError && (
          <div className={`manager-viewer-page-placeholder ${shouldLoad ? 'is-loading' : ''}`}>
            {shouldLoad && <><LoaderCircle className="manager-spin" size={22} /><span>Loading page {pageNumber}…</span></>}
          </div>
        )}
        {shouldLoad && pdfPage && (
          <>
            <canvas ref={setFirstCanvasRef} className={hasRenderedPage && visibleCanvasIndex === 0 ? 'is-visible' : ''} aria-hidden="true" />
            <canvas ref={setSecondCanvasRef} className={hasRenderedPage && visibleCanvasIndex === 1 ? 'is-visible' : ''} aria-hidden="true" />
          </>
        )}
        {rendering && hasRenderedPage && <span className="manager-viewer-page-rendering"><LoaderCircle className="manager-spin" size={13} />Updating page…</span>}
        {pageLoadError && <div className="manager-pdf-render-error" role="alert"><AlertCircle size={18} /><span>{pageLoadError}</span><button type="button" className="manager-secondary-button" onClick={() => setPageLoadVersion((value) => value + 1)}>Retry page</button></div>}
        {renderError && <div className="manager-pdf-render-error" role="alert"><AlertCircle size={18} /><span>{renderError}</span><button type="button" className="manager-secondary-button" onClick={() => setRenderVersion((value) => value + 1)}>Retry page</button></div>}
      </div>
    </article>
  );
});
