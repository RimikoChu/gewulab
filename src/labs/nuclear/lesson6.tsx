// 原子核和核能 · 第 6 课 裂变和链式反应：看一个中子打裂铀-235；控制棒放三个位置各运行十代，读中子数的曲线；算一台机组一天用多少铀。
import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { atP } from './layout'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { COAL, E_FISSION, E_KG_U, FISSION, GENS, N_START, P_E, P_TH, RODS, U_MEV, coalTons, dailyFuel, generations, type RodKey } from './physics'
import { useSetPlant } from './plantstate'
import Scene6, { CHAIN_T, LENS6 } from './scene6'
import { PIT } from './plant'
import { VESSEL } from './reactor'
import { Arrow, Fin, H, Line, N, Plus, sci, useArrows, useSpace } from './ui'
import { VOICE } from './voice'
import { Place } from './world'

const at10 = (k: RodKey) => Math.round(generations(N_START, RODS[k].k, GENS)), DAY = dailyFuel(P_TH, E_KG_U), KEYS: RodKey[] = ['in', 'crit', 'up']
const COLOR: Record<RodKey, string> = { in: '#7fc4ff', crit: '#7dffb0', up: '#ffab5c' }
const TASKS: Task[] = [
  { id: 'one', text: '放进一个中子，看铀-235 裂开，算放出的能量', note: `质量少了 ${FISSION.dm.toFixed(4)} u，放出约 ${Math.round(FISSION.E)} MeV` },
  { id: 'in', text: '控制棒插到底，运行十代', note: `1000 个中子，十代后只剩 ${at10('in')} 个` },
  { id: 'up', text: '控制棒再提一点，运行十代', note: `十代后变成 ${at10('up')} 个` },
  { id: 'crit', text: '控制棒放在临界位置，运行十代', note: '一直是 1000 个：稳定运行' },
  { id: 'day', text: '算一台机组一天用多少铀-235', note: `约 ${DAY.toFixed(1)} kg` },
]
const GEN_SEC = 0.5

/** 中子数随代数的图线 */
function GenChart({ runs, cur, g }: { runs: RodKey[]; cur: RodKey; g: number | null }) {
  const W = 290, HH = 178, L = 40, R = W - 10, T = 12, B = HH - 30, X = (v: number) => L + v / GENS * (R - L), Y = (v: number) => B - v / 2800 * (B - T)
  const path = (k: RodKey, to: number) => { const n = Math.max(1, Math.ceil(to * 6)); return Array.from({ length: n + 1 }, (_, i) => { const x = to * i / n; return `${i ? 'L' : 'M'}${X(x).toFixed(1)},${Y(generations(N_START, RODS[k].k, x)).toFixed(1)}` }).join('') }
  return <svg viewBox={`0 0 ${W} ${HH}`} className="w-full" role="img" aria-label="中子数随代数变化的图线">
    {[0, 1000, 2000].map(v => <g key={v}><line x1={L} x2={R} y1={Y(v)} y2={Y(v)} stroke="#fff" strokeOpacity={v ? 0.14 : 0.5} /><text x={L - 6} y={Y(v) + 4} textAnchor="end" fontSize="11.5" fill="#fff" fillOpacity="0.6">{v}</text></g>)}
    {[0, 2, 4, 6, 8, 10].map(v => <text key={v} x={X(v)} y={B + 15} textAnchor="middle" fontSize="11.5" fill="#fff" fillOpacity="0.6">{v}</text>)}
    <line x1={L} x2={L} y1={T} y2={B} stroke="#fff" strokeOpacity="0.5" /><text x={R} y={HH - 3} textAnchor="end" fontSize="11.5" fill="#8fe3d3">第几代</text><text x={L + 6} y={T + 6} fontSize="11.5" fill="#8fe3d3">中子数</text>
    {KEYS.map(k => { const live = g !== null && cur === k, on = runs.includes(k); if (!live && !on) return null; const to = live ? g : GENS; return <g key={k}><path d={path(k, to)} fill="none" stroke={COLOR[k]} strokeWidth="2.6" /><circle cx={X(to)} cy={Y(generations(N_START, RODS[k].k, to))} r="4" fill={COLOR[k]} />{!live && <text x={X(6.4)} y={Y(generations(N_START, RODS[k].k, 6.4)) + (k === 'in' ? 18 : k === 'up' ? -9 : -6)} textAnchor="end" fontSize="12.5" fontWeight="600" fill={COLOR[k]}>k = {RODS[k].k.toFixed(1)}</text>}</g> })}
  </svg>
}
/** 时间：放大镜里的裂变、运行十代的进度 */
function Clock({ clock, mode, onGen, onChain }: { clock: React.RefObject<number>; mode: 'idle' | 'chain' | 'run'; onGen: (g: number) => void; onChain: () => void }) {
  const g = useRef(0), fin = useRef(false), last = useRef(-1)
  useEffect(() => { fin.current = false; g.current = 0; last.current = -1; if (mode !== 'idle') clock.current = 0 }, [mode, clock])
  useFrame((_, dt) => {
    const d = Math.min(dt, 1 / 20); if (mode === 'idle') return
    if (mode === 'chain') { clock.current += d; if (!fin.current && clock.current >= CHAIN_T) { fin.current = true; onChain() } return }
    clock.current = (clock.current + d * 1.5) % CHAIN_T
    g.current = Math.min(GENS, g.current + d / GEN_SEC); const q = Math.floor(g.current * 4) / 4
    if (q !== last.current && !fin.current) { last.current = q; if (q >= GENS) fin.current = true; onGen(q) }
  })
  return null
}

