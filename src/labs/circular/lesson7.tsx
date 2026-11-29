// 圆周运动 · 第 7 课 竖直环道的最高点：环道只能压车（像绳只能拉球），过最高点至少要 √(gr)；带夹轨轮的车（像轻杆）轨道还能往上托，慢一些也过得去。
import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { Car } from './car'
import { Vec } from './fx'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CAR_W, G, LOOP, LOOP_V, deg, fmt, loopLeave, loopSpeed, loopTop, vCritical, type LoopKey, type LoopModel } from './physics'
import { useRun } from './run'
import { RING, ringAt } from './site'
import { Big, COL, Finale, Records } from './views'
import { VOICE } from './voice'
import { Place } from './world'

const MODELS: Record<LoopModel, string> = { rope: '普通赛车', rod: '带夹轨轮' }
const NAME: Record<LoopKey, string> = { fast: '14', crit: '9.9', slow: '7' }
const WANT: Record<string, [LoopModel, LoopKey]> = { a: ['rope', 'fast'], b: ['rope', 'crit'], c: ['rope', 'slow'], d: ['rod', 'slow'] }
const TASKS: Task[] = [
  { id: 'a', text: '环道，到顶时 14 m/s', note: `重力不够当向心力，轨道还要往下压 ${fmt(loopTop(14, 'rope').N)} N` },
  { id: 'b', text: '环道，到顶时 9.9 m/s', note: '轨道的压力正好是 0：重力一个力就够当向心力，这是临界速度 √(gr)' },
  { id: 'c', text: '环道，到顶时只有 7 m/s', note: `到不了顶：离最高点还有 ${deg(loopLeave(7)).toFixed(1)}° 时轨道的压力已经减到 0，车离开了轨道` },
  { id: 'd', text: '换成带夹轨轮的车，再用 7 m/s', note: `过得去：重力多出来的那一份，由轨道向上托的 ${fmt(-loopTop(7, 'rod').N)} N 抵掉` },
]
const SLOW = 0.6, LEAD = 19, HOLD = 1.6, TAU = Math.PI * 2, FS = 1 / 2600
interface Step { t: number; d: number; x: number; y: number; z: number; rot: number; phi: number; v: number }
/** 把一趟的全过程先算好：每 1/120 s 一个点。进环以前匀速，环上按机械能守恒变速，到顶定格一会儿；过不去的在脱离处飞出去一小段 */
function plan(vTop: number, model: LoopModel) {
  const out: Step[] = [], vb = loopSpeed(vTop, 0), fall = !loopTop(vTop, model).ok, leave = Math.PI - loopLeave(vTop), L = TAU * RING.R, dt = 1 / 120, a = new THREE.Vector3()
  let t = 0, d = -LEAD, held = 0
  const push = (v: number) => { const r = ringAt(d, 0, a); out.push({ t, d, x: r.p.x, y: r.p.y, z: r.p.z, rot: r.phi, phi: r.phi, v }) }
  for (let i = 0; i < 4000; i++) {
    const phi = Math.min(TAU, Math.max(0, d / RING.R)), v = d <= 0 || d >= L ? vb : loopSpeed(vTop, phi)
    push(v)
    if (fall && phi >= leave) break
    if (!fall && phi >= Math.PI && held < HOLD) { held += dt; t += dt; continue }
    if (d > L + 22) break
    d += v * dt * (RING.R / LOOP.r); t += dt
  }
  if (fall) {
    // 离开轨道以后只受重力：从脱离点斜抛出去 0.9 s
    const s = out[out.length - 1], v = s.v, vx = v * Math.cos(s.phi), vy = v * Math.sin(s.phi), w = v / LOOP.r
    for (let k = 1; k <= 110; k++) { const q = k * dt; out.push({ t: s.t + q, d: s.d, x: s.x + vx * q, y: s.y + vy * q - G * q * q / 2, z: s.z, rot: s.phi + w * q, phi: s.phi, v }) }
  }
  return { steps: out, total: out[out.length - 1].t, fall }
}

