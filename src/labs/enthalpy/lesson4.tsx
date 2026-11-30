// 化学反应与热能 · 第 4 课 测中和反应的反应热（样板课）：化验台中间。简易量热计朝镜头剖开：玻璃内筒里是 50 mL 0.50 mol/L 盐酸，
// 外面一只外筒，中间填着隔热泡沫；杯盖上插着温度计和环形玻璃搅拌器。右边一只 50 mL 量筒，盛 0.55 mol/L 氢氧化钠溶液。
// 量初温 → 一次倒入、盖好、搅拌 → 读最高温度；做三次取平均，算 ΔH；再不盖杯盖做一次比较。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { CAL, Calorimeter, GlassRod, Glove, GradCylinder, ReagentBottle, Thermometer, thermoY } from './gear'
import { Puffs, Stream } from './fx'
import { LESSONS, goLesson } from './lessons'
import { ease, lerp, seg, useRun } from './parts'
import { C_W, NEUT, heat, meanDt, nBase, nWater, neutCurve, neutralizationDH, round, signed } from './physics'
import { BZ, ST, TOP, u, type V3 } from './layout'
import { resetLive } from './live'
import { Place } from './world'

const X0 = ST.l4, Y = TOP, Z = BZ + 0.35
const CAL_AT: V3 = [X0, Y, Z + u(0.01)]
const CYL_AT: V3 = [X0 + u(0.13), Y, Z - u(0.05)]
const TH = { lo: 10, hi: 30, len: 0.2 }
const POUR = 8          // 一次“倒入并搅拌”的时长（s），曲线上对应混合后的 0–40 s
const SIM = 40
type Lid = 'on' | 'off'
const TASKS: Task[] = [
  { id: 't1', text: '量两种溶液的温度，得到初温 20.0 ℃', note: '盐酸 20.0 ℃，氢氧化钠溶液 20.0 ℃，取平均：初温 20.0 ℃' },
  { id: 'pour', text: '把氢氧化钠溶液一次倒入，盖好、搅拌，读出最高温度', note: '最高 23.4 ℃，温升 3.4 ℃' },
  { id: 'three', text: '再做两次，三次的温升取平均（3.4 ℃）', note: '三次温升 3.4、3.3、3.5 ℃，平均 3.4 ℃' },
  { id: 'dh', text: '算出 ΔH = −56.8 kJ/mol，和 −57.3 kJ/mol 比一比', note: 'Q = 4.18 × 100 × 3.4 = 1421 J；ΔH = −1.42 kJ ÷ 0.025 mol = −56.8 kJ/mol，比 −57.3 少一点：有热量散失' },
  { id: 'open', text: '换成“不盖杯盖”做一次：温升只有 3.0 ℃，算出来偏了多少', note: '不盖杯盖，热量从杯口散失：温升 3.0 ℃，ΔH = −50.2 kJ/mol，偏小得更多' },
]

