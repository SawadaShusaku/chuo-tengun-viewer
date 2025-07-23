# アーキテクチャドキュメント

## 🏗️ システム概要

LAS Point Cloud Viewerは、React + TypeScript + Three.jsで構築された、ブラウザベースの点群データ可視化アプリケーションです。

## 📋 アーキテクチャ原則

### 設計方針
1. **分離された責務**: UI、ビジネスロジック、データ処理の明確な分離
2. **型安全性**: TypeScriptによる厳密な型チェック
3. **パフォーマンス**: 大容量ファイル対応の非同期処理
4. **拡張性**: 新機能追加が容易なモジュラー設計
5. **保守性**: 明確なコメントと文書化

## 🧩 システム構成図

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend (React)                     │
├─────────────────────────────────────────────────────────────┤
│  Components Layer                                           │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐           │
│  │ FileLoader  │ │ FileInfo    │ │ Controls    │           │
│  └─────────────┘ └─────────────┘ └─────────────┘           │
├─────────────────────────────────────────────────────────────┤
│  Services Layer                                             │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐           │
│  │FileManager  │ │ LASReader   │ │PotreeService│           │
│  └─────────────┘ └─────────────┘ └─────────────┘           │
├─────────────────────────────────────────────────────────────┤
│  Workers Layer                                              │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │            LAS Processor (Web Worker)                  │ │
│  └─────────────────────────────────────────────────────────┘ │
├─────────────────────────────────────────────────────────────┤
│  Rendering Layer (Three.js)                                │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐           │
│  │   Scene     │ │   Camera    │ │  Renderer   │           │
│  └─────────────┘ └─────────────┘ └─────────────┘           │
└─────────────────────────────────────────────────────────────┘
```

## 📁 ディレクトリ構造

```
src/
├── components/               # UIコンポーネント
│   ├── FileLoader/          # ファイル選択・D&D
│   │   ├── FileLoader.tsx
│   │   └── index.ts
│   ├── FileInfo/            # ファイル情報表示
│   │   ├── FileInfo.tsx
│   │   └── index.ts
│   ├── Controls/            # 表示制御UI
│   │   ├── Controls.tsx
│   │   └── index.ts
│   └── PointCloudViewer/    # 3Dビューア容器
│       ├── PointCloudViewer.tsx
│       └── index.ts
├── services/                # ビジネスロジック
│   ├── FileManager.ts       # ファイル管理サービス
│   ├── LASReader.ts         # LASファイル読み込み
│   └── PotreeService.ts     # Three.js統合サービス
├── workers/                 # Web Workers
│   └── lasProcessor.ts      # LAS解析ワーカー
├── types/                   # TypeScript型定義
│   └── las.ts              # LAS関連型
├── utils/                   # ユーティリティ
│   ├── fileValidation.ts   # ファイル検証
│   └── coordinates.ts      # 座標変換
├── styles/                  # スタイル
│   └── index.css           # グローバルスタイル
├── App.tsx                  # メインアプリケーション
└── main.tsx                # エントリーポイント
```

## 🔧 コンポーネント設計

### 1. Component Layer

#### App.tsx - メインアプリケーション
```typescript
/**
 * 最上位コンポーネント
 * - 全体状態管理
 * - サービス初期化
 * - レイアウト制御
 */
function App() {
  // State management
  const [files, setFiles] = useState<ManagedLASFile[]>([]);
  const [viewerSettings, setViewerSettings] = useState<ViewerSettings>();
  
  // Services
  const fileManagerRef = useRef<FileManager>();
  const potreeServiceRef = useRef<PotreeService>();
  
  // Event handlers & lifecycle
}
```

#### FileLoader - ファイル読み込みUI
```typescript
interface FileLoaderProps {
  onFilesSelected: (files: File[]) => void;
  isLoading: boolean;
  maxFiles?: number;
}

/**
 * 責務:
 * - ドラッグ&ドロップUI
 * - ファイル選択UI
 * - ファイル検証
 * - 進捗表示
 */
export const FileLoader: React.FC<FileLoaderProps>
```

#### FileInfo - ファイル情報表示
```typescript
interface FileInfoProps {
  files: ManagedLASFile[];
  onToggleVisibility: (fileId: string) => void;
  onRemoveFile: (fileId: string) => void;
}