export default function Lesson7() {
  const [model, setModel] = useState<LoopModel>('rope')
  const [key, setKey] = useState<LoopKey | null>(null)
  const [rows, setRows] = useState<[LoopModel, LoopKey][]>([])
  const T = useTasks('gewu:circular:7', TASKS)
  const pl = useMemo(() => key ? plan(LOOP_V[key], model) : null, [key, model])
  const run = useRun(pl ? pl.total + 0.6 : 1, SLOW)
  const spin = useMemo(() => ({ a: 0 }), []), quat = useMemo(() => new THREE.Quaternion(), [])
  useEffect(() => { if (!run.done || !key) return; setRows(q => q.some(x => x[0] === model && x[1] === key) ? q : [...q, [model, key]]); T.check(id => WANT[id][0] === model && WANT[id][1] === key) }, [run.done])   // eslint-disable-line react-hooks/exhaustive-deps
  const go = (k: LoopKey) => { if (run.running) return; setKey(k); setTimeout(run.start, 0) }
  const pick = (k: LoopModel) => { if (run.running) return; setModel(k); setKey(null); run.reset() }
  const resetAll = () => { setModel('rope'); setKey(null); setRows([]); run.reset(); T.reset() }
  const task = T.current, w = task ? WANT[task.id] : null
  // 这一刻走到哪一步
  const st = pl && run.t !== null ? pl.steps[Math.min(pl.steps.length - 1, Math.floor(run.t * 120))] : null
  const start = ringAt(-LEAD), x = st?.x ?? start.p.x, y = st?.y ?? 0, z = st?.z ?? start.p.z, rot = st?.rot ?? 0
  const atTop = st !== null && !pl!.fall && Math.abs(st.phi - Math.PI) < 0.02, flying = st !== null && pl!.fall && st.rot !== st.phi || (st !== null && pl!.fall && run.done)
  const top = key ? loopTop(LOOP_V[key], model) : null
  // 车爬到上半圈（或者脱离了轨道）时，镜头跟近到环顶，车和力的箭头在画面中间
  const near = st !== null && (flying || (st.phi > Math.PI * 0.55 && st.phi < Math.PI * 1.4))
  const { hint, next }: { hint: string; next: 'model' | LoopKey | null } = !task ? { hint: '过最高点，重力刚好够当向心力，就是临界。', next: null }
    : run.running ? { hint: flying ? '车离开了轨道…' : atTop ? '到最高点了（画面定格），看车上的箭头' : st && st.phi > 0 && st.phi < Math.PI ? '往上爬，越来越慢…' : '车冲向环道…', next: null }
    : model !== w![0] ? { hint: `把车换成“${MODELS[w![0]]}”`, next: 'model' }
    : { hint: `${MODELS[model]}：按“到顶 ${NAME[w![1]]} m/s”`, next: w![1] }
  quat.setFromAxisAngle(ZAX, rot); spin.a = st ? (st.d + LEAD) / 0.33 : 0
  const N = top?.N ?? 0, vNow = st?.v ?? 0
  const cy = RING.R * 2
  const labels: Label[] = [
    { id: 'n', at: [RING.x + 2.6, cy - 4.2, RING.z], className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: atTop ? 1 : 0 }, children: N > 1 ? <><small style={{ color: COL.f }}>轨道向下压车</small>{fmt(N)} N</> : N < -1 ? <><small style={{ color: COL.n }}>轨道向上托车</small>{fmt(-N)} N</> : <><small>轨道对车的力</small>0</> },
    { id: 'g', at: [RING.x - 2.6, cy - 4.2, RING.z], ax: 1, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: atTop ? 1 : 0 }, children: <><small style={{ color: COL.g }}>重力</small>{fmt(CAR_W)} N</> },
    { id: 'off', at: [x + 1.5, y + 2.2, z], className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: flying ? 1 : 0 }, children: <><small>离最高点还有 {deg(loopLeave(7)).toFixed(1)}°</small>脱离轨道</> },
    { id: 'v', at: [x, y - 0.6, z + 2.4], ax: 0.5, className: 'scene-tag', style: { opacity: st && !atTop && !flying ? 1 : 0 }, children: <>{vNow.toFixed(1)} m/s</> },
    { id: 'n1', at: [RING.x, cy + 1.2, RING.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: `竖直环道 · 半径 ${LOOP.r} m` },
  ]
  return (
    <LabShell title="圆周运动" lessons={LESSONS} current="7" narration={voiced(NARRATION['7'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="到环顶时的速度"
      stage={<Place at={near ? 'ringTop' : 'ring'} cur={[]} labels={labels} clamp={model === 'rod'}>
        <group position={[x, y + 0.012, z]}>
          <group quaternion={[quat.x, quat.y, quat.z, quat.w]}><Car spin={spin}>
            {model === 'rod' && [-1, 1].map(k => <group key={k} position={[0, 0.2, k * (RING.w / 2 - 0.25)]}>
              <mesh position={[0, 0, -k * 0.3]} castShadow><boxGeometry args={[2.6, 0.08, 0.7]} /><meshStandardMaterial color="#2b2f34" roughness={0.5} metalness={0.6} /></mesh>
              {[-1, 1].map(e => <mesh key={e} position={[e * 1.1, 0.14, 0]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.12, 0.12, 0.12, 16]} /><meshStandardMaterial color="#e2b534" roughness={0.5} /></mesh>)}
            </group>)}
          </Car></group>
          {atTop && <>
            <Vec from={[0, -0.6, 0]} dir={[0, -1, 0]} len={CAR_W * FS} color={COL.g} />
            {Math.abs(N) > 1 && <Vec from={[0.9, -0.6, 0]} dir={[0, N > 0 ? -1 : 1, 0]} len={Math.abs(N) * FS} color={N > 0 ? COL.f : COL.n} />}
          </>}
        </group>
      </Place>}
      lesson={<LessonBlock no="7" title="竖直环道的最高点" concept="重力刚好够当向心力，就是临界" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>车在环道内侧经过最高点时，重力和轨道的压力都向下，它们的合力提供向心力：</p>
          <p className="mt-2 font-formula italic">mg + N = m v² / r</p>
          <p className="mt-3">环道只能压车，不能拉车，N 不能是负的，这和用绳拴着小球一样。N = 0 时速度最小：<span className="font-formula italic">v = √(gr)</span>，这里是 {vCritical(LOOP.r).toFixed(2)} m/s。再慢，车到不了最高点就离开轨道了。</p>
          <p className="mt-3">带夹轨轮的车被轨道夹住，轨道既能压它也能托它，相当于把小球固定在轻杆上。这时最高点的速度可以更小；比 √(gr) 小的时候，轨道对车的力向上。过山车就是这样的。</p>
          <p className="mt-3 text-[13.5px] text-white/65">把车当作质点，圆的半径取 10 m；不计阻力，车在环上不加油，速度按机械能守恒变化。动画是放慢到 0.6 倍的。</p>
        </>} />}
      finale={T.finale && <Finale kicker="四次都试过了" title="只能压的环道：最高点至少 √(gr)。能压也能托的夹轨：再慢也过得去" more={`临界速度 ${vCritical(LOOP.r).toFixed(1)} m/s 时，车在最低点的速度是 ${loopSpeed(LOOP_V.crit, 0).toFixed(1)} m/s。`} onClose={() => T.setFinale(false)} />}
      panel={
        <Glass className="px-4 py-4">
          <Big formula="最高点轨道对车的力 N = m v² / r − mg" value={!top ? '—' : !top.ok ? '到不了' : fmt(Math.abs(top.N))} unit={top && top.ok ? (top.N > 1 ? 'N · 向下' : top.N < -1 ? 'N · 向上' : 'N') : ''} color={top && !top.ok ? COL.bad : undefined} />
          <div className="mt-5 grid grid-cols-3 gap-2">
            <ParamTile symbol={<>v<sub>顶</sub></>} value={key ? NAME[key] : '—'} unit="m/s" />
            <ParamTile symbol="√(gr)" value={vCritical(LOOP.r).toFixed(2)} unit="m/s · 临界" />
            <ParamTile symbol={<>v<sub>底</sub></>} value={key ? loopSpeed(LOOP_V[key], 0).toFixed(1) : '—'} unit="m/s" />
          </div>
          <Records title="记录" head={['车', '到顶 (m/s)', '轨道对车的力']} rows={rows.map(([m, k]) => { const r = loopTop(LOOP_V[k], m); return [MODELS[m], NAME[k], !r.ok ? '到不了顶' : r.N > 1 ? `${fmt(r.N)} N 向下` : r.N < -1 ? `${fmt(-r.N)} N 向上` : '0'] })} />
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 'fast'} onClick={() => go('fast')} disabled={run.running}>到顶 14 m/s</LabButton>
        <LabButton pulse={next === 'crit'} onClick={() => go('crit')} disabled={run.running}>到顶 9.9 m/s</LabButton>
        <LabButton pulse={next === 'slow'} onClick={() => go('slow')} disabled={run.running}>到顶 7 m/s</LabButton>
      </>}
      extras={<Control label="车"><Segmented label="车" pulse={next === 'model'} want={next === 'model' ? w![0] : null} value={model} onChange={k => pick(k)} disabled={run.running} options={(Object.keys(MODELS) as LoopModel[]).map(k => ({ value: k, label: MODELS[k] }))} /></Control>}
    />
  )
}
const ZAX = new THREE.Vector3(0, 0, 1)
