import React, { useState } from 'react';
import { Download, Link2, Link2Off, Printer } from 'lucide-react';
import {
  A4LayoutSummary,
  ExportConfig,
  ExportFormat,
  ItemPlacementMode,
  LayoutConfig,
  LoadedImageAsset,
} from '../types';
import { computeBestFitSizeForGrid } from '../utils/layoutMath';

interface LayoutExportPanelProps {
  imageAsset: LoadedImageAsset;
  layout: LayoutConfig;
  summary: A4LayoutSummary;
  totalVariants: number;
  exportConfig: ExportConfig;
  isExporting: boolean;
  onChangeLayout: (updated: LayoutConfig) => void;
  onChangeExportConfig: (updated: ExportConfig) => void;
  onTriggerExport: () => void;
  onPrintDirect: () => void;
}

const GRID_PRESETS = [
  { label: '2 / foglio', cols: 1, rows: 2 },
  { label: '4 / foglio', cols: 2, rows: 2 },
  { label: '6 / foglio', cols: 2, rows: 3 },
  { label: '8 / foglio', cols: 2, rows: 4 },
  { label: '9 / foglio', cols: 3, rows: 3 },
  { label: '10 / foglio', cols: 2, rows: 5 },
  { label: '12 / foglio', cols: 3, rows: 4 },
  { label: '16 / foglio', cols: 4, rows: 4 },
];

const EXPORT_FORMATS: { value: ExportFormat; label: string; detail: string }[] = [
  {
    value: 'pdf-a4',
    label: 'PDF Impaginato A4',
    detail: 'Più immagini per foglio A4 pronte da stampare',
  },
  {
    value: 'pdf-single',
    label: 'PDF Singole Pagine',
    detail: '1 immagine per pagina nel formato esatto scelto',
  },
  {
    value: 'zip-a4-png',
    label: 'ZIP Fogli A4 (PNG)',
    detail: 'Fogli A4 completi in alta definizione lossless',
  },
  {
    value: 'zip-a4-jpg',
    label: 'ZIP Fogli A4 (JPG)',
    detail: 'Fogli A4 completi leggeri per copisteria',
  },
  {
    value: 'zip-items-png',
    label: 'ZIP Immagini Singole (PNG)',
    detail: 'Tutte le varianti numerate come file separati',
  },
  {
    value: 'zip-items-jpg',
    label: 'ZIP Immagini Singole (JPG)',
    detail: 'Tutte le varianti numerate compresse in JPG',
  },
];

