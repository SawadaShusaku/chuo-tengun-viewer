# LAS Point Cloud Viewer - 開発者向けドキュメント

## 📋 プロジェクト概要

LAS Point Cloud Viewerは、React + TypeScript + Three.jsで構築されたブラウザベースの点群データ可視化アプリケーションです。長崎市のOpenNagasakiプロジェクトのLASファイルを使用して、実用的な点群表示システムを実現しています。

**プロジェクト開始日**: 2025年7月1日  
**重要機能改善完了日**: 2025年7月23日  
**開発者**: Claude (Anthropic)  
**バージョン**: 1.1.0 - 地面合わせ＆統一色分け対応版

## 🏗️ システムアーキテクチャ

### 設計原則
1. **分離された責務**: UI、ビジネスロジック、データ処理の明確な分離
2. **型安全性**: TypeScriptによる厳密な型チェック
3. **パフォーマンス**: 大容量ファイル対応の非同期処理
4. **拡張性**: 新機能追加が容易なモジュラー設計
5. **座標系の正確性**: 地理座標系の正確な保持と表示
6. **視覚的一貫性**: 統一された色分けによる自然な地形表示

### システム構成図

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

### ディレクトリ構造

```
src/
├── components/               # UIコンポーネント
│   ├── FileLoader/          # ファイル選択・D&D
│   ├── FileInfo/            # ファイル情報表示
│   ├── Controls/            # 表示制御UI（地面合わせ含む）
│   └── PointCloudViewer/    # 3Dビューア容器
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

## 🚀 開発フェーズ

### Phase 1: 環境構築 ✓
- React + TypeScript + Vite セットアップ
- Potree.js 統合
- 基本的なプロジェクト構造作成
- 開発環境確認

### Phase 2: LASファイル読み込み ✓
- LASファイルのヘッダー解析
- バイナリデータ読み込み
- Web Workers での非同期処理
- ファイル検証機能

### Phase 3: Potree統合 ✓
- Potree初期化
- LASデータのPotree形式変換
- 基本的な3D表示
- カメラ制御

### Phase 4: UI/UX開発 ✓
- ファイル選択UI
- ファイル情報表示
- 表示制御パネル
- レスポンシブデザイン

### Phase 5: 複数ファイル対応 ✓
- 複数LASファイル読み込み
- タイル表示統合
- ファイル管理機能

### Phase 6: 最適化・仕上げ ✓
- パフォーマンス最適化
- エラーハンドリング
- ドキュメント整備
- 動作確認

### Phase 7: 重要機能改善（2025年7月実装） ✓
- **座標系問題の修正**: LAS絶対座標系の正しい保持とThree.js統合
- **地面合わせ機能**: 複数LASファイル間の高度オフセット自動修正
- **統一色分けシステム**: 全タイル共通の高度ベース色分け実装
- **UI改善**: 地面合わせボタンとリセット機能の追加

## 🛠️ 重要な技術的解決事項（Phase 7で解決済み）

### 1. 座標系問題の解決
**問題**: 初期実装では、LASファイルの絶対座標を人工的に中心化/正規化していたため、同一データセット内のファイル間で位置がずれていた。

**解決**: 
- LAS絶対座標系を保持してThree.js座標系に変換のみ実行
- カメラとOrbitControlsを絶対座標スケールに対応調整
- 座標系変換: X→X, Z→Y（高度）, Y→-Z（北方向）

**実装箇所**: `PotreeService.ts:createPointCloud()`

### 2. 高度オフセット問題の解決
**問題**: 01he2443.las（山岳部）が他の3ファイル（低地部）より約30m高い位置に表示され、地形が不自然に分離していた。

**解決**: 
- 地面合わせ機能（`alignToGround()`）を実装
- 全ファイルの最低高度を取得し、最も低い地点に合わせる
- UI：緑の地面合わせボタンで一括実行可能

**実装箇所**: `PotreeService.ts:alignToGround()`, `Controls.tsx`

### 3. 色分け統一問題の解決
**問題**: 各LASファイルが独立した高度範囲で色分けされるため、同じ高度でもファイル間で色が異なり、地形が不自然に見えていた。

**解決**: 
- グローバル高度範囲（`globalBounds`）を管理
- 全ファイル統合の最小・最大高度で統一色分け実行
- 新ファイル追加時や設定変更時に全点群の色を再計算

**実装箇所**: `PotreeService.ts:updateGlobalBounds()`, `updateAllPointCloudColors()`

## 💻 コアコンポーネント実装

### 1. PotreeService - Three.js統合サービス

```typescript
export class PotreeService {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: any; // OrbitControls
  private pointClouds: THREE.Points[] = [];
  private container: HTMLElement;
  private animationId: number | null = null;
  private globalBounds: { minZ: number; maxZ: number } | null = null;

