import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import '@/lib/stats'   // 统计下载离线包的点击

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
