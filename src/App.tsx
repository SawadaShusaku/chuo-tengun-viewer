/**
 * CLAUDE.md対応: Phase 4-5 - メインアプリケーションコンポーネント
 * 
 * LAS Point Cloud Viewerの完全実装
 * FileManager、UI コンポーネント、PotreeService を統合
 * 
 * 実装ノート:
 * - 複数LASファイルの管理と表示
 * - リアルタイム表示制御
 * - レスポンシブレイアウト
 */

import { useState, useEffect, useRef } from 'react';
import { FileLoader } from './components/FileLoader/FileLoader';
import { FileInfo } from './components/FileInfo/FileInfo';
import { Controls } from './components/Controls/Controls';
import { FileManager, ManagedLASFile } from './services/FileManager';
import { PotreeService, ViewerSettings } from './services/PotreeService';
import { FileLoadProgress } from './types/las';

function App() {
  // State管理
  const [files, setFiles] = useState<ManagedLASFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState<Map<string, FileLoadProgress>>(new Map());
  const [viewerSettings, setViewerSettings] = useState<ViewerSettings>({
    pointSize: 0.5,
    colorMode: 'height',
    backgroundOpacity: 1.0,
    showBoundingBox: false
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  
  // Services
  const fileManagerRef = useRef<FileManager>(new FileManager());
  const potreeServiceRef = useRef<PotreeService | null>(null);
  const viewerContainerRef = useRef<HTMLDivElement>(null);

  // FileManagerとPotreeServiceの初期化
  useEffect(() => {
    const initializeViewer = () => {
      if (viewerContainerRef.current && !potreeServiceRef.current) {
        potreeServiceRef.current = new PotreeService(viewerContainerRef.current);
        fileManagerRef.current.setPotreeService(potreeServiceRef.current);
      }
    };

    initializeViewer();

    return () => {
      if (potreeServiceRef.current) {
        potreeServiceRef.current.dispose();
      }
      fileManagerRef.current.dispose();
    };
  }, []);

  // ファイル選択ハンドラー
  const handleFilesSelected = async (selectedFiles: File[]) => {
    console.log('handleFilesSelected called with:', selectedFiles.length, 'files');
    
    // 既に読み込み中のファイルがある場合はスキップ
    if (loadingFiles.size > 0) {
      console.log('Files already loading, skipping...');
      return;
    }
    
    // 重複ファイルをフィルタリング
    const existingNames = new Set(files.map(f => f.filename));
    const newFiles = selectedFiles.filter(file => !existingNames.has(file.name));
    
    if (newFiles.length === 0) {
      console.log('No new files to load');
      return;
    }
    
    console.log('Loading', newFiles.length, 'new files');
    
    await fileManagerRef.current.loadFiles(
      newFiles,
      (fileId, progress) => {
        setLoadingFiles(prev => new Map(prev.set(fileId, progress)));
      },
      (fileId, managedFile) => {
        console.log('File loaded successfully:', managedFile.filename);
        setFiles(prev => [...prev, managedFile]);
        setLoadingFiles(prev => {
          const newMap = new Map(prev);
          newMap.delete(fileId);
          return newMap;
        });
      },
      (fileId, error) => {
        console.error(`File loading error for ${fileId}:`, error);
        setLoadingFiles(prev => {
          const newMap = new Map(prev);
          newMap.delete(fileId);
          return newMap;
        });
      }
    );
  };

  // ファイル表示/非表示切替
  const handleToggleVisibility = (fileId: string) => {
    fileManagerRef.current.toggleFileVisibility(fileId);
    setFiles(prev => prev.map(file => 
      file.id === fileId ? { ...file, isVisible: !file.isVisible } : file
    ));
  };

  // ファイル削除
  const handleRemoveFile = (fileId: string) => {
    fileManagerRef.current.removeFile(fileId);
    setFiles(prev => prev.filter(file => file.id !== fileId));
  };

  // 表示設定変更
  const handleSettingsChange = (newSettings: ViewerSettings) => {
    setViewerSettings(newSettings);
    if (potreeServiceRef.current) {
      potreeServiceRef.current.updateSettings(newSettings);
    }
  };

  // ビューリセット
  const handleResetView = () => {
    if (potreeServiceRef.current) {
      potreeServiceRef.current.fitCameraToScene();
    }
  };

  // 地面合わせ
  const handleGroundAlign = () => {
    if (potreeServiceRef.current) {
      potreeServiceRef.current.alignToGround();
    }
  };

  const isLoading = loadingFiles.size > 0;

  return (
    <div className="h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 flex-shrink-0">
        <div className="px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              LAS Point Cloud Viewer
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              {files.length > 0 
                ? `${files.length} ファイル読み込み済み` 
                : 'Potree-powered LAS file viewer'
              }
            </p>
          </div>
          
          {/* サイドバー切替ボタン */}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="lg:hidden p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <aside className={`
          bg-white border-r border-gray-200 flex-shrink-0 transition-all duration-300
          ${sidebarCollapsed ? 'w-0 lg:w-80' : 'w-full lg:w-80'}
          ${sidebarCollapsed ? 'overflow-hidden' : 'overflow-y-auto'}
        `}>
          <div className="p-6 space-y-6">
            {/* ファイルローダー */}
            <FileLoader
              onFilesSelected={handleFilesSelected}
              isLoading={isLoading}
              maxFiles={10}
            />

            {/* 表示制御 */}
            <Controls
              settings={viewerSettings}
              onSettingsChange={handleSettingsChange}
              isLoading={isLoading}
              onResetView={handleResetView}
              onGroundAlign={handleGroundAlign}
            />


            {/* ファイル情報 */}
            <FileInfo
              files={files}
              onToggleVisibility={handleToggleVisibility}
              onRemoveFile={handleRemoveFile}
            />

            {/* 読み込み進捗表示 */}
            {loadingFiles.size > 0 && (
              <div className="las-card">
                <h3 className="text-lg font-medium text-gray-900 mb-4">読み込み中</h3>
                <div className="space-y-3">
                  {Array.from(loadingFiles.entries()).map(([fileId, progress]) => (
                    <div key={fileId} className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-700 truncate">{progress.filename}</span>
                        <span className="text-gray-500">{progress.percentage}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-las-primary h-2 rounded-full transition-all duration-300"
                          style={{ width: `${progress.percentage}%` }}
                        />
                      </div>
                      <div className="text-xs text-gray-500">
                        {progress.stage}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* 3D Viewer */}
        <main className="flex-1 relative">
          <div 
            ref={viewerContainerRef} 
            className="w-full h-full bg-gray-900"
          />
          
          {/* オーバーレイ情報 */}
          {files.length === 0 && !isLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-900 bg-opacity-50">
              <div className="text-center text-white">
                <div className="w-16 h-16 bg-white bg-opacity-20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                </div>
                <h2 className="text-xl font-semibold mb-2">
                  LASファイルを選択してください
                </h2>
                <p className="text-gray-300 mb-4">
                  左のパネルからファイルをドラッグ&ドロップするか、選択してください
                </p>
              </div>
            </div>
          )}
          
          {/* 3D操作説明 */}
          {files.length > 0 && (
            <div className="absolute top-4 right-4 bg-black bg-opacity-70 text-white p-3 rounded-lg text-xs max-w-xs">
              <h3 className="font-semibold mb-2">🔄 3D操作方法</h3>
              <div className="space-y-1">
                <div><strong>回転:</strong> 左クリック + ドラッグ</div>
                <div><strong>ズーム:</strong> マウスホイール</div>
                <div><strong>移動:</strong> 右クリック + ドラッグ</div>
              </div>
            </div>
          )}

          {/* モバイル用サイドバー切替ボタン */}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="lg:hidden absolute bottom-4 left-4 z-10 p-3 bg-white rounded-full shadow-lg text-gray-600 hover:text-gray-900"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </main>
      </div>
    </div>
  );
}

export default App