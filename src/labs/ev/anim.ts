// 这间实验室常用的几个动画状态：等一会儿再算“稳住了”、一个按时间走的进度、缓动。
import { useEffect, useRef, useState } from 'react'

/** key 变了以后，过 ms 毫秒才算稳住 */
export function useSettled(key: string, ms: number) {
  const [okKey, setOkKey] = useState<string | null>(null)
  useEffect(() => { const t = setTimeout(() => setOkKey(key), ms); return () => clearTimeout(t) }, [key, ms])
  return okKey === key
}

/**
 * 一个每帧推进的量：step(dt, 现在的值) 返回新的值；live 是三维部分每帧直接读的（不引起重绘），
 * value 每隔约 80 毫秒同步一次，给界面上的读数用。on 为假时停住。
 */
export function useSim<T>(init: T, step: (dt: number, s: T) => T, on = true) {
  const live = useRef(init), f = useRef(step); f.current = step
  const [value, setValue] = useState(init)
  useEffect(() => {
    if (!on) return
    let raf = 0, last = performance.now(), shown = 0
    const frame = (now: number) => {
      const dt = Math.min(1 / 30, Math.max(0, now - last) / 1000); last = now
      live.current = f.current(dt, live.current)
      if (now - shown > 80) { shown = now; setValue(live.current) }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); setValue(live.current) }
  }, [on])
  return { live, value, set: (v: T) => { live.current = v; setValue(v) } }
}

/** 缓入缓出 */
export const ease = (t: number) => t * t * (3 - 2 * t)
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
