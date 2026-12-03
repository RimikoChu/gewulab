// 面板里反复用到的小图：价态路线图（全实验室的主线）、电子得失的台阶图、几根柱子、一行“名称—数”。
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { JOURNEY, electrons, vText, valence, type Species } from './physics'

const yv = (v: number) => 92 - v * 13.5
/** 价态路线图：横着从上游到下游，竖着是氮的化合价。upto 亮到第几站（key 的列表），now 现在在哪一站 */
export function Route({ lit, now, onPick }: { lit: string[]; now?: string; onPick?: (key: string) => void }) {
  const X = (i: number) => 34 + i * 30.5
  return (
    <div>
      <h2 className="text-[12.5px] text-white/55">价态路线图：氮现在是几价</h2>
      <svg viewBox="0 0 290 174" className="mt-1 w-full">
        {[5, 4, 2, 0, -3].map(v => <g key={v}><line x1="24" x2="288" y1={yv(v)} y2={yv(v)} stroke="rgb(255 255 255 / 0.1)" strokeDasharray={v ? '2 4' : undefined} /><text x="18" y={yv(v) + 4} textAnchor="end" fontSize="11.5" fill="rgb(255 255 255 / 0.6)">{vText(v)}</text></g>)}
        {JOURNEY.slice(1).map((s, i) => { const on = lit.includes(s.key) && lit.includes(JOURNEY[i].key); return <line key={s.key} x1={X(i)} y1={yv(valence(JOURNEY[i].sp))} x2={X(i + 1)} y2={yv(valence(s.sp))} stroke={on ? '#ffe9a8' : 'rgb(255 255 255 / 0.13)'} strokeWidth={on ? 2.2 : 1.4} /> })}
        {JOURNEY.map((s, i) => {
          const on = lit.includes(s.key), y = yv(valence(s.sp)), cur = now === s.key, up = valence(s.sp) >= 4 || valence(s.sp) === 0
          return <g key={s.key} onClick={() => onPick?.(s.key)} style={{ cursor: onPick ? 'pointer' : undefined }}>
            <circle cx={X(i)} cy={y} r={13} fill="transparent" />
            {cur && <circle cx={X(i)} cy={y} r="10" fill="none" stroke="#ffe9a8" strokeWidth="1.8" />}
            <circle cx={X(i)} cy={y} r="6" fill={on ? s.color : '#25323a'} stroke={on ? '#10151a' : 'rgb(255 255 255 / 0.3)'} strokeWidth="1.2" />
            <text x={X(i)} y={up ? y - 12 : y + (s.key === 'org' ? 34 : 20)} textAnchor="middle" fontSize="11.5" fontWeight={cur ? 700 : 500} fill={on ? '#fff' : 'rgb(255 255 255 / 0.35)'}>{s.name}</text>
          </g>
        })}
      </svg>
    </div>
  )
}

/** 电子得失的台阶：每走一步上一级，旁边写失去几个电子 */
export function Ladder({ steps, at, pick, onPick, names }: { steps: { from: Species; to: Species }[]; at: number; pick: number | null; onPick: (i: number) => void; names: Record<string, [string, string]> }) {
  const nodes = [steps[0].from, ...steps.map(s => s.to)], Y = (v: number) => 110 - v * 15, X = (i: number) => 40 + i * (218 / (nodes.length - 1))
  return (
    <svg viewBox="0 0 290 182" className="w-full">
      {[5, 4, 3, 2, 0, -3].map(v => <g key={v}><line x1="26" x2="288" y1={Y(v)} y2={Y(v)} stroke="rgb(255 255 255 / 0.09)" strokeDasharray="2 4" /><text x="20" y={Y(v) + 4} textAnchor="end" fontSize="12" fill="rgb(255 255 255 / 0.6)">{vText(v)}</text></g>)}
      {steps.map((s, i) => { const on = at > i, y0 = Y(valence(s.from)), y1 = Y(valence(s.to)); return <g key={i} opacity={on ? 1 : 0.28}><line x1={X(i)} y1={y0} x2={X(i + 1)} y2={y1} stroke={on ? '#ffe9a8' : '#fff'} strokeWidth="2.2" />{on && <text x={(X(i) + X(i + 1)) / 2 + (i ? 14 : 16)} y={(y0 + y1) / 2 + (i ? 27 : 20)} textAnchor="middle" fontSize="12.5" fontWeight="600" fill="#ffe9a8">失去 {electrons(s.from, s.to)} 个电子</text>}</g> })}
      {nodes.map((n, i) => { const on = at >= i, y = Y(valence(n)); return <g key={i} onClick={() => on && onPick(i)} style={{ cursor: on ? 'pointer' : undefined }}><circle cx={X(i)} cy={y} r="18" fill="transparent" />{pick === i && <circle cx={X(i)} cy={y} r="12" fill="none" stroke="#fff" strokeWidth="1.6" />}<circle cx={X(i)} cy={y} r="7.5" fill={on ? names[n][1] : '#25323a'} stroke={on ? '#10151a' : 'rgb(255 255 255 / 0.3)'} /><text x={X(i)} y={i === 0 ? y + 24 : y - 13} textAnchor="middle" fontSize="13" fontWeight="600" fill={on ? '#fff' : 'rgb(255 255 255 / 0.35)'}>{names[n][0]}</text></g> })}
    </svg>
  )
}

/** 一行横着的柱子：名称、柱、数 */
export function Bar({ name, v, max, color, text, dim }: { name: string; v: number; max: number; color: string; text: string; dim?: boolean }) {
  return <div className={cn('flex items-center gap-2 text-[13.5px]', dim && 'opacity-35')}><span className="w-[84px] flex-none text-white/75">{name}</span><span className="h-3.5 flex-1 overflow-hidden rounded bg-white/8"><span className="block h-full rounded transition-all duration-700" style={{ width: `${Math.min(100, v / max * 100)}%`, background: color }} /></span><span className="w-[62px] flex-none text-right font-semibold tabular-nums">{text}</span></div>
}
export const Row = ({ name, children, hot }: { name: string; children: ReactNode; hot?: boolean }) => <div className={cn('flex items-baseline justify-between gap-3 rounded-lg px-2.5 py-1.5 text-[14px]', hot ? 'bg-[#35c7b3]/20' : 'bg-white/7')}><span className="flex-none text-white/60">{name}</span><span className="text-right font-medium">{children}</span></div>
/** 化学式里的反应条件写在箭头上面 */
export function Eq({ l, r, over, rev }: { l: string; r: string; over?: string; rev?: boolean }) {
  return <span className="inline-flex items-center gap-1.5 font-formula text-[18px] whitespace-nowrap"><span>{l}</span><span className="relative inline-flex flex-col items-center px-1 text-center"><span className="font-sans text-[11px] leading-none text-white/65">{over ?? ' '}</span><span className="leading-[0.9]">{rev ? '⇌' : '⟶'}</span></span><span>{r}</span></span>
}
