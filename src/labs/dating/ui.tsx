// 各课共用的界面小件：核素符号、化石图标、算式行、结论卡，以及键盘的空格和上下键。
import { useEffect, useRef, type ReactNode } from 'react'
import { Glass, LabButton } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import type { FossilKey } from './physics'

/** 核素：左上角写质量数 */
export const Nu = ({ a, s }: { a: number; s: string }) => <span className="whitespace-nowrap"><sup className="text-[0.66em]">{a}</sup>{s}</span>
export const H = ({ children }: { children: ReactNode }) => <h2 className="mt-4 mb-1.5 text-[12.5px] text-white/55">{children}</h2>
export const Line = ({ children, className }: { children: ReactNode; className?: string }) => <p className={cn('hint-in rounded-xl bg-white/8 px-3 py-2 text-[14px] leading-relaxed text-white/90 tabular-nums', className)}>{children}</p>
/** 辨析：做完某一步时多说的一段 */
export const Note = ({ children }: { children: ReactNode }) => <p className="hint-in mt-3 rounded-xl bg-[#ffe9a8]/12 px-3 py-2.5 text-[13.5px] leading-relaxed text-[#ffe9a8]">{children}</p>
export function Fin({ top, big, children, again, onAgain }: { top: string; big: string; children: ReactNode; again: string; onAgain: () => void }) {
  return <Glass className="w-[min(92vw,440px)] px-6 py-5 text-center">
    <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">{top}</p>
    <p className="mt-2 text-[21px] leading-snug font-bold">{big}</p>
    <p className="mt-3 text-[14px] leading-relaxed text-white/70">{children}</p>
    <LabButton primary className="mx-auto mt-4" onClick={onAgain}>{again}</LabButton>
  </Glass>
}
/** 面板顶上的大读数 */
export const Big = ({ sym, value, unit }: { sym: ReactNode; value: ReactNode; unit: string }) => <div className="text-center">
  <div className="font-formula text-[18px] italic text-white/65">{sym}</div>
  <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{value}<span className="ml-1.5 text-[15px] font-medium text-white/55">{unit}</span></div>
</div>
/** 现在该在这一组选项里选：any 是几项都点亮（选择题，不透露答案），否则只点亮该换到的那一项 */
export const Ask = ({ on, any = false, children }: { on: boolean; any?: boolean; children: ReactNode }) => <div className={!on ? undefined : any
  ? '[&_[role=radio][aria-checked=false]]:bg-[#2fc4b2] [&_[role=radio][aria-checked=false]]:text-[#06211e] [&_[role=radio]]:animate-[lab-pulse_1.5s_ease-in-out_infinite] [&_[role=radiogroup]]:gap-1.5'
  : '[&_[data-auto]]:bg-[#2fc4b2] [&_[data-auto]]:text-[#06211e] [&_[data-auto]]:animate-[lab-pulse_1.5s_ease-in-out_infinite]'}>{children}</div>
/** 空格键对应主按钮；焦点在别的按钮上时让给那个按钮 */
export function useSpace(f: () => void) {
  const r = useRef(f); r.current = f
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.code !== 'Space' || (e.target as HTMLElement)?.tagName === 'BUTTON') return; e.preventDefault(); r.current() }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
}
/** ↑↓ 在一组选项里前后走 */
export function useArrows<T extends string>(keys: readonly T[], cur: T, set: (k: T) => void) {
  const r = useRef({ keys, cur, set }); r.current = { keys, cur, set }
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return; e.preventDefault(); const { keys, cur, set } = r.current, i = keys.indexOf(cur) + (e.key === 'ArrowUp' ? -1 : 1); if (keys[i]) set(keys[i]) }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
}

/** 化石的小图标：三叶虫、珊瑚和鱼、蕨叶、三趾的脚印、臼齿 */
export function Fossil({ k, size = 34, color = '#3b3026' }: { k: FossilKey; size?: number; color?: string }) {
  const p = { fill: 'none', stroke: color, strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  return <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="flex-none">
    {k === 'trilobite' && <g {...p}><path d="M8 14C8 6 14 4 20 4s12 2 12 10c0 2-.5 3-1 4H9c-.5-1-1-2-1-4Z" fill={color} fillOpacity={0.16} /><path d="M9 18c-1 6 2 14 11 18 9-4 12-12 11-18" /><path d="M16.5 6C15 12 16 30 20 36M23.5 6C25 12 24 30 20 36" /><path d="M9 21h7M24 21h7M9.5 24.5h7M23.5 24.5h7M11 28h6M23 28h6M13.5 31.5h4M22.5 31.5h4" /><circle cx="12.5" cy="11.5" r="1.6" fill={color} /><circle cx="27.5" cy="11.5" r="1.6" fill={color} /></g>}
    {k === 'coral' && <g {...p}><path d="M4 23c6-8 15-9 22-3l7-5-1 8 1 8-7-5c-7 6-16 5-22-3Z" fill={color} fillOpacity={0.16} /><circle cx="10" cy="22" r="1.3" fill={color} /><path d="M15 17.5c1.5 3 1.5 7 0 10M20 18v9.5" /><path d="m27 4 3 1.7v3.5L27 11l-3-1.800V5.700ZM33 4l3 1.700v3.500L33 11l-3-1.800M21 4l3 1.700M21 11l3-1.800" /></g>}
    {k === 'fern' && <g {...p}><path d="M20 37C20 26 21 14 25 4" />{[8, 12.5, 17, 21.500, 26, 30.500].map((y, i) => { const x = 23.8 - i * 0.65, l = 4 + i * 1.5; return <path key={y} d={`M${x} ${y}q${l * 0.6} ${-3} ${l} ${-1.5}q${-l * 0.4} ${3} ${-l} 1.500M${x} ${y}q${-l * 0.6} ${-3} ${-l} ${-0.5}q${l * 0.4} ${2.5} ${l} .5`} fill={color} fillOpacity={0.2} /> })}</g>}
    {k === 'track' && <path d="M20 36c-5 0-7-4-6-8 .5-2.500-.5-4-3-7-2.500-3-5-6-4-8s4 0 6 3c1.600 2.400 2.600 3.500 3.600 3.500S17 13 18 8.500C18.500 5.500 19 4 20 4s1.500 1.500 2 4.500c1 4.500.4 11 1.400 11s2-1.100 3.600-3.500c2-3 5-5 6-3s-1.500 5-4 8c-2.500 3-3.500 4.500-3 7 1 4-1 8-6 8Z" {...p} fill={color} fillOpacity={0.22} />}
    {k === 'tooth' && <g {...p}><path d="M7 15c0-5 3-8 6-7s4 2 7 0 5-2 7 0 4-1 5 2c2 5 0 10-2 14-1.500 3-2 10-4.500 10S23 27 20 27s-3 7-5.500 7S11.500 28 10 24 7 19 7 15Z" fill={color} fillOpacity={0.16} /><path d="M11 14c2 2 4 2 5.500 0 1.500 2 5 2 6.500 0 1.500 2 4 2 6 0" /></g>}
  </svg>
}
