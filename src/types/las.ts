/**
 * CLAUDE.md対応: Phase 1 - LAS関連型定義
 * 
 * LASファイル形式に関する型定義
 * Phase 2でのLASファイル読み込み実装で使用
 */

export interface LASHeader {
  fileSignature: string;
  fileSourceId: number;
  globalEncoding: number;
  projectIdGuid: string;
  versionMajor: number;
  versionMinor: number;
  systemIdentifier: string;
  generatingSoftware: string;
  fileCreationDayOfYear: number;
  fileCreationYear: number;
  headerSize: number;
  offsetToPointData: number;
  numberOfVariableLengthRecords: number;
  pointDataRecordFormat: number;
  pointDataRecordLength: number;
  numberOfPointRecords: number;
  numberOfPointsByReturn: number[];
  xScaleFactor: number;
  yScaleFactor: number;
  zScaleFactor: number;
  xOffset: number;
  yOffset: number;
  zOffset: number;
  maxX: number;
  minX: number;
  maxY: number;
  minY: number;
  maxZ: number;
  minZ: number;
}

export interface LASPoint {
  x: number;
  y: number;
  z: number;
  intensity: number;
  returnNumber: number;
  numberOfReturns: number;
  classification: number;
  r?: number;  // RGB color
  g?: number;
  b?: number;
}

export interface LASFile {
  filename: string;
  header: LASHeader;
  points: LASPoint[];
  fileSize: number;
  loadedAt: Date;
}

export interface FileLoadProgress {
  filename: string;
  loaded: number;
  total: number;
  percentage: number;
  stage: 'reading' | 'parsing' | 'processing' | 'complete' | 'error';
}

/**
 * CLAUDE.md対応: Phase 6 - タイル配置機能用型定義
 * 
 * LASファイルの個別位置管理とタイル配置機能用
 */
export interface TilePosition {
  x: number;
  y: number;
  z: number;  // 高さオフセット
}

export interface TileEditMode {
  isActive: boolean;
  selectedFileId: string | null;
  isDragging: boolean;
  dragStartPosition: { x: number, y: number } | null;
}

export interface TileConfiguration {
  fileId: string;
  filename: string;
  position: TilePosition;
  isVisible: boolean;
  isSelected: boolean;
  boundingBox: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
  };
}