// 电动汽车 · 第 4 课 安培力让线圈转起来：电驱台架上剖开的电动机。给线圈通 250 A，看两条边上的安培力组成力偶；
// 电流减半，转矩减半；电流反向，电机反转；最后经减速器算到车轮上的驱动力。
import { useEffect, useRef, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useSettled, useSim } from './anim'
import { DIM } from './car'
import { ST, ZS } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { FARADAY, MOTOR, driveForce, fx, sideForce, torque, wheelTorque } from './physics'
import { R4, Rig4, type Spin } from './scene4'
import { VOICE } from './voice'
import { Place } from './world'

const TASKS: Task[] = [
  { id: 'on', text: '给线圈通上 250 A 的电流', note: `每条边受力 ${fx(sideForce(MOTOR.I))} N，${MOTOR.N} 匝合起来转矩 ${fx(torque(MOTOR.I))} N·m` },
  { id: 'half', text: '把电流减半', note: `安培力减半，转矩也减半：${fx(torque(MOTOR.I / 2))} N·m` },
  { id: 'rev', text: '让电流反向', note: '安培力反向，电机反转：车就倒着走' },
  { id: 'back', text: '调回 250 A、正向，读车轮上的驱动力', note: `车轮上 ${fx(wheelTorque(MOTOR.I))} N·m，驱动力 ${fx(driveForce(MOTOR.I))} N` },
]
const WANT: Record<string, [boolean, boolean | null]> = { on: [false, false], half: [true, false], rev: [true, true], back: [false, false] }

