// 圆周运动 · 第 2 课 向心加速度：赛车在圆形试车场上绕圈。速度的大小不变、方向一直在变，所以有加速度，它指向圆心；a = v²/r。
// 镜头跟着车：车留在画面中间，场地从车下滑过。
import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { Car } from './car'
import { Vec, follow, useSim } from './fx'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { G, PAD, aC, lapTime, omegaVR, type LaneKey } from './physics'
import { Big, COL, Finale, Records } from './views'
import { VOICE } from './voice'
import { P, Place } from './world'

const LANES: Record<LaneKey, string> = { inner: '内圈 25 m', outer: '外圈 50 m' }
const WANT: Record<string, [LaneKey, number]> = { a: ['inner', 7], b: ['inner', 14], c: ['outer', 14] }
const TASKS: Task[] = [
  { id: 'a', text: '内圈，7 m/s 绕圈，读加速度', note: `a = v²/r = ${aC(7, 25).toFixed(2)} m/s²，一直指向圆心` },
  { id: 'b', text: '加到 14 m/s', note: `速度 2 倍，加速度 ${aC(14, 25).toFixed(2)} m/s²，是原来的 4 倍` },
  { id: 'c', text: '换到外圈，还是 14 m/s', note: `速度一样，半径 2 倍，加速度减半：${aC(14, 50).toFixed(2)} m/s²` },
  { id: 'd', text: '按“定格”，看速度变了多少', note: '前后两个速度大小相等、方向不同；它们的差 Δv 指向圆心' },
]
const DT = 1.5        // 定格时往回看多少秒
const VS = 0.3        // 速度箭头：1 m/s 画多长（m）
const AS = 0.55       // 加速度箭头：1 m/s² 画多长（m）

