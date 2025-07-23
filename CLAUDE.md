# CLAUDE.md - LAS Point Cloud Viewer プロジェクト設定

## プロジェクト概要
- **名前**: LAS Point Cloud Viewer
- **目的**: LASファイル（点群データ）を読み込み、Three.jsで3D表示する実用的なビューア
- **技術**: React + TypeScript + Three.js + Vite
- **開発者**: Claude (Anthropic)
- **デプロイ**: 静的サイトホスティング対応

## 🚨 重要：Claude Code向け指示

### 最優先事項
1. **実際のLASファイル処理**: 偽データ生成ではなく、実LASファイルのバイナリ解析を実装
2. **絶対座標系の保持**: LAS座標系を人工的に中心化・正規化せず、軸変換のみ実行
3. **統一色分けシステム**: 全ファイル共通のグローバル高度範囲で色分け
4. **地面合わせ機能**: 複数ファイル間の高度オフセット自動修正

### 技術スタック（確定）
- **フロントエンド**: React 18 + TypeScript + Vite
- **3Dレンダリング**: Three.js + OrbitControls
- **点群処理**: 独自実装（Potreeライブラリは使用しない）
- **スタイル**: Tailwind CSS
- **非同期処理**: Web Workers

## 📁 プロジェクト構造
```
las-point-cloud-viewer/
├── src/
│   ├── components/           # Reactコンポーネント
│   │   ├── FileLoader/      # LASファイル読み込み
│   │   ├── FileInfo/        # ファイル情報表示
│   │   └── Controls/        # 表示制御UI（地面合わせボタン含む）
│   ├── services/            # ビジネスロジック
│   │   ├── LASReader.ts     # LASファイル解析
│   │   ├── PotreeService.ts # Three.js統合（実際はThree.jsのみ）
│   │   └── FileManager.ts   # ファイル管理
│   ├── utils/               # ユーティリティ
│   ├── types/               # TypeScript型定義
│   ├── workers/             # Web Workers
│   └── App.tsx              # メインアプリ
├── samples/                 # サンプルデータ
│   └── OpenNagasaki/        # 長崎LASファイル（4個）
├── CLAUDE.md               # このファイル（Claude Code用）
├── README.md               # ユーザー向けドキュメント
├── DEVELOPMENT.md          # 開発者向け技術詳細
└── package.json
```

## 🏗️ 開発フェーズ（全完了）

### Phase 1-6: 基本実装 ✅
- React + TypeScript + Vite環境構築
- LASファイル読み込み機能
- Three.js統合と3D表示
- UI/UX開発
- 複数ファイル対応
- 最適化・仕上げ

### Phase 7: 重要機能改善（2025年7月23日完了） ✅
- **座標系問題修正**: LAS絶対座標系の正確な保持
- **地面合わせ機能**: 高度オフセット自動修正
- **統一色分けシステム**: グローバル高度範囲による一貫した色分け
- **UI改善**: 地面合わせボタン追加

## 🔧 重要な実装詳細

### 座標系変換（絶対座標保持）
```typescript
// ❌ 絶対にやってはいけない（人工的な中心化・正規化）
positions[i3] = (point.x - centerX) / scale;

// ✅ 正しい実装（LAS絶対座標を軸変換のみで保持）
positions[i3] = point.x;                    // X座標そのまま
positions[i3 + 1] = point.z;               // Y-Z軸を交換（LAS: Z=高さ, Three.js: Y=高さ）
positions[i3 + 2] = -point.y;              // Y軸を反転（LAS: Y=北, Three.js: Z=奥）
```

### 統一色分けシステム
```typescript
// globalBoundsで全ファイル統一の色分けを実現
private globalBounds: { minZ: number; maxZ: number } | null = null;

updateGlobalBounds(lasFile: LASFile): void {
  const bounds = this.calculateBounds(lasFile.points);
  if (!this.globalBounds) {
    this.globalBounds = { minZ: bounds.minZ, maxZ: bounds.maxZ };
  } else {
    this.globalBounds.minZ = Math.min(this.globalBounds.minZ, bounds.minZ);
    this.globalBounds.maxZ = Math.max(this.globalBounds.maxZ, bounds.maxZ);
  }
}
```

