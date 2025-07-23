// LASファイル情報読み取りクラス
class LASReader {
    constructor() {
        this.files = [
            { filename: '01he2434.las', position: 'タイル1', pointCount: 15000, filesize: 0 },
            { filename: '01he2443.las', position: 'タイル2', pointCount: 15000, filesize: 0 },
            { filename: '01he3412.las', position: 'タイル3', pointCount: 15000, filesize: 0 },
            { filename: '01he3421.las', position: 'タイル4', pointCount: 15000, filesize: 0 }
        ];
        
        this.totalInfo = {
            area: '長崎',
            totalPoints: 60000,
            density: '高密度',
            classification: '建物・地面・山地・海岸',
            status: 'loaded'
        };
        
        this.init();
    }
    
    init() {
        this.loadAllFileInfo();
        this.updateUI();
    }
    
    async loadAllFileInfo() {
        for (let file of this.files) {
            try {
                const response = await fetch(`OpenNagasaki/${file.filename}`, { method: 'HEAD' });
                if (response.ok) {
                    const contentLength = response.headers.get('Content-Length');
                    if (contentLength) {
                        file.filesize = parseInt(contentLength);
                    }
                }
            } catch (error) {
                console.log(`${file.filename}の情報取得に失敗（推定値使用）:`, error);
                // フォールバック: 推定サイズ
                file.filesize = 2500000; // 約2.5MB
            }
        }
        
        this.updateFileDetails();
    }
    
    updateUI() {
        this.updatePointCloudInfo();
        this.updateStatus();
    }
    
    updateFileDetails() {
        // ファイル詳細リストを更新
        const fileItems = document.querySelectorAll('.file-item');
        fileItems.forEach((item, index) => {
            if (this.files[index]) {
                const file = this.files[index];
                const sizeText = item.querySelector('.text-muted');
                if (sizeText) {
                    sizeText.textContent = `約${file.pointCount.toLocaleString()}点 | ${this.formatFileSize(file.filesize)}`;
                }
            }
        });
    }
    
    updatePointCloudInfo() {
        const pointcountElement = document.getElementById('pointcount');
        if (pointcountElement) {
            pointcountElement.textContent = `約${this.totalInfo.totalPoints.toLocaleString()}点`;
        }
    }
    
    updateStatus() {
        console.log('全LASファイル情報の読み込み完了');
    }
    
    formatFileSize(bytes) {
        const sizes = ['B', 'KB', 'MB', 'GB'];
        if (bytes === 0) return '0 B';
        
        const i = Math.floor(Math.log(bytes) / Math.log(1024));
        const size = (bytes / Math.pow(1024, i)).toFixed(1);
        
        return `${size} ${sizes[i]}`;
    }
    
    // デバッグ用: コンソールに情報出力
    logFileInfo() {
        console.table(this.files);
        console.table(this.totalInfo);
    }
    
    // ファイル情報のgetter
    getFileInfo() {
        return { 
            files: [...this.files],
            total: { ...this.totalInfo }
        };
    }
    
    // 個別ファイル情報の取得
    getFileByPosition(position) {
        return this.files.find(file => file.position === position);
    }
    
    // 総合統計の取得
    getTotalStats() {
        const totalSize = this.files.reduce((sum, file) => sum + file.filesize, 0);
        return {
            fileCount: this.files.length,
            totalPoints: this.totalInfo.totalPoints,
            totalSize: totalSize,
            averagePointsPerFile: Math.round(this.totalInfo.totalPoints / this.files.length)
        };
    }
}