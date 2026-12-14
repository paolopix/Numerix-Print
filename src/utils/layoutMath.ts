import {
  A4LayoutSummary,
  LayoutConfig,
  NumericFieldConfig,
  PlacementSlot,
  RangeConfig,
} from '../types';

export const A4_SHORT_MM = 210;
export const A4_LONG_MM = 297;

export function getA4DimensionsMm(orientation: 'portrait' | 'landscape'): {
  widthMm: number;
  heightMm: number;
} {
  return orientation === 'portrait'
    ? { widthMm: A4_SHORT_MM, heightMm: A4_LONG_MM }
    : { widthMm: A4_LONG_MM, heightMm: A4_SHORT_MM };
}

export function computeSequenceValues(range: RangeConfig, maxLimit = 2000): number[] {
  const start = Math.round(Number.isFinite(range.startNumber) ? range.startNumber : 1);
  const end = Math.round(Number.isFinite(range.endNumber) ? range.endNumber : 100);
  const rawStep = Math.abs(Math.round(Number.isFinite(range.step) ? range.step : 1));
  const step = rawStep < 1 ? 1 : rawStep;

  const values: number[] = [];
  if (start <= end) {
    for (let n = start; n <= end && values.length < maxLimit; n += step) {
      values.push(n);
    }
  } else {
    for (let n = start; n >= end && values.length < maxLimit; n -= step) {
      values.push(n);
    }
  }
  return values;
}

export function getFieldNumericValue(
  indexInBatch: number,
  primaryValue: number,
  field: NumericFieldConfig
): number {
  if (field.id === 'field1' || field.syncWithPrimary) {
    return primaryValue;
  }
  return field.customStart + indexInBatch * field.customStep;
}

export function formatFieldDisplayText(
  indexInBatch: number,
  primaryValue: number,
  field: NumericFieldConfig
): string {
  const numericValue = getFieldNumericValue(indexInBatch, primaryValue, field);
  const isNegative = numericValue < 0;
  const absStr = String(Math.abs(Math.round(numericValue)));
  const padded = field.padDigits > 1 ? absStr.padStart(field.padDigits, '0') : absStr;
  const numberPart = isNegative ? `-${padded}` : padded;
  return `${field.prefix}${numberPart}${field.suffix}`;
}

interface PackSolution {
  slots: PlacementSlot[];
  rotatedCount: number;
}

function buildUniformGridSlots(
  rw: number,
  rh: number,
  w: number,
  h: number,
  gapX: number,
  gapY: number,
  rotated: boolean
): PlacementSlot[] {
  if (w > rw + 0.001 || h > rh + 0.001) return [];
  const cols = Math.floor((rw + gapX + 0.001) / (w + gapX));
  const rows = Math.floor((rh + gapY + 0.001) / (h + gapY));
  if (cols <= 0 || rows <= 0) return [];

  const slots: PlacementSlot[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      slots.push({
        xMm: c * (w + gapX),
        yMm: r * (h + gapY),
        widthMm: w,
        heightMm: h,
        rotated,
      });
    }
  }
  return slots;
}

function offsetSlots(slots: PlacementSlot[], dx: number, dy: number): PlacementSlot[] {
  return slots.map((s) => ({
    ...s,
    xMm: s.xMm + dx,
    yMm: s.yMm + dy,
  }));
}

function isBetterSolution(candidate: PackSolution, currentBest: PackSolution): boolean {
  if (candidate.slots.length !== currentBest.slots.length) {
    return candidate.slots.length > currentBest.slots.length;
  }
  if (candidate.rotatedCount !== currentBest.rotatedCount) {
    return candidate.rotatedCount < currentBest.rotatedCount;
  }
  return false;
}

