// 牛顿运动定律 · 第 6 课 货梯里的秤：50 kg 的纸箱放在轿厢里的平台秤上，货梯从一层到三层再回来。每一趟加速 2 s、匀速 3 s、减速 2 s。
// 纸箱上画重力（长度不变）和支持力（变长变短），轿厢旁边画速度和加速度；面板上的 F–t 和 v–t 图线边走边画。
import { useRef, useState } from 'react'
import * as THREE from 'three'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { Vec, useRun, type VecHandle } from './gear'
import { LiftAt } from './idle'
import { useSpace } from './keys'
import { COL, LIFTP, type V3 } from './layout'
import { LESSONS, goLesson } from './lessons'
import { BOX, Car, SCALE_TOP, SH } from './lift'
import { NARRATION } from './narration'
import { G, LIFT, accelFromScale, liftAt, liftTrip, type Dir } from './physics'
import { Finale, Plot, Table, num } from './views'
import { VOICE } from './voice'
import { Place } from './world'

const W = LIFT.m * G, UP = liftTrip('up'), DOWN = liftTrip('down')
const TASKS: Task[] = [
  { id: 'up', text: '上行一趟：记下起步、匀速、到站前三段秤的示数', note: `${num(UP.legs[0].N, 0)} N、${num(UP.legs[1].N, 0)} N、${num(UP.legs[2].N, 0)} N` },
  { id: 'down', text: '下行一趟：三段的示数和上行比，哪两段对调了', note: `下行是 ${num(DOWN.legs[0].N, 0)}、${num(DOWN.legs[1].N, 0)}、${num(DOWN.legs[2].N, 0)} N：起步和到站对调了` },
  { id: 'calc', text: `用起步时的示数 ${num(UP.legs[0].N, 0)} N 算出加速度，和货梯的设定对一对`, note: `a = (${num(UP.legs[0].N, 0)} − ${num(W, 0)}) ÷ ${LIFT.m} = ${num(accelFromScale(UP.legs[0].N, LIFT.m), 1)} m/s²，和设定一样` },
  { id: 'grav', text: '看重力箭头：超重的时候，纸箱受的重力变大了吗', note: `没有：重力一直是 ${num(W, 0)} N，变的是秤对它的支持力` },
]
/** 箭头：每 1 N、每 1 m/s、每 1 m/s² 画多长（m） */
const KF = 0.0032, KV = 0.6, KA = 1.0
const LEG = ['起步', '匀速', '到站前']
const state = (N: number) => N > W + 1 ? '超重' : N < W - 1 ? '失重' : '不超重也不失重'

function Rig({ dir, at, run, onDone, onTick, reading, tag }: { dir: Dir; at: 'f1' | 'f3'; run: number; onDone: () => void; onTick: (t: number) => void; reading: string; tag: V3 }) {
  const car = useRef<THREE.Group>(null), Gv = useRef<VecHandle>(null), Nv = useRef<VecHandle>(null), vv = useRef<VecHandle>(null), av = useRef<VecHandle>(null)
  const [y, setY] = useState(at === 'f3' ? SH.top : 0), last = useRef(-1), sent = useRef(0)
  useRun(run, t => {
    const T = Math.min(UP.T, t), q = run ? liftAt(dir, T) : { h: 0, v: 0, a: 0, N: W }
    const y0 = run ? (dir === 'up' ? 0 : SH.top) : (at === 'f3' ? SH.top : 0), yy = y0 + q.h
    if (Math.abs(yy - last.current) > 0.03 || (yy !== last.current && (q.v === 0))) { last.current = yy; setY(yy) }
    const bx = LIFTP.x + SH.carX + 0.05, by = yy + SCALE_TOP + BOX.h / 2, bz = LIFTP.z + 0.05 + BOX.d / 2 + 0.1
    Gv.current?.set([bx - 0.12, by, bz], [0, -W * KF, 0])
    Nv.current?.set([bx + 0.12, by, bz], [0, q.N * KF, 0])
    vv.current?.set([LIFTP.x + SH.carX + 1.45, yy + 1.3, LIFTP.z + 1.2], [0, q.v * KV, 0])
    av.current?.set([LIFTP.x + SH.carX + 1.75, yy + 1.3, LIFTP.z + 1.2], [0, q.a * KA, 0])
    tag[1] = yy + 2.75
    onTick(run ? T : 0)
    if (run && t >= UP.T && sent.current !== run) { sent.current = run; onDone() }
  })
  return <>
    <LiftAt y={y}><group ref={car}><Car reading={reading} /></group></LiftAt>
    <Vec ref={Gv} color={COL.G} thick={0.035} /><Vec ref={Nv} color={COL.N} thick={0.035} />
    <Vec ref={vv} color={COL.v} thick={0.04} /><Vec ref={av} color={COL.a} thick={0.04} />
  </>
}

