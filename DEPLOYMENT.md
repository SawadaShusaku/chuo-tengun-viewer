# デプロイメントガイド

## 📋 概要

LAS Point Cloud Viewerをプロダクション環境にデプロイするためのガイドです。

## 🚀 ビルドとデプロイメント手順

### 1. プロダクションビルド

```bash
# 依存関係の確認とインストール
npm ci

# プロダクション用ビルド
npm run build

# ビルド結果の確認
ls -la dist/
```

### 2. 静的ファイルサーバーでのデプロイ

#### Nginx設定例

```nginx
server {
    listen 80;
    server_name your-domain.com;
    
    root /path/to/las-point-cloud-viewer/dist;
    index index.html;
    
    # Gzip圧縮有効化
    gzip on;
    gzip_vary on;
    gzip_types
        text/plain
        text/css
        text/xml
        text/javascript
        application/javascript
        application/xml+rss
        application/json;
    
    # SPAルーティング対応
    location / {
        try_files $uri $uri/ /index.html;
    }
    
    # 静的アセットのキャッシュ設定
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
    
    # LASファイル用の設定
    location ~* \.las$ {
        add_header Content-Type "application/octet-stream";
        add_header Access-Control-Allow-Origin "*";
    }
}
```

#### Apache設定例

```apache
<VirtualHost *:80>
    ServerName your-domain.com
    DocumentRoot /path/to/las-point-cloud-viewer/dist
    
    # SPAルーティング対応
    <Directory "/path/to/las-point-cloud-viewer/dist">
        RewriteEngine On
        RewriteBase /
        RewriteRule ^index\.html$ - [L]
        RewriteCond %{REQUEST_FILENAME} !-f
        RewriteCond %{REQUEST_FILENAME} !-d
        RewriteRule . /index.html [L]
    </Directory>
    
    # Gzip圧縮
    <IfModule mod_deflate.c>
        AddOutputFilterByType DEFLATE text/plain
        AddOutputFilterByType DEFLATE text/html
        AddOutputFilterByType DEFLATE text/xml
        AddOutputFilterByType DEFLATE text/css
        AddOutputFilterByType DEFLATE application/xml
        AddOutputFilterByType DEFLATE application/xhtml+xml
        AddOutputFilterByType DEFLATE application/rss+xml
        AddOutputFilterByType DEFLATE application/javascript
        AddOutputFilterByType DEFLATE application/x-javascript
    </IfModule>
    
    # 静的アセットのキャッシュ
    <IfModule mod_expires.c>
        ExpiresActive On
        ExpiresByType text/css "access plus 1 year"
        ExpiresByType application/javascript "access plus 1 year"
        ExpiresByType image/png "access plus 1 year"
        ExpiresByType image/jpg "access plus 1 year"
        ExpiresByType image/jpeg "access plus 1 year"
        ExpiresByType image/gif "access plus 1 year"
        ExpiresByType image/ico "access plus 1 year"
        ExpiresByType image/svg+xml "access plus 1 year"
        ExpiresByType font/woff "access plus 1 year"
        ExpiresByType font/woff2 "access plus 1 year"
    </IfModule>
</VirtualHost>
```

### 3. CDN/クラウドサービスでのデプロイ

#### Vercel

```bash
# Vercelにデプロイ
npm i -g vercel
vercel --prod
```

`vercel.json`設定ファイル:
```json
{
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ],
  "headers": [
    {
      "source": "/assets/(.*)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=31536000, immutable"
        }
      ]
    }
  ]
}
```

#### Netlify

```bash
# Netlifyにデプロイ
npm i -g netlify-cli
netlify deploy --prod --dir=dist
```

`netlify.toml`設定ファイル:
```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"
```

#### GitHub Pages

```bash
# GitHub Actionsを使用した自動デプロイ
# .github/workflows/deploy.yml を作成
```

`.github/workflows/deploy.yml`:
```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [ main ]

permissions:
  contents: read
  pages: write
  id-token: write

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '18'
          cache: 'npm'
      
      - run: npm ci
      - run: npm run build
      
      - uses: actions/upload-pages-artifact@v2
        with:
          path: ./dist

  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - id: deployment
        uses: actions/deploy-pages@v2
```

## 🔧 環境変数設定

### 本番環境用環境変数

