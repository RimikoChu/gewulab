// 网站统计（百度统计）。访问量由页面里的统计脚本自己记；这里补记几个动作：换课、自动演示、做完一课、下载离线包。
// 统计脚本只在线上站点里有（发布时设了 GEWU_BAIDU_ID 才会加进页面，见 vite.config.ts）；
// 本地开发、离线包、别人复刻的站点里没有 _hmt，这里的函数什么也不做。

declare global { interface Window { _hmt?: unknown[][] } }

/** 记一个动作。百度统计后台“事件分析”里按 类别 → 操作 → 标签 三级查看 */
export function track(category: string, action: string, label?: string) {
  if (typeof window === 'undefined' || !Array.isArray(window._hmt)) return
  window._hmt.push(['_trackEvent', category, action, ...(label ? [label] : [])])
}

/** 当前是哪间实验室：线上地址是 …/labs/<名字>/ */
export function labId() {
  return typeof location === 'undefined' ? '' : (location.pathname.match(/\/labs\/([^/]+)/)?.[1] ?? '')
}

// 下载离线包：首页和页脚上所有指向 .zip 的链接，点了就记一次（标签是包的文件名）
if (typeof document !== 'undefined') {
  document.addEventListener('click', e => {
    const a = (e.target as Element | null)?.closest?.('a[href$=".zip"]') as HTMLAnchorElement | null
    if (a) track('下载离线包', a.href.split('/').pop() ?? '', labId() || '首页')
  }, true)
}
