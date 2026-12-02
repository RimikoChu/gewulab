// 气体和热力学定律 · 第 2 课 气瓶怕晒（等容变化）：气瓶间里，一只 12 L 钢瓶泡在恒温水槽里，瓶口接着数字压力表。
// 把水温调到 7、27、47、67 ℃，各记一次压强；p–t 图线向左延长交在 −273 ℃，把横轴换成热力学温度，图线过原点。
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useSlide, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useKeys } from './keys'
import { COL } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { L2, bottlePressure, kelvin } from './physics'
import { BATH, BottleBath } from './station2'
import { Plot, Table, num } from './views'
import { VOICE } from './voice'
import { Place } from './world'

type Temp = (typeof L2.temps)[number]
const RATIO = bottlePressure(67) / bottlePressure(7)
const TASKS: Task[] = [
  { id: 'r27', text: '水温 27 ℃：记下瓶内压强', note: `${num(bottlePressure(27) / 1e6)} MPa` },
  { id: 'rest', text: '调到 7 ℃、47 ℃、67 ℃，各记一次', note: '每升 20 ℃，压强都涨 1.0 MPa：四个点在一条直线上，但不过原点' },
  { id: 'ext', text: '把 p–t 图线向左延长：和横轴交在多少摄氏度', note: '交在 −273 ℃：这条线是推出来的，气体到不了那么冷' },
  { id: 'kel', text: '把横轴换成热力学温度：图线过原点了吗', note: '过原点了：p 跟 T 成正比，p/T 四次都是 0.050 MPa/K' },
  { id: 'ratio', text: '水温从 7 ℃ 升到 67 ℃，摄氏度的数变成了将近 10 倍，压强变成了多少倍', note: `只是 ${num(RATIO, 2)} 倍：要看热力学温度 340 ÷ 280` },
]
const ORDER: Temp[] = [27, 7, 47, 67]
const mpa = (t: number) => bottlePressure(t) / 1e6

