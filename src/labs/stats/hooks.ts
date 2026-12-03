// 这间实验室自己用的小状态：一个匀速走到目标的数（落件、抽样、分拣的进度），键盘方向键。
import { useCallback, useEffect, useRef, useState } from 'react'

/** 一个数匀速走到目标：go(目标, 每秒走多少, 到了以后做什么)；jump 直接跳到某个值（换情形、重做本课用） */
export function useMotion(init: number) {
  const [v, setV] = useState(init), [busy, setBusy] = useState(false)
  const cur = useRef(init), raf = useRef(0), then = useRef<(() => void) | null>(null)
  const stop = () => { cancelAnimationFrame(raf.current); raf.current = 0 }
  useEffect(() => stop, [])
  const go = useCallback((to: number, speed: number, onEnd?: () => void) => {
    stop(); then.current = onEnd ?? null
    if (Math.abs(to - cur.current) < 1e-9) { cur.current = to; setV(to); setBusy(false); then.current = null; onEnd?.(); return }
    setBusy(true)
    let last = performance.now()
    const f = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now
      const d = to - cur.current
      cur.current = Math.abs(d) <= speed * dt ? to : cur.current + Math.sign(d) * speed * dt
      setV(cur.current)
      if (cur.current !== to) { raf.current = requestAnimationFrame(f); return }
      raf.current = 0; setBusy(false)
      const g = then.current; then.current = null; g?.()
    }
    raf.current = requestAnimationFrame(f)
  }, [])
  const jump = useCallback((to: number) => { stop(); then.current = null; cur.current = to; setV(to); setBusy(false) }, [])
  return { v, busy, go, jump }
}

/** 键盘方向键：keys 里每个键按一次调用一次 f(键名)；输入框里不响应 */
export function useKeys(keys: string[], f: (k: string) => void) {
  const ref = useRef(f); ref.current = f
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      if (keys.includes(e.key)) { e.preventDefault(); ref.current(e.key) }
    }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  }, [keys.join()])   // eslint-disable-line react-hooks/exhaustive-deps
}
