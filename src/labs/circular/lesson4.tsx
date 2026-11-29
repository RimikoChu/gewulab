// 圆周运动 · 第 4 课 水平弯道和离心运动：水平路面上转弯，向心力只能靠轮胎和地面之间的静摩擦力。需要的向心力超过最大静摩擦力，车就滑向外侧。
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
import { FLAT, flatTurn, fmt, maxFriction, vMaxFlat, type RoadKey } from './physics'
import { useRun } from './run'
import { S, trackAt } from './track'
import { Bars, Big, COL, Finale, Records } from './views'
import { VOICE } from './voice'
import { Place, START } from './world'

const ROADS: Record<RoadKey, string> = { dry: '干燥', wet: '湿滑' }
const WANT: Record<string, [RoadKey, number]> = { a: ['dry', 18], b: ['dry', 25], c: ['wet', 18], d: ['wet', 12] }
const TASKS: Task[] = [
  { id: 'a', text: '干路面，18 m/s 过弯', note: `需要 ${fmt(flatTurn(18, 'dry').need)} N，路面最多能给 ${fmt(maxFriction(FLAT.mu.dry))} N：过得去` },
  { id: 'b', text: '干路面，25 m/s 过弯', note: `需要 ${fmt(flatTurn(25, 'dry').need)} N，超过了最大静摩擦力：车滑向外侧` },
  { id: 'c', text: '洒水变成湿路面，还用 18 m/s', note: `湿路面最多只能给 ${fmt(maxFriction(FLAT.mu.wet))} N，18 m/s 也过不去了` },
  { id: 'd', text: '湿路面，降到 12 m/s', note: `只需要 ${fmt(flatTurn(12, 'wet').need)} N：过得去。雨天过弯要减速` },
]
const LEAD = S.C1 - START.flat, ARC = S.D1 - S.C1, TAIL = 10, EDGE = FLAT.r + 7.3, BRAKE = 12
const C0 = trackAt(S.C1), CEN: [number, number] = [-120, -200 + FLAT.r], P0 = trackAt(START.flat)
const FS = 1 / 2400       // 力的箭头：1 N 画多长（m）

/** 滑出去的路线：进弯以后走半径 R 的大圆弧；越过路肩以后在砂石里匀减速，车身慢慢横过来。返回走了多远时的位置、朝向、车身多转的角度 */
function slide(v: number, R: number) {
  const at = (d: number) => { const th = C0.th - d / R; return { x: C0.x + R * Math.sin(C0.th) - R * Math.sin(th), z: C0.z - R * Math.cos(C0.th) + R * Math.cos(th), th } }
  let off = 0; while (off < 200) { const p = at(off); if (Math.hypot(p.x - CEN[0], p.z - CEN[1]) > EDGE) break; off += 0.25 }
  const stop = v * v / (2 * BRAKE), tOff = off / v, tEnd = tOff + v / BRAKE
  return { tEnd, off, pose: (t: number) => { const k = Math.max(0, Math.min(t, tEnd) - tOff), d = t < tOff ? v * t : off + v * k - BRAKE * k * k / 2; return { ...at(d), d, yaw: -1.0 * Math.pow((d - off) / stop, 1.5) * (d > off ? 1 : 0), inGravel: d > off } } }
}

