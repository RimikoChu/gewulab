// 物质的量和溶液配制 · 第 1 课 一摩尔有多少个：灌装包装间。
// 先看装箱机把 20 瓶装成一箱——瓶子太多就按箱数；再到旁边的检验台，用洗瓶往量杯里取 0.5、1、2 mol 水，
// 放大窗里是密密麻麻的水分子，角上的计数跳到 6.02×10²³；最后拆开一个水分子，数里面的氢原子和氧原子。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { Cup, Glove, LOOK, WashBottle } from './gear'
import { Magnifier } from './fx'
import { LESSONS, goLesson } from './lessons'
import { Fin, ease, lerp, seg, useRun } from './parts'
import { CASE, DOSES, NA, countYears, fix, sci, waterDose, type Dose } from './physics'
import { ST, TOP, W, Place, type V3 } from './world'

const TX = ST.table.x, TZ = ST.table.z
const CUP_X: Record<Dose, number> = { 0.5: -0.13, 1: 0, 2: 0.13 }
const MAG: V3 = [TX + 0.25, TOP + 0.12, TZ - 0.02], MAG_R = 0.07
const TASKS: Task[] = [
  { id: 'case', text: '让装箱机装满一箱：瓶子太多，按箱数', note: '20 瓶一箱：数大数目，一份一份地数更方便' },
  { id: 'one', text: '量出 1 mol 水（18 g），放大看里面有多少个水分子', note: '1 mol 水里约有 6.02×10²³ 个水分子' },
  { id: 'more', text: '换成 0.5 mol 和 2 mol，各取一份读分子数', note: '物质的量加倍，分子数也加倍：N = n·N_A' },
  { id: 'split', text: '拆开一个水分子：1 mol 水里有几摩尔氢原子', note: '1 mol H₂O 含 2 mol H、1 mol O：说摩尔要指明粒子' },
]
const doseName = (d: Dose) => `${d} mol`

