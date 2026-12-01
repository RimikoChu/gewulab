// 闭合电路 · 第 4 课 测电动势和内阻：一只没有标签的电池，电压表接在两端，电流表和滑动变阻器串联。闭合开关，
// 把滑片移到六个位置，各记一组 U、I；画直线，读纵轴截距（电动势）和斜率（内阻）；再把纵轴改成从 0 开始，看和横轴的交点变到哪里。
import { useEffect, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useSettled } from './anim'
import { Chart, type Dot } from './chart'
import { BAT, METER } from './gear'
import { BENCH, BZ, COL, ST } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { I4, U0_4, UNKNOWN, at4, axisIntercept, delta4, fitLine, fx, rheoPos, rheoR, row4 } from './physics'
import { P4, Rig4 } from './scene4'
import { VOICE } from './voice'
import { Place } from './world'

const ROWS = I4.map(I => row4(I))
const FIT = fitLine(ROWS.map(r => [r.I, r.U] as [number, number]))
const D4 = delta4()
const X10 = axisIntercept(FIT.E, FIT.r, U0_4), X0 = axisIntercept(FIT.E, FIT.r, 0)
const TASKS: Task[] = [
  { id: 'six', text: '闭合开关，移动滑片，记下六组 U、I', note: '电流越大，电压表的读数越小；六个点排在一条直线上' },
  { id: 'E', text: '描点、画直线：读出纵轴截距，这只电池的电动势是多少', note: `直线和纵轴交在 ${fx(FIT.E, 1)} V：这就是电动势` },
  { id: 'r', text: '在直线上取两个离得远的点算斜率：内阻是多少', note: `(${fx(ROWS[0].U, 2)} − ${fx(ROWS[5].U, 2)}) ÷ (${fx(ROWS[5].I, 2)} − ${fx(ROWS[0].I, 2)}) = ${fx(FIT.r, 2)} Ω` },
  { id: 'axis', text: `把纵轴改成从 0 开始：原来和横轴的交点 ${fx(X10, 2)} A 是短路电流吗`, note: `不是。纵轴从 0 画起，交点在 ${fx(X0, 2)} A，这才是短路电流` },
]

