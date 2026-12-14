import { NumericFieldConfig } from '../types';
import { formatFieldDisplayText } from './layoutMath';

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) {
    return `rgba(255, 255, 255, ${alpha})`;
  }
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function measureTextWithSpacing(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacingPx: number
): number {
  if (!text) return 0;
  if (Math.abs(letterSpacingPx) < 0.05) {
    return ctx.measureText(text).width;
  }
  let total = 0;
  for (let i = 0; i < text.length; i++) {
    total += ctx.measureText(text[i]).width;
    if (i < text.length - 1) {
      total += letterSpacingPx;
    }
  }
  return total;
}

function drawTextWithSpacing(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  letterSpacingPx: number
): void {
  if (!text) return;
  if (Math.abs(letterSpacingPx) < 0.05) {
    ctx.textAlign = 'center';
    ctx.fillText(text, centerX, centerY);
    return;
  }

  const totalWidth = measureTextWithSpacing(ctx, text, letterSpacingPx);
  let cursorX = centerX - totalWidth / 2;
  ctx.textAlign = 'left';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    ctx.fillText(ch, cursorX, centerY);
    cursorX += ctx.measureText(ch).width + letterSpacingPx;
  }
}

export interface RenderedFieldMetrics {
  widthPercent: number;
  heightPercent: number;
}

export interface RenderedVariantMetrics {
  field1?: RenderedFieldMetrics;
  field2?: RenderedFieldMetrics;
}

export function drawNumericFieldOnContext(
  ctx: CanvasRenderingContext2D,
  field: NumericFieldConfig,
  text: string,
  canvasWidth: number,
  canvasHeight: number
): RenderedFieldMetrics | undefined {
  if (!field.enabled) return undefined;

  const fontSizePx = Math.max(4, (field.fontSizePercent / 100) * canvasHeight);
  const letterSpacingPx = (field.letterSpacing / 100) * fontSizePx;
  const centerX = (field.xPercent / 100) * canvasWidth;
  const centerY = (field.yPercent / 100) * canvasHeight;

  ctx.save();
  ctx.translate(centerX, centerY);
  if (field.rotation !== 0) {
    ctx.rotate((field.rotation * Math.PI) / 180);
  }

  ctx.font = `${field.fontWeight} ${fontSizePx}px "${field.fontFamily}", sans-serif`;
  ctx.textBaseline = 'middle';

  const textWidth = measureTextWithSpacing(ctx, text, letterSpacingPx);
  const padX = field.paddingXRatio * fontSizePx;
  const padY = field.paddingYRatio * fontSizePx;
  const boxWidth = textWidth + padX * 2;
  const boxHeight = fontSizePx * 1.18 + padY * 2;
  const radius = field.borderRadiusRatio * fontSizePx;

  if (field.backgroundEnabled && field.backgroundOpacity > 0) {
    drawRoundedRectPath(ctx, -boxWidth / 2, -boxHeight / 2, boxWidth, boxHeight, radius);
    ctx.fillStyle = hexToRgba(field.backgroundColor, field.backgroundOpacity);
    ctx.fill();
  }

  if (field.borderEnabled && field.borderWidthPx > 0) {
    const scaledStroke = Math.max(0.75, (field.borderWidthPx / 1000) * canvasHeight);
    drawRoundedRectPath(ctx, -boxWidth / 2, -boxHeight / 2, boxWidth, boxHeight, radius);
    ctx.strokeStyle = field.borderColor;
    ctx.lineWidth = scaledStroke;
    ctx.stroke();
  }

  ctx.fillStyle = field.textColor;
  drawTextWithSpacing(ctx, text, 0, fontSizePx * 0.03, letterSpacingPx);

  ctx.restore();

  return {
    widthPercent: (boxWidth / Math.max(1, canvasWidth)) * 100,
    heightPercent: (boxHeight / Math.max(1, canvasHeight)) * 100,
  };
}

export function renderVariantToCanvas(
  canvas: HTMLCanvasElement,
  baseImage: HTMLImageElement,
  fields: [NumericFieldConfig, NumericFieldConfig],
  indexInBatch: number,
  primaryValue: number,
  targetWidthPx: number,
  targetHeightPx: number,
  opaqueBackgroundColor = '#ffffff'
): RenderedVariantMetrics {
  const width = Math.max(1, Math.round(targetWidthPx));
  const height = Math.max(1, Math.round(targetHeightPx));

  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return {};

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.fillStyle = opaqueBackgroundColor;
  ctx.fillRect(0, 0, width, height);

  ctx.drawImage(baseImage, 0, 0, width, height);

  const metrics: RenderedVariantMetrics = {};
  for (const field of fields) {
    if (!field.enabled) continue;
    const text = formatFieldDisplayText(indexInBatch, primaryValue, field);
    const box = drawNumericFieldOnContext(ctx, field, text, width, height);
    if (field.id === 'field1') metrics.field1 = box;
    if (field.id === 'field2') metrics.field2 = box;
  }
  return metrics;
}

export function drawRenderedCanvasInSlot(
  sheetCtx: CanvasRenderingContext2D,
  itemCanvas: HTMLCanvasElement,
  xPx: number,
  yPx: number,
  slotWidthPx: number,
  slotHeightPx: number,
  rotated: boolean
): void {
  if (!rotated) {
    sheetCtx.drawImage(itemCanvas, xPx, yPx, slotWidthPx, slotHeightPx);
    return;
  }

  sheetCtx.save();
  sheetCtx.translate(xPx + slotWidthPx / 2, yPx + slotHeightPx / 2);
  sheetCtx.rotate(Math.PI / 2);
  sheetCtx.drawImage(
    itemCanvas,
    -slotHeightPx / 2,
    -slotWidthPx / 2,
    slotHeightPx,
    slotWidthPx
  );
  sheetCtx.restore();
}

export function writeRotated90Canvas(
  sourceCanvas: HTMLCanvasElement,
  targetCanvas: HTMLCanvasElement
): void {
  const w = sourceCanvas.height;
  const h = sourceCanvas.width;
  if (targetCanvas.width !== w) targetCanvas.width = w;
  if (targetCanvas.height !== h) targetCanvas.height = h;
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(sourceCanvas, -sourceCanvas.width / 2, -sourceCanvas.height / 2);
  ctx.restore();
}
