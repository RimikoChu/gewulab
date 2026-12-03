// 激素调节和稳态 · 各课共用的小工具：向量、插值、可重复的随机数、一条“故事时间线”（三维画面每帧读它，界面隔一会儿读一次）。
import { useCallback, useEffect, useRef, useState } from 'react'

export type V3 = [number, number, number]
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** 平滑的 0→1：x 从 a 走到 b */
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const mix = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
/** 从 a 到 b 走一条往上拱的弧线 */
export const arc = (a: V3, b: V3, t: number, lift = 1): V3 => { const p = mix(a, b, t); p[1] += Math.sin(t * Math.PI) * lift; return p }
/** 可重复的伪随机数 */
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }
/** 球面上均匀分布的 n 个方向 */
export function sphereDirs(n: number, seed = 0): V3[] {
  const out: V3[] = [], g = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y * y), a = i * g + seed; out.push([Math.cos(a) * r, y, Math.sin(a) * r]) }
  return out
}

/**
 * 故事时间线：每课的画面都写成“时间 t 的函数”。play(to) 让 t 匀速走到 to（speed 是每秒走多少），到了就停。
 * 三维画面在 useFrame 里读 ref；now 是给界面用的（每 80 ms 更新一次）；busy 表示正在走。
 */
export function useStory() {
  const ref = useRef(0), goal = useRef(0), rate = useRef(1)
  const [now, setNow] = useState(0)
  const [busy, setBusy] = useState(false)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!busy) return
    let raf = 0, last = performance.now(), shown = 0
    const frame = (t: number) => {
      const dt = Math.min(0.05, Math.max(0, t - last) / 1000); last = t
      ref.current = Math.min(goal.current, ref.current + dt * rate.current)
      if (t - shown > 80) { shown = t; setNow(ref.current) }
      if (ref.current >= goal.current) { setNow(ref.current); setBusy(false); return }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [busy, n])
  const play = useCallback((to: number, speed = 1) => { goal.current = to; rate.current = speed; setN(k => k + 1); setBusy(true) }, [])
  const jump = useCallback((t: number) => { ref.current = t; goal.current = t; setNow(t); setBusy(false) }, [])
  return { ref, now, busy, play, jump, reset: () => jump(0) }
}
export type Story = ReturnType<typeof useStory>
