// 闭合电路 · 第 3 课 路端电压和负载：电子负载仪恒流，把旧电池的电流设成 0、0.5、1、2、4、8 A，每档记一次路端电压，画 U–I 图线；
// 读截距和斜率，把图线延长到横轴读短路电流（不真的短路）；换新电池再做一遍，两条线从纵轴上同一点出发，新电池的平得多。
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useSettled } from './anim'
import { Chart, type Dot, type Series } from './chart'
import { BAT, ELOAD } from './gear'
import { BENCH, BZ, COL, ST } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { I3, NEW, OLD, fitLine, fx, innerDrop, shortCurrent, terminal, type Cell } from './physics'
import { P3, Rig3, type Bat3 } from './scene3'
import { VOICE } from './voice'
import { Place } from './world'

const CELLS: Record<Bat3, Cell> = { old: OLD, new: NEW }
const NAME: Record<Bat3, string> = { old: '旧电池', new: '新电池' }
const PTS: Record<Bat3, [number, number][]> = { old: I3.map(I => [I, terminal(OLD.E, OLD.r, I)]), new: I3.map(I => [I, terminal(NEW.E, NEW.r, I)]) }
const FIT = { old: fitLine(PTS.old), new: fitLine(PTS.new) }
const ISC = { old: shortCurrent(OLD.E, OLD.r), new: shortCurrent(NEW.E, NEW.r) }
const TASKS: Task[] = [
  { id: 'old', text: '旧电池：电流从 0 加到 8 A，记六个点', note: `电流越大，路端电压越低：8 A 时只剩 ${fx(PTS.old[5][1], 2)} V` },
  { id: 'read', text: '看图线：读出纵轴截距和斜率，它们各是什么', note: `截距 ${fx(FIT.old.E, 1)} V 是电动势，斜率的绝对值 ${fx(FIT.old.r, 2)} Ω 是内阻` },
  { id: 'ext', text: '把图线延长到横轴：短路时电流有多大', note: `U = 0 时 I = E/r = ${fx(ISC.old)} A：电池两极不能直接用导线连` },
  { id: 'new', text: '换新电池再记六个点：两条线哪里一样、哪里不一样', note: `起点一样（电动势相同），新电池的线平得多：内阻只有 ${fx(NEW.r, 2)} Ω` },
]

