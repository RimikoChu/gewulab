// 地表形态的塑造 · 第 5 课 河谷的演变：在上、中、下游各切一个横剖面；在河湾测两岸的流速；过 50 年看裁弯取直。
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { Metal, Rod, useSlide, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { LESSONS, goLesson } from './lessons'
import { Ask } from './lesson3'
import { NARRATION } from './narration'
import { NECK, REACH, RETREAT, V_IN, V_OUT, cutoffYears, neckLeft, valleyRatio, type Reach } from './physics'
import { At, Dim, groundY, type V3 } from './props'
import Spot, { type ViewKey } from './stage'
import { BEND_W, GORGE, LOW, MID, RIVERS, type Data, type Kind } from './stations'
import { along } from './geo'
import { VOICE } from './voice'
import { useStation } from './world'

const YEARS = cutoffYears(NECK, RETREAT), KEYS: Reach[] = ['up', 'mid', 'low'], KIND: Record<Reach, Kind> = { up: 'v1', mid: 'v2', low: 'v3' }
const ratio = (r: Reach) => valleyRatio(REACH[r].w, REACH[r].d)
const len = (m: number) => m >= 1000 ? `${m / 1000} km` : `${m} m`
const TASKS: Task[] = [
  { id: 'up', text: '在上游切一个横剖面', note: `宽 ${REACH.up.w} m、深 ${REACH.up.d} m，宽深比 ${ratio('up')}：V 形` },
  { id: 'low', text: '在中游、下游各切一个', note: `宽深比 ${ratio('mid')} 和 ${ratio('low')}：越来越宽浅` },
  { id: 'flow', text: '在河湾测两岸流速，指出哪一岸在后退', note: `凹岸 ${V_OUT.toFixed(1)} m/s，凸岸 ${V_IN} m/s：凹岸在后退` },
  { id: 'cut', text: `过 ${YEARS} 年，看曲流颈怎么样了`, note: '冲开了：河走了直道，旧河道成了牛轭湖' },
  { id: 'dock', text: '码头应该建在哪一岸', note: '凹岸：水深，泥沙不容易淤积' },
]
/** 切开那一面的地面轮廓线，加亮 */
function Outline({ data, kind, on }: { data: Data; kind: Reach; on: boolean }) {
  const pts = useMemo(() => { const w = kind === 'up' ? 9 : kind === 'mid' ? 34 : 60, n = 160; return new THREE.CatmullRomCurve3(Array.from({ length: n }, (_, i) => { const x = -w + 2 * w * i / (n - 1); return new THREE.Vector3(x, groundY(data, x, 0) + 0.05, 0.15) })) }, [data, kind])
  const geo = useMemo(() => new THREE.TubeGeometry(pts, 400, kind === 'low' ? 0.3 : 0.17, 8), [pts, kind]), k = useSlide(on ? 1 : 0, 0.9)
  geo.setDrawRange(0, Math.floor(geo.index!.count * k / 3) * 3)
  return <mesh geometry={geo} visible={k > 0}><meshBasicMaterial color="#ffe14a" toneMapped={false} /></mesh>
}
/** 河里的流线：一道道短线顺着河走，凹岸的快、密，凸岸的慢、疏 */
const LANES = 7, PER = 34
function Flow({ path, t0, t1, show }: { path: 'bend0' | 'bend2'; t0: number; t1: number; show: number }) {
  const im = useMemo(() => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.03, 0.1), new THREE.MeshBasicMaterial({ color: '#f3fbff', transparent: true, opacity: 0.85, depthWrite: false }), LANES * PER); m.frustumCulled = false; return m }, [])
  const u = useRef(new Float32Array(LANES * PER).map((_, i) => ((i * 0.618) % 1))), o = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, dt) => {
    const r = RIVERS[path]; let n = 0
    for (let l = 0; l < LANES; l++) for (let k = 0; k < PER; k++) {
      const i = l * PER + k, off = (l / (LANES - 1) - 0.5) * 2; let t = t0 + (t1 - t0) * u.current[i]
      const a = along(r, t - 0.008), c = along(r, t + 0.008), p = along(r, t), turn = Math.max(-1, Math.min(1, (a.dx * c.dz - a.dz * c.dx) * 2.2))
      const v = 1.25 - 0.75 * off * turn                             // off·turn 为正是凸岸一侧（拐向的那一边）
      u.current[i] = (u.current[i] + Math.min(dt, 0.05) * v * 0.045) % 1; t = t0 + (t1 - t0) * u.current[i]
      o.position.set(p.x - p.dz * off * BEND_W * 0.8, 0.12, p.z + p.dx * off * BEND_W * 0.8); o.rotation.set(0, Math.atan2(-p.dz, p.dx), 0); o.scale.set(show * (0.5 + v * 0.55), 1, 1); o.updateMatrix(); im.setMatrixAt(n++, o.matrix)
    }
    im.instanceMatrix.needsUpdate = true
  })
  return <primitive object={im} />
}
/** 缆道测流：两岸各一座塔，缆绳上挂着两只旋桨流速仪 */
const OUT: V3 = [0, 0, -59.6], INN: V3 = [0, 0, -57.2]
function Meter({ at, v, down }: { at: V3; v: number; down: number }) {
  const prop = useRef<THREE.Group>(null); useFrame((_, dt) => { if (prop.current) prop.current.rotation.x += dt * v * 5 * down })
  const y = 2.2 - 1.75 * down
  return (
    <group position={[at[0], 0, at[2]]}>
      <Rod from={[0, 3.1, 0]} to={[0, y, 0]} r={0.025}><meshStandardMaterial color="#24282b" /></Rod>
      <mesh position={[0, y, 0]} rotation-z={Math.PI / 2} castShadow><capsuleGeometry args={[0.17, 0.95, 8, 18]} /><Metal kind="brass" grain="turned" /></mesh>
      <mesh position={[0.6, y, 0]}><boxGeometry args={[0.36, 0.5, 0.04]} /><meshStandardMaterial color="#c8372d" roughness={0.5} /></mesh>
      <group ref={prop} position={[-0.72, y, 0]}>{[0, 1, 2].map(i => <mesh key={i} rotation={[i * 2.094, 0.5, 0]}><boxGeometry args={[0.04, 0.95, 0.2]} /><meshStandardMaterial color="#ffcf5c" roughness={0.4} /></mesh>)}</group>
    </group>
  )
}
function Cableway({ down }: { down: number }) {
  return <>
    {[-63.4, -53.6].map(z => <group key={z} position={[0, 0.5, z]}>{[-0.5, 0.5].map(x => <Rod key={x} from={[x, 0, 0]} to={[0, 2.9, 0]} r={0.07}><meshStandardMaterial color="#e8e4d8" roughness={0.5} /></Rod>)}<mesh position={[0, 0.06, 0]}><boxGeometry args={[1.5, 0.12, 0.8]} /><meshStandardMaterial color="#b5b1a5" /></mesh></group>)}
    <Rod from={[0, 3.35, -63.4]} to={[0, 3.12, -58.5]} r={0.03}><meshStandardMaterial color="#24282b" /></Rod><Rod from={[0, 3.12, -58.5]} to={[0, 3.35, -53.6]} r={0.03}><meshStandardMaterial color="#24282b" /></Rod>
    <Meter at={OUT} v={V_OUT} down={down} /><Meter at={INN} v={V_IN} down={down} />
  </>
}
/** 三个剖面排在一起比形状（各自的宽和深用同一个放法画不下，只比轮廓） */
const SHAPE: Record<Reach, string> = { up: 'M6 10 L30 10 L44 62 L58 10 L82 10', mid: 'M4 22 L14 22 L22 44 L66 44 L74 22 L84 22', low: 'M2 34 L6 34 L10 42 L78 42 L82 34 L86 34' }

