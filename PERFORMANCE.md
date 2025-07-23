# パフォーマンス最適化ガイド

## 📊 概要

LAS Point Cloud Viewerのパフォーマンス最適化に関する詳細ガイドです。大容量点群データの効率的な処理と表示について説明します。

## 🎯 パフォーマンス目標

### 応答時間目標
- **初期読み込み**: < 3秒
- **小容量LAS(~50MB)**: < 10秒
- **中容量LAS(~200MB)**: < 30秒  
- **大容量LAS(~500MB)**: < 60秒
- **3D操作応答性**: 60 FPS

### メモリ使用量目標
- **ベースライン**: < 100MB
- **1ファイル読み込み後**: < 500MB
- **複数ファイル(最大5個)**: < 2GB

## ⚡ 最適化戦略

### 1. LASファイル読み込み最適化

#### Web Workers活用
```typescript
// 重い処理を非同期で実行
const worker = new Worker(new URL('../workers/lasProcessor.ts', import.meta.url));

worker.postMessage({
  type: 'PROCESS_LAS',
  arrayBuffer: fileBuffer,
  samplingRate: 10 // 大容量ファイル用サンプリング
});
```

#### 段階的読み込み
```typescript
class LASReader {
  async readLASFile(file: File, onProgress: ProgressCallback): Promise<LASFile> {
    // 1. ヘッダー読み込み (375 bytes)
    const header = await this.readHeader(file);
    
    // 2. 点数に応じたサンプリング率決定
    const samplingRate = this.calculateSamplingRate(header.numberOfPointRecords);
    
    // 3. 段階的な点群データ読み込み
    const points = await this.readPointsWithSampling(file, header, samplingRate, onProgress);
    
    return { header, points, filename: file.name, fileSize: file.size };
  }
  
  private calculateSamplingRate(totalPoints: number): number {
    const MAX_POINTS = 1000000; // 100万点制限
    return totalPoints > MAX_POINTS ? Math.ceil(totalPoints / MAX_POINTS) : 1;
  }
}
```

#### メモリ効率的な読み込み
```typescript
// 大容量ファイル用チャンク読み込み
private async readPointsWithSampling(
  file: File, 
  header: LASHeader, 
  samplingRate: number,
  onProgress: ProgressCallback
): Promise<LASPoint[]> {
  const CHUNK_SIZE = 1024 * 1024; // 1MB チャンク
  const points: LASPoint[] = [];
  let offset = header.offsetToPointData;
  
  for (let i = 0; i < header.numberOfPointRecords; i += samplingRate) {
    // サンプリングされた点のみ読み込み
    if (i % samplingRate === 0) {
      const pointBuffer = await file.slice(offset, offset + header.pointDataRecordLength).arrayBuffer();
      const point = this.parsePoint(pointBuffer, header.pointDataFormat);
      points.push(point);
    }
    
    offset += header.pointDataRecordLength;
    
    // 進捗報告
    if (i % 10000 === 0) {
      onProgress({
        filename: file.name,
        loaded: offset - header.offsetToPointData,
        total: header.numberOfPointRecords * header.pointDataRecordLength,
        percentage: Math.round((i / header.numberOfPointRecords) * 100),
        stage: 'processing'
      });
    }
  }
  
  return points;
}
```

### 2. Three.js描画最適化

#### BufferGeometry使用
```typescript
class PotreeService {
  private createPointCloud(lasFile: LASFile, settings: ViewerSettings): THREE.Points {
    const { points } = lasFile;
    const pointCount = points.length;
    
    // BufferGeometry for performance
    const geometry = new THREE.BufferGeometry();
    
    // Float32Array for memory efficiency
    const positions = new Float32Array(pointCount * 3);
    const colors = new Float32Array(pointCount * 3);
    
    // Efficient array filling
    for (let i = 0; i < pointCount; i++) {
      const point = points[i];
      const i3 = i * 3;
      
      positions[i3] = point.x;
      positions[i3 + 1] = point.z; // Y-Z swap
      positions[i3 + 2] = -point.y;
      
      const color = this.calculatePointColor(point, settings.colorMode);
      colors[i3] = color.r;
      colors[i3 + 1] = color.g;
      colors[i3 + 2] = color.b;
    }
    
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    
    return new THREE.Points(geometry, this.createMaterial(settings));
  }
}
```

#### レンダリング最適化
```typescript
// アニメーションループ最適化
private startAnimation(): void {
  let lastTime = 0;
  const TARGET_FPS = 60;
  const FRAME_TIME = 1000 / TARGET_FPS;
  
  const animate = (currentTime: number) => {
    this.animationId = requestAnimationFrame(animate);
    
    // FPS制限
    if (currentTime - lastTime < FRAME_TIME) return;
    lastTime = currentTime;
    
    // カメラ制御の更新が必要な場合のみレンダリング
    if (this.controls && this.controls.enabled) {
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    }
  };
  
  animate(0);
}
```

