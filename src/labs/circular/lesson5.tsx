// 圆周运动 · 第 5 课 倾斜弯道：路面向内倾斜，重力和支持力的合力水平指向圆心。按设计速度过弯不需要侧向摩擦力；快了、慢了，摩擦力的方向相反。
// 镜头跟着车：车留在画面中间，赛道从车下滑过。
import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { Car } from './car'
import { Vec } from './fx'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { BANK, CAR_W, bankAngle, bankFriction, bankGive, bankNormal, bankSlip, deg, fmt, needForce } from './physics'
import { useRun } from './run'
import { S, frame, onTrack, poseQuat, trackAt } from './track'
import { Bars, Big, COL, Finale, Records } from './views'
import { VOICE } from './voice'
import { Place, START } from './world'

type Ice = 'dry' | 'ice'
const ROADS: Record<Ice, string> = { dry: '干燥', ice: '结冰' }
const WANT: Record<string, [Ice, number]> = { a: ['dry', 20], b: ['dry', 25], c: ['dry', 15], d: ['ice', 20], e: ['ice', 25] }
const TASKS: Task[] = [
  { id: 'a', text: '干路面，20 m/s 过弯，看摩擦力', note: '重力和支持力的合力正好等于需要的向心力：侧向摩擦力为 0' },
  { id: 'b', text: '加到 25 m/s，看摩擦力朝哪边', note: `合力不够了：摩擦力 ${fmt(bankFriction(25))} N，沿坡面向下，帮着把车拉向内侧` },
  { id: 'c', text: '降到 15 m/s，再看方向', note: `合力多了：摩擦力 ${fmt(-bankFriction(15))} N，沿坡面向上，不让车滑下去` },
  { id: 'd', text: '路面结冰，20 m/s 过弯', note: '没有摩擦力也过得去：这个速度本来就不靠摩擦力' },
  { id: 'e', text: '结冰，25 m/s 过弯', note: '没有摩擦力补上差的那一份，车沿坡面滑向外侧' },
]
const LEAD = S.B0 - START.bank, ARC = 86, SIDE = 4.5
const P0 = trackAt(START.bank), FS = 1 / 5200
const state = (v: number) => v === 20 ? '为 0' : v > 20 ? '沿坡面向下' : '沿坡面向上'

