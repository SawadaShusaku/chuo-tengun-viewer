/**
 * CLAUDE.md対応: Phase 4 - 表示制御パネルコンポーネント
 * 
 * 点群の表示設定を制御するUI
 * 
 * 実装ノート:
 * - 点のサイズ、色モード、背景透明度の調整
 * - リアルタイムな表示反映
 * - 設定の保存と復元
 */

import React, { useState } from 'react';
import { ViewerSettings } from '../../services/PotreeService';

interface ControlsProps {
  settings: ViewerSettings;
  onSettingsChange: (settings: ViewerSettings) => void;
  isLoading: boolean;
  onResetView: () => void;
  onGroundAlign?: () => void;
}

export const Controls: React.FC<ControlsProps> = ({
  settings,
  onSettingsChange,
  isLoading,
  onResetView,
  onGroundAlign
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  // 設定変更ハンドラー
  const handlePointSizeChange = (size: number) => {
    onSettingsChange({ ...settings, pointSize: size });
  };

  const handleColorModeChange = (colorMode: ViewerSettings['colorMode']) => {
    onSettingsChange({ ...settings, colorMode });
  };

  const handleBackgroundOpacityChange = (opacity: number) => {
    onSettingsChange({ ...settings, backgroundOpacity: opacity });
  };

  const handleBoundingBoxToggle = (showBoundingBox: boolean) => {
    onSettingsChange({ ...settings, showBoundingBox });
  };

  // 色モードの選択肢
  const colorModes = [
    { value: 'height' as const, label: '高さ', icon: '🌈' },
    { value: 'intensity' as const, label: '強度', icon: '💡' },
    { value: 'classification' as const, label: '分類', icon: '🏷️' },
    { value: 'rgb' as const, label: 'RGB', icon: '🎨' }
  ];

  return (
    <div className="las-card">
      {/* ヘッダー */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium text-gray-900">表示制御</h3>
        <div className="flex items-center space-x-2">
          {/* 地面合わせボタン */}
          {onGroundAlign && (
            <button
              onClick={onGroundAlign}
              disabled={isLoading}
              className="p-2 rounded bg-green-100 text-green-600 hover:bg-green-200 disabled:opacity-50"
              title="すべてのファイルを地面に合わせる"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </button>
          )}
          
          {/* リセットボタン */}
          <button
            onClick={onResetView}
            disabled={isLoading}
            className="p-2 rounded bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-50"
            title="ビューをリセット"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
          
          {/* 展開/折りたたみボタン */}
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-2 rounded hover:bg-gray-100"
          >
            <svg 
              className={`w-4 h-4 text-gray-400 transition-transform ${
                isExpanded ? 'transform rotate-180' : ''
              }`} 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </div>
      </div>

      {/* 基本制御（常に表示） */}
      <div className="mt-4 space-y-4">
        {/* 点サイズ調整 */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-gray-700">
              点サイズ
            </label>
            <span className="text-sm text-gray-500">
              {settings.pointSize}px
            </span>
          </div>
          <input
            type="range"
            min="0.5"
            max="5.0"
            step="0.1"
            value={settings.pointSize}
            onChange={(e) => handlePointSizeChange(parseFloat(e.target.value))}
            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
            disabled={isLoading}
          />
        </div>

        {/* 色モード選択 */}
        <div>
          <label className="text-sm font-medium text-gray-700 mb-2 block">
            色表示モード
          </label>
          <div className="grid grid-cols-2 gap-2">
            {colorModes.map((mode) => (
              <button
                key={mode.value}
                onClick={() => handleColorModeChange(mode.value)}
                disabled={isLoading}
                className={`
                  p-3 rounded-lg border text-sm font-medium transition-colors
                  ${settings.colorMode === mode.value
                    ? 'border-las-primary bg-blue-50 text-las-primary'
                    : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                  }
                  disabled:opacity-50 disabled:cursor-not-allowed
                `}
              >
                <div className="flex items-center justify-center space-x-2">
                  <span>{mode.icon}</span>
                  <span>{mode.label}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 詳細制御（展開時のみ表示） */}
      {isExpanded && (
        <div className="mt-6 pt-6 border-t border-gray-200 space-y-4">
          {/* 背景透明度 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700">
                背景透明度
              </label>
              <span className="text-sm text-gray-500">
                {Math.round(settings.backgroundOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={settings.backgroundOpacity}
              onChange={(e) => handleBackgroundOpacityChange(parseFloat(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
              disabled={isLoading}
            />
          </div>

          {/* バウンディングボックス表示 */}
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-700">
              境界ボックス表示
            </label>
            <button
              onClick={() => handleBoundingBoxToggle(!settings.showBoundingBox)}
              disabled={isLoading}
              className={`
                relative inline-flex h-6 w-11 items-center rounded-full transition-colors
                ${settings.showBoundingBox 
                  ? 'bg-las-primary' 
                  : 'bg-gray-200'
                }
                disabled:opacity-50 disabled:cursor-not-allowed
              `}
            >
              <span
                className={`
                  inline-block h-4 w-4 transform rounded-full bg-white transition-transform
                  ${settings.showBoundingBox ? 'translate-x-6' : 'translate-x-1'}
                `}
              />
            </button>
          </div>

          {/* プリセット */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">
              表示プリセット
            </label>
            <div className="space-y-2">
              <button
                onClick={() => onSettingsChange({
                  pointSize: 0.5,
                  colorMode: 'height',
                  backgroundOpacity: 1.0,
                  showBoundingBox: false
                })}
                disabled={isLoading}
                className="w-full p-2 text-left text-sm bg-gray-50 hover:bg-gray-100 rounded-md disabled:opacity-50"
              >
                🏔️ 地形表示（標準）
              </button>
              <button
                onClick={() => onSettingsChange({
                  pointSize: 0.5,
                  colorMode: 'classification',
                  backgroundOpacity: 0.8,
                  showBoundingBox: true
                })}
                disabled={isLoading}
                className="w-full p-2 text-left text-sm bg-gray-50 hover:bg-gray-100 rounded-md disabled:opacity-50"
              >
                🏢 建物解析
              </button>
              <button
                onClick={() => onSettingsChange({
                  pointSize: 1.0,
                  colorMode: 'intensity',
                  backgroundOpacity: 0.5,
                  showBoundingBox: false
                })}
                disabled={isLoading}
                className="w-full p-2 text-left text-sm bg-gray-50 hover:bg-gray-100 rounded-md disabled:opacity-50"
              >
                💡 強度解析
              </button>
            </div>
          </div>

          {/* 統計情報 */}
          <div className="bg-gray-50 rounded-md p-3">
            <h5 className="text-sm font-medium text-gray-900 mb-2">表示情報</h5>
            <div className="space-y-1 text-xs text-gray-600">
              <div className="flex justify-between">
                <span>現在の色モード:</span>
                <span className="font-medium">
                  {colorModes.find(m => m.value === settings.colorMode)?.label}
                </span>
              </div>
              <div className="flex justify-between">
                <span>点サイズ:</span>
                <span className="font-medium">{settings.pointSize}px</span>
              </div>
              <div className="flex justify-between">
                <span>背景透明度:</span>
                <span className="font-medium">
                  {Math.round(settings.backgroundOpacity * 100)}%
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};