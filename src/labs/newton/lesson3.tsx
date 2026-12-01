// 牛顿运动定律 · 第 3 课 牛顿第二定律：搬运机器人驮着货架在一层主通道上走一趟，三段：动力 300 N 加速、动力 100 N 匀速、断开动力滑行到停。
// 车上画动力、阻力、合力、加速度四根箭头；面板上的 v–t 图线边走边画，三段的斜率就是三段的加速度。位置由计算核心的 robotAt 算出来。
import { useRef, useState } from 'react'
import * as THREE from 'three'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { Vec, useRun, type VecHandle } from './gear'
import { useSpace } from './keys'
import { AISLE, COL, type SpotKey, type V3 } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { LEGS, ROBOT, robotAt, robotTrip } from './physics'
import { RobotWithShelf } from './robot'
import { Finale, Plot, Table, num } from './views'
import { VOICE } from './voice'
import { Place } from './world'

const TRIP = robotTrip()
const TASKS: Task[] = [
  { id: 'l1', text: '用 300 N 的动力走 4 s：读出合力和加速度', note: `合力 ${TRIP[0].net} N，a = ${num(TRIP[0].a)} m/s²，4 s 后 ${num(TRIP[0].v1)} m/s，走了 ${num(TRIP[0].x1, 1)} m` },
  { id: 'l2', text: '把动力降到 100 N 走 3 s：有动力，为什么不加速', note: `动力和阻力都是 ${ROBOT.f} N，合力为零：匀速，又走了 ${num(TRIP[1].x1 - TRIP[1].x0, 1)} m` },
  { id: 'l3', text: '断开动力：看断开的那一瞬间速度和加速度各是多少', note: `那一瞬间速度还是 ${num(TRIP[2].v0)} m/s，加速度已经是 ${num(TRIP[2].a)} m/s²` },
  { id: 'slope', text: '在 v–t 图上读三段的斜率，和算出来的加速度对一对', note: `三段斜率 ${num(TRIP[0].a)}、${num(TRIP[1].a)}、${num(TRIP[2].a)} m/s²，和 F合/m 一致` },
]
/** 箭头的比例：每 1 N、每 1 m/s² 画多长（m） */
const KF = 0.0055, KA = 1.1
const BTN = [`动力 ${LEGS[0].F} N，走 ${LEGS[0].t} s`, `动力 ${LEGS[1].F} N，走 ${LEGS[1].t} s`, '断开动力']

function Run({ leg, done, run, onTick, onDone, tag }: { leg: number; done: number; run: number; onTick: (t: number) => void; onDone: () => void; tag: V3 }) {
  const g = useRef<THREE.Group>(null), F = useRef<VecHandle>(null), f = useRef<VecHandle>(null), net = useRef<VecHandle>(null), a = useRef<VecHandle>(null)
  const seg = leg >= 0 ? TRIP[leg] : null, last = useRef(-1)
  useRun(run, t => {
    // 在走：按这一段的时间算；停着等下一步：停在上一段的终点，箭头保持上一段的样子（全部走完就没有箭头）
    const T = seg ? Math.min(seg.t1, seg.t0 + t) : done > 0 ? TRIP[done - 1].t1 : 0
    const s = seg ?? (done > 0 && done < 3 ? TRIP[done - 1] : null)
    const p = robotAt(T), moving = p.v > 1e-6
    const drive = s ? s.F : 0, resist = s && (moving || s.F > ROBOT.f) ? ROBOT.f : 0, netF = drive - resist
    const x0 = AISLE.x0 + p.x
    g.current?.position.set(x0, 0, AISLE.z)
    F.current?.set([x0 + 0.55, 0.2, AISLE.z + 0.5], [drive * KF, 0, 0])
    f.current?.set([x0 - 0.55, 0.2, AISLE.z + 0.5], [-resist * KF, 0, 0])
    net.current?.set([x0 + (netF < 0 ? 0.2 : -0.2), 2.55, AISLE.z], [netF * KF, 0, 0])
    a.current?.set([x0 + (netF < 0 ? 0.2 : -0.2), 2.25, AISLE.z], [(s && moving ? s.a : 0) * KA, 0, 0])
    tag[0] = x0
    if (Math.abs(T - last.current) > 0.05) { last.current = T; onTick(T) }
  }, seg ? [seg.t1 - seg.t0] : [], () => onDone())
  return <>
    <group ref={g} position={[AISLE.x0, 0, AISLE.z]}><RobotWithShelf glow={1} /></group>
    <Vec ref={F} color={COL.F} thick={0.04} /><Vec ref={f} color={COL.f} thick={0.04} /><Vec ref={net} color={COL.net} thick={0.05} /><Vec ref={a} color={COL.a} thick={0.035} />
  </>
}

