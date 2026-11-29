// 电动汽车 · 第 5 课 功率、牵引力和速度：整车在测试跑道上全力加速，看牵引力和功率怎样随车速变（P = Fv）；
// 再看 60 km/h 匀速时，平路和 10% 的上坡各要多大功率。电池那一头用闭合电路欧姆定律算电流和路端电压。
import { useEffect, useMemo, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { ForceArrow, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { clamp, useSim } from './anim'
import { Chart } from './chart'
import { TrackCar, advance, newDrive } from './drive'
import { COL, START } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CAR, PACK, SLOPE, accelMax, baseSpeed, batteryAt, cruiseForce, cruisePower, drag, fx, gradeForce, kmh, maxGrade, mps, timeTo, tractionMax } from './physics'
import { VOICE } from './voice'
import { Place } from './world'

const kW = (p: number) => fx(p / 1000, p < 99500 ? 1 : 0)
const TASKS: Task[] = [
  { id: 'a60', text: '从静止全力加速到 60 km/h', note: `牵引力一直是 ${fx(CAR.Fmax)} N，功率升到 ${kW(CAR.Pmax)} kW` },
  { id: 'a120', text: '继续全力加速到 120 km/h', note: `功率还是 ${kW(CAR.Pmax)} kW，牵引力降到 ${fx(tractionMax(mps(120)))} N` },
  { id: 'c60', text: '改成 60 km/h 匀速行驶', note: `牵引力等于阻力 ${fx(drag(mps(60)))} N，只要 ${kW(cruisePower(mps(60)))} kW` },
  { id: 'up', text: '开上 10% 的坡，还是 60 km/h 匀速', note: `牵引力 ${fx(cruiseForce(mps(60), SLOPE))} N，功率 ${kW(cruisePower(mps(60), SLOPE))} kW` },
]
type Phase = 'idle' | 'stop' | 'acc60' | 'hold60' | 'acc120' | 'hold120' | 'cruise'
type Road = 'flat' | 'slope'
const V60 = mps(60)

export default function Lesson5() {
  const live = useRef(newDrive())
  const [phase, setPhase] = useState<Phase>('idle'), ph = useRef(phase); ph.current = phase
  const [road, setRoad] = useState<Road>('flat')
  const T = useTasks('gewu:ev:5', TASKS)
  const sim = useSim({ v: 0, F: 0, a: 0, steady: 0 }, (dt, s) => {
    const L = live.current, p = ph.current, sin = L.slope ? SLOPE : 0
    let F = 0, a = 0
    if (p === 'acc60' || p === 'acc120') {
      const vT = mps(p === 'acc60' ? 60 : 120)
      F = tractionMax(L.v); a = accelMax(L.v, sin); L.v += a * dt
      if (L.v >= vT) { L.v = vT; setPhase(p === 'acc60' ? 'hold60' : 'hold120') }
    } else if (p === 'hold60' || p === 'hold120') { F = tractionMax(L.v); a = accelMax(L.v, sin) }
    else if (p === 'cruise') {
      a = Math.min(clamp((V60 - L.v) * 1.5, -3, 3), accelMax(L.v, sin)); L.v += a * dt
      if (Math.abs(V60 - L.v) < 0.03) { L.v = V60; a = 0 }
      F = Math.max(0, cruiseForce(L.v, sin) + CAR.m * a)
    } else { L.v = Math.max(0, L.v - 9 * dt); if (p === 'stop' && L.v === 0) setPhase('acc60') }
    advance(L, dt)
    return { v: L.v, F, a, steady: p === 'cruise' && L.v === V60 ? s.steady + dt : 0 }
  })
  const { v, F, a, steady } = sim.value
  const pickRoad = (r: Road) => { setRoad(r); live.current.slope = r === 'slope'; live.current.sl = 20; sim.set({ ...sim.live.current, steady: 0 }) }   // 换了路面，要重新等车速稳住
  const floor = () => { if (phase === 'hold60') { setPhase('acc120'); return } pickRoad('flat'); setPhase(live.current.v > 0 ? 'stop' : 'acc60') }
  const resetAll = () => { live.current = newDrive(); sim.set({ v: 0, F: 0, a: 0, steady: 0 }); setPhase('idle'); setRoad('flat'); T.reset() }
  useEffect(() => { if (phase === 'hold60') T.check(id => id === 'a60'); if (phase === 'hold120') T.check(id => id === 'a120' && !!T.done.a60) }, [phase])   // eslint-disable-line react-hooks/exhaustive-deps
  const ok = steady > 1.4
  useEffect(() => { if (ok) T.check(id => (id === 'c60' && road === 'flat' && !!T.done.a120) || (id === 'up' && road === 'slope' && !!T.done.c60)) }, [ok, road])   // eslint-disable-line react-hooks/exhaustive-deps

  const task = T.current
  type Next = 'floor' | 'cruise' | 'road' | null
  const { hint, next, want }: { hint: string; next: Next; want?: Road } = (() => {
    if (!task) return { hint: '功率 P = Fv：功率一定时，速度越大，牵引力越小。', next: null }
    if (task.id === 'a60') return phase === 'acc60' || phase === 'stop' ? { hint: '正在全力加速，看牵引力和功率…', next: null } : { hint: '油门踩到底，从静止全力加速', next: 'floor' }
    if (task.id === 'a120') return phase === 'acc120' ? { hint: '功率已经到顶了，看牵引力怎样变…', next: null } : phase === 'hold60' ? { hint: '继续全力加速到 120 km/h', next: 'floor' } : phase === 'acc60' || phase === 'stop' ? { hint: '正在全力加速，看牵引力和功率…', next: null } : { hint: '油门踩到底，从静止全力加速', next: 'floor' }
    if (phase !== 'cruise') return { hint: '改成 60 km/h 匀速行驶', next: 'cruise' }
    if (task.id === 'c60') return road === 'slope' ? { hint: '先把路面换回平路', next: 'road', want: 'flat' } : { hint: '等车速稳在 60 km/h，读牵引力和功率…', next: null }
    return road === 'flat' ? { hint: '把路面换成 10% 的上坡', next: 'road', want: 'slope' } : { hint: '上坡了，等车速稳住，读牵引力和功率…', next: null }
  })()

  const P = F * v, bat = batteryAt(P), f = drag(v), grade = road === 'slope' ? gradeForce(SLOPE) : 0
  const curve = useMemo(() => Array.from({ length: 71 }, (_, i) => { const u = mps(i * 2); return { k: i * 2, F: tractionMax(u) / 1000, P: tractionMax(u) * u / 1000, f: drag(u) / 1000 } }), [])
  const moving = phase !== 'idle'
  const [X, , Z] = START
  const labels: Label[] = [
    { id: 'v', at: [X + 0.2, 1.75, Z], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>车速</small>{fx(kmh(v))} km/h</> },
    { id: 'F', at: [X - 0.6, 0.12, Z + 1.25], ax: 0.5, className: 'scene-tag translate-y-2 transition-opacity', style: { opacity: F > 1 ? 1 : 0 }, children: <><small>牵引力</small>{fx(F)} N</> },
    { id: 'f', at: [X + 3.3, 1.0, Z], ax: 0, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: v > 1 ? 1 : 0 }, children: <><small>阻力</small>{fx(f)} N</> },
    { id: 'g', at: [X - 2.9, 1.0, Z], ax: 1, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: road === 'slope' ? 1 : 0 }, children: <><small>重力沿坡面的分力</small>{fx(grade)} N</> },
  ]
  return (
    <LabShell title="电动汽车" lessons={LESSONS} current="5" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['5'], VOICE)} actionsLabel="油门"
      stage={<Place at="l5" labels={labels}>
        <TrackCar live={live}>
          {F > 1 && <ForceArrow tip={[-1.4 + 0.5 + 1.5 * F / CAR.Fmax, 0.12, 1.02]} dir={[1, 0, 0]} len={0.5 + 1.5 * F / CAR.Fmax} color={COL.F} />}
          {v > 1 && <ForceArrow tip={[2.42, 0.78, 0]} dir={[-1, 0, 0]} len={0.35 + 0.9 * f / 1000} color={COL.f} thick={0.8} />}
        </TrackCar>
      </Place>}
      lesson={<LessonBlock no="5" title="功率和牵引力" concept="功率一定时，速度越大牵引力越小" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>牵引力做功的功率：</p>
          <p className="mt-2 text-center font-formula text-[17px] italic">P = F v</p>
          <p className="mt-3">起步时电动机给出最大转矩，牵引力恒为 {fx(CAR.Fmax)} N，功率随车速增大；到 {fx(kmh(baseSpeed()))} km/h 时功率达到最大的 {kW(CAR.Pmax)} kW，再往后 <b className="text-white">F = P / v</b>，车速越大牵引力越小，加速越来越慢。从静止到 100 km/h 约 {fx(timeTo(mps(100)), 1)} s。</p>
          <p className="mt-3">匀速时牵引力等于阻力；上坡还要加上重力沿坡面的分力 mg sinθ。用最大牵引力低速爬坡，最陡能爬 sinθ ≈ {fx(maxGrade(), 2)} 的坡，约 30°。</p>
          <p className="mt-3">电能来自电池放电。电池到车轮的效率按 {CAR.eta * 100}% 算：P电 = P ÷ {CAR.eta} = U I，而 U = E − I r。{kW(CAR.Pmax)} kW 时电流约 {fx(batteryAt(CAR.Pmax).I)} A，路端电压从 {fx(PACK.E)} V 降到约 {fx(batteryAt(CAR.Pmax).U)} V。</p>
          <p className="mt-3 text-white/60">阻力按 f = {CAR.roll} N + {CAR.k} v² 算（v 用 m/s），车的质量 {CAR.m} kg。控制器会变换电压和电流，电池的电流和电机线圈里的电流不是同一个数。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四件事都做完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">P = Fv：功率一定时，速度越大，牵引力越小</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">全力加速：60 km/h 以前牵引力 {fx(CAR.Fmax)} N，以后功率恒为 {kW(CAR.Pmax)} kW，120 km/h 时牵引力只剩 {fx(tractionMax(mps(120)))} N。60 km/h 匀速：平路 {kW(cruisePower(V60))} kW，10% 的坡 {kW(cruisePower(V60, SLOPE))} kW。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">P = F v</div>
            <div className="mt-1 text-[46px] leading-none font-bold tracking-tight tabular-nums">{kW(P)}<span className="ml-1 text-[15px] font-medium text-white/55">kW</span></div>
            <div className="mt-1.5 text-[13px] text-white/55">{phase === 'hold60' || phase === 'hold120' ? `到 ${fx(kmh(v))} km/h 这一刻的机械功率` : '车轮上的机械功率'}</div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="v" value={fx(kmh(v))} unit="km/h" />
            <ParamTile symbol="F" value={fx(F)} unit="N · 牵引力" />
            <ParamTile symbol="a" value={fx(moving ? a : 0, 2)} unit="m/s²" />
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">全力加速时的牵引力 F（kN）和阻力 f（虚线）</h2>
          <Chart xs={[0, 140]} ys={[0, 10]} xt={[0, 30, 60, 90, 120]} yt={[0, 4.5, 9]} xl="v / (km/h)" yl="F / kN" h={112}
            lines={[{ pts: curve.map(c => [c.k, c.F]), color: COL.F }, { pts: curve.map(c => [c.k, c.f]), color: '#ffffff', dash: true }]} dots={moving ? [{ x: kmh(v), y: F / 1000, color: COL.F }] : []} />
          <h2 className="mt-2 text-[12.5px] text-white/55">全力加速时的功率 P（kW）</h2>
          <Chart xs={[0, 140]} ys={[0, 170]} xt={[0, 30, 60, 90, 120]} yt={[0, 75, 150]} xl="v / (km/h)" yl="P / kW" h={112}
            lines={[{ pts: curve.map(c => [c.k, c.P]), color: COL.cur }]} dots={moving ? [{ x: kmh(v), y: P / 1000, color: COL.cur }] : []} />
          <h2 className="mt-3 text-[12.5px] text-white/55">电池这一头（效率 {CAR.eta * 100}%）</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ParamTile symbol="I" value={fx(bat.I)} unit="A · 电池输出电流" />
            <ParamTile symbol="U" value={fx(bat.U, 1)} unit="V · 路端电压" />
          </div>
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'floor'} pulse={next === 'floor'} onClick={floor} disabled={phase === 'acc60' || phase === 'acc120' || phase === 'stop'}>{phase === 'hold60' ? '继续加速到 120 km/h' : '从静止全力加速'}</LabButton>
        <LabButton primary={next === 'cruise'} pulse={next === 'cruise'} onClick={() => setPhase('cruise')} disabled={phase === 'cruise' || phase === 'stop' || !T.done.a60}>60 km/h 匀速</LabButton>
      </>}
      extras={<Control label="路面"><Segmented label="路面" pulse={next === 'road'} want={next === 'road' ? want ?? null : null} value={road} onChange={r => pickRoad(r as Road)} disabled={phase !== 'cruise'} options={[{ value: 'flat', label: '平路' }, { value: 'slope', label: '10% 上坡' }]} /></Control>}
    />
  )
}
