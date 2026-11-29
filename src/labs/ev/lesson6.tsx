// 电动汽车 · 第 6 课 刹车时把动能收回来：车在跑道上巡航，车身半透明。先用刹车片刹停，动能全变成热；
// 再让电动机反过来当发电机把车刹停，一部分动能变成电能回到电池；最后换成 50 km/h，看动能和回收的电能怎样随速度变。
import { useEffect, useMemo, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { ForceArrow, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useSim } from './anim'
import { HV_PATH } from './car'
import { Chart } from './chart'
import { TrackCar, advance, newDrive } from './drive'
import { Flow } from './fx'
import { COL, START } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CAR, KWH, REGEN, fx, kinetic, kmh, molBack, mps, recovered, stopDist, stopTime } from './physics'
import { VOICE } from './voice'
import { Place } from './world'

const kJ = (j: number) => fx(j / 1000)
const TASKS: Task[] = [
  { id: 'f100', text: '100 km/h 时用刹车片刹停', note: `${kJ(kinetic(mps(100)))} kJ 的动能全变成了刹车盘上的热` },
  { id: 'r100', text: '100 km/h 时用电机回收刹停', note: `${kJ(recovered(mps(100)))} kJ 回到电池，约 ${fx(molBack(recovered(mps(100))), 3)} mol 锂离子回到负极` },
  { id: 'r50', text: '车速换成 50 km/h，再用电机回收刹停', note: `动能只有四分之一：${kJ(kinetic(mps(50)))} kJ，回收 ${kJ(recovered(mps(50)))} kJ` },
]
type Phase = 'cruise' | 'fric' | 'regen' | 'stopped' | 'resume'
type Speed = '100' | '50'
interface Row { how: 'fric' | 'regen'; v0: number }