export default function Lesson4() {
  const [on, setOn] = useState(false)
  const [n, setN] = useState(0)
  const [drawn, setDrawn] = useState(false)
  const [zero, setZero] = useState(false)
  const [drag, setDrag] = useState<number | null>(null)
  const T = useTasks('gewu:emf:4', TASKS)
  const settled = useSettled(String(n), 1100)
  const cur = n > 0 ? ROWS[n - 1] : null
  const live = drag !== null && on ? at4(rheoR(Math.min(drag, 0.95))) : null
  const pos = drag ?? (cur ? rheoPos(cur.R) : 0)
  const shown = live ?? (on && cur ? cur : null)
  const step = () => { if (n >= 6 || (n > 0 && !settled)) return; setOn(true); const m = n + 1; setN(m); setDrag(null) }
  // 滑片到位、读数稳住了才算记下一组
  const rec = settled ? n : Math.max(0, n - 1)
  useEffect(() => { if (rec >= 6) T.check(id => id === 'six') }, [rec])   // eslint-disable-line react-hooks/exhaustive-deps
  const resetAll = () => { setOn(false); setN(0); setDrawn(false); setZero(false); setDrag(null); T.reset() }

  const task = T.current
  type Next = 'step' | 'draw' | 'zero' | null
  const { hint, next }: { hint: string; next: Next } = (() => {
    if (!task) return { hint: '画出 U–I 直线：截距是电动势，斜率的绝对值是内阻。', next: null }
    if (rec < 6) {
      if (n > rec) return { hint: '滑片在动，等读数稳住…', next: null }
      return { hint: n === 0 ? '闭合开关，把滑片移到第一个位置，记下 U 和 I' : `移动滑片到下一个位置：已经记了 ${rec} 组`, next: 'step' }
    }
    if (!drawn) return { hint: '六组都记了，描点、画直线', next: 'draw' }
    return { hint: '读图先看纵轴从哪里开始。把纵轴改成从 0 开始', next: 'zero' }
  })()

  const y0 = zero ? 0 : U0_4
  const dots: Dot[] = ROWS.slice(0, rec).map(r => ({ x: r.I, y: r.U, color: COL.unk }))
  if (live) dots.push({ x: live.I, y: live.U, color: '#ffffff', ring: true })
  const X = ST.l4, Y = BENCH.top
  const labels: Label[] = [
    { id: 'u', at: [X + P4.volt[0] - 0.05, Y + METER.h + 0.05, BZ + P4.volt[2] + 0.1], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: shown ? 1 : 0 }, children: <><small>U</small>{shown ? fx(shown.U, 2) : ''} V</> },
    { id: 'i', at: [X + P4.amm[0] - 0.03, Y + METER.h + 0.05, BZ + P4.amm[2] + 0.1], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: shown ? 1 : 0 }, children: <><small>I</small>{shown ? fx(shown.I, 2) : ''} A</> },
    { id: 'n1', at: [X + P4.bat[0] - BAT.w / 2, Y + 0.04, BZ + P4.bat[2] + 0.05], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '待测电池（没有标签）' },
    { id: 'n2', at: [X + P4.rheo[0], Y + 0.2, BZ + P4.rheo[2]], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '滑动变阻器 · 滑片可以拖' },
    { id: 'n3', at: [X + P4.knife[0], Y, BZ + P4.knife[2] + 0.04], ax: 0.5, name: true, className: 'scene-name translate-y-1', children: '开关' },
  ]
  return (
    <LabShell title="闭合电路" lessons={LESSONS} current="4" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['4'], VOICE)} actionsLabel="伏安法"
      stage={<Place at="l4" labels={labels}><Rig4 on={on} pos={pos} I={shown?.I ?? 0} volts={shown ? fx(shown.U, 2) : on ? fx(UNKNOWN.E, 2) : '0.00'} amps={shown ? fx(shown.I, 2) : '0.00'} rows={ROWS.slice(0, rec).map(r => [r.I, r.U] as [number, number])} onDrag={p => on ? setDrag(p) : undefined} /></Place>}
      lesson={<LessonBlock no="4" title="测电动势和内阻" concept="画出 U–I 直线：截距是 E，斜率是 r" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>实验原理是 U = E − Ir。电压表测路端电压 U，电流表测电流 I，用滑动变阻器改变外电阻，测出多组 U、I。闭合开关前，滑片放在接入电阻最大的一端。</p>
          <p className="mt-3">在 U–I 坐标系里描点，画一条直线，让尽量多的点落在线上、其余的点均匀分在两侧。直线和纵轴的交点是电动势；在直线上取两个离得远的点，斜率的绝对值 ΔU/ΔI 就是内阻。多测几组、画一条直线，可以减小偶然误差，比只测两组解方程可靠。</p>
          <p className="mt-3">为了把点画得开，纵轴常常不从 0 开始。这时直线和横轴的交点不是短路电流，内阻也不能用“纵轴截距 ÷ 横轴截距”来算。</p>
          <p className="mt-3">滑片可以直接拖，停在任意位置看读数，拖的时候不记录。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">这只电池测出来了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">电动势 {fx(FIT.E, 1)} V，内阻 {fx(FIT.r, 2)} Ω</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">多测几组、画一条直线，比只测两组解方程可靠。读图先看纵轴从哪里开始：不是从 0 开始时，和横轴的交点不是短路电流。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex items-baseline justify-between"><h2 className="text-[12.5px] text-white/55">U–I 图线（纵轴从 {y0} V 开始）</h2></div>
          <Chart xs={zero ? [0, 17] : [0, 3.5]} ys={[y0, 13]} xt={zero ? [0, 4, 8, 12, 16] : [0, 1, 2, 3]} yt={zero ? [0, 4, 8, 12] : [10, 11, 12, 13]} xl="I / A" yl="U / V" dots={dots} h={186}
            lines={drawn ? [{ pts: [[0, FIT.E], [zero ? X0 : X10, y0]], color: COL.unk }] : []}
            over={({ X, Y }) => drawn ? <>
              <text x={X(0) + 5} y={Y(FIT.E) - 6} fontSize="10.5" fill="#fff">截距 {fx(FIT.E, 1)} V</text>
              {!zero && <><polyline points={`${X(ROWS[0].I)},${Y(ROWS[0].U)} ${X(ROWS[5].I)},${Y(ROWS[0].U)} ${X(ROWS[5].I)},${Y(ROWS[5].U)}`} fill="none" stroke="#ffe9a8" strokeWidth="1.2" strokeDasharray="3 3" />
                <text x={(X(ROWS[0].I) + X(ROWS[5].I)) / 2} y={Y(ROWS[0].U) - 5} textAnchor="middle" fontSize="10.5" fill="#ffe9a8">ΔI = {fx(D4.dI, 2)} A</text>
                <text x={X(ROWS[5].I) + 4} y={(Y(ROWS[0].U) + Y(ROWS[5].U)) / 2} fontSize="10.5" fill="#ffe9a8">ΔU = {fx(D4.dU, 2)} V</text></>}
              <circle cx={X(zero ? X0 : X10)} cy={Y(y0)} r="4.5" fill="#fff" />
              <text x={X(zero ? X0 : X10) - 4} y={Y(y0) - 8} textAnchor="end" fontSize="10.5" fill="#fff">交横轴 {fx(zero ? X0 : X10, 2)} A</text>
            </> : null} />
          <table className="mt-2 w-full text-left text-[13px] tabular-nums">
            <thead className="text-[12px] text-white/50"><tr><th className="font-normal">组</th><th className="font-normal">I/A</th><th className="font-normal">U/V</th></tr></thead>
            <tbody>{ROWS.map((r, i) => <tr key={i} className={i < rec ? 'text-white/85' : 'text-white/30'}><td>{i + 1}</td><td>{i < rec ? fx(r.I, 2) : '—'}</td><td>{i < rec ? fx(r.U, 2) : '—'}</td></tr>)}</tbody>
          </table>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <ParamTile symbol="E" value={drawn ? fx(FIT.E, 1) : '?'} unit="V · 纵轴截距" />
            <ParamTile symbol="r" value={drawn ? fx(FIT.r, 2) : '?'} unit="Ω · |ΔU/ΔI|" />
          </div>
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 'step'} onClick={step} disabled={n >= 6 || n > rec}>移动滑片</LabButton>
        <LabButton pulse={next === 'draw'} onClick={() => { setDrawn(true); T.check(id => (id === 'E' || id === 'r') && rec >= 6) }} disabled={rec < 6 || drawn}>画直线</LabButton>
        <LabButton pulse={next === 'zero'} onClick={() => { const z = !zero; setZero(z); if (z) T.check(id => id === 'axis' && drawn) }} disabled={!drawn}>{zero ? '纵轴从 10 V 开始' : '纵轴从 0 开始'}</LabButton>
      </>}
      extras={null}
    />
  )
}
