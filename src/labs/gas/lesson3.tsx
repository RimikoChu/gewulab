// 气体和热力学定律 · 第 3 课 加热会膨胀（等压变化）：检验台上，一只竖直的校验气缸泡在水浴里，活塞连同配重 20 kg，可以无摩擦地上下滑动。
// 先用活塞的质量和面积算出缸内的压强；再把水浴调到 27、47、67、87 ℃，各记一次活塞高度和体积。压强表的数从头到尾不动。
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useSlide, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useKeys } from './keys'
import { COL, TOP } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { L3, L3P, benchVolume, benchWork, kelvin, pistonHeight } from './physics'
import { BENCH, Bench, KF } from './station3'
import { Plot, Table, num, p5 } from './views'
import { VOICE } from './voice'
import { Place } from './world'

type Temp = (typeof L3.temps)[number]
const TASKS: Task[] = [
  { id: 'p', text: '用活塞的质量和面积算出缸内的压强，和压强表对一对', note: `p = p₀ + mg/S = ${p5(L3P)} × 10⁵ Pa，和表上一样` },
  { id: 'r27', text: '水温 27 ℃：记下活塞高度和体积', note: `活塞高 ${num(pistonHeight(27) * 100)} cm，体积 ${num(benchVolume(27), 2)} L` },
  { id: 'rest', text: '调到 47 ℃、67 ℃、87 ℃，各记一次', note: '每升 20 ℃，活塞都升 2.0 cm' },
  { id: 'pconst', text: '看压强表：加热的过程中压强变了吗', note: `没变，一直是 ${p5(L3P)} × 10⁵ Pa：活塞能自由移动，压强由外面定住` },
  { id: 'line', text: '看 V–T 图线：延长后过原点吗', note: '过原点：V 跟 T 成正比，V/T 四次都是 0.010 L/K' },
]
const ORDER: Temp[] = [27, 47, 67, 87]