function solveOptimalMixedPacking(
  usableW: number,
  usableH: number,
  itemW: number,
  itemH: number,
  gapX: number,
  gapY: number
): PlacementSlot[] {
  const minSide = Math.min(itemW, itemH);
  const memo = new Map<string, PackSolution>();

  const solve = (rw: number, rh: number, depth: number): PackSolution => {
    if (rw + 0.001 < minSide || rh + 0.001 < minSide) {
      return { slots: [], rotatedCount: 0 };
    }

    const key = `${Math.round(rw * 20)}x${Math.round(rh * 20)}x${depth}`;
    const cached = memo.get(key);
    if (cached) return cached;

    // Base candidates: pure normal grid and pure 90°-rotated grid
    const normalSlots = buildUniformGridSlots(rw, rh, itemW, itemH, gapX, gapY, false);
    const rotatedSlots = buildUniformGridSlots(rw, rh, itemH, itemW, gapX, gapY, true);

    let best: PackSolution = { slots: normalSlots, rotatedCount: 0 };
    const rotatedCandidate: PackSolution = {
      slots: rotatedSlots,
      rotatedCount: rotatedSlots.length,
    };
    if (isBetterSolution(rotatedCandidate, best)) {
      best = rotatedCandidate;
    }

    if (depth >= 4 || Math.abs(itemW - itemH) < 0.05) {
      memo.set(key, best);
      return best;
    }

    const orientations: Array<{ w: number; h: number; rotated: boolean }> = [
      { w: itemW, h: itemH, rotated: false },
      { w: itemH, h: itemW, rotated: true },
    ];

    for (const ori of orientations) {
      if (ori.w > rw + 0.001 || ori.h > rh + 0.001) continue;

      const maxCols = Math.floor((rw + gapX + 0.001) / (ori.w + gapX));
      const maxRows = Math.floor((rh + gapY + 0.001) / (ori.h + gapY));

      // 1. Vertical strip splits: k columns of `ori` on the left, remainder on right & bottom
      for (let k = 1; k <= maxCols; k++) {
        const stripW = k * ori.w + (k - 1) * gapX;
        const rowsInStrip = maxRows;
        const usedH = rowsInStrip * ori.h + (rowsInStrip - 1) * gapY;

        const stripSlots = buildUniformGridSlots(
          stripW,
          usedH,
          ori.w,
          ori.h,
          gapX,
          gapY,
          ori.rotated
        );

        const bottomRemH = rh - usedH - gapY;
        const bottomSol =
          bottomRemH + 0.001 >= minSide
            ? solve(stripW, bottomRemH, depth + 1)
            : { slots: [], rotatedCount: 0 };

        const rightRemW = rw - stripW - gapX;
        const rightSol =
          rightRemW + 0.001 >= minSide
            ? solve(rightRemW, rh, depth + 1)
            : { slots: [], rotatedCount: 0 };

        const combined: PackSolution = {
          slots: [
            ...stripSlots,
            ...offsetSlots(bottomSol.slots, 0, usedH + gapY),
            ...offsetSlots(rightSol.slots, stripW + gapX, 0),
          ],
          rotatedCount:
            (ori.rotated ? stripSlots.length : 0) +
            bottomSol.rotatedCount +
            rightSol.rotatedCount,
        };

        if (isBetterSolution(combined, best)) {
          best = combined;
        }
      }

      // 2. Horizontal band splits: r rows of `ori` on top, remainder on right & bottom
      for (let r = 1; r <= maxRows; r++) {
        const bandH = r * ori.h + (r - 1) * gapY;
        const colsInBand = maxCols;
        const usedW = colsInBand * ori.w + (colsInBand - 1) * gapX;

        const bandSlots = buildUniformGridSlots(
          usedW,
          bandH,
          ori.w,
          ori.h,
          gapX,
          gapY,
          ori.rotated
        );

        const rightRemW = rw - usedW - gapX;
        const rightSol =
          rightRemW + 0.001 >= minSide
            ? solve(rightRemW, bandH, depth + 1)
            : { slots: [], rotatedCount: 0 };

        const bottomRemH = rh - bandH - gapY;
        const bottomSol =
          bottomRemH + 0.001 >= minSide
            ? solve(rw, bottomRemH, depth + 1)
            : { slots: [], rotatedCount: 0 };

        const combined: PackSolution = {
          slots: [
            ...bandSlots,
            ...offsetSlots(rightSol.slots, usedW + gapX, 0),
            ...offsetSlots(bottomSol.slots, 0, bandH + gapY),
          ],
          rotatedCount:
            (ori.rotated ? bandSlots.length : 0) +
            rightSol.rotatedCount +
            bottomSol.rotatedCount,
        };

        if (isBetterSolution(combined, best)) {
          best = combined;
        }
      }
    }

    memo.set(key, best);
    return best;
  };

  return solve(usableW, usableH, 0).slots;
}