export default function Lesson2() {
  const [setT, setSetT] = useState<Temp>(27)
  const [rows, setRows] = useState<Temp[]>([])
  const [ext, setExt] = useState(false)
  const [kel, setKel] = useState(false)
  const T = useTasks('gewu:gas:2', TASKS)
  const t = useSlide(setT, 10), settled = Math.abs(t - setT) < 0.01
  const p = mpa(t), dup = rows.includes(setT)
  const heat = settled ? 0 : setT > t ? 1 : -1
  const record = () => {
    if (!settled || dup) return
    const next = [...rows, setT]; setRows(next)
    T.check(id => id === 'r27' ? next.includes(27) : id === 'rest' ? L2.temps.every(x => next.includes(x)) : false)
  }
  const extend = () => { if (rows.length < 4 || ext) return; setExt(true); T.check(id => id === 'ext') }
  const toK = () => { if (!ext || kel) return; setKel(true); T.check(id => id === 'kel' || id === 'ratio') }
  const resetAll = () => { setSetT(27); setRows([]); setExt(false); setKel(false); T.reset() }
  useKeys({ space: record, up: () => { const i = L2.temps.indexOf(setT); if (i < 3) setSetT(L2.temps[i + 1]) }, down: () => { const i = L2.temps.indexOf(setT); if (i > 0) setSetT(L2.temps[i - 1]) } })

  const task = T.current, want = ORDER.find(x => !rows.includes(x))
  const { hint, next }: { hint: string; next: 'temp' | 'record' | 'ext' | 'kel' | null } = (() => {
    if (!task) return { hint: '体积不变时，压强跟热力学温度成正比。算气体的题，温度要用开尔文。', next: null }
    if (want !== undefined) {
      if (setT !== want) return { hint: `把水温调到 ${want} ℃`, next: 'temp' }
      if (!settled) return { hint: `水温正在变到 ${setT} ℃…`, next: null }
      return { hint: `按“记录”：记下 ${setT} ℃ 时瓶内的压强`, next: 'record' }
    }
    if (!ext) return { hint: '按“延长图线”：把 p–t 图线向左延长到压强为零', next: 'ext' }
    return { hint: '按“换成热力学温度”：横轴改用开尔文', next: 'kel' }
  })()

  const pts = [...rows].sort((a, b) => a - b)
  const x = (c: number) => kel ? kelvin(c) : c
  const xr: [number, number] = kel ? [0, 400] : ext ? [-300, 100] : [-20, 80]
  const lines = rows.length >= 2 ? [
    ...(ext ? [{ pts: [[x(-273), 0], [x(pts[0]), mpa(pts[0])]] as [number, number][], color: COL.p, dash: true }] : []),
    { pts: [[x(pts[0]), mpa(pts[0])], [x(pts[pts.length - 1]), mpa(pts[pts.length - 1])]] as [number, number][], color: COL.p },
  ] : []
  const labels: Label[] = [
    { id: 'p', at: [BATH.x + 0.12, BATH.y0 + 0.012 + 0.75, BATH.z], ax: 0, className: 'scene-tag key -translate-y-full', children: <><small>瓶内压强 p</small>{num(p)} MPa</> },
    { id: 't', at: [BATH.x - BATH.w / 2 - 0.08, BATH.y0 + BATH.h + 0.02, BATH.z + 0.04], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>水温</small>{num(t, 0)} ℃ · {num(kelvin(t), 0)} K</> },
    { id: 'V', at: [BATH.x - 0.1, BATH.y0 + 0.3, BATH.z + 0.24], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>容积 V</small>12 L</> },
    { id: 'nBath', at: [BATH.x - 0.24, BATH.y0 + 0.04, BATH.z + 0.25], ax: 1, name: true, className: 'scene-name', children: '恒温水槽' },
    { id: 'nTank', at: [BATH.x + 0.11, BATH.y0 + 0.45, BATH.z + 0.1], name: true, className: 'scene-name', children: '12 L 钢瓶' },
  ]
  return (
    <LabShell title="气体和热力学定律" lessons={LESSONS} current="2" narration={voiced(NARRATION['2'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="记录和看图"
      stage={<Place at="l2" cur="bottle" labels={labels}><BottleBath t={t} setT={setT} p={p} heat={heat} /></Place>}
      lesson={<LessonBlock no="2" title="气瓶怕晒" concept="体积不变，压强跟热力学温度成正比" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>一定质量的气体，在体积不变的条件下，压强 p 与热力学温度 T 成正比，即 p/T = C，或 p₁/T₁ = p₂/T₂。这个规律叫<b className="text-white">查理定律</b>。</p>
          <p className="mt-3">p–t 图线（t 用摄氏度）是一条直线，但不过原点；把它延长到压强为零的地方，交在 −273 ℃。以这一点为零点的温度叫<b className="text-white">热力学温度</b>，单位开尔文（K），T = t + 273 K。</p>
          <p className="mt-3 text-[13.5px] text-white/65">延长线是推出来的：真实的气体到不了那么冷，早就变成液体了。这里把瓶里的空气按理想气体估算。气瓶不能放在太阳下暴晒，刚充完的气瓶是热的，放凉后压力表会回落。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四个温度都记完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">体积不变时，压强跟热力学温度成正比</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">p–t 图线延长到压强为零的地方是 −273 ℃，把它当作零点，就是热力学温度。从 7 ℃ 到 67 ℃，压强只变成 {num(RATIO, 2)} 倍。算气体的题，温度要用开尔文。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">p / T = C</div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums" style={{ color: COL.p }}>{num(p)}<span className="ml-1 text-[15px] font-medium text-white/55">MPa</span></div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="t" value={num(t, 0)} unit="℃ · 水温" />
            <ParamTile symbol="T" value={num(kelvin(t), 0)} unit="K" />
            <ParamTile symbol="V" value="12" unit="L · 容积不变" />
          </div>
          <p className="mt-4 text-[12.5px] text-white/55">{kel ? 'p–T 图（横轴是热力学温度）' : 'p–t 图（横轴是摄氏温度）'}</p>
          <Plot h={176} x={xr} y={[0, 18]} xTicks={kel ? [0, 100, 200, 300, 400] : ext ? [-273, -200, -100, 0, 100] : [-20, 0, 20, 40, 60, 80]} yTicks={[0, 6, 12, 18]} xLabel={kel ? 'T / K' : 't / ℃'} yLabel="p / MPa"
            lines={lines} dots={rows.map(c => ({ x: x(c), y: mpa(c), color: COL.p }))}
            mark={ext ? { x: x(-273), text: kel ? '0 K' : '−273 ℃', color: COL.hot } : null} />
          {rows.length > 0 && <Table heads={['t / ℃', 'T / K', 'p / MPa', 'p/T / (MPa/K)']} hi={kel ? 3 : undefined}
            rows={pts.map(c => [c, kelvin(c), num(mpa(c)), num(mpa(c) / kelvin(c), 3)])} />}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'record'} onClick={record} disabled={!settled || dup}>记录</LabButton>
        <LabButton pulse={next === 'ext'} onClick={extend} disabled={rows.length < 4 || ext}>延长图线</LabButton>
        <LabButton pulse={next === 'kel'} onClick={toK} disabled={!ext || kel}>换成热力学温度</LabButton>
      </>}
      extras={<Control label="水温"><Segmented label="水温" pulse={next === 'temp'} want={next === 'temp' && want !== undefined ? String(want) : null} value={String(setT)} onChange={v => setSetT(+v as Temp)} options={L2.temps.map(c => ({ value: String(c), label: `${c} ℃` }))} /></Control>}
    />
  )
}