export default function Lesson6() {
  const T = useTasks('gewu:newton:6', TASKS)
  const [at, setAt] = useState<'f1' | 'f3'>('f1')
  const [dir, setDir] = useState<Dir>('up')
  const [run, setRun] = useState(0), n = useRef(0)
  const [phase, setPhase] = useState<'ready' | 'run' | 'stop'>('ready')
  const [t, setT] = useState(0)
  const [rows, setRows] = useState<Dir[]>([])
  const tag = useRef<V3>([LIFTP.x + SH.carX, 2.75, LIFTP.z + 1.1]).current
  const go = (d: Dir) => { if (phase !== 'ready' || (d === 'up') !== (at === 'f1')) return; setDir(d); setRun(++n.current); setPhase('run') }
  const record = () => {
    if (phase !== 'stop') return
    const next = [...rows, dir]; setRows(next); setPhase('ready'); setRun(0); setAt(dir === 'up' ? 'f3' : 'f1')
    T.check(id => id === 'up' || id === 'calc' ? next.includes('up') : id === 'down' || id === 'grav' ? next.includes('down') : false)
  }
  const resetAll = () => { setAt('f1'); setDir('up'); setRun(0); setPhase('ready'); setT(0); setRows([]); T.reset() }
  useSpace(() => phase === 'stop' ? record() : go(at === 'f1' ? 'up' : 'down'))
  const q = run ? liftAt(dir, t) : { h: 0, v: 0, a: 0, N: W }
  const leg = !run ? -1 : t < LIFT.ta ? 0 : t < LIFT.ta + LIFT.tc ? 1 : t < UP.T ? 2 : 3

  const task = T.current
  const next: 'up' | 'down' | 'rec' | null = !task || phase === 'run' ? null : phase === 'stop' ? 'rec' : at === 'f1' ? 'up' : 'down'
  const hint = !task ? '超重还是失重，看加速度朝上还是朝下。'
    : phase === 'run' ? (dir === 'up' ? ['上行起步：加速度向上，示数变大', '匀速上行：示数回到 490 N', '到站前：速度还向上，加速度已经向下，示数变小'][Math.min(2, leg)] : ['下行起步：加速度向下，示数变小', '匀速下行：示数回到 490 N', '到站前：速度向下，加速度向上，示数变大'][Math.min(2, leg)])
    : next === 'rec' ? (dir === 'up' ? '到三层了。记录这一趟的三段示数' : '回到一层了。记录这一趟的三段示数')
    : next === 'up' ? '让货梯上行，从一层到三层' : '让货梯下行，回到一层'

  // F–t 和 v–t：走过的部分
  const pts = (f: (x: number) => number): [number, number][] => { const o: [number, number][] = []; if (!run) return o; for (let x = 0; x <= t + 1e-9; x += 0.05) o.push([x, f(x)]); o.push([t, f(t)]); return o }
  const Nline = pts(x => liftAt(dir, Math.min(x, UP.T - 1e-6)).N), vline = pts(x => liftAt(dir, x).v)
  const reading = num(q.N, 0)
  const labels: Label[] = [
    { id: 'box', at: tag, ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>秤的示数</small>{reading} N{run !== 0 && <span className={`delta ${q.N === W ? 'eq' : ''}`}>{state(q.N)}</span>}</> },
    { id: 'G', at: [LIFTP.x + SH.carX - 0.4, tag[1] - 2.6, LIFTP.z + 1.2], ax: 1, className: 'scene-name', children: `重力 ${num(W, 0)} N` },
    { id: 'va', at: [LIFTP.x + SH.carX + 1.6, tag[1] - 0.9, LIFTP.z + 1.2], ax: 0, className: 'scene-name', children: <><span style={{ color: COL.v }}>速度</span> · <span style={{ color: COL.a }}>加速度</span></> },
  ]
  return (
    <LabShell title="牛顿运动定律" lessons={LESSONS} current="6" narration={voiced(NARRATION['6'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="货梯"
      stage={<Place at={(run ? (t < 3) === (dir === 'up') : at === 'f1') ? 'l6' : 'l6t'} cur={['lift']} labels={labels}><Rig dir={dir} at={at} run={run} onDone={() => setPhase('stop')} onTick={setT} reading={reading} tag={tag} /></Place>}
      lesson={<LessonBlock no="6" title="货梯里的秤" concept="超重还是失重，看加速度朝上还是朝下" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">超重</b>：物体对支持物的压力（或对悬挂物的拉力）大于物体所受重力的现象，这时加速度向上。<b className="text-white">失重</b>：压力小于重力，加速度向下。</p>
          <p className="mt-3">对纸箱：N − mg = ma（向上为正）。秤显示的是纸箱对它的压力，和 N 大小相等。a 向上，N &gt; mg；a 向下，N &lt; mg。</p>
          <p className="mt-3">判断超重失重看加速度的方向，不看速度的方向：上行到站前，速度向上，加速度向下，是失重。</p>
          <p className="mt-3 text-[13.5px] text-white/65">纸箱 {LIFT.m} kg。货梯每一趟加速 {LIFT.ta} s、匀速 {LIFT.tc} s、减速 {LIFT.ta} s，加速度大小 {num(LIFT.a, 1)} m/s²，最大速度 {num(UP.vmax, 1)} m/s，升降 {num(UP.h, 0)} m。</p>
        </>} />}
      finale={T.finale && <Finale kicker="上下各走了一趟" title="加速度向上就超重，向下就失重；重力没有变" more={`加速度向上，秤的示数 ${num(UP.legs[0].N, 0)} N；加速度向下，${num(UP.legs[2].N, 0)} N。上行到站前速度向上、加速度向下，是失重。纸箱的重力一直是 ${num(W, 0)} N，变的是它对秤的压力。`} />}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center"><div className="font-formula text-[17px] italic text-white/65">N − mg = ma</div>
            <div className="mt-1 text-[42px] leading-none font-bold tracking-tight tabular-nums">{reading}<span className="ml-1 text-[15px] font-medium text-white/55">N</span></div></div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <ParamTile symbol="mg" value={num(W, 0)} unit="N · 重力" />
            <ParamTile symbol="a" value={num(q.a, 1)} unit="m/s² · 向上为正" />
            <ParamTile symbol="v" value={num(q.v, 1)} unit="m/s" />
          </div>
          <h2 className="mt-3 text-[12.5px] text-white/55">秤的示数 F–t</h2>
          <Plot h={130} x={{ min: 0, max: 7.4, ticks: [0, 2, 5, 7], label: 't / s' }} y={{ min: 400, max: 580, ticks: [440, 490, 540], label: 'F / N' }} series={[{ pts: Nline, color: COL.N, line: true }]} />
          <h2 className="mt-2 text-[12.5px] text-white/55">速度 v–t（向上为正）</h2>
          <Plot h={118} x={{ min: 0, max: 7.4, ticks: [0, 2, 5, 7], label: 't / s' }} y={{ min: -2.4, max: 2.4, ticks: [-2, 0, 2], label: 'v / (m/s)' }} series={[{ pts: vline, color: COL.v, line: true }]} />
          {rows.length > 0 && <Table head={['', ...LEG]} rows={rows.map(d => [d === 'up' ? '上行' : '下行', ...liftTrip(d).legs.map(l => `${num(l.N, 0)} N`)])} />}
          {rows.includes('up') && <p className="mt-2 text-[13px] text-white/75">由 {num(UP.legs[0].N, 0)} N 反推：a = ({num(UP.legs[0].N, 0)} − {num(W, 0)}) ÷ {LIFT.m} = {num(accelFromScale(UP.legs[0].N, LIFT.m), 1)} m/s²</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary={at === 'f1'} pulse={next === 'up'} onClick={() => go('up')} disabled={phase !== 'ready' || at !== 'f1'}>上行</LabButton>
        <LabButton primary={at === 'f3'} pulse={next === 'down'} onClick={() => go('down')} disabled={phase !== 'ready' || at !== 'f3'}>下行</LabButton>
        <LabButton pulse={next === 'rec'} onClick={record} disabled={phase !== 'stop'}>记录</LabButton>
      </>}
      extras={null}
    />
  )
}