export function calculateA4Layout(layout: LayoutConfig, totalItems: number): A4LayoutSummary {
  const { widthMm: pageWidthMm, heightMm: pageHeightMm } = getA4DimensionsMm(layout.orientation);

  const marginH = Math.max(0, layout.marginLeftMm) * 2;
  const marginV = Math.max(0, layout.marginTopMm) * 2;

  const usableWidthMm = Math.max(0, pageWidthMm - marginH);
  const usableHeightMm = Math.max(0, pageHeightMm - marginV);

  const itemW = Math.max(1, layout.itemWidthMm);
  const itemH = Math.max(1, layout.itemHeightMm);
  const gapX = Math.max(0, layout.gapXMm);
  const gapY = Math.max(0, layout.gapYMm);

  let rawSlots: PlacementSlot[] = [];
  let cols = 0;
  let rows = 0;

  if (layout.itemPlacementMode === 'normal') {
    rawSlots = buildUniformGridSlots(usableWidthMm, usableHeightMm, itemW, itemH, gapX, gapY, false);
    if (rawSlots.length > 0) {
      cols = Math.floor((usableWidthMm + gapX + 0.001) / (itemW + gapX));
      rows = Math.floor((usableHeightMm + gapY + 0.001) / (itemH + gapY));
    }
  } else if (layout.itemPlacementMode === 'rotated') {
    rawSlots = buildUniformGridSlots(usableWidthMm, usableHeightMm, itemH, itemW, gapX, gapY, true);
    if (rawSlots.length > 0) {
      cols = Math.floor((usableWidthMm + gapX + 0.001) / (itemH + gapX));
      rows = Math.floor((usableHeightMm + gapY + 0.001) / (itemW + gapY));
    }
  } else {
    rawSlots = solveOptimalMixedPacking(usableWidthMm, usableHeightMm, itemW, itemH, gapX, gapY);
    if (rawSlots.length > 0) {
      const allNormal = rawSlots.every((s) => !s.rotated);
      const allRotated = rawSlots.every((s) => s.rotated);
      if (allNormal) {
        cols = Math.floor((usableWidthMm + gapX + 0.001) / (itemW + gapX));
        rows = Math.floor((usableHeightMm + gapY + 0.001) / (itemH + gapY));
      } else if (allRotated) {
        cols = Math.floor((usableWidthMm + gapX + 0.001) / (itemH + gapX));
        rows = Math.floor((usableHeightMm + gapY + 0.001) / (itemW + gapY));
      }
    }
  }

  const itemsPerPage = rawSlots.length;
  const fitsOnPage = itemsPerPage > 0;
  const totalPages = itemsPerPage > 0 ? Math.ceil(Math.max(1, totalItems) / itemsPerPage) : 0;

  let maxRight = 0;
  let maxBottom = 0;
  let normalCountPerPage = 0;
  let rotatedCountPerPage = 0;

  for (const s of rawSlots) {
    maxRight = Math.max(maxRight, s.xMm + s.widthMm);
    maxBottom = Math.max(maxBottom, s.yMm + s.heightMm);
    if (s.rotated) rotatedCountPerPage++;
    else normalCountPerPage++;
  }

  const startXMm = layout.centerGridOnPage
    ? (pageWidthMm - maxRight) / 2
    : layout.marginLeftMm;
  const startYMm = layout.centerGridOnPage
    ? (pageHeightMm - maxBottom) / 2
    : layout.marginTopMm;

  const slots = offsetSlots(rawSlots, startXMm, startYMm);

  const totalAreaUsedMm2 = itemsPerPage * itemW * itemH;
  const pageAreaMm2 = pageWidthMm * pageHeightMm;
  const utilizationPercent =
    pageAreaMm2 > 0 ? Math.min(100, (totalAreaUsedMm2 / pageAreaMm2) * 100) : 0;

  return {
    pageWidthMm,
    pageHeightMm,
    usableWidthMm,
    usableHeightMm,
    cols,
    rows,
    itemsPerPage,
    normalCountPerPage,
    rotatedCountPerPage,
    totalPages,
    startXMm,
    startYMm,
    fitsOnPage,
    utilizationPercent,
    slots,
  };
}

export function computeBestFitSizeForGrid(
  cols: number,
  rows: number,
  layout: LayoutConfig,
  imageAspectRatio: number
): { widthMm: number; heightMm: number } {
  const { widthMm: pageWidthMm, heightMm: pageHeightMm } = getA4DimensionsMm(layout.orientation);
  const usableW = Math.max(10, pageWidthMm - Math.max(0, layout.marginLeftMm) * 2);
  const usableH = Math.max(10, pageHeightMm - Math.max(0, layout.marginTopMm) * 2);

  const maxCellW = (usableW - Math.max(0, cols - 1) * layout.gapXMm) / cols;
  const maxCellH = (usableH - Math.max(0, rows - 1) * layout.gapYMm) / rows;

  let widthMm = maxCellW;
  let heightMm = widthMm / imageAspectRatio;

  if (heightMm > maxCellH) {
    heightMm = maxCellH;
    widthMm = heightMm * imageAspectRatio;
  }

  return {
    widthMm: Math.max(1, Math.floor(widthMm * 10) / 10),
    heightMm: Math.max(1, Math.floor(heightMm * 10) / 10),
  };
}

export function mmToPx(mm: number, dpi: number): number {
  return Math.round((mm / 25.4) * dpi);
}

export function formatDimension(mm: number, unit: 'mm' | 'cm'): string {
  if (unit === 'cm') {
    return `${(mm / 10).toFixed(2)} cm`;
  }
  return `${Number(mm.toFixed(1))} mm`;
}
