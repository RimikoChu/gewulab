// 各课面板里共用的几样：账单的抬头（固定写“示意数据”）、一段段拼成的横条、面板里的单选题。
import type { ReactNode } from 'react'
import { Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'

export const C = { raw: '#e0a13a', product: '#4aa3df', power: '#e8574a', coal: '#6f7680', ore: '#c8623c', steel: '#4aa3df', base: '#8fa0ab', share: '#4aa3df', crowd: '#e8574a', wage: '#e8574a', rent: '#e0a13a', freight: '#4aa3df', kit: '#9a7fd0', veg: '#6fc04a', fruit: '#e88a3a', grain: '#e3c24a', good: '#35c7b3', bad: '#ff7a6b' }

export const Head = ({ title, right }: { title: ReactNode; right?: ReactNode }) => (
  <div className="flex items-center justify-between gap-2 text-[13px] text-white/60"><span className="min-w-0 truncate">{title}</span><span className="flex-none rounded-md bg-white/10 px-1.5 py-0.5 text-[12px] text-white/70">{right ?? '示意数据'}</span></div>
)
export interface SegV { v: number; c: string }
/** 一行账单：名字、拼成一段段的横条、合计。best 时这一行亮起来 */
export function Row({ name, segs, max, total, best, dim, show = true }: { name: ReactNode; segs: SegV[]; max: number; total: ReactNode; best?: boolean; dim?: boolean; show?: boolean }) {
  return (
    <div className={cn('flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13px]', best ? 'bg-[#35c7b3]/20' : 'bg-white/[0.04]', dim && 'opacity-60')}>
      <span className={cn('w-[62px] flex-none whitespace-nowrap', best ? 'font-semibold text-[#7fe3d4]' : 'text-white/70')}>{name}</span>
      <div className="flex h-4 flex-1 overflow-hidden rounded bg-white/[0.06]">{segs.map((s, i) => <div key={i} className="h-full transition-all duration-700" style={{ width: show ? `${s.v / max * 100}%` : 0, background: s.c }} />)}</div>
      <span className="w-[46px] flex-none text-right font-semibold tabular-nums">{show ? total : '—'}</span>
    </div>
  )
}
export const Legend = ({ items }: { items: [string, string][] }) => <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-white/65">{items.map(([n, c]) => <span key={n} className="flex items-center gap-1.5"><i className="size-2.5 rounded-[3px]" style={{ background: c }} />{n}</span>)}</div>

/** 面板里的一道单选：答错可以再选 */
export function Ask<T extends string>({ q, options, answer, value, onPick, hot }: { q: ReactNode; options: { v: T; t: string }[]; answer: T; value: T | null; onPick: (v: T) => void; hot?: boolean }) {
  const ok = value === answer
  return (
    <div className={cn('rounded-xl bg-white/[0.06] px-3 py-2.5', hot && !ok && 'ring-1 ring-[#ffe9a8]/70')}>
      <p className="text-[14px] leading-snug">{q}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map(o => { const on = value === o.v; return (
          <button key={o.v} disabled={ok} onClick={() => onPick(o.v)} className={cn('flex h-11 flex-1 items-center justify-center gap-1 rounded-lg px-2 text-[14px] whitespace-nowrap transition-colors lg:h-9', on ? (ok ? 'bg-[#35c7b3] font-semibold text-[#06231f]' : 'bg-[#ff6b6b]/30') : ok ? 'bg-white/[0.05] text-white/45' : 'bg-white/10 hover:bg-white/18')}>
            {on && (ok ? <Check className="size-3.5" strokeWidth={3} /> : <X className="size-3.5" strokeWidth={3} />)}{o.t}
          </button>) })}
      </div>
    </div>
  )
}
/** 结论条里的字 */
export const Finale = ({ t, children }: { t: string; children: ReactNode }) => <><p className="text-[18px] leading-snug font-bold">{t}</p><p className="mt-1.5 text-[14px] leading-relaxed text-white/70">{children}</p></>

/** 分段选择外面套一层：提示语说该换到哪一项，那一项就亮成主按钮的颜色 */
export const Lit = ({ children }: { children: ReactNode }) => <div className="[&_[data-auto]]:bg-[#35c7b3] [&_[data-auto]]:font-semibold [&_[data-auto]]:text-[#06231f]">{children}</div>
/** 面板里现在该点的按钮 */
export const GO = 'lab-pulse bg-[#35c7b3] font-semibold text-[#06231f] hover:bg-[#4fd6c3]', IDLE = 'bg-white/10 hover:bg-white/18'
