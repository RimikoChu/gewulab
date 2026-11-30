// 读数面板里共用的几样东西：一道“回答”的二选一小题、一行读数、一张小曲线图。
import { useState, type ReactNode } from 'react'
import { Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * 面板里的一道小题：两三个选项，选对了调用 onRight。
 * pulse 时（该回答它了）选项框会闪；自动演示靠 data-auto 找到正确的那一项去点
 */
export function Ask({ q, options, answer, done, pulse, onRight, why }: { q: string; options: string[]; answer: number; done: boolean; pulse: boolean; onRight: () => void; why: string }) {
  const [wrong, setWrong] = useState<number | null>(null)
  return (
    <div className={cn('mt-4 rounded-xl bg-white/8 px-3.5 py-3', pulse && !done && 'lab-pulse')}>
      <p className="text-[14px] leading-snug font-medium">{q}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map((o, k) => {
          const right = done && k === answer, bad = !done && wrong === k
          return <button key={o} data-auto={pulse && !done && k === answer ? '' : undefined} disabled={done} onClick={() => { if (k === answer) { setWrong(null); onRight() } else setWrong(k) }}
            className={cn('flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-[14px] transition-colors', right ? 'bg-[#35c7b3]/30 text-white' : bad ? 'bg-[#ff6b6b]/25' : done ? 'bg-white/5 text-white/45' : 'bg-white/10 hover:bg-white/18')}>
            {right && <Check className="size-3.5" strokeWidth={3.5} />}{bad && <X className="size-3.5" strokeWidth={3.5} />}{o}
          </button>
        })}
      </div>
      {(done || wrong !== null) && <p className="hint-in mt-2 text-[13px] leading-relaxed text-white/75">{done ? why : '再想想。'}</p>}
    </div>
  )
}

/** 面板里的一行读数：名称、数值、单位；dim 时变灰，warn 时标红 */
export function Row({ name, value, unit = '', dim = false, warn = false, hi = false, onClick }: { name: ReactNode; value: string; unit?: string; dim?: boolean; warn?: boolean; hi?: boolean; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={cn('flex items-baseline justify-between gap-2 rounded-lg px-2 py-1.5 text-[14px]', onClick && 'cursor-pointer hover:bg-white/8', hi && 'bg-white/10', warn ? 'text-[#ff8a8a]' : dim ? 'text-white/35' : 'text-white/90')}>
      <span>{name}</span><span className="font-semibold tabular-nums">{value}<span className="ml-1 text-[12px] font-normal opacity-65">{unit}</span></span>
    </div>
  )
}

/** 一张示意的小曲线图：几条线随时间 t（0–1）画出来，只画走向不标刻度 */
export function Trend({ t, lines }: { t: number; lines: { name: string; color: string; up: boolean }[] }) {
  const W = 260, H = 96, n = 40
  return (
    <svg viewBox={`0 0 ${W} ${H + 18}`} className="mt-2 w-full">
      <line x1="18" y1={H} x2={W - 4} y2={H} stroke="rgba(255,255,255,0.35)" />
      <line x1="18" y1="4" x2="18" y2={H} stroke="rgba(255,255,255,0.35)" />
      <text x={W - 4} y={H + 14} textAnchor="end" fontSize="11" fill="rgba(255,255,255,0.55)">光照时间</text>
      {lines.map((l, i) => {
        const pts = Array.from({ length: n + 1 }, (_, j) => j / n).filter(u => u <= t + 1e-6).map(u => { const v = l.up ? 0.15 + 0.7 * (1 - Math.exp(-3 * u)) : 0.85 - 0.6 * (1 - Math.exp(-3 * u)); return `${18 + u * (W - 26)},${H - v * (H - 8) - i * 3}` })
        return <g key={l.name}>
          {pts.length > 1 && <polyline points={pts.join(' ')} fill="none" stroke={l.color} strokeWidth="2.4" strokeLinecap="round" />}
          <text x={22 + i * 80} y={14} fontSize="11.5" fill={l.color}>{l.name}{l.up ? ' ↑' : ' ↓'}</text>
        </g>
      })}
    </svg>
  )
}
