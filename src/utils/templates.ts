import { LoadedImageAsset, NumericFieldConfig } from '../types';

export interface SampleTemplate {
  id: string;
  name: string;
  subtitle: string;
  suggestedWidthMm: number;
  suggestedHeightMm: number;
  svg: string;
  field1Preset: Partial<NumericFieldConfig>;
  field2Preset: Partial<NumericFieldConfig>;
}

const TICKET_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="720" viewBox="0 0 1600 720">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#1e293b" />
    </linearGradient>
  </defs>
  <rect width="1600" height="720" fill="#f8fafc" />
  <rect x="24" y="24" width="1552" height="672" rx="18" fill="url(#bg)" />
  <rect x="44" y="44" width="1512" height="632" rx="12" fill="none" stroke="#334155" stroke-width="2" />
  <line x1="1140" y1="44" x2="1140" y2="676" stroke="#64748b" stroke-width="3" stroke-dasharray="14 12" />
  <circle cx="1140" cy="24" r="20" fill="#f8fafc" />
  <circle cx="1140" cy="696" r="20" fill="#f8fafc" />
  <text x="96" y="135" fill="#94a3b8" font-family="sans-serif" font-size="28" font-weight="600" letter-spacing="4">INGRESSO SPECIALE · EDIZIONE NUMERATA</text>
  <text x="96" y="245" fill="#ffffff" font-family="sans-serif" font-size="82" font-weight="700">GRAN SERATA DI GALA</text>
  <text x="96" y="315" fill="#cbd5e1" font-family="sans-serif" font-size="32">Teatro Comunale · Ore 21:00 · Posto Unico Numerato</text>
  <rect x="96" y="380" width="960" height="2" fill="#334155" />
  <text x="96" y="445" fill="#94a3b8" font-family="sans-serif" font-size="24">Conservare il tagliando per il controllo all'ingresso e l'estrazione finale.</text>
  <text x="1205" y="140" fill="#94a3b8" font-family="sans-serif" font-size="24" font-weight="600" letter-spacing="3">MATRICE</text>
  <text x="1205" y="190" fill="#e2e8f0" font-family="sans-serif" font-size="30" font-weight="700">CONTROLLO</text>
  <rect x="1205" y="230" width="290" height="2" fill="#334155" />
  <text x="1205" y="285" fill="#94a3b8" font-family="sans-serif" font-size="22">Data: 20/12/2026</text>
</svg>`;

const TAG_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="650" viewBox="0 0 1000 650">
  <rect width="1000" height="650" fill="#ffffff" />
  <rect x="20" y="20" width="960" height="610" rx="14" fill="#ffffff" stroke="#0f172a" stroke-width="6" />
  <rect x="20" y="20" width="960" height="145" rx="14" fill="#0f172a" />
  <rect x="20" y="140" width="960" height="25" fill="#0f172a" />
  <text x="64" y="108" fill="#ffffff" font-family="sans-serif" font-size="48" font-weight="700" letter-spacing="2">ETICHETTA SERIE LIMITATA</text>
  <text x="64" y="245" fill="#475569" font-family="sans-serif" font-size="28" font-weight="600">CODICE ARTICOLO</text>
  <text x="64" y="435" fill="#475569" font-family="sans-serif" font-size="28" font-weight="600">NUMERO PROGRESSIVO LOTTO</text>
  <line x1="64" y1="365" x2="936" y2="365" stroke="#e2e8f0" stroke-width="3" />
  <text x="64" y="585" fill="#64748b" font-family="sans-serif" font-size="22">Controllo qualità verificato · Archiviazione interna</text>
</svg>`;

