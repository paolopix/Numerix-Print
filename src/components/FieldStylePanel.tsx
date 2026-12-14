import React from 'react';
import { Copy, RotateCcw } from 'lucide-react';
import { NumericFieldConfig } from '../types';

interface FieldStylePanelProps {
  field: NumericFieldConfig;
  otherFieldLabel?: string;
  onChange: (updated: NumericFieldConfig) => void;
  onCopyFromPrimary?: () => void;
}

const FONT_OPTIONS = [
  { value: 'DM Sans', label: 'DM Sans (Pulito)' },
  { value: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans (Moderno)' },
  { value: 'JetBrains Mono', label: 'JetBrains Mono (Tabellare)' },
  { value: 'Oswald', label: 'Oswald (Compatto)' },
  { value: 'Archivo', label: 'Archivo (Industriale)' },
  { value: 'Playfair Display', label: 'Playfair Display (Elegante)' },
  { value: 'Lora', label: 'Lora (Editoriale)' },
];

const TEXT_SWATCHES = ['#ffffff', '#0f172a', '#1e3a8a', '#b91c1c', '#15803d', '#d97706'];
const BG_SWATCHES = ['#0f172a', '#2563eb', '#ffffff', '#f1f5f9', '#dc2626', '#fef08a'];

export const FieldStylePanel: React.FC<FieldStylePanelProps> = ({
  field,
  onChange,
  onCopyFromPrimary,
}) => {
  const update = <K extends keyof NumericFieldConfig>(key: K, value: NumericFieldConfig[K]) => {
    onChange({ ...field, [key]: value });
  };

  return (
    <div className="space-y-5">
      {/* Enable & Copy row */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <label className="flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={field.enabled}
            onChange={(e) => update('enabled', e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
          />
          <span className="text-sm font-semibold text-slate-900">
            Attiva {field.label}
          </span>
        </label>

        {field.id === 'field2' && onCopyFromPrimary && (
          <button
            type="button"
            onClick={onCopyFromPrimary}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
            title="Copia font, colori e stile sfondo dal Campo 1"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copia stile 1</span>
          </button>
        )}
      </div>

      {!field.enabled ? (
        <p className="text-xs text-slate-500 leading-relaxed">
          Questo campo è disattivato e non verrà stampato sulle varianti. Attivalo per posizionarlo sull&apos;immagine.
        </p>
      ) : (
        <>
          {/* Sequence Source for Field 2 */}
          {field.id === 'field2' && (
            <div className="space-y-2.5 pb-4 border-b border-slate-200">
              <div className="text-xs font-semibold text-slate-700">Sorgente numerazione</div>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => update('syncWithPrimary', true)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    field.syncWithPrimary
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Stesso numero
                </button>
                <button
                  type="button"
                  onClick={() => update('syncWithPrimary', false)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    !field.syncWithPrimary
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Serie autonoma
                </button>
              </div>
              {!field.syncWithPrimary && (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <label className="block">
                    <span className="block text-[11px] font-medium text-slate-500 mb-1">
                      Inizio Campo 2
                    </span>
                    <input
                      type="number"
                      value={field.customStart}
                      onChange={(e) => update('customStart', Number(e.target.value) || 0)}
                      className="w-full px-2.5 py-1.5 text-sm font-mono-tabular border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] font-medium text-slate-500 mb-1">
                      Passo
                    </span>
                    <input
                      type="number"
                      value={field.customStep}
                      onChange={(e) => update('customStep', Number(e.target.value) || 1)}
                      className="w-full px-2.5 py-1.5 text-sm font-mono-tabular border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* Format: Prefix, Suffix, Zero Padding */}
          <div className="space-y-3 pb-4 border-b border-slate-200">
            <div className="text-xs font-semibold text-slate-700">Formato del testo</div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="block text-[11px] font-medium text-slate-500 mb-1">Prefisso</span>
                <input
                  type="text"
                  value={field.prefix}
                  onChange={(e) => update('prefix', e.target.value)}
                  placeholder="es. N° "
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] font-medium text-slate-500 mb-1">Suffisso</span>
                <input
                  type="text"
                  value={field.suffix}
                  onChange={(e) => update('suffix', e.target.value)}
                  placeholder="es. /26"
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
                />
              </label>
            </div>
            <label className="block">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1">
                <span>Cifre minime (riempimento zeri)</span>
                <span className="font-mono-tabular text-slate-700">
                  {field.padDigits === 1 ? 'Nessuno (1)' : `${field.padDigits} cifre (${'1'.padStart(field.padDigits, '0')})`}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={6}
                step={1}
                value={field.padDigits}
                onChange={(e) => update('padDigits', Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </label>
          </div>

          {/* Typography */}
          <div className="space-y-3 pb-4 border-b border-slate-200">
            <div className="text-xs font-semibold text-slate-700">Tipografia e Colore</div>
            <div className="grid grid-cols-3 gap-2">
              <label className="col-span-2 block">
                <span className="block text-[11px] font-medium text-slate-500 mb-1">Carattere</span>
                <select
                  value={field.fontFamily}
                  onChange={(e) => update('fontFamily', e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="block text-[11px] font-medium text-slate-500 mb-1">Peso</span>
                <select
                  value={field.fontWeight}
                  onChange={(e) =>
                    update('fontWeight', Number(e.target.value) as NumericFieldConfig['fontWeight'])
                  }
                  className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
                >
                  <option value={400}>Normale</option>
                  <option value={500}>Medio</option>
                  <option value={600}>Semi-Bold</option>
                  <option value={700}>Grassetto</option>
                  <option value={800}>Extra</option>
                </select>
              </label>
            </div>

            <label className="block">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1">
                <span>Dimensione testo</span>
                <span className="font-mono-tabular text-slate-700">{field.fontSizePercent.toFixed(1)}%</span>
              </div>
              <input
                type="range"
                min={2}
                max={24}
                step={0.5}
                value={field.fontSizePercent}
                onChange={(e) => update('fontSizePercent', Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </label>

            <label className="block">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1">
                <span>Spaziatura lettere</span>
                <span className="font-mono-tabular text-slate-700">{field.letterSpacing}</span>
              </div>
              <input
                type="range"
                min={-4}
                max={25}
                step={1}
                value={field.letterSpacing}
                onChange={(e) => update('letterSpacing', Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </label>

            <div>
              <span className="block text-[11px] font-medium text-slate-500 mb-1.5">
                Colore del testo
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={field.textColor}
                  onChange={(e) => update('textColor', e.target.value)}
                  className="h-8 w-10 rounded border border-slate-200 cursor-pointer p-0.5 bg-white"
                />
                <div className="flex items-center gap-1.5">
                  {TEXT_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => update('textColor', c)}
                      className={`w-6 h-6 rounded border transition-transform ${
                        field.textColor.toLowerCase() === c
                          ? 'border-blue-600 scale-110'
                          : 'border-slate-300'
                      }`}
                      style={{ backgroundColor: c }}
                      title={c}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Background Box & Border */}
          <div className="space-y-3 pb-4 border-b border-slate-200">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={field.backgroundEnabled}
                  onChange={(e) => update('backgroundEnabled', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span className="text-xs font-semibold text-slate-700">Sfondo dietro al testo</span>
              </label>
            </div>

            {field.backgroundEnabled && (
              <div className="space-y-3 pt-1">
                <div>
                  <span className="block text-[11px] font-medium text-slate-500 mb-1.5">
                    Colore sfondo
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={field.backgroundColor}
                      onChange={(e) => update('backgroundColor', e.target.value)}
                      className="h-8 w-10 rounded border border-slate-200 cursor-pointer p-0.5 bg-white"
                    />
                    <div className="flex items-center gap-1.5">
                      {BG_SWATCHES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => update('backgroundColor', c)}
                          className={`w-6 h-6 rounded border transition-transform ${
                            field.backgroundColor.toLowerCase() === c
                              ? 'border-blue-600 scale-110'
                              : 'border-slate-300'
                          }`}
                          style={{ backgroundColor: c }}
                          title={c}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <label className="block">
                  <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1">
                    <span>Opacità sfondo</span>
                    <span className="font-mono-tabular text-slate-700">
                      {Math.round(field.backgroundOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={field.backgroundOpacity}
                    onChange={(e) => update('backgroundOpacity', Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1">
                      <span>Margine X</span>
                      <span className="font-mono-tabular text-slate-700">
                        {field.paddingXRatio.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1.4}
                      step={0.05}
                      value={field.paddingXRatio}
                      onChange={(e) => update('paddingXRatio', Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </label>
                  <label className="block">
                    <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1">
                      <span>Margine Y</span>
                      <span className="font-mono-tabular text-slate-700">
                        {field.paddingYRatio.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={0.9}
                      step={0.05}
                      value={field.paddingYRatio}
                      onChange={(e) => update('paddingYRatio', Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </label>
                </div>

                <label className="block">
                  <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1">
                    <span>Raggio angoli</span>
                    <span className="font-mono-tabular text-slate-700">
                      {field.borderRadiusRatio.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.8}
                    step={0.05}
                    value={field.borderRadiusRatio}
                    onChange={(e) => update('borderRadiusRatio', Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </label>
              </div>
            )}

            <div className="pt-1 space-y-2">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={field.borderEnabled}
                  onChange={(e) => update('borderEnabled', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span className="text-xs font-medium text-slate-700">Bordo riquadro</span>
              </label>
              {field.borderEnabled && (
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={field.borderColor}
                    onChange={(e) => update('borderColor', e.target.value)}
                    className="h-7 w-9 rounded border border-slate-200 cursor-pointer p-0.5 bg-white"
                  />
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={0.5}
                    value={field.borderWidthPx}
                    onChange={(e) => update('borderWidthPx', Number(e.target.value))}
                    className="flex-1 accent-blue-600"
                  />
                  <span className="text-[11px] font-mono-tabular text-slate-600 w-8 text-right">
                    {field.borderWidthPx}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Position & Rotation */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Posizione e Rotazione</span>
              <button
                type="button"
                onClick={() => onChange({ ...field, xPercent: 50, yPercent: 50, rotation: 0 })}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Centra</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="block text-[11px] font-medium text-slate-500 mb-1">X (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={Number(field.xPercent.toFixed(1))}
                  onChange={(e) =>
                    update('xPercent', Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                  }
                  className="w-full px-2.5 py-1.5 text-sm font-mono-tabular border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] font-medium text-slate-500 mb-1">Y (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={Number(field.yPercent.toFixed(1))}
                  onChange={(e) =>
                    update('yPercent', Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                  }
                  className="w-full px-2.5 py-1.5 text-sm font-mono-tabular border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
                />
              </label>
            </div>

            <label className="block">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1">
                <span>Rotazione</span>
                <span className="font-mono-tabular text-slate-700">{field.rotation}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={5}
                value={field.rotation}
                onChange={(e) => update('rotation', Number(e.target.value))}
                className="w-full accent-blue-600"
              />
              <div className="flex items-center gap-1.5 mt-1.5">
                {[-90, 0, 90].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => update('rotation', deg)}
                    className={`px-2 py-0.5 text-[11px] font-mono-tabular rounded border transition-colors ${
                      field.rotation === deg
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </label>
          </div>
        </>
      )}
    </div>
  );
};
