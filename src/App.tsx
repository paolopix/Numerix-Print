import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileImage,
  Grid,
  Layers,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { A4LiveCard } from './components/A4LiveCard';
import { A4SheetPreview } from './components/A4SheetPreview';
import { FieldStylePanel } from './components/FieldStylePanel';
import { InteractiveCanvasEditor } from './components/InteractiveCanvasEditor';
import { LayoutExportPanel } from './components/LayoutExportPanel';
import { VariantsGallery } from './components/VariantsGallery';
import {
  ExportConfig,
  FieldId,
  LayoutConfig,
  LoadedImageAsset,
  NumericFieldConfig,
  RangeConfig,
} from './types';
import { drawRenderedCanvasInSlot, renderVariantToCanvas } from './utils/canvasRenderer';
import { ExportProgress, runBatchExport } from './utils/exporter';
import {
  calculateA4Layout,
  computeBestFitSizeForGrid,
  computeSequenceValues,
  mmToPx,
} from './utils/layoutMath';
import {
  createTemplateAsset,
  fileToDataUrl,
  loadImageElement,
  SAMPLE_TEMPLATES,
  SampleTemplate,
} from './utils/templates';

type WorkspaceView = 'editor' | 'a4-preview' | 'gallery';

const DEFAULT_FIELD_1: NumericFieldConfig = {
  id: 'field1',
  label: 'Campo 1',
  enabled: true,
  xPercent: 26,
  yPercent: 78,
  prefix: 'N° ',
  suffix: '',
  padDigits: 3,
  syncWithPrimary: true,
  customStart: 1,
  customStep: 1,
  fontFamily: 'JetBrains Mono',
  fontSizePercent: 8,
  fontWeight: 700,
  letterSpacing: 2,
  textColor: '#ffffff',
  backgroundEnabled: true,
  backgroundColor: '#2563eb',
  backgroundOpacity: 1,
  paddingXRatio: 0.45,
  paddingYRatio: 0.25,
  borderRadiusRatio: 0.18,
  borderEnabled: false,
  borderColor: '#0f172a',
  borderWidthPx: 2,
  rotation: 0,
};

