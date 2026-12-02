// 气体和热力学定律 · 第 4 课 充一瓶气（理想气体状态方程）：充气站里，把 2400 L 室内空气压进一只 12 L 的气瓶。
// 刚充完瓶身发烫，压力表 22.0 MPa；放凉到室温回落到 20.0 MPa。三个状态的 pV/T 都是 800 J/K。最后算这瓶气在不同深度能吸多久。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useKeys } from './keys'
import { COL, SPOT } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { L4, P0, depthPressure, diveMinutes, pvt, tankPressure, usableAir, wrongCelsius } from './physics'
import { FILL, FillPanel } from './station4'
import { Table, num } from './views'
import { VOICE } from './voice'
import { Place } from './world'
import * as THREE from 'three'

type Depth = '0' | '10' | '20'
const DEPTHS: Depth[] = ['20', '10', '0']
const MPA = (p: number) => num(p / 1e6)
const TASKS: Task[] = [
  { id: 'fill', text: '开泵充气：记下刚充完时的压强和温度', note: `${MPA(tankPressure(L4.Thot))} MPa，57 ℃（330 K）：压进去的时候气体变热了` },
  { id: 'cool', text: '等气瓶冷却到室温：压强回落到多少', note: `${MPA(tankPressure(L4.T1))} MPa：体积不变，温度降了，压强跟着降` },
  { id: 'pvt', text: '比较三个状态的 pV/T；用摄氏度代进去算一次，看错在哪里', note: `三个状态都是 ${num(pvt(L4.p1, L4.V1, L4.T1), 0)} J/K。用摄氏度会错算成 ${MPA(wrongCelsius())} MPa` },
  { id: 'time', text: '这瓶气带到 20 m 深，每分钟吸 20 L，留 5.0 MPa 不用，能吸多少分钟', note: `${num(diveMinutes(20), 0)} 分钟` },
  { id: 'cmp', text: '换成 10 m 和水面，各能吸多久', note: `10 m ${num(diveMinutes(10), 0)} 分钟，水面 ${num(diveMinutes(0), 0)} 分钟：越深，每吸一口用掉的气越多` },
]
const FILL_S = 5, COOL_S = 5
/** 冷却之后推近气瓶和压力表的机位 */
const NEAR = { ...SPOT.l4, target: new THREE.Vector3(FILL.tank[0] - 0.32, 0.98, FILL.tank[2] - 0.4), span: [1.75, 1.45] as [number, number], view: [0.3, 0.12] as [number, number] }

