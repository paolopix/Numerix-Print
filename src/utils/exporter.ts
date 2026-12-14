import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import {
  ExportConfig,
  LayoutConfig,
  NumericFieldConfig,
  RangeConfig,
} from '../types';
import {
  drawRenderedCanvasInSlot,
  renderVariantToCanvas,
  writeRotated90Canvas,
} from './canvasRenderer';
import {
  calculateA4Layout,
  computeSequenceValues,
  mmToPx,
} from './layoutMath';

export interface ExportProgress {
  current: number;
  total: number;
  stage: string;
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function drawVectorCropMarksOnPdf(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  pageW: number,
  pageH: number
): void {
  const markLen = 2.5;
  const offset = 0.8;
  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.18);

  const drawSegment = (x1: number, y1: number, x2: number, y2: number) => {
    if (
      x1 >= 0 &&
      x2 >= 0 &&
      x1 <= pageW &&
      x2 <= pageW &&
      y1 >= 0 &&
      y2 >= 0 &&
      y1 <= pageH &&
      y2 <= pageH
    ) {
      doc.line(x1, y1, x2, y2);
    }
  };

  // Top-left
  drawSegment(x - offset - markLen, y, x - offset, y);
  drawSegment(x, y - offset - markLen, x, y - offset);
  // Top-right
  drawSegment(x + w + offset, y, x + w + offset + markLen, y);
  drawSegment(x + w, y - offset - markLen, x + w, y - offset);
  // Bottom-left
  drawSegment(x - offset - markLen, y + h, x - offset, y + h);
  drawSegment(x, y + h + offset, x, y + h + offset + markLen);
  // Bottom-right
  drawSegment(x + w + offset, y + h, x + w + offset + markLen, y + h);
  drawSegment(x + w, y + h + offset, x + w, y + h + offset + markLen);
}

function drawCropMarksOnCanvas(
  ctx: CanvasRenderingContext2D,
  xPx: number,
  yPx: number,
  wPx: number,
  hPx: number,
  dpi: number
): void {
  const markLen = mmToPx(2.5, dpi);
  const offset = mmToPx(0.8, dpi);
  ctx.save();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = Math.max(1, Math.round(dpi / 150));

  ctx.beginPath();
  // Top-left
  ctx.moveTo(xPx - offset - markLen, yPx);
  ctx.lineTo(xPx - offset, yPx);
  ctx.moveTo(xPx, yPx - offset - markLen);
  ctx.lineTo(xPx, yPx - offset);
  // Top-right
  ctx.moveTo(xPx + wPx + offset, yPx);
  ctx.lineTo(xPx + wPx + offset + markLen, yPx);
  ctx.moveTo(xPx + wPx, yPx - offset - markLen);
  ctx.lineTo(xPx + wPx, yPx - offset);
  // Bottom-left
  ctx.moveTo(xPx - offset - markLen, yPx + hPx);
  ctx.lineTo(xPx - offset, yPx + hPx);
  ctx.moveTo(xPx, yPx + hPx + offset);
  ctx.lineTo(xPx, yPx + hPx + offset + markLen);
  // Bottom-right
  ctx.moveTo(xPx + wPx + offset, yPx + hPx);
  ctx.lineTo(xPx + wPx + offset + markLen, yPx + hPx);
  ctx.moveTo(xPx + wPx, yPx + hPx + offset);
  ctx.lineTo(xPx + wPx, yPx + hPx + offset + markLen);
  ctx.stroke();
  ctx.restore();
}