export default function Lesson4() {
  const [lid, setLid] = useState<Lid>('on')
  const [t1, setT1] = useState(false)
  const [runs, setRuns] = useState<{ lid: Lid; peak: number }[]>([])
  const [poured, setPoured] = useState(false)          // 这一轮倒过了，等着读最高温度
  const [calc, setCalc] = useState<Record<Lid, boolean>>({ on: false, off: false })
  const [cut, setCut] = useState(true)
  const T = useTasks('gewu:enthalpy:4', TASKS)
  useEffect(() => { resetLive() }, [])
  const measure = useRun(3.6, () => { setT1(true); T.check(id => id === 't1') })
  const mix = useRun(POUR, () => setPoured(true))
  const busy = measure.busy || mix.busy
  const onRuns = runs.filter(r => r.lid === 'on'), offRuns = runs.filter(r => r.lid === 'off')
  const nOn = onRuns.length
  const peakNext = lid === 'on' ? NEUT.peaks[Math.min(2, nOn)] : NEUT.open
  const record = () => {
    if (!poured) return
    const r = [...runs, { lid, peak: peakNext }]; setRuns(r); setPoured(false)
    const on = r.filter(x => x.lid === 'on').length
    T.check(id => (id === 'pour' && on >= 1) || (id === 'three' && on >= 3))
  }
  const compute = () => { setCalc(c => ({ ...c, [lid]: true })); T.check(id => (id === 'dh' && lid === 'on') || (id === 'open' && lid === 'off')) }
  const pour = () => { if (busy || poured || !t1) return; mix.run() }
  const resetAll = () => { measure.snap(0); mix.snap(0); setLid('on'); setT1(false); setRuns([]); setPoured(false); setCalc({ on: false, off: false }); setCut(true); T.reset() }

  // 温度：混合以后按曲线走（示意时间压缩：8 s 走完曲线上的 40 s）
  const simT = mix.busy ? mix.t / POUR * SIM : poured ? SIM : 0
  const curT = poured ? peakNext : mix.busy ? neutCurve(Math.min(28, Math.max(0, simT - 3)), peakNext, lid === 'on') : NEUT.t1
  const lidOn = lid === 'on' && !(mix.busy && mix.t < 2.2)
  const level = mix.busy ? lerp(0.0155, 0.031, ease(seg(mix.t, 0.8, 2.0))) : poured ? 0.031 : 0.0155
  const stir = mix.busy && mix.t > 2.2 ? 0.5 + 0.5 * Math.sin(mix.t * 9) : 0
  const cylFill = mix.busy ? 50 * (1 - ease(seg(mix.t, 0.8, 2.0))) : poured ? 0 : 50
  // 量筒：手套提起、倾斜，往内筒里倒，再放回去
  const pk = mix.busy ? ease(seg(mix.t, 0, 0.8)) - ease(seg(mix.t, 2.0, 2.6)) : 0
  const cylPos: V3 = [lerp(CYL_AT[0], CAL_AT[0] + u(0.045), pk), CYL_AT[1] + u(0.15) * pk, lerp(CYL_AT[2], CAL_AT[2] - u(0.01), pk)]
  const tilt = 1.9 * ease(seg(mix.t, 0.6, 1.0)) * (mix.busy && mix.t < 2.1 ? 1 : 0)
  const mouth: V3 = [cylPos[0] - u(0.2) * Math.sin(tilt) * 0.95, cylPos[1] + u(0.2) * Math.cos(tilt), cylPos[2]]
  const cleaning = mix.busy && runs.length > 0 && mix.t < 0.7
  const allOn = nOn >= 3

  const task = T.current
  const wantLid: Lid = T.done.dh ? 'off' : 'on'
  const { hint, next }: { hint: string; next: 'measure' | 'pour' | 'record' | 'calc' | 'lid' | null } = !task ? { hint: '量热就是三件事：别让热跑掉，读准最高温度，除以生成的水的物质的量。', next: null }
    : measure.busy ? { hint: '量盐酸的温度；温度计冲洗干净、擦干，再量氢氧化钠溶液的温度…', next: null }
    : cleaning ? { hint: '内筒和温度计洗净擦干，重新量好 50 mL 盐酸…', next: null }
    : mix.busy ? { hint: mix.t < 2.2 ? '把氢氧化钠溶液一次迅速倒入内筒…' : lid === 'on' ? '盖好杯盖，上下搅动，盯着温度计…' : '杯盖没盖，上下搅动，盯着温度计…', next: null }
    : !t1 ? { hint: '先量两种溶液的温度', next: 'measure' }
    : lid !== wantLid ? { hint: '换成“不盖杯盖”再做一次', next: 'lid' }
    : poured ? { hint: '温度计不再上升了。记录最高温度', next: 'record' }
    : lid === 'on' && allOn && !calc.on ? { hint: '三次都做完了。算出 ΔH', next: 'calc' }
    : lid === 'on' ? { hint: nOn === 0 ? '把氢氧化钠溶液一次倒入量热计，盖好杯盖，搅拌' : `再做一次：第 ${nOn + 1} 次`, next: 'pour' }
    : offRuns.length === 0 ? { hint: '不盖杯盖，倒入氢氧化钠溶液，搅拌', next: 'pour' }
    : { hint: '算出不盖杯盖时的 ΔH', next: 'calc' }

  const rises = onRuns.map(r => round(r.peak - NEUT.t1, 1)), mean = rises.length ? round(meanDt(rises), 1) : 0
  const offRise = offRuns.length ? round(offRuns[0].peak - NEUT.t1, 1) : 0
  const showDt = lid === 'on' ? mean : offRise
  const Q = heat(C_W, NEUT.mass, showDt), dh = neutralizationDH(showDt, NEUT.mass, nWater())
  const thermoAt: V3 = [CAL_AT[0] + u(CAL.therm[0]), Y + u(0.014), CAL_AT[2] + u(CAL.therm[1])]
  const labels: Label[] = [
    { id: 't', at: [thermoAt[0] - u(0.008), thermoAt[1] + u(thermoY(curT, TH.lo, TH.hi, TH.len)), thermoAt[2]], ax: 1, className: 'scene-tag key -translate-y-1/2', children: <><small>温度</small>{(mix.busy || poured || t1 ? curT : NEUT.t1).toFixed(1)} ℃</> },
    { id: 'n1', at: [CAL_AT[0] - u(0.065), Y + u(0.06), CAL_AT[2]], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '隔热层' },
    { id: 'n2', at: [CAL_AT[0] - u(0.03), Y + u(0.03), CAL_AT[2] + u(0.01)], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '内筒 · 盐酸' },
    { id: 'n3', at: [CAL_AT[0] + u(0.07), Y + u(0.118), CAL_AT[2]], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '杯盖' },
    { id: 'n4', at: [CAL_AT[0] + u(CAL.stir[0]) + u(0.006), Y + u(0.17), CAL_AT[2]], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '环形玻璃搅拌器' },
    { id: 'n5', at: [CYL_AT[0], Y - u(0.004), CYL_AT[2] + u(0.03)], ax: 0.8, name: true, className: 'scene-name', children: '氢氧化钠溶液 0.55 mol/L' },
  ]
  // 温度–时间曲线：横轴混合后 0–60 s，纵轴 19.5–24 ℃
  const W = 286, H = 150, px = (t: number) => 30 + t / 60 * (W - 40), py = (c: number) => 10 + (24 - c) / 4.5 * (H - 34)
  const curve = (peak: number, lidOn: boolean, upto = 60) => Array.from({ length: 61 }, (_, i) => i).filter(i => i <= upto).map(i => `${px(i).toFixed(1)},${py(neutCurve(Math.max(0, i - 3), peak, lidOn)).toFixed(1)}`).join(' ')
  return (
    <LabShell title="化学反应与热能" lessons={LESSONS} current="4" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['4'], VOICE)} actionsLabel={lid === 'on' ? `盖好杯盖 · 第 ${Math.min(3, nOn + (poured ? 1 : 0)) || 1} 次` : '不盖杯盖'}
      stage={<Place at="l4" labels={labels}>
        <group position={CAL_AT} onClick={e => { e.stopPropagation(); setCut(c => !c) }}>
          <Calorimeter cut={cut} level={level} lid={lidOn} stir={stir} />
        </group>
        <group position={thermoAt}><Thermometer t={curT} lo={TH.lo} hi={TH.hi} len={TH.len} /></group>
        <group position={cylPos} rotation-z={tilt}>
          <GradCylinder fill={cylFill} tag="碱" band="#2f6fb3" />
          {pk > 0.05 && <group position={[u(0.0), u(0.09), 0]} rotation={[0, 0.4, -Math.PI / 2]}><Glove s={u(0.0042)} /></group>}
        </group>
        <Stream top={mouth} bottom={[CAL_AT[0] + u(0.004), Y + u(0.03), CAL_AT[2]]} r={u(0.003)} on={mix.busy && mix.t > 0.95 && mix.t < 1.9} color="#dceef2" opacity={0.55} />
        {lid === 'off' && <Puffs at={[CAL_AT[0], Y + u(0.1), CAL_AT[2]]} on={(mix.busy && mix.t > 2) || poured} opt={{ rate: 4, life: 2.6, size: [u(0.02), u(0.07)], speed: u(0.035), color: '#f4f4f0', opacity: 0.18, spread: 0.35 }} />}
        <group position={[X0 - u(0.14), Y, Z - u(0.08)]}><GradCylinder fill={0} tag="酸" band="#c23a3a" /></group>
        <group position={[X0 - u(0.24), Y, Z - u(0.08)]}><ReagentBottle label="盐酸" band="#c23a3a" sub="0.50 mol/L" /></group>
        <group position={[X0 + u(0.24), Y, Z - u(0.08)]}><ReagentBottle label="氢氧化钠" band="#2f6fb3" sub="0.55 mol/L" /></group>
        <group position={[X0 - u(0.1), Y + u(0.003), Z + u(0.08)]} rotation={[0, 0.3, Math.PI / 2]}><GlassRod len={0.18} /></group>
      </Place>}
      lesson={<LessonBlock no="4" title="测中和反应的反应热" concept="量出温度升了多少，就能算出反应热" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>在稀溶液中，强酸和强碱发生中和反应生成 1 mol 水时，放出 57.3 kJ 的热量。用简易量热计可以测出它。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>初温取盐酸和氢氧化钠溶液温度的平均值；量完酸要把温度计冲洗干净、擦干再量碱</li>
            <li>氢氧化钠稍过量（0.55 mol/L），让盐酸完全反应；生成的水按盐酸算：0.025 mol</li>
            <li>Q = c·m·Δt，溶液按 100 g、比热容 4.18 J/(g·℃)；ΔH = −Q ÷ n(H₂O)</li>
            <li>减少热量散失：隔热层、盖好杯盖、一次迅速倒入、搅拌、读最高温度；多次测量取平均</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">不计量热计本身吸收的热。三次的读数是设定好的示意数据。</p>
        </>} />}
      finale={T.finale && (
        <Panel className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四次测量做完了</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">量热就是三件事：别让热跑掉，读准最高温度，除以生成的水的物质的量</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">盖好杯盖：ΔH = −56.8 kJ/mol；不盖杯盖：−50.2 kJ/mol；公认值 −57.3 kJ/mol</p>
        </Panel>
      )}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">{calc[lid] ? (lid === 'on' ? '中和反应的反应热（盖好杯盖）' : '不盖杯盖测出的反应热') : '温度计读数'}</div>
            <div className="mt-1 text-[40px] leading-none font-bold tracking-tight tabular-nums">{calc[lid] ? <>{signed(round(dh, 1), 1)}<span className="ml-1 text-[15px] font-medium text-white/55">kJ/mol</span></> : <>{curT.toFixed(1)}<span className="ml-1 text-[15px] font-medium text-white/55">℃</span></>}</div>
            <div className="mt-1 text-[13px] text-white/60">{calc[lid] ? `公认值 ${signed(NEUT.known, 1)} kJ/mol` : `初温 t₁ = ${t1 ? NEUT.t1.toFixed(1) + ' ℃' : '—'}`}</div>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-1.5 text-center text-[13px] tabular-nums">
            {[0, 1, 2].map(i => <div key={i} className="rounded-lg bg-white/8 px-1 py-1.5"><div className="text-[11.5px] text-white/50">第 {i + 1} 次</div><div className="text-[15px] font-semibold">{rises[i] !== undefined ? rises[i].toFixed(1) : '—'}</div></div>)}
            <div className="rounded-lg bg-white/8 px-1 py-1.5"><div className="text-[11.5px] text-white/50">不盖</div><div className="text-[15px] font-semibold">{offRuns.length ? offRise.toFixed(1) : '—'}</div></div>
          </div>
          <p className="mt-1 text-center text-[12px] text-white/45">每次的温升 Δt（℃）</p>
          {calc[lid] && <div className="hint-in mt-3 rounded-xl bg-white/8 px-3.5 py-3 text-[14px] leading-relaxed tabular-nums">
            <div>{lid === 'on' ? `Δt 平均 = ${mean.toFixed(1)} ℃` : `Δt = ${offRise.toFixed(1)} ℃`}</div>
            <div>Q = {C_W} × {NEUT.mass} × {showDt.toFixed(1)} = {Math.round(Q)} J ≈ {round(Q / 1000, 2).toFixed(2)} kJ</div>
            <div>n(H₂O) = 0.050 L × 0.50 mol/L = {nWater().toFixed(3)} mol</div>
            <div>ΔH = −{round(Q / 1000, 2).toFixed(2)} ÷ {nWater().toFixed(3)} = <b>{signed(round(dh, 1), 1)} kJ/mol</b></div>
          </div>}
          {!calc[lid] && <>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <ParamTile symbol="n(HCl)" value={nWater().toFixed(3)} unit="mol · 全部反应" />
              <ParamTile symbol="n(NaOH)" value={nBase().toFixed(4)} unit="mol · 稍过量" />
              <ParamTile symbol="m" value={String(NEUT.mass)} unit="g · 溶液" />
            </div>
            <h2 className="mt-3 text-[12.5px] text-white/55">温度–时间曲线</h2>
            <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 w-full">
              {[20, 22, 24].map(c => <g key={c}><line x1={30} x2={W - 8} y1={py(c)} y2={py(c)} stroke="rgb(255 255 255 / 0.12)" /><text x={25} y={py(c) + 4} textAnchor="end" fontSize="10.5" fill="rgb(255 255 255 / 0.55)">{c}</text></g>)}
              {[0, 20, 40, 60].map(t => <text key={t} x={px(t)} y={H - 8} textAnchor="middle" fontSize="10.5" fill="rgb(255 255 255 / 0.55)">{t}</text>)}
              <text x={W - 8} y={H - 20} textAnchor="end" fontSize="10.5" fill="rgb(255 255 255 / 0.55)">混合后 / s</text>
              {runs.map((r, i) => <polyline key={i} points={curve(r.peak, r.lid === 'on')} fill="none" stroke={r.lid === 'on' ? 'rgb(127 227 212 / 0.45)' : 'rgb(255 178 122 / 0.6)'} strokeWidth={1.6} />)}
              {(mix.busy || poured) && <polyline points={curve(peakNext, lid === 'on', simT)} fill="none" stroke="#35c7b3" strokeWidth={2.4} />}
              {poured && <><circle cx={px(31)} cy={py(peakNext)} r={4.5} fill="#ffe9a8" /><text x={px(31)} y={py(peakNext) - 9} textAnchor="middle" fontSize="11.5" fill="#ffe9a8">最高 {peakNext.toFixed(1)} ℃</text></>}
            </svg>
          </>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'measure'} pulse={next === 'measure'} onClick={() => { if (!busy && !t1) measure.run() }} disabled={busy || t1}>量初温</LabButton>
        <LabButton primary={next === 'pour'} pulse={next === 'pour'} onClick={pour} disabled={busy || poured || !t1 || (lid === 'on' ? nOn >= 3 : offRuns.length >= 1)}>倒入并搅拌</LabButton>
        <LabButton primary={next === 'record' || next === 'calc'} pulse={next === 'record' || next === 'calc'} onClick={() => { if (poured) record(); else compute() }} disabled={busy || (!poured && !(lid === 'on' ? allOn && !calc.on : offRuns.length >= 1 && !calc.off))}>{poured || (lid === 'on' ? !allOn : offRuns.length === 0) ? '记录最高温度' : '算出 ΔH'}</LabButton>
      </>}
      extras={
        <Control label="做法">
          <Segmented label="做法" pulse={next === 'lid'} want={wantLid} value={lid} disabled={busy || poured || (lid === 'on' && !T.done.dh)} onChange={v => setLid(v as Lid)} options={[{ value: 'on', label: '盖好杯盖' }, { value: 'off', label: '不盖杯盖' }]} />
        </Control>
      }
    />
  )
}
