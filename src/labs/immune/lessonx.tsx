// 免疫调节 · 拓展 群体免疫和抗原检测：门诊台面上 100 个人偶，接种率不同，一个病人能传给多少人；再用抗原检测卡测两份样本，看抗体只认一种抗原。
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { lathe, shell, useTasks, type Label, type RY } from '@/lab-kit'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { voiced } from '@/lab-kit/narration'
import { BOARD, CARD, CARD_TOP, TOP_Y } from './clinic'
import { rng, smooth, useStory, type Story, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { PEOPLE, R0, effective, herdLine, outbreak, strip } from './physics'
import { Big, Finale, H, Legend, Row } from './ui'
import { VOICE } from './voice'
import { Room } from './world'

type Key = 'c0' | 'c50' | 'c80' | 'pos' | 'neg'
const CASES: Record<Key, { label: string; coverage?: number; antigen?: boolean }> = {
  c0: { label: '接种率 0%', coverage: 0 }, c50: { label: '50%', coverage: 0.5 }, c80: { label: '80%', coverage: 0.8 }, pos: { label: '有病毒的样本', antigen: true }, neg: { label: '没病毒的样本', antigen: false },
}
const KEYS = Object.keys(CASES) as Key[]
const OUT = { c0: outbreak(0), c50: outbreak(0.5), c80: outbreak(0.8) }
const pct = (x: number) => `${Math.round(x * 100)}%`
const TASKS: Task[] = [
  { id: 'c0', text: '没有人接种，看一个病人能传给多少人', note: `${PEOPLE} 个人里 ${OUT.c0.infected} 个被传上` },
  { id: 'c50', text: '接种率 50%，再传一次', note: `被传上 ${OUT.c50.infected} 个：一个病人平均还能传给 ${effective(0.5)} 个人` },
  { id: 'c80', text: '接种率 80%，再传一次', note: `只传上 ${OUT.c80.infected} 个：过了门槛 ${pct(herdLine())}，没接种的人也被保护了` },
  { id: 'pos', text: '往检测卡上滴一份有病毒的样本', note: '两条线：检测线上的抗体抓住了病毒的抗原' },
  { id: 'neg', text: '换一张卡，滴一份没有病毒的样本', note: '只有质控线：没有抗原，检测线上的抗体什么也抓不到' },
]
const WAVE = 0.75
const VAX = new THREE.Color('#1fa892'), OPEN = new THREE.Color('#6e7c8c'), SICKC = new THREE.Color('#ef3b3b')
/** 广场上 100 个人站的地方和朝向：大致均匀，但错开、间距不一，不排成方阵 */
const SPOTS: { p: V3; yaw: number }[] = (() => {
  const rnd = rng(58), out: { p: V3; yaw: number }[] = []
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10), q = i % 10
    out.push({ p: [BOARD[0] + (q - 4.5 + (r % 2 ? 0.3 : -0.2)) * 0.66 + (rnd() - 0.5) * 0.36, TOP_Y + 0.09, BOARD[2] + (r - 4.5) * 0.64 + (rnd() - 0.5) * 0.4], yaw: rnd() * 6.283 })
  }
  return out
})()
const seat = (i: number): V3 => SPOTS[i].p
/** 一个小人：两条腿、身子、两条胳膊、头。胳膊略往前，转个身看得出朝向 */
function figure() {
  const cap = (r: number, l: number, x: number, y: number, z = 0, rx = 0) => { const g = new THREE.CapsuleGeometry(r, l, 4, 10); g.rotateX(rx); g.translate(x, y, z); g.deleteAttribute('uv'); return g.toNonIndexed() }
  const head = new THREE.SphereGeometry(0.085, 14, 10).translate(0, 0.56, 0); head.deleteAttribute('uv')
  return mergeGeometries([cap(0.045, 0.2, -0.05, 0.15), cap(0.045, 0.2, 0.05, 0.15), cap(0.085, 0.14, 0, 0.36), cap(0.033, 0.16, -0.12, 0.36, 0.03, -0.25), cap(0.033, 0.16, 0.12, 0.36, 0.03, -0.25), head.toNonIndexed()])
}