export async function runBatchExport(params: {
  baseImage: HTMLImageElement;
  fields: [NumericFieldConfig, NumericFieldConfig];
  range: RangeConfig;
  layout: LayoutConfig;
  exportConfig: ExportConfig;
  onProgress: (progress: ExportProgress) => void;
  signal?: AbortSignal;
}): Promise<void> {
  const { baseImage, fields, range, layout, exportConfig, onProgress, signal } = params;

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const values = computeSequenceValues(range);
  if (values.length === 0) {
    throw new Error('Nessun numero valido da generare nell’intervallo specificato.');
  }

  const summary = calculateA4Layout(layout, values.length);
  if ((exportConfig.format === 'pdf-a4' || exportConfig.format.startsWith('zip-a4')) && !summary.fitsOnPage) {
    throw new Error('Le dimensioni scelte superano l’area stampabile del foglio A4.');
  }

  const prefix = exportConfig.fileNamePrefix.trim() || 'numerix';
  const itemWidthPx = Math.max(40, mmToPx(layout.itemWidthMm, exportConfig.dpi));
  const itemHeightPx = Math.max(40, mmToPx(layout.itemHeightMm, exportConfig.dpi));
  const itemCanvas = document.createElement('canvas');
  const rotatedCanvas = document.createElement('canvas');

  if (exportConfig.format === 'pdf-a4') {
    const doc = new jsPDF({
      orientation: layout.orientation,
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    for (let i = 0; i < values.length; i++) {
      if (signal?.aborted) throw new Error('Esportazione annullata');

      const pageIndex = Math.floor(i / summary.itemsPerPage);
      const indexOnPage = i % summary.itemsPerPage;
      if (i > 0 && indexOnPage === 0) {
        doc.addPage('a4', layout.orientation);
      }

      const slot = summary.slots[indexOnPage];
      if (!slot) continue;

      renderVariantToCanvas(
        itemCanvas,
        baseImage,
        fields,
        i,
        values[i],
        itemWidthPx,
        itemHeightPx
      );

      let sourceForPdf = itemCanvas;
      if (slot.rotated) {
        writeRotated90Canvas(itemCanvas, rotatedCanvas);
        sourceForPdf = rotatedCanvas;
      }

      const dataUrl = sourceForPdf.toDataURL('image/jpeg', exportConfig.jpgQuality);
      doc.addImage(
        dataUrl,
        'JPEG',
        slot.xMm,
        slot.yMm,
        slot.widthMm,
        slot.heightMm,
        undefined,
        'FAST'
      );

      if (layout.showCutBorder) {
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.15);
        doc.rect(slot.xMm, slot.yMm, slot.widthMm, slot.heightMm);
      }

      if (layout.showCropMarks) {
        drawVectorCropMarksOnPdf(
          doc,
          slot.xMm,
          slot.yMm,
          slot.widthMm,
          slot.heightMm,
          summary.pageWidthMm,
          summary.pageHeightMm
        );
      }

      if (i % 4 === 0 || i === values.length - 1) {
        onProgress({
          current: i + 1,
          total: values.length,
          stage: `Composizione foglio ${pageIndex + 1} di ${summary.totalPages}`,
        });
        await yieldFrame();
      }
    }

    onProgress({
      current: values.length,
      total: values.length,
      stage: 'Finalizzazione PDF A4...',
    });
    await yieldFrame();
    doc.save(`${prefix}_A4_${values[0]}-${values[values.length - 1]}.pdf`);
    return;
  }

  if (exportConfig.format === 'pdf-single') {
    const orientation = layout.itemWidthMm >= layout.itemHeightMm ? 'landscape' : 'portrait';
    const doc = new jsPDF({
      orientation,
      unit: 'mm',
      format: [layout.itemWidthMm, layout.itemHeightMm],
      compress: true,
    });

    for (let i = 0; i < values.length; i++) {
      if (signal?.aborted) throw new Error('Esportazione annullata');
      if (i > 0) {
        doc.addPage([layout.itemWidthMm, layout.itemHeightMm], orientation);
      }

      renderVariantToCanvas(
        itemCanvas,
        baseImage,
        fields,
        i,
        values[i],
        itemWidthPx,
        itemHeightPx
      );
      const dataUrl = itemCanvas.toDataURL('image/jpeg', exportConfig.jpgQuality);
      doc.addImage(
        dataUrl,
        'JPEG',
        0,
        0,
        layout.itemWidthMm,
        layout.itemHeightMm,
        undefined,
        'FAST'
      );

      if (i % 4 === 0 || i === values.length - 1) {
        onProgress({
          current: i + 1,
          total: values.length,
          stage: `Generazione pagina ${i + 1} di ${values.length}`,
        });
        await yieldFrame();
      }
    }

    doc.save(`${prefix}_singole_${values[0]}-${values[values.length - 1]}.pdf`);
    return;
  }

  if (exportConfig.format === 'zip-a4-png' || exportConfig.format === 'zip-a4-jpg') {
    const isPng = exportConfig.format === 'zip-a4-png';
    const mime = isPng ? 'image/png' : 'image/jpeg';
    const ext = isPng ? 'png' : 'jpg';
    const zip = new JSZip();

    const pageWidthPx = mmToPx(summary.pageWidthMm, exportConfig.dpi);
    const pageHeightPx = mmToPx(summary.pageHeightMm, exportConfig.dpi);
    const sheetCanvas = document.createElement('canvas');
    sheetCanvas.width = pageWidthPx;
    sheetCanvas.height = pageHeightPx;
    const sheetCtx = sheetCanvas.getContext('2d');
    if (!sheetCtx) throw new Error('Impossibile inizializzare il canvas A4');

    for (let p = 0; p < summary.totalPages; p++) {
      if (signal?.aborted) throw new Error('Esportazione annullata');

      sheetCtx.fillStyle = '#ffffff';
      sheetCtx.fillRect(0, 0, pageWidthPx, pageHeightPx);

      const startIdx = p * summary.itemsPerPage;
      const endIdx = Math.min(values.length, startIdx + summary.itemsPerPage);

      for (let i = startIdx; i < endIdx; i++) {
        const indexOnPage = i - startIdx;
        const slot = summary.slots[indexOnPage];
        if (!slot) continue;

        const xPx = mmToPx(slot.xMm, exportConfig.dpi);
        const yPx = mmToPx(slot.yMm, exportConfig.dpi);
        const wPx = mmToPx(slot.widthMm, exportConfig.dpi);
        const hPx = mmToPx(slot.heightMm, exportConfig.dpi);

        renderVariantToCanvas(
          itemCanvas,
          baseImage,
          fields,
          i,
          values[i],
          itemWidthPx,
          itemHeightPx
        );
        drawRenderedCanvasInSlot(sheetCtx, itemCanvas, xPx, yPx, wPx, hPx, slot.rotated);

        if (layout.showCutBorder) {
          sheetCtx.strokeStyle = '#cbd5e1';
          sheetCtx.lineWidth = Math.max(1, Math.round(exportConfig.dpi / 150));
          sheetCtx.strokeRect(xPx, yPx, wPx, hPx);
        }

        if (layout.showCropMarks) {
          drawCropMarksOnCanvas(sheetCtx, xPx, yPx, wPx, hPx, exportConfig.dpi);
        }

        onProgress({
          current: i + 1,
          total: values.length,
          stage: `Rendering foglio A4 ${p + 1} di ${summary.totalPages}`,
        });
        if (i % 4 === 0) await yieldFrame();
      }

      const blob = await new Promise<Blob>((resolve, reject) => {
        sheetCanvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Errore codifica foglio A4'))),
          mime,
          isPng ? undefined : exportConfig.jpgQuality
        );
      });
      const pageNum = String(p + 1).padStart(2, '0');
      zip.file(`${prefix}_foglio_A4_${pageNum}.${ext}`, blob);
      await yieldFrame();
    }

    onProgress({
      current: values.length,
      total: values.length,
      stage: 'Compressione archivio ZIP...',
    });
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    triggerDownload(zipBlob, `${prefix}_fogli_A4_${ext}.zip`);
    return;
  }

  // Individual items ZIP (PNG or JPG)
  const isPng = exportConfig.format === 'zip-items-png';
  const mime = isPng ? 'image/png' : 'image/jpeg';
  const ext = isPng ? 'png' : 'jpg';
  const zip = new JSZip();

  for (let i = 0; i < values.length; i++) {
    if (signal?.aborted) throw new Error('Esportazione annullata');

    renderVariantToCanvas(
      itemCanvas,
      baseImage,
      fields,
      i,
      values[i],
      itemWidthPx,
      itemHeightPx
    );

    const blob = await new Promise<Blob>((resolve, reject) => {
      itemCanvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Errore codifica immagine'))),
        mime,
        isPng ? undefined : exportConfig.jpgQuality
      );
    });
    const labelNum = String(values[i]).padStart(3, '0');
    zip.file(`${prefix}_${labelNum}.${ext}`, blob);

    if (i % 4 === 0 || i === values.length - 1) {
      onProgress({
        current: i + 1,
        total: values.length,
        stage: `Esportazione variante ${i + 1} di ${values.length}`,
      });
      await yieldFrame();
    }
  }

  onProgress({
    current: values.length,
    total: values.length,
    stage: 'Compressione archivio ZIP...',
  });
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(zipBlob, `${prefix}_varianti_${ext}.zip`);
}
