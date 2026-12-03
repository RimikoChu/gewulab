// 地表形态的塑造 · 第 2 课 岩石循环：工作台上的四样东西，选一样、选一种作用，看它到剖面的哪里去、变成什么。八条箭头都走通。
import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { ACT, ARROWS, ROCK, arrowId, canTurn, type Act, type Rock } from './physics'
import { At, Bench, Hammer, Loupe, type V3 } from './props'
import { Crucible, Specimen, type Stone } from './rocks'
import Spot from './stage'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'cool', text: '让岩浆冷却凝固：喷出地表一次，留在地下一次', note: '喷出来的玄武岩有气孔，留在地下的花岗岩颗粒粗大' },
  { id: 'turn', text: '岩浆岩变沉积岩，沉积岩再变变质岩', note: '外力作用搬运堆积，高温高压下变质' },
  { id: 'melt', text: '三类岩石各重熔一次', note: '熔化以后都回到岩浆' },
  { id: 'all', text: '走通全部 8 条箭头', note: '三大类岩石可以互相转化' },
  { id: 'no', text: '想一想：沉积岩能不能直接变成岩浆岩', note: '不能。要先重熔成岩浆，岩浆再冷却凝固' },
]
/** 自动演示和提示的顺序：先完成前面的任务，再把剩下的箭头补齐 */
const PLAN: [Rock, Act][] = [['magma', 'cool'], ['magma', 'cool'], ['igneous', 'outer'], ['sedimentary', 'meta'], ['metamorphic', 'melt'], ['igneous', 'meta'], ['metamorphic', 'outer'], ['sedimentary', 'melt'], ['igneous', 'melt']]
const ORDER: Rock[] = ['magma', 'igneous', 'sedimentary', 'metamorphic']
/** 工作台在镜头和剖面之间；四样东西排在台上 */
const TABLE: V3 = [-1, -11.6, 45], SLOT = (i: number): V3 => [TABLE[0] - 9 + i * 6, TABLE[1] + 1.45, TABLE[2] + 0.3]
type Igneous = 'basalt' | 'granite'
/** 每种变化在剖面上的什么地方发生 */
function placeOf(from: Rock, by: Act, ig: Igneous): V3 {
  if (by === 'cool') return ig === 'basalt' ? [-10, 14.5, 1.5] : [14, -10, 2]
  if (by === 'outer') return [33, -4.5, 2]
  if (by === 'meta') return [20.5, -8, 2]
  return [-10, -14.5, 2]
}
const DOING: Record<Act, string> = { cool: '岩浆正在冷却凝固…', outer: '风化、侵蚀、搬运、堆积，压实成岩…', meta: '挨着炽热的岩体，高温高压下正在变质…', melt: '送到地下深处，正在熔化…' }
interface Job { from: Rock; by: Act; to: Rock; ig: Igneous; a: Stone | null; b: Stone | null }

/** 飞出去变的那一块：从台上飞到剖面的某处，停一会儿，换成新的样子飞回来 */
function Traveller({ job, onDone }: { job: Job; onDone: () => void }) {
  const ref = useRef<THREE.Group>(null), t = useRef(0), [half, setHalf] = useState(false), fin = useRef(false)
  const a = new THREE.Vector3(...SLOT(ORDER.indexOf(job.from))), b = new THREE.Vector3(...placeOf(job.from, job.by, job.ig)), c = new THREE.Vector3(...SLOT(ORDER.indexOf(job.to)))
  useFrame((_, dt) => {
    t.current += Math.min(dt, 1 / 20); const s = t.current, g = ref.current; if (!g) return
    const ease = (k: number) => { const q = Math.min(1, Math.max(0, k)); return q * q * (3 - 2 * q) }
    if (s < 1.2) { const k = ease(s / 1.2); g.position.lerpVectors(a, b, k); g.position.y += Math.sin(k * Math.PI) * 5; g.scale.setScalar(1 + k * 0.9) }
    else if (s < 2.6) { g.position.copy(b); g.scale.setScalar(1.9) }
    else { const k = ease((s - 2.6) / 1.2); g.position.lerpVectors(b, c, k); g.position.y += Math.sin(k * Math.PI) * 5; g.scale.setScalar(1.9 - k * 0.9) }
    g.rotation.y = s * 0.5
    if (s > 1.9 && !half) setHalf(true)
    if (s > 3.85 && !fin.current) { fin.current = true; onDone() }
  })
  return <group ref={ref}><Piece stone={half ? job.b : job.a} glow={!half && (job.by === 'melt' || job.by === 'meta') ? 0.8 : 0} /></group>
}
/** 四类里除了岩浆，台上那一块具体是哪种石头 */
type Now = { igneous: Igneous; sedimentary: 'limestone' | 'sandstone'; metamorphic: 'marble' | 'gneiss' | 'quartzite' | 'schist' }
const START: Now = { igneous: 'basalt', sedimentary: 'limestone', metamorphic: 'marble' }
const NAME: Record<Stone, string> = { basalt: '玄武岩', granite: '花岗岩', limestone: '石灰岩', sandstone: '砂岩', marble: '大理岩', gneiss: '片麻岩', quartzite: '石英岩', schist: '片岩' }
const NOTE: Record<Stone, string> = { basalt: '玄武岩：喷出地表冷得快，颗粒细，有气孔', granite: '花岗岩：在地下冷得慢，三种颗粒都看得清', limestone: '石灰岩：一层层堆积而成，里面有贝壳化石', sandstone: '砂岩：沙粒一层层堆积、压实而成，有平行的纹层', marble: '大理岩：石灰岩变质而成，白底带流纹', gneiss: '片麻岩：花岗岩变质而成，深浅条带相间', quartzite: '石英岩：砂岩变质而成，坚硬致密', schist: '片岩：玄武岩等变质而成，一片片的' }
const META: Partial<Record<Stone, Now['metamorphic']>> = { limestone: 'marble', sandstone: 'quartzite', granite: 'gneiss', basalt: 'schist' }
const Piece = ({ stone, glow = 0 }: { stone: Stone | null; glow?: number }) => !stone ? <Crucible scale={1.55} /> : <Specimen key={stone} stone={stone} seed={NAME[stone].charCodeAt(0) % 11 + 2} scale={1.85} glow={glow} />