export default function Lesson4() {
  const [on, setOn] = useState(false), [half, setHalf] = useState(false), [rev, setRev] = useState(false)
  const T = useTasks('gewu:ev:4', TASKS)
  const I = on ? (half ? MOTOR.I / 2 : MOTOR.I) * (rev ? -1 : 1) : 0, cur = useRef(I); cur.current = I
  const live = useRef<Spin>({ rotor: 0, wheel: 0, disc: 0 })
  // 画面里转得比实际慢得多：250 A 时转子每秒转一圈多一点，车轮按减速比慢 9.9 倍
  useSim(0, dt => { const L = live.current; L.rotor += dt * 7.5 * cur.current / MOTOR.I; L.wheel = -L.rotor / MOTOR.gear; return 0 })
  const settled = useSettled(`${on}${half}${rev}`, 2400)
  const resetAll = () => { setOn(false); setHalf(false); setRev(false); T.reset() }
  useEffect(() => {
    if (!settled || !on) return
    T.check(id => (id === 'on' && !half && !rev) || (id === 'half' && half && !rev && !!T.done.on) || (id === 'rev' && rev && !!T.done.half) || (id === 'back' && !half && !rev && !!T.done.rev))
  }, [settled, on, half, rev])   // eslint-disable-line react-hooks/exhaustive-deps

  const task = T.current
  type Next = 'on' | 'half' | 'rev' | null
  const { hint, next }: { hint: string; next: Next } = (() => {
    if (!task) return { hint: '线圈两边的安培力组成力偶，转矩 M = NBILd。', next: null }
    if (!on) return { hint: '给线圈通上电流', next: 'on' }
    const [h, r] = WANT[task.id]
    if (half !== h) return { hint: h ? '把电流减半' : '把电流恢复到 250 A', next: 'half' }
    if (r !== null && rev !== r) return { hint: r ? '让电流反向' : '把电流改回正向', next: 'rev' }
    return { hint: task.id === 'back' ? '看车轮：读它对地面的驱动力…' : rev ? '反转了：看两条边上的力…' : half ? '转得慢了：看力的箭头…' : '转起来了：看线圈两条边受的力…', next: null }
  })()

  const X = ST.l4, mx = X + R4.mx, yo = R4.y - R4.drop, F = sideForce(Math.abs(I)), M = torque(Math.abs(I))
  const labels: Label[] = [
    { id: 'n1', at: [mx - 0.16, R4.y + 0.2, ZS - 0.05], ax: 1, name: true, className: 'scene-name -translate-y-full', children: '电动机（剖开）' },
    { id: 'n2', at: [mx, R4.y - 0.2, ZS + 0.17], ax: 0.5, name: true, className: 'scene-name translate-y-1', children: 'S 极（蓝）在前，N 极（红）在后' },
    { id: 'n3', at: [mx + 0.34, 0.74, ZS + 0.16], ax: 0.5, name: true, className: 'scene-name translate-y-1', children: '减速器' },
    { id: 'n4', at: [X + R4.wheel, yo + DIM.wheel + 0.03, ZS], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '车轮' },
    { id: 'n5', at: [X - 1.0, 0.98, ZS + 0.1], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '控制器' },
    { id: 'f', at: [mx + 0.03, R4.y - (rev ? -1 : 1) * 0.3, ZS + R4.rotor + 0.02], ax: 0, className: 'force-tag transition-opacity', style: { color: '#ff7ab8', opacity: I ? 1 : 0 }, children: `F = ${fx(F)} N` },
    { id: 'b', at: [mx + 0.14, R4.y + 0.16, ZS + 0.12], ax: 0, className: 'force-tag -translate-y-full', style: { color: '#9db8ff' }, children: 'B' },
    { id: 'i', at: [mx + (rev ? -1 : 1) * 0.16, R4.y + 0.01, ZS + R4.rotor + 0.02], ax: rev ? 1 : 0, className: 'force-tag transition-opacity', style: { color: '#ffd34d', opacity: I ? 1 : 0 }, children: 'I' },
    { id: 'm', at: [mx - 0.05, R4.y + 0.36, ZS], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: I ? 1 : 0 }, children: <><small>转矩</small>{fx(M)} N·m{rev ? ' · 反转' : ''}</> },
    { id: 'w', at: [X + R4.wheel, yo - DIM.wheel - 0.05, ZS], ax: 0.5, className: 'scene-tag translate-y-2 transition-opacity', style: { opacity: I ? 1 : 0 }, children: <><small>驱动力</small>{fx(driveForce(Math.abs(I)))} N</> },
  ]
  return (
    <LabShell title="电动汽车" lessons={LESSONS} current="4" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['4'], VOICE)} actionsLabel="线圈里的电流"
      stage={<Place at="l4" labels={labels}><Rig4 I={I} live={live} /></Place>}
      lesson={<LessonBlock no="4" title="安培力让线圈转起来" concept="线圈两边的安培力组成力偶，产生转矩" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>通电导线在磁场里受安培力 <span className="font-formula italic">F = B I L</span>，方向用左手定则判断。线圈的两条边电流方向相反，受的力一上一下，组成力偶，让线圈绕轴转动。</p>
          <p className="mt-2 text-center font-formula text-[17px] italic">M = N · B I L · d</p>
          <p className="mt-3">N 是匝数，d 是两条边的间距。转矩与电流成正比；电流反向，转矩反向。减速器让车轮比电机慢 {MOTOR.gear} 倍，转矩大 {MOTOR.gear} 倍；车轮对地面的驱动力 F = M轮 ÷ r。</p>
          <p className="mt-3">线圈里的电流来自电池放电。{MOTOR.I} A 就是每秒 {MOTOR.I} C，约 {fx(MOTOR.I / FARADAY * 1000, 1)}×10⁻³ mol 电子：电池里每秒也有这么多锂离子从负极搬到正极。</p>
          <p className="mt-3 text-white/60">这里用课本上的直流电动机模型讲原理。实际的车用三相交流电动机，由控制器按转子的位置换电流方向，让转矩始终朝一个方向。画面里转得比实际慢得多。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四件事都做完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">安培力 F = BIL 组成力偶，转矩 M = NBILd，与电流成正比</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">{MOTOR.I} A 时转矩 {fx(torque(MOTOR.I))} N·m，经 {MOTOR.gear} 倍减速，车轮上 {fx(wheelTorque(MOTOR.I))} N·m，驱动力 {fx(driveForce(MOTOR.I))} N。电流反向，电机反转。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">M = N · B I L · d</div>
            <div className="mt-1 text-[46px] leading-none font-bold tracking-tight tabular-nums">{fx(M)}<span className="ml-1 text-[15px] font-medium text-white/55">N·m</span></div>
            <div className="mt-1.5 text-[13px] text-white/55">{I === 0 ? '没有通电' : rev ? '电机的转矩 · 反转' : '电机的转矩 · 正转'}</div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="I" value={fx(I)} unit="A · 线圈里的电流" />
            <ParamTile symbol="F" value={fx(F)} unit="N · 一匝的一条边" />
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">电动机的参数</h2>
          <div className="mt-2 grid grid-cols-4 gap-2">
            <ParamTile symbol="B" value={String(MOTOR.B)} unit="T" />
            <ParamTile symbol="L" value={String(MOTOR.L)} unit="m" />
            <ParamTile symbol="d" value={String(MOTOR.d)} unit="m" />
            <ParamTile symbol="N" value={String(MOTOR.N)} unit="匝" />
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">传到车轮上（减速比 {MOTOR.gear}，车轮半径 {MOTOR.wheel} m）</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ParamTile symbol="M轮" value={fx(wheelTorque(Math.abs(I)))} unit="N·m" />
            <ParamTile symbol="F驱" value={fx(driveForce(Math.abs(I)))} unit="N · 驱动力" />
          </div>
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'on'} pulse={next === 'on'} onClick={() => setOn(o => !o)}>{on ? '断电' : '通电'}</LabButton>
        <LabButton primary={next === 'half'} pulse={next === 'half'} onClick={() => setHalf(h => !h)} disabled={!on}>{half ? '恢复 250 A' : '电流减半'}</LabButton>
        <LabButton primary={next === 'rev'} pulse={next === 'rev'} onClick={() => setRev(r => !r)} disabled={!on}>{rev ? '改回正向' : '电流反向'}</LabButton>
      </>}
      extras={null}
    />
  )
}