#### LOD (Level of Detail) 実装
```typescript
class LODManager {
  private calculateLOD(camera: THREE.Camera, pointCloud: THREE.Points): number {
    const distance = camera.position.distanceTo(pointCloud.position);
    
    if (distance < 100) return 1; // 高詳細
    if (distance < 500) return 5; // 中詳細  
    return 10; // 低詳細
  }
  
  updatePointCloudLOD(camera: THREE.Camera, pointClouds: THREE.Points[]): void {
    pointClouds.forEach(pointCloud => {
      const lod = this.calculateLOD(camera, pointCloud);
      const material = pointCloud.material as THREE.PointsMaterial;
      material.size = Math.max(1, material.size / lod);
    });
  }
}
```

### 3. メモリ管理最適化

#### リソース解放
```typescript
class FileManager {
  dispose(): void {
    // Point cloud geometry解放
    this.pointClouds.forEach(pointCloud => {
      pointCloud.geometry.dispose();
      (pointCloud.material as THREE.Material).dispose();
    });
    
    // テクスチャ解放
    this.textures.forEach(texture => texture.dispose());
    
    // Web Worker解放
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    
    // イベントリスナー解放
    window.removeEventListener('resize', this.onWindowResize);
  }
}
```

#### ガベージコレクション最適化
```typescript
// 大容量処理後の明示的GC推奨
class PerformanceManager {
  static async forceGarbageCollection(): Promise<void> {
    // 明示的な参照解放
    if (window.gc) {
      window.gc();
    }
    
    // 非同期でのメモリ解放を待機
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  static getMemoryUsage(): MemoryInfo | null {
    return (performance as any).memory || null;
  }
}
```

### 4. UI応答性最適化

#### 非同期UI更新
```typescript
// React: useDeferredValue for smooth UI
import { useDeferredValue, useMemo } from 'react';

function FileInfo({ files }: FileInfoProps) {
  const deferredFiles = useDeferredValue(files);
  
  const processedFiles = useMemo(() => {
    return deferredFiles.map(file => ({
      ...file,
      processedAt: Date.now()
    }));
  }, [deferredFiles]);
  
  return (
    <div>
      {processedFiles.map(file => (
        <FileItem key={file.id} file={file} />
      ))}
    </div>
  );
}
```

#### Virtual Scrolling
```typescript
// 大量ファイルリスト用仮想スクロール
class VirtualScrollList {
  private itemHeight = 60;
  private visibleCount = 10;
  
  getVisibleItems(scrollTop: number, totalItems: number): { start: number; end: number } {
    const start = Math.floor(scrollTop / this.itemHeight);
    const end = Math.min(start + this.visibleCount, totalItems);
    
    return { start, end };
  }
}
```

## 📈 パフォーマンス監視

### 1. メトリクス収集
```typescript
class PerformanceMonitor {
  private metrics: Map<string, number[]> = new Map();
  
  measureFileLoad(filename: string): PerformanceMeasure {
    const startMark = `file-load-start-${filename}`;
    const endMark = `file-load-end-${filename}`;
    
    performance.mark(startMark);
    
    return {
      finish: () => {
        performance.mark(endMark);
        const measure = performance.measure(
          `file-load-${filename}`,
          startMark,
          endMark
        );
        
        this.recordMetric('file-load-time', measure.duration);
        return measure.duration;
      }
    };
  }
  
  measureRenderTime(): PerformanceMeasure {
    const startMark = 'render-start';
    const endMark = 'render-end';
    
    performance.mark(startMark);
    
    return {
      finish: () => {
        performance.mark(endMark);
        const measure = performance.measure('render-time', startMark, endMark);
        this.recordMetric('render-time', measure.duration);
        return measure.duration;
      }
    };
  }
  
  private recordMetric(name: string, value: number): void {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, []);
    }
    this.metrics.get(name)!.push(value);
  }
  
  getAverageMetric(name: string): number {
    const values = this.metrics.get(name) || [];
    return values.reduce((a, b) => a + b, 0) / values.length;
  }
}
```

### 2. リアルタイム監視
```typescript
class RealTimeMonitor {
  private fpsCounter = 0;
  private lastFPSTime = 0;
  private currentFPS = 0;
  
  updateFPS(): void {
    const now = performance.now();
    this.fpsCounter++;
    
    if (now - this.lastFPSTime >= 1000) {
      this.currentFPS = this.fpsCounter;
      this.fpsCounter = 0;
      this.lastFPSTime = now;
      
      // FPS監視
      if (this.currentFPS < 30) {
        console.warn('Low FPS detected:', this.currentFPS);
        this.triggerPerformanceOptimization();
      }
    }
  }
  
  private triggerPerformanceOptimization(): void {
    // 自動的なパフォーマンス調整
    this.reduceLOD();
    this.decreasePointSize();
  }
}
```

