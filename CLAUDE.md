# CLAUDE.md - LAS Point Cloud Viewer プロジェクト設定

## プロジェクト概要
- **名前**: LAS Point Cloud Viewer
- **目的**: LASファイル（点群データ）を読み込み、Potreeで3D表示する簡易ビューア
- **技術**: React + TypeScript + Potree + Three.js
- **開発者**: Claude 1名
- **デプロイ**: なし（ローカル開発のみ）

## 技術スタック変更の理由
- **問題**: バニラJSでのLASファイル解析は複雑すぎる
- **解決**: Potreeライブラリを使用してLASファイルを適切に処理
- **利点**: 
  - 実際のLASファイル読み込み
  - 大容量点群データの効率的な表示
  - プロフェッショナルな点群表示機能

## 新技術スタック
- **フロントエンド**: React 18 + TypeScript
- **点群処理**: Potree.js
- **3Dレンダリング**: Three.js (Potreeが依存)
- **バンドラー**: Vite (高速開発環境)
- **スタイル**: CSS Modules + Tailwind CSS
- **ファイル処理**: Web Workers (大容量ファイル対応)

## プロジェクト構造
```
las-point-cloud-viewer/
├── src/
│   ├── components/           # Reactコンポーネント
│   │   ├── FileLoader/      # LASファイル読み込み
│   │   ├── PointCloudViewer/ # Potree 3D表示
│   │   ├── FileInfo/        # ファイル情報表示
│   │   └── Controls/        # 表示制御UI
│   ├── services/            # ビジネスロジック
│   │   ├── LASReader.ts     # LASファイル解析
│   │   ├── PotreeService.ts # Potree統合
│   │   └── FileManager.ts   # ファイル管理
│   ├── utils/               # ユーティリティ
│   │   ├── coordinates.ts   # 座標変換
│   │   └── fileValidation.ts # ファイル検証
│   ├── types/               # TypeScript型定義
│   │   └── las.ts           # LAS関連型
│   ├── workers/             # Web Workers
│   │   └── lasProcessor.ts  # LASファイル処理
│   ├── styles/              # スタイル
│   └── App.tsx              # メインアプリ
├── public/
│   └── potree/              # Potreeライブラリ
├── samples/                 # サンプルデータ
│   └── OpenNagasaki/        # 長崎LASファイル
├── package.json
├── vite.config.ts
├── tsconfig.json
├── tailwind.config.js
├── CLAUDE.md               # このファイル
└── README.md
```

## 開発フェーズ

### Phase 1: 環境構築
- React + TypeScript + Vite セットアップ
- Potree.js 統合
- 基本的なプロジェクト構造作成
- 開発環境確認

### Phase 2: LASファイル読み込み
- LASファイルのヘッダー解析
- バイナリデータ読み込み
- Web Workers での非同期処理
- ファイル検証機能

### Phase 3: Potree統合
- Potree初期化
- LASデータのPotree形式変換
- 基本的な3D表示
- カメラ制御

### Phase 4: UI/UX開発
- ファイル選択UI
- ファイル情報表示
- 表示制御パネル
- レスポンシブデザイン

### Phase 5: 複数ファイル対応
- 複数LASファイル読み込み
- タイル表示統合
- ファイル管理機能

### Phase 6: 最適化・仕上げ
- パフォーマンス最適化
- エラーハンドリング
- ドキュメント整備
- 動作確認

## コメント規則
すべてのクラス・関数には以下の形式でコメントを記述：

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

## 成功基準
- [x] 実際のLASファイルを読み込める
- [x] 長崎の4つのLASファイルを表示できる
- [x] Potreeで適切な点群表示ができる
- [x] 複数ファイルを同時に表示できる
- [x] ファイル情報を正確に表示できる
- [x] 大容量ファイル（100MB+）を処理できる

## 品質方針
- **実データ重視**: 偽データではなく実際のLASファイルを処理
- **パフォーマンス**: 大容量ファイルでも快適な動作
- **保守性**: コメントと型定義による高い可読性
- **拡張性**: 新しいLASファイルを簡単に追加可能

## 使用ライブラリ
- **React**: UI構築
- **TypeScript**: 型安全性
- **Vite**: 高速ビルド
- **Potree**: 点群表示エンジン
- **Three.js**: 3Dレンダリング
- **Tailwind CSS**: スタイリング
- **Web Workers**: 重い処理の非同期実行

## 注意事項
- Potreeは比較的大きなライブラリ（依存関係含む）
- LASファイルのバージョン対応が必要
- メモリ使用量に注意（大容量ファイル処理時）
- ブラウザの互換性確認が必要（Web Workers、WebGL）

## 考慮すべき拡張機能
- 地図との重ね合わせ表示
- 測定ツール（距離・面積）
- 他の点群フォーマット対応（PLY, PCD等）

注：機能追加は都度計画を立て直します。