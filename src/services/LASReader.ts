/**
 * CLAUDE.md対応: Phase 2 - LASファイル読み込みサービス
 * 
 * LASファイルのバイナリデータを解析し、ヘッダー情報と点群データを抽出
 * Web Workersを使用して大容量ファイルを非同期処理
 * 
 * 実装ノート:
 * - LAS 1.2フォーマットに対応
 * - リトルエンディアン形式で読み込み
 * - メモリ効率を考慮した段階的読み込み
 */

import { LASHeader, LASFile, FileLoadProgress } from '../types/las';

export class LASReader {
  private worker: Worker | null = null;

  /**
   * LASファイルを読み込む
   * @param file - 読み込むLASファイル
   * @param onProgress - 進捗コールバック
   * @returns Promise<LASFile>
   */
  async readLASFile(
    file: File, 
    onProgress?: (progress: FileLoadProgress) => void
  ): Promise<LASFile> {
    return new Promise(async (resolve, reject) => {
      try {
        // Web Workerで処理
        if (!this.worker) {
          this.worker = new Worker(new URL('../workers/lasProcessor.ts', import.meta.url), {
            type: 'module'
          });
        }

        // FileをArrayBufferに変換
        const arrayBuffer = await file.arrayBuffer();
        console.log('LASReader: File converted to ArrayBuffer', file.name, arrayBuffer.byteLength);

        this.worker.onmessage = (event) => {
          const { type, data, error } = event.data;
          console.log('LASReader received message:', type);

          switch (type) {
            case 'progress':
              onProgress?.(data);
              break;
            case 'complete':
              console.log('LAS file processing completed:', data.filename, data.points.length, 'points');
              resolve(data);
              break;
            case 'error':
              console.error('Worker error:', error);
              reject(new Error(error));
              break;
          }
        };

        this.worker.onerror = (error) => {
          console.error('Worker error event:', error);
          reject(new Error('Worker failed to process file'));
        };

        // ArrayBufferとファイル名を送信
        this.worker.postMessage({ 
          arrayBuffer, 
          filename: file.name 
        });
      } catch (error) {
        console.error('LASReader error:', error);
        reject(error);
      }
    });
  }

  /**
   * LASヘッダーを同期的に読み込む（ファイル情報確認用）
   * @param file - LASファイル
   * @returns Promise<LASHeader>
   */
  async readHeaderOnly(file: File): Promise<LASHeader> {
    const buffer = await file.slice(0, 375).arrayBuffer(); // LASヘッダーは375バイト
    return this.parseHeader(new DataView(buffer));
  }

  /**
   * LASヘッダーを解析
   * @param dataView - バイナリデータ
   * @returns LASHeader
   */
  private parseHeader(dataView: DataView): LASHeader {
    // ファイル署名チェック
    const signature = new TextDecoder().decode(dataView.buffer.slice(0, 4));
    if (signature !== 'LASF') {
      throw new Error('Invalid LAS file: missing LASF signature');
    }

    return {
      fileSignature: signature,
      fileSourceId: dataView.getUint16(4, true),
      globalEncoding: dataView.getUint16(6, true),
      projectIdGuid: this.readGuid(dataView, 8),
      versionMajor: dataView.getUint8(24),
      versionMinor: dataView.getUint8(25),
      systemIdentifier: this.readString(dataView, 26, 32),
      generatingSoftware: this.readString(dataView, 58, 32),
      fileCreationDayOfYear: dataView.getUint16(90, true),
      fileCreationYear: dataView.getUint16(92, true),
      headerSize: dataView.getUint16(94, true),
      offsetToPointData: dataView.getUint32(96, true),
      numberOfVariableLengthRecords: dataView.getUint32(100, true),
      pointDataRecordFormat: dataView.getUint8(104),
      pointDataRecordLength: dataView.getUint16(105, true),
      numberOfPointRecords: dataView.getUint32(107, true),
      numberOfPointsByReturn: [
        dataView.getUint32(111, true),
        dataView.getUint32(115, true),
        dataView.getUint32(119, true),
        dataView.getUint32(123, true),
        dataView.getUint32(127, true)
      ],
      xScaleFactor: dataView.getFloat64(131, true),
      yScaleFactor: dataView.getFloat64(139, true),
      zScaleFactor: dataView.getFloat64(147, true),
      xOffset: dataView.getFloat64(155, true),
      yOffset: dataView.getFloat64(163, true),
      zOffset: dataView.getFloat64(171, true),
      maxX: dataView.getFloat64(179, true),
      minX: dataView.getFloat64(187, true),
      maxY: dataView.getFloat64(195, true),
      minY: dataView.getFloat64(203, true),
      maxZ: dataView.getFloat64(211, true),
      minZ: dataView.getFloat64(219, true)
    };
  }

  /**
   * GUID文字列を読み込む
   */
  private readGuid(dataView: DataView, offset: number): string {
    const bytes = new Uint8Array(dataView.buffer, offset, 16);
    const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
  }

  /**
   * null終端文字列を読み込む
   */
  private readString(dataView: DataView, offset: number, maxLength: number): string {
    const bytes = new Uint8Array(dataView.buffer, offset, maxLength);
    const nullIndex = bytes.indexOf(0);
    const length = nullIndex !== -1 ? nullIndex : maxLength;
    return new TextDecoder().decode(bytes.slice(0, length));
  }

  /**
   * リソースのクリーンアップ
   */
  dispose(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}