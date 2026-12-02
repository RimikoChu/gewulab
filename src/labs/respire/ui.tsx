// 酶和细胞呼吸 · 各课面板里共用的小块：结论条里的内容、小标题、一行一项、单选题、曲线图、图例。
import type { ReactNode } from 'react'
import { Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'

/** 结论条里的内容：一行小字、一句结论、一段说明；notes 是这一课的画面做了哪些简化 */
export function Finale({ kicker, title, text, notes }: { kicker: string; title: string; text?: string; notes?: string }) {
  return <div>
    <p className="text-[12.5px] tracking-[0.12em] text-[#7fe3d4]">{kicker}</p>
    <p className="mt-0.5 text-[18px] leading-snug font-bold">{title}</p>
    {text && <p className="mt-1 text-[13.5px] leading-relaxed text-white/75">{text}</p>}
    {notes && <p className="mt-1.5 text-[12px] leading-relaxed text-white/45">{notes}</p>}
  </div>
}
export const H = ({ children }: { children: ReactNode }) => <h2 className="mt-4 mb-2 text-[12.5px] text-white/55 first:mt-0">{children}</h2>
/** 一行：左边名字，右边内容；on 是正在看的；seen 为假时发灰 */
export function Row({ name, text, on, seen = true, dot, wide }: { name: ReactNode; text: ReactNode; on?: boolean; seen?: boolean; dot?: string; wide?: boolean }) {
  return <div className={cn('flex items-baseline gap-2.5 rounded-xl px-3 py-2 text-[13.5px] leading-snug transition-colors', on ? 'bg-[#35c7b3]/20' : 'bg-white/6')}>
    {dot && <span className="size-2.5 flex-none translate-y-[1px] rounded-full" style={{ background: dot, opacity: seen ? 1 : 0.3 }} />}
    <span className={cn('flex-none font-semibold', wide ? 'w-[6.6em]' : 'w-[4.6em]', on ? 'text-[#7fe3d4]' : seen ? 'text-white' : 'text-white/45')}>{name}</span>
    <span className={cn('min-w-0 flex-1 tabular-nums', seen ? 'text-white/85' : 'text-white/35')}>{text}</span>
  </div>
}

/** 一道单选题：选对打勾；选错给一句提示，可以再选 */
export function Choice({ q, options, answer, picked, onPick, wrongHint, disabled }: { q: string; options: readonly string[]; answer: number; picked: number | null; onPick: (k: number) => void; wrongHint?: string; disabled?: boolean }) {
  const ok = picked === answer
  return <div className={cn(disabled && 'opacity-45')}>
    <p className="text-[14px] leading-snug font-medium">{q}</p>
    <div className="mt-2 flex flex-col gap-1.5">
      {options.map((o, k) => {
        const right = ok && k === answer, wrong = picked === k && k !== answer
        return <button key={k} disabled={disabled || ok} onClick={() => onPick(k)}
          className={cn('flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13.5px] leading-snug transition-colors', right ? 'bg-[#35c7b3]/25' : wrong ? 'bg-[#ff6b6b]/22' : ok ? 'bg-white/6 text-white/50' : 'bg-white/10 hover:bg-white/18')}>
          <span className={cn('grid size-5 flex-none place-items-center rounded-full text-[12px] font-semibold', right ? 'bg-[#35c7b3] text-[#06231f]' : wrong ? 'bg-[#ff6b6b] text-white' : 'bg-white/12')}>{right ? <Check className="size-3" strokeWidth={3.5} /> : wrong ? <X className="size-3" strokeWidth={3.5} /> : 'ABC'[k]}</span>{o}
        </button>
      })}
    </div>
    {picked !== null && !ok && wrongHint && <p className="hint-in mt-2 text-[13px] leading-relaxed text-[#ffe9a8]">{wrongHint}</p>}
  </div>
}

export interface Pt { x: number; y: number }
/** 曲线图：lines 是模型曲线（虚线淡画）；dots 是测到的点，可以点（onDot）；hi 是高亮的那个点 */
export function Chart({ lines = [], dots = [], xr, yr, xt, yt, xLabel, yLabel, onDot, hi, mark }: {
  lines?: { pts: Pt[]; color: string; dash?: boolean }[]; dots?: (Pt & { color: string; label?: string })[]
  xr: [number, number]; yr: [number, number]; xt: number[]; yt: number[]; xLabel: string; yLabel: string; onDot?: (i: number) => void; hi?: number | null; mark?: { x: number; text: string } | null
}) {
  const W = 290, Hh = 172, L = 34, R = 12, T = 12, B = 30
  const X = (x: number) => L + (x - xr[0]) / (xr[1] - xr[0]) * (W - L - R), Y = (y: number) => T + (1 - (y - yr[0]) / (yr[1] - yr[0])) * (Hh - T - B)
  return <svg viewBox={`0 0 ${W} ${Hh}`} className="w-full">
    {yt.map(t => <g key={t}><line x1={L} x2={W - R} y1={Y(t)} y2={Y(t)} stroke="rgba(255,255,255,0.08)" /><text x={L - 5} y={Y(t) + 3.5} textAnchor="end" fontSize="10.5" fill="rgba(255,255,255,0.55)">{t}</text></g>)}
    <line x1={L} y1={T} x2={L} y2={Hh - B} stroke="rgba(255,255,255,0.35)" /><line x1={L} y1={Hh - B} x2={W - R} y2={Hh - B} stroke="rgba(255,255,255,0.35)" />
    {xt.map(t => <text key={t} x={X(t)} y={Hh - B + 13} textAnchor="middle" fontSize="10.5" fill="rgba(255,255,255,0.55)">{t}</text>)}
    <text x={(L + W - R) / 2} y={Hh - 3} textAnchor="middle" fontSize="11.5" fill="rgba(255,255,255,0.7)">{xLabel}</text>
    <text x={11} y={(T + Hh - B) / 2} textAnchor="middle" fontSize="11.5" fill="rgba(255,255,255,0.7)" transform={`rotate(-90 11 ${(T + Hh - B) / 2})`}>{yLabel}</text>
    {mark && <><line x1={X(mark.x)} x2={X(mark.x)} y1={T} y2={Hh - B} stroke="#ffe9a8" strokeDasharray="3 3" opacity={0.7} /><text x={X(mark.x) + 4} y={T + 9} fontSize="11" fontWeight="600" fill="#ffe9a8">{mark.text}</text></>}
    {lines.map((l, i) => <path key={i} d={l.pts.map((p, k) => `${k ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ')} fill="none" stroke={l.color} strokeWidth={l.dash ? 1.6 : 2.4} strokeDasharray={l.dash ? '4 4' : undefined} opacity={l.dash ? 0.55 : 1} strokeLinejoin="round" />)}
    {dots.map((d, i) => <g key={i} onClick={onDot ? () => onDot(i) : undefined} style={onDot ? { cursor: 'pointer' } : undefined}>
      {onDot && <circle cx={X(d.x)} cy={Y(d.y)} r={12} fill="transparent" />}
      {hi === i && <circle cx={X(d.x)} cy={Y(d.y)} r={8} fill="none" stroke="#ffe9a8" strokeWidth={2} />}
      <circle cx={X(d.x)} cy={Y(d.y)} r={4.4} fill={d.color} stroke="#0f1418" strokeWidth={1.4} />
      {d.label && <text x={X(d.x) + (X(d.x) > W - 60 ? -7 : 7)} y={Y(d.y) - 7} textAnchor={X(d.x) > W - 60 ? 'end' : 'start'} fontSize="11" fontWeight="600" fill={d.color}>{d.label}</text>}
    </g>)}
  </svg>
}
/** 一组图例 */
export function Legend({ items }: { items: { color: string; name: string; dash?: boolean }[] }) {
  return <div className="mt-1 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[12.5px] text-white/65">{items.map(k => <span key={k.name} className="flex items-center gap-1.5"><span className="h-[3px] w-3.5 rounded-full" style={{ background: k.color, opacity: k.dash ? 0.6 : 1 }} />{k.name}</span>)}</div>
}
/** 一根横向的条：value / max；可以叠两段 */
export function Bar({ label, parts, max, unit }: { label: string; parts: { v: number; color: string; name?: string }[]; max: number; unit?: string }) {
  const tot = parts.reduce((s, p) => s + p.v, 0)
  return <div className="flex items-center gap-2.5 text-[13px]">
    <span className="w-[5.2em] flex-none text-white/75">{label}</span>
    <div className="flex h-4 flex-1 overflow-hidden rounded-md bg-white/8">{parts.map((p, i) => <div key={i} className="h-full transition-[width] duration-700" style={{ width: `${p.v / max * 100}%`, background: p.color }} />)}</div>
    <span className="w-[2.6em] flex-none text-right font-semibold tabular-nums">{tot}{unit}</span>
  </div>
}
