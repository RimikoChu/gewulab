// 酶和细胞呼吸 · 各课共用的小工具：向量类型、插值、可重复的随机数、分段生成大网格、一段定时的过程、条件满足一会儿后成立。
import { useEffect, useRef, useState } from 'react'

export type V3 = [number, number, number]
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** 平滑的 0→1 */
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
/** 先慢后快再慢 */
export const ease = (t: number) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 }
/** 可重复的伪随机数 */
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }

// ---------- 分段生成：一次只做一样，免得进页面卡住 ----------
const made = new Map<string, unknown>(), queue: { key: string; make: () => unknown; done: Set<() => void> }[] = []
let pumping = false
function pump() {
  const t0 = performance.now()
  while (queue.length && performance.now() - t0 < 10) { const j = queue.shift()!; made.set(j.key, j.make()); j.done.forEach(f => f()) }
  if (queue.length) setTimeout(pump, 16); else pumping = false
}
/** 大的网格、贴图排队生成：还没做好时返回 null，做好了通知用到它的组件重画 */
export function useLazy<T>(key: string, make: () => T): T | null {
  const [, bump] = useState(0)
  useEffect(() => {
    if (made.has(key)) return
    const f = () => bump(n => n + 1)
    let j = queue.find(q => q.key === key); if (!j) { j = { key, make, done: new Set() }; queue.push(j) }
    j.done.add(f)
    if (!pumping) { pumping = true; setTimeout(pump, 30) }
    return () => { j!.done.delete(f) }
  }, [key])   // eslint-disable-line react-hooks/exhaustive-deps
  return (made.get(key) as T) ?? null
}

/** 一段持续 ms 毫秒的过程：start() 开始，p.current 从 0 走到 1；结束时调 onEnd。busy 表示正在进行 */
export function useRun(ms: number, onEnd?: () => void) {
  const p = useRef(0), [busy, setBusy] = useState(false), raf = useRef(0), end = useRef(onEnd); end.current = onEnd
  const start = (dur = ms) => {
    cancelAnimationFrame(raf.current); p.current = 0; setBusy(true)
    const t0 = performance.now()
    const f = (now: number) => { p.current = Math.min(1, (now - t0) / dur); if (p.current < 1) raf.current = requestAnimationFrame(f); else { setBusy(false); end.current?.() } }
    raf.current = requestAnimationFrame(f)
  }
  const stop = (to = 0) => { cancelAnimationFrame(raf.current); p.current = to; setBusy(false) }
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  return { p, busy, start, stop }
}
/** 动画进行时让界面每隔一会儿重画一次（读数跟着进度走） */
export function useTick(run: boolean, ms = 80) {
  const [, tick] = useState(0)
  useEffect(() => { if (!run) return; const t = setInterval(() => tick(n => n + 1), ms); return () => clearInterval(t) }, [run, ms])
}
/** 一个朝目标值慢慢走的数（指数跟随），给三维画面在 useFrame 里读 */
export function follow(cur: { current: number }, to: number, dt: number, tau = 0.4) { cur.current += (to - cur.current) * (1 - Math.exp(-Math.min(dt, 1 / 30) / tau)); return cur.current }