export default function Lesson5() {
  const [road, setRoad] = useState<Ice>('dry')
  const [v, setV] = useState<number | null>(null)
  const [rows, setRows] = useState<[Ice, number][]>([])
  const T = useTasks('gewu:circular:5', TASKS)
  const slip = v && road === 'ice' ? bankSlip(v) : 0, slides = Math.abs(slip) > 0.01
  // 结冰又不是设计速度：进弯以后沿坡面横着滑，滑出 SIDE 米到路边就停
  const tSide = slides ? Math.sqrt(2 * SIDE / Math.abs(slip)) : 0
  const dur = !v ? 1 : slides ? LEAD / v + tSide + 0.7 : (LEAD + ARC) / v
  const run = useRun(dur)
  const disp = useMemo(() => new THREE.Vector3(), []), spin = useMemo(() => ({ a: 0 }), []), quat = useMemo(() => new THREE.Quaternion(), []), pos = useMemo(() => new THREE.Vector3(), [])
  useEffect(() => { if (!run.done || !v) return; setRows(q => q.some(x => x[0] === road && x[1] === v) ? q : [...q, [road, v]]); T.check(id => WANT[id][0] === road && WANT[id][1] === v) }, [run.done])   // eslint-disable-line react-hooks/exhaustive-deps
  const go = (x: number) => { if (run.running) return; setV(x); setTimeout(run.start, 0) }
  const pick = (k: Ice) => { if (run.running) return; setRoad(k); setV(null); run.reset() }
  const resetAll = () => { setRoad('dry'); setV(null); setRows([]); run.reset(); T.reset() }
  const task = T.current, w = task ? WANT[task.id] : null
  const { hint, next }: { hint: string; next: 'road' | number | null } = !task ? { hint: '路面倾斜，支持力就能分担向心力。', next: null }
    : run.running ? { hint: slides ? (slip > 0 ? '冰面给不了摩擦力，车沿坡面往外侧滑…' : '冰面给不了摩擦力，车沿坡面往内侧滑…') : '车在过弯，看车上的几支箭头…', next: null }
    : road !== w![0] ? { hint: `把路面换成“${ROADS[w![0]]}”`, next: 'road' }
    : { hint: `${ROADS[road]}路面：按“${w![1]} m/s 过弯”`, next: w![1] }

  const t = run.t ?? 0, tIn = v ? Math.max(0, t - LEAD / v) : 0, tt = Math.min(tIn, tSide || 1e9)
  const s = START.bank + (v && run.t !== null ? Math.min(v * t, slides ? LEAD + v * tSide : LEAD + ARC) : 0)
  const q = slides ? -Math.sign(slip) * Math.min(SIDE, 0.5 * Math.abs(slip) * tt * tt) : 0        // 往外侧是负的
  const p = trackAt(s), f = frame(p)
  onTrack(s, q, 0, pos); disp.set(pos.x - P0.x, pos.y - P0.y, pos.z - P0.z); spin.a = (s - START.bank) / 0.33
  poseQuat(p, slides ? Math.sign(slip) * -0.25 * Math.min(1, tt / Math.max(0.01, tSide)) : 0, quat)
  const inTurn = v !== null && run.t !== null && s > S.B0 + 2, Nn = v ? bankNormal(v) : 0, fr = v && road === 'dry' ? bankFriction(v) : 0
  const up: [number, number, number] = [f.up.x, f.up.y, f.up.z], lf: [number, number, number] = [f.left.x, f.left.y, f.left.z], hub: [number, number, number] = [f.up.x * 0.7, f.up.y * 0.7, f.up.z * 0.7]
  const flatIn: [number, number, number] = [Math.sin(p.th), 0, -Math.cos(p.th)]           // 水平指向圆心
  const stopped = run.done && slides
  const labels: Label[] = [
    { id: 'f', at: [P0.x, P0.y + 4.6, P0.z], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: inTurn && !stopped ? 1 : 0 }, children: road === 'ice' ? <><small>冰面</small>没有摩擦力</> : <><small style={{ color: COL.f }}>侧向摩擦力{v ? state(v) : ''}</small>{fmt(Math.abs(fr))} N</> },
    { id: 'out', at: [P0.x, P0.y + 3.4, P0.z], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: stopped ? 1 : 0 }, children: <><small>没有摩擦力</small>{slip > 0 ? '滑到了外侧护墙边' : '滑到了内侧路边'}</> },
    { id: 'n1', at: [P0.x + 9, P0.y + 4.4, P0.z + 6.5], ax: 0.5, name: true, className: 'scene-name transition-opacity', style: { opacity: run.t === null ? 1 : 0 }, children: `外侧高、内侧低 · 倾角 ${deg(bankAngle()).toFixed(1)}°` },
  ]
  return (
    <LabShell title="圆周运动" lessons={LESSONS} current="5" narration={voiced(NARRATION['5'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="赛车（弯道半径 100 m）"
      stage={<Place at="bank" cur={[]} labels={labels} disp={disp} road={road}>
        <group position={[P0.x, P0.y + 0.012, P0.z]}>
          <group quaternion={[quat.x, quat.y, quat.z, quat.w]}><Car spin={spin} /></group>
          {inTurn && <>
            <Vec from={hub} dir={[0, -1, 0]} len={CAR_W * FS} color={COL.g} />
            <Vec from={hub} dir={up} len={Nn * FS} color={COL.n} />
            <Vec from={hub} dir={flatIn} len={bankGive() * FS} color={COL.net} opacity={0.9} thick={1.8} />
            {Math.abs(fr) > 1 && <Vec from={hub} dir={fr > 0 ? lf : [-lf[0], -lf[1], -lf[2]]} len={Math.abs(fr) * FS * 1.6} color={COL.f} />}
          </>}
        </group>
      </Place>}
      lesson={<LessonBlock no="5" title="倾斜弯道" concept="路面倾斜，支持力就能分担向心力" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>弯道外侧高、内侧低，支持力就不再竖直，它和重力的合力水平指向圆心，大小是 mg tanθ。合力正好等于需要的向心力时，车不需要侧向的摩擦力：</p>
          <p className="mt-3 font-formula italic">mg tanθ = m v² / r，v₀ = √(gr tanθ)</p>
          <p className="mt-3">速度比 v₀ 大，合力不够，摩擦力沿坡面向下帮着拉向内侧；比 v₀ 小，合力多了，摩擦力沿坡面向上。火车转弯时外轨垫高，道理相同。</p>
          <p className="mt-3 text-[13.5px] text-white/65">这个弯道半径 100 m，倾角 {deg(bankAngle()).toFixed(1)}°，设计速度 20 m/s。结冰时把摩擦力当作 0。画面里灰色是重力，青色是支持力，黄色是它们的合力，红色是摩擦力（画得比别的力长一些）。</p>
        </>} />}
      finale={T.finale && <Finale kicker="五次都试过了" title="按设计速度过倾斜弯道，重力和支持力的合力正好提供向心力" more={`同样 20 m/s、半径 100 m，走水平弯道要靠 ${fmt(needForce(20, BANK.r))} N 的摩擦力；路面倾斜 ${deg(bankAngle()).toFixed(1)}° 以后一点也不用。`} onClose={() => T.setFinale(false)} />}
      panel={
        <Glass className="px-4 py-4">
          <Big formula={road === 'ice' ? '侧向摩擦力（结冰）' : `侧向摩擦力${v ? ' · ' + state(v) : ''}`} value={!v ? '—' : road === 'ice' ? '0' : fmt(Math.abs(fr))} unit="N" color={COL.f} />
          <div className="mt-4"><Bars max={8000} items={[{ name: '需要的向心力 m v² / r', value: v ? needForce(v, BANK.r) : null, color: COL.f }, { name: '重力和支持力的合力 mg tanθ', value: bankGive(), color: COL.net }]} /></div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="v" value={v ? String(v) : '—'} unit="m/s" />
            <ParamTile symbol="θ" value={deg(bankAngle()).toFixed(1)} unit="° · 倾角" />
            <ParamTile symbol="N" value={v ? fmt(Nn) : '—'} unit="N · 支持力" />
          </div>
          <Records title="记录" head={['路面', 'v (m/s)', '摩擦力', '结果']} rows={rows.map(([k, x]) => [ROADS[k], String(x), k === 'ice' ? '0' : x === 20 ? '0' : `${fmt(Math.abs(bankFriction(x)))} N ${x > 20 ? '向下' : '向上'}`, k === 'ice' && x !== 20 ? (x > 20 ? '滑向外侧' : '滑向内侧') : '过弯'])} />
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 15} onClick={() => go(15)} disabled={run.running}>15 m/s 过弯</LabButton>
        <LabButton pulse={next === 20} onClick={() => go(20)} disabled={run.running}>20 m/s 过弯</LabButton>
        <LabButton pulse={next === 25} onClick={() => go(25)} disabled={run.running}>25 m/s 过弯</LabButton>
      </>}
      extras={<Control label="路面"><Segmented label="路面" pulse={next === 'road'} want={next === 'road' ? w![0] : null} value={road} onChange={k => pick(k)} disabled={run.running} options={(Object.keys(ROADS) as Ice[]).map(k => ({ value: k, label: ROADS[k] }))} /></Control>}
    />
  )
}
