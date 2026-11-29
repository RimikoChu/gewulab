// 免疫调节 · 第 6 课 疫苗：三位接种者分别打 0、1、3 针，再遇到真的病原体。读两条互相牵制的曲线：抗体水平和病原体数量。
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { Metal, disc, lathe, shell, useTasks, type Label, type RY } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { ARM, DESK_Y, REST, VIALS } from './clinic'
import { clamp, mix, smooth, useStory, type Story, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { MEET, SICK, guard, infection, vaccinated } from './physics'
import { Chart, Finale, H, Legend, Row } from './ui'
import { VOICE } from './voice'
import { Room } from './world'

const R0 = infection(0), R1 = infection(1), R3 = infection(3)
const f1 = (x: number) => x.toFixed(1)
const TASKS: Task[] = [
  { id: 'd0', text: '不接种，直接遇到病原体，读病原体的峰值', note: `没接种：抗体来得慢，病原体涨到约 ${R0.peak.toFixed(0)}，过了发病线 ${SICK}` },
  { id: 'd1', text: '换一个人，接种 1 针后再遇到病原体', note: `打过 1 针：记忆细胞让抗体 2 天就上来，病原体最多到 ${f1(R1.peak)}` },
  { id: 'full', text: '换一个人，按程序打满 3 针，看抗体过没过保护线', note: `打满 3 针：抗体水平 ${f1(R3.before)}，高过保护线 ${f1(guard())}` },
  { id: 'd3', text: '让打满 3 针的人遇到病原体', note: '抗体早就在等着，病原体进来就被清除，增殖不起来' },
]
const T_SHOT = 6, DAYS = 30
const MONTH = ['第 0 个月', '第 1 个月', '第 6 个月']
const UP = new THREE.Vector3(0, 1, 0)
const DIR_IN = new THREE.Vector3(-0.88, 0.36, 0.3).normalize()
const add = (p: V3, d: THREE.Vector3, k: number): V3 => [p[0] + d.x * k, p[1] + d.y * k, p[2] + d.z * k]
/** 注射器此刻的位置（针尖）、朝向（从针尖指向活塞）、里面有多少药 */
function syringeAt(t: number, vial: V3) {
  const top: V3 = [vial[0], vial[1] + 0.4, vial[2]], lay = new THREE.Vector3(1, 0.04, 0).normalize(), up = new THREE.Vector3(0.12, 1, 0.1).normalize()
  const a = smooth(0, 1, t), b = smooth(2.1, 3.4, t), back = smooth(5.2, 6, t)
  let p = mix(REST, add(top, up, 0.5 * (1 - smooth(0.9, 1.2, t)) + 0.5 * smooth(1.9, 2.1, t)), a)
  p = mix(p, add(ARM, DIR_IN, 0.6 * (1 - smooth(3.4, 3.8, t)) - 0.22 * smooth(3.4, 3.8, t) + 0.82 * smooth(4.9, 5.2, t)), b)
  p = mix(p, REST, back)
  const dir = lay.clone().lerp(up, a).lerp(DIR_IN, b).lerp(lay, back).normalize()
  return { p, dir, fill: smooth(1.2, 1.9, t) * (1 - smooth(3.9, 4.8, t)) }
}
function Syringe({ story, vial }: { story: Story; vial: V3 }) {
  const g = useMemo(() => ({
    barrel: shell([[0.04, 0.4], [0.09, 0.45], [0.09, 1.42]] as RY[], 0.012, { segs: 28 }), flange: disc(0.18, 0.03, { hole: 0.08 }), hub: lathe([[0, 0.3], [0.028, 0.3], [0.045, 0.4], [0.045, 0.42], [0, 0.42]] as RY[], { segs: 20 }),
    marks: mergeGeometries(Array.from({ length: 9 }, (_, i) => new THREE.CylinderGeometry(0.0915, 0.0915, 0.006, 24, 1, true, 0, i % 2 ? 1.2 : 2.2).translate(0, 0.55 + i * 0.09, 0))),
    thumb: disc(0.13, 0.03),
  }), [])
  const ref = useRef<THREE.Group>(null), plunger = useRef<THREE.Group>(null), liquid = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const s = syringeAt(story.ref.current, vial), o = ref.current; if (!o) return
    o.position.set(...s.p); o.quaternion.setFromUnitVectors(UP, s.dir)
    const y = 0.47 + s.fill * 0.62
    if (plunger.current) plunger.current.position.y = y
    if (liquid.current) { liquid.current.visible = s.fill > 0.02; liquid.current.scale.y = Math.max(0.02, y - 0.455); liquid.current.position.y = 0.455 + (y - 0.455) / 2 }
  })
  return <group ref={ref}>
    <mesh position={[0, 0.16, 0]} castShadow><cylinderGeometry args={[0.007, 0.009, 0.32, 8]} /><Metal kind="chrome" /></mesh>
    <mesh geometry={g.hub}><meshStandardMaterial color="#3d7fc4" roughness={0.45} /></mesh>
    <mesh ref={liquid}><cylinderGeometry args={[0.076, 0.076, 1, 20]} /><meshStandardMaterial color="#efe6a6" roughness={0.2} transparent opacity={0.85} /></mesh>
    <group ref={plunger}>
      <mesh position={[0, 0.035, 0]}><cylinderGeometry args={[0.077, 0.077, 0.07, 20]} /><meshStandardMaterial color="#22262a" roughness={0.7} /></mesh>
      <mesh position={[0, 0.55, 0]}><cylinderGeometry args={[0.032, 0.032, 0.96, 12]} /><meshStandardMaterial color="#eef1f2" roughness={0.5} /></mesh>
      <mesh geometry={g.thumb} position={[0, 1.02, 0]} castShadow><meshStandardMaterial color="#eef1f2" roughness={0.5} /></mesh>
    </group>
    <mesh geometry={g.marks}><meshBasicMaterial color="#1c2226" side={THREE.DoubleSide} /></mesh>
    <mesh geometry={g.flange} position={[0, 1.4, 0]} castShadow><meshStandardMaterial color="#eef1f2" roughness={0.5} /></mesh>
    <mesh geometry={g.barrel} renderOrder={6} castShadow><meshPhysicalMaterial color="#eaf5f7" roughness={0.06} transparent opacity={0.3} depthWrite={false} envMapIntensity={1.6} clearcoat={1} /></mesh>
  </group>
}
/** 三支疫苗瓶里的药液：抽过的那支液面降下去 */
function Doses({ story, doses }: { story: Story; doses: number }) {
  const refs = useRef<(THREE.Mesh | null)[]>([])
  useFrame(() => VIALS.forEach((_, i) => { const m = refs.current[i]; if (!m) return; const k = i < doses - 1 ? 0.18 : i === doses - 1 ? 1 - 0.82 * smooth(1.2, 1.9, story.ref.current) : 1; m.scale.y = k; m.position.y = 0.014 + 0.27 * k / 2 }))
  return <group>{VIALS.map((p, i) => <group key={i} position={p}><mesh ref={e => { refs.current[i] = e }}><cylinderGeometry args={[0.104, 0.104, 0.27, 24]} /><meshStandardMaterial color="#efe6a6" roughness={0.2} transparent opacity={0.85} /></mesh></group>)}</group>
}
const at = (pts: [number, number][], t: number) => { const i = clamp(t / 0.5, 0, pts.length - 1), a = Math.floor(i), b = Math.min(pts.length - 1, a + 1); return pts[a][1] + (pts[b][1] - pts[a][1]) * (i - a) }

