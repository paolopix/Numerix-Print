import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Search } from 'lucide-react';
import { LoadedImageAsset, NumericFieldConfig } from '../types';
import { renderVariantToCanvas } from '../utils/canvasRenderer';
import { formatFieldDisplayText } from '../utils/layoutMath';

interface VariantCardProps {
  baseImage: HTMLImageElement;
  imageAsset: LoadedImageAsset;
  fields: [NumericFieldConfig, NumericFieldConfig];
  indexInBatch: number;
  primaryValue: number;
  onDownloadSingle: (indexInBatch: number, primaryValue: number) => void;
}

const VariantCard: React.FC<VariantCardProps> = ({
  baseImage,
  imageAsset,
  fields,
  indexInBatch,
  primaryValue,
  onDownloadSingle,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const thumbW = 420;
    const thumbH = Math.max(80, Math.round(thumbW / imageAsset.aspectRatio));
    renderVariantToCanvas(canvas, baseImage, fields, indexInBatch, primaryValue, thumbW, thumbH);
  }, [baseImage, imageAsset.aspectRatio, fields, indexInBatch, primaryValue]);

  const f1Text = fields[0].enabled
    ? formatFieldDisplayText(indexInBatch, primaryValue, fields[0])
    : null;
  const f2Text = fields[1].enabled
    ? formatFieldDisplayText(indexInBatch, primaryValue, fields[1])
    : null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
      <div className="bg-slate-100 p-2 flex items-center justify-center aspect-[16/10]">
        <canvas ref={canvasRef} className="max-w-full max-h-full object-contain shadow-sm" />
      </div>
      <div className="px-3 py-2 border-t border-slate-100 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold font-mono-tabular text-slate-900 truncate">
            #{primaryValue}
          </div>
          <div className="text-[11px] text-slate-500 font-mono-tabular truncate">
            {[f1Text, f2Text].filter(Boolean).join(' · ')}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onDownloadSingle(indexInBatch, primaryValue)}
          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors shrink-0"
          title={`Scarica variante #${primaryValue} (PNG)`}
        >
          <Download className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

interface VariantsGalleryProps {
  baseImage: HTMLImageElement;
  imageAsset: LoadedImageAsset;
  fields: [NumericFieldConfig, NumericFieldConfig];
  sequenceValues: number[];
}

const ITEMS_PER_GALLERY_PAGE = 24;

export const VariantsGallery: React.FC<VariantsGalleryProps> = ({
  baseImage,
  imageAsset,
  fields,
  sequenceValues,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [galleryPage, setGalleryPage] = useState(0);

  const indexedEntries = useMemo(() => {
    const entries = sequenceValues.map((val, idx) => ({ val, idx }));
    const query = searchTerm.trim().toLowerCase();
    if (!query) return entries;
    return entries.filter(({ val, idx }) => {
      if (String(val).includes(query)) return true;
      const t1 = fields[0].enabled
        ? formatFieldDisplayText(idx, val, fields[0]).toLowerCase()
        : '';
      const t2 = fields[1].enabled
        ? formatFieldDisplayText(idx, val, fields[1]).toLowerCase()
        : '';
      return t1.includes(query) || t2.includes(query);
    });
  }, [sequenceValues, searchTerm, fields]);

  const totalPages = Math.max(1, Math.ceil(indexedEntries.length / ITEMS_PER_GALLERY_PAGE));
  const safePage = Math.max(0, Math.min(totalPages - 1, galleryPage));
  const visibleEntries = indexedEntries.slice(
    safePage * ITEMS_PER_GALLERY_PAGE,
    (safePage + 1) * ITEMS_PER_GALLERY_PAGE
  );

  const handleDownloadSingle = (indexInBatch: number, primaryValue: number) => {
    const canvas = document.createElement('canvas');
    renderVariantToCanvas(
      canvas,
      baseImage,
      fields,
      indexInBatch,
      primaryValue,
      imageAsset.width,
      imageAsset.height
    );
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `variante_${String(primaryValue).padStart(3, '0')}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }, 'image/png');
  };

  return (
    <div className="flex flex-col h-full">
      <div className="shrink-0 bg-white border-b border-slate-200 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-600 font-mono-tabular">
          {indexedEntries.length} varianti trovate
        </div>

        <div className="relative w-56">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setGalleryPage(0);
            }}
            placeholder="Cerca numero..."
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 panel-scroll">
        {visibleEntries.length === 0 ? (
          <div className="text-center py-16 text-sm text-slate-500">
            Nessuna variante corrisponde alla ricerca &quot;{searchTerm}&quot;.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {visibleEntries.map(({ val, idx }) => (
              <VariantCard
                key={`${idx}-${val}`}
                baseImage={baseImage}
                imageAsset={imageAsset}
                fields={fields}
                indexInBatch={idx}
                primaryValue={val}
                onDownloadSingle={handleDownloadSingle}
              />
            ))}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="shrink-0 bg-white border-t border-slate-200 px-5 py-2.5 flex items-center justify-between">
          <span className="text-xs text-slate-500 font-mono-tabular">
            Pagina {safePage + 1} di {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setGalleryPage((p) => Math.max(0, p - 1))}
              disabled={safePage <= 0}
              className="p-1.5 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setGalleryPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={safePage >= totalPages - 1}
              className="p-1.5 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
