// 气体和热力学定律 · 第 1 课 越深越小（等温变化）：训练井里，把一只关着空气的透明气缸一步步放到 30 m 深。
// 活塞外侧通着井水，缸里气体的压强就是这个深度的水压；井水恒温，下放得慢，温度不变。每记一次，面板上的 p–V 图和 p–1/V 图各落一个点。
import { useMemo, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useSlide, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useKeys } from './keys'
import { COL, RACK, rackY, wellSpot } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { L1, cylVolume, depthPressure, freeVolume } from './physics'
import { TUBE, WellRig, pistonX } from './station1'
import { Plot, Table, num, p5 } from './views'
import { VOICE } from './voice'
import { Place } from './world'

type Mode = 'fill' | 'refill'
interface Row { mode: Mode; d: number; p: number; V: number }
const PV0 = depthPressure(0) * L1.V0 / 1000, PV1 = depthPressure(L1.refillAt) * L1.V0 / 1000   // 两份气的 p × V（J）
const TASKS: Task[] = [
  { id: 'surf', text: '在水面记下压强和体积', note: `1.0 × 10⁵ Pa，${num(L1.V0)} L` },
  { id: 'deep', text: '把气缸下放到 10 m、20 m、30 m，各记一次', note: '6.0 → 3.0 → 2.0 → 1.5 L：越往下，活塞走得越少' },
  { id: 'pv', text: '算每次的 p × V：变了吗', note: `每一次都是 ${num(PV0, 0)} J：压强变成几倍，体积就变成几分之一` },
  { id: 'plot', text: '看 p–V 图线是弯的，p–1/V 图线是直的', note: 'p–1/V 图线过原点：压强跟体积成反比' },
  { id: 'lift', text: '在 30 m 处把气补到 6.0 L，往上提：提到多深活塞就顶到头了', note: `提到 20 m 就顶到 8.0 L；到水面会胀成 ${num(freeVolume(PV1 * 1000, 0), 0)} L` },
]
const where = (d: number) => d === 0 ? '水面' : ` ${d} m 深处`

