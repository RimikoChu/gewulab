// 这间实验室自己用的小状态：一个匀速走到目标的数（轮子转角、灯带长度），一段 0 → 1 的过渡。
import { useCallback, useEffect, useRef, useState } from 'react'

/** 一个数匀速走到目标：go(目标, 每秒走多少, 到了以后做什么)；jump 直接跳到某个值（重做本课用） */
export function useMotion(init: number) {
  const [v, setV] = useState(init), [busy, setBusy] = useState(false)
  const cur = useRef(init), raf = useRef(0), then = useRef<(() => void) | null>(null)
  const stop = () => { cancelAnimationFrame(raf.current); raf.current = 0 }
  useEffect(() => stop, [])
  const go = useCallback((to: number, speed: number, onEnd?: () => void) => {
    stop(); then.current = onEnd ?? null
    if (Math.abs(to - cur.current) < 1e-9) { cur.current = to; setV(to); setBusy(false); onEnd?.(); return }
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

/** run 每换一个非 0 的值，就从 0 走到 1，用 dur 秒；run 为 0 时是 0 */
export function useRamp(run: number, dur: number) {
  const [p, setP] = useState(0), raf = useRef(0)
  useEffect(() => {
    cancelAnimationFrame(raf.current)
    if (!run) { setP(0); return }
    const t0 = performance.now()
    const f = (now: number) => { const v = Math.min(1, (now - t0) / 1000 / dur); setP(v); if (v < 1) raf.current = requestAnimationFrame(f) }
    setP(0); raf.current = requestAnimationFrame(f)
    return () => cancelAnimationFrame(raf.current)
  }, [run, dur])
  return p
}

/** 键盘 ↑↓（或 ←→）：每按一次调用一次 f(±1)；输入框里不响应 */
export function useArrows(f: (d: 1 | -1) => void, keys: [string, string] = ['ArrowUp', 'ArrowDown']) {
  const ref = useRef(f); ref.current = f
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      if (e.key === keys[0]) { e.preventDefault(); ref.current(1) } else if (e.key === keys[1]) { e.preventDefault(); ref.current(-1) }
    }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  }, [keys[0], keys[1]])   // eslint-disable-line react-hooks/exhaustive-deps
}