export default function Lesson1() {
  const T = useTasks('gewu:mole:1', TASKS)
  // 场景状态不存，进页面时把本课进度一起清掉，任务勾和画面才对得上
  useEffect(() => { T.reset() }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const [cases, setCases] = useState(0)
  const [dose, setDose] = useState<Dose>(1)
  const [taken, setTaken] = useState<Dose[]>([])
  const [zoom, setZoom] = useState(false)
  const pack = useRun(4.5, () => { setCases(c => c + 1); T.check(id => id === 'case') })
  const pour = useRun(2.4, () => { const next = taken.includes(dose) ? taken : [...taken, dose]; setTaken(next); if (zoom) T.check(id => id === 'more' && next.includes(0.5) && next.includes(2)) })
  const count = useRun(3.2, () => T.check(id => id === 'one'))
  const split = useRun(2.2, () => T.check(id => id === 'split'))
  const resetAll = () => { setCases(0); setDose(1); setTaken([]); setZoom(false); pack.snap(0); pour.snap(0); count.snap(0); split.snap(0); T.reset() }
  const busy = pack.busy || pour.busy || count.busy || split.busy
  const task = T.current
  const W1 = waterDose(dose)
  const want: Dose | null = task?.id === 'more' ? (DOSES.find(d => d !== 1 && !taken.includes(d)) ?? null) : task?.id === 'one' ? 1 : null

  type Next = 'pack' | 'take' | 'zoom' | 'dose' | null
  const { hint, next }: { hint: string; next: Next } = (() => {
    if (!task) return { hint: '1 mol 任何粒子约 6.02×10²³ 个。', next: null }
    if (pack.busy) return { hint: '装箱机正在数瓶…', next: null }
    if (pour.busy) return { hint: '往量杯里倒水…', next: null }
    if (count.busy) return { hint: '一个一个地数…', next: null }
    if (split.busy) return { hint: '把一个水分子拆开…', next: null }
    if (task.id === 'case') return { hint: '装满一箱：看装箱机怎样把瓶子一份一份地数', next: 'pack' }
    if (task.id === 'one') {
      if (dose !== 1) return { hint: '把份量换回 1 mol', next: 'dose' }
      if (!taken.includes(1)) return { hint: '取 1 mol 水：18 g，倒进量杯', next: 'take' }
      return { hint: '放大看量杯里的水分子', next: 'zoom' }
    }
    if (task.id === 'more') {
      if (want && dose !== want) return { hint: `换一个份量：选 ${doseName(want)}`, next: 'dose' }
      return { hint: '取这一份水，读出它的分子数', next: 'take' }
    }
    return { hint: '拆开一个水分子，数里面的原子', next: 'zoom' }
  })()

  // 计数：放大以后 3 秒里从 1 跳到 N（按数量级走）
  const shown = !zoom ? 0 : count.busy ? 10 ** (ease(count.k) * Math.log10(W1.N)) : W1.N
  const pk = pack.busy ? Math.min(CASE, Math.floor(seg(pack.k, 0.05, 0.85) * (CASE + 1))) : 0
  // 洗瓶举到量杯上方，倒完放回
  const lift = pour.busy ? ease(seg(pour.k, 0, 0.25)) * (1 - ease(seg(pour.k, 0.8, 1))) : 0
  const flowing = pour.busy && pour.k > 0.25 && pour.k < 0.8
  const level = (d: Dose) => !taken.includes(d) && !(pour.busy && dose === d) ? 0 : pour.busy && dose === d ? waterDose(d).mL * ease(seg(pour.k, 0.25, 0.8)) : waterDose(d).mL
  const cupAt = (d: Dose): V3 => [TX + CUP_X[d], TOP, TZ]
  const nozzle: V3 = [cupAt(dose)[0], TOP + 0.1, TZ]
  const bottle: V3 = [lerp(TX - 0.45, nozzle[0] - 0.19, lift), lerp(TOP, TOP + 0.012, lift), TZ + lerp(0.1, 0, lift)]
  const sk = split.busy ? ease(split.k) : !task || task.id !== 'split' && T.done.split ? 1 : 0
  const mOpen = zoom ? 1 : 0, kind = task?.id === 'split' && (split.busy || sk > 0) || T.done.split ? 'split' : 'water'
  const a = MAG_R * 0.2, hx = Math.sin(52.25 * Math.PI / 180) * a * 1.15 * (1 + sk * 1.6), hy = -Math.cos(52.25 * Math.PI / 180) * a * 1.15 * (1 + sk * 1.6)
  const onCase = !T.done.case

  const labels: Label[] = [
    ...(onCase ? [
      { id: 'cnt', at: W(ST.packer.x - 0.45, 1.8, ST.packer.z + 0.6), ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>本箱</small>{pk} / {CASE} 瓶<small className="ml-2">已装</small>{cases} 箱</> },
      { id: 'pk', at: W(ST.packer.x, 2.05, ST.packer.z), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '装箱机' },
      { id: 'cv', at: W(38.6, 1.0, ST.packer.z + 0.1), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '500 mL 生理盐水' },
    ] : []),
    ...(!onCase ? DOSES.filter(d => taken.includes(d) || (pour.busy && d === dose)).map(d => ({ id: `n${d}`, at: W(TX + CUP_X[d], TOP + 0.09, TZ), ax: 0.5, className: `scene-tag -translate-y-full ${d === dose ? 'key' : ''}`, children: <><small>{d} mol</small>{taken.includes(d) ? sci(waterDose(d).N, d === 2 ? 3 : 2) : '…'}</> })) : []),
    ...(!onCase ? DOSES.map(d => ({ id: `c${d}`, at: W(TX + CUP_X[d], TOP - 0.004, TZ + 0.03), ax: 0.5, name: true, className: 'scene-name', children: `${waterDose(d).m} g 水` })) : []),
    ...(zoom && kind === 'water' ? [{ id: 'mag', at: W(MAG[0], MAG[1] + MAG_R + 0.01, MAG[2]), ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>水分子</small>{shown < 2 ? '1' : sci(shown, dose === 2 && !count.busy ? 3 : 2)} 个</> }] : []),
    ...(kind === 'split' && sk > 0.5 ? [
      { id: 'O', at: W(MAG[0], MAG[1] + a * 1.2, MAG[2] + a), ax: 0.5, className: 'scene-tag -translate-y-full', children: 'O' },
      { id: 'H1', at: W(MAG[0] + hx, MAG[1] + hy - a * 0.8, MAG[2] + a), ax: 0.5, className: 'scene-tag', children: 'H' },
      { id: 'H2', at: W(MAG[0] - hx, MAG[1] + hy - a * 0.8, MAG[2] + a), ax: 0.5, className: 'scene-tag', children: 'H' },
    ] : []),
  ]
  const pack0 = { filled: pk, cases }
  return (
    <LabShell title="物质的量和溶液配制" lessons={LESSONS} current="1" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['1'], VOICE)} actionsLabel={onCase ? '装箱机' : '检验台'}
      stage={<Place at={onCase ? 'l1' : 'l1z'} labels={labels} pack={pack0}>
        {DOSES.map(d => <group key={d} position={cupAt(d)}><Cup mL={level(d)} look={LOOK.water} /></group>)}
        {/* 戴手套的手拿着洗瓶，举到量杯上方往里挤水 */}
        <group position={bottle} rotation-z={-0.9 * lift}>
          <WashBottle />
          {lift > 0.02 && <group position={[0.0, 0.07, -0.045]} rotation={[Math.PI / 2, 0, Math.PI / 2]}><Glove grip={0.8} /></group>}
        </group>
        {flowing && <mesh position={[nozzle[0], (nozzle[1] + TOP + 0.002 + level(dose) * 0.00124) / 2, TZ]} renderOrder={5}><cylinderGeometry args={[0.0012, 0.0016, nozzle[1] - TOP - level(dose) * 0.00124, 8]} /><meshPhysicalMaterial color="#d8eef6" transparent opacity={0.6} roughness={0.05} depthWrite={false} /></mesh>}
        <Magnifier at={MAG} r={MAG_R} from={[cupAt(dose)[0], TOP + 0.002 + level(dose) * 0.0012, TZ]} open={mOpen} kind={kind} split={sk} />
      </Place>}
      lesson={<LessonBlock no="1" title="一摩尔有多少个" concept="一摩尔，就是 6.02×10²³ 个" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>物质的量是一个物理量，符号 n，单位是摩尔（mol）。1 mol 任何粒子的粒子数约为 6.02×10²³，这个数叫阿伏加德罗常数，符号 N<sub>A</sub>。</p>
          <p className="mt-2 font-formula text-[16px]">n = N / N<sub>A</sub></p>
          <p className="mt-2">用摩尔时要指明是哪种粒子：1 mol H₂O、1 mol H、1 mol O 说的是三样不同的东西。“1 mol 氢”没说清是氢原子还是氢分子。</p>
          <p className="mt-3 text-[13.5px] text-white/65">放大窗里的分子是示意，个数、大小都不按比例。每秒数一个，数完 6.02×10²³ 个要大约 {sci(countYears(NA), 1)} 年。</p>
        </>} />}
      finale={T.finale && <Fin tag="四件事都做完了" big="分子太多数不过来，就一摩尔一摩尔地数">1 mol 任何粒子约 6.02×10²³ 个，每秒数一个要数约 {sci(countYears(NA), 1)} 年。说摩尔要说清是哪种粒子：1 mol H₂O 含 2 mol H、1 mol O。</Fin>}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">N = n · N<sub>A</sub></div>
            <div className="mt-1 text-[38px] leading-none font-bold tracking-tight tabular-nums">{onCase ? `${cases}` : taken.includes(dose) ? sci(W1.N, dose === 2 ? 3 : 2) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">{onCase ? '箱' : '个水分子'}</span></div>
          </div>
          <h2 className="mt-5 text-[12.5px] text-white/55">关键参数</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ParamTile symbol="n" value={fix(dose, 2)} unit="mol · 水的物质的量" />
            <ParamTile symbol="m" value={String(W1.m)} unit="g · 水的质量" />
            <ParamTile symbol={<>N<sub>A</sub></>} value={sci(NA)} unit="mol⁻¹" />
            <ParamTile symbol={<>n(H) / n(O)</>} value={T.done.split || sk > 0.5 ? `${W1.nH} / ${W1.nO}` : '— / —'} unit="mol · 氢原子 / 氧原子" />
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">取过的水</h2>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            {DOSES.map(d => <div key={d} className={`rounded-xl px-1 py-2 ${d === dose ? 'bg-white/14' : 'bg-white/6'}`}><div className="text-[12px] text-white/55">{d} mol · {waterDose(d).m} g</div><div className="text-[14px] font-semibold tabular-nums">{taken.includes(d) ? sci(waterDose(d).N, d === 2 ? 3 : 2) : '—'}</div></div>)}
          </div>
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'pack'} pulse={next === 'pack'} onClick={() => pack.run()} disabled={busy || !onCase}>装满一箱</LabButton>
        <LabButton primary={next === 'take'} pulse={next === 'take'} onClick={() => pour.run()} disabled={busy || onCase || taken.includes(dose)}>取 {doseName(dose)} 水</LabButton>
        <LabButton primary={next === 'zoom'} pulse={next === 'zoom'} onClick={() => { if (task?.id === 'split') split.run(); else { setZoom(true); count.run() } }} disabled={busy || onCase || !taken.includes(dose) || (zoom && task?.id !== 'split')}>{task?.id === 'split' || T.done.split ? '拆开一个分子' : '放大看分子'}</LabButton>
      </>}
      extras={
        <Control label="份量">
          <Segmented label="份量" pulse={next === 'dose'} want={want === null ? null : String(want) as `${Dose}`} value={String(dose) as `${Dose}`} disabled={busy || onCase} onChange={k => setDose(Number(k) as Dose)} options={DOSES.map(d => ({ value: String(d) as `${Dose}`, label: doseName(d) }))} />
        </Control>
      }
    />
  )
}
