/**
 * CLAUDE.md対応: Phase 2 - ファイル検証ユーティリティ
 * 
 * LASファイルの妥当性チェックとファイル形式の検証
 * 
 * 実装ノート:
 * - ファイル拡張子とMIMEタイプの確認
 * - ファイルサイズの制限チェック
 * - LASファイル署名の検証
 */

/**
 * LASファイルかどうかを検証
 * @param file - 検証するファイル
 * @returns Promise<boolean>
 */
export async function isValidLASFile(file: File): Promise<boolean> {
  // 拡張子チェック
  if (!file.name.toLowerCase().endsWith('.las')) {
    return false;
  }

  // ファイルサイズチェック（最小375バイト = ヘッダーサイズ）
  if (file.size < 375) {
    return false;
  }

  try {
    // LAS署名チェック
    const headerBuffer = await file.slice(0, 4).arrayBuffer();
    const signature = new TextDecoder().decode(headerBuffer);
    return signature === 'LASF';
  } catch {
    return false;
  }
}

/**
 * ファイルサイズを人間が読みやすい形式に変換
 * @param bytes - バイト数
 * @returns フォーマットされた文字列
 */
export function formatFileSize(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }

  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

/**
 * 複数ファイルの検証
 * @param files - 検証するファイルリスト
 * @returns Promise<{valid: File[], invalid: File[]}>
 */
export async function validateFiles(files: FileList | File[]): Promise<{
  valid: File[];
  invalid: File[];
}> {
  const fileArray = Array.from(files);
  const results = await Promise.all(
    fileArray.map(async (file) => ({
      file,
      isValid: await isValidLASFile(file)
    }))
  );

  return {
    valid: results.filter(r => r.isValid).map(r => r.file),
    invalid: results.filter(r => !r.isValid).map(r => r.file)
  };
}

/**
 * ドラッグ&ドロップイベントからファイルを抽出
 * @param event - ドロップイベント
 * @returns File[]
 */
export function extractFilesFromDrop(event: React.DragEvent): File[] {
  const files: File[] = [];
  
  if (event.dataTransfer?.items) {
    // DataTransferItemList を使用
    Array.from(event.dataTransfer.items).forEach((item) => {
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    });
  } else if (event.dataTransfer?.files) {
    // FileList を使用
    files.push(...Array.from(event.dataTransfer.files));
  }
  
  return files;
}

/**
 * ファイル読み込みエラーの種類を判定
 * @param error - エラーオブジェクト
 * @returns エラータイプ
 */
export function getFileErrorType(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('LASF signature')) {
      return 'invalid_format';
    }
    if (error.message.includes('size')) {
      return 'file_too_large';
    }
    if (error.message.includes('memory')) {
      return 'insufficient_memory';
    }
  }
  return 'unknown_error';
}

/**
 * エラータイプに応じたユーザー向けメッセージを取得
 * @param errorType - エラータイプ
 * @returns ユーザー向けメッセージ
 */
export function getErrorMessage(errorType: string): string {
  const messages: Record<string, string> = {
    invalid_format: 'このファイルは有効なLASファイルではありません。',
    file_too_large: 'ファイルサイズが大きすぎます。',
    insufficient_memory: 'メモリが不足しています。ファイルサイズを小さくしてください。',
    unknown_error: 'ファイルの読み込み中にエラーが発生しました。'
  };
  
  return messages[errorType] || messages.unknown_error;
}