export default function Lesson3() {
  const [bat, setBat] = useState<Bat3>('old')
  const [n, setN] = useState<Record<Bat3, number>>({ old: 0, new: 0 })
  const [read, setRead] = useState<Record<Bat3, boolean>>({ old: false, new: false })
  const [ext, setExt] = useState(false)
  const [sel, setSel] = useState<[Bat3, number] | null>(null)
  const T = useTasks('gewu:emf:3', TASKS)
  const settled = useSettled(`${bat}${n[bat]}`, 800)
  const k = n[bat] - 1, I = k >= 0 ? I3[k] : 0, U = terminal(CELLS[bat].E, CELLS[bat].r, I)
  const step = () => {
    if (n[bat] >= 6 || !settled) return
    const m = { ...n, [bat]: n[bat] + 1 }; setN(m); setSel([bat, m[bat] - 1])
    T.check(id => id === 'old' && m.old >= 6)
  }
  const doRead = () => { const r = { ...read, [bat]: true }; setRead(r); T.check(id => (id === 'read' && r.old) || (id === 'new' && r.new && n.new >= 6)) }
  const doExt = () => { setExt(true); T.check(id => id === 'ext' && read.old) }
  const resetAll = () => { setBat('old'); setN({ old: 0, new: 0 }); setRead({ old: false, new: false }); setExt(false); setSel(null); T.reset() }

  const task = T.current
  type Next = 'seg' | 'step' | 'read' | 'ext' | null
  const { hint, next, want }: { hint: string; next: Next; want?: Bat3 } = (() => {
    if (!task) return { hint: 'U = E − Ir：截距是电动势，斜率的绝对值是内阻。', next: null }
    const go = (b: Bat3): { hint: string; next: Next; want?: Bat3 } => {
      if (bat !== b) return { hint: `把负载仪接到${NAME[b]}上`, next: 'seg', want: b }
      if (n[b] < 6) return settled ? { hint: n[b] === 0 ? '从 0 A 开始，一档档加大电流，每档自动记一个点' : `加大电流到下一档：现在 ${fx(I, 1)} A，路端电压 ${fx(U, 2)} V`, next: 'step' } : { hint: '负载仪在调电流…', next: null }
      return { hint: '六个点都有了，读截距和斜率', next: 'read' }
    }
    if (task.id === 'old') return go('old')
    if (task.id === 'read') return bat !== 'old' ? { hint: '换回旧电池', next: 'seg', want: 'old' } : { hint: '六个点都有了，读截距和斜率', next: 'read' }
    if (task.id === 'ext') return { hint: '把图线延长到横轴，看短路电流', next: 'ext' }
    return go('new')
  })()

  // 图
  const xs: [number, number] = ext ? [0, 26] : [0, 9]
  const lines: Series[] = [], dots: Dot[] = []
  for (const b of ['old', 'new'] as Bat3[]) {
    const c = b === 'old' ? COL.old : COL.new
    if (read[b]) lines.push({ pts: [[0, FIT[b].E], [8, FIT[b].E - 8 * FIT[b].r]], color: c })
    if (read[b] && ext) lines.push({ pts: [[8, FIT[b].E - 8 * FIT[b].r], [Math.min(ISC[b], 30), Math.max(0, FIT[b].E - Math.min(ISC[b], 30) * FIT[b].r)]], color: c, dash: true })
    PTS[b].slice(0, n[b]).forEach(([x, y], i) => dots.push({ x, y, color: c, ring: sel?.[0] === b && sel[1] === i, onClick: () => setSel([b, i]) }))
  }
  if (ext && read.old) dots.push({ x: ISC.old, y: 0, color: '#ffffff', label: `${fx(ISC.old)} A` })
  const sp = sel ? PTS[sel[0]][sel[1]] : null
  const X = ST.l3, Y = BENCH.top, b = P3[bat]
  const labels: Label[] = [
    { id: 'u', at: [X + b[0], Y + BAT.h + 0.06, BZ + b[2]], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>路端电压</small>{fx(U, 2)} V</> },
    { id: 'i', at: [X + P3.load[0] - 0.085, Y + P3.load[1] + ELOAD.h + 0.03, BZ + P3.load[2] + ELOAD.d / 2], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>电流</small>{fx(I, 2)} A</> },
    { id: 'n1', at: [X + P3.old[0], Y, BZ + P3.old[2] + 0.06], ax: 0.5, name: true, className: 'scene-name translate-y-1', children: '旧电池' },
    { id: 'n2', at: [X + P3.new[0], Y, BZ + P3.new[2] + 0.06], ax: 0.5, name: true, className: 'scene-name translate-y-1', children: '新电池' },
    { id: 'n3', at: [X + P3.load[0] + 0.24, Y + P3.load[1] + 0.06, BZ + P3.load[2] + ELOAD.d / 2], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '电子负载仪 · 恒流' },
  ]
  return (
    <LabShell title="闭合电路" lessons={LESSONS} current="3" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['3'], VOICE)} actionsLabel="电子负载仪（恒流）"
      stage={<Place at="l3" labels={labels}><Rig3 bat={bat} amps={I} lines={[[`CC  ${fx(I, 2)} A`, '#ffd34d'], [`U  ${fx(U, 2)} V`]]} /></Place>}
      lesson={<LessonBlock no="3" title="路端电压和负载" concept="电流越大，路端电压越低" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>由 E = U + Ir 得路端电压 U = E − Ir。电流越大，内电压越大，路端电压越低。U–I 图线是一条向下斜的直线：纵轴截距（I = 0）是电动势，斜率的绝对值是内阻。</p>
          <p className="mt-3">外电路断开时 I = 0，U = E。外电路短路时 U = 0，电流 I = E/r，内阻小的电池短路电流很大，会烧坏电池甚至起火，所以绝不能把电池两极直接用导线连起来。这里的短路电流是把图线延长读出来的。</p>
          <p className="mt-3">点图上的点，看这一点的算式。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">两条图线都画完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">U = E − Ir：纵轴截距是电动势，斜率的绝对值是内阻</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">两只电池电动势一样，都是 {fx(OLD.E, 1)} V；旧电池内阻 {fx(OLD.r, 2)} Ω，带 8 A 负载时只剩 {fx(PTS.old[5][1], 0)} V，新电池还有 {fx(PTS.new[5][1], 1)} V。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex items-baseline justify-between"><h2 className="text-[12.5px] text-white/55">U–I 图线</h2><span className="text-[12.5px] text-white/55"><span style={{ color: COL.old }}>● 旧电池</span>　<span style={{ color: COL.new }}>● 新电池</span></span></div>
          <Chart xs={xs} ys={[0, 13]} xt={ext ? [0, 8, 16, 24] : [0, 2, 4, 6, 8]} yt={[0, 4, 8, 12]} xl="I / A" yl="U / V" lines={lines} dots={dots} h={176}
            over={({ X, Y }) => <>
              {(['old', 'new'] as Bat3[]).filter(b => read[b] && !ext).map(b => { const c = b === 'old' ? COL.old : COL.new, y8 = FIT[b].E - 8 * FIT[b].r; return <g key={b}>
                <polyline points={`${X(0)},${Y(FIT[b].E)} ${X(8)},${Y(FIT[b].E)} ${X(8)},${Y(y8)}`} fill="none" stroke={c} strokeWidth="1.2" strokeDasharray="3 3" />
                <text x={X(8) + 4} y={(Y(FIT[b].E) + Y(y8)) / 2 + 4} fontSize="10.5" fill={c}>ΔU {fx(innerDrop(CELLS[b].r, 8), 1)} V</text>
              </g> })}
              {(read.old || read.new) && <text x={X(0) + 6} y={Y(OLD.E) + 14} fontSize="10.5" fill="#fff">截距 {fx(OLD.E, 1)} V</text>}
              {ext && read.new && <text x={X(26) - 2} y={Y(10.4)} textAnchor="end" fontSize="10.5" fill={COL.new}>新电池要延长到 {fx(ISC.new)} A</text>}
            </>} />
          <p className="mt-1 text-center text-[13.5px] text-white/70 tabular-nums">{sp ? <>U = E − Ir = {fx(CELLS[sel![0]].E, 1)} − {fx(CELLS[sel![0]].r, 2)} × {fx(sp[0], 1)} = <b className="text-white">{fx(sp[1], 2)} V</b></> : '每加一档电流，这里列出这一点的算式'}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <ParamTile symbol="截距 E" value={read[bat] ? fx(FIT[bat].E, 1) : '—'} unit={`V · ${NAME[bat]}`} />
            <ParamTile symbol="|斜率| r" value={read[bat] ? fx(FIT[bat].r, 2) : '—'} unit={`Ω · ${NAME[bat]}`} />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ParamTile symbol="I短 旧" value={ext && read.old ? fx(ISC.old) : '—'} unit="A · E/r" />
            <ParamTile symbol="I短 新" value={ext && read.new ? fx(ISC.new) : '—'} unit="A · E/r" />
          </div>
          {ext && <p className="mt-2 text-[12.5px] text-[#ffb4a8]">短路电流只是把图线延长读出来的，不能真的这样接。</p>}
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 'step'} onClick={step} disabled={n[bat] >= 6 || !settled}>加大电流</LabButton>
        <LabButton pulse={next === 'read'} onClick={doRead} disabled={n[bat] < 6 || read[bat]}>读截距和斜率</LabButton>
        <LabButton pulse={next === 'ext'} onClick={doExt} disabled={!read.old || ext}>延长图线</LabButton>
      </>}
      extras={<Control label="电池"><Segmented label="电池" pulse={next === 'seg'} want={next === 'seg' ? want ?? null : null} value={bat} onChange={k => setBat(k as Bat3)} options={[{ value: 'old', label: '旧电池' }, { value: 'new', label: '新电池' }]} /></Control>}
    />
  )
}