`.env.production`:
```bash
# API設定
VITE_API_BASE_URL=https://api.your-domain.com
VITE_CDN_BASE_URL=https://cdn.your-domain.com

# 分析設定
VITE_ANALYTICS_ID=your-analytics-id

# 機能フラグ
VITE_ENABLE_DEBUG=false
VITE_ENABLE_EXPERIMENTAL_FEATURES=false

# パフォーマンス設定
VITE_MAX_FILE_SIZE=1073741824
VITE_MAX_POINTS_PER_FILE=1000000
```

## 📊 パフォーマンス最適化

### 1. バンドルサイズ最適化

```bash
# バンドルサイズ分析
npm run build -- --analyze

# Tree shakingの確認
npm run build -- --mode=production
```

### 2. 画像最適化

```bash
# 画像圧縮（デプロイ前に実行）
find dist -name "*.png" -exec optipng {} \;
find dist -name "*.jpg" -exec jpegoptim --max=85 {} \;
```

### 3. Service Worker設定

`public/sw.js`:
```javascript
const CACHE_NAME = 'las-viewer-v1.0.0';
const urlsToCache = [
  '/',
  '/assets/',
  '/index.html'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(urlsToCache))
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        return response || fetch(event.request);
      })
  );
});
```

## 🔍 モニタリングとログ

### 1. エラー監視

```typescript
// src/services/ErrorTracking.ts
export class ErrorTracker {
  static track(error: Error, context?: Record<string, any>) {
    // エラーログの送信
    console.error('Application Error:', error, context);
    
    // 外部サービスへの送信例
    if (import.meta.env.PROD) {
      // Sentry, Bugsnag等への送信
    }
  }
}
```

### 2. パフォーマンス監視

```typescript
// src/services/PerformanceTracking.ts
export class PerformanceTracker {
  static trackFileLoad(filename: string, loadTime: number, fileSize: number) {
    const metrics = {
      filename,
      loadTime,
      fileSize,
      timestamp: Date.now()
    };
    
    // メトリクスの保存/送信
    console.log('File Load Metrics:', metrics);
  }
}
```

## 🔒 セキュリティ考慮事項

### 1. Content Security Policy

```html
<!-- index.html -->
<meta http-equiv="Content-Security-Policy" 
      content="default-src 'self'; 
               script-src 'self' 'unsafe-eval'; 
               style-src 'self' 'unsafe-inline'; 
               worker-src 'self' blob:; 
               connect-src 'self' data: blob:;">
```

### 2. ファイルアップロード制限

```typescript
// セキュリティ設定
const SECURITY_CONFIG = {
  maxFileSize: 1 * 1024 * 1024 * 1024, // 1GB
  allowedExtensions: ['.las'],
  maxFilesPerSession: 10,
  scanTimeout: 30000 // 30秒
};
```

## 🧪 テスト環境

### ステージング環境

```bash
# ステージング用ビルド
npm run build -- --mode staging

# ステージング環境デプロイ
netlify deploy --dir=dist
```

### テスト実行

```bash
# ユニットテスト
npm run test

# E2Eテスト
npm run test:e2e

# パフォーマンステスト
npm run test:performance
```

## 📈 デプロイ後チェックリスト

### 機能確認
- [ ] LASファイルの読み込み確認
- [ ] 3D表示の動作確認
- [ ] 複数ファイル同時読み込み確認
- [ ] レスポンシブデザイン確認
- [ ] エラーハンドリング確認

### パフォーマンス確認
- [ ] 初期読み込み時間 (<3秒)
- [ ] ファイル読み込み時間の適切性
- [ ] メモリ使用量の監視
- [ ] バンドルサイズの確認

### セキュリティ確認
- [ ] HTTPS配信確認
- [ ] CSP設定確認
- [ ] ファイルアップロード制限確認
- [ ] XSS/CSRF対策確認

## 🚨 トラブルシューティング

### よくある問題

1. **Three.jsファイルが見つからない**
   ```bash
   # node_modules の再インストール
   rm -rf node_modules package-lock.json
   npm install
   ```

2. **メモリ不足エラー**
   ```bash
   # Node.jsのメモリ制限を増加
   NODE_OPTIONS="--max-old-space-size=4096" npm run build
   ```

3. **CORS エラー**
   ```bash
   # 適切なCORSヘッダーの設定確認
   ```

4. **Service Workerの更新問題**
   ```javascript
   // キャッシュクリア
   navigator.serviceWorker.getRegistrations()
     .then(registrations => {
       registrations.forEach(reg => reg.unregister());
     });
   ```

## 📞 サポート

デプロイメントに関する問題は以下で報告してください：
- GitHub Issues: [リポジトリURL]/issues
- 技術文書: CLAUDE.md
- 開発ガイド: README.md