export default function Lesson4() {
  const [road, setRoad] = useState<RoadKey>('dry')
  const [v, setV] = useState<number | null>(null)
  const [rows, setRows] = useState<[RoadKey, number][]>([])
  const T = useTasks('gewu:circular:4', TASKS)
  const res = v ? flatTurn(v, road) : null
  const sl = useMemo(() => v && res && !res.ok ? slide(v, res.slideR) : null, [v, road])   // eslint-disable-line react-hooks/exhaustive-deps
  const dur = !v ? 1 : sl ? LEAD / v + sl.tEnd + 0.8 : (LEAD + ARC + TAIL) / v
  const run = useRun(dur)
  const disp = useMemo(() => new THREE.Vector3(), []), spin = useMemo(() => ({ a: 0 }), []), quat = useMemo(() => new THREE.Quaternion(), [])
  useEffect(() => { if (!run.done || !v) return; setRows(q => q.some(x => x[0] === road && x[1] === v) ? q : [...q, [road, v]]); T.check(id => WANT[id][0] === road && WANT[id][1] === v) }, [run.done])   // eslint-disable-line react-hooks/exhaustive-deps
  const go = (x: number) => { if (run.running) return; setV(x); setTimeout(run.start, 0) }
  const pick = (k: RoadKey) => { if (run.running) return; setRoad(k); setV(null); run.reset() }
  const resetAll = () => { setRoad('dry'); setV(null); setRows([]); run.reset(); T.reset() }
  const task = T.current, w = task ? WANT[task.id] : null
  const { hint, next }: { hint: string; next: 'road' | number | null } = !task ? { hint: '摩擦力够提供向心力，车才拐得过弯。', next: null }
    : run.running ? { hint: res && !res.ok ? '摩擦力不够了，车越走越靠外…' : '车在过弯，红箭头是路面给它的摩擦力…', next: null }
    : road !== w![0] ? { hint: `把路面换成“${ROADS[w![0]]}”`, next: 'road' }
    : { hint: `${ROADS[road]}路面：按“${w![1]} m/s 过弯”`, next: w![1] }

  // 车这一刻在哪：进弯以前沿直道；过得去就沿弯道中线；过不去就走滑出去的路线
  const t = run.t ?? 0, d = (v ?? 0) * t, inTurn = v !== null && run.t !== null && d > LEAD
  let x = P0.x, z = P0.z, th = P0.th, yaw = 0, gravel = false, travelled = d
  if (v && run.t !== null) {
    if (sl && d > LEAD) { const p = sl.pose(t - LEAD / v); x = p.x; z = p.z; th = p.th; yaw = p.yaw; gravel = p.inGravel; travelled = LEAD + p.d }
    else { const p = trackAt(START.flat + Math.min(d, LEAD + ARC + TAIL)); x = p.x; z = p.z; th = p.th }
  }
  disp.set(x - P0.x, 0, z - P0.z); spin.a = travelled / 0.33
  quat.setFromAxisAngle(UP, -th + yaw)
  const toC = [CEN[0] - x, CEN[1] - z], n = Math.hypot(toC[0], toC[1]), fNow = res ? Math.min(res.need, res.max) : 0, onArc = inTurn && !gravel && (sl !== null || d < LEAD + ARC)
  const stopped = run.done && sl !== null
  const labels: Label[] = [
    { id: 'f', at: [P0.x, 3.3, P0.z], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: onArc ? 1 : 0 }, children: <><small style={{ color: COL.f }}>{res && !res.ok ? '摩擦力已到最大，还不够' : '静摩擦力（指向弯心）'}</small>{fmt(fNow)} N</> },
    { id: 'out', at: [P0.x, 2.6, P0.z], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: stopped ? 1 : 0 }, children: <><small>冲出弯道</small>停在砂石缓冲区</> },
    { id: 'n1', at: [P0.x - 7, 0.3, P0.z - 9], ax: 0.5, name: true, className: 'scene-name', children: '弯道外侧 · 砂石缓冲区' },
  ]
  return (
    <LabShell title="圆周运动" lessons={LESSONS} current="4" narration={voiced(NARRATION['4'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="赛车（弯道半径 50 m）"
      stage={<Place at="flat" cur={[]} labels={labels} disp={disp} road={road}>
        <group position={[P0.x, 0.012, P0.z]}>
          <group quaternion={[quat.x, quat.y, quat.z, quat.w]}><Car spin={spin} /></group>
          {onArc && <Vec from={[0, 1.55, 0]} dir={[toC[0] / n, 0, toC[1] / n]} len={fNow * FS} color={COL.f} />}
        </group>
      </Place>}
      lesson={<LessonBlock no="4" title="弯道上的离心运动" concept="摩擦力不够提供向心力，车就滑向外侧" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>汽车在水平路面上转弯，重力和支持力都在竖直方向上，指向圆心的力只有路面对轮胎的<b className="text-white">静摩擦力</b>，它提供向心力。</p>
          <p className="mt-3 font-formula italic">f = m v² / r ≤ μmg，所以 v ≤ √(μgr)</p>
          <p className="mt-3">做圆周运动的物体，在合力突然消失或者不足以提供所需的向心力时，会逐渐远离圆心，这叫<b className="text-white">离心运动</b>。车并没有受到一个向外的力，它只是没能被拉回圆上。</p>
          <p className="mt-3 text-[13.5px] text-white/65">赛车 1200 kg，弯道半径 50 m。干燥路面的摩擦系数取 0.8，湿滑路面取 0.4；最大静摩擦力按 μmg 算。滑出以后的路线是示意。</p>
        </>} />}
      finale={T.finale && <Finale kicker="四次都试过了" title="水平弯道上摩擦力提供向心力；速度超过 √(μgr)，车做离心运动" more={`干路面最快 ${vMaxFlat(FLAT.mu.dry, FLAT.r).toFixed(1)} m/s，湿路面只有 ${vMaxFlat(FLAT.mu.wet, FLAT.r).toFixed(1)} m/s。`} onClose={() => T.setFinale(false)} />}
      panel={
        <Glass className="px-4 py-4">
          <Big formula="需要的向心力 F = m v² / r" value={res ? fmt(res.need) : '—'} unit="N" color={res && !res.ok ? COL.bad : undefined} />
          <div className="mt-4"><Bars max={16000} items={[{ name: '需要的向心力', value: res ? res.need : null, color: res && !res.ok ? COL.bad : COL.f }, { name: `最大静摩擦力 μmg（${ROADS[road]}）`, value: maxFriction(FLAT.mu[road]), color: COL.n }]} /></div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="v" value={v ? String(v) : '—'} unit="m/s" />
            <ParamTile symbol="μ" value={String(FLAT.mu[road])} unit={ROADS[road]} />
            <ParamTile symbol={<>v<sub>max</sub></>} value={vMaxFlat(FLAT.mu[road], FLAT.r).toFixed(1)} unit="m/s" />
          </div>
          <Records title="记录" head={['路面', 'v (m/s)', '需要 (N)', '结果']} rows={rows.map(([k, x]) => [ROADS[k], String(x), fmt(flatTurn(x, k).need), flatTurn(x, k).ok ? '过弯' : '滑出'])} />
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 12} onClick={() => go(12)} disabled={run.running}>12 m/s 过弯</LabButton>
        <LabButton pulse={next === 18} onClick={() => go(18)} disabled={run.running}>18 m/s 过弯</LabButton>
        <LabButton pulse={next === 25} onClick={() => go(25)} disabled={run.running}>25 m/s 过弯</LabButton>
      </>}
      extras={<Control label="路面"><Segmented label="路面" pulse={next === 'road'} want={next === 'road' ? w![0] : null} value={road} onChange={k => pick(k)} disabled={run.running} options={(Object.keys(ROADS) as RoadKey[]).map(k => ({ value: k, label: ROADS[k] }))} /></Control>}
    />
  )
}
const UP = new THREE.Vector3(0, 1, 0)
