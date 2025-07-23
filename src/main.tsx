/**
 * CLAUDE.md対応: Phase 1 - React アプリケーション エントリーポイント
 * 
 * Reactアプリの初期化とTailwind CSSの読み込み
 */

import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './styles/index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <App />
)