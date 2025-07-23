/**
 * CLAUDE.md対応: Phase 4 - ファイルローダーコンポーネント
 * 
 * LASファイルの選択とドラッグ&ドロップアップロード機能
 * 
 * 実装ノート:
 * - ドラッグ&ドロップとファイル選択の両方をサポート
 * - ファイル検証と進捗表示
 * - 複数ファイル同時アップロード対応
 */

import React, { useState, useRef, ChangeEvent } from 'react';
import { validateFiles, extractFilesFromDrop } from '../../utils/fileValidation';

interface FileLoaderProps {
  onFilesSelected: (files: File[]) => void;
  isLoading: boolean;
  maxFiles?: number;
}

export const FileLoader: React.FC<FileLoaderProps> = ({
  onFilesSelected,
  isLoading,
  maxFiles = 10
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelection = async (files: File[]) => {
    if (files.length === 0) return;
    
    // 既に処理中の場合はスキップ
    if (isProcessing) {
      console.log('File selection already in progress, skipping...');
      return;
    }
    
    setIsProcessing(true);
    console.log('Starting file selection process for', files.length, 'files');

    try {
      // ファイル数制限チェック
      if (files.length > maxFiles) {
        setValidationErrors([`最大 ${maxFiles} ファイルまで選択可能です。`]);
        return;
      }

      // ファイル検証
      const { valid, invalid } = await validateFiles(files);
      
      const errors: string[] = [];
      if (invalid.length > 0) {
        errors.push(`無効なファイル: ${invalid.map(f => f.name).join(', ')}`);
      }

      setValidationErrors(errors);

      if (valid.length > 0) {
        console.log('Calling onFilesSelected with', valid.length, 'valid files');
        onFilesSelected(valid);
      }
    } finally {
      // 少し遅延してフラグをリセット（連続クリック防止）
      setTimeout(() => {
        setIsProcessing(false);
        console.log('File selection process completed');
      }, 500);
    }
  };

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);

    const files = extractFilesFromDrop(event);
    await handleFileSelection(files);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
  };

  const handleFileInputChange = async (event: ChangeEvent<HTMLInputElement>) => {
    console.log('File input changed:', event.target.files?.length || 0, 'files');
    
    const files = Array.from(event.target.files || []);
    
    if (files.length === 0) {
      console.log('No files selected');
      return;
    }
    
    // ファイル入力を先にリセット（重複防止）
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    
    await handleFileSelection(files);
  };

  const openFileDialog = (event?: React.MouseEvent) => {
    // イベントの伝播を防止（二重実行を防ぐ）
    if (event) {
      event.stopPropagation();
    }
    console.log('Opening file dialog...');
    fileInputRef.current?.click();
  };

  return (
    <div className="space-y-4">
      {/* ドラッグ&ドロップエリア */}
      <div
        className={`
          border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer
          ${isDragOver 
            ? 'border-las-primary bg-blue-50' 
            : 'border-gray-300 hover:border-gray-400'
          }
          ${isLoading || isProcessing ? 'opacity-50 pointer-events-none' : ''}
        `}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => openFileDialog()}
      >
        <div className="space-y-3">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto">
            <svg 
              className="w-8 h-8 text-gray-400" 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path 
                strokeLinecap="round" 
                strokeLinejoin="round" 
                strokeWidth={2} 
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" 
              />
            </svg>
          </div>
          
          <div>
            <p className="text-lg font-medium text-gray-900">
              LASファイルを選択またはドラッグ&ドロップ
            </p>
            <p className="text-sm text-gray-500 mt-1">
              .las ファイル、最大 {maxFiles} ファイル
            </p>
          </div>

          {!isLoading && !isProcessing && (
            <button 
              type="button"
              className="las-button"
              onClick={(e) => openFileDialog(e)}
            >
              ファイルを選択
            </button>
          )}

          {(isLoading || isProcessing) && (
            <div className="flex items-center justify-center space-x-2">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-las-primary"></div>
              <span className="text-sm text-gray-600">読み込み中...</span>
            </div>
          )}
        </div>
      </div>

      {/* 隠しファイル入力 */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".las"
        multiple
        className="hidden"
        onChange={handleFileInputChange}
      />

      {/* エラー表示 */}
      {validationErrors.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">
                ファイル選択エラー
              </h3>
              <div className="mt-2">
                <ul className="text-sm text-red-700 space-y-1">
                  {validationErrors.map((error, index) => (
                    <li key={index}>• {error}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 使用方法 */}
      <div className="bg-gray-50 rounded-md p-4">
        <h4 className="text-sm font-medium text-gray-900 mb-2">対応ファイル形式</h4>
        <ul className="text-sm text-gray-600 space-y-1">
          <li>• LAS形式 (.las)</li>
          <li>• バージョン 1.2 以降</li>
          <li>• 最大ファイルサイズ: 制限なし</li>
          <li>• 複数ファイル同時選択可能</li>
        </ul>
      </div>
    </div>
  );
};