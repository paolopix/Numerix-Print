import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Move } from 'lucide-react';
import { FieldId, LoadedImageAsset, NumericFieldConfig } from '../types';
import { RenderedVariantMetrics, renderVariantToCanvas } from '../utils/canvasRenderer';
import { formatFieldDisplayText } from '../utils/layoutMath';

interface InteractiveCanvasEditorProps {
  imageAsset: LoadedImageAsset;
  baseImage: HTMLImageElement;
  fields: [NumericFieldConfig, NumericFieldConfig];
  activeFieldId: FieldId;
  onSelectField: (id: FieldId) => void;
  onUpdateFieldPosition: (id: FieldId, xPercent: number, yPercent: number) => void;
  sequenceValues: number[];
  previewIndex: number;
  onChangePreviewIndex: (idx: number) => void;
}

export const InteractiveCanvasEditor: React.FC<InteractiveCanvasEditorProps> = ({
  imageAsset,
  baseImage,
  fields,
  activeFieldId,
  onSelectField,
  onUpdateFieldPosition,
  sequenceValues,
  previewIndex,
  onChangePreviewIndex,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [draggingId, setDraggingId] = useState<FieldId | null>(null);
  const [snapGuideX, setSnapGuideX] = useState(false);
  const [snapGuideY, setSnapGuideY] = useState(false);
  const [stageSize, setStageSize] = useState<{ width: number; height: number } | null>(null);
  const [fieldMetrics, setFieldMetrics] = useState<RenderedVariantMetrics>({});

  const safeIndex = Math.max(0, Math.min(sequenceValues.length - 1, previewIndex));
  const primaryValue = sequenceValues[safeIndex] ?? 1;

  // Compute exact pixel dimensions of the image stage so the overlay container
  // matches the rendered canvas 1:1 with zero letterboxing offset.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const padding = 48; // matches p-6 (24px * 2)
      const availW = Math.max(120, el.clientWidth - padding);
      const availH = Math.max(120, el.clientHeight - padding);
      const ratio = imageAsset.aspectRatio || 1;

      let width = availW;
      let height = width / ratio;
      if (height > availH) {
        height = availH;
        width = height * ratio;
      }

      setStageSize({
        width: Math.floor(width),
        height: Math.floor(height),
      });
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [imageAsset.aspectRatio]);

  // Render exact WYSIWYG canvas preview and capture measured bounding boxes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const maxRenderW = 1400;
    const scale = Math.min(1, maxRenderW / Math.max(1, imageAsset.width));
    const renderW = Math.round(imageAsset.width * scale);
    const renderH = Math.round(imageAsset.height * scale);

    let cancelled = false;
    const draw = () => {
      if (cancelled) return;
      const metrics = renderVariantToCanvas(
        canvas,
        baseImage,
        fields,
        safeIndex,
        primaryValue,
        renderW,
        renderH
      );
      setFieldMetrics(metrics);
    };

    draw();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(draw);
    }

    return () => {
      cancelled = true;
    };
  }, [baseImage, imageAsset, fields, safeIndex, primaryValue]);

  const computePercentFromPointer = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    let x = ((clientX - rect.left) / rect.width) * 100;
    let y = ((clientY - rect.top) / rect.height) * 100;

    x = Math.max(1, Math.min(99, x));
    y = Math.max(1, Math.min(99, y));

    const snapX = Math.abs(x - 50) < 1.2;
    const snapY = Math.abs(y - 50) < 1.2;
    if (snapX) x = 50;
    if (snapY) y = 50;

    setSnapGuideX(snapX);
    setSnapGuideY(snapY);

    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>, id: FieldId) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    onSelectField(id);
    setDraggingId(id);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>, id: FieldId) => {
    if (draggingId !== id) return;
    const coords = computePercentFromPointer(e.clientX, e.clientY);
    if (coords) {
      onUpdateFieldPosition(id, coords.x, coords.y);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDraggingId(null);
    setSnapGuideX(false);
    setSnapGuideY(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent, field: NumericFieldConfig) => {
    const step = e.shiftKey ? 2 : 0.4;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    if (e.key === 'ArrowRight') dx = step;
    if (e.key === 'ArrowUp') dy = -step;
    if (e.key === 'ArrowDown') dy = step;
    if (dx !== 0 || dy !== 0) {
      e.preventDefault();
      onUpdateFieldPosition(
        field.id,
        Math.max(0, Math.min(100, field.xPercent + dx)),
        Math.max(0, Math.min(100, field.yPercent + dy))
      );
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Main Canvas Stage */}
      <div
        ref={containerRef}
        className="flex-1 flex items-center justify-center p-6 overflow-hidden min-h-0"
      >
        <div
          ref={stageRef}
          className="relative shadow-lg bg-white border border-slate-300 select-none shrink-0"
          style={
            stageSize
              ? { width: `${stageSize.width}px`, height: `${stageSize.height}px` }
              : {
                  aspectRatio: `${imageAsset.width} / ${imageAsset.height}`,
                  width: '100%',
                }
          }
        >
          <canvas
            ref={canvasRef}
            className="block w-full h-full pointer-events-none"
          />

          {/* Center alignment guides while dragging */}
          {snapGuideX && (
            <div className="absolute inset-y-0 left-1/2 w-px bg-blue-600/80 pointer-events-none" />
          )}
          {snapGuideY && (
            <div className="absolute inset-x-0 top-1/2 h-px bg-blue-600/80 pointer-events-none" />
          )}

          {/* Draggable target overlays aligned 1:1 with canvas-measured box metrics */}
          {fields.map((field) => {
            if (!field.enabled) return null;
            const isSelected = activeFieldId === field.id;
            const displayText = formatFieldDisplayText(safeIndex, primaryValue, field);
            const metrics = field.id === 'field1' ? fieldMetrics.field1 : fieldMetrics.field2;

            return (
              <div
                key={field.id}
                role="button"
                tabIndex={0}
                aria-label={`Posiziona ${field.label}: ${displayText}`}
                onPointerDown={(e) => handlePointerDown(e, field.id)}
                onPointerMove={(e) => handlePointerMove(e, field.id)}
                onPointerUp={handlePointerUp}
                onKeyDown={(e) => handleKeyDown(e, field)}
                style={{
                  left: `${field.xPercent}%`,
                  top: `${field.yPercent}%`,
                  width: metrics ? `${metrics.widthPercent}%` : undefined,
                  height: metrics ? `${metrics.heightPercent}%` : undefined,
                  transform: `translate(-50%, -50%) rotate(${field.rotation}deg)`,
                }}
                className={`absolute cursor-grab active:cursor-grabbing group focus:outline-none ${
                  isSelected ? 'z-20' : 'z-10'
                }`}
              >
                <div
                  className={`w-full h-full min-w-[20px] min-h-[16px] rounded-[4px] border-2 transition-colors ${
                    isSelected
                      ? 'border-blue-600 ring-2 ring-blue-600/25'
                      : 'border-dashed border-slate-500/70 hover:border-blue-500'
                  }`}
                >
                  <span
                    className={`absolute -top-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap pointer-events-none transition-opacity ${
                      isSelected
                        ? 'bg-blue-600 text-white opacity-100'
                        : 'bg-slate-800 text-white opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    {field.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Scrubber Bar */}
      <div className="shrink-0 bg-white border-t border-slate-200 px-5 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <Move className="w-3.5 h-3.5 text-slate-400" />
          <span>Trascina i riquadri sull&apos;immagine per posizionare Campo 1 e Campo 2</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-slate-600 whitespace-nowrap">
            Anteprima variante:
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChangePreviewIndex(Math.max(0, safeIndex - 1))}
              disabled={safeIndex <= 0}
              className="p-1.5 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Variante precedente"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={0}
              max={Math.max(0, sequenceValues.length - 1)}
              value={safeIndex}
              onChange={(e) => onChangePreviewIndex(Number(e.target.value))}
              className="w-28 sm:w-36 accent-blue-600"
            />
            <button
              type="button"
              onClick={() =>
                onChangePreviewIndex(Math.min(sequenceValues.length - 1, safeIndex + 1))
              }
              disabled={safeIndex >= sequenceValues.length - 1}
              className="p-1.5 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Variante successiva"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="font-mono-tabular text-xs font-semibold text-slate-900 min-w-[80px] text-right">
            #{primaryValue} ({safeIndex + 1}/{sequenceValues.length})
          </div>
        </div>
      </div>
    </div>
  );
};
