// 各课共用的小块：结论卡、面板小标题、一行读数、大字的读数、匀速走动的数（天数、竖线的位置）、场景标签。
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Glass, LabButton } from '@/components/lab/lab-shell'
import type { Label } from '@/lab-kit'
import { cn } from '@/lib/utils'
import type { V3 } from './parts'

/** 结论卡：全部任务完成时交给外壳，外壳把它放进底部的结论条。notes：这一课做了哪些简化 */
export function Finale({ kicker, title, text, notes, onClose }: { kicker: string; title: string; text: string; notes?: string; onClose: () => void }) {
  return (
    <Glass className="w-[min(92vw,440px)] px-6 py-5 text-center">
      <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">{kicker}</p>
      <p className="mt-2 text-[21px] leading-snug font-bold">{title}</p>
      <p className="mt-3 text-[14px] leading-relaxed text-white/70">{text}</p>
      {notes && <p className="mt-3 border-t border-white/12 pt-3 text-[12.5px] leading-relaxed text-white/50">{notes}</p>}
      <LabButton primary className="mx-auto mt-4" onClick={onClose}>再看一看</LabButton>
    </Glass>
  )
}
export const H = ({ children }: { children: ReactNode }) => <h2 className="mt-4 mb-2 text-[12.5px] text-white/55">{children}</h2>
/** 一行：左边名字，右边读数；on 是现在正在看的，dim 是还没有的 */
export function Row({ name, value, on, dim, color }: { name: ReactNode; value: ReactNode; on?: boolean; dim?: boolean; color?: string }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3 rounded-xl px-3 py-2 text-[14px] leading-snug transition-colors', on ? 'bg-[#35c7b3]/20' : 'bg-white/6')}>
      <span className={cn('flex items-center gap-2', dim ? 'text-white/40' : 'text-white/80')}>{color && <i className="inline-block size-2.5 flex-none rounded-full" style={{ background: color }} />}{name}</span>
      <span className={cn('text-right font-semibold tabular-nums', dim ? 'text-white/30' : 'text-white')}>{value}</span>
    </div>
  )
}
/** 大字的算式和结果 */
export function Big({ formula, value, unit }: { formula: ReactNode; value: ReactNode; unit?: string }) {
  return (
    <div className="text-center">
      <div className="font-formula text-[18px] italic text-white/65">{formula}</div>
      <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{value}{unit && <span className="ml-1 text-[15px] font-medium text-white/55">{unit}</span>}</div>
    </div>
  )
}

/** 一个匀速走到目标的数：go(到哪, 每秒走多少) 走起来，到了就停；set 直接跳过去。走到时调 onEnd */
export function useRun(onEnd?: (v: number) => void) {
  const [v, setV] = useState(0), [goal, setGoal] = useState<number | null>(null)
  const speed = useRef(1), cur = useRef(0), end = useRef(onEnd); end.current = onEnd
  useEffect(() => {
    if (goal === null) return
    let raf = 0, last = performance.now()
    const f = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, Math.max(0, now - last) / 1000)); last = now   // 第一帧的时间戳可能比 last 早，不能往回走
      const d = goal - cur.current, s = speed.current * dt
      cur.current = Math.abs(d) <= s ? goal : cur.current + Math.sign(d) * s
      setV(cur.current)
      if (cur.current === goal) { setGoal(null); end.current?.(goal); return }
      raf = requestAnimationFrame(f)
    }
    raf = requestAnimationFrame(f)
    return () => cancelAnimationFrame(raf)
  }, [goal])
  return {
    v, running: goal !== null,
    go: (to: number, perSec: number) => { speed.current = perSec; setGoal(to) },
    set: (x: number) => { cur.current = x; setV(x); setGoal(null) },
  }
}

/** 场景里的标签 */
export const nameTag = (id: string, at: V3, text: string, ax = 0.5): Label => ({ id, at, ax, name: true, className: 'scene-name -translate-y-1/2', children: text })
export const valTag = (id: string, at: V3, small: string, text: ReactNode, show = true, key = true, ax = 0.5): Label =>
  ({ id, at, ax, className: cn('scene-tag -translate-y-full transition-opacity', key && 'key'), style: { opacity: show ? 1 : 0 }, children: <><small>{small}</small>{text}</> })