export default function Lesson4() {
  const [phase, setPhase] = useState<'idle' | 'filling' | 'hot' | 'cooling' | 'cold'>('idle')
  const [k, setK] = useState(0)                         // 充气或冷却的进度
  const [calc, setCalc] = useState(false)
  const [depth, setDepth] = useState<Depth>('20')
  const [seen, setSeen] = useState<Depth[]>([])
  const T = useTasks('gewu:gas:4', TASKS)
  const raf = useRef(0)
  useEffect(() => {
    if (phase !== 'filling' && phase !== 'cooling') return
    const t0 = performance.now(), dur = (phase === 'filling' ? FILL_S : COOL_S) * 1000
    const f = (now: number) => {
      const x = Math.min(1, (now - t0) / dur); setK(x)
      if (x < 1) { raf.current = requestAnimationFrame(f); return }
      if (phase === 'filling') { setPhase('hot'); T.check(id => id === 'fill') } else { setPhase('cold'); T.check(id => id === 'cool' || id === 'pvt') }
    }
    raf.current = requestAnimationFrame(f); return () => cancelAnimationFrame(raf.current)
  }, [phase])   // eslint-disable-line react-hooks/exhaustive-deps

  // 瓶里现在的温度和压强：充气时气越来越多、越来越热；冷却时气不变、温度回落
  const Tk = phase === 'idle' ? L4.T1 : phase === 'filling' ? L4.T1 + (L4.Thot - L4.T1) * k : phase === 'hot' ? L4.Thot : phase === 'cooling' ? L4.Thot - (L4.Thot - L4.T1) * k : L4.T1
  const amount = phase === 'idle' ? 0 : phase === 'filling' ? k : 1
  const p = Math.max(P0, tankPressure(Tk) * amount)
  const pick = (d: Depth) => { setDepth(d); if (calc) { const s = seen.includes(d) ? seen : [...seen, d]; setSeen(s); check(s) } }
  const check = (s: Depth[]) => T.check(id => id === 'time' ? s.includes('20') : id === 'cmp' ? DEPTHS.every(x => s.includes(x)) : false)
  const doCalc = () => { if (phase !== 'cold' || calc) return; setCalc(true); const s = [depth]; setSeen(s); check(s) }
  const resetAll = () => { cancelAnimationFrame(raf.current); setPhase('idle'); setK(0); setCalc(false); setDepth('20'); setSeen([]); T.reset() }
  const go = () => { if (phase === 'idle') { setK(0); setPhase('filling') } else if (phase === 'hot') { setK(0); setPhase('cooling') } else if (phase === 'cold') doCalc() }
  useKeys({ space: go })

  const task = T.current
  const wantD = DEPTHS.find(d => !seen.includes(d))
  const { hint, next }: { hint: string; next: 'fill' | 'cool' | 'calc' | 'depth' | null } = (() => {
    if (!task) return { hint: '同一份气，pV/T 不变。越深，每吸一口用掉的气越多。', next: null }
    if (phase === 'idle') return { hint: '按“开泵充气”：把 2400 L 室内空气压进 12 L 的气瓶', next: 'fill' }
    if (phase === 'filling') return { hint: '正在充气…', next: null }
    if (phase === 'hot') return { hint: '刚充完，瓶身是热的。按“等它冷却”', next: 'cool' }
    if (phase === 'cooling') return { hint: '气瓶在冷却，看压力表…', next: null }
    if (!calc) return depth === '20' ? { hint: '按“算能吸多久”：带到 20 m 深，每分钟吸 20 L', next: 'calc' } : { hint: '把下潜深度换成 20 m', next: 'depth' }
    return { hint: `把下潜深度换成${wantD === '0' ? '水面' : ` ${wantD} m`}`, next: 'depth' }
  })()

  const mins = diveMinutes(+depth), screen = calc ? `${num(mins, 0)} min` : phase === 'cold' || phase === 'hot' ? `${MPA(p)} MPa` : ''
  const near = phase === 'hot' || phase === 'cooling' || phase === 'cold'
  const st: [string, number, number, number, boolean][] = [['1 · 充进去之前', L4.p1, L4.V1, L4.T1, true], ['2 · 刚充完', tankPressure(L4.Thot), L4.Vb, L4.Thot, phase !== 'idle' && phase !== 'filling'], ['3 · 冷却到室温', tankPressure(L4.T1), L4.Vb, L4.T1, phase === 'cold']]
  const labels: Label[] = [
    { id: 'p', at: [FILL.tank[0] - 0.02, 0.86, FILL.tank[2]], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>瓶内压强 p</small>{MPA(p)} MPa</> },
    { id: 'T', at: [FILL.tank[0] + 0.11, 0.38, FILL.tank[2] + 0.09], ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>瓶温</small>{num(Tk - 273, 0)} ℃ · {num(Tk, 0)} K</> },
    { id: 'air', at: [FILL.cube[0], FILL.edge + 0.08, FILL.cube[2]], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: phase === 'idle' ? 1 : 0 }, children: <><small>室内空气</small>2400 L · 1.0 × 10⁵ Pa</> },
    { id: 'nTank', at: [FILL.tank[0] + 0.1, 0.15, FILL.tank[2] + 0.1], name: true, className: 'scene-name', children: '12 L 钢瓶 · 测温贴' },
    { id: 'nPanel', at: [FILL.x - 0.6, FILL.panelY + 0.42, FILL.wallZ + 0.1], name: true, className: 'scene-name', children: '充气面板' },
  ]
  return (
    <LabShell title="气体和热力学定律" lessons={LESSONS} current="4" narration={voiced(NARRATION['4'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="充气"
      stage={<Place spot={near ? NEAR : SPOT.l4} cur="fill" labels={labels}><FillPanel k={phase === 'filling' ? k : phase === 'idle' ? 0 : 1} T={Tk} p={p / 1e6} screen={screen} pumping={phase === 'filling'} /></Place>}
      lesson={<LessonBlock no="4" title="充一瓶气" concept="压强乘体积除以热力学温度，是个定值" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>一定质量的理想气体，压强、体积、热力学温度三个量可以同时变，但 pV/T = C，或 p₁V₁/T₁ = p₂V₂/T₂。这叫<b className="text-white">理想气体状态方程</b>。温度不变、体积不变、压强不变时，它分别就是玻意耳定律、查理定律、盖-吕萨克定律。</p>
          <p className="mt-3">式子里的温度必须用热力学温度。用摄氏度代进去：22.0 × 27 ÷ 57 = 10.4 MPa，错了；对的是 22.0 × 300 ÷ 330 = 20.0 MPa。</p>
          <p className="mt-3">能吸多久：可用的气 (20.0 − 5.0) MPa × 12 L，折成 1.0 × 10⁵ Pa 下是 1800 L；在 20 m 深（3.0 × 10⁵ Pa）只相当于 600 L，每分钟吸 20 L，够 30 分钟。这里把水下的温度也当作 27 ℃，“每分钟吸 20 L”指在所处深度的压强下吸进的体积。</p>
          <p className="mt-3 text-[13.5px] text-white/65">气瓶里是十几兆帕的高压气，这里按理想气体估算。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">这瓶气算清楚了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">同一份气，三个状态的 pV/T 都是 800 J/K</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">刚充完 22.0 MPa，放凉后回落到 20.0 MPa。这瓶气在水面够吸 90 分钟，到 20 m 深只够 30 分钟：越深，每吸一口用掉的气越多。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">p V / T = C</div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums" style={{ color: COL.p }}>{MPA(p)}<span className="ml-1 text-[15px] font-medium text-white/55">MPa</span></div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="V" value="12" unit="L · 气瓶" />
            <ParamTile symbol="T" value={num(Tk, 0)} unit={`K · ${num(Tk - 273, 0)} ℃`} />
            <ParamTile symbol="pV/T" value={phase === 'filling' ? '—' : num(pvt(L4.p1, L4.V1, L4.T1), 0)} unit="J/K" />
          </div>
          <Table heads={['状态', 'p', 'V / L', 'T / K', 'pV/T']} hi={4}
            rows={st.filter(r => r[4]).map(([n, pp, V, TT]) => [n, pp >= 1e6 ? `${MPA(pp)} MPa` : '1.0 × 10⁵ Pa', num(V, 0), num(TT, 0), num(pvt(pp, V, TT), 0)])} />
          {phase === 'cold' && <p className="row-in mt-2 rounded-lg bg-[#ff6b6b]/15 px-3 py-2 text-[13px] leading-relaxed text-white/85">用摄氏度算：22.0 × 27 ÷ 57 = <b className="text-[#ff9a8a]">{MPA(wrongCelsius())} MPa</b>，错。要用 22.0 × 300 ÷ 330 = <b className="text-white">20.0 MPa</b>。</p>}
          {calc && <div className="row-in mt-3 rounded-lg bg-white/8 px-3 py-2.5 text-[13.5px] leading-relaxed text-white/85">
            <p>可用的气：(20.0 − 5.0) MPa × 12 L ÷ 0.10 MPa = <b className="text-white">{num(usableAir(), 0)} L</b></p>
            <p className="mt-1">{depth === '0' ? '水面' : `${depth} m 深`}，周围压强 {num(depthPressure(+depth) / 1e5)} × 10⁵ Pa：{num(usableAir(), 0)} ÷ {num(depthPressure(+depth) / 1e5, 0)} ÷ 20 = <b className="text-[18px] text-[#7fe3d4]">{num(mins, 0)} 分钟</b></p>
          </div>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'fill'} onClick={go} disabled={phase !== 'idle'}>开泵充气</LabButton>
        <LabButton pulse={next === 'cool'} onClick={go} disabled={phase !== 'hot'}>等它冷却</LabButton>
        <LabButton pulse={next === 'calc'} onClick={doCalc} disabled={phase !== 'cold' || calc}>算能吸多久</LabButton>
      </>}
      extras={<Control label="下潜深度"><Segmented label="下潜深度" pulse={next === 'depth'} want={next === 'depth' ? (calc ? wantD ?? null : '20') : null} value={depth} onChange={pick} options={[{ value: '0', label: '水面' }, { value: '10', label: '10 m' }, { value: '20', label: '20 m' }]} /></Control>}
    />
  )
}