export default function Lesson5() {
  const [cuts, setCuts] = useState(0)
  const [river, setRiver] = useState(false)                     // 到河湾了
  const [meas, setMeas] = useState(false)
  const [aged, setAged] = useState(false)
  const [say, setSay] = useState<string | null>(null)
  const yr = useSlide(aged ? YEARS : 0, 9), cut = useSlide(aged && yr >= YEARS ? 1 : 0, 0.3), down = useSlide(meas ? 1 : 0, 0.8)
  const T = useTasks('gewu:landform:5', TASKS)
  useEffect(() => { if (cut === 1) T.check(id => id === 'cut') }, [cut === 1])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!cuts) return; const t = setTimeout(() => T.check(id => (id === 'up' && cuts >= 1) || (id === 'low' && cuts >= 3)), cuts === 1 ? 1300 : 3600); return () => clearTimeout(t) }, [cuts])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!say) return; const t = setTimeout(() => setSay(null), 4200); return () => clearTimeout(t) }, [say])
  const [settle, setSettle] = useState(true)
  useEffect(() => { if (!cuts) return; setSettle(false); const t = setTimeout(() => setSettle(true), cuts === 1 ? 1500 : 3800); return () => clearTimeout(t) }, [cuts])
  useEffect(() => { if (!river) return; const t = setTimeout(() => setMeas(true), 3300); return () => clearTimeout(t) }, [river])   // 镜头先飞到河湾，再把流速仪放下水
  const doCut = () => { setCuts(c => Math.min(3, c + 1)); setRiver(false) }
  const measure = () => setRiver(true)
  const which = (o: boolean) => { if (o) { setSay(null); T.check(id => id === 'flow') } else setSay('凸岸水慢，泥沙在那里停下，沙滩越长越大。在后退的是水快的那一岸') }
  const dock = (o: boolean) => { if (o) { setSay(null); T.check(id => id === 'dock') } else setSay('凸岸水浅，泥沙一直在堆，船靠不了岸') }
  const resetAll = () => { setCuts(0); setRiver(false); setMeas(false); setAged(false); setSay(null); T.reset() }
  const task = T.current
  const { hint, next }: { hint: string; next: 'cut' | 'flow' | 'which' | 'age' | 'dock' | null } = (() => {
    if (!task) return { hint: '都做完了。先向下切，再向两边摆。', next: null }
    if (!settle) return { hint: '正在量这一处的河谷…', next: null }
    if (aged && cut < 1) return { hint: yr < YEARS ? '凹岸一年年后退，曲流颈越来越细…' : '洪水从曲流颈冲过去了…', next: null }
    if (say) return { hint: say, next: task.id === 'flow' ? 'which' : 'dock' }
    if (task.id === 'up') return { hint: '河从峡谷里朝我们流过来。在这里切一个横剖面', next: 'cut' }
    if (task.id === 'low') return { hint: cuts < 2 ? '上游的谷又深又窄。往下走，在中游再切一个' : '中游变宽了，有了河漫滩。再到下游切一个', next: 'cut' }
    if (task.id === 'flow') return meas && down === 1 ? { hint: `凹岸 ${V_OUT.toFixed(1)} 米每秒，凸岸 ${V_IN} 米每秒。哪一岸在后退？`, next: 'which' } : river ? { hint: '流速仪放下水了…', next: null } : { hint: '下游的河弯来弯去。到河湾上测两岸的流速', next: 'flow' }
    if (task.id === 'cut') return { hint: `曲流颈只剩 ${NECK} 米，两边每年各退 ${RETREAT} 米。过 ${YEARS} 年看看`, next: 'age' }
    return { hint: '河走了直道，留下一个牛轭湖。码头应该建在哪一岸？', next: 'dock' }
  })()

  const now: Reach = KEYS[Math.max(0, cuts - 1)], view: ViewKey = river ? (aged || T.done.flow ? 'bend' : 'loop') : KIND[now] as ViewKey
  const data = { up: useStation('v1'), mid: useStation('v2'), low: useStation('v3') }, D = { up: { w: GORGE.w, d: GORGE.d, y: 1.6 }, mid: { w: MID.w, d: MID.d, y: 3 }, low: { w: LOW.w, d: LOW.d, y: 4 } }[now]
  const q = yr / YEARS, w: [number, number, number, number] = [(1 - q), q * (1 - cut), q * cut, 0]
  const labels: Label[] = [
    ...(!river ? [
      { id: 'w', at: [0, D.y + 0.6, 0.6], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: cuts && settle ? 1 : 0 }, children: <><small>谷宽</small>{len(REACH[now].w)}</> },
      { id: 'd', at: [now === 'up' ? 8 : D.w / 2 + 4, -D.d / 2, 0.6], ax: 0, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: cuts && settle ? 1 : 0 }, children: <><small>谷深</small>{len(REACH[now].d)}</> },
      { id: 'n', at: [now === 'up' ? 9 : now === 'mid' ? 0 : -4, now === 'up' ? 2.6 : -4, now === 'up' ? -16 : -30], ax: 0.5, className: 'scene-name', name: true, children: `${REACH[now].name}河谷（高低放大画了）` },
    ] as Label[] : []),
    { id: 'o', at: [4, 0.6, -63.4], ax: 0, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: river && meas && !T.done.flow ? 1 : 0 }, children: <><small>凹岸</small>{down === 1 ? `${V_OUT.toFixed(1)} m/s` : ''}</> },
    { id: 'i', at: [4, 0.6, -52.4], ax: 0, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: river && meas && !T.done.flow ? 1 : 0 }, children: <><small>凸岸</small>{down === 1 ? `${V_IN} m/s` : ''}</> },
    { id: 'neck', at: [0, 1.2, -22], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: river && T.done.flow && cut === 0 ? 1 : 0 }, children: <><small>曲流颈</small>{Math.round(neckLeft(yr))} m</> },
    { id: 'ox', at: [0, 1, -50], ax: 0.5, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: river && cut === 1 ? 1 : 0 }, children: '牛轭湖' }, { id: 'st', at: [-16, 1, -18], ax: 0.5, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: river && cut === 1 ? 1 : 0 }, children: '新河道' },
    { id: 'dk', at: [0.5, 1.2, -24.4], ax: 0.5, className: 'scene-tag transition-opacity', style: { opacity: T.done.dock ? 1 : 0 }, children: '码头建在凹岸' },
  ]
  return (
    <LabShell title="地表形态的塑造" lessons={LESSONS} current="5" narration={voiced(NARRATION['5'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="测量和时间"
      stage={<Spot at={view} labels={labels} look={{ v2: { p: [MID.w / 2, 0, 0, 0] }, v3: { p: [LOW.w / 2, 0, 0, 0] }, bend: { w, ox: cut } }}>
        {KEYS.map((r, i) => data[r] && <At key={r} kind={KIND[r]}><Outline data={data[r]} kind={r} on={cuts > i} />{cuts === i + 1 && settle && !river && <><Dim a={[-D.w / 2, D.y, 0.4]} b={[D.w / 2, D.y, 0.4]} r={r === 'low' ? 0.2 : 0.1} /><Dim a={[r === 'up' ? 7 : D.w / 2 + 2.4, 0, 0.4]} b={[r === 'up' ? 7 : D.w / 2 + 2.4, -D.d, 0.4]} r={r === 'low' ? 0.2 : 0.1} /></>}</At>)}
        <At kind="bend">
          <Cableway down={down} />
          {yr === 0 && <Flow path="bend0" t0={0.12} t1={0.88} show={river && meas ? 1 : 0.55} />}{cut === 1 && <Flow path="bend2" t0={0.12} t1={0.88} show={0.8} />}
          {T.done.dock && <Dock />}
        </At>
      </Spot>}
      lesson={<LessonBlock no="5" title="河谷的演变" concept="先向下切，再向两边摆" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>河流的侵蚀有三种：<b className="text-white">溯源侵蚀</b>向源头，使河谷伸长；<b className="text-white">下蚀</b>向下，使河谷加深；<b className="text-white">侧蚀</b>向两岸，使河谷展宽。</p>
          <p className="mt-2">河谷发育初期以下蚀和溯源侵蚀为主，横剖面呈 V 形，如长江三峡。</p>
          <p className="mt-2">之后侧蚀加强：水在弯道冲向<b className="text-white">凹岸</b>，凹岸侵蚀；<b className="text-white">凸岸</b>水慢，泥沙堆积。河越来越弯，河谷展宽成槽形，如长江中游的荆江河段。</p>
        </>} />}
      finale={T.finale && <><p className="text-[17px] leading-snug font-bold">上游以下蚀为主，河谷呈 V 形；往下游侧蚀加强，河谷越来越宽，成为槽形</p><p className="mt-1 text-[14px] text-white/70">弯道上凹岸侵蚀、凸岸堆积。河港多建在凹岸。</p></>}
      panel={
        <Glass className="px-4 py-4">
          {!river ? <>
            <div className="text-center"><div className="text-[13px] text-white/60">{cuts ? REACH[now].name : '上游'} · 宽深比（示意）</div><div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{cuts && settle ? ratio(now) : '—'}</div></div>
            <p className="mt-1 text-center font-formula text-[14px] text-white/65">{cuts && settle ? `${len(REACH[now].w)} ÷ ${len(REACH[now].d)}` : '谷宽 ÷ 谷深'}</p>
          </> : <div className="grid grid-cols-2 gap-2"><ParamTile symbol="凹岸" value={down === 1 ? V_OUT.toFixed(1) : '—'} unit="m/s · 水深流急" /><ParamTile symbol="凸岸" value={down === 1 ? String(V_IN) : '—'} unit="m/s · 水浅流缓" /></div>}
          <h2 className="mt-4 text-[12.5px] text-white/55">三处横剖面（只比形状）</h2>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">{KEYS.map((r, i) => { const on = cuts > i && (cuts > i + 1 || settle); return <div key={r} className={`rounded-xl px-1 pt-1 pb-2 ${cuts === i + 1 && !river ? 'bg-white/16' : 'bg-white/8'}`}><svg viewBox="0 0 88 70">{on && <><path d={`${SHAPE[r]} L88 70 L0 70 Z`} fill="rgb(176 142 98 / 0.45)" /><path d={SHAPE[r]} fill="none" stroke="#ffe14a" strokeWidth="2.4" strokeLinejoin="round" /></>}</svg><div className="text-[13px] font-medium">{REACH[r].name}</div><div className="text-[12px] text-white/60">{on ? `${REACH[r].shape} · ${ratio(r)}` : '—'}</div></div> })}</div>
          {river && T.done.flow && <div className="mt-3 grid grid-cols-2 gap-2"><ParamTile symbol="曲流颈" value={String(Math.round(neckLeft(yr)))} unit="m · 还剩" /><ParamTile symbol="经过" value={String(Math.round(yr))} unit="年" /></div>}
          {task?.id === 'flow' && meas && down === 1 && <Ask q="哪一岸在后退？" a="凹岸" b="凸岸" good="a" pulse={next === 'which'} onA={() => which(true)} onB={() => which(false)} />}
          {task?.id === 'dock' && <Ask q="码头建在哪一岸？" a="凹岸" b="凸岸" good="a" pulse={next === 'dock'} onA={() => dock(true)} onB={() => dock(false)} />}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'cut'} pulse={next === 'cut'} onClick={doCut} disabled={!settle || cuts >= 3}>切一个剖面</LabButton>
        <LabButton primary={next === 'flow'} pulse={next === 'flow'} onClick={measure} disabled={!T.done.low || meas || river}>测两岸流速</LabButton>
        <LabButton primary={next === 'age'} pulse={next === 'age'} onClick={() => setAged(true)} disabled={!T.done.flow || aged}>过 {YEARS} 年</LabButton>
      </>}
      extras={null}
    />
  )
}
/** 凹岸的码头：混凝土平台、系船柱、一条驳船 */
function Dock() {
  return (
    <group position={[0.5, 0.5, -22.2]} rotation-y={Math.PI}>
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow><boxGeometry args={[7, 0.3, 1.5]} /><meshStandardMaterial color="#bcb8ac" roughness={0.9} /></mesh>
      {[-3, -1, 1, 3].map(x => <mesh key={x} position={[x, 0.35, -0.6]} castShadow><cylinderGeometry args={[0.1, 0.13, 0.3, 12]} /><meshStandardMaterial color="#2a2d30" /></mesh>)}
      <group position={[0.3, -0.28, -1.5]}><mesh castShadow><boxGeometry args={[5, 0.5, 1.1]} /><meshStandardMaterial color="#8a3a2b" roughness={0.6} /></mesh><mesh position={[0.5, 0.35, 0]} castShadow><boxGeometry args={[3.2, 0.3, 0.8]} /><meshStandardMaterial color="#c2a36a" roughness={1} /></mesh><mesh position={[-1.8, 0.55, 0]} castShadow><boxGeometry args={[0.8, 0.7, 0.8]} /><meshStandardMaterial color="#ece8dc" /></mesh></group>
    </group>
  )
}