/** 循环图：四个框、八条箭头，走通一条亮一条 */
const BOX: Record<Rock, [number, number]> = { magma: [145, 168], igneous: [46, 92], sedimentary: [145, 22], metamorphic: [244, 92] }
const PATH: Record<string, [string, number, number]> = {
  'magma-cool': ['M112 156 C80 150 52 136 46 112', 46, 146], 'igneous-melt': ['M72 108 C84 130 102 142 128 151', 106, 126],
  'igneous-outer': ['M46 74 C50 44 78 26 108 22', 50, 40], 'metamorphic-outer': ['M244 74 C240 44 212 26 182 22', 240, 40],
  'igneous-meta': ['M84 86 L206 86', 118, 81], 'sedimentary-meta': ['M166 38 C188 50 206 62 220 74', 178, 62], 'sedimentary-melt': ['M145 38 L145 150', 158, 122], 'metamorphic-melt': ['M232 110 C220 136 198 150 180 156', 236, 146],
}
function Cycle({ have, done, now }: { have: Rock; done: Set<string>; now: string | null }) {
  return (
    <svg viewBox="0 0 290 190" className="mt-1 w-full">
      <defs>{[['on', '#35c7b3'], ['off', 'rgb(255 255 255 / 0.3)'], ['now', '#ffe9a8']].map(([k, c]) => <marker key={k} id={`lf-${k}`} viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill={c} /></marker>)}</defs>
      {ARROWS.map(a => { const id = arrowId(a.from, a.by), on = done.has(id), n = now === id, [d, x, y] = PATH[id]; return <g key={id}><path d={d} fill="none" stroke={n ? '#ffe9a8' : on ? '#35c7b3' : 'rgb(255 255 255 / 0.28)'} strokeWidth={n ? 3 : on ? 2.4 : 1.4} markerEnd={`url(#lf-${n ? 'now' : on ? 'on' : 'off'})`} />{(on || n) && <text x={x} y={y} textAnchor="middle" fontSize="10.5" fill="rgb(255 255 255 / 0.75)">{ACT[a.by].slice(0, 2)}</text>}</g> })}
      {ORDER.map(r => <g key={r}><rect x={BOX[r][0] - 34} y={BOX[r][1] - 15} width={68} height={30} rx={8} fill={have === r ? '#fff' : '#26333a'} stroke="rgb(255 255 255 / 0.25)" /><text x={BOX[r][0]} y={BOX[r][1] + 5} textAnchor="middle" fontSize="14" fontWeight="600" fill={have === r ? '#10151a' : '#fff'}>{ROCK[r]}</text></g>)}
    </svg>
  )
}