export default function Lesson3() {
  const T = useTasks('gewu:newton:3', TASKS)
  const [done, setDone] = useState(0)                // 走完了几段
  const [leg, setLeg] = useState(-1)                 // 正在走哪一段（-1 没在走；-2 全部走完）
  const [run, setRun] = useState(0), n = useRef(0)
  const [now, setNow] = useState(0)                  // 全程已经过了多少秒
  const [spot, setSpot] = useState<SpotKey>('l3a')
  const tag = useRef<V3>([AISLE.x0, 2.9, AISLE.z]).current
  const start = (i: number) => {
    if (leg >= 0 || done !== i) return
    setLeg(i); setRun(++n.current); setSpot(i === 0 ? 'l3a' : i === 1 ? 'l3b' : 'l3c')
    if (i === 2) setTimeout(() => T.check(id => id === 'l3'), 1600)
  }
  const onDone = () => { const i = leg; setLeg(i === 2 ? -2 : -1); setDone(i + 1); T.check(id => id === ['l1', 'l2', 'xx'][i] || (i === 2 && (id === 'l3' || id === 'slope'))) }
  const resetAll = () => { setDone(0); setLeg(-1); setRun(0); setNow(0); setSpot('l3a'); T.reset() }
  useSpace(() => start(done))
  const p = robotAt(now), seg = leg >= 0 ? TRIP[leg] : null, curA = seg ? seg.a : 0
  const driving = seg ? seg.F : 0, netF = seg ? (p.v > 1e-6 || seg.F > ROBOT.f ? seg.F - ROBOT.f : 0) : 0

  const task = T.current
  const cutJust = leg === 2 && now - TRIP[2].t0 < 2.5
  const hint = !task ? '合力决定加速度，不决定速度。'
    : leg === 0 ? '机器人在加速…' : leg === 1 ? '动力还在，速度却不变…'
    : cutJust ? `断开了：速度还是 ${num(TRIP[2].v0)} m/s，加速度已经是 ${num(TRIP[2].a)} m/s²`
    : leg === 2 ? '机器人慢慢减速，等它停下…'
    : done === 0 ? `用 ${LEGS[0].F} N 的动力走 ${LEGS[0].t} s：看合力和加速度`
    : done === 1 ? `把动力降到 ${LEGS[1].F} N，再走 ${LEGS[1].t} s`
    : done === 2 ? '断开动力，看它怎样停下来' : '读 v–t 图上三段的斜率'

  // v–t 图：走过的部分画实线；断开动力处一条竖虚线
  const upto = leg === -2 || done === 3 ? TRIP[2].t1 : now
  const curve: [number, number][] = []
  for (let t = 0; t <= upto + 1e-9; t += 0.25) curve.push([t, robotAt(t).v])
  if (upto > 0) curve.push([upto, robotAt(upto).v])
  const marks = [7, 15].filter((_, i) => upto >= [7, 15][i] - 1e-6).map((at, i) => ({ at, text: i ? '停下' : '断开动力', color: i ? undefined : COL.f }))
  const listed = TRIP.slice(0, done)
  const vis = spot === 'l3a' ? [0, 8] : spot === 'l3b' ? [8, 20] : [20, 36]
  const labels: Label[] = [
    { id: 'r', at: tag, ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>v</small>{num(p.v)} m/s<span className={`delta ${netF === 0 ? 'eq' : ''}`}>F合 {num(netF, 0)} N</span></> },
    ...Array.from({ length: 11 }, (_, i) => i * 4).filter(d => d >= vis[0] && d <= vis[1]).map(d => ({ id: `m${d}`, at: [AISLE.x0 + d, 0.02, AISLE.z + 1.7] as V3, ax: 0.5, className: 'scene-name', children: `${d} m` })),
  ]
  return (
    <LabShell title="牛顿运动定律" lessons={LESSONS} current="3" narration={voiced(NARRATION['3'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="搬运机器人"
      stage={<Place at={spot} cur={['robot']} labels={labels}><Run leg={leg} done={done} run={run} onTick={setNow} onDone={onDone} tag={tag} /></Place>}
      lesson={<LessonBlock no="3" title="牛顿第二定律" concept="合力决定加速度，不决定速度" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">牛顿第二定律</b>：物体加速度的大小跟它受到的作用力成正比、跟它的质量成反比，加速度的方向跟作用力的方向相同。F合 = ma。</p>
          <p className="mt-3">加速度和合力是同一时刻的：合力一变，加速度立刻跟着变；速度要靠加速度一点点改变，不能突变。所以断开动力的那一刻，机器人还以 {num(TRIP[2].v0)} m/s 前进，加速度已经朝后了。</p>
          <p className="mt-3"><b className="text-white">1 N 是多大</b>：使质量 1 kg 的物体产生 1 m/s² 加速度的力，1 N = 1 kg·m/s²。</p>
          <p className="mt-3 text-[13.5px] text-white/65">机器人连货架 {ROBOT.m} kg，行驶时受到 {ROBOT.f} N 的阻力，方向跟运动方向相反；停着的时候没有。</p>
        </>} />}
      finale={T.finale && <Finale kicker="三段都走完了" title="F合 = ma：合力和加速度同一时刻、同一方向" more={`合力 ${TRIP[0].net} N，加速度 ${num(TRIP[0].a)} m/s²；合力为零，速度再大也不加速；合力向后，加速度立刻向后，速度却是一点点减下来的。全程 ${num(TRIP[2].t1, 0)} s，停在 ${num(TRIP[2].x1, 0)} m 处。`} />}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center"><div className="font-formula text-[17px] italic text-white/65">a = F合 / m</div>
            <div className="mt-1 text-[42px] leading-none font-bold tracking-tight tabular-nums" style={{ color: leg >= 0 ? COL.a : undefined }}>{leg >= 0 ? num(curA) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">m/s²</span></div></div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <ParamTile symbol="F" value={String(driving)} unit="N · 动力" />
            <ParamTile symbol="f" value={leg >= 0 && (p.v > 1e-6 || driving > ROBOT.f) ? String(ROBOT.f) : '0'} unit="N · 阻力" />
            <ParamTile symbol="F合" value={num(netF, 0)} unit="N" />
          </div>
          <p className="mt-2 text-[12.5px] text-white/55">m = {ROBOT.m} kg · 走了 {num(p.x, 1)} m · {num(upto, 1)} s</p>
          <h2 className="mt-3 text-[12.5px] text-white/55">v–t 图线</h2>
          <Plot x={{ min: 0, max: 16, ticks: [0, 4, 7, 11, 15], label: 't / s' }} y={{ min: 0, max: 5, ticks: [0, 1, 2, 3, 4], label: 'v / (m/s)' }}
            series={[{ pts: curve, color: COL.v, line: true }]} marks={marks} />
          {listed.length > 0 && <Table head={['段', 'F合 / N', '斜率 / (m/s²)', '位移 / m']} rows={listed.map((s, i) => [['加速', '匀速', '滑行'][i], num(s.net, 0), num(s.a), num(s.x1 - s.x0, 1)])} />}
        </Glass>
      }
      actions={<>
        {BTN.map((b, i) => <LabButton key={i} primary={i === done} pulse={!!task && leg < 0 && done === i} onClick={() => start(i)} disabled={leg >= 0 || leg === -2 || done !== i}>{b}</LabButton>)}
      </>}
      extras={null}
    />
  )
}