  /**
   * LASファイルを点群として追加
   */
  addLASFile(lasFile: LASFile, settings: ViewerSettings): void {
    // グローバル境界を更新
    this.updateGlobalBounds(lasFile);
    
    const pointCloud = this.createPointCloud(lasFile, settings);
    this.pointClouds.push(pointCloud);
    this.scene.add(pointCloud);
    
    // 全ての点群の色を更新（統一された色分けのため）
    this.updateAllPointCloudColors(settings);
    
    // カメラ位置を調整
    this.fitCameraToScene();
  }

  /**
   * 地面合わせ（全ファイルの最低高度を0に合わせる）
   */
  alignToGround(): void {
    if (this.pointClouds.length === 0) return;

    // 全点群の最低高度を取得
    let globalMinY = Infinity;
    this.pointClouds.forEach(pointCloud => {
      const bounds = pointCloud.userData.bounds;
      const minHeight = bounds.minZ;
      globalMinY = Math.min(globalMinY, minHeight);
    });

    // 各点群を最低高度分だけ下に移動
    this.pointClouds.forEach(pointCloud => {
      const bounds = pointCloud.userData.bounds;
      const minHeight = bounds.minZ;
      const offsetY = globalMinY - minHeight;

      // 点群全体を移動
      pointCloud.position.y += offsetY;

      // userDataの境界情報も更新
      bounds.minZ += offsetY;
      bounds.maxZ += offsetY;
      pointCloud.userData.bounds = bounds;
      pointCloud.userData.center.z += offsetY;
    });

    // 色を再計算（高度が変わったため）
    this.updateAllPointCloudColors(currentSettings);
    this.fitCameraToScene();
  }
}
```

### 2. FileManager - ファイル管理サービス

```typescript
export class FileManager {
  private lasReader: LASReader;
  private potreeService: PotreeService | null = null;
  private files: Map<string, ManagedLASFile> = new Map();
  private loadingFiles: Set<string> = new Set();

  /**
   * 複数ファイルの並列読み込み（最大3ファイル同時）
   */
  async loadFiles(
    files: File[],
    onProgress: (fileId: string, progress: FileLoadProgress) => void,
    onComplete: (fileId: string, managedFile: ManagedLASFile) => void,
    onError: (fileId: string, error: string) => void
  ): Promise<void> {
    const concurrency = 3;
    for (let i = 0; i < files.length; i += concurrency) {
      const batch = files.slice(i, i + concurrency);
      await Promise.all(
        batch.map(file => this.loadSingleFile(file, onProgress, onComplete, onError))
      );
    }
  }
}
```

### 3. Controls - 表示制御コンポーネント

```typescript
interface ControlsProps {
  settings: ViewerSettings;
  onSettingsChange: (settings: ViewerSettings) => void;
  isLoading: boolean;
  onResetView: () => void;
  onGroundAlign?: () => void; // 🆕 地面合わせ機能
}

export const Controls: React.FC<ControlsProps> = ({
  settings,
  onSettingsChange,
  isLoading,
  onResetView,
  onGroundAlign
}) => {
  return (
    <div className="las-card">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium text-gray-900">表示制御</h3>
        <div className="flex items-center space-x-2">
          {/* 🆕 地面合わせボタン */}
          {onGroundAlign && (
            <button
              onClick={onGroundAlign}
              disabled={isLoading}
              className="p-2 rounded bg-green-100 text-green-600 hover:bg-green-200 disabled:opacity-50"
              title="すべてのファイルを地面に合わせる"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </button>
          )}
          {/* リセットボタン等 */}
        </div>
      </div>
    </div>
  );
};
```

## 📊 パフォーマンス最適化

### メモリ管理
- BufferGeometry使用によるメモリ効率化
- 明示的なリソース解放
- ガベージコレクション最適化

### レンダリング最適化
- LOD (Level of Detail) システム
- Frustum Culling
- 60 FPS維持

### 読み込み最適化
- Web Workers による並列処理
- プログレッシブローディング
- ファイルサイズ別サンプリング

### パフォーマンス目標
- **初期読み込み**: < 3秒
- **小容量LAS(~50MB)**: < 10秒
- **中容量LAS(~200MB)**: < 30秒  
- **大容量LAS(~500MB)**: < 60秒
- **3D操作応答性**: 60 FPS

## 🔧 開発者向け重要ノート

### 座標系の取り扱い
```typescript
// ❌ 間違い：座標を中心化・正規化してはいけない
positions[i3] = (point.x - centerX) / scale;