export default function Lesson1() {
  const [at, setAt] = useState(0)                         // 停在第几格（0 水面，3 是 30 m）
  const [mode, setMode] = useState<Mode>('fill')
  const [rows, setRows] = useState<Row[]>([])
  const T = useTasks('gewu:gas:1', TASKS)
  const goal = L1.stops[at], d = useSlide(goal, 6), pv = useSlide(mode === 'fill' ? PV0 : PV1, 1100)
  const moving = Math.abs(d - goal) > 1e-3, filling = Math.abs(pv - (mode === 'fill' ? PV0 : PV1)) > 0.5
  const p = depthPressure(d), V = cylVolume(pv * 1000, d), free = freeVolume(pv * 1000, d), vent = mode === 'refill' && free > L1.Vmax - 0.03
  const dup = rows.some(r => r.mode === mode && r.d === goal)
  const canUp = at > 0 && !(mode === 'refill' && goal <= 20), canDown = at < 3

  const step = (dir: 1 | -1) => { if (moving || filling) return; if (dir > 0 ? canDown : canUp) setAt(a => a + dir) }
  const record = () => {
    if (moving || filling || dup) return
    const next = [...rows, { mode, d: goal, p: depthPressure(goal), V: cylVolume(pv * 1000, goal) }]; setRows(next)
    const has = (m: Mode, h: number) => next.some(r => r.mode === m && r.d === h)
    T.check(id => id === 'surf' ? has('fill', 0) : id === 'deep' || id === 'plot' ? [10, 20, 30].every(h => has('fill', h)) : id === 'pv' ? has('fill', 0) && has('fill', 10) : has('refill', 20))
  }
  const pick = (m: Mode) => { if (moving || filling || m === mode) return; if (m === 'refill' && goal !== L1.refillAt) return; if (m === 'fill') setAt(0); setMode(m) }
  const resetAll = () => { setAt(0); setMode('fill'); setRows([]); T.reset() }
  useKeys({ down: () => step(1), up: () => step(-1), space: record })

  const task = T.current
  const need = [0, 10, 20, 30].find(h => !rows.some(r => r.mode === 'fill' && r.d === h))
  const { hint, next }: { hint: string; next: 'down' | 'up' | 'record' | 'mode' | null } = (() => {
    if (!task) return { hint: '温度不变时，p × V 是个定值：压强变成几倍，体积就变成几分之一。', next: null }
    if (filling) return { hint: '正在补气…', next: null }
    if (moving) return { hint: goal > d ? '仪器架正在往下放…' : '仪器架正在往上提…', next: null }
    if (task.id !== 'lift' && need !== undefined) {
      if (mode !== 'fill') return { hint: '把缸里的气换回“水面装 6.0 L”', next: 'mode' }
      if (goal < need) return { hint: '把气缸下放 10 m（也可以往下拖仪器架）', next: 'down' }
      if (goal === need) return { hint: `按“记录”：记下${where(need)}的压强和体积`, next: 'record' }
      return { hint: '把气缸上提 10 m', next: 'up' }
    }
    if (mode !== 'refill') return goal === L1.refillAt ? { hint: '把缸里的气换成“30 m 处补到 6.0 L”', next: 'mode' } : { hint: '把气缸下放 10 m（也可以往下拖仪器架）', next: 'down' }
    if (goal > 20) return { hint: '把气缸上提 10 m，看活塞往哪边走', next: 'up' }
    return dup ? { hint: '活塞已经顶到头了', next: null } : { hint: '活塞顶到头了，安全阀在冒泡。按“记录”', next: 'record' }
  })()

  const spot = wellSpot(d)
  const fills = rows.filter(r => r.mode === 'fill'), refills = rows.filter(r => r.mode === 'refill')
  const curve = useMemo(() => Array.from({ length: 60 }, (_, i) => { const v = 1.2 + i * 6.8 / 59; return [v, PV0 * 1000 / v / 1000] as [number, number] }), [])
  const y = rackY(d), px = pistonX(Math.min(L1.Vmax, V))
  const labels: Label[] = [
    { id: 'p', at: [RACK.x - 0.4, y + 0.2, RACK.z + 0.2], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>压强 p</small>{p5(p)} × 10⁵ Pa</> },
    { id: 'V', at: [RACK.x + (TUBE.inner + px) / 2, y + 0.14, RACK.z + 0.1], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>体积 V</small>{num(V)} L</> },
    { id: 'h', at: [RACK.x + 0.4, y - 0.12, RACK.z + 0.15], className: 'scene-tag -translate-y-1/2', children: <><small>深度</small>{num(d, 0)} m</> },
    { id: 'vent', at: [RACK.x - 0.36, y + 0.32, RACK.z], ax: 1, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: vent ? 1 : 0 }, children: '安全阀冒泡' },
    { id: 'nCyl', at: [RACK.x + 0.12, y - 0.2, RACK.z + 0.1], name: true, className: 'scene-name', children: '透明气缸 · 最大 8.0 L' },
  ]
  const head = 'text-[11.5px] text-white/50'
  return (
    <LabShell title="气体和热力学定律" lessons={LESSONS} current="1" narration={voiced(NARRATION['1'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="仪器架（也可以上下拖动，或按 ↑↓）"
      stage={<Place spot={spot} cur="well" labels={labels}><WellRig depth={d} V={V} p={p / 1e5} vent={vent} hose={mode === 'refill'} onDrag={step} /></Place>}
      lesson={<LessonBlock no="1" title="越深越小" concept="温度不变，压强乘体积是个定值" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>一定质量的气体，在温度不变的条件下，压强 p 与体积 V 成反比，即 pV = C，或 p₁V₁ = p₂V₂。这个规律叫<b className="text-white">玻意耳定律</b>。</p>
          <p className="mt-3">p–V 图上，等温变化的图线是双曲线的一支；以 1/V 为横轴，图线是一条过原点的直线。</p>
          <p className="mt-3">水下的压强 p = p₀ + ρgh。这里 g 取 10 m/s²，每下潜 10 m，压强增加 1.0 × 10⁵ Pa。30 m 深是 4.0 × 10⁵ Pa：别忘了水面上本来就有一个大气压。</p>
          <p className="mt-3 text-[13.5px] text-white/65">反过来也一样：在 30 m 深装满的 6.0 L 空气，回到水面会胀成 24 L，是原来的 4 倍。</p>
        </>} />}
      finale={T.finale && (
        <div>
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">五次都记完了</p>
          <p className="mt-1 text-[19px] leading-snug font-bold">温度不变时，压强乘体积是定值</p>
          <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">水面 6.0 L 的空气，到 30 m 深只剩 1.5 L。反过来，在 30 m 深装满的 6.0 L 空气，回到水面会胀成 {num(freeVolume(PV1 * 1000, 0), 0)} L。</p>
        </div>
      )}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">p V = C</div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums" style={{ color: COL.W }}>{num(p * V / 1000, 0)}<span className="ml-1 text-[15px] font-medium text-white/55">J</span></div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="h" value={num(d, 0)} unit="m · 深度" />
            <ParamTile symbol="p" value={p5(p)} unit="× 10⁵ Pa" />
            <ParamTile symbol="V" value={num(V)} unit="L" />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div><p className={head}>p–V 图</p>
              <Plot h={150} x={[0, 8]} y={[0, 5]} xTicks={[0, 2, 4, 6, 8]} yTicks={[1, 2, 3, 4, 5]} xLabel="V / L" yLabel="p / 10⁵ Pa"
                lines={fills.length >= 4 ? [{ pts: curve, color: COL.V }] : []}
                dots={[...fills.map(r => ({ x: r.V, y: r.p / 1e5, color: COL.V })), ...refills.map(r => ({ x: r.V, y: r.p / 1e5, color: COL.hot }))]} /></div>
            <div><p className={head}>p–1/V 图</p>
              <Plot h={150} x={[0, 0.8]} y={[0, 5]} xTicks={[0, 0.4, 0.8]} yTicks={[1, 2, 3, 4, 5]} xLabel="1/V / L⁻¹" yLabel="p / 10⁵ Pa"
                lines={fills.length >= 4 ? [{ pts: [[0, 0], [0.75, 4.5]], color: COL.p }] : []}
                dots={fills.map(r => ({ x: 1 / r.V, y: r.p / 1e5, color: COL.p }))} /></div>
          </div>
          {rows.length > 0 && <Table heads={['位置', 'p / 10⁵ Pa', 'V / L', 'pV / J', '1/V']} hi={3}
            rows={rows.map(r => [<>{r.mode === 'refill' && <span className="mr-1 inline-block size-2 rounded-full" style={{ background: COL.hot }} />}{r.d === 0 ? '水面' : `${r.d} m`}</>, p5(r.p), num(r.V), num(r.p * r.V / 1000, 0), r.mode === 'fill' ? num(1 / r.V, 2) : '—'])} />}
          {refills.length > 0 && <p className="row-in mt-2 text-[13px] leading-relaxed text-white/70">补到 6.0 L 的这份气 pV = {num(PV1, 0)} J。同样的气如果到水面，体积是 {num(freeVolume(PV1 * 1000, 0), 0)} L，气缸装不下。</p>}
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 'down'} onClick={() => step(1)} disabled={moving || filling || !canDown}>下放 10 m</LabButton>
        <LabButton pulse={next === 'up'} onClick={() => step(-1)} disabled={moving || filling || !canUp}>上提 10 m</LabButton>
        <LabButton primary pulse={next === 'record'} onClick={record} disabled={moving || filling || dup}>记录</LabButton>
      </>}
      extras={<Control label="缸里的气"><Segmented label="缸里的气" pulse={next === 'mode'} want={next === 'mode' ? (mode === 'fill' ? 'refill' : 'fill') : null} value={mode} disabled={moving || filling} onChange={pick} options={[{ value: 'fill', label: '水面装 6.0 L' }, { value: 'refill', label: '30 m 处补到 6.0 L' }]} /></Control>}
    />
  )
}