/** 人群模型：100 个人偶。绿的接种过，灰的没接种，红的被传上了 */
function Crowd({ story, k }: { story: Story; k: 'c0' | 'c50' | 'c80' }) {
  const g = useMemo(figure, [])
  const when = useMemo(() => { const w = new Map<number, number>(); OUT[k].waves.forEach((ids, n) => ids.forEach(id => w.set(id, n))); return w }, [k])
  const ref = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), []), c = useMemo(() => new THREE.Color(), [])
  useFrame(() => {
    const m = ref.current; if (!m) return
    const t = story.ref.current
    for (let i = 0; i < PEOPLE; i++) {
      const n = when.get(i), hit = n === undefined ? 0 : n === 0 ? 1 : smooth(n * WAVE - 0.15, n * WAVE + 0.3, t), p = seat(i)
      o.position.set(p[0], p[1] + Math.sin(hit * Math.PI) * 0.12, p[2]); o.rotation.set(0, SPOTS[i].yaw, 0); o.scale.setScalar(1.15); o.updateMatrix(); m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, c.copy(OUT[k].vax.has(i) ? VAX : OPEN).lerp(SICKC, hit))
    }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[g, undefined, PEOPLE]} frustumCulled={false} castShadow><meshPhysicalMaterial roughness={0.5} clearcoat={0.3} clearcoatRoughness={0.4} /></instancedMesh>
}
/** 检测卡上的试纸条：样本从加样孔往窗口那头爬；检测线 T、质控线 C 该显色的显色。旁边一只滴瓶 */
const T_X = 0.03, C_X = 0.13
function Strip({ story, antigen }: { story: Story; antigen: boolean }) {
  const g = useMemo(() => ({ bottle: shell([[0, 0], [0.085, 0], [0.1, 0.02], [0.1, 0.3], [0.05, 0.36], [0.05, 0.4]] as RY[], 0.008, { segs: 24 }), tip: lathe([[0, 0.4], [0.05, 0.4], [0.05, 0.43], [0.02, 0.52], [0, 0.52]] as RY[], { segs: 20 }) }), [])
  const wet = useRef<THREE.Mesh>(null), tl = useRef<THREE.MeshBasicMaterial>(null), cl = useRef<THREE.MeshBasicMaterial>(null), bottle = useRef<THREE.Group>(null), drop = useRef<THREE.Mesh>(null)
  const r = strip(antigen)
  useFrame(() => {
    const t = story.ref.current, front = smooth(1.2, 4.4, t), len = 0.02 + 0.5 * front
    if (wet.current) { wet.current.visible = t > 1.1; wet.current.scale.x = len; wet.current.position.x = CARD[0] - 0.22 + len / 2 }
    if (tl.current) tl.current.opacity = r.T ? smooth(3.0, 4.2, t) : 0
    if (cl.current) cl.current.opacity = smooth(3.7, 5, t)
    if (bottle.current) { const k = smooth(0, 0.6, t) * (1 - smooth(1.5, 2.2, t)); bottle.current.position.set(CARD[0] - 0.22 + 0.84 * (1 - k), CARD[1] + 0.62 * k, CARD[2] - 0.34 * (1 - k)); bottle.current.rotation.z = Math.PI * k }
    if (drop.current) { const d = (t - 0.7) / 0.45; drop.current.visible = d > 0 && d < 1; drop.current.position.set(CARD[0] - 0.22, CARD[1] + 0.1 + (1 - d * d) * 0.4, CARD[2]) }
  })
  return <group>
    <mesh ref={wet} position={[CARD[0], CARD[1] + 0.084, CARD[2]]} rotation-x={-Math.PI / 2}><planeGeometry args={[1, 0.088]} /><meshBasicMaterial color="#e9d9df" transparent opacity={0.75} /></mesh>
    <mesh position={[CARD[0] + T_X, CARD[1] + 0.087, CARD[2]]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.016, 0.086]} /><meshBasicMaterial ref={tl} color="#c2185b" transparent opacity={0} /></mesh>
    <mesh position={[CARD[0] + C_X, CARD[1] + 0.087, CARD[2]]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.016, 0.086]} /><meshBasicMaterial ref={cl} color="#c2185b" transparent opacity={0} /></mesh>
    <mesh ref={drop}><sphereGeometry args={[0.028, 12, 9]} /><meshPhysicalMaterial color="#d8eef5" roughness={0.05} transparent opacity={0.8} /></mesh>
    <group ref={bottle}>
      <mesh geometry={g.tip}><meshStandardMaterial color="#f1f3f2" roughness={0.5} /></mesh>
      <mesh position={[0, 0.13, 0]}><cylinderGeometry args={[0.09, 0.09, 0.2, 20]} /><meshStandardMaterial color="#cfe6ee" roughness={0.2} transparent opacity={0.7} /></mesh>
      <mesh geometry={g.bottle} renderOrder={5}><meshPhysicalMaterial color="#eef6f7" roughness={0.25} transparent opacity={0.45} depthWrite={false} /></mesh>
    </group>
  </group>
}

