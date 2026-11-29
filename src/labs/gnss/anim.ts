// 有过程的动作：一段从 0 走到 1 的进度（信号在路上、圆一圈圈扩开、钟慢慢对准）。
import { useCallback, useEffect, useRef, useState } from 'react'

/** run(秒数) 开始一段进度；p 从 0 匀速走到 1；走完 done 变真。reset 回到 0 */
export function useRun() {
  const [p, setP] = useState(0)
  const [busy, setBusy] = useState(false)
  const raf = useRef(0)
  const run = useCallback((sec: number, from = 0) => {
    cancelAnimationFrame(raf.current)
    const t0 = performance.now() - from * sec * 1000
    setBusy(true); setP(from)
    const frame = (now: number) => {
      const k = Math.min(1, (now - t0) / (sec * 1000))
      setP(k)
      if (k < 1) raf.current = requestAnimationFrame(frame); else setBusy(false)
    }
    raf.current = requestAnimationFrame(frame)
  }, [])
  const reset = useCallback((to = 0) => { cancelAnimationFrame(raf.current); setP(to); setBusy(false) }, [])
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  return { p, busy, run, reset, done: p >= 1 && !busy }
}

/** 先慢后快再慢 */
export const ease = (t: number) => t < 0.5 ? 4 * t ** 3 : 1 - Math.pow(-2 * t + 2, 3) / 2