export default function Lesson6() {
  const [doses, setDoses] = useState(0)
  const [meeting, setMeeting] = useState(false)
  const [got, setGot] = useState<number[]>([])
  const [full, setFull] = useState(false)
  const inj = useStory(), inf = useStory()
  const T = useTasks('gewu:immune:6', TASKS)
  const busy = inj.busy || inf.busy, r = useMemo(() => infection(doses), [doses])
  const t = inf.now, met = meeting && !inf.busy && t >= DAYS
  useEffect(() => { if (met && !got.includes(doses)) setGot([...got, doses]) }, [met])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (doses === 3 && !inj.busy) setFull(true) }, [doses, inj.busy])
  useEffect(() => { T.check(id => id === 'full' ? full : got.includes(+id.slice(1))) }, [got, full])   // eslint-disable-line react-hooks/exhaustive-deps
  const shot = () => { if (busy || meeting || doses >= 3) return; setDoses(doses + 1); inj.jump(0); inj.play(T_SHOT) }
  const meet = () => { if (busy || meeting) return; setMeeting(true); inf.jump(0); inf.play(DAYS, 3.4) }
  const fresh = () => { setDoses(0); setMeeting(false); inj.reset(); inf.reset() }
  const resetAll = () => { fresh(); setGot([]); setFull(false); T.reset() }
  const task = T.current
  const before = vaccinated(doses ? MEET : 0, doses), p = meeting ? at(r.P, t) : 0, a = meeting ? at(r.A, t) : before
  const { hint, next }: { hint: string; next: 'shot' | 'meet' | 'fresh' | null } = (() => {
    if (inj.busy) return { hint: `${MONTH[doses - 1]}：抽药、进针、推注…`, next: null }
    if (inf.busy) return { hint: `遇到病原体后第 ${Math.floor(t)} 天：病原体 ${p < 10 ? f1(p) : p.toFixed(0)}，抗体 ${f1(a)}`, next: null }
    if (!task) return { hint: '疫苗让人体先有了抗体和记忆细胞。', next: null }
    const want = task.id === 'd0' ? 0 : task.id === 'd1' ? 1 : 3
    if (meeting || doses > want) return { hint: got.includes(doses) && meeting ? (doses === 0 ? `没接种的人：病原体涨到约 ${R0.peak.toFixed(0)}，发病了。按“换一个人”` : `打过 ${doses} 针的人：病原体最多到 ${f1(infection(doses).peak)}，没有发病。按“换一个人”`) : '按“换一个人”', next: 'fresh' }
    if (doses < want) return { hint: want === 1 ? '这一位也没打过疫苗。按“接种一针”' : `按程序要打 3 针：第 0、1、6 个月各一针。按“接种一针”（已打 ${doses} 针）`, next: 'shot' }
    return { hint: want === 0 ? '这位接种者还没打过疫苗。先不接种，按“遇到病原体”' : want === 1 ? `打了 1 针，几个月后抗体只剩 ${f1(R1.before)}。按“遇到病原体”` : `打满 3 针，抗体 ${f1(R3.before)}，高过保护线 ${f1(guard())}。按“遇到病原体”`, next: 'meet' }
  })()
  const vial = VIALS[Math.max(0, doses - 1)]
  const labels: Label[] = [
    { id: 'who', at: [ARM[0] + 2.6, ARM[1] + 4.6, ARM[2]], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>接种者</small>已打 {doses} 针</> },
    { id: 'res', at: [ARM[0] + 2.6, ARM[1] + 3.5, ARM[2]], ax: 0.5, className: 'scene-tag key transition-opacity', style: { opacity: met ? 1 : 0 }, children: r.sick ? `病原体峰值约 ${r.peak.toFixed(0)}：发病` : `病原体峰值 ${f1(r.peak)}：没有发病` },
    { id: 'v', at: [VIALS[1][0], VIALS[1][1] + 0.75, VIALS[1][2]], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '疫苗' },
    { id: 's', at: [REST[0] + 0.9, REST[1] + 0.2, REST[2] + 0.3], ax: 0.5, name: true, className: 'scene-name', children: '注射器' },
    { id: 'arm', at: [ARM[0] - 0.2, ARM[1] - 0.2, ARM[2] + 0.4], ax: 1, name: true, className: 'scene-name', children: '上臂三角肌' },
  ]
  const upto = <T extends [number, number]>(pts: T[]) => pts.filter(q => q[0] <= t + 1e-9)
  const row = (n: number) => { const x = infection(n), ok = got.includes(n); return <Row key={n} wide name={n ? `接种 ${n} 针` : '没接种'} text={ok ? `抗体 ${f1(x.before)} → 病原体峰值 ${x.peak < 10 ? f1(x.peak) : x.peak.toFixed(0)}，${x.sick ? '发病' : '不发病'}` : '—'} seen={ok} on={meeting && doses === n} /> }
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="6" narration={voiced(NARRATION['6'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="接种门诊"
      stage={<Room at="six" labels={labels}><Syringe story={inj} vial={vial} /><Doses story={inj} doses={doses} /></Room>}
      lesson={<LessonBlock no="6" title="疫苗" concept="疫苗让人体先有抗体和记忆细胞" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">疫苗</b>通常是用灭活的或减毒的病原体制成的生物制品。接种疫苗后，人体内可产生相应的抗体和记忆细胞，从而对特定的传染病具有抵抗力。</p>
          <p className="mt-2">有的疫苗要按程序接种几次：每多接触一次抗原，记忆细胞和抗体就更多、维持得更久。这里按第 0、1、6 个月三针的程序来。</p>
          <p className="mt-2">右边两条曲线互相牵制：病原体在增殖，抗体在清除它。抗体水平高过<b className="text-white">保护线</b>，病原体被清除得比增殖还快，数量只降不升。</p>
        </>} />}
      finale={T.finale && <Finale kicker="三位接种者都遇到过病原体了" title="接种疫苗 = 让免疫系统提前演练，真遇到时更快更强" text={`没接种的人，抗体第 5 天后才出现，病原体涨到约 ${R0.peak.toFixed(0)}，过了发病线。打过 1 针的人有记忆细胞，病原体最多到 ${f1(R1.peak)}。打满 3 针的人，抗体 ${f1(R3.before)} 一直高过保护线 ${f1(guard())}，病原体根本增殖不起来。`} notes="抗体水平、病原体数量是相对值；增殖、清除的快慢和发病线是示意模型，不是某一种疫苗的实测数据。" />}
      panel={
        <Glass className="px-4 py-4">
          <div className="grid grid-cols-2 gap-2 text-center">
            <div><div className="text-[12.5px] text-white/60">病原体数量</div><div className="mt-0.5 text-[30px] leading-none font-bold tabular-nums">{meeting ? (p < 10 ? f1(p) : p.toFixed(0)) : '—'}</div></div>
            <div><div className="text-[12.5px] text-white/60">抗体水平</div><div className="mt-0.5 text-[30px] leading-none font-bold tabular-nums">{f1(a)}</div></div>
          </div>
          <div className="mt-3"><Chart h={126} x={[0, DAYS]} y={[0, 180]} yTicks={[0, 50, 100, 150]} xTicks={[0, 10, 20, 30]} series={[{ pts: meeting ? upto(r.P) : [], color: '#ff5d6c' }]} lines={[{ v: SICK, label: `发病线 ${SICK}` }]} dots={[meeting ? [t, p] : null]} xLabel="遇到病原体后 / 天" yLabel="病原体数量（相对值）" /></div>
          <div className="mt-1"><Chart h={126} x={[0, DAYS]} y={[0, 110]} yTicks={[0, 50, 100]} xTicks={[0, 10, 20, 30]} series={[{ pts: meeting ? upto(r.A) : [[0, before], [DAYS, before]], color: '#ffd65a', dash: !meeting }]} lines={[{ v: guard(), label: `保护线 ${f1(guard())}` }]} dots={[meeting ? [t, a] : null]} xLabel="遇到病原体后 / 天" yLabel="抗体水平（相对值）" /></div>
          <H>三位接种者</H>
          <div className="flex flex-col gap-1.5">{[0, 1, 3].map(row)}</div>
          <Legend items={[['#ff5d6c', '病原体'], ['#ffd65a', '抗体']]} />
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'shot'} pulse={next === 'shot'} onClick={shot} disabled={busy || meeting || doses >= 3}>接种一针</LabButton>
        <LabButton primary={next === 'meet'} pulse={next === 'meet'} onClick={meet} disabled={busy || meeting}>遇到病原体</LabButton>
        <LabButton pulse={next === 'fresh'} onClick={fresh} disabled={busy}>换一个人</LabButton>
      </>}
      extras={null}
    />
  )
}
