// メインアプリケーション制御
class TengunViewerApp {
    constructor() {
        this.threeScene = null;
        this.lasReader = null;
        this.isInitialized = false;
        
        this.init();
    }
    
    init() {
        console.log('Tengun Viewer Mini を初期化中...');
        
        // DOMが読み込まれてから実行
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.startup());
        } else {
            this.startup();
        }
    }
    
    async startup() {
        try {
            console.log('アプリケーション開始');
            
            // LASリーダー初期化
            this.lasReader = new LASReader();
            console.log('LASリーダー初期化完了');
            
            // Three.jsシーン初期化
            await this.initThreeScene();
            console.log('3Dシーン初期化完了');
            
            // UI イベント設定
            this.setupUIEvents();
            console.log('UIイベント設定完了');
            
            this.isInitialized = true;
            console.log('Tengun Viewer Mini 初期化完了！');
            
            // 開発者向け情報をコンソールに出力
            this.showDeveloperInfo();
            
        } catch (error) {
            console.error('初期化エラー:', error);
            this.showErrorMessage('アプリケーションの初期化に失敗しました。');
        }
    }
    
    async initThreeScene() {
        return new Promise((resolve, reject) => {
            try {
                // Three.jsの依存関係を確認
                if (typeof THREE === 'undefined') {
                    throw new Error('Three.js が読み込まれていません');
                }
                
                // OrbitControlsは任意とする（なくても動作）
                if (typeof THREE.OrbitControls === 'undefined') {
                    console.warn('OrbitControls が読み込まれていませんが、基本機能は動作します');
                }
                
                // 3Dシーン作成
                this.threeScene = new ThreeScene('three-container');
                
                // 少し遅延してから完了とする（アニメーション開始を待つ）
                setTimeout(() => {
                    resolve();
                }, 500);
                
            } catch (error) {
                reject(error);
            }
        });
    }
    
    setupUIEvents() {
        // リセットボタンのイベント（将来の機能）
        this.setupResetButton();
        
        // ファイル情報の更新ボタン（将来の機能）
        this.setupRefreshButton();
        
        // キーボードショートカット
        this.setupKeyboardShortcuts();
        
        // エラーハンドリング
        this.setupErrorHandling();
    }
    
    setupResetButton() {
        // 将来的にリセット機能を追加する場合
        document.addEventListener('keydown', (event) => {
            if (event.key === 'r' && event.ctrlKey) {
                event.preventDefault();
                this.resetView();
            }
        });
    }
    
    setupRefreshButton() {
        // 将来的にファイル再読み込み機能を追加する場合
        document.addEventListener('keydown', (event) => {
            if (event.key === 'F5' && event.ctrlKey) {
                event.preventDefault();
                this.refreshData();
            }
        });
    }
    
    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (event) => {
            if (!this.isInitialized) return;
            
            switch (event.key.toLowerCase()) {
                case 'h':
                    this.toggleHelp();
                    break;
                case 'g':
                    this.toggleGrid();
                    break;
                case 'p':
                    this.togglePoints();
                    break;
                case 'f':
                    this.focusOnData();
                    break;
            }
        });
    }
    
    setupErrorHandling() {
        window.addEventListener('error', (event) => {
            console.error('アプリケーションエラー:', event.error);
            this.showErrorMessage('予期しないエラーが発生しました。');
        });
        
        window.addEventListener('unhandledrejection', (event) => {
            console.error('未処理のPromise拒否:', event.reason);
            this.showErrorMessage('データ処理中にエラーが発生しました。');
        });
    }
    
    // UI制御メソッド
    resetView() {
        if (this.threeScene && this.threeScene.camera && this.threeScene.controls) {
            this.threeScene.camera.position.set(50, 30, 50);
            this.threeScene.camera.lookAt(0, 0, 0);
            this.threeScene.controls.reset();
            console.log('ビューをリセットしました');
        }
    }
    
    refreshData() {
        console.log('データを再読み込み中...');
        if (this.lasReader) {
            this.lasReader.loadFileInfo();
        }
    }
    
    toggleHelp() {
        const helpElement = document.querySelector('.controls-help');
        if (helpElement) {
            helpElement.style.display = helpElement.style.display === 'none' ? 'block' : 'none';
        }
    }
    
    toggleGrid() {
        const gridCheckbox = document.getElementById('showGrid');
        if (gridCheckbox) {
            gridCheckbox.checked = !gridCheckbox.checked;
            gridCheckbox.dispatchEvent(new Event('change'));
        }
    }
    
    togglePoints() {
        const pointsCheckbox = document.getElementById('showPoints');
        if (pointsCheckbox) {
            pointsCheckbox.checked = !pointsCheckbox.checked;
            pointsCheckbox.dispatchEvent(new Event('change'));
        }
    }
    
    focusOnData() {
        if (this.threeScene && this.threeScene.pointCloud) {
            // 点群の中心にカメラを向ける
            const box = new THREE.Box3().setFromObject(this.threeScene.pointCloud);
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3());
            
            const maxDim = Math.max(size.x, size.y, size.z);
            const fov = this.threeScene.camera.fov * (Math.PI / 180);
            let cameraZ = Math.abs(maxDim / 2 / Math.tan(fov / 2));
            
            this.threeScene.camera.position.set(center.x, center.y, center.z + cameraZ * 1.5);
            this.threeScene.camera.lookAt(center);
            
            if (this.threeScene.controls) {
                this.threeScene.controls.target.copy(center);
                this.threeScene.controls.update();
            }
            
            console.log('データにフォーカスしました');
        }
    }
    
    showErrorMessage(message) {
        // エラーメッセージを表示
        const container = document.getElementById('three-container');
        if (container) {
            const errorDiv = document.createElement('div');
            errorDiv.className = 'error-message';
            errorDiv.innerHTML = `
                <i class="fas fa-exclamation-triangle mb-2"></i><br>
                ${message}
            `;
            container.appendChild(errorDiv);
            
            // 5秒後に自動で削除
            setTimeout(() => {
                if (errorDiv.parentNode) {
                    errorDiv.parentNode.removeChild(errorDiv);
                }
            }, 5000);
        }
    }
    
    showDeveloperInfo() {
        console.log('%c=== Tengun Viewer Mini ===', 'color: #4CAF50; font-size: 16px; font-weight: bold;');
        console.log('%c長崎LAS点群データ表示システム（4タイル版）', 'color: #2196F3; font-size: 14px;');
        console.log('');
        console.log('%cキーボードショートカット:', 'color: #FF9800; font-weight: bold;');
        console.log('  H: ヘルプの表示/非表示');
        console.log('  G: グリッドの表示/非表示');
        console.log('  P: 点群の表示/非表示');
        console.log('  F: データにフォーカス');
        console.log('  Ctrl+R: ビューリセット');
        console.log('');
        console.log('%c技術仕様:', 'color: #9C27B0; font-weight: bold;');
        console.log('  Three.js:', THREE.REVISION);
        console.log('  点群数: 60,000点 (4タイル × 15,000点)');
        console.log('  対象エリア: 長崎 (2×2グリッド)');
        console.log('');
        
        if (this.lasReader) {
            console.log('%cファイル情報:', 'color: #607D8B; font-weight: bold;');
            this.lasReader.logFileInfo();
            
            const stats = this.lasReader.getTotalStats();
            console.log('%c統計情報:', 'color: #795548; font-weight: bold;');
            console.table(stats);
        }
    }
    
    // アプリケーション終了時のクリーンアップ
    dispose() {
        if (this.threeScene) {
            this.threeScene.dispose();
        }
        
        console.log('Tengun Viewer Mini を終了しました');
    }
}

// アプリケーション開始
let app;

// ページ読み込み時にアプリケーションを開始
(() => {
    app = new TengunViewerApp();
})();

// ページ終了時のクリーンアップ
window.addEventListener('beforeunload', () => {
    if (app) {
        app.dispose();
    }
});