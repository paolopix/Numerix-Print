export type FieldId = 'field1' | 'field2';

export interface NumericFieldConfig {
  id: FieldId;
  label: string;
  enabled: boolean;
  xPercent: number; // 0..100 horizontal center position
  yPercent: number; // 0..100 vertical center position
  prefix: string;
  suffix: string;
  padDigits: number; // 1 = no zero padding, 3 = 001, etc.
  syncWithPrimary: boolean; // relevant for field2
  customStart: number;
  customStep: number;
  fontFamily: string;
  fontSizePercent: number; // relative to image height (%)
  fontWeight: 400 | 500 | 600 | 700 | 800;
  letterSpacing: number; // in em * 100 (e.g. 0..20)
  textColor: string;
  backgroundEnabled: boolean;
  backgroundColor: string;
  backgroundOpacity: number; // 0..1
  paddingXRatio: number; // multiplier of fontSize
  paddingYRatio: number; // multiplier of fontSize
  borderRadiusRatio: number; // multiplier of fontSize
  borderEnabled: boolean;
  borderColor: string;
  borderWidthPx: number; // relative to 1000px base height
  rotation: number; // degrees -180..180
}

export interface RangeConfig {
  startNumber: number;
  endNumber: number;
  step: number;
}

export type SheetOrientation = 'portrait' | 'landscape';
export type MeasureUnit = 'mm' | 'cm';
export type ItemPlacementMode = 'auto-mixed' | 'normal' | 'rotated';

export interface LayoutConfig {
  orientation: SheetOrientation;
  unit: MeasureUnit;
  itemWidthMm: number;
  itemHeightMm: number;
  lockAspectRatio: boolean;
  itemPlacementMode: ItemPlacementMode;
  marginTopMm: number;
  marginLeftMm: number;
  gapXMm: number;
  gapYMm: number;
  centerGridOnPage: boolean;
  showCropMarks: boolean;
  showCutBorder: boolean;
}

export type ExportFormat =
  | 'pdf-a4'
  | 'pdf-single'
  | 'zip-a4-png'
  | 'zip-a4-jpg'
  | 'zip-items-png'
  | 'zip-items-jpg';

export interface ExportConfig {
  format: ExportFormat;
  dpi: 150 | 300;
  jpgQuality: number;
  fileNamePrefix: string;
}

export interface PlacementSlot {
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotated: boolean;
}

export interface A4LayoutSummary {
  pageWidthMm: number;
  pageHeightMm: number;
  usableWidthMm: number;
  usableHeightMm: number;
  cols: number;
  rows: number;
  itemsPerPage: number;
  normalCountPerPage: number;
  rotatedCountPerPage: number;
  totalPages: number;
  startXMm: number;
  startYMm: number;
  fitsOnPage: boolean;
  utilizationPercent: number;
  slots: PlacementSlot[];
}

export interface LoadedImageAsset {
  src: string;
  name: string;
  width: number;
  height: number;
  aspectRatio: number;
  isTemplate?: boolean;
}
