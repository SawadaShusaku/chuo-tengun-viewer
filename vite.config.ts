/**
 * CLAUDE.md対応: Phase 1 - Vite設定
 * 
 * React + TypeScript開発環境の設定
 * Potree統合のためのアセット処理設定を含む
 */

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    host: true
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          three: ['three']
        }
      }
    }
  },
  // Potreeライブラリとサンプルファイルのアセット処理
  assetsInclude: ['**/*.las', 'potree/**/*']
})