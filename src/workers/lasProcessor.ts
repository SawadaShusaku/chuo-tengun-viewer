/**
 * CLAUDE.md対応: Phase 2 - Web Worker LAS処理
 * 
 * 大容量LASファイルをメインスレッドをブロックせずに処理
 * バイナリデータの解析と点群データの抽出を行う
 * 
 * 実装ノート:
 * - メモリ効率を考慮してチャンク単位で処理
 * - 進捗状況をメインスレッドに通知
 * - LAS Point Data Record Format 0-3に対応
 */

// Web Worker内で使用する型定義
interface LASHeader {
  fileSignature: string;
  versionMajor: number;
  versionMinor: number;
  numberOfPointRecords: number;
  offsetToPointData: number;
  pointDataRecordLength: number;
  pointDataFormat: number;
  xScaleFactor: number;
  yScaleFactor: number;
  zScaleFactor: number;
  xOffset: number;
  yOffset: number;
  zOffset: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  fileCreationYear: number;
  systemIdentifier: string;
}

interface LASPoint {
  x: number;
  y: number;
  z: number;
  intensity: number;
  classification: number;
  r?: number;
  g?: number;
  b?: number;
}

interface LASFile {
  filename: string;
  header: LASHeader;
  points: LASPoint[];
  fileSize: number;
  loadedAt: Date;
}

