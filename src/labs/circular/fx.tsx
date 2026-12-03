// 各课共用的小东西：从某一点画出去的箭头、每帧推进一次的小模拟。
import { useEffect, useReducer, useRef } from 'react'
import { ForceArrow } from '@/lab-kit'
import type { V3 } from './mats'

/** 一支箭头：从 from 出发，朝 dir，长 len */
export function Vec({ from, dir, len, color, thick = 1.7, opacity = 1 }: { from: V3; dir: V3; len: number; color: string; thick?: number; opacity?: number }) {
  const n = Math.hypot(dir[0], dir[1], dir[2]) || 1, d: V3 = [dir[0] / n, dir[1] / n, dir[2] / n]
  return <ForceArrow tip={[from[0] + d[0] * len, from[1] + d[1] * len, from[2] + d[2] * len]} dir={d} len={len} color={color} thick={thick} opacity={opacity} />
}
/** 每帧把状态往前推一步，然后重画。step 里直接改 state；返回这个 state（每次重画读它） */
export function useSim<T>(init: () => T, step: (s: T, dt: number) => void) {
  const ref = useRef<T | null>(null); if (!ref.current) ref.current = init()
  const fn = useRef(step); fn.current = step
  const [, bump] = useReducer((x: number) => x + 1, 0)
  useEffect(() => {
    let raf = 0, last = performance.now()
    const frame = (now: number) => { const dt = Math.max(0, Math.min(1 / 30, Math.max(0, now - last) / 1000)); last = now; fn.current(ref.current!, dt); bump(); raf = requestAnimationFrame(frame) }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])
  return ref.current
}
/** 一个数按时间常数 tau 跟到目标值 */
export const follow = (cur: number, to: number, dt: number, tau: number) => cur + (to - cur) * (1 - Math.exp(-dt / tau))
