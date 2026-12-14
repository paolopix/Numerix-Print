import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  A4LayoutSummary,
  LayoutConfig,
  NumericFieldConfig,
} from '../types';
import { drawRenderedCanvasInSlot, renderVariantToCanvas } from '../utils/canvasRenderer';
import { mmToPx } from '../utils/layoutMath';

interface A4SheetPreviewProps {
  baseImage: HTMLImageElement;
  fields: [NumericFieldConfig, NumericFieldConfig];
  sequenceValues: number[];
  layout: LayoutConfig;
  summary: A4LayoutSummary;
  onAutoFitToA4: () => void;
}

export const A4SheetPreview: React.FC<A4SheetPreviewProps> = ({
  baseImage,
  fields,
  sequenceValues,
  layout,
  summary,
  onAutoFitToA4,
}) => {
  const sheetCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pageIndex, setPageIndex] = useState(0);

  const safePageIndex = Math.max(0, Math.min(Math.max(0, summary.totalPages - 1), pageIndex));

  useEffect(() => {
    if (pageIndex >= summary.totalPages && summary.totalPages > 0) {
      setPageIndex(summary.totalPages - 1);
    }
  }, [pageIndex, summary.totalPages]);

  useEffect(() => {
    if (!summary.fitsOnPage || summary.itemsPerPage === 0) return;
    const canvas = sheetCanvasRef.current;
    if (!canvas) return;

    const previewDpi = 110;
    const pageW = mmToPx(summary.pageWidthMm, previewDpi);
    const pageH = mmToPx(summary.pageHeightMm, previewDpi);
    const itemW = Math.max(10, mmToPx(layout.itemWidthMm, previewDpi));
    const itemH = Math.max(10, mmToPx(layout.itemHeightMm, previewDpi));

    if (canvas.width !== pageW) canvas.width = pageW;
    if (canvas.height !== pageH) canvas.height = pageH;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    const renderSheet = () => {
      if (cancelled) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, pageW, pageH);

      // Subtle margin guide
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      const mX = mmToPx(layout.marginLeftMm, previewDpi);
      const mY = mmToPx(layout.marginTopMm, previewDpi);
      ctx.strokeRect(mX, mY, pageW - mX * 2, pageH - mY * 2);
      ctx.restore();

      const itemCanvas = document.createElement('canvas');
      const startIdx = safePageIndex * summary.itemsPerPage;
      const endIdx = Math.min(sequenceValues.length, startIdx + summary.itemsPerPage);

      for (let i = startIdx; i < endIdx; i++) {
        const indexOnPage = i - startIdx;
        const slot = summary.slots[indexOnPage];
        if (!slot) continue;

        const xPx = mmToPx(slot.xMm, previewDpi);
        const yPx = mmToPx(slot.yMm, previewDpi);
        const slotWPx = mmToPx(slot.widthMm, previewDpi);
        const slotHPx = mmToPx(slot.heightMm, previewDpi);

        renderVariantToCanvas(
          itemCanvas,
          baseImage,
          fields,
          i,
          sequenceValues[i],
          itemW,
          itemH
        );

        drawRenderedCanvasInSlot(ctx, itemCanvas, xPx, yPx, slotWPx, slotHPx, slot.rotated);

        if (layout.showCutBorder) {
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1;
          ctx.strokeRect(xPx, yPx, slotWPx, slotHPx);
        }

        if (layout.showCropMarks) {
          const markLen = mmToPx(2.5, previewDpi);
          const offset = mmToPx(0.8, previewDpi);
          ctx.save();
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 1;
          ctx.beginPath();
          // Top-left
          ctx.moveTo(xPx - offset - markLen, yPx);
          ctx.lineTo(xPx - offset, yPx);
          ctx.moveTo(xPx, yPx - offset - markLen);
          ctx.lineTo(xPx, yPx - offset);
          // Top-right
          ctx.moveTo(xPx + slotWPx + offset, yPx);
          ctx.lineTo(xPx + slotWPx + offset + markLen, yPx);
          ctx.moveTo(xPx + slotWPx, yPx - offset - markLen);
          ctx.lineTo(xPx + slotWPx, yPx - offset);
          // Bottom-left
          ctx.moveTo(xPx - offset - markLen, yPx + slotHPx);
          ctx.lineTo(xPx - offset, yPx + slotHPx);
          ctx.moveTo(xPx, yPx + slotHPx + offset);
          ctx.lineTo(xPx, yPx + slotHPx + offset + markLen);
          // Bottom-right
          ctx.moveTo(xPx + slotWPx + offset, yPx + slotHPx);
          ctx.lineTo(xPx + slotWPx + offset + markLen, yPx + slotHPx);
          ctx.moveTo(xPx + slotWPx, yPx + slotHPx + offset);
          ctx.lineTo(xPx + slotWPx, yPx + slotHPx + offset + markLen);
          ctx.stroke();
          ctx.restore();
        }
      }
    };

    renderSheet();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(renderSheet);
    }

    return () => {
      cancelled = true;
    };
  }, [baseImage, fields, sequenceValues, layout, summary, safePageIndex]);

  if (!summary.fitsOnPage || summary.itemsPerPage === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <div className="max-w-md bg-white border border-amber-200 rounded-xl p-6 shadow-sm space-y-4">
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-slate-900">
              Dimensioni fuori formato A4
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Le misure scelte ({layout.itemWidthMm.toFixed(1)} × {layout.itemHeightMm.toFixed(1)} mm) superano l&apos;area utile del foglio A4 ({summary.usableWidthMm.toFixed(1)} × {summary.usableHeightMm.toFixed(1)} mm).
            </p>
          </div>
          <button
            type="button"
            onClick={onAutoFitToA4}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
          >
            Adatta automaticamente al foglio A4
          </button>
        </div>
      </div>
    );
  }

  const startItem = safePageIndex * summary.itemsPerPage + 1;
  const endItem = Math.min(sequenceValues.length, (safePageIndex + 1) * summary.itemsPerPage);

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 flex items-center justify-center p-6 overflow-auto min-h-0">
        <div
          className="bg-white shadow-xl border border-slate-300 transition-transform"
          style={{
            aspectRatio: `${summary.pageWidthMm} / ${summary.pageHeightMm}`,
            height: layout.orientation === 'portrait' ? '100%' : 'auto',
            width: layout.orientation === 'landscape' ? '100%' : 'auto',
            maxHeight: '100%',
            maxWidth: layout.orientation === 'landscape' ? '820px' : '580px',
          }}
        >
          <canvas
            ref={sheetCanvasRef}
            className="block w-full h-full object-contain"
          />
        </div>
      </div>

      {/* Pagination Bar */}
      <div className="shrink-0 bg-white border-t border-slate-200 px-5 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="text-xs text-slate-600 font-mono-tabular">
          A4 {layout.orientation === 'portrait' ? 'Verticale (210×297 mm)' : 'Orizzontale (297×210 mm)'} · {summary.itemsPerPage} per foglio
          {summary.normalCountPerPage > 0 && summary.rotatedCountPerPage > 0
            ? ` (${summary.normalCountPerPage} dritte + ${summary.rotatedCountPerPage} ruotate 90°)`
            : ''}
          {` · ${Math.round(summary.utilizationPercent)}% occupato`}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500 font-mono-tabular">
            Varianti {startItem}–{endItem} di {sequenceValues.length}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
              disabled={safePageIndex <= 0}
              className="p-1.5 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Foglio precedente"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-semibold font-mono-tabular text-slate-900">
              Foglio {safePageIndex + 1} / {summary.totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPageIndex((p) => Math.min(summary.totalPages - 1, p + 1))}
              disabled={safePageIndex >= summary.totalPages - 1}
              className="p-1.5 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Foglio successivo"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
