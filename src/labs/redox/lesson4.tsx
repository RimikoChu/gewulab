// 氧化还原反应 · 第 4 课 谁的氧化性强：化验室试管架。白色背板前一排五支试管（A–E），左边两只滴瓶（氯水、硫氰化钾溶液），
// 一只表面皿上放着铜片、铁钉和铁粉；试管架前一条横轴，四张粒子牌按做出来的结果滑到位，排出 Cl₂ > Fe³⁺ > Cu²⁺ > Fe²⁺。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useMemo, useState } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { Rod, useTasks, type Label } from '@/lab-kit'
import { CopperStrip, DropBottle, Dropper, Glove, Nail, Spatula, TestTube, TubeRack, Tweezers, WatchGlass, rackSlot } from './gear'
import { Powder } from './fx'
import { LESSONS, goLesson } from './lessons'
import { canvas, richCenter, sansF, serifF, tex } from './mats'
import { ease, liftPath, mixHex, seg, useRun, SOL } from './parts'
import { COUPLE, PNAME, SP, TUBES, knownBelow, rank, tubePair, willReact, type Particle, type Tube } from './physics'
import { BZ, ST, Place } from './world'
import { TOP, u, type V3 } from './units'

const LIST: Tube[] = ['A', 'B', 'C', 'D', 'E']
const TASKS: Task[] = [
  { id: 'A', text: '做 A 管：氯化亚铁溶液加氯水，记下谁强', note: '浅绿变棕黄，滴硫氰化钾溶液变红：氧化性 Cl₂ > Fe³⁺' },
  { id: 'BC', text: '做 B 管和 C 管，各记下一句', note: '氧化性 Fe³⁺ > Cu²⁺，Cu²⁺ > Fe²⁺' },
  { id: 'D', text: '做 D 管：铜片放进氯化亚铁溶液', note: '没有变化：Fe²⁺ 的氧化性比 Cu²⁺ 弱，不能把铜氧化' },
  { id: 'rank', text: '排出四种粒子氧化性的顺序', note: '氧化性 Cl₂ > Fe³⁺ > Cu²⁺ > Fe²⁺' },
  { id: 'E', text: '用顺序预测 E 管（氯化铁溶液加铁粉），再做一次验证', note: '预测能反应；棕黄褪成浅绿，和预测一致' },
]
const X0 = ST.l4, Y = TOP, Z = BZ + 0.9
const RACK: V3 = [X0 + u(0.03), Y, Z]
const tubeAt = (i: number): V3 => { const s = rackSlot(i, 5, 0.045); return [RACK[0] + s[0], Y + s[1], RACK[2] + s[2]] }
const CL_AT: V3 = [X0 - u(0.21), Y, Z + u(0.02)], KSCN_AT: V3 = [X0 - u(0.27), Y, Z + u(0.07)]
const DISH: V3 = [X0 + u(0.25), Y, Z + u(0.08)]
const AXIS = { x: X0 + u(0.03), y: Y, z: Z + u(0.15), half: u(0.17) }

/** 每支试管里溶液的颜色：做之前、做之后 */
const LOOK0: Record<Tube, string> = { A: SOL.fe2, B: SOL.fe3, C: SOL.cuso4, D: SOL.fe2, E: SOL.fe3 }
const LOOK1: Record<Tube, string> = { A: SOL.scn, B: '#7aa86a', C: '#5f9fc8', D: SOL.fe2, E: SOL.fe2 }
const tubeLook = (t: Tube, k: number) => {
  if (t === 'A') { const a = Math.min(1, k * 2), b = Math.max(0, k * 2 - 1); return { color: b > 0 ? mixHex(SOL.fe3, SOL.scn, b) : mixHex(SOL.fe2, SOL.fe3, a), opacity: 0.55 + 0.25 * b } }
  return { color: mixHex(LOOK0[t], LOOK1[t], k), opacity: t === 'C' ? 0.6 - k * 0.1 : 0.55 }
}
/** 横轴上的粒子牌：上面是氧化剂，下面一行小字是它被还原以后的样子 */
const cardCache = new Map<string, THREE.CanvasTexture>()
function particleTex(p: Particle, hot = false) {
  const k = p + hot, hit = cardCache.get(k); if (hit) return hit
  const W = 256, H = 200, { c, g } = canvas(W, H)
  g.fillStyle = hot ? '#fff3c4' : '#fbfaf6'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#2a6f9e'; g.fillRect(0, 0, W, 10)
  g.textBaseline = 'alphabetic'; richCenter(g, PNAME[p], W / 2, 108, 86, serifF, '#1e2a33')
  g.fillStyle = '#d8d5cc'; g.fillRect(24, 132, W - 48, 3)
  richCenter(g, SP[COUPLE[p]].f, W / 2, 182, 46, serifF, '#6a6d72')
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; cardCache.set(k, t)
  return t
}
/** 横轴：一条白色亚克力尺，左端写“强”，右端写“弱”，中间一个箭头 */
let axisT: THREE.CanvasTexture | null = null
function axisTex() {
  if (axisT) return axisT
  const W = 1024, H = 128, { c, g } = canvas(W, H)
  g.fillStyle = '#f3f2ed'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#2a2b2d'; g.font = sansF(44); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('氧化性 强', 20, 66)
  g.textAlign = 'right'; g.fillText('弱', W - 20, 66)
  g.strokeStyle = '#c0392b'; g.lineWidth = 6; g.beginPath(); g.moveTo(250, 66); g.lineTo(W - 90, 66); g.stroke()
  g.fillStyle = '#c0392b'; g.beginPath(); g.moveTo(W - 74, 66); g.lineTo(W - 104, 50); g.lineTo(W - 104, 82); g.fill()
  axisT = tex(c); axisT.wrapS = axisT.wrapT = THREE.ClampToEdgeWrapping
  return axisT
}
const ORDER0: Particle[] = ['Fe2+', 'Cu2+', 'Cl2', 'Fe3+']

