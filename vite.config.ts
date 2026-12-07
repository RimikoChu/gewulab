import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// 每间实验室一个入口页：labs/<名字>/index.html。新建实验室不用改这个文件
const labs = Object.fromEntries(fs.readdirSync(path.resolve(__dirname, 'labs')).filter(d => fs.existsSync(path.resolve(__dirname, 'labs', d, 'index.html'))).map(d => [d, path.resolve(__dirname, 'labs', d, 'index.html')]))

// 站点放在哪个路径下：自己的域名是 '/'；GitHub Pages 的免费网址是 '/gewulab/'。部署时用环境变量 GEWU_BASE 指定
const base = process.env.GEWU_BASE || '/'
/** 代码里素材都写成 '/assets/…'。站点不在根目录时，把它们换成带前缀的地址 */
const assetBase = {
  name: 'gewu-asset-base',
  transform(code: string, id: string) {
    if (base === '/' || !/\/src\/.*\.(ts|tsx)$/.test(id.split('?')[0]) || !code.includes('/assets/')) return null
    return code.replace(/(['"`])\/assets\//g, `$1${base}assets/`)
  },
}

// 网站统计（百度统计）：只有发布线上站点时设了 GEWU_BAIDU_ID（仓库变量，见 .github/workflows/pages.yml）才把统计脚本加进每个页面。
// 本地开发、离线包、别人复刻的站点都没有这个变量，页面里就没有统计。动作统计见 src/lib/stats.ts
const baiduId = process.env.GEWU_BAIDU_ID?.trim() || ''
if (baiduId && !/^[0-9a-f]{32}$/.test(baiduId)) throw new Error('GEWU_BAIDU_ID 应该是 32 位十六进制，是百度统计代码里 hm.js? 后面那一串')
const baiduStats = {
  name: 'gewu-baidu-stats',
  transformIndexHtml: () => baiduId ? [
    { tag: 'script', injectTo: 'head' as const, children: 'var _hmt = _hmt || [];' },
    { tag: 'script', injectTo: 'head' as const, attrs: { async: true, src: `https://hm.baidu.com/hm.js?${baiduId}` } },
  ] : [],
}

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), assetBase, baiduStats],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  build: { rollupOptions: { input: { main: path.resolve(__dirname, 'index.html'), ...labs } } },
})