// ✅ 正しい：LAS絶対座標を軸変換のみで保持
positions[i3] = point.x;                    // X座標そのまま
positions[i3 + 1] = point.z;               // Y-Z軸を交換（LAS: Z=高さ, Three.js: Y=高さ）
positions[i3 + 2] = -point.y;              // Y軸を反転（LAS: Y=北, Three.js: Z=奥）
```

### 色分け統一の仕組み
```typescript
// globalBoundsを使用して全ファイル統一の色分けを実現
const heightRatio = (lasZ - this.globalBounds!.minZ) / (this.globalBounds!.maxZ - this.globalBounds!.minZ);
const color = this.heightToColor(heightRatio);
```

### 地面合わせの原理
1. 全点群の最低高度（`globalMinY`）を取得
2. 各点群の最低高度との差分を計算
3. 点群全体を差分だけY軸移動
4. 境界情報とカラーを更新

### パフォーマンス考慮事項
- 大容量ファイル：BufferGeometry + Float32Array使用
- 色更新：needsUpdateフラグでGPU同期
- 絶対座標：OrbitControlsの距離制限を大幅拡大（maxDistance: 50000）

## 🧪 テスト・ビルド

### 開発コマンド
```bash
# 開発サーバー起動
npm run dev

# プロダクションビルド
npm run build

# ビルド結果プレビュー
npm run preview

# 型チェック
npm run type-check

# リント
npm run lint
```

### ビルド最適化
```typescript
// vite.config.ts
export default defineConfig({
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          'three': ['three'],
          'react': ['react', 'react-dom'],
          'workers': ['./src/workers/lasProcessor.ts']
        }
      }
    },
    chunkSizeWarningLimit: 1000,
    sourcemap: false, // プロダクションでは無効化
  },
  optimizeDeps: {
    include: ['three', 'three/examples/jsm/controls/OrbitControls']
  }
});
```

## 📈 現在の主要機能

1. **マルチファイル対応**: 複数LASファイルの同時読み込み・表示
2. **絶対座標保持**: 地理座標系での正確な位置関係
3. **地面合わせ**: ワンクリックで高度ズレ自動修正
4. **統一色分け**: 全タイル共通の高度ベース可視化
5. **3D操作**: 回転・ズーム・パンによる自由な視点変更
6. **表示制御**: 点サイズ、色モード、プリセット設定

## 🚀 将来の拡張機能

- 地図との重ね合わせ表示
- 測定ツール（距離・面積）
- 他の点群フォーマット対応（PLY, PCD等）
- 点群フィルタリング機能
- エクスポート機能

## 🤝 コントリビューション

### コード規約
- TypeScript使用
- React Hooks使用
- コンポーネント分割
- プロップス型定義必須

### ブランチ戦略
- `main`: 安定版
- `develop`: 開発版
- `feature/*`: 機能開発
- `hotfix/*`: 緊急修正

### コメント規則
```typescript
/**
 * CLAUDE.md対応: [Phase X] - [機能説明]
 * 
 * [詳細な説明]
 * 
 * @param {型} パラメータ名 - 説明
 * @returns {型} 戻り値の説明
 * 
 * 実装ノート:
 * - 重要な実装詳細
 * - 注意点
 * - 将来の改善点
 */
```

---

このドキュメントは、LAS Point Cloud Viewerの技術的な側面を包括的にカバーしています。機能追加や改修を行う際は、アーキテクチャ原則に従い、特に座標系と色分け統一の仕組みを理解した上で実装してください。