export default function Lesson4() {
  const [tube, setTube] = useState<Tube>('A')
  const [done, setDone] = useState<Record<Tube, boolean>>({ A: false, B: false, C: false, D: false, E: false })
  const [rec, setRec] = useState<Tube[]>([])
  const [ranked, setRanked] = useState(false)
  const T = useTasks('gewu:redox:4', TASKS)
  const work = useRun(tube === 'A' ? 6.0 : 4.6, () => setDone(d => ({ ...d, [tube]: true })))
  const record = () => {
    const r = [...rec, tube]; setRec(r)
    T.check(id => (id === 'A' && r.includes('A')) || (id === 'BC' && r.includes('B') && r.includes('C')) || (id === 'D' && r.includes('D')) || (id === 'E' && r.includes('E')))
  }
  const sort = () => { setRanked(true); T.check(id => id === 'rank') }
  const resetAll = () => { work.snap(0); setTube('A'); setDone({ A: false, B: false, C: false, D: false, E: false }); setRec([]); setRanked(false); T.reset() }

  const pairs = useMemo(() => rec.filter(t => t !== 'E').map(tubePair), [rec])
  const order = rank(pairs).order
  const task = T.current
  const want: Tube | null = !task ? null : task.id === 'A' ? 'A' : task.id === 'BC' ? (rec.includes('B') ? 'C' : 'B') : task.id === 'D' ? 'D' : task.id === 'E' ? 'E' : null
  const { hint, next }: { hint: string; next: 'do' | 'rec' | 'rank' | 'tube' | null } = !task ? { hint: '能发生的反应里，氧化剂的氧化性比氧化产物强。排好顺序，就能预测别的反应能不能发生。', next: null }
    : work.busy ? { hint: tube === 'A' ? '往 A 管里滴氯水，再滴硫氰化钾溶液…' : tube === 'E' ? '往 E 管里加一小勺铁粉…' : `往 ${tube} 管里放${tube === 'C' ? '铁钉' : '铜片'}…`, next: null }
    : task.id === 'rank' ? { hint: '四支试管都做了。排出氧化性的顺序', next: 'rank' }
    : want && tube !== want ? { hint: want === 'E' ? '用排好的顺序预测：氯化铁溶液加铁粉能不能反应？选 E 管' : `选 ${want} 管`, next: 'tube' }
    : !done[tube] ? { hint: tube === 'E' ? '预测能反应。做 E 管验证' : `做 ${tube} 管：${TUBES[tube].what}`, next: 'do' }
    : { hint: `${tube} 管：${TUBES[tube].see}。记下结果`, next: 'rec' }

  // 动画：手拿着东西从放的地方提起来，移到试管口上方，放下去
  const wt = work.t, i = LIST.indexOf(tube), top = tubeAt(i)
  const mouth: V3 = [top[0], top[1] + u(0.165), top[2]]
  const k = done[tube] ? 1 : work.busy ? seg(wt, tube === 'A' ? 1.2 : 1.6, work.busy ? (tube === 'A' ? 5.6 : 4.4) : 1) : 0
  const kOf = (t: Tube) => t === tube && work.busy ? k : done[t] ? 1 : 0
  const fromAt: V3 = tube === 'A' ? (wt < 3 ? [CL_AT[0], Y + u(0.1), CL_AT[2]] : [KSCN_AT[0], Y + u(0.1), KSCN_AT[2]]) : DISH
  const local = tube === 'A' ? (wt < 3 ? wt : wt - 3) : wt, go = ease(seg(local, 0, 1.0)) - ease(seg(local, 1.9, 2.8))
  const handAt: V3 = liftPath([fromAt[0], fromAt[1] + u(0.02), fromAt[2]], [mouth[0], mouth[1] + u(0.02), mouth[2]], mouth[1] + u(0.06), go)
  const holding = work.busy && local < 2.9 && !(tube !== 'A' && local > 1.2)

  // 横轴上的牌：已知比几种强的排在前面；排定以前，分不出先后的两张中间是问号
  const below = knownBelow(pairs)
  const shown = ranked && order ? order : [...ORDER0].sort((a, b) => below[b] - below[a])
  const slotX = (j: number) => AXIS.x - AXIS.half + u(0.04) + j * (2 * AXIS.half - u(0.08)) / 3
  const predict = tube === 'E' && ranked && order ? willReact(order, 'Fe3+', 'Fe') : null

  const labels: Label[] = [
    ...LIST.map((t, j) => {
      const r = rec.includes(t), p = t !== 'E' ? (r ? tubePair(t) : null) : null
      return { id: `t${t}`, at: [tubeAt(j)[0], tubeAt(j)[1] + u(0.2), tubeAt(j)[2]] as V3, ax: 0.5, className: `scene-tag -translate-y-full ${t === tube ? 'key' : ''}`, children: r ? (t === 'D' ? <>{t}<small className="ml-1.5">不反应</small>Cu²⁺ &gt; Fe²⁺</> : t === 'E' ? <>{t}<small className="ml-1.5">能反应</small>Fe³⁺ &gt; Fe²⁺</> : <>{t}<small className="ml-1.5">氧化性</small>{PNAME[p![0]]} &gt; {PNAME[p![1]]}</>) : t }
    }),
    ...(shown.slice(0, 3).flatMap((p, j) => below[p] === below[shown[j + 1]] && !(ranked && order) ? [{ id: `q${j}`, at: [(slotX(j) + slotX(j + 1)) / 2, AXIS.y + u(0.045), AXIS.z] as V3, ax: 0.5, className: 'scene-tag -translate-y-1/2', children: '?' }] : [])),
    ...(predict !== null ? [{ id: 'pr', at: [(slotX(1) + slotX(3)) / 2, AXIS.y + u(0.1), AXIS.z] as V3, ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>预测</small>Fe³⁺ 能氧化 Fe</> }] : []),
    { id: 'n1', at: [CL_AT[0], Y + u(0.12), CL_AT[2]], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '氯水' },
    { id: 'n2', at: [KSCN_AT[0] - u(0.03), Y + u(0.04), KSCN_AT[2]], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '硫氰化钾溶液' },
    { id: 'n3', at: [DISH[0], Y + u(0.004), DISH[2] + u(0.05)], ax: 0.5, name: true, className: 'scene-name', children: '铜片、铁钉、铁粉' },
  ]

  return (
    <LabShell title="氧化还原反应" lessons={LESSONS} current="4" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['4'], VOICE)} actionsLabel="试管"
      stage={<Place at="l4" labels={labels}>
        {/* 白色背板 */}
        <mesh position={[RACK[0], Y + u(0.16), Z - u(0.06)]} castShadow receiveShadow><boxGeometry args={[u(0.5), u(0.32), u(0.006)]} /><meshPhysicalMaterial color="#f7f7f4" roughness={0.25} clearcoat={0.6} /></mesh>
        {[-1, 1].map(s => <mesh key={s} position={[RACK[0] + s * u(0.22), Y + u(0.01), Z - u(0.06)]}><boxGeometry args={[u(0.03), u(0.02), u(0.06)]} /><meshStandardMaterial color="#cfd2d0" roughness={0.4} /></mesh>)}
        <group position={RACK}><TubeRack n={5} gap={0.045} /></group>
        {LIST.map((t, j) => {
          const kk = kOf(t), p = tubeAt(j), solid = (t === tube && work.busy && wt > 1.4 && t !== 'A') || done[t]
          return <group key={t} position={p} onClick={e => { e.stopPropagation(); if (!work.busy) setTube(t) }}>
            <TestTube fill={0.3} look={tubeLook(t, kk)}>
              {solid && (t === 'B' || t === 'D') && <group position={[u(0.003), u(0.006), 0]} rotation-z={0.12}><CopperStrip w={0.008} h={0.06} thin={t === 'B' ? kk * 0.8 : 0} /></group>}
              {solid && t === 'C' && <group position={[u(0.002), u(0.004), 0]} rotation-z={0.1}><Nail len={0.07} copper={kk * 0.9} /></group>}
              {solid && t === 'E' && <group position-y={u(0.003)}><Powder r={u(0.006)} h={u(0.003)} n={50} sizeK={0.12} color={kk > 0.9 ? '#4a4c4f' : '#3b3d40'} seed={9} /></group>}
            </TestTube>
          </group>
        })}
        {/* 滴瓶、表面皿上的铜片铁钉铁粉 */}
        <group position={CL_AT}><DropBottle label="氯水" band="#8fae2a" look={{ color: '#d9e08a', opacity: 0.5 }} brown dropper={!(work.busy && tube === 'A' && wt < 3)} /></group>
        <group position={KSCN_AT}><DropBottle label="KSCN" band="#b3262a" look={{ color: '#e8eef0', opacity: 0.3, vivid: false }} dropper={!(work.busy && tube === 'A' && wt >= 3)} /></group>
        <group position={DISH}><WatchGlass r={0.045}>
          <group position={[-u(0.015), u(0.006), u(0.008)]} rotation={[Math.PI / 2 - 0.05, 0, 0.4]}><CopperStrip w={0.008} h={0.05} /></group>
          <group position={[u(0.01), u(0.006), -u(0.01)]} rotation={[Math.PI / 2 - 0.05, 0, -0.3]}><Nail len={0.06} /></group>
          <group position={[u(0.02), u(0.004), u(0.015)]}><Powder r={u(0.008)} h={u(0.004)} n={60} sizeK={0.12} /></group>
        </WatchGlass></group>
        {/* 手和手里的东西 */}
        {holding && <group position={handAt}>
          {tube === 'A' ? <Dropper fill={0.4} look={wt < 3 ? { color: '#d9e08a', opacity: 0.6 } : { color: '#e8eef0', opacity: 0.4, vivid: false }} />
            : tube === 'E' ? <group position-y={u(0.005)}><Spatula full /></group>
            : <group><Tweezers /><group position-y={-u(0.045)}>{tube === 'C' ? <Nail len={0.06} /> : <CopperStrip w={0.008} h={0.05} />}</group></group>}
          <group position={[0, u(0.1), 0]} rotation={[0.25, 0.3, 0.1]}><Glove s={u(0.0048)} /></group>
        </group>}
        {/* 横轴和粒子牌 */}
        <mesh position={[AXIS.x, AXIS.y + u(0.003), AXIS.z + u(0.02)]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[AXIS.half * 2, u(0.03)]} /><meshStandardMaterial map={axisTex()} roughness={0.4} /></mesh>
        {ORDER0.map(p => <ParticleCard key={p} p={p} x={slotX(shown.indexOf(p))} hot={predict !== null && (p === 'Fe3+' || p === 'Fe2+')} />)}
        {predict !== null && <Rod from={[slotX(shown.indexOf('Fe3+')), AXIS.y + u(0.06), AXIS.z + u(0.004)]} to={[slotX(shown.indexOf('Fe2+')), AXIS.y + u(0.025), AXIS.z + u(0.004)]} r={u(0.0012)}><meshBasicMaterial color="#ffb400" toneMapped={false} /></Rod>}
      </Place>}
      lesson={<LessonBlock no="4" title="谁的氧化性强" concept="强的氧化剂，生成弱的氧化剂" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>在一个能发生的氧化还原反应里：氧化性，氧化剂 &gt; 氧化产物；还原性，还原剂 &gt; 还原产物。做几个反应，把结论连起来，就能排出顺序；再用顺序判断别的反应能不能发生。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>A：2Fe²⁺ + Cl₂ = 2Fe³⁺ + 2Cl⁻，Fe³⁺ 遇硫氰化钾溶液显红色</li>
            <li>B：2Fe³⁺ + Cu = 2Fe²⁺ + Cu²⁺</li>
            <li>C：Cu²⁺ + Fe = Fe²⁺ + Cu</li>
            <li>排好的顺序：氧化性 Cl₂ &gt; Fe³⁺ &gt; Cu²⁺ &gt; Fe²⁺，还原性 Fe &gt; Cu &gt; Fe²⁺ &gt; Cl⁻</li>
            <li>强氧化剂 + 强还原剂 → 弱还原剂 + 弱氧化剂</li>
          </ul>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[17px] leading-snug font-bold">能发生的反应里，氧化剂的氧化性比氧化产物强</p>
        <p className="mt-1 text-[14px] leading-relaxed text-white/70">排出氧化性 Cl₂ &gt; Fe³⁺ &gt; Cu²⁺ &gt; Fe²⁺，用它预测氯化铁溶液加铁粉能反应，做出来果然如此。</p>
      </div>}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-[13px] text-white/60">{tube} 管 · {TUBES[tube].what}</div>
          <p className="mt-1 text-[16px] leading-relaxed">{done[tube] ? TUBES[tube].see : '还没做'}</p>
          {TUBES[tube].r && done[tube] && <p className="mt-1 text-[14px] text-white/70">{eqText(tube)}</p>}
          <h2 className="mt-4 text-[12.5px] text-white/55">记下的结论</h2>
          <div className="mt-1.5 flex flex-col gap-1.5">
            {rec.length ? rec.map(t => <div key={t} className="flex items-center gap-3 rounded-lg bg-white/8 px-3 py-2 text-[15px]"><span className="font-semibold">{t}</span><span>{t === 'D' ? '不反应：Fe²⁺ 不能把铜氧化' : t === 'E' ? '能反应，和预测一致' : `氧化性 ${PNAME[tubePair(t)[0]]} > ${PNAME[tubePair(t)[1]]}`}</span></div>) : <div className="rounded-lg bg-white/8 px-3 py-2 text-[14px] text-white/55">还没有</div>}
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">顺序</h2>
          <p className="mt-1 text-[16px] font-semibold">{ranked && order ? `氧化性 ${order.map(p => PNAME[p]).join(' > ')}` : '还没排出来'}</p>
          {ranked && order && <p className="mt-0.5 text-[14px] text-white/70">还原性 {[...order].reverse().map(p => SP[COUPLE[p]].f).join(' > ')}</p>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'do'} pulse={next === 'do'} onClick={() => work.run()} disabled={work.busy || done[tube] || (tube === 'E' && !ranked)}>做这一支</LabButton>
        <LabButton primary={next === 'rec'} pulse={next === 'rec'} onClick={record} disabled={work.busy || !done[tube] || rec.includes(tube)}>记下谁强</LabButton>
        <LabButton primary={next === 'rank'} pulse={next === 'rank'} onClick={sort} disabled={work.busy || ranked || !(['A', 'B', 'C', 'D'] as Tube[]).every(t => rec.includes(t))}>排顺序</LabButton>
      </>}
      extras={
        <Control label="试管">
          <Segmented label="试管" pulse={next === 'tube'} want={want} value={tube} disabled={work.busy} onChange={v => setTube(v as Tube)} options={LIST.map(t => ({ value: t, label: t }))} />
        </Control>
      }
    />
  )
}