export default function Lesson3() {
  const [setT, setSetT] = useState<Temp>(27)
  const [rows, setRows] = useState<Temp[]>([])
  const [arrows, setArrows] = useState(false)
  const T = useTasks('gewu:gas:3', TASKS)
  const t = useSlide(setT, 8), settled = Math.abs(t - setT) < 0.01
  const h = pistonHeight(t), V = benchVolume(t), dup = rows.includes(setT)
  const calc = () => { setArrows(a => !a); T.check(id => id === 'p') }
  const record = () => {
    if (!settled || dup) return
    const next = [...rows, setT]; setRows(next)
    T.check(id => id === 'r27' ? next.includes(27) : id === 'rest' || id === 'line' ? L3.temps.every(x => next.includes(x)) : id === 'pconst' ? next.length >= 2 : false)
  }
  const resetAll = () => { setSetT(27); setRows([]); setArrows(false); T.reset() }
  useKeys({ space: record, up: () => { const i = L3.temps.indexOf(setT); if (i < 3) setSetT(L3.temps[i + 1]) }, down: () => { const i = L3.temps.indexOf(setT); if (i > 0) setSetT(L3.temps[i - 1]) } })

  const task = T.current, want = ORDER.find(x => !rows.includes(x))
  const { hint, next }: { hint: string; next: 'calc' | 'temp' | 'record' | null } = (() => {
    if (!task) return { hint: '压强不变时，体积跟热力学温度成正比。', next: null }
    if (!T.done.p) return { hint: '按“算缸内压强”（也可以点活塞），看活塞受到哪几个力', next: 'calc' }
    if (want === undefined) return { hint: '看 V–T 图线', next: null }
    if (setT !== want) return { hint: `把水温调到 ${want} ℃`, next: 'temp' }
    if (!settled) return { hint: `水浴正在升到 ${setT} ℃，看活塞…`, next: null }
    return { hint: `按“记录”：记下 ${setT} ℃ 时活塞的高度和体积`, next: 'record' }
  })()

  const pts = [...rows].sort((a, b) => a - b), y0 = BENCH.base
  const labels: Label[] = [
    { id: 'p', at: [BENCH.x + 0.3, y0 + 0.36, BENCH.z + 0.06], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>缸内压强 p</small>{p5(L3P)} × 10⁵ Pa</> },
    { id: 'h', at: [BENCH.x - 0.14, y0 + h, BENCH.z + 0.18], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>活塞高 h</small>{num(h * 100)} cm</> },
    { id: 't', at: [BENCH.x + 0.15, TOP + 0.3, BENCH.z - 0.08], ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>水温</small>{num(t, 0)} ℃ · {num(kelvin(t), 0)} K</> },
    { id: 'F0', at: [BENCH.x - 0.04, y0 + h + 0.03 + 1e5 * L3.S * KF, BENCH.z + 0.06], ax: 1, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: arrows ? 1 : 0 }, children: <><small>大气压力</small>1000 N</> },
    { id: 'Fg', at: [BENCH.x + 0.04, y0 + h + 0.03 + L3.m * 10 * KF + 0.12, BENCH.z + 0.06], ax: 0, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: arrows ? 1 : 0 }, children: <><small>重力</small>200 N</> },
    { id: 'Fp', at: [BENCH.x + 0.06, y0 + h - 0.12, BENCH.z + 0.06], ax: 0, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: arrows ? 1 : 0 }, children: <><small>气体的压力</small>1200 N</> },
    { id: 'nW', at: [BENCH.x + 0.1, y0 + h + 0.24, BENCH.z], name: true, className: 'scene-name', children: '活塞和配重 · 共 20 kg' },
    { id: 'nS', at: [BENCH.x - 0.07, y0 + 0.04, BENCH.z + 0.17], ax: 1, name: true, className: 'scene-name', children: '内截面积 100 cm²' },
  ]
  return (
    <LabShell title="气体和热力学定律" lessons={LESSONS} current="3" narration={voiced(NARRATION['3'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="校验气缸"
      stage={<Place at="l3" cur="bench" labels={labels}><Bench h={h} t={t} heat={!settled} arrows={arrows} p={L3P / 1e5} onPiston={calc} /></Place>}
      lesson={<LessonBlock no="3" title="加热会膨胀" concept="压强不变，体积跟热力学温度成正比" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>一定质量的气体，在压强不变的条件下，体积 V 与热力学温度 T 成正比，即 V/T = C，或 V₁/T₁ = V₂/T₂。这个规律叫<b className="text-white">盖-吕萨克定律</b>。</p>
          <p className="mt-3">活塞能自由移动时，它受力平衡：p S = p₀ S + mg，所以缸内压强 p = p₀ + mg/S，由大气压和活塞的重量决定，跟温度没有关系。这里 S = 100 cm²，m = 20 kg，g 取 10 m/s²。</p>
          <p className="mt-3 text-[13.5px] text-white/65">从 27 ℃ 加热到 87 ℃，气体顶着活塞向上推了 0.60 L，对外做的功 pΔV = {num(benchWork(), 0)} J。第 6 课还会用到“气体膨胀对外做功”。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四个温度都记完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">压强不变时，体积跟热力学温度成正比</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">每升高 20 K，体积都增加 0.20 L。缸里的压强一直是 {p5(L3P)} × 10⁵ Pa，由大气压和活塞的重量决定，跟温度没有关系。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">V / T = C</div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums" style={{ color: COL.V }}>{num(V, 2)}<span className="ml-1 text-[15px] font-medium text-white/55">L</span></div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="T" value={num(kelvin(t), 0)} unit={`K · ${num(t, 0)} ℃`} />
            <ParamTile symbol="h" value={num(h * 100)} unit="cm" />
            <ParamTile symbol="p" value={p5(L3P)} unit="× 10⁵ Pa · 不变" />
          </div>
          {arrows && <p className="row-in mt-3 rounded-lg bg-white/8 px-3 py-2 text-[13.5px] leading-relaxed text-white/85">p = p₀ + mg/S = 1.0 × 10⁵ + 20 × 10 ÷ 0.010 = <b className="text-white">{p5(L3P)} × 10⁵ Pa</b></p>}
          <p className="mt-4 text-[12.5px] text-white/55">V–T 图</p>
          <Plot h={170} x={[0, 400]} y={[0, 4]} xTicks={[0, 100, 200, 300, 400]} yTicks={[0, 1, 2, 3, 4]} xLabel="T / K" yLabel="V / L"
            lines={rows.length === 4 ? [{ pts: [[0, 0], [300, benchVolume(27)]], color: COL.V, dash: true }, { pts: [[300, benchVolume(27)], [360, benchVolume(87)]], color: COL.V }] : []}
            dots={rows.map(c => ({ x: kelvin(c), y: benchVolume(c), color: COL.V }))} />
          {rows.length > 0 && <Table heads={['t / ℃', 'T / K', 'h / cm', 'V / L', 'V/T / (L/K)']} hi={rows.length === 4 ? 4 : undefined}
            rows={pts.map(c => [c, kelvin(c), num(pistonHeight(c) * 100), num(benchVolume(c), 2), num(benchVolume(c) / kelvin(c), 3)])} />}
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 'calc'} onClick={calc}>{arrows ? '收起力的箭头' : '算缸内压强'}</LabButton>
        <LabButton primary pulse={next === 'record'} onClick={record} disabled={!settled || dup}>记录</LabButton>
      </>}
      extras={<Control label="水温"><Segmented label="水温" pulse={next === 'temp'} want={next === 'temp' && want !== undefined ? String(want) : null} value={String(setT)} onChange={v => setSetT(+v as Temp)} options={L3.temps.map(c => ({ value: String(c), label: `${c} ℃` }))} /></Control>}
    />
  )
}
