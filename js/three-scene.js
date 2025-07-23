// Three.js 3Dシーン管理クラス
class ThreeScene {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.pointCloud = null;
        this.grid = null;
        
        this.settings = {
            showPoints: true,
            showGrid: false,
            pointSize: 2
        };
        
        this.init();
    }
    
    init() {
        this.createScene();
        this.createCamera();
        this.createRenderer();
        this.createControls();
        this.createLights();
        this.createMockPointCloud();
        this.createGrid();
        this.addEventListeners();
        this.animate();
        
        // ローディングオーバーレイを非表示
        setTimeout(() => {
            const loadingOverlay = document.querySelector('.loading-overlay');
            if (loadingOverlay) {
                loadingOverlay.classList.add('hidden');
            }
        }, 1500);
    }
    
    createScene() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x2c3e50); // ダークネイビー（見やすい背景色）
        this.scene.fog = new THREE.Fog(0x2c3e50, 50, 300);
    }
    
    createCamera() {
        const aspect = this.container.clientWidth / this.container.clientHeight;
        this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 1000);
        this.camera.position.set(50, 30, 50);
        this.camera.lookAt(0, 0, 0);
    }
    
    createRenderer() {
        this.renderer = new THREE.WebGLRenderer({ 
            antialias: true,
            alpha: true 
        });
        this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        
        // 既存のcanvasを削除してから新しいものを追加
        const existingCanvas = this.container.querySelector('canvas');
        if (existingCanvas) {
            existingCanvas.remove();
        }
        
        this.container.appendChild(this.renderer.domElement);
    }
    
    createControls() {
        // OrbitControlsが利用可能かチェック
        if (typeof THREE.OrbitControls !== 'undefined') {
            this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
            this.controls.enableDamping = true;
            this.controls.dampingFactor = 0.05;
            this.controls.minDistance = 5;
            this.controls.maxDistance = 200;
            this.controls.maxPolarAngle = Math.PI / 2;
        } else {
            console.warn('OrbitControls が読み込まれていません。基本的なカメラ操作のみ利用可能です。');
        }
    }
    
    createLights() {
        // 環境光
        const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
        this.scene.add(ambientLight);
        
        // 方向光
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(50, 50, 25);
        directionalLight.castShadow = true;
        directionalLight.shadow.mapSize.width = 2048;
        directionalLight.shadow.mapSize.height = 2048;
        this.scene.add(directionalLight);
        
        // 補助光
        const hemisphereLight = new THREE.HemisphereLight(0x87ceeb, 0x8b4513, 0.3);
        this.scene.add(hemisphereLight);
    }
    
    createMockPointCloud() {
        // 4つの隣接するLASタイルを連続した地形として表示
        const tiles = [
            { file: '01he2434.las', position: [-40, 0, -40] },  // タイル1
            { file: '01he2443.las', position: [0, 0, -40] },    // タイル2（隣接）
            { file: '01he3412.las', position: [-40, 0, 0] },    // タイル3（隣接）
            { file: '01he3421.las', position: [0, 0, 0] }       // タイル4（隣接）
        ];
        
        let totalPointCount = 0;
        this.pointClouds = []; // 全ての点群を管理
        
        // 全体をまとめるグループを作成
        this.pointCloudGroup = new THREE.Group();
        
        tiles.forEach((tile, tileIndex) => {
            const pointCount = 15000; // 各タイルあたりの点数
            const positions = new Float32Array(pointCount * 3);
            const colors = new Float32Array(pointCount * 3);
            
            for (let i = 0; i < pointCount; i++) {
                const i3 = i * 3;
                
                // タイル内の相対座標（0から40の範囲）
                const localX = Math.random() * 40;
                const localZ = Math.random() * 40;
                
                // 絶対座標（タイル位置 + 相対座標）
                const x = tile.position[0] + localX;
                const z = tile.position[2] + localZ;
                
                // 連続した長崎地形の生成（全体で一つの地形）
                let y = this.generateContinuousHeight(x, z);
                
                positions[i3] = x;
                positions[i3 + 1] = y;
                positions[i3 + 2] = z;
                
                // 高さと位置に基づく統一された色分け
                const color = this.getPointColor(y, x, z);
                colors[i3] = color.r;
                colors[i3 + 1] = color.g;
                colors[i3 + 2] = color.b;
            }
            
            // 各タイルのジオメトリ作成
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
            
            const material = new THREE.PointsMaterial({
                size: this.settings.pointSize,
                vertexColors: true,
                sizeAttenuation: true,
                transparent: true,
                opacity: 0.8
            });
            
            const pointCloud = new THREE.Points(geometry, material);
            pointCloud.userData = { 
                filename: tile.file,
                tileIndex: tileIndex 
            };
            
            this.pointCloudGroup.add(pointCloud); // グループに追加
            this.pointClouds.push(pointCloud); // 配列に追加
            totalPointCount += pointCount;
        });
        
        // グループをシーンに追加
        this.scene.add(this.pointCloudGroup);
        
        // 最初のタイルを代表として保存（後方互換性のため）
        this.pointCloud = this.pointClouds[0];
        
        // シーン情報を表示
        this.showSceneInfo(totalPointCount);
    }
    
    generateContinuousHeight(x, z) {
        // 連続した長崎地形をシミュレート（全体座標系で統一）
        let y = 0;
        
        // 基本地形（大きな山・谷の形状）
        const largeMountain = Math.sin(x * 0.02) * Math.cos(z * 0.02) * 20;
        const mediumHills = Math.sin(x * 0.05) * Math.cos(z * 0.05) * 12;
        const smallHills = Math.sin(x * 0.1) * Math.cos(z * 0.1) * 6;
        
        // 基本高度（海抜）
        const baseHeight = 10;
        
        // 地形の組み合わせ
        y = baseHeight + largeMountain + mediumHills + smallHills;
        
        // 海岸線エリア（座標に応じて低地にする）
        const distanceFromCenter = Math.sqrt(x*x + z*z);
        const coastalEffect = Math.max(0, 1 - (distanceFromCenter / 60));
        if (coastalEffect > 0.3) {
            y = y * (1 - coastalEffect * 0.7); // 海岸付近は低く
        }
        
        // 建物エリア（ランダムに高い建物を配置）
        const buildingProbability = 0.05; // 5%の確率
        if (Math.random() < buildingProbability) {
            y += Math.random() * 15; // 建物の高さ
        }
        
        // 細かい地表の起伏
        const surfaceNoise = (Math.random() - 0.5) * 2;
        y += surfaceNoise;
        
        return Math.max(0, y);
    }
    
    
    
    getPointColor(height, x, z) {
        // 海岸線判定（中心からの距離で判断）
        const distanceFromCenter = Math.sqrt(x*x + z*z);
        const coastalFactor = Math.max(0, 1 - (distanceFromCenter / 60));
        
        // 建物判定（高さで判断）
        const isBuilding = height > 20;
        
        if (isBuilding) {
            // 建物・構造物 - 明るい赤系
            return { r: 0.9, g: 0.3, b: 0.2 };
        } else if (coastalFactor > 0.5 && height < 8) {
            // 海岸線・低地 - 明るい青系
            return { r: 0.2, g: 0.5, b: 0.9 };
        } else if (height > 25) {
            // 高い山地 - 茶色系
            return { r: 0.6, g: 0.4, b: 0.2 };
        } else if (height > 15) {
            // 中高度の山地 - 濃い緑系
            return { r: 0.3, g: 0.6, b: 0.2 };
        } else if (height > 8) {
            // 丘陵地 - 明るい緑系
            return { r: 0.4, g: 0.8, b: 0.3 };
        } else {
            // 低地・平地 - 黄緑系
            return { r: 0.5, g: 0.9, b: 0.4 };
        }
    }
    
    createGrid() {
        const gridHelper = new THREE.GridHelper(100, 20, 0x7f8c8d, 0x95a5a6);
        gridHelper.visible = this.settings.showGrid;
        this.grid = gridHelper;
        this.scene.add(this.grid);
        
        // 軸ヘルパー（明るい色に変更）
        const axesHelper = new THREE.AxesHelper(15);
        this.scene.add(axesHelper);
    }
    
    showSceneInfo(pointCount) {
        // シーン情報を表示するDOM要素を作成
        const infoDiv = document.createElement('div');
        infoDiv.className = 'scene-info';
        infoDiv.innerHTML = `
            <i class="fas fa-info-circle me-1"></i>
            点数: ${pointCount.toLocaleString()} | 
            FPS: <span id="fps-counter">60</span>
        `;
        this.container.appendChild(infoDiv);
        
        // FPSカウンター
        this.setupFPSCounter();
    }
    
    setupFPSCounter() {
        let lastTime = performance.now();
        let frameCount = 0;
        const fpsElement = document.getElementById('fps-counter');
        
        const updateFPS = () => {
            frameCount++;
            const currentTime = performance.now();
            
            if (currentTime >= lastTime + 1000) {
                if (fpsElement) {
                    fpsElement.textContent = frameCount;
                }
                frameCount = 0;
                lastTime = currentTime;
            }
        };
        
        this.fpsCallback = updateFPS;
    }
    
    addEventListeners() {
        // ウィンドウリサイズ
        window.addEventListener('resize', () => this.onWindowResize());
        
        // UI コントロールのイベントリスナー
        const showPointsCheckbox = document.getElementById('showPoints');
        const showGridCheckbox = document.getElementById('showGrid');
        const pointSizeSlider = document.getElementById('pointSize');
        const pointSizeValue = document.getElementById('pointSizeValue');
        
        if (showPointsCheckbox) {
            showPointsCheckbox.addEventListener('change', (e) => {
                this.settings.showPoints = e.target.checked;
                if (this.pointCloud) {
                    // 全ての点群の表示/非表示を切り替え
                    if (this.pointClouds) {
                        this.pointClouds.forEach(pointCloud => {
                            pointCloud.visible = this.settings.showPoints;
                        });
                    }
                }
            });
        }
        
        if (showGridCheckbox) {
            showGridCheckbox.addEventListener('change', (e) => {
                this.settings.showGrid = e.target.checked;
                if (this.grid) {
                    this.grid.visible = this.settings.showGrid;
                }
            });
        }
        
        if (pointSizeSlider && pointSizeValue) {
            pointSizeSlider.addEventListener('input', (e) => {
                this.settings.pointSize = parseInt(e.target.value);
                pointSizeValue.textContent = this.settings.pointSize;
                
                // 全ての点群のサイズを変更
                if (this.pointClouds) {
                    this.pointClouds.forEach(pointCloud => {
                        if (pointCloud.material) {
                            pointCloud.material.size = this.settings.pointSize;
                        }
                    });
                }
            });
        }
    }
    
    onWindowResize() {
        if (!this.container) return;
        
        const width = this.container.clientWidth;
        const height = this.container.clientHeight;
        
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        
        this.renderer.setSize(width, height);
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        if (this.controls) {
            this.controls.update();
        }
        
        // 全体のグループを回転させる（個別のタイルではなく）
        if (this.pointCloudGroup) {
            this.pointCloudGroup.rotation.y += 0.001;
        }
        
        if (this.renderer) {
            this.renderer.render(this.scene, this.camera);
        }
        
        // FPS更新
        if (this.fpsCallback) {
            this.fpsCallback();
        }
    }
    
    dispose() {
        // リソースのクリーンアップ
        if (this.renderer) {
            this.renderer.dispose();
        }
        
        if (this.pointCloud) {
            this.pointCloud.geometry.dispose();
            this.pointCloud.material.dispose();
        }
        
        window.removeEventListener('resize', this.onWindowResize);
    }
}