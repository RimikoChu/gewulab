// 三角函数实验室面板里反复用到的小件：大读数、记录表、公式。画面上的标签样式也在这里。
import type { CSSProperties, ReactNode } from 'react'

/** 面板顶上的大读数：上面一行小字是公式或名称 */
export function Big({ cap, value, unit, color }: { cap: ReactNode; value: ReactNode; unit?: string; color?: string }) {
  return (
    <div className="text-center">
      <div className="font-formula text-[17px] italic text-white/65">{cap}</div>
      <div className="mt-1 text-[42px] leading-none font-bold tracking-tight tabular-nums" style={color ? { color } : undefined}>{value}{unit && <span className="ml-1 text-[15px] font-medium text-white/55">{unit}</span>}</div>
    </div>
  )
}

/** 记录表：head 是表头，rows 是每一行；hi 是要强调的那一行 */
export function Table({ title, head, rows, hi }: { title?: string; head: ReactNode[]; rows: ReactNode[][]; hi?: number }) {
  return (
    <div className="mt-4">
      {title && <h2 className="text-[12.5px] text-white/55">{title}</h2>}
      <table className="mt-1 w-full text-[13.5px]">
        <thead><tr className="text-left text-[12px] text-white/50">{head.map((h, i) => <th key={i} className={`py-1 font-normal ${i ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, j) => <tr key={j} className={`row-in border-t border-white/12 ${hi === j ? 'bg-white/8' : ''}`}>{r.map((c, i) => <td key={i} className={`py-1.5 tabular-nums ${i ? 'text-right' : ''}`}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

/** 公式：衬线斜体 */
export const F = ({ children, className = '' }: { children: ReactNode; className?: string }) => <span className={`font-formula italic ${className}`}>{children}</span>

/** 画面标签的底色：和标注线同色 */
export const tagStyle = (color: string, dark = false): CSSProperties => ({ background: color, color: dark ? '#0b1418' : '#0b1418', boxShadow: 'none' })