function eqText(t: Tube) {
  const r = TUBES[t].r!, side = (s: typeof r.left) => s.map(([c, k]) => `${c > 1 ? c : ''}${SP[k].f}`).join(' + ')
  return `${side(r.left)} = ${side(r.right)}`
}
/** 一张立着的粒子牌：白色亚克力，下面一个小底座；x 变化时慢慢滑过去 */
function ParticleCard({ p, x, hot }: { p: Particle; x: number; hot: boolean }) {
  const [cur] = useState(() => ({ x }))
  const ref = useMemo(() => ({ g: null as THREE.Group | null }), [])
  useFrameSlide(ref, cur, x)
  return <group ref={g => { ref.g = g }} position={[cur.x, AXIS.y, AXIS.z]}>
    <mesh position={[0, u(0.003), 0]} castShadow><boxGeometry args={[u(0.06), u(0.006), u(0.02)]} /><meshStandardMaterial color="#2a2d30" roughness={0.5} /></mesh>
    <mesh position={[0, u(0.03), 0]} rotation-x={-0.12} castShadow><boxGeometry args={[u(0.062), u(0.048), u(0.003)]} /><meshStandardMaterial color="#f4f3ee" roughness={0.4} /></mesh>
    <mesh position={[0, u(0.03), u(0.0017)]} rotation-x={-0.12}><planeGeometry args={[u(0.06), u(0.046)]} /><meshStandardMaterial map={particleTex(p, hot)} roughness={0.5} /></mesh>
  </group>
}
function useFrameSlide(ref: { g: THREE.Group | null }, cur: { x: number }, x: number) {
  useFrame((_, d) => { cur.x += (x - cur.x) * (1 - Math.exp(-Math.min(d, 1 / 30) / 0.25)); if (ref.g) ref.g.position.x = cur.x })
}
