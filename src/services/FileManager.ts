/**
 * CLAUDE.md対応: Phase 3 - ファイル管理サービス
 * 
 * 複数のLASファイルの読み込み、管理、表示状態の制御
 * 
 * 実装ノート:
 * - 非同期ファイル読み込みの管理
 * - ファイルごとの表示状態追跡
 * - メモリ使用量の監視
 */

import { LASReader } from './LASReader';
import { PotreeService, ViewerSettings } from './PotreeService';
import { LASFile, FileLoadProgress } from '../types/las';
import { isValidLASFile } from '../utils/fileValidation';

export interface ManagedLASFile extends LASFile {
  id: string;
  isVisible: boolean;
  loadProgress: FileLoadProgress;
  error?: string;
}

export class FileManager {
  private lasReader: LASReader;
  private potreeService: PotreeService | null = null;
  private files: Map<string, ManagedLASFile> = new Map();
  private loadingFiles: Set<string> = new Set();

  constructor() {
    this.lasReader = new LASReader();
  }

  /**
   * Potreeサービスを設定
   */
  setPotreeService(potreeService: PotreeService): void {
    this.potreeService = potreeService;
  }

  /**
   * ファイルを読み込み
   * @param files - 読み込むファイルリスト
   * @param onProgress - 進捗コールバック
   * @param onComplete - 完了コールバック
   * @param onError - エラーコールバック
   */
  async loadFiles(
    files: File[],
    onProgress: (fileId: string, progress: FileLoadProgress) => void,
    onComplete: (fileId: string, managedFile: ManagedLASFile) => void,
    onError: (fileId: string, error: string) => void
  ): Promise<void> {
    const validFiles: File[] = [];
    
    // ファイル検証
    for (const file of files) {
      if (await isValidLASFile(file)) {
        validFiles.push(file);
      } else {
        const fileId = this.generateFileId(file.name);
        onError(fileId, `${file.name} は有効なLASファイルではありません。`);
      }
    }

    // 並列読み込み（最大3ファイル同時）
    const concurrency = 3;
    for (let i = 0; i < validFiles.length; i += concurrency) {
      const batch = validFiles.slice(i, i + concurrency);
      await Promise.all(
        batch.map(file => this.loadSingleFile(file, onProgress, onComplete, onError))
      );
    }
  }

  /**
   * 単一ファイルを読み込み
   */
  private async loadSingleFile(
    file: File,
    onProgress: (fileId: string, progress: FileLoadProgress) => void,
    onComplete: (fileId: string, managedFile: ManagedLASFile) => void,
    onError: (fileId: string, error: string) => void
  ): Promise<void> {
    const fileId = this.generateFileId(file.name);
    
    if (this.loadingFiles.has(fileId)) {
      return; // 既に読み込み中
    }

    this.loadingFiles.add(fileId);

    try {
      const lasFile = await this.lasReader.readLASFile(file, (progress) => {
        onProgress(fileId, progress);
      });

      const managedFile: ManagedLASFile = {
        ...lasFile,
        id: fileId,
        isVisible: true,
        loadProgress: {
          filename: file.name,
          loaded: file.size,
          total: file.size,
          percentage: 100,
          stage: 'complete'
        }
      };

      this.files.set(fileId, managedFile);

      // Potreeに追加
      if (this.potreeService) {
        const defaultSettings: ViewerSettings = {
          pointSize: 0.5,
          colorMode: 'height',
          backgroundOpacity: 1.0,
          showBoundingBox: false
        };
        this.potreeService.addLASFile(lasFile, defaultSettings);
      }

      onComplete(fileId, managedFile);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '不明なエラー';
      onError(fileId, errorMessage);
    } finally {
      this.loadingFiles.delete(fileId);
    }
  }

  /**
   * ファイルIDを生成
   */
  private generateFileId(filename: string): string {
    return `${filename}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * ファイルの表示/非表示を切り替え
   */
  toggleFileVisibility(fileId: string): void {
    const file = this.files.get(fileId);
    if (file) {
      file.isVisible = !file.isVisible;
      // TODO: Potreeサービスでの表示制御実装
    }
  }

  /**
   * ファイルを削除
   */
  removeFile(fileId: string): void {
    const file = this.files.get(fileId);
    if (file) {
      // TODO: Potreeサービスからの削除実装
      this.files.delete(fileId);
    }
  }

  /**
   * 読み込み済みファイルの一覧を取得
   */
  getLoadedFiles(): ManagedLASFile[] {
    return Array.from(this.files.values());
  }

  /**
   * ファイルを取得
   */
  getFile(fileId: string): ManagedLASFile | undefined {
    return this.files.get(fileId);
  }

  /**
   * 読み込み中のファイル数を取得
   */
  getLoadingCount(): number {
    return this.loadingFiles.size;
  }

  /**
   * 全体の統計情報を取得
   */
  getStatistics(): {
    fileCount: number;
    totalPoints: number;
    totalSize: number;
    loadingCount: number;
  } {
    const files = Array.from(this.files.values());
    
    return {
      fileCount: files.length,
      totalPoints: files.reduce((sum, file) => sum + file.points.length, 0),
      totalSize: files.reduce((sum, file) => sum + file.fileSize, 0),
      loadingCount: this.loadingFiles.size
    };
  }

  /**
   * メモリ使用量の推定
   */
  getEstimatedMemoryUsage(): number {
    const files = Array.from(this.files.values());
    return files.reduce((total, file) => {
      // 点ごとのメモリ使用量を推定（位置3floats + 色3floats = 24bytes）
      return total + (file.points.length * 24);
    }, 0);
  }

  /**
   * リソースのクリーンアップ
   */
  dispose(): void {
    this.lasReader.dispose();
    this.files.clear();
    this.loadingFiles.clear();
  }
}