const DEFAULT_FIELD_2: NumericFieldConfig = {
  id: 'field2',
  label: 'Campo 2',
  enabled: true,
  xPercent: 85,
  yPercent: 68,
  prefix: '#',
  suffix: '',
  padDigits: 3,
  syncWithPrimary: true,
  customStart: 1001,
  customStep: 1,
  fontFamily: 'JetBrains Mono',
  fontSizePercent: 8.5,
  fontWeight: 700,
  letterSpacing: 1,
  textColor: '#0f172a',
  backgroundEnabled: true,
  backgroundColor: '#ffffff',
  backgroundOpacity: 1,
  paddingXRatio: 0.4,
  paddingYRatio: 0.22,
  borderRadiusRatio: 0.15,
  borderEnabled: false,
  borderColor: '#0f172a',
  borderWidthPx: 2,
  rotation: 0,
};

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [imageAsset, setImageAsset] = useState<LoadedImageAsset | null>(null);
  const [baseImage, setBaseImage] = useState<HTMLImageElement | null>(null);
  const [activeTemplateId, setActiveTemplateId] = useState<string>('ticket');
  const [isDragOverUpload, setIsDragOverUpload] = useState(false);

  const [fields, setFields] = useState<[NumericFieldConfig, NumericFieldConfig]>([
    DEFAULT_FIELD_1,
    DEFAULT_FIELD_2,
  ]);
  const [activeFieldId, setActiveFieldId] = useState<FieldId>('field1');

  const [range, setRange] = useState<RangeConfig>({
    startNumber: 1,
    endNumber: 100,
    step: 1,
  });

  const [layout, setLayout] = useState<LayoutConfig>({
    orientation: 'portrait',
    unit: 'mm',
    itemWidthMm: 140,
    itemHeightMm: 63,
    lockAspectRatio: true,
    itemPlacementMode: 'auto-mixed',
    marginTopMm: 10,
    marginLeftMm: 10,
    gapXMm: 4,
    gapYMm: 4,
    centerGridOnPage: true,
    showCropMarks: true,
    showCutBorder: false,
  });

  const [exportConfig, setExportConfig] = useState<ExportConfig>({
    format: 'pdf-a4',
    dpi: 300,
    jpgQuality: 0.92,
    fileNamePrefix: 'numerazione',
  });

  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('editor');
  const [showA4Box, setShowA4Box] = useState(true);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [printSheetUrls, setPrintSheetUrls] = useState<string[]>([]);

  const applyTemplate = useCallback(async (template: SampleTemplate) => {
    try {
      const { asset, imgElement } = await createTemplateAsset(template);
      setImageAsset(asset);
      setBaseImage(imgElement);
      setActiveTemplateId(template.id);
      setFields(([f1, f2]) => [
        { ...f1, ...template.field1Preset },
        { ...f2, ...template.field2Preset },
      ]);
      setLayout((prev) => ({
        ...prev,
        itemWidthMm: template.suggestedWidthMm,
        itemHeightMm: template.suggestedHeightMm,
      }));
      setFeedbackMessage(null);
    } catch {
      setFeedbackMessage({
        type: 'error',
        text: 'Impossibile caricare il modello predefinito.',
      });
    }
  }, []);

  // Initialize with first template on mount
  useEffect(() => {
    applyTemplate(SAMPLE_TEMPLATES[0]);
  }, [applyTemplate]);

  const handleImageFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setFeedbackMessage({
        type: 'error',
        text: 'Seleziona un file immagine valido (PNG, JPG, WebP o SVG).',
      });
      return;
    }

    try {
      const src = await fileToDataUrl(file);
      const img = await loadImageElement(src);
      const width = img.naturalWidth || 1200;
      const height = img.naturalHeight || 800;
      const aspectRatio = width / height;

      setImageAsset({
        src,
        name: file.name,
        width,
        height,
        aspectRatio,
        isTemplate: false,
      });
      setBaseImage(img);
      setActiveTemplateId('custom');

      // Fit cleanly to 85mm wide or proportional A4-safe dimensions
      const defaultW = aspectRatio >= 1 ? 90 : 65;
      const defaultH = Math.max(15, Number((defaultW / aspectRatio).toFixed(1)));
      setLayout((prev) => ({
        ...prev,
        itemWidthMm: defaultW,
        itemHeightMm: defaultH,
      }));
      setFeedbackMessage({
        type: 'success',
        text: `Immagine "${file.name}" caricata (${width} × ${height} px).`,
      });
    } catch {
      setFeedbackMessage({
        type: 'error',
        text: "Errore durante il caricamento dell'immagine.",
      });
    }
  };

  const sequenceValues = useMemo(() => computeSequenceValues(range, 2000), [range]);
  const a4Summary = useMemo(
    () => calculateA4Layout(layout, sequenceValues.length),
    [layout, sequenceValues.length]
  );

  const handleUpdateField = (updated: NumericFieldConfig) => {
    setFields((prev) =>
      updated.id === 'field1' ? [updated, prev[1]] : [prev[0], updated]
    );
  };

  const handleUpdateFieldPosition = (id: FieldId, xPercent: number, yPercent: number) => {
    setFields((prev) => {
      if (id === 'field1') {
        return [{ ...prev[0], xPercent, yPercent }, prev[1]];
      }
      return [prev[0], { ...prev[1], xPercent, yPercent }];
    });
  };

  const handleCopyStyleFromPrimary = () => {
    setFields(([f1, f2]) => [
      f1,
      {
        ...f2,
        fontFamily: f1.fontFamily,
        fontSizePercent: f1.fontSizePercent,
        fontWeight: f1.fontWeight,
        letterSpacing: f1.letterSpacing,
        textColor: f1.textColor,
        backgroundEnabled: f1.backgroundEnabled,
        backgroundColor: f1.backgroundColor,
        backgroundOpacity: f1.backgroundOpacity,
        paddingXRatio: f1.paddingXRatio,
        paddingYRatio: f1.paddingYRatio,
        borderRadiusRatio: f1.borderRadiusRatio,
        borderEnabled: f1.borderEnabled,
        borderColor: f1.borderColor,
        borderWidthPx: f1.borderWidthPx,
      },
    ]);
  };

  const handleAutoFitToA4 = () => {
    if (!imageAsset) return;
    const fitted = computeBestFitSizeForGrid(1, 1, layout, imageAsset.aspectRatio);
    setLayout((prev) => ({
      ...prev,
      itemWidthMm: fitted.widthMm,
      itemHeightMm: fitted.heightMm,
    }));
  };

  const handleTriggerExport = async () => {
    if (!baseImage || sequenceValues.length === 0) return;

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsExporting(true);
    setFeedbackMessage(null);
    setExportProgress({ current: 0, total: sequenceValues.length, stage: 'Preparazione...' });

    try {
      await runBatchExport({
        baseImage,
        fields,
        range,
        layout,
        exportConfig,
        onProgress: (p) => setExportProgress(p),
        signal: controller.signal,
      });
      setFeedbackMessage({
        type: 'success',
        text: `Esportazione completata (${sequenceValues.length} varianti).`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Errore durante la generazione.';
      if (msg !== 'Esportazione annullata') {
        setFeedbackMessage({ type: 'error', text: msg });
      }
    } finally {
      setIsExporting(false);
      setExportProgress(null);
      abortControllerRef.current = null;
    }
  };

  const handleCancelExport = () => {
    abortControllerRef.current?.abort();
  };

  const handlePrintDirect = async () => {
    if (!baseImage || !a4Summary.fitsOnPage || sequenceValues.length === 0) return;
    setIsExporting(true);
    setExportProgress({
      current: 0,
      total: sequenceValues.length,
      stage: 'Preparazione fogli A4 per la stampa...',
    });

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const printDpi = 180;
      const pageW = mmToPx(a4Summary.pageWidthMm, printDpi);
      const pageH = mmToPx(a4Summary.pageHeightMm, printDpi);
      const itemW = Math.max(20, mmToPx(layout.itemWidthMm, printDpi));
      const itemH = Math.max(20, mmToPx(layout.itemHeightMm, printDpi));

      const sheetCanvas = document.createElement('canvas');
      sheetCanvas.width = pageW;
      sheetCanvas.height = pageH;
      const sheetCtx = sheetCanvas.getContext('2d');
      const itemCanvas = document.createElement('canvas');
      if (!sheetCtx) throw new Error('Canvas non disponibile');

      const urls: string[] = [];
      for (let p = 0; p < a4Summary.totalPages; p++) {
        sheetCtx.fillStyle = '#ffffff';
        sheetCtx.fillRect(0, 0, pageW, pageH);

        const startIdx = p * a4Summary.itemsPerPage;
        const endIdx = Math.min(sequenceValues.length, startIdx + a4Summary.itemsPerPage);

        for (let i = startIdx; i < endIdx; i++) {
          const indexOnPage = i - startIdx;
          const slot = a4Summary.slots[indexOnPage];
          if (!slot) continue;

          const xPx = mmToPx(slot.xMm, printDpi);
          const yPx = mmToPx(slot.yMm, printDpi);
          const wPx = mmToPx(slot.widthMm, printDpi);
          const hPx = mmToPx(slot.heightMm, printDpi);

          renderVariantToCanvas(
            itemCanvas,
            baseImage,
            fields,
            i,
            sequenceValues[i],
            itemW,
            itemH
          );
          drawRenderedCanvasInSlot(sheetCtx, itemCanvas, xPx, yPx, wPx, hPx, slot.rotated);

          if (layout.showCutBorder) {
            sheetCtx.strokeStyle = '#cbd5e1';
            sheetCtx.lineWidth = 1;
            sheetCtx.strokeRect(xPx, yPx, wPx, hPx);
          }

          setExportProgress({
            current: i + 1,
            total: sequenceValues.length,
            stage: `Foglio ${p + 1} di ${a4Summary.totalPages}`,
          });
        }
        urls.push(sheetCanvas.toDataURL('image/jpeg', 0.92));
        await new Promise((r) => setTimeout(r, 0));
      }

      setPrintSheetUrls(urls);
      setIsExporting(false);
      setExportProgress(null);

      setTimeout(() => {
        window.print();
      }, 150);
    } catch {
      setIsExporting(false);
      setExportProgress(null);
      setFeedbackMessage({
        type: 'error',
        text: 'Impossibile preparare la stampa diretta. Prova a scaricare il PDF A4.',
      });
    }
  };

  const activeField = activeFieldId === 'field1' ? fields[0] : fields[1];

  return (
    <>
      <div id="app-shell" className="min-h-screen lg:h-screen flex flex-col bg-slate-50 text-slate-900">
        {/* Top Bar Contract: 3 zones separated by gap-8 */}
        <header className="shrink-0 bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setWorkspaceView('editor');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Numerix Print
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Carica Immagine
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceView('editor')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                workspaceView === 'editor' ? 'text-slate-900 underline underline-offset-4' : ''
              }`}
            >
              Editor Campi
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceView('a4-preview')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                workspaceView === 'a4-preview' ? 'text-slate-900 underline underline-offset-4' : ''
              }`}
            >
              Impaginazione A4
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceView('gallery')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                workspaceView === 'gallery' ? 'text-slate-900 underline underline-offset-4' : ''
              }`}
            >
              Tutte le Varianti
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleTriggerExport}
              disabled={isExporting || !baseImage || sequenceValues.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Esporta {exportConfig.format.startsWith('pdf') ? 'PDF' : 'ZIP'}</span>
            </button>
          </div>
        </header>

        {/* Feedback Banner */}
        {feedbackMessage && (
          <div
            className={`shrink-0 px-6 py-2 text-xs font-medium flex items-center justify-between border-b ${
              feedbackMessage.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedbackMessage.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{feedbackMessage.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackMessage(null)}
              className="p-0.5 hover:opacity-70"
              aria-label="Chiudi avviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 3-Column Studio Workspace */}
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          {/* Left Panel: Image Source, Numeric Range & 2 Field Styles */}
          <aside className="w-full lg:w-[305px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto p-4 space-y-5 panel-scroll">
              {/* 1. Upload Image or Pick Template */}
              <section className="space-y-3 pb-4 border-b border-slate-200">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">1. Immagine Base</h2>
                  {imageAsset && (
                    <span className="text-[11px] font-mono-tabular text-slate-500">
                      {imageAsset.width}×{imageAsset.height}px
                    </span>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleImageFile(file);
                    e.target.value = '';
                  }}
                  className="hidden"
                />

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOverUpload(true);
                  }}
                  onDragLeave={() => setIsDragOverUpload(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragOverUpload(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleImageFile(file);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`border border-dashed rounded-lg p-3.5 text-center cursor-pointer transition-colors ${
                    isDragOverUpload
                      ? 'border-blue-600 bg-blue-50'
                      : 'border-slate-300 hover:border-blue-500 hover:bg-slate-50'
                  }`}
                >
                  <Upload className="w-4 h-4 text-slate-500 mx-auto mb-1.5" />
                  <div className="text-xs font-semibold text-slate-800">
                    Carica la tua immagine
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {imageAsset && !imageAsset.isTemplate
                      ? imageAsset.name
                      : 'Trascina qui PNG, JPG, SVG o clicca'}
                  </div>
                </div>

                {/* Built-in Templates */}
                <div>
                  <span className="block text-[11px] font-medium text-slate-500 mb-1.5">
                    Oppure prova con un modello pronto
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SAMPLE_TEMPLATES.map((tpl) => {
                      const active = activeTemplateId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => applyTemplate(tpl)}
                          className={`px-2 py-1.5 text-[11px] font-medium rounded border transition-colors truncate ${
                            active
                              ? 'border-blue-600 bg-blue-50 text-blue-800'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                          title={tpl.subtitle}
                        >
                          {tpl.name.split(' ')[0]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* 2. Progressive Range */}
              <section className="space-y-3 pb-4 border-b border-slate-200">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">2. Intervallo Numeri</h2>
                  <span className="text-[11px] font-mono-tabular text-slate-500">
                    {sequenceValues.length} varianti
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <label className="block">
                    <span className="block text-[11px] font-medium text-slate-500 mb-1">
                      Da numero
                    </span>
                    <input
                      type="number"
                      value={range.startNumber}
                      onChange={(e) => {
                        setRange({ ...range, startNumber: Number(e.target.value) || 0 });
                        setPreviewIndex(0);
                      }}
                      className="w-full px-2.5 py-1.5 text-sm font-mono-tabular border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-[11px] font-medium text-slate-500 mb-1">
                      A numero
                    </span>
                    <input
                      type="number"
                      value={range.endNumber}
                      onChange={(e) => {
                        setRange({ ...range, endNumber: Number(e.target.value) || 0 });
                        setPreviewIndex(0);
                      }}
                      className="w-full px-2.5 py-1.5 text-sm font-mono-tabular border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-[11px] font-medium text-slate-500 mb-1">
                      Passo
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={range.step}
                      onChange={(e) =>
                        setRange({
                          ...range,
                          step: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-sm font-mono-tabular border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
                    />
                  </label>
                </div>

                {Math.abs(range.endNumber - range.startNumber) / Math.max(1, range.step) >=
                  2000 && (
                  <p className="text-[11px] text-amber-700">
                    Limite massimo di sicurezza: 2.000 varianti per batch.
                  </p>
                )}
              </section>

              {/* 3. Two Numeric Fields Configuration */}
              <section className="space-y-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  3. Stile Campi Numerici
                </h2>

                {/* Field 1 / Field 2 selector */}
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  {fields.map((f) => {
                    const active = activeFieldId === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setActiveFieldId(f.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {f.label} {!f.enabled ? '(Off)' : ''}
                      </button>
                    );
                  })}
                </div>

                <FieldStylePanel
                  field={activeField}
                  onChange={handleUpdateField}
                  onCopyFromPrimary={
                    activeFieldId === 'field2' ? handleCopyStyleFromPrimary : undefined
                  }
                />
              </section>
            </div>
          </aside>

          {/* Center Interactive Workspace */}
          <main className="flex-1 flex flex-col min-w-0 min-h-[460px] lg:min-h-0 workbench-grid">
            {/* Workspace View Switcher Toolbar */}
            <div className="shrink-0 bg-white border-b border-slate-200 px-5 py-2.5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setWorkspaceView('editor')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    workspaceView === 'editor'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Editor Posizione</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceView('a4-preview')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    workspaceView === 'a4-preview'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Anteprima Foglio A4</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceView('gallery')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    workspaceView === 'gallery'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" />
                  <span>Tutte le Varianti</span>
                </button>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-500 font-mono-tabular">
                  <span>
                    {layout.itemWidthMm.toFixed(1)} × {layout.itemHeightMm.toFixed(1)} mm
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {a4Summary.fitsOnPage
                      ? `${a4Summary.itemsPerPage} per A4 (${a4Summary.totalPages} fogli)`
                      : 'Fuori A4'}
                  </span>
                </div>
                {workspaceView === 'editor' && (
                  <button
                    type="button"
                    onClick={() => setShowA4Box((v) => !v)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      showA4Box
                        ? 'border-blue-200 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {showA4Box ? 'Nascondi riquadro A4' : 'Mostra riquadro A4'}
                  </button>
                )}
              </div>
            </div>

            {/* Active View Content */}
            <div className="flex-1 min-h-0">
              {!imageAsset || !baseImage ? (
                <div className="flex items-center justify-center h-full text-sm text-slate-500">
                  <FileImage className="w-5 h-5 mr-2" />
                  Carica un&apos;immagine per iniziare.
                </div>
              ) : workspaceView === 'editor' ? (
                <div className="flex flex-col xl:flex-row h-full min-h-0">
                  <div className="flex-1 min-w-0 min-h-[320px] xl:min-h-0">
                    <InteractiveCanvasEditor
                      imageAsset={imageAsset}
                      baseImage={baseImage}
                      fields={fields}
                      activeFieldId={activeFieldId}
                      onSelectField={setActiveFieldId}
                      onUpdateFieldPosition={handleUpdateFieldPosition}
                      sequenceValues={sequenceValues}
                      previewIndex={previewIndex}
                      onChangePreviewIndex={setPreviewIndex}
                    />
                  </div>
                  {showA4Box && (
                    <div className="w-full xl:w-[295px] shrink-0 h-[340px] xl:h-full min-h-0">
                      <A4LiveCard
                        baseImage={baseImage}
                        fields={fields}
                        sequenceValues={sequenceValues}
                        layout={layout}
                        summary={a4Summary}
                        onAutoFitToA4={handleAutoFitToA4}
                        onExpandFullPreview={() => setWorkspaceView('a4-preview')}
                      />
                    </div>
                  )}
                </div>
              ) : workspaceView === 'a4-preview' ? (
                <A4SheetPreview
                  baseImage={baseImage}
                  fields={fields}
                  sequenceValues={sequenceValues}
                  layout={layout}
                  summary={a4Summary}
                  onAutoFitToA4={handleAutoFitToA4}
                />
              ) : (
                <VariantsGallery
                  baseImage={baseImage}
                  imageAsset={imageAsset}
                  fields={fields}
                  sequenceValues={sequenceValues}
                />
              )}
            </div>
          </main>

          {/* Right Panel: Dimensions, A4 Imposition & Export */}
          <aside className="w-full lg:w-[305px] shrink-0 flex flex-col min-h-0">
            {imageAsset && (
              <LayoutExportPanel
                imageAsset={imageAsset}
                layout={layout}
                summary={a4Summary}
                totalVariants={sequenceValues.length}
                exportConfig={exportConfig}
                isExporting={isExporting}
                onChangeLayout={setLayout}
                onChangeExportConfig={setExportConfig}
                onTriggerExport={handleTriggerExport}
                onPrintDirect={handlePrintDirect}
              />
            )}
          </aside>
        </div>

        {/* Batch Generation Progress Overlay */}
        {isExporting && exportProgress && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl p-6 shadow-xl space-y-4">
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-slate-900">
                  Generazione in corso
                </h3>
                <p className="text-xs text-slate-600">{exportProgress.stage}</p>
              </div>

              <div className="space-y-1.5">
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-150"
                    style={{
                      width: `${Math.round(
                        (exportProgress.current / Math.max(1, exportProgress.total)) * 100
                      )}%`,
                    }}
                  />
                </div>
                <div className="flex justify-between text-[11px] font-mono-tabular text-slate-500">
                  <span>
                    {exportProgress.current} / {exportProgress.total}
                  </span>
                  <span>
                    {Math.round(
                      (exportProgress.current / Math.max(1, exportProgress.total)) * 100
                    )}
                    %
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCancelExport}
                className="w-full py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Annulla operazione
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Print-Only Container for Direct Browser A4 Printing */}
      <div id="print-sheets-container" aria-hidden="true">
        {printSheetUrls.map((url, idx) => (
          <img
            key={idx}
            src={url}
            alt={`Foglio A4 ${idx + 1}`}
            className="print-a4-page"
          />
        ))}
      </div>
    </>
  );
}
