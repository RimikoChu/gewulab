// 各课共用的状态：日期一天天走过去（有过程，不跳变）、一个数匀速变到目标、方向键。
import { useEffect, useRef, useState } from 'react'
import { YEAR } from './physics'

/** 第几天折回 1–365 */
export const wrapN = (N: number) => ((N - 1) % YEAR + YEAR) % YEAR + 1

/** 日期：goTo 之后一天天走过去（走的时候 moving 为真）；set 直接放到那一天（拖曲线时用） */
export function useDays(start: number, perSec = 70) {
  const [N, setN] = useState(start)
  const cur = useRef(start), goal = useRef(start), raf = useRef(0), done = useRef<(() => void) | null>(null)
  const [moving, setMoving] = useState(false)
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  const run = () => {
    cancelAnimationFrame(raf.current)
    let last = performance.now()
    const f = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now
      const d = goal.current - cur.current
      cur.current = Math.abs(d) <= perSec * dt ? goal.current : cur.current + Math.sign(d) * perSec * dt
      setN(cur.current)
      if (cur.current !== goal.current) raf.current = requestAnimationFrame(f)
      else { setMoving(false); const k = done.current; done.current = null; k?.() }
    }
    setMoving(true); raf.current = requestAnimationFrame(f)
  }
  return {
    N, moving,
    /** 往前走到第 to 天（to 可以超过 365，表示下一年） */
    goTo: (to: number, then?: () => void) => { goal.current = to; done.current = then ?? null; run() },
    set: (n: number) => { cancelAnimationFrame(raf.current); setMoving(false); goal.current = cur.current = n; setN(n) },
  }
}

/** 一个数匀速变到目标；到了以后调 then */
export function useTween(start: number, perSec: number) {
  const [v, setV] = useState(start)
  const cur = useRef(start), goal = useRef(start), raf = useRef(0), done = useRef<(() => void) | null>(null)
  const [moving, setMoving] = useState(false)
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  const to = (x: number, then?: () => void, speed = perSec) => {
    goal.current = x; done.current = then ?? null
    cancelAnimationFrame(raf.current)
    let last = performance.now()
    const f = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now
      const d = goal.current - cur.current
      cur.current = Math.abs(d) <= speed * dt ? goal.current : cur.current + Math.sign(d) * speed * dt
      setV(cur.current)
      if (cur.current !== goal.current) raf.current = requestAnimationFrame(f)
      else { setMoving(false); const k = done.current; done.current = null; k?.() }
    }
    setMoving(true); raf.current = requestAnimationFrame(f)
  }
  return { v, moving, to, set: (x: number) => { cancelAnimationFrame(raf.current); setMoving(false); goal.current = cur.current = x; setV(x) } }
}

/** 方向键：←→ 或 ↑↓，按住 Shift 时 big 为真 */
export function useKeys(on: (key: 'left' | 'right' | 'up' | 'down', big: boolean) => void) {
  const ref = useRef(on); ref.current = on
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const k = ({ ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' } as const)[e.key as 'ArrowLeft']
      if (!k || (e.target as HTMLElement)?.tagName === 'INPUT') return
      e.preventDefault(); ref.current(k, e.shiftKey)
    }
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f)
  }, [])
}
