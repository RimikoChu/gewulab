// 各课共用的界面小件：核素符号、结论卡、算式行、小标题，以及键盘空格对应主按钮。
import { useEffect, useRef, type ReactNode } from 'react'
import { Glass, LabButton } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { symOf, type Nuc } from './physics'

/** 核素符号：左上质量数，左下电荷数 */
export function N({ n, s, className }: { n: Nuc; s?: string; className?: string }) {
  return <span className={cn('inline-flex items-center font-formula whitespace-nowrap', className)}>
    <span className="mr-[1px] inline-flex flex-col items-end text-[0.62em] leading-[1.12] tabular-nums"><span>{n.a}</span><span>{n.z < 0 ? `−${-n.z}` : n.z}</span></span><span>{s ?? (n.z === 1 && n.a === 1 ? 'H' : symOf(n.z))}</span>
  </span>
}
export const Arrow = () => <span className="mx-1.5 text-white/60">→</span>
export const Plus = () => <span className="mx-1 text-white/60">+</span>
export const H = ({ children }: { children: ReactNode }) => <h2 className="mt-4 mb-1.5 text-[12.5px] text-white/55">{children}</h2>
/** 一行算式或说明 */
export const Line = ({ children, className }: { children: ReactNode; className?: string }) => <p className={cn('hint-in rounded-xl bg-white/8 px-3 py-2 text-[14px] leading-relaxed text-white/90 tabular-nums', className)}>{children}</p>
export function Fin({ top, big, children, again, onAgain }: { top: string; big: string; children: ReactNode; again: string; onAgain: () => void }) {
  return <Glass className="w-[min(92vw,440px)] px-6 py-5 text-center">
    <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">{top}</p>
    <p className="mt-2 text-[21px] leading-snug font-bold">{big}</p>
    <p className="mt-3 text-[14px] leading-relaxed text-white/70">{children}</p>
    <LabButton primary className="mx-auto mt-4" onClick={onAgain}>{again}</LabButton>
  </Glass>
}
/** 空格键对应主按钮；焦点在别的按钮上时让给那个按钮 */
export function useSpace(f: () => void) {
  const r = useRef(f); r.current = f
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.code !== 'Space' || (e.target as HTMLElement)?.tagName === 'BUTTON') return; e.preventDefault(); r.current() }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
}
/** ↑↓ 在一组选项里前后走 */
export function useArrows(f: (d: 1 | -1) => void) {
  const r = useRef(f); r.current = f
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return; e.preventDefault(); r.current(e.key === 'ArrowUp' ? 1 : -1) }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
}
/** 科学记数法：8.2×10¹³ */
export function sci(v: number, d = 1) { const e = Math.floor(Math.log10(v)); let m = (v / 10 ** e).toFixed(d), k = e; if (m.startsWith('10')) { m = (1).toFixed(d); k = e + 1 } return `${m} × 10${String(k).replace(/[0-9-]/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c] ?? '⁻')}` }
