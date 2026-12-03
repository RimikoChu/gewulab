// 各课共用的计时状态和小工具：按时长走完的动作、缓动、分段进度、“提起—平移—放下”的路径、颜色混合（只用于显示）。
import { useEffect, useRef, useState } from 'react'

/** 一个按时长走完的动作：run() 开始，t 从 0 匀速走到 sec，走完调用 onEnd。snap(v) 直接停在 v 秒处 */
export function useRun(sec: number, onEnd?: () => void) {
  const [t, setT] = useState(0), [busy, setBusy] = useState(false)
  const s = useRef({ t: 0, raf: 0 }), cb = useRef(onEnd); cb.current = onEnd
  const run = () => {
    cancelAnimationFrame(s.current.raf); s.current.t = 0; setT(0); setBusy(true)
    let last = performance.now()
    const f = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now
      s.current.t = Math.min(sec, s.current.t + dt); setT(s.current.t)
      if (s.current.t < sec) s.current.raf = requestAnimationFrame(f); else { setBusy(false); cb.current?.() }
    }
    s.current.raf = requestAnimationFrame(f)
  }
  useEffect(() => () => cancelAnimationFrame(s.current.raf), [])
  return { t, k: t / sec, busy, run, snap: (v: number) => { cancelAnimationFrame(s.current.raf); s.current.t = v; setT(v); setBusy(false) } }
}

/** 缓入缓出（五次） */
export const ease = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * x * (x * (6 * x - 15) + 10) }
/** t 在 [a, b] 里从 0 走到 1，之前是 0、之后是 1 */
export const seg = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)))
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
export type P3 = [number, number, number]
export const lerp3 = (a: P3, b: P3, k: number): P3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]
/** 从 a 到 b：先竖直提到 top，平移，再竖直放下；k 是 0–1 的进度 */
export function liftPath(a: P3, b: P3, top: number, k: number): P3 {
  const up = Math.max(0, top - a[1]), dh = Math.hypot(b[0] - a[0], b[2] - a[2]), down = Math.max(0, top - b[1]), total = up + dh + down || 1
  const u = ease(k) * total
  if (u < up) return [a[0], a[1] + u, a[2]]
  if (u < up + dh) { const q = (u - up) / (dh || 1); return [lerp(a[0], b[0], q), top, lerp(a[2], b[2], q)] }
  return [b[0], top - (u - up - dh), b[2]]
}
/** 两种颜色按 k 混合（显示用） */
export const mixHex = (a: string, b: string, k: number) => {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16), q = Math.max(0, Math.min(1, k))
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - q) + ((pb >> s) & 255) * q)
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`
}
/** 溶液的颜色：这间实验室里反复出现的几种 */
export const SOL = {
  cuso4: '#2f7fd0',     // 硫酸铜溶液：蓝
  fe3: '#c98a1c',       // 氯化铁溶液：棕黄
  fe2: '#9cc79a',       // 氯化亚铁溶液：浅绿
  waste: '#3f9c86',     // 蚀刻后的废液：蓝绿
  scn: '#b3121e',       // 加了硫氰化钾的 Fe³⁺：血红
  kmno4: '#7a1468',     // 高锰酸钾溶液：紫红
  pink: '#e7a3c6',      // 终点的浅红
  iodine: '#b9741e',    // 碘水：棕黄
  starch: '#1d2a7a',    // 碘遇淀粉：蓝
  clear: '#d8e8ec',     // 无色
  chlorine: '#c6d64a',  // 氯气：黄绿
} as const