const VOUCHER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="780" viewBox="0 0 1400 780">
  <rect width="1400" height="780" fill="#f8fafc" />
  <rect x="28" y="28" width="1344" height="724" rx="20" fill="#ffffff" stroke="#cbd5e1" stroke-width="4" />
  <rect x="28" y="28" width="440" height="724" rx="20" fill="#1e3a8a" />
  <rect x="440" y="28" width="28" height="724" fill="#1e3a8a" />
  <text x="80" y="150" fill="#93c5fd" font-family="sans-serif" font-size="26" font-weight="700" letter-spacing="3">BUONO REGALO</text>
  <text x="80" y="250" fill="#ffffff" font-family="sans-serif" font-size="88" font-weight="700">€ 50</text>
  <text x="80" y="320" fill="#dbeafe" font-family="sans-serif" font-size="28">Valido su tutto il catalogo</text>
  <text x="530" y="150" fill="#0f172a" font-family="sans-serif" font-size="52" font-weight="700">VOUCHER NOMINATIVO</text>
  <text x="530" y="210" fill="#64748b" font-family="sans-serif" font-size="28">Presentare questo codice univoco alla cassa al momento dell'acquisto.</text>
  <line x1="530" y1="265" x2="1300" y2="265" stroke="#e2e8f0" stroke-width="2" />
  <text x="530" y="340" fill="#475569" font-family="sans-serif" font-size="24" font-weight="600">CODICE IDENTIFICATIVO</text>
  <text x="530" y="535" fill="#475569" font-family="sans-serif" font-size="24" font-weight="600">NUMERO SERIE</text>
</svg>`;

export const SAMPLE_TEMPLATES: SampleTemplate[] = [
  {
    id: 'ticket',
    name: 'Biglietto con Matrice',
    subtitle: 'Doppio numero sincronizzato su corpo e matrice',
    suggestedWidthMm: 140,
    suggestedHeightMm: 63,
    svg: TICKET_SVG,
    field1Preset: {
      xPercent: 26,
      yPercent: 78,
      prefix: 'N° ',
      padDigits: 3,
      fontSizePercent: 8,
      backgroundColor: '#2563eb',
      textColor: '#ffffff',
      backgroundOpacity: 1,
      rotation: 0,
    },
    field2Preset: {
      xPercent: 85,
      yPercent: 68,
      prefix: '#',
      padDigits: 3,
      fontSizePercent: 8.5,
      backgroundColor: '#ffffff',
      textColor: '#0f172a',
      backgroundOpacity: 1,
      rotation: 0,
    },
  },
  {
    id: 'tag',
    name: 'Etichetta Prodotto',
    subtitle: 'Cartellino compatto multi-copia per foglio A4',
    suggestedWidthMm: 85,
    suggestedHeightMm: 55,
    svg: TAG_SVG,
    field1Preset: {
      xPercent: 28,
      yPercent: 46,
      prefix: 'ART-',
      padDigits: 4,
      fontSizePercent: 9,
      backgroundColor: '#f1f5f9',
      textColor: '#0f172a',
      backgroundOpacity: 1,
      rotation: 0,
    },
    field2Preset: {
      xPercent: 28,
      yPercent: 77,
      prefix: 'LOT ',
      padDigits: 3,
      fontSizePercent: 9.5,
      backgroundColor: '#0f172a',
      textColor: '#ffffff',
      backgroundOpacity: 1,
      rotation: 0,
    },
  },
  {
    id: 'voucher',
    name: 'Buono Sconto',
    subtitle: 'Voucher promozionale con codice e serie',
    suggestedWidthMm: 135,
    suggestedHeightMm: 75,
    svg: VOUCHER_SVG,
    field1Preset: {
      xPercent: 54,
      yPercent: 52,
      prefix: 'VIP-',
      padDigits: 3,
      fontSizePercent: 8,
      backgroundColor: '#eff6ff',
      textColor: '#1e3a8a',
      backgroundOpacity: 1,
      rotation: 0,
    },
    field2Preset: {
      xPercent: 54,
      yPercent: 77,
      prefix: 'SERIE ',
      padDigits: 3,
      fontSizePercent: 7.5,
      backgroundColor: '#0f172a',
      textColor: '#ffffff',
      backgroundOpacity: 1,
      rotation: 0,
    },
  },
];

export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Impossibile leggere il file immagine'));
      }
    };
    reader.onerror = () => reject(new Error('Errore durante la lettura del file'));
    reader.readAsDataURL(file);
  });
}

export async function createTemplateAsset(template: SampleTemplate): Promise<{
  asset: LoadedImageAsset;
  imgElement: HTMLImageElement;
}> {
  const src = svgToDataUrl(template.svg);
  const imgElement = await loadImageElement(src);
  const width = imgElement.naturalWidth || 1200;
  const height = imgElement.naturalHeight || 700;
  return {
    asset: {
      src,
      name: template.name,
      width,
      height,
      aspectRatio: width / height,
      isTemplate: true,
    },
    imgElement,
  };
}