export default function Lesson2() {
  const [lane, setLane] = useState<LaneKey>('inner')
  const [v, setV] = useState(0)
  const [frozen, setFrozen] = useState(false)
  const [rows, setRows] = useState<[LaneKey, number][]>([])
  const T = useTasks('gewu:circular:2', TASKS)
  const r = PAD[lane], disp = useMemo(() => new THREE.Vector3(), []), spin = useMemo(() => ({ a: 0 }), [])
  const sim = useSim(() => ({ ang: 0, v: 0, steady: 0 }), (s, dt) => {
    if (frozen) return
    s.v = follow(s.v, v, dt, 0.45); if (Math.abs(s.v - v) < 0.05) s.v = v
    s.ang += s.v / r * dt; spin.a += s.v * dt / 0.33
    s.steady = v > 0 && s.v === v ? s.steady + dt : 0
  })
  const ok = sim.steady > 2.4
  useEffect(() => { if (!ok) return; setRows(q => q.some(x => x[0] === lane && x[1] === v) ? q : [...q, [lane, v]]); T.check(id => WANT[id]?.[0] === lane && WANT[id]?.[1] === v) }, [ok])   // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (k: LaneKey) => { setLane(k); setV(0); setFrozen(false); sim.ang = 0; sim.v = 0; sim.steady = 0 }
  const go = (x: number) => { setFrozen(false); setV(x); sim.steady = 0 }
  const freeze = () => { if (!ok && !frozen) return; setFrozen(f => !f); if (!frozen) T.check(id => id === 'd') }
  const resetAll = () => { pick('inner'); setRows([]); T.reset() }
  const task = T.current, w = task ? WANT[task.id] : undefined
  const { hint, next }: { hint: string; next: 'lane' | 7 | 14 | 'freeze' | null } = !task ? { hint: '匀速圆周运动的加速度指向圆心，大小 a = v²/r。', next: null }
    : task.id === 'd' ? (v === 0 ? { hint: '先按“14 m/s”让车跑起来', next: 14 } : ok ? { hint: '按“定格”，看相隔 1.5 s 的两个速度', next: 'freeze' } : { hint: '等车跑稳…', next: null })
    : lane !== w![0] ? { hint: `把车道换成“${LANES[w![0]]}”`, next: 'lane' }
    : v !== w![1] || frozen ? { hint: `${LANES[lane]}：按“${w![1]} m/s”`, next: w![1] as 7 | 14 }
    : { hint: '车在绕圈：蓝箭头是速度，橙箭头是加速度…', next: null }

  // 车在圆上的位置：从正东起，逆时针（往北）走
  const [cx, , cz] = P.pad, a = sim.ang, th = -(a + Math.PI / 2)
  disp.set(r * Math.cos(a) - r, 0, -r * Math.sin(a))
  const x0 = cx + r, acc = aC(sim.v, r), d = omegaVR(v, r) * DT, moving = sim.v > 0.3
  // 车头朝哪、圆心在哪一侧（画面里车不动，这两个方向随车转）；标签跟着箭头尖走
  const fx = Math.cos(th), fz = Math.sin(th), lx = Math.sin(th), lz = -Math.cos(th), vl = sim.v * VS + 0.5, al = acc * AS + 0.5
  const labels: Label[] = [
    { id: 'v', at: [x0 + fx * vl, 2.0, cz + fz * vl], ax: 0.5, className: 'scene-tag -translate-y-full', style: { opacity: moving ? 1 : 0 }, children: <><small style={{ color: COL.v }}>速度 v</small>{sim.v.toFixed(1)} m/s</> },
    { id: 'a', at: [x0 + lx * al, 2.0, cz + lz * al], ax: 0.5, className: 'scene-tag key -translate-y-full', style: { opacity: moving && !frozen ? 1 : 0 }, children: <><small style={{ color: COL.a }}>加速度 a</small>{acc.toFixed(2)} m/s²</> },
    { id: 'dv', at: [x0 + fx * v * VS + lx * 1.2, 2.2, cz + fz * v * VS + lz * 1.2], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: frozen ? 1 : 0 }, children: <><small style={{ color: COL.a }}>速度的变化量 Δv</small>指向圆心</> },
    { id: 'n1', at: [x0 + lx * 6.5, 0.2, cz + lz * 6.5], ax: 0.5, name: true, className: 'scene-name', children: `圆心在这一侧 · 半径 ${r} m` },
  ]
  return (
    <LabShell title="圆周运动" lessons={LESSONS} current="2" narration={voiced(NARRATION['2'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="赛车"
      stage={<Place at={lane === 'inner' ? 'padIn' : 'padOut'} cur={[]} labels={labels} disp={disp}>
        <group position={[x0, 0.012, cz]} rotation-y={-th}>
          <Car spin={spin}>
            {/* 从圆心到车的半径线：一段段的虚线 */}
            {Array.from({ length: Math.round(r / 2) }, (_, i) => <mesh key={i} position={[0, 0.02, -1.4 - i * 2]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.14, 1.1]} /><meshBasicMaterial color="#ffe9a8" transparent opacity={0.75} toneMapped={false} /></mesh>)}
            {moving && <Vec from={[0, 1.5, 0]} dir={[1, 0, 0]} len={sim.v * VS} color={COL.v} />}
            {moving && !frozen && <Vec from={[0, 1.5, 0]} dir={[0, 0, -1]} len={acc * AS} color={COL.a} />}
            {frozen && <>
              <Vec from={[0, 1.5, 0]} dir={[Math.cos(d), 0, Math.sin(d)]} len={v * VS} color={COL.v} opacity={0.45} />
              <Vec from={[Math.cos(d) * v * VS, 1.5, Math.sin(d) * v * VS]} dir={[1 - Math.cos(d), 0, -Math.sin(d)]} len={2 * v * Math.sin(d / 2) * VS} color={COL.a} />
              <group position={[-r * Math.sin(d), 0, -r + r * Math.cos(d)]} rotation-y={-d}><Car ghost /><Vec from={[0, 1.5, 0]} dir={[1, 0, 0]} len={v * VS} color={COL.v} opacity={0.45} /></group>
            </>}
          </Car>
        </group>
      </Place>}
      lesson={<LessonBlock no="2" title="向心加速度" concept="速度方向在变，加速度指向圆心" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>匀速圆周运动的速度大小不变，方向时刻在变，所以它是变速运动，有加速度。取相隔很短时间的两个速度，它们的差 Δv 指向圆心；时间取得越短，指得越准。这个加速度叫<b className="text-white">向心加速度</b>。</p>
          <p className="mt-3 font-formula italic">a = v² / r = ω²r</p>
          <p className="mt-3 text-[13.5px] text-white/65">线速度一定时，a 和 r 成反比；角速度一定时，a 和 r 成正比。看记录表：内圈 7 m/s 和外圈 14 m/s 的角速度相同，后者的加速度是前者的 2 倍。</p>
        </>} />}
      finale={T.finale && <Finale kicker="四项都做完了" title="向心加速度指向圆心，a = v²/r：速度加倍变 4 倍，半径加倍减一半" more={`三次的加速度是 ${aC(7, 25).toFixed(2)}、${aC(14, 25).toFixed(2)}、${aC(14, 50).toFixed(2)} m/s²。${aC(14, 25).toFixed(2)} m/s² 正好是 ${(aC(14, 25) / G).toFixed(1)} g。`} onClose={() => T.setFinale(false)} />}
      panel={
        <Glass className="px-4 py-4">
          <Big formula="a = v² / r" value={moving ? acc.toFixed(2) : '—'} unit="m/s²" color={COL.a} />
          <div className="mt-5 grid grid-cols-2 gap-2">
            <ParamTile symbol="v" value={sim.v.toFixed(1)} unit="m/s · 线速度" />
            <ParamTile symbol="r" value={String(r)} unit="m · 半径" />
            <ParamTile symbol="ω" value={v ? omegaVR(v, r).toFixed(2) : '—'} unit="rad/s · 角速度" />
            <ParamTile symbol="T" value={v ? lapTime(v, r).toFixed(1) : '—'} unit="s · 一圈" />
          </div>
          {frozen && <p className="hint-in mt-3 rounded-xl bg-white/8 px-3 py-2.5 text-[13px] leading-relaxed text-white/80">半透明的车是 {DT} s 以前的位置。把那时的速度平移过来，和现在的速度比：大小一样，方向转了 {(d * 180 / Math.PI).toFixed(0)}°。橙色的 Δv 指向圆心一侧。</p>}
          <Records title="记录" head={['v (m/s)', 'r (m)', 'ω (rad/s)', 'a (m/s²)']} rows={rows.map(([l, x]) => [String(x), String(PAD[l]), omegaVR(x, PAD[l]).toFixed(2), aC(x, PAD[l]).toFixed(2)])} />
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 7} onClick={() => go(7)}>7 m/s</LabButton>
        <LabButton pulse={next === 14} onClick={() => go(14)}>14 m/s</LabButton>
        <LabButton primary pulse={next === 'freeze'} onClick={freeze} disabled={!ok && !frozen}>{frozen ? '接着跑' : '定格'}</LabButton>
      </>}
      extras={<Control label="车道"><Segmented label="车道" pulse={next === 'lane'} want={next === 'lane' ? w![0] : null} value={lane} onChange={k => pick(k)} options={(Object.keys(LANES) as LaneKey[]).map(k => ({ value: k, label: LANES[k] }))} /></Control>}
    />
  )
}
