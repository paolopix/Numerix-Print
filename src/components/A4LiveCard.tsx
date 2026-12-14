import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react';
import { A4LayoutSummary, LayoutConfig, NumericFieldConfig } from '../types';
import { drawRenderedCanvasInSlot, renderVariantToCanvas } from '../utils/canvasRenderer';
import { mmToPx } from '../utils/layoutMath';

interface A4LiveCardProps {
  baseImage: HTMLImageElement;
  fields: [NumericFieldConfig, NumericFieldConfig];
  sequenceValues: number[];
  layout: LayoutConfig;
  summary: A4LayoutSummary;
  onAutoFitToA4: () => void;
  onExpandFullPreview: () => void;
}

export const A4LiveCard: React.FC<A4LiveCardProps> = ({
  baseImage,
  fields,
  sequenceValues,
  layout,
  summary,
  onAutoFitToA4,
  onExpandFullPreview,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pageIndex, setPageIndex] = useState(0);

  const safePageIndex = Math.max(0, Math.min(Math.max(0, summary.totalPages - 1), pageIndex));

  useEffect(() => {
    if (pageIndex >= summary.totalPages && summary.totalPages > 0) {
      setPageIndex(summary.totalPages - 1);
    }
  }, [pageIndex, summary.totalPages]);

  useEffect(() => {
    if (!summary.fitsOnPage || summary.itemsPerPage === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const previewDpi = 72;
    const pageW = mmToPx(summary.pageWidthMm, previewDpi);
    const pageH = mmToPx(summary.pageHeightMm, previewDpi);
    const itemW = Math.max(8, mmToPx(layout.itemWidthMm, previewDpi));
    const itemH = Math.max(8, mmToPx(layout.itemHeightMm, previewDpi));

    let cancelled = false;

    const drawSheet = () => {
      if (cancelled) return;
      if (canvas.width !== pageW) canvas.width = pageW;
      if (canvas.height !== pageH) canvas.height = pageH;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, pageW, pageH);

      // Printable margin guide
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.setLineDash([3, 3]);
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
          ctx.moveTo(xPx - offset - markLen, yPx);
          ctx.lineTo(xPx - offset, yPx);
          ctx.moveTo(xPx, yPx - offset - markLen);
          ctx.lineTo(xPx, yPx - offset);

          ctx.moveTo(xPx + slotWPx + offset, yPx);
          ctx.lineTo(xPx + slotWPx + offset + markLen, yPx);
          ctx.moveTo(xPx + slotWPx, yPx - offset - markLen);
          ctx.lineTo(xPx + slotWPx, yPx - offset);

          ctx.moveTo(xPx - offset - markLen, yPx + slotHPx);
          ctx.lineTo(xPx - offset, yPx + slotHPx);
          ctx.moveTo(xPx, yPx + slotHPx + offset);
          ctx.lineTo(xPx, yPx + slotHPx + offset + markLen);

          ctx.moveTo(xPx + slotWPx + offset, yPx + slotHPx);
          ctx.lineTo(xPx + slotWPx + offset + markLen, yPx + slotHPx);
          ctx.moveTo(xPx + slotWPx, yPx + slotHPx + offset);
          ctx.lineTo(xPx + slotWPx, yPx + slotHPx + offset + markLen);
          ctx.stroke();
          ctx.restore();
        }
      }
    };

    const timer = window.setTimeout(() => {
      drawSheet();
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(drawSheet);
      }
    }, 50);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [baseImage, fields, sequenceValues, layout, summary, safePageIndex]);

  const startItem = safePageIndex * summary.itemsPerPage + 1;
  const endItem = Math.min(sequenceValues.length, (safePageIndex + 1) * summary.itemsPerPage);

  const layoutSubtitle = !summary.fitsOnPage
    ? 'Fuori formato A4'
    : summary.normalCountPerPage > 0 && summary.rotatedCountPerPage > 0
      ? `${summary.itemsPerPage}/foglio (${summary.normalCountPerPage} + ${summary.rotatedCountPerPage} ruot.) · ${Math.round(summary.utilizationPercent)}%`
      : `${summary.itemsPerPage}/foglio · ${Math.round(summary.utilizationPercent)}% pieno`;

  return (
    <div className="flex flex-col h-full bg-white border-t xl:border-t-0 xl:border-l border-slate-200">
      {/* Header */}
      <div className="shrink-0 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs font-semibold text-slate-900 truncate">
            Anteprima Foglio A4
          </h3>
          <div className="text-[11px] font-mono-tabular text-slate-500 truncate">
            {layoutSubtitle}
          </div>
        </div>
        <button
          type="button"
          onClick={onExpandFullPreview}
          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors whitespace-nowrap shrink-0"
          title="Apri anteprima A4 a schermo intero"
        >
          <Maximize2 className="w-3 h-3" />
          <span>Espandi</span>
        </button>
      </div>

      {/* Live A4 Sheet Canvas */}
      <div className="flex-1 min-h-[220px] p-4 bg-slate-100/80 flex items-center justify-center overflow-hidden">
        {!summary.fitsOnPage || summary.itemsPerPage === 0 ? (
          <div className="text-center p-4 bg-white border border-amber-200 rounded-lg space-y-2.5 max-w-[240px]">
            <AlertTriangle className="w-5 h-5 text-amber-600 mx-auto" />
            <p className="text-xs text-slate-600">
              Le dimensioni superano l&apos;area utile del foglio A4.
            </p>
            <button
              type="button"
              onClick={onAutoFitToA4}
              className="w-full px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded transition-colors"
            >
              Adatta a A4
            </button>
          </div>
        ) : (
          <div
            className="bg-white shadow-md border border-slate-300"
            style={{
              aspectRatio: `${summary.pageWidthMm} / ${summary.pageHeightMm}`,
              height: layout.orientation === 'portrait' ? '100%' : 'auto',
              width: layout.orientation === 'landscape' ? '100%' : 'auto',
              maxHeight: '100%',
              maxWidth: '100%',
            }}
          >
            <canvas
              ref={canvasRef}
              className="block w-full h-full object-contain"
            />
          </div>
        )}
      </div>

      {/* Sheet Pagination Footer */}
      <div className="shrink-0 px-3 py-2 border-t border-slate-200 bg-white flex items-center justify-between gap-2">
        <span className="text-[11px] font-mono-tabular text-slate-500 truncate">
          {summary.fitsOnPage && sequenceValues.length > 0
            ? `#${sequenceValues[startItem - 1]}–#${sequenceValues[endItem - 1]}`
            : '—'}
        </span>

        {summary.fitsOnPage && summary.totalPages > 0 && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
              disabled={safePageIndex <= 0}
              className="p-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Foglio A4 precedente"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-[11px] font-mono-tabular font-semibold text-slate-800 whitespace-nowrap">
              {safePageIndex + 1}/{summary.totalPages}
            </span>
            <button
              type="button"
              onClick={() =>
                setPageIndex((p) => Math.min(summary.totalPages - 1, p + 1))
              }
              disabled={safePageIndex >= summary.totalPages - 1}
              className="p-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Foglio A4 successivo"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