export default function LessonX() {
  const [k, setK] = useState<Key>('c0')
  const [ran, setRan] = useState(false)
  const [got, setGot] = useState<Key[]>([])
  const story = useStory()
  const T = useTasks('gewu:immune:x', TASKS)
  const herd = k === 'c0' || k === 'c50' || k === 'c80', o = herd ? OUT[k] : OUT.c0, cov = CASES[k].coverage ?? 0, t = story.now
  const total = herd ? o.waves.length * WAVE + 0.8 : 5.4
  const done = ran && !story.busy && t >= total - 1e-6
  useEffect(() => { if (done && !got.includes(k)) setGot([...got, k]) }, [done])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { T.check(id => got.includes(id as Key)) }, [got])   // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => { if (story.busy) return; story.jump(0); setRan(true); story.play(total) }
  const swap = (x: Key) => { setK(x); setRan(false); story.reset() }
  const resetAll = () => { setK('c0'); setRan(false); setGot([]); story.reset(); T.reset() }
  const task = T.current
  const sick = herd ? o.waves.reduce((s, ids, n) => s + (n === 0 || (ran && t >= n * WAVE) ? ids.length : 0), 0) : 0
  const res = strip(!!CASES[k].antigen)
  const { hint, next, want }: { hint: string; next: 'go' | 'k' | null; want?: Key } = (() => {
    if (story.busy) return { hint: herd ? `一代一代往下传：已经有 ${sick} 个人被传上…` : '样本顺着试纸条往前爬…', next: null }
    if (!task) return { hint: '接种的人够多，没接种的人也被保护；抗体只认一种抗原，可以拿来检测。', next: null }
    const need = task.id as Key
    if (k !== need) return { hint: ({ c0: '先把接种率换回 0%', c50: `没人接种，${OUT.c0.infected} 个人被传上。把接种率换成 50%`, c80: `接种一半，还是传上了 ${OUT.c50.infected} 个。把接种率换成 80%`, pos: `只传上 ${OUT.c80.infected} 个。换成“有病毒的样本”，看检测卡`, neg: '两条线，阳性。换成“没病毒的样本”' } as Record<Key, string>)[need], next: 'k', want: need }
    return { hint: ({ c0: `${PEOPLE} 个人偶，一个病人（红色），没有人接种。按“开始”，看能传给多少人`, c50: '一半的人接种了（绿色）。按“开始”', c80: `接种率 80%，过了门槛 ${pct(herdLine())}。按“开始”`, pos: '检测卡的检测线上固定着只认这种病毒的抗体。按“开始”，滴样本', neg: '换了一张新卡，样本里没有病毒。按“开始”' } as Record<Key, string>)[need], next: 'go' }
  })()
  const labels: Label[] = herd ? [
    { id: 'n', at: [BOARD[0], TOP_Y + 1.5, BOARD[2] - 3.9], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>被传上</small>{sick} 人</> },
    { id: 'v', at: [BOARD[0] - 3.9, TOP_Y + 0.8, BOARD[2] + 2.6], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>接种率</small>{pct(cov)}</> },
  ] : [
    { id: 'c', at: [CARD[0] + C_X, CARD[1] + CARD_TOP + 0.02, CARD[2] - 0.16], ax: 0.5, className: 'scene-tag -translate-y-full', children: 'C 质控线' },
    { id: 't', at: [CARD[0] + T_X - 0.02, CARD[1] + CARD_TOP + 0.02, CARD[2] + 0.2], ax: 0.5, className: 'scene-tag', children: 'T 检测线' },
    { id: 'w', at: [CARD[0] - 0.22, CARD[1] + CARD_TOP + 0.02, CARD[2] + 0.2], ax: 0.5, name: true, className: 'scene-name', children: '加样孔' },
    { id: 'r', at: [CARD[0] + 0.45, CARD[1] + 0.1, CARD[2]], ax: 0, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: done ? 1 : 0 }, children: res.result },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="x" narration={voiced(NARRATION['x'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={herd ? '人群模型' : '抗原检测卡'}
      stage={<Room at={herd ? 'herd' : 'strip'} labels={labels}>{herd ? <Crowd story={story} k={k} /> : <Strip key={k} story={story} antigen={!!CASES[k].antigen} />}</Room>}
      lesson={<LessonBlock no="拓展" title="群体免疫与检测" concept="接种的人够多，没接种的人也被保护" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">群体免疫</b>：一个病人在全是易感者的人群里平均能传给 R0 个人。人群里接种的比例是 p，他平均就只能传给 R0 × (1 − p) 个人。这个数小于 1，疫情就传不下去，所以门槛是 p ＞ 1 − 1/R0。这里的传染病 R0 取 {R0}，门槛是 {pct(herdLine())}。</p>
          <p className="mt-2"><b className="text-white">抗原检测</b>：抗体和抗原的结合是特异性的。检测卡的检测线（T）上固定着只认某种病毒抗原的抗体，样本里有这种抗原才会被抓住、显出颜色；质控线（C）不管有没有抗原都显色，说明这张卡是有效的。</p>
        </>} />}
      finale={T.finale && <Finale kicker="五种情况都做过了" title="接种保护的不只是自己；抗体的特异性还能用来检测" text={`R0 = ${R0} 时，没人接种传上 ${OUT.c0.infected} 人，接种一半传上 ${OUT.c50.infected} 人，接种 80%（过了门槛 ${pct(herdLine())}）只传上 ${OUT.c80.infected} 人。检测卡：有抗原两条线，没有抗原只有质控线。`} notes="人群模型是简化的：每个病人随机接触 4 个人，接种的人完全不会被传上。真实的传染病和疫苗没有这么理想。" />}
      panel={
        <Glass className="px-4 py-4">
          {herd ? <>
            <Big label={`${PEOPLE} 人里被传上的`} value={sick} unit="人" />
            <H>这一回</H>
            <div className="flex flex-col gap-1.5">
              <Row wide name="接种率 p" text={pct(cov)} />
              <Row wide name="R0 × (1 − p)" text={`${R0} × ${(1 - cov).toFixed(1)} = ${effective(cov).toFixed(1)}`} on={effective(cov) < 1} />
              <Row wide name="门槛 1 − 1/R0" text={pct(herdLine())} />
            </div>
            <H>三种接种率</H>
            <div className="flex flex-col gap-1.5">
              {(['c0', 'c50', 'c80'] as const).map(x => <Row key={x} wide name={`接种 ${pct(CASES[x].coverage!)}`} text={got.includes(x) ? `传上 ${OUT[x].infected} 人，没接种也没事的 ${OUT[x].spared} 人` : '—'} seen={got.includes(x)} on={k === x} />)}
            </div>
            <Legend items={[['#1fa892', '接种过'], ['#6e7c8c', '没接种'], ['#ef3b3b', '被传上']]} />
          </> : <>
            <Big label="检测结果" value={done ? res.result : '—'} />
            <H>检测卡上</H>
            <div className="flex flex-col gap-1.5">
              <Row wide name="C 质控线" text={ran && t > 4.4 ? '显色' : '—'} seen={ran && t > 4.4} />
              <Row wide name="T 检测线" text={ran && t > 4.4 ? (res.T ? '显色' : '不显色') : '—'} seen={ran && t > 4.4} on={ran && t > 4.4 && res.T} />
            </div>
            <H>两份样本</H>
            <div className="flex flex-col gap-1.5">
              <Row wide name="有病毒" text={got.includes('pos') ? '两条线：阳性' : '—'} seen={got.includes('pos')} />
              <Row wide name="没有病毒" text={got.includes('neg') ? '只有质控线：阴性' : '—'} seen={got.includes('neg')} />
            </div>
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'go'} onClick={start} disabled={story.busy}>开始</LabButton>
      </>}
      extras={
        <Control label="试哪一种情况">
          <Segmented label="试哪一种情况" pulse={next === 'k'} want={want ?? null} value={k} disabled={story.busy} onChange={x => swap(x as Key)} options={KEYS.map(x => ({ value: x, label: CASES[x].label }))} />
        </Control>
      }
    />
  )
}