export const LayoutExportPanel: React.FC<LayoutExportPanelProps> = ({
  imageAsset,
  layout,
  summary,
  totalVariants,
  exportConfig,
  isExporting,
  onChangeLayout,
  onChangeExportConfig,
  onTriggerExport,
  onPrintDirect,
}) => {
  const unitFactor = layout.unit === 'cm' ? 0.1 : 1;

  const toDisplayUnit = (mm: number) =>
    Number((mm * unitFactor).toFixed(layout.unit === 'cm' ? 2 : 1));

  const fromDisplayUnit = (val: number) => (layout.unit === 'cm' ? val * 10 : val);

  const [editingDim, setEditingDim] = useState<'width' | 'height' | null>(null);
  const [dimDraft, setDimDraft] = useState('');

  const applyWidthMm = (rawMm: number, clampBounds: boolean) => {
    const newW = clampBounds
      ? Math.max(1, Math.min(297, rawMm))
      : Math.max(0.1, rawMm);
    if (layout.lockAspectRatio) {
      const rawH = Number((newW / imageAsset.aspectRatio).toFixed(1));
      const newH = clampBounds ? Math.max(1, Math.min(297, rawH)) : Math.max(0.1, rawH);
      onChangeLayout({ ...layout, itemWidthMm: newW, itemHeightMm: newH });
    } else {
      onChangeLayout({ ...layout, itemWidthMm: newW });
    }
  };

  const applyHeightMm = (rawMm: number, clampBounds: boolean) => {
    const newH = clampBounds
      ? Math.max(1, Math.min(297, rawMm))
      : Math.max(0.1, rawMm);
    if (layout.lockAspectRatio) {
      const rawW = Number((newH * imageAsset.aspectRatio).toFixed(1));
      const newW = clampBounds ? Math.max(1, Math.min(297, rawW)) : Math.max(0.1, rawW);
      onChangeLayout({ ...layout, itemWidthMm: newW, itemHeightMm: newH });
    } else {
      onChangeLayout({ ...layout, itemHeightMm: newH });
    }
  };

  const handleDimChange = (axis: 'width' | 'height', rawText: string) => {
    setEditingDim(axis);
    setDimDraft(rawText);
    const normalized = rawText.replace(',', '.').trim();
    if (!normalized) return;
    const parsed = Number(normalized);
    if (Number.isFinite(parsed) && parsed > 0) {
      const mmVal = fromDisplayUnit(parsed);
      if (axis === 'width') {
        applyWidthMm(mmVal, false);
      } else {
        applyHeightMm(mmVal, false);
      }
    }
  };

  const handleDimBlur = (axis: 'width' | 'height') => {
    const normalized = dimDraft.replace(',', '.').trim();
    const parsed = Number(normalized);
    if (Number.isFinite(parsed) && parsed > 0) {
      const mmVal = fromDisplayUnit(parsed);
      if (axis === 'width') {
        applyWidthMm(mmVal, true);
      } else {
        applyHeightMm(mmVal, true);
      }
    }
    setEditingDim(null);
  };

  const applyGridPreset = (cols: number, rows: number) => {
    const fitted = computeBestFitSizeForGrid(cols, rows, layout, imageAsset.aspectRatio);
    onChangeLayout({
      ...layout,
      itemWidthMm: fitted.widthMm,
      itemHeightMm: fitted.heightMm,
    });
  };

  const applyFixedSizeMm = (wMm: number, hMm: number) => {
    if (layout.lockAspectRatio) {
      const fittedH = Number((wMm / imageAsset.aspectRatio).toFixed(1));
      onChangeLayout({ ...layout, itemWidthMm: wMm, itemHeightMm: fittedH });
    } else {
      onChangeLayout({ ...layout, itemWidthMm: wMm, itemHeightMm: hMm });
    }
  };

  const isJpgFormat =
    exportConfig.format === 'pdf-a4' ||
    exportConfig.format === 'pdf-single' ||
    exportConfig.format === 'zip-a4-jpg' ||
    exportConfig.format === 'zip-items-jpg';

  return (
    <div className="flex flex-col h-full bg-white border-l border-slate-200">
      <div className="flex-1 overflow-y-auto p-4 space-y-5 panel-scroll">
        {/* Section 1: Dimensione Immagine */}
        <section className="space-y-3 pb-4 border-b border-slate-200">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Misura Immagine</h2>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
              {(['mm', 'cm'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => onChangeLayout({ ...layout, unit: u })}
                  className={`px-2 py-0.5 text-[11px] font-mono-tabular font-medium rounded transition-colors ${
                    layout.unit === u
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-end gap-2">
            <label className="flex-1 block">
              <span className="block text-[11px] font-medium text-slate-500 mb-1">
                Larghezza ({layout.unit})
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={
                  editingDim === 'width'
                    ? dimDraft
                    : String(toDisplayUnit(layout.itemWidthMm))
                }
                onFocus={() => {
                  setEditingDim('width');
                  setDimDraft(String(toDisplayUnit(layout.itemWidthMm)));
                }}
                onChange={(e) => handleDimChange('width', e.target.value)}
                onBlur={() => handleDimBlur('width')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                className="w-full px-2.5 py-1.5 text-sm font-mono-tabular border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
              />
            </label>

            <button
              type="button"
              onClick={() =>
                onChangeLayout({ ...layout, lockAspectRatio: !layout.lockAspectRatio })
              }
              title={
                layout.lockAspectRatio
                  ? 'Proporzioni bloccate (clicca per sbloccare)'
                  : 'Proporzioni libere (clicca per bloccare)'
              }
              className={`mb-0.5 p-2 rounded-md border transition-colors ${
                layout.lockAspectRatio
                  ? 'border-blue-200 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-400 hover:text-slate-700'
              }`}
            >
              {layout.lockAspectRatio ? (
                <Link2 className="w-4 h-4" />
              ) : (
                <Link2Off className="w-4 h-4" />
              )}
            </button>

            <label className="flex-1 block">
              <span className="block text-[11px] font-medium text-slate-500 mb-1">
                Altezza ({layout.unit})
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={
                  editingDim === 'height'
                    ? dimDraft
                    : String(toDisplayUnit(layout.itemHeightMm))
                }
                onFocus={() => {
                  setEditingDim('height');
                  setDimDraft(String(toDisplayUnit(layout.itemHeightMm)));
                }}
                onChange={(e) => handleDimChange('height', e.target.value)}
                onBlur={() => handleDimBlur('height')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                className="w-full px-2.5 py-1.5 text-sm font-mono-tabular border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
              />
            </label>
          </div>

          {/* Standard print sizes */}
          <div>
            <span className="block text-[11px] font-medium text-slate-500 mb-1.5">
              Formati rapidi di stampa
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => applyFixedSizeMm(85, 55)}
                className="px-2 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded text-left truncate"
              >
                85 × 55 mm · Biglietto
              </button>
              <button
                type="button"
                onClick={() => applyFixedSizeMm(100, 65)}
                className="px-2 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded text-left truncate"
              >
                100 × 65 mm · Etichetta
              </button>
              <button
                type="button"
                onClick={() => applyFixedSizeMm(140, 63)}
                className="px-2 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded text-left truncate"
              >
                140 × 63 mm · Matrice
              </button>
              <button
                type="button"
                onClick={() => applyFixedSizeMm(180, 90)}
                className="px-2 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded text-left truncate"
              >
                180 × 90 mm · Grande
              </button>
            </div>
          </div>

          {/* Fit N items per A4 */}
          <div>
            <span className="block text-[11px] font-medium text-slate-500 mb-1.5">
              Adatta automaticamente per foglio A4
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {GRID_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyGridPreset(preset.cols, preset.rows)}
                  className="px-1.5 py-1 text-[11px] font-mono-tabular font-medium text-slate-700 bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 border border-slate-200 rounded transition-colors whitespace-nowrap"
                >
                  {preset.cols * preset.rows}×
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Section 2: Impaginazione A4 */}
        <section className="space-y-3 pb-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Foglio A4 e Margini</h2>

          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onChangeLayout({ ...layout, orientation: 'portrait' })}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                layout.orientation === 'portrait'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Verticale
            </button>
            <button
              type="button"
              onClick={() => onChangeLayout({ ...layout, orientation: 'landscape' })}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                layout.orientation === 'landscape'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Orizzontale
            </button>
          </div>

          <div>
            <span className="block text-[11px] font-medium text-slate-500 mb-1.5">
              Orientamento biglietti sul foglio
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { value: 'auto-mixed', label: 'Misto Auto' },
                  { value: 'normal', label: 'Dritte 0°' },
                  { value: 'rotated', label: 'Ruotate 90°' },
                ] as { value: ItemPlacementMode; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeLayout({ ...layout, itemPlacementMode: opt.value })}
                  className={`px-2 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    layout.itemPlacementMode === opt.value
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-500 mb-1">
                Margine X/Y (mm)
              </span>
              <input
                type="number"
                min={0}
                max={40}
                step={1}
                value={layout.marginLeftMm}
                onChange={(e) => {
                  const m = Math.max(0, Math.min(40, Number(e.target.value) || 0));
                  onChangeLayout({ ...layout, marginLeftMm: m, marginTopMm: m });
                }}
                className="w-full px-2.5 py-1.5 text-sm font-mono-tabular border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-500 mb-1">
                Spazio copie (mm)
              </span>
              <input
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={layout.gapXMm}
                onChange={(e) => {
                  const g = Math.max(0, Math.min(30, Number(e.target.value) || 0));
                  onChangeLayout({ ...layout, gapXMm: g, gapYMm: g });
                }}
                className="w-full px-2.5 py-1.5 text-sm font-mono-tabular border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
              />
            </label>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={layout.centerGridOnPage}
                onChange={(e) =>
                  onChangeLayout({ ...layout, centerGridOnPage: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span className="text-xs text-slate-700">Centra disposizione sul foglio A4</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={layout.showCropMarks}
                onChange={(e) =>
                  onChangeLayout({ ...layout, showCropMarks: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span className="text-xs text-slate-700">Segni di taglio angolari</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={layout.showCutBorder}
                onChange={(e) =>
                  onChangeLayout({ ...layout, showCutBorder: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span className="text-xs text-slate-700">Linea sottile perimetrale</span>
            </label>
          </div>

          {/* Numeric Summary */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="text-slate-500">Copie per foglio</span>
              <span className="font-mono-tabular font-semibold text-slate-900 text-right">
                {!summary.fitsOnPage
                  ? 'Fuori formato'
                  : summary.normalCountPerPage > 0 && summary.rotatedCountPerPage > 0
                    ? `${summary.itemsPerPage} (${summary.normalCountPerPage} + ${summary.rotatedCountPerPage} ruot.)`
                    : `${summary.cols} × ${summary.rows} (${summary.itemsPerPage})`}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Spazio occupato A4</span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {summary.fitsOnPage ? `${Math.round(summary.utilizationPercent)}%` : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Varianti totali</span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {totalVariants}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Fogli A4 necessari</span>
              <span className="font-mono-tabular font-semibold text-blue-700">
                {summary.fitsOnPage ? summary.totalPages : '—'}
              </span>
            </div>
          </div>
        </section>

        {/* Section 3: Formato Esportazione */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Formato di Esportazione</h2>

          <div className="space-y-1.5">
            {EXPORT_FORMATS.map((fmt) => {
              const active = exportConfig.format === fmt.value;
              return (
                <button
                  key={fmt.value}
                  type="button"
                  onClick={() => onChangeExportConfig({ ...exportConfig, format: fmt.value })}
                  className={`w-full text-left px-3 py-2 rounded-lg border transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-50/70'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`text-xs font-semibold ${
                      active ? 'text-blue-900' : 'text-slate-900'
                    }`}
                  >
                    {fmt.label}
                  </div>
                  <div className="text-[11px] text-slate-500 leading-snug mt-0.5">
                    {fmt.detail}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-500 mb-1">
                Risoluzione stampa
              </span>
              <select
                value={exportConfig.dpi}
                onChange={(e) =>
                  onChangeExportConfig({
                    ...exportConfig,
                    dpi: Number(e.target.value) as 150 | 300,
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                <option value={150}>150 DPI (Veloce)</option>
                <option value={300}>300 DPI (Alta stampa)</option>
              </select>
            </label>

            <label className="block">
              <span className="block text-[11px] font-medium text-slate-500 mb-1">
                Nome file
              </span>
              <input
                type="text"
                value={exportConfig.fileNamePrefix}
                onChange={(e) =>
                  onChangeExportConfig({ ...exportConfig, fileNamePrefix: e.target.value })
                }
                placeholder="numerix"
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
              />
            </label>
          </div>

          {isJpgFormat && (
            <label className="block">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1">
                <span>Qualità compressione</span>
                <span className="font-mono-tabular text-slate-700">
                  {Math.round(exportConfig.jpgQuality * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1}
                step={0.05}
                value={exportConfig.jpgQuality}
                onChange={(e) =>
                  onChangeExportConfig({
                    ...exportConfig,
                    jpgQuality: Number(e.target.value),
                  })
                }
                className="w-full accent-blue-600"
              />
            </label>
          )}
        </section>
      </div>

      {/* Pinned Export Actions Footer */}
      <div className="shrink-0 p-4 border-t border-slate-200 bg-slate-50 space-y-2">
        <button
          type="button"
          onClick={onTriggerExport}
          disabled={
            isExporting ||
            totalVariants === 0 ||
            ((exportConfig.format === 'pdf-a4' || exportConfig.format.startsWith('zip-a4')) &&
              !summary.fitsOnPage)
          }
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors"
        >
          <Download className="w-4 h-4" />
          <span>
            {exportConfig.format.startsWith('pdf')
              ? 'Genera e Scarica PDF'
              : 'Genera e Scarica ZIP'}
          </span>
        </button>

        <button
          type="button"
          onClick={onPrintDirect}
          disabled={isExporting || totalVariants === 0 || !summary.fitsOnPage}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 disabled:opacity-50 rounded-lg transition-colors"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Stampa direttamente su A4</span>
        </button>
      </div>
    </div>
  );
};