/**
 * 責務:
 * - ファイル一覧表示
 * - 詳細情報表示
 * - 表示/非表示制御
 * - ファイル削除
 */
export const FileInfo: React.FC<FileInfoProps>
```

#### Controls - 表示制御パネル
```typescript
interface ControlsProps {
  settings: ViewerSettings;
  onSettingsChange: (settings: ViewerSettings) => void;
  isLoading: boolean;
  onResetView: () => void;
}

/**
 * 責務:
 * - 点サイズ調整
 * - 色モード選択
 * - 表示設定制御
 * - プリセット管理
 */
export const Controls: React.FC<ControlsProps>
```

### 2. Services Layer

#### FileManager - ファイル管理サービス
```typescript
/**
 * 複数LASファイルの統合管理
 * 
 * 責務:
 * - ファイル読み込み調整
 * - 表示状態管理  
 * - メモリ使用量監視
 * - エラーハンドリング
 */
export class FileManager {
  private lasReader: LASReader;
  private potreeService: PotreeService | null;
  private files: Map<string, ManagedLASFile>;
  private loadingFiles: Set<string>;
  
  async loadFiles(files: File[], callbacks): Promise<void>
  toggleFileVisibility(fileId: string): void
  removeFile(fileId: string): void
  getStatistics(): FileStatistics
}
```

#### LASReader - LASファイル読み込み
```typescript
/**
 * LASファイルのバイナリ解析
 * 
 * 責務:
 * - LASヘッダー解析
 * - 点群データ抽出
 * - Web Worker連携
 * - 進捗管理
 */
export class LASReader {
  private worker: Worker | null;
  
  async readLASFile(file: File, onProgress): Promise<LASFile>
  private async readHeader(file: File): Promise<LASHeader>
  private createWorker(): Worker
  dispose(): void
}
```

#### PotreeService - Three.js統合
```typescript
/**
 * Three.jsによる3D表示制御
 * 
 * 責務:
 * - 3Dシーン管理
 * - 点群描画
 * - カメラ制御
 * - パフォーマンス最適化
 */
export class PotreeService {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private pointClouds: THREE.Points[];
  
  addLASFile(lasFile: LASFile, settings: ViewerSettings): void
  updateSettings(settings: ViewerSettings): void
  private createPointCloud(lasFile: LASFile): THREE.Points
  private fitCameraToScene(): void
}
```

### 3. Workers Layer

#### lasProcessor.ts - LAS解析ワーカー
```typescript
/**
 * LASファイルの重い処理を非同期実行
 * 
 * 責務:
 * - バイナリデータ解析
 * - 点群データ変換
 * - サンプリング処理
 * - 進捗報告
 */

// Worker message types
interface ProcessLASMessage {
  type: 'PROCESS_LAS';
  arrayBuffer: ArrayBuffer;
  filename: string;
  samplingRate?: number;
}

// Main thread communication
self.onmessage = (event: MessageEvent<ProcessLASMessage>) => {
  const { type, arrayBuffer, filename, samplingRate = 1 } = event.data;
  
  if (type === 'PROCESS_LAS') {
    processLASFile(arrayBuffer, filename, samplingRate);
  }
};
```

## 🔄 データフロー

### 1. ファイル読み込みフロー

```
User Drop/Select File
        ↓
    FileLoader
        ↓ (File[])
    FileManager.loadFiles()
        ↓
    LASReader.readLASFile()
        ↓ (ArrayBuffer)
    Web Worker (lasProcessor)
        ↓ (LASFile)
    PotreeService.addLASFile()
        ↓
    Three.js Scene Update
        ↓
    UI Update (FileInfo)
```

### 2. 表示制御フロー

```
User Settings Change
        ↓
    Controls Component
        ↓ (ViewerSettings)
    App.handleSettingsChange()
        ↓
    PotreeService.updateSettings()
        ↓
    Three.js Material Update
        ↓
    Re-render
```

### 3. ファイル管理フロー

```
User Action (Toggle/Remove)
        ↓
    FileInfo Component
        ↓
    FileManager.toggleVisibility()
        ↓
    ManagedLASFile.isVisible Update
        ↓
    PotreeService Scene Update
        ↓
    UI State Update
