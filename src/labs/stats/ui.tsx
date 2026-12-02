// 统计和概率分布实验室面板里反复用到的小件：大读数、记录表、公式、算式的一行、一条横向的小柱。
import type { ReactNode } from 'react'

/** 面板顶上的大读数：上面一行小字是公式或名称 */
export function Big({ cap, value, unit, color }: { cap: ReactNode; value: ReactNode; unit?: string; color?: string }) {
  return (
    <div className="text-center">
      <div className="font-formula text-[17px] italic text-white/65">{cap}</div>
      <div className="mt-1 text-[40px] leading-none font-bold tracking-tight tabular-nums" style={color ? { color } : undefined}>{value}{unit && <span className="ml-1 text-[15px] font-medium text-white/55">{unit}</span>}</div>
    </div>
  )
}

/** 记录表：head 是表头，rows 是每一行 */
export function Table({ title, head, rows, hi }: { title?: string; head: ReactNode[]; rows: ReactNode[][]; hi?: number }) {
  return (
    <div className="mt-4">
      {title && <h2 className="text-[12.5px] text-white/55">{title}</h2>}
      <table className="mt-1 w-full text-[13.5px]">
        <thead><tr className="text-left text-[12px] text-white/50">{head.map((h, i) => <th key={i} className={`py-1 font-normal ${i ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, j) => <tr key={j} className={`row-in border-t border-white/12 ${hi === j ? 'bg-white/10' : ''}`}>{r.map((c, i) => <td key={i} className={`py-1.5 tabular-nums ${i ? 'text-right' : ''}`}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

/** 公式：衬线斜体 */
export const F = ({ children, className = '' }: { children: ReactNode; className?: string }) => <span className={`font-formula italic ${className}`}>{children}</span>

/** 一步算式：左边说明，右边式子 */
export function Step({ k, children, on = true }: { k: ReactNode; children: ReactNode; on?: boolean }) {
  return <div className={`row-in flex items-baseline justify-between gap-3 border-t border-white/10 py-1.5 text-[14px] ${on ? '' : 'opacity-35'}`}><span className="flex-none text-[12.5px] text-white/55">{k}</span><span className="text-right tabular-nums">{children}</span></div>
}