export default function Lesson2() {
  const [have, setHave] = useState<Rock>('magma')
  const [now, setNow] = useState<Now>(START)                            // 台上的三块石头现在各是哪一种
  const [cooled, setCooled] = useState<Igneous[]>([])
  const [done, setDone] = useState<string[]>([])
  const [job, setJob] = useState<Job | null>(null)
  const [say, setSay] = useState<string | null>(null)
  const T = useTasks('gewu:landform:2', TASKS)
  useEffect(() => { if (!say) return; const t = setTimeout(() => setSay(null), 4200); return () => clearTimeout(t) }, [say])
  const set = new Set(done)
  const act = (by: Act) => {
    if (job) return
    const r = canTurn(have, by); if ('no' in r) { setSay(r.no); return }
    const ig: Igneous = by === 'cool' ? (cooled.length % 2 ? 'granite' : 'basalt') : now.igneous, a = have === 'magma' ? null : now[have]
    setSay(null); setJob({ from: have, by, to: r.to, ig, a, b: r.to === 'magma' ? null : r.to === 'igneous' ? ig : r.to === 'sedimentary' ? 'sandstone' : META[a!] ?? 'gneiss' })
  }
  const finish = () => {
    if (!job) return
    const d = [...new Set([...done, arrowId(job.from, job.by)])], c = job.by === 'cool' ? [...cooled, job.ig] : cooled, D = new Set(d)
    setDone(d); setCooled(c); if (job.b) setNow(n => ({ ...n, [job.to]: job.b })); setHave(job.to); setJob(null)
    T.check(id => id === 'cool' ? c.length >= 2 : id === 'turn' ? D.has('igneous-outer') && D.has('sedimentary-meta') : id === 'melt' ? ['igneous-melt', 'sedimentary-melt', 'metamorphic-melt'].every(k => D.has(k)) : id === 'all' ? d.length === ARROWS.length : false)
  }
  const answer = (yes: boolean) => { if (yes) setSay('再看看循环图：指向岩浆岩的箭头只有一条，来自岩浆'); else { setSay(null); T.check(id => id === 'no') } }
  const resetAll = () => { setHave('magma'); setNow(START); setCooled([]); setDone([]); setJob(null); setSay(null); T.reset() }

  const step = PLAN.find(([r, a], i) => r === 'magma' ? cooled.length <= i : !set.has(arrowId(r, a))) ?? null
  const ask = done.length === ARROWS.length && cooled.length >= 2 && !T.done.no
  const { hint, next }: { hint: string; next: Act | 'have' | 'ask' | null } = (() => {
    if (!T.current) return { hint: '都做完了。岩浆岩只能来自岩浆。', next: null }
    if (job) return { hint: job.by === 'cool' ? (job.ig === 'basalt' ? '岩浆喷出地表，很快冷却凝固…' : '岩浆留在地下，慢慢冷却凝固…') : DOING[job.by], next: null }
    if (say) return { hint: say, next: ask ? 'ask' : null }
    if (ask) return { hint: '八条都走通了。最后想一想右边这个问题', next: 'ask' }
    if (!step) return { hint: '', next: null }
    const [r, a] = step
    if (have !== r) return { hint: `手里换成${ROCK[r]}`, next: 'have' }
    const h: Record<string, string> = { 'magma-cool': cooled.length ? '再来一勺岩浆，这回让它留在地下慢慢凝固' : '先让岩浆喷出地表，冷却凝固', 'igneous-outer': '岩浆岩露出地表，受风化、流水的外力作用', 'sedimentary-meta': '沉积岩挨着炽热的岩体，发生变质作用', 'metamorphic-melt': '把变质岩送到地下深处，重熔再生', 'igneous-meta': '岩浆岩也能变质：高温高压下试一试', 'metamorphic-outer': '变质岩露出地表，也受外力作用', 'sedimentary-melt': '把沉积岩也送到地下深处重熔', 'igneous-melt': '还剩最后一条：岩浆岩重熔' }
    return { hint: h[arrowId(r, a)], next: a }
  })()
  const first: Act = have === 'magma' ? 'cool' : 'outer'
  const shown = (r: Rock) => !(job && (job.from === r || job.to === r))
  const labels: Label[] = [
    ...ORDER.map((r, i): Label => ({ id: r, at: [SLOT(i)[0], SLOT(i)[1] + 2.4, SLOT(i)[2]], ax: 0.5, className: `scene-tag ${have === r && !job ? 'key' : ''} -translate-y-full transition-opacity`, style: { opacity: shown(r) ? 1 : 0.25 }, children: <><small className={r === 'magma' ? '' : 'max-lg:hidden'}>{ROCK[r]}</small>{r === 'magma' ? '' : NAME[now[r]]}</> })),
    { id: 'n1', at: [-22, -13, 1], ax: 0.5, name: true, className: 'scene-name', children: '岩浆房' }, { id: 'n2', at: [13, -2.2, 1], ax: 0.5, name: true, className: 'scene-name', children: '侵入岩体（花岗岩）' }, { id: 'n3', at: [23.6, -12, 1], ax: 0, name: true, className: 'scene-name', children: '变质岩' }, { id: 'n4', at: [27, -4.4, 1], ax: 0.5, name: true, className: 'scene-name', children: '正在堆积的泥沙' }, { id: 'n5', at: [-36, 3, 1], ax: 0, name: true, className: 'scene-name', children: '熔岩台地（喷出岩）' },
  ]
  return (
    <LabShell title="地表形态的塑造" lessons={LESSONS} current="2" narration={voiced(NARRATION['2'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="施加什么作用"
      stage={<Spot at="vol" labels={labels} bloom={0.35} look={{ vol: { p: [0, job?.by === 'meta' || (job?.by === 'cool' && job.ig === 'granite') ? 1 : 0, 0, 0] } }}>
        <At kind="vol">
          <Bench at={TABLE} w={28}>
            <Hammer position={[-11.6, 0.2, 2.4]} rotation={[0, 1.35, 0]} /><Loupe position={[11.4, 0.14, 2.2]} rotation={[0, 0.5, 0]} />
            {ORDER.map((_, i) => <mesh key={i} position={[SLOT(i)[0] - TABLE[0], 0.03, 0.3]} receiveShadow><cylinderGeometry args={[2.35, 2.35, 0.08, 48]} /><meshStandardMaterial color={have === ORDER[i] && !job ? '#35c7b3' : '#d9d4c6'} roughness={0.8} /></mesh>)}
          </Bench>
          {ORDER.map((r, i) => shown(r) && <group key={r} position={SLOT(i)} onClick={e => { e.stopPropagation(); if (!job) { setHave(r); setSay(null) } }}><Piece stone={r === 'magma' ? null : now[r]} /></group>)}
          {job && <Traveller key={done.length + '' + cooled.length + job.from + job.by} job={job} onDone={finish} />}
        </At>
      </Spot>}
      lesson={<LessonBlock no="2" title="岩石循环" concept="三大类岩石可以互相转化，岩浆岩只能来自岩浆" tasks={TASKS} done={T.done} current={T.current?.id}
        theory={<>
          <p><b className="text-white">岩浆岩：</b>岩浆冷却凝固而成。喷出地表的是喷出岩（玄武岩），在地下凝固的是侵入岩（花岗岩）。</p>
          <p className="mt-2"><b className="text-white">沉积岩：</b>岩石经风化、侵蚀、搬运、堆积、固结成岩。有层理，可能含化石（砂岩、石灰岩）。</p>
          <p className="mt-2"><b className="text-white">变质岩：</b>岩石在高温高压下变质而成（石灰岩变成大理岩）。</p>
          <p className="mt-2">各类岩石在地下深处重熔，又成为岩浆。这就是岩石圈的物质循环。</p>
        </>} />}
      finale={T.finale && <><p className="text-[17px] leading-snug font-bold">岩浆冷却凝固成岩浆岩；各类岩石经外力作用成为沉积岩，经变质作用成为变质岩，重熔后又成为岩浆</p><p className="mt-1 text-[14px] text-white/70">岩浆岩只能由岩浆直接形成。</p></>}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex items-end justify-between"><div className="text-[13px] text-white/60">已经走通的箭头</div><div className="text-[34px] leading-none font-bold tabular-nums">{done.length}<span className="text-[16px] font-medium text-white/55"> / {ARROWS.length}</span></div></div>
          <Cycle have={have} done={set} now={job ? arrowId(job.from, job.by) : null} />
          <div className="mt-2 rounded-xl bg-white/8 px-3 py-2.5 text-[14px] leading-snug">
            <span className="text-white/55">手里：</span><b>{ROCK[have]}</b>
            <p className="mt-1 text-[13px] text-white/70">{have === 'magma' ? '炽热的熔融物质' : NOTE[now[have]]}</p>
          </div>
          {ask && <div className="hint-in mt-3 rounded-xl bg-white/8 px-3 py-3"><p className="text-[14.5px] leading-snug font-medium">沉积岩能不能不经过岩浆，直接变成岩浆岩？</p><div className="mt-2.5 grid grid-cols-2 gap-2"><LabButton onClick={() => answer(true)}>能</LabButton><LabButton pulse={next === 'ask'} onClick={() => answer(false)}>不能</LabButton></div></div>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === first} pulse={next === first} onClick={() => act(first)} disabled={!!job}>{ACT[first]}</LabButton>
        <LabButton primary={next === 'meta'} pulse={next === 'meta'} onClick={() => act('meta')} disabled={!!job}>变质作用</LabButton>
        <LabButton primary={next === 'melt'} pulse={next === 'melt'} onClick={() => act('melt')} disabled={!!job}>重熔再生</LabButton>
      </>}
      extras={<Control label="手里的东西"><Segmented label="手里的东西" pulse={next === 'have'} want={next === 'have' ? step![0] : null} disabled={!!job} value={have} onChange={r => { setHave(r as Rock); setSay(null) }} options={ORDER.map(r => ({ value: r, label: ROCK[r] }))} /></Control>}
    />
  )
}
