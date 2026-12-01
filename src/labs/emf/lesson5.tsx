// 闭合电路 · 第 5 课 输出功率和效率：电子负载仪恒阻，把旧电池的外电阻从 5.5 Ω 一档档减到 0.1 Ω，每档记输出功率和效率；
// 画 P–R 图线找最高点（R = r 时 72 W），再看效率：输出功率最大时效率只有 50%。电池侧面的示温贴随内阻发热变深。
import { useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { useSettled } from './anim'
import { Chart, type Dot } from './chart'
import { BAT } from './gear'
import { BENCH, BZ, COL, ST } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { OLD, R5, fx, maxPower, powerRow } from './physics'
import { P3, Rig3 } from './scene3'
import { VOICE } from './voice'
import { Place } from './world'

const ROWS = R5.map(R => powerRow(OLD, R))
const PMAX = maxPower(OLD.E, OLD.r)
const CURVE = Array.from({ length: 120 }, (_, i) => powerRow(OLD, 0.02 + i * 0.05))
const TASKS: Task[] = [
  { id: 'first', text: '外电阻 5.5 Ω：记下输出功率和效率', note: `${fx(ROWS[0].P, 1)} W，效率 ${fx(ROWS[0].eta * 100, 1)}%` },
  { id: 'all', text: '一档档减小外电阻到 0.1 Ω，每档记一次', note: '电阻减小，输出功率先升后降' },
  { id: 'peak', text: '在 P–R 图上找最高点：这时外电阻是多少，和内阻比一比', note: `R = ${fx(OLD.r, 2)} Ω，正好等于内阻：输出功率最大 ${fx(PMAX, 1)} W` },
  { id: 'eff', text: '看最高点的效率：输出功率最大的时候，效率是最高的吗', note: '只有 50%：另一半电能耗在电池内部' },
]

export default function Lesson5() {
  const [k, setK] = useState(0)          // 记了几档
  const [drawn, setDrawn] = useState(false)
  const [eff, setEff] = useState(false)
  const [sel, setSel] = useState(-1)
  const T = useTasks('gewu:emf:5', TASKS)
  const settled = useSettled(String(k), 800)
  const row = k > 0 ? ROWS[k - 1] : null, show = sel >= 0 ? ROWS[sel] : row
  const step = () => { if (k >= 6 || !settled) return; const m = k + 1; setK(m); setSel(-1); T.check(id => (id === 'first' && m >= 1) || (id === 'all' && m >= 6)) }
  const resetAll = () => { setK(0); setDrawn(false); setEff(false); setSel(-1); T.reset() }

  const task = T.current
  type Next = 'step' | 'draw' | 'eff' | null
  const { hint, next }: { hint: string; next: Next } = (() => {
    if (!task) return { hint: '外电阻等于内阻时输出功率最大；这时效率只有 50%。', next: null }
    if (k < 6) return settled ? { hint: k === 0 ? '把外电阻设成 5.5 Ω，记下这一档' : `减小外电阻到下一档：现在 ${row!.R} Ω，输出 ${fx(row!.P, 1)} W`, next: 'step' } : { hint: '负载仪在调…', next: null }
    if (!drawn) return { hint: '六档都记了，画 P–R 图线，找最高点', next: 'draw' }
    return { hint: '最高点在 R = r。再看这时的效率', next: 'eff' }
  })()

  const dots: Dot[] = ROWS.slice(0, k).map((r, i) => ({ x: r.R, y: r.P, color: COL.cur, ring: sel === i, onClick: () => setSel(i) }))
  const effDots: Dot[] = ROWS.slice(0, k).map((r, i) => ({ x: r.R, y: r.eta * 100, color: COL.mech, ring: sel === i, onClick: () => setSel(i) }))
  const heat = row ? Math.min(1, row.heat / 200) : 0
  const X = ST.l3, Y = BENCH.top, b = P3.old
  const labels: Label[] = [
    { id: 'p', at: [X + b[0], Y + BAT.h + 0.06, BZ + b[2]], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: row ? 1 : 0 }, children: <><small>输出功率</small>{row ? fx(row.P, 1) : ''} W</> },
    { id: 'h', at: [X + b[0] + BAT.w / 2 + 0.01, Y + 0.03, BZ + b[2] + 0.04], ax: 0, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: row ? 1 : 0 }, children: <><small>内阻发热</small>{row ? fx(row.heat, 1) : ''} W</> },
    { id: 'n1', at: [X + b[0], Y, BZ + b[2] + 0.06], ax: 0.5, name: true, className: 'scene-name translate-y-1', children: '旧电池 · 侧面贴着示温贴' },
    { id: 'n3', at: [X + P3.load[0], Y + 0.14, BZ + P3.load[2] - 0.18], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '电子负载仪 · 恒阻' },
  ]
  return (
    <LabShell title="闭合电路" lessons={LESSONS} current="5" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['5'], VOICE)} actionsLabel="电子负载仪（恒阻）"
      stage={<Place at="l5" labels={labels}><Rig3 bat="old" amps={row?.I ?? 0} heat={heat} lines={row ? [[`CR  ${row.R} Ω`, '#ffd34d'], [`${fx(row.U, 2)} V  ${fx(row.I, 2)} A`]] : [['CR  OFF', '#ffd34d'], ['12.00 V  0.00 A']]} /></Place>}
      lesson={<LessonBlock no="5" title="输出功率和效率" concept="外电阻等于内阻时，输出功率最大" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>电源的输出功率 P出 = UI = I²R = E²R/(R + r)²，电源的总功率 P总 = EI，内阻上的发热功率 I²r。</p>
          <p className="mt-3">P出 = E²/[(R − r)²/R + 4r]，当 R = r 时分母最小，输出功率最大，P最大 = E²/(4r) = {fx(PMAX, 1)} W。</p>
          <p className="mt-3">电源的效率 η = P出/P总 = U/E = R/(R + r)。外电阻越大效率越高；输出功率最大时效率只有 50%。</p>
          <p className="mt-3">1.0 Ω 和 0.25 Ω 两档的输出功率一样大，都是 {fx(ROWS[2].P, 1)} W：两个电阻的乘积正好等于 r²（1.0 × 0.25 = 0.50²）。同一个输出功率，一般对应两个外电阻。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">六档都量完，图线也看过了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">外电阻等于内阻 {fx(OLD.r, 2)} Ω 时，输出功率最大，{fx(PMAX, 1)} W</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">这时效率只有 50%，另一半电能耗在电池内部。想要效率高，外电阻要比内阻大得多。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex items-baseline justify-between"><h2 className="text-[12.5px] text-white/55">P–R 图线</h2><span className="text-[12.5px] text-white/55">点图上的点看读数</span></div>
          <Chart xs={[0, 6]} ys={[0, 80]} xt={[0, 0.5, 1, 2, 4, 5.5]} yt={[0, 20, 40, 60, 80]} xl="R / Ω" yl="P出 / W" dots={dots} h={150}
            lines={drawn ? [{ pts: CURVE.map(r => [r.R, r.P] as [number, number]), color: COL.cur }] : []}
            over={({ X, Y }) => drawn ? <><line x1={X(OLD.r)} x2={X(OLD.r)} y1={Y(PMAX)} y2={Y(0)} stroke="#fff" strokeDasharray="3 3" strokeWidth="1" /><text x={X(OLD.r) + 5} y={Y(PMAX) - 4} fontSize="10.5" fill="#fff">R = r，{fx(PMAX, 0)} W</text></> : null} />
          {eff && <Chart xs={[0, 6]} ys={[0, 100]} xt={[0, 0.5, 1, 2, 4, 5.5]} yt={[0, 50, 100]} xl="R / Ω" yl="η / %" dots={effDots} h={104}
            lines={[{ pts: CURVE.map(r => [r.R, r.eta * 100] as [number, number]), color: COL.mech }]}
            over={({ X, Y }) => <><line x1={X(OLD.r)} x2={X(OLD.r)} y1={Y(50)} y2={Y(0)} stroke="#fff" strokeDasharray="3 3" strokeWidth="1" /><text x={X(OLD.r) + 5} y={Y(50) + 12} fontSize="10.5" fill="#fff">50%</text></>} />}
          <div className="mt-3 grid grid-cols-3 gap-2">
            <ParamTile symbol="R" value={show ? String(show.R) : '—'} unit="Ω" />
            <ParamTile symbol="I" value={show ? fx(show.I, 2) : '—'} unit="A" />
            <ParamTile symbol="U" value={show ? fx(show.U, 2) : '—'} unit="V" />
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <ParamTile symbol="P出" value={show ? fx(show.P, 1) : '—'} unit="W" />
            <ParamTile symbol="P总" value={show ? fx(show.total, 1) : '—'} unit="W" />
            <ParamTile symbol="η" value={show ? fx(show.eta * 100, 1) : '—'} unit="%" />
          </div>
          <div className="mt-3 flex justify-between text-[12px] text-white/55"><span style={{ color: COL.cur }}>负载得到 {show ? fx(show.P, 1) : '—'} W</span><span style={{ color: COL.inner }}>内阻耗掉 {show ? fx(show.heat, 1) : '—'} W</span></div>
          <div className="mt-1 flex h-3 overflow-hidden rounded-full bg-white/10">{show && <><div className="transition-all duration-500" style={{ width: `${show.eta * 100}%`, background: COL.cur }} /><div className="transition-all duration-500" style={{ width: `${(1 - show.eta) * 100}%`, background: COL.inner }} /></>}</div>
          <table className="mt-3 w-full text-left text-[12.5px] tabular-nums">
            <thead className="text-white/50"><tr><th className="font-normal">R/Ω</th><th className="font-normal">I/A</th><th className="font-normal">P出/W</th><th className="font-normal">η</th></tr></thead>
            <tbody>{ROWS.map((r, i) => <tr key={r.R} className={cn(i < k ? 'text-white/85' : 'text-white/30', i === 3 && drawn && 'text-[#ffe9a8]')}><td>{r.R}</td><td>{i < k ? fx(r.I, 2) : '—'}</td><td>{i < k ? fx(r.P, 1) : '—'}</td><td>{i < k ? `${fx(r.eta * 100, 1)}%` : '—'}</td></tr>)}</tbody>
          </table>
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 'step'} onClick={step} disabled={k >= 6 || !settled}>减小外电阻</LabButton>
        <LabButton pulse={next === 'draw'} onClick={() => { setDrawn(true); T.check(id => id === 'peak' && k >= 6) }} disabled={k < 6 || drawn}>画 P–R 图线</LabButton>
        <LabButton pulse={next === 'eff'} onClick={() => { setEff(true); T.check(id => id === 'eff' && drawn) }} disabled={!drawn || eff}>看效率</LabButton>
      </>}
      extras={null}
    />
  )
}
