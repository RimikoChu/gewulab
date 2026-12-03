// 物质进出细胞 · 各课共用的小工具：向量类型、插值、可重复的随机数、朝目标值匀速走的引用值、分段生成大网格、计时。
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

/**
 * 一个朝目标值匀速走的数：ref.current 每帧更新（三维画面在 useFrame 里读），at 是它停下时的值（界面用它判断到了没有）。
 * jump 为 true 时直接跳到目标（重做本课时用）
 */
export function useTween(to: number, speed: number, jump = false) {
  const ref = useRef(to)
  const [at, setAt] = useState(to)
  useEffect(() => {
    if (jump) { ref.current = to; setAt(to); return }
    let raf = 0, last = performance.now()
    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now
      const d = to - ref.current
      ref.current = Math.abs(d) <= speed * dt ? to : ref.current + Math.sign(d) * speed * dt
      if (ref.current !== to) raf = requestAnimationFrame(frame); else setAt(to)
    }
    if (ref.current !== to) raf = requestAnimationFrame(frame); else setAt(to)
    return () => cancelAnimationFrame(raf)
  }, [to, speed, jump])
  return { ref, at, done: at === to }
}

// ---------- 分段生成：一次只做一样，免得进页面卡住 ----------
const made = new Map<string, unknown>(), queue: { key: string; make: () => unknown; done: Set<() => void> }[] = []
let pumping = false
function pump() {
  const t0 = performance.now()
  while (queue.length && performance.now() - t0 < 10) { const j = queue.shift()!; made.set(j.key, j.make()); j.done.forEach(f => f()) }
  if (queue.length) setTimeout(pump, 16); else pumping = false
}
/** 大的网格排队生成：还没做好时返回 null，做好了通知用到它的组件重画 */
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

/** cond 连续成立满 ms 毫秒以后变成 true；cond 一不成立、或者 key 变了，就回到 false 重新计时 */
export function useAfter(cond: boolean, ms: number, key: string | number = 0) {
  const [ok, setOk] = useState<string | number | null>(null)
  useEffect(() => { setOk(null); if (!cond) return; const t = setTimeout(() => setOk(key), ms); return () => clearTimeout(t) }, [cond, ms, key])
  return cond && ok === key
}
/** 动画进行时让界面每隔一会儿重画一次（读数跟着 ref 走） */
export function useTick(run: boolean, ms = 80) {
  const [, tick] = useState(0)
  useEffect(() => { if (!run) return; const t = setInterval(() => tick(n => n + 1), ms); return () => clearInterval(t) }, [run, ms])
}
/** 一段持续 ms 毫秒的过程：start() 开始，p.current 从 0 走到 1；结束时 done 变真、调 onEnd */
export function useRun(ms: number, onEnd?: () => void) {
  const p = useRef(0), [busy, setBusy] = useState(false), raf = useRef(0), end = useRef(onEnd); end.current = onEnd
  const start = () => {
    cancelAnimationFrame(raf.current); p.current = 0; setBusy(true)
    const t0 = performance.now()
    const f = (now: number) => { p.current = Math.min(1, (now - t0) / ms); if (p.current < 1) raf.current = requestAnimationFrame(f); else { setBusy(false); end.current?.() } }
    raf.current = requestAnimationFrame(f)
  }
  const stop = (to = 0) => { cancelAnimationFrame(raf.current); p.current = to; setBusy(false) }
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  return { p, busy, start, stop }
}
