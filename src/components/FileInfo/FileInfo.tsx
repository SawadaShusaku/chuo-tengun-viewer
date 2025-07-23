/**
 * CLAUDE.md対応: Phase 4 - ファイル情報表示コンポーネント
 * 
 * 読み込まれたLASファイルの詳細情報を表示
 * 
 * 実装ノート:
 * - ファイルごとの詳細情報とプログレス表示
 * - 折りたたみ可能なアコーディオンレイアウト
 * - ファイルの表示/非表示制御
 */

import React, { useState } from 'react';
import { ManagedLASFile } from '../../services/FileManager';
import { formatFileSize } from '../../utils/fileValidation';

interface FileInfoProps {
  files: ManagedLASFile[];
  onToggleVisibility: (fileId: string) => void;
  onRemoveFile: (fileId: string) => void;
}

export const FileInfo: React.FC<FileInfoProps> = ({
  files,
  onToggleVisibility,
  onRemoveFile
}) => {
  const [expandedFiles, setExpandedFiles] = useState<Set<string>>(new Set());

  const toggleExpanded = (fileId: string) => {
    const newExpanded = new Set(expandedFiles);
    if (newExpanded.has(fileId)) {
      newExpanded.delete(fileId);
    } else {
      newExpanded.add(fileId);
    }
    setExpandedFiles(newExpanded);
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('ja-JP', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  const getProgressColor = (stage: string) => {
    switch (stage) {
      case 'complete': return 'bg-green-500';
      case 'processing': return 'bg-blue-500';
      case 'error': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  if (files.length === 0) {
    return (
      <div className="las-card text-center py-8">
        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
        <p className="text-gray-500">読み込まれたファイルはありません</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium text-gray-900">
          読み込みファイル ({files.length})
        </h3>
        <div className="text-sm text-gray-500">
          総点数: {files.reduce((sum, file) => sum + file.points.length, 0).toLocaleString()}
        </div>
      </div>

      <div className="space-y-3">
        {files.map((file) => {
          const isExpanded = expandedFiles.has(file.id);
          const progress = file.loadProgress;
          
          return (
            <div key={file.id} className="las-card">
              {/* ファイルヘッダー */}
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3 flex-1">
                  <button
                    onClick={() => toggleExpanded(file.id)}
                    className="flex-shrink-0 p-1 hover:bg-gray-100 rounded"
                  >
                    <svg 
                      className={`w-4 h-4 text-gray-400 transition-transform ${
                        isExpanded ? 'transform rotate-90' : ''
                      }`} 
                      fill="none" 
                      stroke="currentColor" 
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>

                  <div className="flex-1">
                    <h4 className="text-sm font-medium text-gray-900 truncate">
                      {file.filename}
                    </h4>
                    <div className="flex items-center space-x-4 mt-1">
                      <span className="text-xs text-gray-500">
                        {file.points.length.toLocaleString()} 点
                      </span>
                      <span className="text-xs text-gray-500">
                        {formatFileSize(file.fileSize)}
                      </span>
                      {progress.stage !== 'complete' && (
                        <span className="text-xs text-gray-500">
                          {progress.percentage}%
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  {/* 表示/非表示切替 */}
                  <button
                    onClick={() => onToggleVisibility(file.id)}
                    className={`p-2 rounded ${
                      file.isVisible 
                        ? 'bg-green-100 text-green-600 hover:bg-green-200' 
                        : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
                    }`}
                    title={file.isVisible ? '非表示にする' : '表示する'}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path 
                        strokeLinecap="round" 
                        strokeLinejoin="round" 
                        strokeWidth={2} 
                        d={file.isVisible 
                          ? "M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                          : "M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L8.464 8.464m1.414 1.414l.707-.707m4.242 4.242l.707-.707M19.071 19.071L4.929 4.929"
                        } 
                      />
                    </svg>
                  </button>

                  {/* 削除ボタン */}
                  <button
                    onClick={() => onRemoveFile(file.id)}
                    className="p-2 rounded bg-red-100 text-red-600 hover:bg-red-200"
                    title="ファイルを削除"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* プログレスバー */}
              {progress.stage !== 'complete' && (
                <div className="mt-3">
                  <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                    <span>{progress.stage}</span>
                    <span>{progress.percentage}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full transition-all duration-300 ${getProgressColor(progress.stage)}`}
                      style={{ width: `${progress.percentage}%` }}
                    />
                  </div>
                </div>
              )}

              {/* 詳細情報（展開時） */}
              {isExpanded && (
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <h5 className="font-medium text-gray-900 mb-2">ファイル情報</h5>
                      <dl className="space-y-1">
                        <div className="flex justify-between">
                          <dt className="text-gray-500">バージョン:</dt>
                          <dd className="text-gray-900">
                            {file.header.versionMajor}.{file.header.versionMinor}
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-gray-500">作成年:</dt>
                          <dd className="text-gray-900">{file.header.fileCreationYear}</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-gray-500">読み込み日時:</dt>
                          <dd className="text-gray-900">{formatDate(file.loadedAt)}</dd>
                        </div>
                      </dl>
                    </div>

                    <div>
                      <h5 className="font-medium text-gray-900 mb-2">座標範囲</h5>
                      <dl className="space-y-1">
                        <div className="flex justify-between">
                          <dt className="text-gray-500">X:</dt>
                          <dd className="text-gray-900 font-mono text-xs">
                            {file.header.minX.toFixed(2)} ～ {file.header.maxX.toFixed(2)}
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-gray-500">Y:</dt>
                          <dd className="text-gray-900 font-mono text-xs">
                            {file.header.minY.toFixed(2)} ～ {file.header.maxY.toFixed(2)}
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-gray-500">Z:</dt>
                          <dd className="text-gray-900 font-mono text-xs">
                            {file.header.minZ.toFixed(2)} ～ {file.header.maxZ.toFixed(2)}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </div>

                  {file.header.systemIdentifier && (
                    <div className="mt-4">
                      <h5 className="font-medium text-gray-900 mb-1">システム情報</h5>
                      <p className="text-xs text-gray-600 bg-gray-50 p-2 rounded">
                        {file.header.systemIdentifier}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};