// 圆周运动 · 第 6 课 拱桥和凹形路：竖直面内的圆周运动。过拱桥顶，支持力比重力小；过凹形路底，支持力比重力大。
// 镜头跟着车：车留在画面中间，桥从车下滑过。
import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { Car } from './car'
import { Vec } from './fx'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CAR_W, HUMP, HUMP_AT, crestN, dipN, fmt, normalOnHump, vCritical } from './physics'
import { useRun } from './run'
import { S, frame, poseQuat, trackAt } from './track'
import { Big, COL, Finale, Plot, Records } from './views'
import { VOICE } from './voice'
import { Place, START } from './world'

type Spot = 'arch' | 'dip'
const SPOTS: Record<Spot, string> = { arch: '拱桥', dip: '凹形路' }
const WANT: Record<string, [Spot, number]> = { a: ['arch', 10], b: ['arch', 18], c: ['dip', 18], d: ['dip', 10] }
const at = (k: Spot, v: number) => k === 'arch' ? crestN(v) : dipN(v)
const TASKS: Task[] = [
  { id: 'a', text: '拱桥，10 m/s 过桥顶，读支持力', note: `N = mg − mv²/r = ${fmt(crestN(10))} N，比重力 ${fmt(CAR_W)} N 小` },
  { id: 'b', text: '加到 18 m/s 再过一次', note: `只剩 ${fmt(crestN(18))} N：越快，车对桥压得越轻` },
  { id: 'c', text: '换到凹形路，18 m/s 过最低点', note: `N = mg + mv²/r = ${fmt(dipN(18))} N，比重力大得多` },
  { id: 'd', text: '凹形路，10 m/s 过最低点', note: `${fmt(dipN(10))} N：慢一些，多出来的那一份就小` },
]
/** 两段路各从哪跑到哪（沿立交路面的长度）、读数的地方 */
const RANGE: Record<Spot, { l0: number; l1: number; mark: number; start: number }> = {
  arch: { l0: HUMP_AT.crest1 / 2, l1: HUMP_AT.crest1 + 24, mark: HUMP_AT.crest1, start: START.hump },
  dip: { l0: HUMP_AT.crest1, l1: HUMP_AT.crest2, mark: HUMP_AT.dip, start: START.dip },
}
const FS = 1 / 4200, VC = vCritical(HUMP.R)

