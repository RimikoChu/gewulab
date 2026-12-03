// 各课共用的计时状态和小工具：按时长走完的动作、缓动、颜色混合、结论卡的样子。
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Glass } from '@/components/lab/lab-shell'

/** 一个按时长走完的动作：run() 开始，t 从 0 匀速走到 sec（run 也可以临时给一个时长），走完调用 onEnd。snap() 直接停在某处 */
export function useRun(sec0: number, onEnd?: () => void) {
  const [t, setT] = useState(0), [busy, setBusy] = useState(false), [sec, setSec] = useState(sec0)
  const s = useRef({ t: 0, raf: 0 }), cb = useRef(onEnd); cb.current = onEnd
  const run = (d = sec0) => {
    const sec = d; setSec(d)
    cancelAnimationFrame(s.current.raf); s.current.t = 0; setT(0); setBusy(true)
    let last = performance.now()
    const f = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now
      s.current.t = Math.min(sec, s.current.t + dt); setT(s.current.t)
      if (s.current.t < sec) s.current.raf = requestAnimationFrame(f); else { setBusy(false); cb.current?.() }
    }
    s.current.raf = requestAnimationFrame(f)
  }
  useEffect(() => () => cancelAnimationFrame(s.current.raf), [])
  return { t, k: Math.min(1, t / sec), busy, run, snap: (v: number) => { cancelAnimationFrame(s.current.raf); s.current.t = v; setT(v); setBusy(false) } }
}

/** 缓入缓出 */
export const ease = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * x * (x * (6 * x - 15) + 10) }
/** t 落在 [a, b] 里时从 0 走到 1，之前是 0、之后是 1 */
export const seg = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)))
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
/** 两种颜色按 k 混合（显示用） */
export const mixHex = (a: string, b: string, k: number) => {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16), q = Math.max(0, Math.min(1, k))
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - q) + ((pb >> s) & 255) * q)
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`
}

/** 结论卡：一行小标题、一句大字结论、一段数字。外壳把它放进底部的结论条 */
export function Fin({ tag, big, children }: { tag: string; big: string; children: ReactNode }) {
  return <Glass className="w-[min(92vw,460px)] px-6 py-5 text-center">
    <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">{tag}</p>
    <p className="mt-2 text-[21px] leading-snug font-bold">{big}</p>
    <p className="mt-3 text-[14px] leading-relaxed text-white/70">{children}</p>
  </Glass>
}

/** 面板里的一张小表：表头一行，下面每行若干格；hi 是要着色的格子（行号、列号） */
export function Table({ head, rows, hi = [] }: { head: ReactNode[]; rows: ReactNode[][]; hi?: [number, number][] }) {
  return <table className="mt-2 w-full text-[13.5px] tabular-nums">
    <thead><tr className="text-white/50">{head.map((h, i) => <th key={i} className="px-1 py-1 text-left text-[12px] font-normal">{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-white/10">{r.map((c, j) => <td key={j} className={`px-1 py-1.5 ${hi.some(([a, b]) => a === i && b === j) ? 'font-semibold text-[#ffe9a8]' : ''}`}>{c}</td>)}</tr>)}</tbody>
  </table>
}
