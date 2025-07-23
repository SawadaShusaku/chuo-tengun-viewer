/**
 * CLAUDE.md対応: Phase 3 - Potreeサービス
 * 
 * PotreeライブラリとThree.jsを統合し、LAS点群データを3D表示
 * 
 * 実装ノート:
 * - Potreeの代わりにThree.jsで直接点群を表示（Potreeライブラリの複雑さを回避）
 * - LASPointをThree.js Point Cloudに変換
 * - 効率的なメモリ管理と描画最適化
 */

import * as THREE from 'three';
import { LASFile, LASPoint } from '../types/las';

export interface ViewerSettings {
  pointSize: number;
  colorMode: 'height' | 'intensity' | 'classification' | 'rgb';
  backgroundOpacity: number;
  showBoundingBox: boolean;
}

export class PotreeService {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: any; // OrbitControls
  private pointClouds: THREE.Points[] = [];
  private container: HTMLElement;
  private animationId: number | null = null;
  private globalBounds: { minZ: number; maxZ: number } | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    this.scene = new THREE.Scene();
    
    // Initialize camera first
    const aspect = container.clientWidth / container.clientHeight || 1;
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 10000);
    this.camera.position.set(100, 100, 100);
    this.camera.lookAt(0, 0, 0);
    
    // Initialize renderer
    this.renderer = new THREE.WebGLRenderer({ 
      antialias: true,
      alpha: true 
    });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x263238, 1.0);
    container.appendChild(this.renderer.domElement);
    
    console.log('Renderer canvas added to container');
    console.log('Canvas size:', this.renderer.domElement.width, 'x', this.renderer.domElement.height);
    
    // リサイズハンドラ
    window.addEventListener('resize', () => this.onWindowResize());
    
    this.initializeLights();
    
    // Controls initialization with delay to ensure DOM is ready
    setTimeout(() => {
      this.initializeControls();
    }, 100);
    
    this.startAnimation();
  }


  /**
   * ライティングを初期化
   */
  private initializeLights(): void {
    // 環境光
    const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
    this.scene.add(ambientLight);

    // 方向光
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(100, 100, 50);
    this.scene.add(directionalLight);
  }

  /**
   * カメラ制御を初期化
   */
  private async initializeControls(): Promise<void> {
    try {
      console.log('Initializing OrbitControls...');
      console.log('Canvas element:', this.renderer.domElement);
      console.log('Canvas parent:', this.renderer.domElement.parentElement);
      
      // OrbitControlsを動的インポート
      const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js');
      
      // コントロールを作成
      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      
      console.log('OrbitControls created:', this.controls);
      
      // コントロール設定（絶対座標での操作に最適化）
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.1;  // より敏感に
      this.controls.screenSpacePanning = false;
      
      // 回転制御
      this.controls.enableRotate = true;
      this.controls.rotateSpeed = 0.8;  // 少し遅く
      
      // ズーム制御（絶対座標に対応）
      this.controls.enableZoom = true;
      this.controls.zoomSpeed = 1.5;  // より敏感に
      this.controls.minDistance = 1;  // 最小距離を拡大
      this.controls.maxDistance = 50000;  // 最大距離を大幅拡大
      
      // パン制御（絶対座標に対応）
      this.controls.enablePan = true;
      this.controls.panSpeed = 2.0;  // より敏感に
      this.controls.keyPanSpeed = 20.0;  // キーボード操作も敏感に
      
      // 垂直回転制限
      this.controls.minPolarAngle = 0; // radians
      this.controls.maxPolarAngle = Math.PI; // radians
      
      // イベントリスナーを追加（デバッグ用）
      this.controls.addEventListener('change', () => {
        console.log('Controls changed - rendering');
      });
      
      console.log('OrbitControls initialized successfully');
      console.log('Controls settings:', {
        enableRotate: this.controls.enableRotate,
        enableZoom: this.controls.enableZoom,
        enablePan: this.controls.enablePan,
        domElement: this.controls.domElement
      });
      
      // テスト用の初期レンダリング
      this.renderer.render(this.scene, this.camera);
      
    } catch (error) {
      console.error('OrbitControls could not be loaded:', error);
    }
  }

  /**
   * LASファイルを点群として追加
   * @param lasFile - 表示するLASファイル
   * @param settings - 表示設定
   */
  addLASFile(lasFile: LASFile, settings: ViewerSettings): void {
    console.log(`Adding LAS file: ${lasFile.filename} with ${lasFile.points.length} points`);
    console.log('LAS file header:', lasFile.header);

    if (lasFile.points.length === 0) {
      console.error('No points found in LAS file!');
      return;
    }

    // グローバル境界を更新
    this.updateGlobalBounds(lasFile);

    const pointCloud = this.createPointCloud(lasFile, settings);
    this.pointClouds.push(pointCloud);
    this.scene.add(pointCloud);

    console.log('Point cloud added to scene. Total point clouds:', this.pointClouds.length);
    console.log('Scene children count:', this.scene.children.length);
    console.log('Global bounds updated:', this.globalBounds);

    // 全ての点群の色を更新（統一された色分けのため）
    this.updateAllPointCloudColors(settings);

    // カメラ位置を調整
    this.fitCameraToScene();
  }

  /**
   * Three.js点群を作成
   */
  private createPointCloud(lasFile: LASFile, settings: ViewerSettings): THREE.Points {
    const { points } = lasFile;
    const pointCount = points.length;

    console.log('Creating point cloud for', pointCount, 'points');

    // ジオメトリの作成
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(pointCount * 3);
    const colors = new Float32Array(pointCount * 3);

    // 元の絶対座標を保持（LAS座標系からThree.js座標系へ変換のみ）
    const bounds = this.calculateBounds(points);
    console.log('Point cloud bounds:', bounds);
    
    // 座標系の統計情報のみ計算（表示用）
    const center = {
      x: (bounds.minX + bounds.maxX) / 2,
      y: (bounds.minY + bounds.maxY) / 2,
      z: (bounds.minZ + bounds.maxZ) / 2
    };
    console.log('Point cloud center:', center);
    
    const size = {
      x: bounds.maxX - bounds.minX,
      y: bounds.maxY - bounds.minY,
      z: bounds.maxZ - bounds.minZ
    };
    console.log('Original size:', size);

    for (let i = 0; i < pointCount; i++) {
      const point = points[i];
      const i3 = i * 3;

      // 元の絶対座標を保持（軸変換のみ）
      positions[i3] = point.x;                    // X座標そのまま
      positions[i3 + 1] = point.z;               // Y-Z軸を交換（LAS: Z=高さ, Three.js: Y=高さ）
      positions[i3 + 2] = -point.y;              // Y軸を反転（LAS: Y=北, Three.js: Z=奥）

      // 色の計算（グローバル境界を使用）
      const color = this.calculatePointColor(point, settings.colorMode, this.globalBounds || bounds);
      colors[i3] = color.r;
      colors[i3 + 1] = color.g;
      colors[i3 + 2] = color.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // ジオメトリの境界を計算
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    
    console.log('Geometry bounding box:', geometry.boundingBox);
    console.log('Geometry bounding sphere:', geometry.boundingSphere);

    // マテリアルの作成
    const material = new THREE.PointsMaterial({
      size: settings.pointSize * 2, // 点サイズを大きく
      vertexColors: true,
      sizeAttenuation: false, // 距離に関係なく一定サイズ
      transparent: false,
      opacity: 1.0,
      alphaTest: 0.1 // アルファテストで高速化
    });

    // 点群オブジェクトの作成  
    const pointCloud = new THREE.Points(geometry, material);
    pointCloud.userData = { 
      filename: lasFile.filename,
      bounds,
      center,
      pointCount
    };

    console.log('Point cloud created successfully');
    return pointCloud;
  }

  /**
   * 点の色を計算
   */
  private calculatePointColor(
    point: LASPoint, 
    colorMode: string, 
    bounds: any
  ): { r: number; g: number; b: number } {
    switch (colorMode) {
      case 'height':
        const heightRatio = (point.z - bounds.minZ) / (bounds.maxZ - bounds.minZ);
        return this.heightToColor(heightRatio);
      
      case 'intensity':
        const intensityRatio = point.intensity / 65535;
        return { r: intensityRatio, g: intensityRatio, b: intensityRatio };
      
      case 'classification':
        return this.classificationToColor(point.classification);
      
      case 'rgb':
        if (point.r !== undefined && point.g !== undefined && point.b !== undefined) {
          return {
            r: point.r / 65535,
            g: point.g / 65535,
            b: point.b / 65535
          };
        }
        // RGB がない場合は高さベースの色にフォールバック
        return this.heightToColor((point.z - bounds.minZ) / (bounds.maxZ - bounds.minZ));
      
      default:
        return { r: 0.5, g: 0.5, b: 0.5 };
    }
  }

  /**
   * 高さを色に変換
   */
  private heightToColor(ratio: number): { r: number; g: number; b: number } {
    // 青(低) → 緑(中) → 赤(高) のグラデーション
    if (ratio < 0.5) {
      const t = ratio * 2;
      return { r: 0, g: t, b: 1 - t };
    } else {
      const t = (ratio - 0.5) * 2;
      return { r: t, g: 1 - t, b: 0 };
    }
  }

  /**
   * 分類を色に変換
   */
  private classificationToColor(classification: number): { r: number; g: number; b: number } {
    const colors: Record<number, { r: number; g: number; b: number }> = {
      0: { r: 0.5, g: 0.5, b: 0.5 }, // 未分類
      1: { r: 0.8, g: 0.4, b: 0.2 }, // 地面
      2: { r: 0.4, g: 0.8, b: 0.3 }, // 低植生
      3: { r: 0.2, g: 0.6, b: 0.2 }, // 中植生
      4: { r: 0.1, g: 0.4, b: 0.1 }, // 高植生
      5: { r: 0.3, g: 0.7, b: 0.9 }, // 水面
      6: { r: 0.9, g: 0.3, b: 0.2 }, // 建物
    };
    
    return colors[classification] || { r: 0.7, g: 0.7, b: 0.7 };
  }

  /**
   * 点群の境界を計算
   */
  private calculateBounds(points: LASPoint[]): any {
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;

    for (const point of points) {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
      minZ = Math.min(minZ, point.z);
      maxZ = Math.max(maxZ, point.z);
    }

    return { minX, maxX, minY, maxY, minZ, maxZ };
  }

  /**
   * グローバル境界を更新
   */
  private updateGlobalBounds(lasFile: LASFile): void {
    const bounds = this.calculateBounds(lasFile.points);
    
    if (!this.globalBounds) {
      this.globalBounds = {
        minZ: bounds.minZ,
        maxZ: bounds.maxZ
      };
    } else {
      this.globalBounds.minZ = Math.min(this.globalBounds.minZ, bounds.minZ);
      this.globalBounds.maxZ = Math.max(this.globalBounds.maxZ, bounds.maxZ);
    }
  }

  /**
   * 全ての点群の色を更新（統一された高度範囲で）
   */
  private updateAllPointCloudColors(_settings: ViewerSettings): void {
    if (!this.globalBounds) {
      return;
    }

    console.log('Updating all point cloud colors with global bounds:', this.globalBounds);

    this.pointClouds.forEach((pointCloud, index) => {
      const geometry = pointCloud.geometry as THREE.BufferGeometry;
      const positions = geometry.attributes.position.array as Float32Array;
      const colors = geometry.attributes.color.array as Float32Array;
      const pointCount = positions.length / 3;

      console.log(`Updating colors for point cloud ${index} with ${pointCount} points`);

      // 各点の色を再計算
      for (let i = 0; i < pointCount; i++) {
        const i3 = i * 3;
        
        // Three.js座標からLAS座標に戻して高度を取得
        const lasZ = positions[i3 + 1]; // Y座標が高度
        
        // グローバル境界を使用して色を計算
        const heightRatio = (lasZ - this.globalBounds!.minZ) / (this.globalBounds!.maxZ - this.globalBounds!.minZ);
        const color = this.heightToColor(heightRatio);
        
        colors[i3] = color.r;
        colors[i3 + 1] = color.g;
        colors[i3 + 2] = color.b;
      }

      // カラーアトリビュートを更新
      geometry.attributes.color.needsUpdate = true;
    });

    console.log('All point cloud colors updated');
  }

  /**
   * カメラを全体が見えるように調整
   */
  fitCameraToScene(): void {
    if (this.pointClouds.length === 0) {
      console.log('No point clouds to fit camera to');
      return;
    }

    const box = new THREE.Box3();
    this.pointClouds.forEach(pointCloud => {
      box.expandByObject(pointCloud);
    });

    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    
    console.log('Scene bounding box:', box);
    console.log('Scene center:', center);
    console.log('Scene size:', size, 'Max dimension:', maxDim);

    if (maxDim === 0) {
      console.warn('Scene has zero size, using default camera position');
      this.camera.position.set(0, 100, 100);
      this.camera.lookAt(0, 0, 0);
    } else {
      const fov = this.camera.fov * (Math.PI / 180);
      let cameraDistance = Math.abs(maxDim / Math.tan(fov / 2));
      
      // 絶対座標での適切な距離を計算
      const optimalDistance = Math.max(cameraDistance * 2, maxDim * 2);
      
      // カメラをシーンの外側に配置（絶対座標に適した距離）
      this.camera.position.set(
        center.x - optimalDistance * 0.7,
        center.y + optimalDistance * 0.7,
        center.z + optimalDistance * 0.7
      );
      this.camera.lookAt(center);
      
      console.log('Camera positioned at:', this.camera.position);
      console.log('Camera looking at:', center);
      console.log('Optimal distance:', optimalDistance);
    }

    if (this.controls) {
      this.controls.target.copy(center);
      this.controls.update();
      console.log('Controls target set to:', center);
    }
    
    // レンダリングを強制実行
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * 表示設定を更新
   */
  updateSettings(settings: ViewerSettings): void {
    this.pointClouds.forEach(pointCloud => {
      const material = pointCloud.material as THREE.PointsMaterial;
      material.size = settings.pointSize;
    });

    // 色モードが高度ベースの場合、統一されたカラーリングを適用
    if (settings.colorMode === 'height') {
      this.updateAllPointCloudColors(settings);
    }
  }

  /**
   * 地面合わせ（全ファイルの最低高度を0に合わせる）
   */
  alignToGround(): void {
    if (this.pointClouds.length === 0) {
      console.log('No point clouds to align');
      return;
    }

    console.log('Starting ground alignment for', this.pointClouds.length, 'point clouds');

    // 全点群の最低高度を取得
    let globalMinY = Infinity;
    this.pointClouds.forEach(pointCloud => {
      const bounds = pointCloud.userData.bounds;
      // LAS座標系でZ=高度、Three.js座標系でY=高度なので、bounds.minZを使用
      const minHeight = bounds.minZ;
      globalMinY = Math.min(globalMinY, minHeight);
      console.log(`${pointCloud.userData.filename}: minHeight=${minHeight}`);
    });

    console.log('Global minimum height:', globalMinY);

    // 各点群を最低高度分だけ下に移動
    this.pointClouds.forEach(pointCloud => {
      const bounds = pointCloud.userData.bounds;
      const minHeight = bounds.minZ;
      const offsetY = globalMinY - minHeight;

      console.log(`Aligning ${pointCloud.userData.filename}: offset=${offsetY}`);

      // 点群全体を移動
      pointCloud.position.y += offsetY;

      // userDataの境界情報も更新
      bounds.minZ += offsetY;
      bounds.maxZ += offsetY;
      pointCloud.userData.bounds = bounds;

      // 中心点も更新
      pointCloud.userData.center.z += offsetY;
    });

    // グローバル境界も更新
    if (this.globalBounds) {
      const offsetGlobal = globalMinY - this.globalBounds.minZ;
      this.globalBounds.minZ += offsetGlobal;
      this.globalBounds.maxZ += offsetGlobal;
    }

    // 色を再計算（高度が変わったため）
    const currentSettings: ViewerSettings = {
      pointSize: 0.5,
      colorMode: 'height', 
      backgroundOpacity: 1.0,
      showBoundingBox: false
    };
    this.updateAllPointCloudColors(currentSettings);

    // カメラ位置を再調整
    this.fitCameraToScene();

    console.log('Ground alignment completed');
  }

  /**
   * ウィンドウリサイズ処理
   */
  private onWindowResize(): void {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  /**
   * アニメーションループを開始
   */
  private startAnimation(): void {
    let frameCount = 0;
    
    const animate = () => {
      this.animationId = requestAnimationFrame(animate);

      // コントロールの更新（必須）
      if (this.controls) {
        this.controls.update();
      }

      // 常にレンダリング（コントロールの動作を確実に）
      this.renderer.render(this.scene, this.camera);
      
      // 最初の数フレームでログ出力
      frameCount++;
      if (frameCount <= 10) {
        console.log(`Frame ${frameCount}: Rendering scene with ${this.scene.children.length} children`);
        if (frameCount === 5 && this.controls) {
          console.log('Controls status at frame 5:', {
            enabled: this.controls.enabled,
            enableRotate: this.controls.enableRotate,
            enableZoom: this.controls.enableZoom,
            enablePan: this.controls.enablePan,
            domElement: this.controls.domElement
          });
        }
      }
    };
    
    console.log('Starting animation loop');
    animate();
    
    // 初期レンダリングを強制実行
    setTimeout(() => {
      this.renderer.render(this.scene, this.camera);
    }, 200);
  }


  /**
   * リソースのクリーンアップ
   */
  dispose(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }

    this.pointClouds.forEach(pointCloud => {
      pointCloud.geometry.dispose();
      (pointCloud.material as THREE.Material).dispose();
    });

    this.renderer.dispose();
    window.removeEventListener('resize', this.onWindowResize);
  }
}