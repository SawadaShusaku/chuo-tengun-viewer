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
      
      // コントロール設定
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.05;
      this.controls.screenSpacePanning = false;
      
      // 回転制御
      this.controls.enableRotate = true;
      this.controls.rotateSpeed = 1.0;
      
      // ズーム制御
      this.controls.enableZoom = true;
      this.controls.zoomSpeed = 1.2;
      this.controls.minDistance = 0.1;
      this.controls.maxDistance = 10000;
      
      // パン制御
      this.controls.enablePan = true;
      this.controls.panSpeed = 1.0;
      this.controls.keyPanSpeed = 7.0;
      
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

    const pointCloud = this.createPointCloud(lasFile, settings);
    this.pointClouds.push(pointCloud);
    this.scene.add(pointCloud);

    console.log('Point cloud added to scene. Total point clouds:', this.pointClouds.length);
    console.log('Scene children count:', this.scene.children.length);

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

    // 座標の正規化（LAS座標系からThree.js座標系へ）
    const bounds = this.calculateBounds(points);
    console.log('Point cloud bounds:', bounds);
    
    const center = {
      x: (bounds.minX + bounds.maxX) / 2,
      y: (bounds.minY + bounds.maxY) / 2,
      z: (bounds.minZ + bounds.maxZ) / 2
    };
    console.log('Point cloud center:', center);

    // スケール計算（表示に適したサイズに正規化）
    const size = {
      x: bounds.maxX - bounds.minX,
      y: bounds.maxY - bounds.minY,
      z: bounds.maxZ - bounds.minZ
    };
    const maxSize = Math.max(size.x, size.y, size.z);
    const scale = maxSize > 1000 ? 1000 / maxSize : 1;
    
    console.log('Original size:', size, 'Scale factor:', scale);

    for (let i = 0; i < pointCount; i++) {
      const point = points[i];
      const i3 = i * 3;

      // 座標を中心原点に移動し、スケールを適用
      positions[i3] = (point.x - center.x) * scale;
      positions[i3 + 1] = (point.z - center.z) * scale; // Y-Z軸を交換（LAS: Z=高さ, Three.js: Y=高さ）
      positions[i3 + 2] = -(point.y - center.y) * scale; // Y軸を反転

      // 色の計算
      const color = this.calculatePointColor(point, settings.colorMode, bounds);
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
      pointCount,
      scale 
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
   * カメラを全体が見えるように調整
   */
  private fitCameraToScene(): void {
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
      let cameraZ = Math.abs(maxDim / 2 / Math.tan(fov / 2));
      
      // カメラをシーンの外側に配置
      this.camera.position.set(
        center.x + maxDim * 0.7,
        center.y + maxDim * 0.7,
        center.z + cameraZ * 1.5
      );
      this.camera.lookAt(center);
      
      console.log('Camera positioned at:', this.camera.position);
      console.log('Camera looking at:', center);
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