export default function Lesson6() {
  const live = useRef(newDrive(mps(100), 900))
  const [speed, setSpeed] = useState<Speed>('100'), sp = useRef(speed); sp.current = speed
  const [phase, setPhase] = useState<Phase>('cruise'), ph = useRef(phase); ph.current = phase
  const [how, setHow] = useState<'fric' | 'regen'>('fric')
  const [rows, setRows] = useState<Row[]>([])
  const T = useTasks('gewu:ev:6', TASKS)
  const start = useRef(mps(100)), hold = useRef(0)
  const sim = useSim({ v: mps(100) }, dt => {
    const L = live.current, p = ph.current, vT = mps(+sp.current)
    if (p === 'fric' || p === 'regen') {
      L.v = Math.max(0, L.v - REGEN.a * dt)
      if (p === 'fric') L.disc = Math.min(1, (kinetic(start.current) - kinetic(L.v)) / kinetic(mps(100)))
      if (L.v === 0) { hold.current = 0; setPhase('stopped') }
    } else if (p === 'stopped') { hold.current += dt; if (hold.current > 2.2) setPhase('resume') }
    else if (L.v !== vT) { const d = vT - L.v; L.v = Math.abs(d) < 5 * dt ? vT : L.v + Math.sign(d) * 5 * dt; if (L.v === vT && p === 'resume') setPhase('cruise') }
    else if (p === 'resume') setPhase('cruise')
    if (p !== 'fric') L.disc = Math.max(0, L.disc - dt * 0.12)
    advance(L, dt)
    return { v: L.v }
  })
  const v = sim.value.v
  const brake = (h: 'fric' | 'regen') => { if (phase !== 'cruise') return; start.current = live.current.v; setHow(h); setPhase(h) }
  const pickSpeed = (s: Speed) => { setSpeed(s); if (phase === 'cruise') setPhase('resume') }
  const resetAll = () => { live.current = newDrive(mps(100), 900); sim.set({ v: mps(100) }); setSpeed('100'); setPhase('cruise'); setRows([]); T.reset() }
  useEffect(() => {
    if (phase !== 'stopped') return
    const v0 = Math.round(kmh(start.current)), next = [...rows.filter(r => !(r.how === how && r.v0 === v0)), { how, v0 }]
    setRows(next)
    T.check(id => (id === 'f100' && how === 'fric' && v0 === 100) || (id === 'r100' && how === 'regen' && v0 === 100 && !!T.done.f100) || (id === 'r50' && how === 'regen' && v0 === 50 && !!T.done.r100))
  }, [phase])   // eslint-disable-line react-hooks/exhaustive-deps

  const braking = phase === 'fric' || phase === 'regen', shown = braking || phase === 'stopped'
  const E0 = kinetic(shown ? start.current : mps(+speed)), Ek = kinetic(v), gone = shown ? E0 - Ek : 0
  const back = shown && how === 'regen' ? gone * REGEN.eta : 0, heat = gone - back
  const task = T.current
  type Next = 'fric' | 'regen' | 'seg' | null
  const { hint, next, want }: { hint: string; next: Next; want?: Speed } = (() => {
    if (!task) return { hint: '电动机反过来当发电机，把动能变回化学能。', next: null }
    const s: Speed = task.id === 'r50' ? '50' : '100'
    if (phase === 'fric') return { hint: '刹车片夹住了刹车盘，看动能去了哪…', next: null }
    if (phase === 'regen') return { hint: '电机在发电，看动能去了哪…', next: null }
    if (phase === 'stopped') return { hint: '车停下了，看这一次的能量去向…', next: null }
    if (speed !== s && phase === 'cruise') return { hint: `把车速换成 ${s} km/h`, next: 'seg', want: s }
    if (phase === 'resume') return { hint: '等车回到巡航速度…', next: null }
    return task.id === 'f100' ? { hint: '踩下刹车踏板，用刹车片把车刹停', next: 'fric' } : { hint: '松开油门，让电机回收能量把车刹停', next: 'regen' }
  })()

  const curve = useMemo(() => Array.from({ length: 56 }, (_, i) => [i * 2, kinetic(mps(i * 2)) / 1000] as [number, number]), [])
  const [X, , Z] = START, Fb = CAR.m * REGEN.a
  const labels: Label[] = [
    { id: 'v', at: [X + 0.1, 1.72, Z], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>车速</small>{fx(kmh(v))} km/h</> },
    { id: 'n1', at: [X - 1.4, 0.72, Z + 0.3], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '电动机和控制器' },
    { id: 'n2', at: [X + 0.3, 0.34, Z + 0.75], ax: 0.5, name: true, className: 'scene-name translate-y-1', children: '电池包' },
    { id: 'n3', at: [X - 1.4, 0.05, Z + 1.0], ax: 0.5, name: true, className: 'scene-name translate-y-3', children: '刹车盘和卡钳' },
    { id: 'b', at: [X - 2.6, 0.2, Z + 1.05], ax: 1, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: braking ? 1 : 0 }, children: <><small>{phase === 'regen' ? '电机的制动力' : '刹车片的制动力'}</small>{fx(Fb)} N</> },
    { id: 'e', at: [X - 0.7, 0.75, Z + 0.3], ax: 0, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: phase === 'regen' ? 1 : 0 }, children: <><small>回到电池</small>{kJ(back)} kJ</> },
    { id: 'h', at: [X + 1.45, 0.75, Z + 1.0], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: phase === 'fric' ? 1 : 0 }, children: <><small>刹车盘发热</small>{kJ(heat)} kJ</> },
  ]
  const res = (h: 'fric' | 'regen', v0: number) => { const got = rows.some(r => r.how === h && r.v0 === v0), u = mps(v0); return <tr className={got ? '' : 'text-white/30'}><td className="py-1 text-left">{v0} km/h · {h === 'fric' ? '刹车片' : '电机回收'}</td><td>{got ? kJ(kinetic(u)) : '—'}</td><td>{got ? (h === 'fric' ? '0' : kJ(recovered(u))) : '—'}</td></tr> }
  return (
    <LabShell title="电动汽车" lessons={LESSONS} current="6" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['6'], VOICE)} actionsLabel="刹车"
      stage={<Place at="l6" labels={labels}>
        <TrackCar live={live} ghost soc={0.6}>
          <Flow pts={HV_PATH} n={7} speed={phase === 'regen' ? 0.9 : -0.6} color={phase === 'regen' ? COL.li : COL.cur} size={0.03} on={phase === 'regen' || ((phase === 'cruise' || phase === 'resume') && v > 0)} />
          {braking && <ForceArrow tip={[-1.4 - 1.3, 0.12, 1.02]} dir={[-1, 0, 0]} len={1.3} color={COL.F} />}
        </TrackCar>
      </Place>}
      lesson={<LessonBlock no="6" title="刹车时把动能收回来" concept="电动机反过来当发电机，动能变回化学能" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>松开油门后，车轮反过来带着电动机转。线圈在磁场里转动，穿过它的磁通量不断变化，产生感应电流：这时电动机就是一台<b className="text-white">发电机</b>。</p>
          <p className="mt-3">由楞次定律，感应电流受到的安培力总是阻碍线圈转动，这个力就是制动力。车的动能变成电能，送回电池：电池这时在充电，锂离子回到负极，电能变成化学能。</p>
          <p className="mt-2 text-center font-formula text-[17px] italic">E<sub>k</sub> = ½ m v²</p>
          <p className="mt-3">动能与速度的平方成正比：速度减半，动能只剩四分之一。刹车片刹车是靠摩擦，动能全部变成刹车盘上的热，散到空气里。</p>
          <p className="mt-3 text-white/60">车的质量 {CAR.m} kg，两种刹法都按 {REGEN.a} m/s² 匀减速：100 km/h 刹停用 {fx(stopTime(mps(100)), 1)} s、{fx(stopDist(mps(100)))} m。回到电池的电能按动能的 {REGEN.eta * 100}% 算，其余的被空气阻力、电机和电路的发热消耗掉。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三次刹车都做完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">电动机反过来当发电机：动能 → 电能 → 化学能</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">100 km/h 时动能 {kJ(kinetic(mps(100)))} kJ：刹车片把它全变成热，电机回收能收回 {kJ(recovered(mps(100)))} kJ。50 km/h 时动能只有四分之一，回收 {kJ(recovered(mps(50)))} kJ。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">E<sub>k</sub> = ½ m v²</div>
            <div className="mt-1 text-[46px] leading-none font-bold tracking-tight tabular-nums">{kJ(Ek)}<span className="ml-1 text-[15px] font-medium text-white/55">kJ</span></div>
            <div className="mt-1.5 text-[13px] text-white/55">车现在的动能 · {fx(kmh(v))} km/h</div>
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">这一次刹车，动能去了哪</h2>
          <div className="mt-2 flex h-3.5 overflow-hidden rounded-full bg-white/10">
            <div className="bg-white/70" style={{ width: `${Ek / E0 * 100}%` }} /><div className="bg-[#7dffb0]" style={{ width: `${back / E0 * 100}%` }} /><div className="bg-[#ff7a4a]" style={{ width: `${heat / E0 * 100}%` }} />
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <ParamTile symbol="还剩" value={kJ(Ek)} unit="kJ · 动能" />
            <ParamTile symbol="回电池" value={kJ(back)} unit="kJ · 绿" />
            <ParamTile symbol="变成热" value={kJ(heat)} unit="kJ · 橙" />
          </div>
          <p className="mt-2 text-[12.5px] text-white/55">回到电池 {fx(back / KWH, 3)} kW·h，约 {fx(molBack(back), 4)} mol 锂离子回到负极</p>
          <h2 className="mt-3 text-[12.5px] text-white/55">动能随车速的变化</h2>
          <Chart xs={[0, 110]} ys={[0, 800]} xt={[0, 25, 50, 75, 100]} yt={[0, 174, 694]} xl="v / (km/h)" yl="Ek / kJ" h={118} lines={[{ pts: curve, color: '#ffffff' }]} dots={[{ x: kmh(v), y: Ek / 1000, color: COL.cur }]} />
          <table className="mt-2 w-full text-center text-[13.5px] tabular-nums">
            <thead><tr className="text-[12px] text-white/55"><th className="text-left font-normal">刹车方式</th><th className="font-normal">动能 / kJ</th><th className="font-normal">回收 / kJ</th></tr></thead>
            <tbody>{res('fric', 100)}{res('regen', 100)}{res('regen', 50)}</tbody>
          </table>
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'fric'} pulse={next === 'fric'} onClick={() => brake('fric')} disabled={phase !== 'cruise'}>用刹车片刹停</LabButton>
        <LabButton primary={next === 'regen'} pulse={next === 'regen'} onClick={() => brake('regen')} disabled={phase !== 'cruise'}>用电机回收刹停</LabButton>
      </>}
      extras={<Control label="车速"><Segmented label="车速" pulse={next === 'seg'} want={next === 'seg' ? want ?? null : null} value={speed} onChange={s => pickSpeed(s as Speed)} disabled={phase !== 'cruise'} options={[{ value: '100', label: '100 km/h' }, { value: '50', label: '50 km/h' }]} /></Control>}
    />
  )
}