### 地面合わせ機能
```typescript
alignToGround(): void {
  // 1. 全点群の最低高度を取得
  let globalMinY = Infinity;
  this.pointClouds.forEach(pointCloud => {
    const minHeight = pointCloud.userData.bounds.minZ;
    globalMinY = Math.min(globalMinY, minHeight);
  });

  // 2. 各点群を最低高度に合わせて移動
  this.pointClouds.forEach(pointCloud => {
    const minHeight = pointCloud.userData.bounds.minZ;
    const offsetY = globalMinY - minHeight;
    pointCloud.position.y += offsetY;
    // 境界情報も更新
  });

  // 3. 色を再計算して視覚的一貫性を保持
  this.updateAllPointCloudColors(settings);
}
```

## 📋 成功基準（全達成）
- [x] 実際のLASファイルを読み込める
- [x] 長崎の4つのLASファイルを表示できる
- [x] Three.jsで適切な点群表示ができる
- [x] 複数ファイルを同時に表示できる
- [x] ファイル情報を正確に表示できる
- [x] 大容量ファイル（100MB+）を処理できる
- [x] **NEW**: 地面合わせ機能で高度ズレを修正できる
- [x] **NEW**: 全タイルで統一された高度ベース色分けができる

## 🎯 品質方針
- **実データ重視**: 偽データではなく実際のLASファイルを処理
- **座標系の正確性**: 地理座標系の正確な保持と表示
- **視覚的一貫性**: 統一された色分けによる自然な地形表示
- **パフォーマンス**: 大容量ファイルでも快適な動作
- **保守性**: コメントと型定義による高い可読性
- **拡張性**: 新しいLASファイルを簡単に追加可能

## 🚫 実装時の注意事項

### 絶対に避けるべき実装
1. **座標の中心化・正規化**: LAS絶対座標を変更してはいけない
2. **ファイル個別の色分け**: globalBoundsを使用せず個別範囲で色分け
3. **偽データ生成**: Math.random()等での点群データ生成
4. **PotreeライブラリのThree.js以外の部分**: 複雑すぎるため使用しない

### 必須の実装パターン
1. **Web Workers**: 重い処理は必ずWeb Workerで非同期実行
2. **BufferGeometry**: メモリ効率のためFloat32Array使用
3. **プログレス表示**: ファイル読み込み進捗のリアルタイム表示
4. **エラーハンドリング**: 各レイヤーでの適切なエラー処理

## 🔄 デバッグ・テスト用コマンド
```bash
# 開発サーバー起動
npm run dev

# プロダクションビルド
npm run build

# 型チェック
tsc --noEmit

# リント実行
npm run lint
```

## 🎮 サンプルデータ
長崎エリアの4つのLASファイル：
- `samples/OpenNagasaki/01he2434.las` - 低地部
- `samples/OpenNagasaki/01he2443.las` - 山岳部（約30m高度オフセット）
- `samples/OpenNagasaki/01he3412.las` - 低地部
- `samples/OpenNagasaki/01he3421.las` - 低地部

## 📝 コメント規則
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

## 🌟 現在の状態（最新）
**バージョン**: 1.1.0 - 地面合わせ＆統一色分け対応版
**完成度**: Phase 7まで完了
**動作状況**: 完全動作
**主要機能**: 
- 実LAS読み込み ✅
- 3D表示 ✅  
- 複数ファイル対応 ✅
- 地面合わせ ✅
- 統一色分け ✅

## 🚀 次回開発時の優先事項
1. 既存機能の維持（特に座標系処理と色分け統一）
2. パフォーマンス監視と最適化
3. エラーハンドリングの強化
4. 新機能追加時はPhase 8として計画立案

---
**重要**: このファイル（CLAUDE.md）は、Claude Codeが最初に参照する設定ファイルです。プロジェクトの核心的な実装方針と技術的制約が記載されており、必ず遵守してください。