export default function Lesson6() {
  const [spot, setSpot] = useState<Spot>('arch')
  const [v, setV] = useState<number | null>(null)
  const [rows, setRows] = useState<[Spot, number][]>([])
  const T = useTasks('gewu:circular:6', TASKS)
  const R = RANGE[spot], run = useRun(v ? (R.l1 - R.l0) / v : 1)
  const disp = useMemo(() => new THREE.Vector3(), []), spin = useMemo(() => ({ a: 0 }), []), quat = useMemo(() => new THREE.Quaternion(), [])
  useEffect(() => { if (!run.done || !v) return; setRows(q => q.some(x => x[0] === spot && x[1] === v) ? q : [...q, [spot, v]]); T.check(id => WANT[id][0] === spot && WANT[id][1] === v) }, [run.done])   // eslint-disable-line react-hooks/exhaustive-deps
  const go = (x: number) => { if (run.running) return; setV(x); setTimeout(run.start, 0) }
  const pick = (k: Spot) => { if (run.running) return; setSpot(k); setV(null); run.reset() }
  const resetAll = () => { setSpot('arch'); setV(null); setRows([]); run.reset(); T.reset() }
  const task = T.current, w = task ? WANT[task.id] : null
  const l = R.l0 + (v && run.t !== null ? v * run.t : 0), passed = v !== null && run.t !== null && l >= R.mark
  const { hint, next }: { hint: string; next: 'spot' | number | null } = !task ? { hint: '过拱桥顶支持力比重力小，过凹形路底支持力比重力大。', next: null }
    : run.running ? { hint: spot === 'arch' ? (passed ? '过了桥顶，下桥了…' : '上桥了，看支持力的箭头怎么变…') : (passed ? '过了最低点，又往上走了…' : '往下冲，看支持力的箭头怎么变…'), next: null }
    : spot !== w![0] ? { hint: `把位置换成“${SPOTS[w![0]]}”`, next: 'spot' }
    : { hint: `${SPOTS[spot]}：按“${w![1]} m/s”`, next: w![1] }

  const P0 = trackAt(R.start), p = trackAt(S.hump0 + l), f = frame(p)
  disp.set(p.x - P0.x, p.y - P0.y, p.z - P0.z); spin.a = (l - R.l0) / 0.33; poseQuat(p, 0, quat)
  const moving = v !== null && run.t !== null, N = normalOnHump(l, moving ? v! : 0)
  const hub: [number, number, number] = [f.up.x * 0.7, f.up.y * 0.7, f.up.z * 0.7]
  const labels: Label[] = [
    { id: 'n', at: [P0.x + 2.4, P0.y + 4.4, P0.z], className: 'scene-tag key -translate-y-1/2', children: <><small style={{ color: COL.n }}>支持力 N</small>{fmt(N)} N</> },
    { id: 'g', at: [P0.x + 2.4, P0.y - 0.9, P0.z + 2], className: 'scene-tag -translate-y-1/2', children: <><small style={{ color: COL.g }}>重力 mg</small>{fmt(CAR_W)} N</> },
  ]
  return (
    <LabShell title="圆周运动" lessons={LESSONS} current="6" narration={voiced(NARRATION['6'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="赛车（竖曲线半径 40 m）"
      stage={<Place at={spot === 'arch' ? 'hump' : 'dip'} cur={[]} labels={labels} disp={disp}>
        <group position={[P0.x, P0.y + 0.012, P0.z]}>
          <group quaternion={[quat.x, quat.y, quat.z, quat.w]}><Car spin={spin} /></group>
          <Vec from={hub} dir={[0, -1, 0]} len={CAR_W * FS} color={COL.g} />
          <Vec from={hub} dir={[f.up.x, f.up.y, f.up.z]} len={N * FS} color={COL.n} />
        </group>
      </Place>}
      lesson={<LessonBlock no="6" title="拱桥和凹形路" concept="过拱桥变“轻”，过凹路变“重”" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>汽车过拱桥最高点时在做圆周运动，圆心在下方，重力和支持力的合力向下，提供向心力：</p>
          <p className="mt-2 font-formula italic">mg − N = m v² / r，N = mg − m v² / r</p>
          <p className="mt-3">支持力比重力小，车处于失重状态。速度大到 √(gr) 时，N = 0，车对桥面没有压力。过凹形路最低点时圆心在上方：</p>
          <p className="mt-2 font-formula italic">N − mg = m v² / r，N = mg + m v² / r</p>
          <p className="mt-3 text-[13.5px] text-white/65">这座桥和凹形路的竖曲线半径都是 40 m，√(gr) = {VC.toFixed(1)} m/s。桥两头的坡比较陡，所以最快只试到 18 m/s。车对路面的压力和支持力大小相等。</p>
        </>} />}
      finale={T.finale && <Finale kicker="四次都试过了" title="拱桥顶 N = mg − mv²/r，凹路底 N = mg + mv²/r" more={`同样 18 m/s：桥顶的支持力只有 ${fmt(crestN(18))} N，凹路底有 ${fmt(dipN(18))} N。速度到 ${VC.toFixed(1)} m/s，桥顶的支持力就是 0 了。`} onClose={() => T.setFinale(false)} />}
      panel={
        <Glass className="px-4 py-4">
          <Big formula={spot === 'arch' ? '桥顶 N = mg − m v² / r' : '最低点 N = mg + m v² / r'} value={passed ? fmt(at(spot, v!)) : '—'} unit="N" color={COL.n} />
          <Plot xr={[0, 20]} yr={[0, 24000]} xl="v (m/s)" yl="N (N)" marks={[{ y: CAR_W, text: `重力 ${fmt(CAR_W)} N` }]}
            curves={[{ f: crestN, color: COL.n, name: '拱桥顶' }, { f: dipN, color: COL.a, name: '凹路底' }]}
            dots={rows.map(([k, x]) => ({ x, y: at(k, x), color: k === 'arch' ? COL.n : COL.a }))} />
          <div className="mt-2 grid grid-cols-3 gap-2">
            <ParamTile symbol="v" value={v ? String(v) : '—'} unit="m/s" />
            <ParamTile symbol="r" value={String(HUMP.R)} unit="m" />
            <ParamTile symbol="N/mg" value={passed ? (at(spot, v!) / CAR_W).toFixed(2) : '—'} unit="倍" />
          </div>
          <Records title="记录" head={['位置', 'v (m/s)', 'N (N)']} rows={rows.map(([k, x]) => [SPOTS[k], String(x), fmt(at(k, x))])} />
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 10} onClick={() => go(10)} disabled={run.running}>10 m/s</LabButton>
        <LabButton pulse={next === 15} onClick={() => go(15)} disabled={run.running}>15 m/s</LabButton>
        <LabButton pulse={next === 18} onClick={() => go(18)} disabled={run.running}>18 m/s</LabButton>
      </>}
      extras={<Control label="位置"><Segmented label="位置" pulse={next === 'spot'} want={next === 'spot' ? w![0] : null} value={spot} onChange={k => pick(k)} disabled={run.running} options={(Object.keys(SPOTS) as Spot[]).map(k => ({ value: k, label: SPOTS[k] }))} /></Control>}
    />
  )
}