```

## 📊 状態管理

### App Level State
```typescript
// メインアプリケーション状態
interface AppState {
  files: ManagedLASFile[];              // 管理されたファイル一覧
  loadingFiles: Map<string, Progress>;  // 読み込み中ファイル
  viewerSettings: ViewerSettings;       // 表示設定
  sidebarCollapsed: boolean;            // UI状態
}
```

### FileManager Internal State
```typescript
// ファイルマネージャー内部状態
interface FileManagerState {
  files: Map<string, ManagedLASFile>;   // ファイルマップ
  loadingFiles: Set<string>;           // 読み込み中ID
  statistics: FileStatistics;          // 統計情報
}
```

### PotreeService Internal State
```typescript
// Three.js関連状態
interface PotreeServiceState {
  scene: THREE.Scene;                  // 3Dシーン
  pointClouds: THREE.Points[];         // 点群オブジェクト
  camera: THREE.PerspectiveCamera;     // カメラ
  renderer: THREE.WebGLRenderer;       // レンダラー
  animationId: number | null;          // アニメーションID
}
```

## 🔗 依存関係

### External Dependencies
```typescript
// Core dependencies
import React from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';

// Development dependencies
import { defineConfig } from 'vite';
import tailwindcss from 'tailwindcss';
```

### Internal Dependencies
```typescript
// Service dependencies
FileManager → LASReader, PotreeService
LASReader → Web Workers
PotreeService → Three.js

// Component dependencies  
App → FileLoader, FileInfo, Controls
FileLoader → fileValidation utils
FileInfo → FileManager types
Controls → PotreeService types
```

## 🧪 テスト戦略

### Unit Tests
```typescript
// Service layer tests
describe('LASReader', () => {
  test('should parse LAS header correctly');
  test('should handle invalid files gracefully');
  test('should apply sampling for large files');
});

describe('FileManager', () => {
  test('should manage multiple files');
  test('should track loading progress');
  test('should handle concurrent loads');
});
```

### Integration Tests
```typescript
// Component integration tests
describe('App Integration', () => {
  test('file upload to display flow');
  test('settings change propagation');
  test('error handling across layers');
});
```

### Performance Tests
```typescript
// Performance benchmarks
describe('Performance', () => {
  test('large file loading time');
  test('memory usage limits');
  test('rendering frame rate');
});
```

## 🔒 エラーハンドリング

### Error Boundaries
```typescript
// React Error Boundary
class ErrorBoundary extends React.Component {
  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application Error:', error, errorInfo);
    // Error reporting service
  }
}
```

### Service Level Error Handling
```typescript
// Graceful degradation
class LASReader {
  async readLASFile(file: File): Promise<LASFile> {
    try {
      return await this.processFile(file);
    } catch (error) {
      console.error('LAS reading failed:', error);
      throw new LASReadError(`Failed to read ${file.name}: ${error.message}`);
    }
  }
}
```

### Worker Error Handling
```typescript
// Web Worker error recovery
worker.onerror = (error) => {
  console.error('Worker error:', error);
  this.worker?.terminate();
  this.createWorker(); // Recreate worker
};
```

## 📈 パフォーマンス考慮事項

### Memory Management
- BufferGeometry使用によるメモリ効率化
- 明示的なリソース解放
- ガベージコレクション最適化

### Rendering Optimization
- LOD (Level of Detail) システム
- Frustum Culling
- 60 FPS維持

### Loading Optimization
- Web Workers による並列処理
- プログレッシブローディング
- ファイルサイズ別サンプリング

## 🔧 設定可能項目

### Build Configuration
```typescript
// vite.config.ts
export default defineConfig({
  optimizeDeps: ['three'],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1000
  }
});
```

### Runtime Configuration
```typescript
// Runtime settings
const CONFIG = {
  MAX_FILE_SIZE: 1024 * 1024 * 1024, // 1GB
  MAX_POINTS_PER_FILE: 1000000,      // 100万点
  DEFAULT_SAMPLING_RATE: 10,
  WORKER_TIMEOUT: 30000              // 30秒
};
```

このアーキテクチャにより、スケーラブルで保守しやすい点群可視化アプリケーションを実現しています。