export default function Lesson6() {
  const [rod, setRod] = useState<RodKey>('crit'), [mode, setMode] = useState<'idle' | 'chain' | 'run'>('idle'), clock = useRef(-1)
  const [seen, setSeen] = useState(false), [gen, setGen] = useState<number | null>(null), [runs, setRuns] = useState<RodKey[]>([]), [day, setDay] = useState(false), [flow, setFlow] = useState(0), [touched, setTouched] = useState(false)
  const T = useTasks('gewu:nuclear:6', TASKS), busy = mode !== 'idle'
  useSetPlant({ rods: false, power: day, flow: day ? { one: Math.min(1, flow * 2), two: Math.max(0, Math.min(1, flow * 2 - 1)), sea: 0 } : undefined })
  useEffect(() => { if (!day) { setFlow(0); return } let raf = 0; const t0 = performance.now() + 1600; const f = (t: number) => { const k = Math.min(1, Math.max(0, (t - t0) / 3200)); setFlow(Math.round(k * 14) / 14); if (k < 1) raf = requestAnimationFrame(f); else T.check(id => id === 'day') }; raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf) }, [day])   // eslint-disable-line react-hooks/exhaustive-deps
  const one = () => { if (busy) return; setDay(false); setSeen(false); setMode('chain') }
  const run = () => { if (busy || !T.done.one) return; setDay(false); setGen(0); setMode('run') }
  const onGen = (g: number) => { setGen(g); if (g >= GENS) { setMode('idle'); clock.current = -1; const r = runs.includes(rod) ? runs : [...runs, rod]; setRuns(r); T.check(id => r.includes(id as RodKey)) } }
  const onChain = () => { setMode('idle'); setSeen(true); T.check(id => id === 'one') }
  const pick = (k: RodKey) => { if (busy) return; setRod(k); setGen(null); setTouched(true); setDay(false) }
  const resetAll = () => { setRod('crit'); setMode('idle'); clock.current = -1; setSeen(false); setGen(null); setRuns([]); setDay(false); setTouched(false); T.reset() }
  useArrows(d => { const o: RodKey[] = ['in', 'crit', 'up'], i = o.indexOf(rod) + d; if (o[i]) pick(o[i]) })
  const task = T.current, want = task && (task.id === 'in' || task.id === 'up' || task.id === 'crit') ? task.id as RodKey : null
  const { hint, next }: { hint: string; next: 'one' | 'rod' | 'run' | 'day' | null } = (() => {
    if (mode === 'chain') return { hint: '看放大镜：中子打进去，铀核拉长、断开，又飞出 3 个中子…', next: null }
    if (mode === 'run') return { hint: `控制棒${RODS[rod].name}：中子一代一代往下传…`, next: null }
    if (!task) return { hint: '可以拖控制棒到别的位置，再运行十代。', next: null }
    if (task.id === 'one') return { hint: '放大镜里是一个铀-235 核：放进一个中子打它', next: 'one' }
    if (want && rod !== want) return { hint: want === 'in' ? '控制棒能吸收中子：把它插到底' : want === 'up' ? '把控制棒往上提，比临界位置再高一点' : '把控制棒放回临界位置', next: 'rod' }
    if (want) return { hint: want === 'in' ? '从 1000 个中子开始，运行十代' : want === 'up' ? '棒提高了，被吸收的中子少了：再运行十代' : '在临界位置运行十代，看中子数变不变', next: 'run' }
    return day ? { hint: '热量一路传到汽轮机，带动发电机…', next: null } : { hint: '反应堆稳定运行了：算它一天要用多少铀-235', next: 'day' }
  })()
  useSpace(() => { if (next === 'one') one(); else if (next === 'run') run(); else if (next === 'day') setDay(true) })
  const n = gen === null ? (seen || T.done.one ? N_START : 120) : generations(N_START, RODS[rod].k, Math.floor(gen))
  const [lx, ly, lz] = LENS6.at
  const near: Label[] = [
    { id: 'lens', at: atP(lx, ly + LENS6.r + 0.2, lz), ax: 0.5, className: 'scene-name -translate-y-full', children: mode === 'idle' && !seen ? '铀-235 的核（放大示意）' : '铀核裂变（放大示意）' },
    { id: 'rod', at: atP(-1.9, PIT + 7.2 + 4 * (0.5 - RODS[rod].depth), 0.6), ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>控制棒</small>{RODS[rod].name}</> },
    { id: 'n', at: atP(0, PIT - 0.5, 1), ax: 0.5, className: 'scene-tag key transition-opacity', style: { opacity: gen === null ? 0 : 1 }, children: <><small>第 {Math.floor(gen ?? 0)} 代</small>{Math.round(n)} 个中子</> },
    { id: 'drag', at: atP(0, PIT + VESSEL.flange + 0.2, 0.6), ax: 0.5, className: 'drag-hint', style: { opacity: task && want && !touched && !busy ? 1 : 0 }, children: '控制棒可以上下拖' },
    { id: 'nV', at: atP(-2.7, PIT + 3, 0.2), ax: 1, name: true, className: 'scene-name', children: '压力容器（剖开）' },
    { id: 'nF', at: atP(-1.4, PIT + 4.4, 0.4), ax: 1, name: true, className: 'scene-name', children: '燃料组件' },
    { id: 'nS', at: atP(-10.6, 22, 0), ax: 0.5, name: true, className: 'scene-name', children: '蒸汽发生器' },
  ]
  const wide: Label[] = [
    { id: 'w1', at: atP(0, 50, 14), ax: 0.5, className: 'scene-name', children: '安全壳：反应堆把水加热' }, { id: 'w2', at: atP(62, 8, 14), ax: 0.5, className: 'scene-name', children: '汽轮机带动发电机' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="6" narration={voiced(NARRATION['6'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="反应堆"
      stage={<Place spot={day ? 'l6w' : 'l6'} labels={day ? wide : near} bloom={0.3} sun={day ? 3.1 : 2.1} env={day ? 0.95 : 0.62}><Clock clock={clock} mode={mode} onGen={onGen} onChain={onChain} /><Scene6 rod={rod} onRod={pick} locked={busy} n={n} clock={clock} lens={!day} /></Place>}
      lesson={<LessonBlock no="6" title="裂变和链式反应" concept="每一代中子数不变，反应堆才稳定" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>重核被中子击中后分裂成两个中等质量的核，叫<b className="text-white">裂变</b>。裂变时又放出几个中子，它们再去打别的铀核，反应一代代传下去，叫<b className="text-white">链式反应</b>。</p>
          <p className="mt-3">反应堆里的水使中子减速，慢中子更容易引起铀-235 裂变；<b className="text-white">控制棒</b>吸收中子，插得深，吸收得多。</p>
          <p className="mt-3">这一个反应式前后算出来是 {Math.round(FISSION.E)} MeV，加上碎片后来衰变放出的，一共约 {E_FISSION} MeV。估算电站时用后一个数。</p>
          <p className="mt-3 text-[13.5px] text-white/65">k 是每一代中子数变成上一代的几倍。0.9 和 1.1 是为了十代之内看得出变化取的示意值，真实的反应堆只在 1 附近极小的范围里调节。</p>
        </>} />}
      finale={T.finale && <Fin top="反应堆稳定运行" big="控制棒管住中子，每一代的中子数不变" again="再提一提控制棒" onAgain={() => { T.setFinale(false); setDay(false) }}>一个铀-235 核裂变放出约 {E_FISSION} MeV，还放出几个中子去打别的核。控制棒吸收中子，让每一代的中子数不变。一台百万千瓦的机组，一天只消耗约 {DAY.toFixed(1)} kg 铀-235。</Fin>}
      panel={
        <Glass className="px-4 py-4">
          {day ? <>
            <div className="text-center"><div className="text-[13px] text-white/60">一天消耗的铀-235</div><div className="mt-1 text-[46px] leading-none font-bold tabular-nums">{flow >= 1 ? DAY.toFixed(1) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">kg</span></div></div>
            <div className="mt-4 grid grid-cols-2 gap-2"><ParamTile symbol="P热" value={sci(P_TH)} unit="W · 热功率" /><ParamTile symbol="P电" value={sci(P_E)} unit="W · 电功率" /></div>
            <H>1 kg 铀-235 全部裂变</H><Line>放出 {sci(E_KG_U)} J<br />相当于约 {Math.round(coalTons(E_KG_U) / 100) * 100} t 标准煤<br /><span className="text-[12.5px] text-white/55">每次裂变按 {E_FISSION} MeV，标准煤按 {sci(COAL, 2)} J/kg</span></Line>
            <H>一天要用多少</H><Line>{sci(P_TH)} W × 86400 s<br />÷ {sci(E_KG_U)} J/kg ≈ <b className="text-[#7fe3d4]">{DAY.toFixed(1)} kg</b></Line>
          </> : <>
            <h2 className="text-[12.5px] text-white/55">一次裂变</h2>
            <div className="mt-1.5 flex items-center justify-center rounded-xl bg-white/8 py-2.5 text-[17px]"><N n={{ z: 92, a: 235 }} /><Plus /><N n={{ z: 0, a: 1 }} /><Arrow /><N n={{ z: 56, a: 144 }} /><Plus /><N n={{ z: 36, a: 89 }} /><Plus />3<N n={{ z: 0, a: 1 }} /></div>
            <div className="mt-2 grid grid-cols-2 gap-2"><ParamTile symbol="Δm" value={T.done.one ? FISSION.dm.toFixed(4) : '—'} unit="u · 质量亏损" /><ParamTile symbol="ΔE" value={T.done.one ? String(Math.round(FISSION.E)) : '—'} unit="MeV · 这一步放出" /></div>
            {T.done.one && runs.length === 0 && mode === 'idle' && <Line className="mt-2">{FISSION.dm.toFixed(6)} × {U_MEV} ≈ <b className="text-[#7fe3d4]">{Math.round(FISSION.E)} MeV</b></Line>}
            <H>中子数一代代怎么变（示意）</H><GenChart runs={runs} cur={rod} g={mode === 'run' ? gen : null} />
            <div className="mt-2 grid grid-cols-2 gap-2"><ParamTile symbol="k" value={RODS[rod].k.toFixed(1)} unit="倍 · 每一代" /><ParamTile symbol="N₁₀" value={runs.includes(rod) && mode === 'idle' ? String(at10(rod)) : '—'} unit="个 · 第十代" /></div>
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'one'} pulse={next === 'one'} onClick={one} disabled={busy}>放进一个中子</LabButton>
        <LabButton primary={next === 'run'} pulse={next === 'run'} onClick={run} disabled={busy || !T.done.one}>运行十代</LabButton>
        <LabButton primary={next === 'day'} pulse={next === 'day'} onClick={() => setDay(true)} disabled={busy || day || !T.done.crit}>算一天的用量</LabButton>
      </>}
      extras={<Control label="控制棒"><Segmented label="控制棒" pulse={next === 'rod'} want={next === 'rod' ? want : null} value={rod} disabled={busy} onChange={pick} options={KEYS.map(k => ({ value: k, label: RODS[k].name }))} /></Control>}
    />
  )
}