// ワーカーのメッセージハンドラ
self.onmessage = async (event) => {
  try {
    const { arrayBuffer, filename } = event.data;
    console.log('Worker received file:', filename, 'Size:', arrayBuffer.byteLength);
    await processLASFile(arrayBuffer, filename);
  } catch (error) {
    console.error('Worker error:', error);
    self.postMessage({
      type: 'error',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

/**
 * LASファイルを処理
 */
async function processLASFile(arrayBuffer: ArrayBuffer, filename: string): Promise<void> {
  console.log('Processing LAS file:', filename);
  
  // 進捗通知
  const notifyProgress = (stage: string, loaded: number, total: number) => {
    self.postMessage({
      type: 'progress',
      data: {
        filename: filename,
        loaded,
        total,
        percentage: Math.round((loaded / total) * 100),
        stage
      }
    });
  };

  notifyProgress('reading', 0, arrayBuffer.byteLength);

  const dataView = new DataView(arrayBuffer);

  notifyProgress('parsing', 0.1 * arrayBuffer.byteLength, arrayBuffer.byteLength);

  // ヘッダー解析
  const header = parseHeader(dataView);

  notifyProgress('processing', 0.3 * arrayBuffer.byteLength, arrayBuffer.byteLength);

  // 点群データ解析
  const points = parsePoints(dataView, header, (progress) => {
    notifyProgress('processing', 0.3 * arrayBuffer.byteLength + progress * 0.7 * arrayBuffer.byteLength, arrayBuffer.byteLength);
  });

  // 結果を返す
  const lasFile: LASFile = {
    filename: filename,
    header,
    points,
    fileSize: arrayBuffer.byteLength,
    loadedAt: new Date()
  };

  console.log('LAS processing completed:', filename, 'Points:', points.length);

  notifyProgress('complete', arrayBuffer.byteLength, arrayBuffer.byteLength);

  self.postMessage({
    type: 'complete',
    data: lasFile
  });
}

/**
 * LASヘッダーを解析
 */
function parseHeader(dataView: DataView): LASHeader {
  // ファイル署名チェック
  const signature = new TextDecoder().decode(dataView.buffer.slice(0, 4));
  if (signature !== 'LASF') {
    throw new Error(`Invalid LAS file: missing LASF signature, got: ${signature}`);
  }

  return {
    fileSignature: signature,
    versionMajor: dataView.getUint8(24),
    versionMinor: dataView.getUint8(25),
    numberOfPointRecords: dataView.getUint32(107, true),
    offsetToPointData: dataView.getUint32(96, true),
    pointDataRecordLength: dataView.getUint16(105, true),
    pointDataFormat: dataView.getUint8(104),
    xScaleFactor: dataView.getFloat64(131, true),
    yScaleFactor: dataView.getFloat64(139, true),
    zScaleFactor: dataView.getFloat64(147, true),
    xOffset: dataView.getFloat64(155, true),
    yOffset: dataView.getFloat64(163, true),
    zOffset: dataView.getFloat64(171, true),
    minX: dataView.getFloat64(179, true),
    maxX: dataView.getFloat64(187, true),
    minY: dataView.getFloat64(195, true),
    maxY: dataView.getFloat64(203, true),
    minZ: dataView.getFloat64(211, true),
    maxZ: dataView.getFloat64(219, true),
    fileCreationYear: dataView.getUint16(20, true),
    systemIdentifier: new TextDecoder().decode(dataView.buffer.slice(26, 58)).replace(/\0/g, '').trim()
  };
}

/**
 * 点群データを解析
 */
function parsePoints(dataView: DataView, header: LASHeader, onProgress: (progress: number) => void): LASPoint[] {
  const points: LASPoint[] = [];
  const { numberOfPointRecords, offsetToPointData, pointDataRecordLength } = header;
  
  console.log('Parsing points:', numberOfPointRecords, 'offset:', offsetToPointData, 'recordLength:', pointDataRecordLength);
  
  // サンプリング率（大容量ファイル対応）
  const maxPoints = 1000000; // 最大100万点
  const samplingRate = numberOfPointRecords > maxPoints ? 
    Math.ceil(numberOfPointRecords / maxPoints) : 1;

  let offset = offsetToPointData;
  // const totalPoints = Math.ceil(numberOfPointRecords / samplingRate);
  
  // 改善されたサンプリングロジック
  if (samplingRate === 1) {
    // サンプリングなし：すべての点を読み込み
    for (let i = 0; i < numberOfPointRecords; i++) {
      if (offset + pointDataRecordLength > dataView.byteLength) {
        console.warn('Reached end of file while parsing points');
        break;
      }

      const point = parsePoint(dataView, offset, header);
      points.push(point);

      if (points.length % 10000 === 0) {
        onProgress(i / numberOfPointRecords);
      }

      offset += pointDataRecordLength;
    }
  } else {
    // サンプリングあり：等間隔で点を選択
    for (let i = 0; i < numberOfPointRecords; i += samplingRate) {
      const currentOffset = offsetToPointData + (i * pointDataRecordLength);
      
      if (currentOffset + pointDataRecordLength > dataView.byteLength) {
        console.warn('Reached end of file while parsing points');
        break;
      }

      const point = parsePoint(dataView, currentOffset, header);
      points.push(point);

      if (points.length % 1000 === 0) {
        onProgress(i / numberOfPointRecords);
      }
    }
  }

  console.log('Parsed', points.length, 'points with sampling rate:', samplingRate);
  return points;
}

/**
 * 単一の点を解析
 */
function parsePoint(dataView: DataView, offset: number, header: LASHeader): LASPoint {
  // 座標データ（すべてのフォーマットで共通）
  const rawX = dataView.getInt32(offset, true);
  const rawY = dataView.getInt32(offset + 4, true);
  const rawZ = dataView.getInt32(offset + 8, true);
  const intensity = dataView.getUint16(offset + 12, true);
  const classification = dataView.getUint8(offset + 15);

  // スケールとオフセットを適用
  const x = rawX * header.xScaleFactor + header.xOffset;
  const y = rawY * header.yScaleFactor + header.yOffset;
  const z = rawZ * header.zScaleFactor + header.zOffset;

  const point: LASPoint = {
    x, y, z,
    intensity,
    classification
  };

  // RGB情報（フォーマット2、3の場合）
  if (header.pointDataFormat === 2 || header.pointDataFormat === 3) {
    if (offset + 26 <= dataView.byteLength) {
      point.r = dataView.getUint16(offset + 20, true);
      point.g = dataView.getUint16(offset + 22, true);
      point.b = dataView.getUint16(offset + 24, true);
    }
  }

  return point;
}