## 🔧 最適化設定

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

### Service Worker キャッシュ
```javascript
// sw.js - 効率的なキャッシュ戦略
const CACHE_NAME = 'las-viewer-v1.0.0';
const STATIC_CACHE = 'static-v1.0.0';
const DYNAMIC_CACHE = 'dynamic-v1.0.0';

// 静的リソースのキャッシュ
const STATIC_FILES = [
  '/',
  '/index.html',
  '/assets/index.css',
  '/assets/index.js'
];

// 大容量ファイル用のストリーミングキャッシュ
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  
  // LASファイルは直接配信（キャッシュしない）
  if (url.pathname.endsWith('.las')) {
    event.respondWith(fetch(event.request));
    return;
  }
  
  // その他のファイルはキャッシュ戦略を適用
  event.respondWith(
    caches.match(event.request).then(response => {
      return response || fetch(event.request).then(fetchResponse => {
        return caches.open(DYNAMIC_CACHE).then(cache => {
          cache.put(event.request, fetchResponse.clone());
          return fetchResponse;
        });
      });
    })
  );
});
```

## 🧪 パフォーマンステスト

### 自動テスト
```typescript
// tests/performance.test.ts
describe('Performance Tests', () => {
  test('File loading performance', async () => {
    const file = new File([mockLASData], 'test.las');
    const startTime = performance.now();
    
    const result = await lasReader.readLASFile(file);
    
    const loadTime = performance.now() - startTime;
    expect(loadTime).toBeLessThan(5000); // 5秒以内
    expect(result.points.length).toBeGreaterThan(0);
  });
  
  test('Memory usage', async () => {
    const initialMemory = getMemoryUsage();
    
    // 複数ファイル読み込み
    await Promise.all([
      loadTestFile('file1.las'),
      loadTestFile('file2.las'),
      loadTestFile('file3.las')
    ]);
    
    const finalMemory = getMemoryUsage();
    const memoryIncrease = finalMemory - initialMemory;
    
    expect(memoryIncrease).toBeLessThan(1024 * 1024 * 1024); // 1GB以内
  });
});
```

### ベンチマーク
```typescript
class PerformanceBenchmark {
  static async benchmarkFileLoading(): Promise<BenchmarkResult> {
    const testFiles = [
      { name: 'small.las', size: 50 * 1024 * 1024 },
      { name: 'medium.las', size: 200 * 1024 * 1024 },
      { name: 'large.las', size: 500 * 1024 * 1024 }
    ];
    
    const results: BenchmarkResult[] = [];
    
    for (const testFile of testFiles) {
      const startTime = performance.now();
      const startMemory = getMemoryUsage();
      
      await loadFile(testFile);
      
      const endTime = performance.now();
      const endMemory = getMemoryUsage();
      
      results.push({
        fileName: testFile.name,
        fileSize: testFile.size,
        loadTime: endTime - startTime,
        memoryUsed: endMemory - startMemory
      });
    }
    
    return results;
  }
}
```

## 📊 推奨設定

### ハードウェア要件
```typescript
const RECOMMENDED_SPECS = {
  minimum: {
    ram: '4GB',
    cpu: '2-core 2.0GHz',
    gpu: 'Integrated Graphics',
    browser: 'Chrome 90+, Firefox 88+, Safari 14+'
  },
  recommended: {
    ram: '8GB+',
    cpu: '4-core 2.5GHz+',
    gpu: 'Dedicated Graphics Card',
    browser: 'Chrome 100+, Firefox 95+, Safari 15+'
  },
  optimal: {
    ram: '16GB+',
    cpu: '8-core 3.0GHz+',
    gpu: 'High-end Graphics Card',
    browser: 'Latest versions'
  }
};
```

### 設定値調整
```typescript
const PERFORMANCE_SETTINGS = {
  // ファイルサイズ別設定
  fileSize: {
    small: { // < 100MB
      samplingRate: 1,
      maxPoints: 2000000,
      lodLevels: 3
    },
    medium: { // 100MB - 500MB
      samplingRate: 2,
      maxPoints: 1500000,
      lodLevels: 5
    },
    large: { // > 500MB
      samplingRate: 5,
      maxPoints: 1000000,
      lodLevels: 8
    }
  }
};
```

このガイドに従って最適化を実装することで、大容量LASファイルでも快適に動作するパフォーマンスを実現できます。