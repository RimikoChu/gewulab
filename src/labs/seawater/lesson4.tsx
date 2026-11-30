// 海水里的化学 · 第 4 课 氯气。化验楼的通风橱里，一套制氯气的装置从左排到右：铁架台上的圆底烧瓶（垫石棉网，下面酒精灯，
// 瓶口插着分液漏斗）→ 饱和食盐水洗气瓶 → 浓硫酸洗气瓶 → 集气瓶（长导管伸到瓶底）→ 盛氢氧化钠溶液的烧杯。
// 制一瓶氯气，再把钠、铁丝、铜丝、点燃的氢气分别送进一瓶新的氯气里（通风橱右边，深色背板前）。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useState } from 'react'
import * as THREE from 'three'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { Metal, useTasks, type Label } from '@/lab-kit'
import { Beaker, GasFill, GasJar, GlassPlate, GlassTube, GripV, Hose, JAR, Lamp, RB, RoundFlask, SepFunnel, Stand, Stopper, TinyBubbles, TubeGas, WASH, WashJar } from './gear'
import { Flame, Puffs, type PuffOpt } from './fx'
import { BZ, HOOD, TOP } from './layout'
import { LESSONS, goLesson } from './lessons'
import { ease, seg, useRun, type V3 } from './parts'
import { MM, chlorineFromMnO2, fix, gasDensity, sig3 } from './physics'
import { Ask, Row } from './ui'
import { Place } from './world'

const X = HOOD.x, Y = TOP, Z = BZ + 0.24
const CL = '#c3d23c'
const P = { flask: [X - 0.56, Y, Z] as V3, w1: [X - 0.3, Y, Z] as V3, w2: [X - 0.12, Y, Z] as V3, jar: [X + 0.06, Y, Z] as V3, beak: [X + 0.25, Y, Z] as V3, rx: [X + 0.62, Y, Z] as V3 }
const FLASK_Y = 0.13      // 烧瓶底离台面的高度（架在铁圈和石棉网上）
const R = chlorineFromMnO2(8.7), D = gasDensity(MM.Cl2)
type Sub = 'na' | 'fe' | 'cu' | 'h2'
const SUB: Record<Sub, { name: string; eq: string; seen: string }> = {
  na: { name: '钠', eq: '2Na + Cl₂ =(△) 2NaCl', seen: '黄色火焰，大量白烟' },
  fe: { name: '铁丝', eq: '2Fe + 3Cl₂ =(△) 2FeCl₃', seen: '剧烈燃烧，棕褐色的烟' },
  cu: { name: '铜丝', eq: 'Cu + Cl₂ =(△) CuCl₂', seen: '剧烈燃烧，棕黄色的烟' },
  h2: { name: '氢气', eq: 'H₂ + Cl₂ =(点燃) 2HCl', seen: '安静燃烧，苍白色火焰，瓶口白雾' },
}
const SUBS: Sub[] = ['na', 'fe', 'cu', 'h2']
const TASKS: Task[] = [
  { id: 'route', text: '点燃酒精灯，看氯气依次走过五处', note: '发生 → 饱和食盐水除氯化氢 → 浓硫酸干燥 → 向上排空气法收集 → 氢氧化钠溶液吸收尾气' },
  { id: 'collect', text: '收集一瓶：导管为什么伸到瓶底', note: '氯气的密度是空气的 2.45 倍，沉在瓶底，把空气从上面赶出去' },
  { id: 'yield', text: '算一算：8.7 g 二氧化锰最多得到多少氯气', note: '0.100 mol MnO₂ → 0.100 mol Cl₂，标准状况下最多 2.24 L' },
  { id: 'react', text: '把钠、铁丝、铜丝、氢气分别送进氯气', note: '氯气很活泼，和金属化合时把金属氧化到高价' },
  { id: 'ask', text: '回答：铁和氯气生成 FeCl₃ 还是 FeCl₂', note: 'FeCl₃：氯气把铁氧化到 +3 价' },
]
/** 气体走的路线：烧瓶颈 → 洗气瓶 1 → 洗气瓶 2 → 集气瓶底 → 集气瓶出口 → 烧杯 */
const TOPY = Y + 0.33
const ROUTE: V3[][] = [
  [[P.flask[0] + 0.008, Y + FLASK_Y + RB.top + 0.01, Z], [P.flask[0] + 0.008, TOPY, Z], [P.w1[0] - 0.01, TOPY, Z], [P.w1[0] - 0.01, Y + 0.012, Z]],
  [[P.w1[0] + 0.01, Y + WASH.h - 0.03, Z], [P.w1[0] + 0.01, TOPY - 0.03, Z], [P.w2[0] - 0.01, TOPY - 0.03, Z], [P.w2[0] - 0.01, Y + 0.012, Z]],
  [[P.w2[0] + 0.01, Y + WASH.h - 0.03, Z], [P.w2[0] + 0.01, TOPY - 0.06, Z], [P.jar[0] - 0.008, TOPY - 0.06, Z], [P.jar[0] - 0.008, Y + 0.012, Z]],
  [[P.jar[0] + 0.012, Y + JAR.h - 0.02, Z], [P.jar[0] + 0.012, TOPY - 0.09, Z], [P.beak[0], TOPY - 0.09, Z], [P.beak[0], Y + 0.03, Z]],
]

/** 燃烧匙：一根长柄，头上一只小勺。原点在勺心 */
function Spoon() {
  return <group>
    <mesh scale={[1, 0.45, 1]}><sphereGeometry args={[0.007, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><Metal kind="steel" /></mesh>
    <mesh position-y={0.1}><cylinderGeometry args={[0.0015, 0.0015, 0.2, 8]} /><Metal kind="steel" /></mesh>
    <mesh position-y={0.17} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.014, 0.014, 0.002, 20]} /><Metal kind="steel" /></mesh>
  </group>
}
/** 一段金属丝：头上绕成螺旋；glow 烧红的程度 */
function Wire({ kind, glow }: { kind: 'fe' | 'cu'; glow: number }) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 30 }, (_, i) => new THREE.Vector3(Math.cos(i * 0.9) * 0.006, i * 0.0016, Math.sin(i * 0.9) * 0.006))), 60, 0.0009, 6)
  const hot = new THREE.Color(kind === 'fe' ? '#ff6a1e' : '#ff8a3c')
  return <group>
    <mesh geometry={g}><meshStandardMaterial color={kind === 'fe' ? '#6a6c70' : '#c87a4a'} metalness={0.8} roughness={0.35} emissive={hot} emissiveIntensity={glow * 2.2} /></mesh>
    <mesh position-y={0.12}><cylinderGeometry args={[0.0009, 0.0009, 0.2, 6]} /><meshStandardMaterial color={kind === 'fe' ? '#6a6c70' : '#c87a4a'} metalness={0.8} roughness={0.35} /></mesh>
  </group>
}
const SMOKE: Record<Exclude<Sub, 'h2'>, PuffOpt> = {
  na: { rate: 26, life: 2.6, size: [0.01, 0.06], speed: 0.03, spread: 0.6, color: '#f4f3ee', opacity: 0.65, accel: [0, 0.02, 0], drag: 0.8, jitter: 0.005 },
  fe: { rate: 22, life: 2.6, size: [0.01, 0.05], speed: 0.03, spread: 0.6, color: '#7a4a24', opacity: 0.6, accel: [0, 0.02, 0], drag: 0.8, jitter: 0.005 },
  cu: { rate: 22, life: 2.6, size: [0.01, 0.05], speed: 0.03, spread: 0.6, color: '#a8802e', opacity: 0.6, accel: [0, 0.02, 0], drag: 0.8, jitter: 0.005 },
}

export default function Lesson4() {
  const [sash, setSash] = useState(0)
  const [lowering, setLowering] = useState(false)
  const [made, setMade] = useState(false)
  const [full, setFull] = useState(false)
  const [sub, setSub] = useState<Sub>('na')
  const [done, setDone] = useState<Sub[]>([])
  const [peek, setPeek] = useState<string | null>(null)
  const T = useTasks('gewu:seawater:4', TASKS)
  const heat = useRun(7.5, () => { setMade(true); T.check(id => id === 'route') })
  const coll = useRun(5.0, () => { setFull(true); T.check(id => id === 'collect') })
  const burn = useRun(5.0, () => { const n = done.includes(sub) ? done : [...done, sub]; setDone(n); if (SUBS.every(k => n.includes(k))) T.check(id => id === 'react') })
  const busy = heat.busy || coll.busy || burn.busy
  const resetAll = () => { heat.snap(0); coll.snap(0); burn.snap(0); setSash(0); setMade(false); setFull(false); setSub('na'); setDone([]); setPeek(null); T.reset() }
  const startHeat = () => { setLowering(sash < 0.5); setSash(1); heat.run() }

  const task = T.current
  const wantSub: Sub = SUBS.find(k => !done.includes(k)) ?? 'h2'
  const { hint, next }: { hint: string; next: 'heat' | 'coll' | 'burn' | 'sub' | 'ask' | null } = (() => {
    if (!task) return { hint: '氯气是黄绿色的有毒气体，比空气重，能和大多数金属化合。', next: null }
    if (heat.busy) return heat.k < 0.12 && lowering ? { hint: '先把通风橱的视窗拉下来…', next: null } : { hint: '黄绿色的气体依次走过饱和食盐水、浓硫酸，进入集气瓶…', next: null }
    if (coll.busy) return { hint: '氯气沉到瓶底，从下往上把瓶子染成黄绿色…', next: null }
    if (burn.busy) return { hint: `把${SUB[sub].name}送进氯气…`, next: null }
    if (task.id === 'route') return { hint: '点燃酒精灯制氯气', next: 'heat' }
    if (task.id === 'collect') return { hint: '收集一瓶氯气', next: 'coll' }
    if (task.id === 'yield') return { hint: '算一算：8.7 g 二氧化锰最多得到多少氯气', next: 'ask' }
    if (task.id === 'react') return sub !== wantSub ? { hint: `选“${SUB[wantSub].name}”`, next: 'sub' } : { hint: `把${SUB[sub].name}送进氯气`, next: 'burn' }
    return { hint: '回答：铁和氯气生成 FeCl₃ 还是 FeCl₂', next: 'ask' }
  })()

  // 制气：酒精灯点着，烧瓶里出现黄绿色，沿导管一段段推进
  const hk = heat.busy ? heat.k : made ? 1 : 0
  const flow = heat.busy ? seg(hk, 0.15, 0.95) : made ? 1 : 0
  const segK = (i: number) => seg(flow, i / 4, (i + 1) / 4)
  const lamp = heat.busy ? seg(hk, 0.08, 0.14) : made ? 1 : 0
  const ck = coll.busy ? coll.k : full ? 1 : 0
  const jarFill = Math.max(segK(2) >= 1 ? 0.2 : 0, ck) * (JAR.h - 0.01)
  // 反应：一瓶新的氯气放在深色背板前，送进去的东西从上面伸进瓶里
  const bk = burn.busy ? burn.k : 0
  const into = ease(seg(bk, 0.05, 0.25)) * (1 - ease(seg(bk, 0.88, 1)))
  const fire = burn.busy ? seg(bk, 0.22, 0.3) * (1 - seg(bk, 0.82, 0.9)) : 0
  const rxGas = burn.busy ? 1 - 0.75 * seg(bk, 0.3, 0.85) : 1
  const holder: V3 = [P.rx[0], Y + JAR.h + 0.12 - into * 0.09, P.rx[2]]
  const inside: V3 = [P.rx[0], Y + 0.075, P.rx[2]]
  const reacting = task?.id === 'react' || burn.busy || (T.done.react && task?.id === 'ask')
  const labelsBottle = (id: string, at: V3, name: string, what: string): Label => ({ id, at, ax: 0.5, className: `scene-tag ${peek === id ? 'key' : ''}`, children: peek === id ? <><small>{name}</small>{what}</> : name })
  const labels: Label[] = reacting ? [
    { id: 'rx', at: [P.rx[0] + 0.05, Y + 0.09, P.rx[2]], ax: 0, className: 'scene-tag key -translate-y-1/2', children: <><small>{SUB[sub].name}</small>{burn.busy && bk > 0.3 ? SUB[sub].seen : '一瓶新的氯气'}</> },
  ] : [
    labelsBottle('f', [P.flask[0], Y + 0.005, Z + 0.07], '发生', 'MnO₂ 和浓盐酸共热'),
    labelsBottle('w1', [P.w1[0], Y + 0.005, Z + 0.06], '除氯化氢', '饱和食盐水'),
    labelsBottle('w2', [P.w2[0], Y + 0.005, Z + 0.06], '干燥', '浓硫酸'),
    labelsBottle('j', [P.jar[0], Y + 0.005, Z + 0.06], '收集', '向上排空气法'),
    labelsBottle('b', [P.beak[0], Y + 0.005, Z + 0.06], '吸收尾气', '氢氧化钠溶液'),
    ...(coll.busy || full ? [{ id: 'den', at: [P.jar[0] + 0.04, Y + 0.12, Z] as V3, ax: 0, className: 'scene-tag key -translate-y-1/2', children: <><small>比空气重</small>{fix(D.vsAir, 2)} 倍</> }] : []),
  ]
  return (
    <LabShell title="海水里的化学" lessons={LESSONS} current="4" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['4'], VOICE)} actionsLabel="氯气"
      stage={<Place at={reacting ? 'l4r' : 'l4'} labels={labels} sash={sash}>
        {/* 点通风橱的视窗：拉下或推上 */}
        <mesh position={[X, Y + 0.95, BZ + HOOD.d - 0.4]} onClick={e => { e.stopPropagation(); if (!busy) setSash(v => v > 0.5 ? 0 : 1) }} visible={false}><planeGeometry args={[HOOD.w - 0.2, 0.5]} /></mesh>
        {/* 发生装置 */}
        <group position={P.flask}>
          <Stand rodH={0.62} rodZ={-0.09} rings={[{ y: FLASK_Y - 0.004, r: 0.045 }]} clamps={[{ y: FLASK_Y + RB.top - 0.03, open: 0.013 }]} />
          <mesh position-y={FLASK_Y - 0.001} castShadow><boxGeometry args={[0.11, 0.003, 0.11]} /><meshStandardMaterial color="#d9d6cc" roughness={0.95} /></mesh>
          <Lamp lit={lamp} />
          <group position-y={FLASK_Y}><RoundFlask fill={0.32} color="#3a3430" gas={flow > 0 ? Math.min(1, flow * 3) : 0} /></group>
          <group position-y={FLASK_Y + RB.top - 0.012}><Stopper r0={0.011} r1={0.0145} h={0.02} /></group>
          <group position={[-0.008, FLASK_Y + RB.top - 0.06, 0]}><SepFunnel level={0.7 - 0.3 * flow} /></group>
        </group>
        <group position={P.w1} onClick={e => { e.stopPropagation(); setPeek(p => p === 'w1' ? null : 'w1') }}><WashJar label="饱和食盐水" liquid="#e4eef0" bubbles={heat.busy ? segK(0) > 0.8 ? 1 : 0 : 0} /></group>
        <group position={P.w2} onClick={e => { e.stopPropagation(); setPeek(p => p === 'w2' ? null : 'w2') }}><WashJar label="浓硫酸" band="#b5372b" liquid="#ece7c8" bubbles={heat.busy ? segK(1) > 0.8 ? 1 : 0 : 0} /></group>
        <group position={P.jar} onClick={e => { e.stopPropagation(); setPeek(p => p === 'j' ? null : 'j') }}>
          <GasJar><group position-y={0.003}><GasFill r={JAR.r - 0.003} h={jarFill} color={CL} opacity={0.42} /></group></GasJar>
          <group position={[0.012, JAR.h, 0]}><Stopper r0={JAR.mouth - 0.002} r1={JAR.mouth + 0.002} h={0.02} /></group>
        </group>
        <group position={P.beak} onClick={e => { e.stopPropagation(); setPeek(p => p === 'b' ? null : 'b') }}><Beaker r={0.034} h={0.09} fill={0.055} color="#e8eef0" opacity={0.4}><TinyBubbles at={[0, 0.03, 0]} h={0.025} on={heat.busy && segK(3) > 0.5 ? 0.6 : 0} /></Beaker></group>
        {ROUTE.map((pts, i) => <group key={i}><GlassTube pts={pts} r={0.003} /><TubeGas pts={pts} k={segK(i)} r={0.0021} color={CL} opacity={0.75} /></group>)}
        <Hose pts={[[P.flask[0] + 0.008, TOPY - 0.03, Z], [P.flask[0] + 0.008, TOPY + 0.005, Z]]} r={0.0045} />
        {/* 反应区：深色背板前一瓶新的氯气 */}
        <mesh position={[P.rx[0], Y + 0.17, Z - 0.14]} receiveShadow><planeGeometry args={[0.34, 0.34]} /><meshStandardMaterial color="#15181b" roughness={0.8} /></mesh>
        <group position={P.rx}>
          <GasJar><group position-y={0.003}><GasFill r={JAR.r - 0.003} h={JAR.h - 0.012} color={CL} opacity={0.45 * rxGas} /></group></GasJar>
          {!burn.busy && <group position-y={JAR.h}><GlassPlate s={0.07} /></group>}
          {sub === 'na' || sub === 'fe' ? <mesh position-y={0.006} scale={[1, 0.2, 1]}><sphereGeometry args={[JAR.r - 0.005, 24, 10]} /><meshStandardMaterial color="#d9cfb8" roughness={1} /></mesh> : null}
        </group>
        {burn.busy && <>
          {sub === 'na' && <group position={[holder[0], holder[1] - 0.17, holder[2]]}><Spoon /><mesh position-y={0.003}><sphereGeometry args={[0.004, 12, 10]} /><meshStandardMaterial color="#f0efe8" metalness={0.6} roughness={0.3} /></mesh><group position-y={0.2}><GripV /></group></group>}
          {(sub === 'fe' || sub === 'cu') && <group position={[holder[0], holder[1] - 0.17, holder[2]]}><Wire kind={sub} glow={Math.max(fire, bk < 0.25 ? 0.8 : 0)} /><group position-y={0.22}><GripV /></group></group>}
          {sub === 'h2' && <group position={[holder[0], holder[1] - 0.17, holder[2]]}>
            <GlassTube pts={[[0, 0, 0], [0, 0.22, 0], [0.05, 0.27, 0]]} r={0.003} />
            <Hose pts={[[0.05, 0.27, 0], [0.12, 0.25, 0.02], [0.2, 0.2, 0.05]]} r={0.004} color="#8a3b2c" />
            <group position-y={0.15}><GripV /></group>
          </group>}
          {sub !== 'h2' && <Puffs at={inside} on={fire > 0.3} opt={SMOKE[sub]} seed={SUBS.indexOf(sub) + 1} />}
          <Flame at={sub === 'h2' ? [holder[0], holder[1] - 0.17, holder[2]] : inside} w={sub === 'h2' ? 0.012 : 0.022} h={sub === 'h2' ? 0.035 : 0.045} kind={sub === 'na' ? 'sodium' : sub === 'h2' ? 'pale' : 'wood'} level={(sub === 'h2' ? 1 : fire) * (bk > 0.02 && bk < 0.92 ? 1 : 0)} light={0.14} lightColor={sub === 'h2' ? '#e8eeff' : '#ffb24a'} />
          {sub === 'h2' && <Puffs at={[P.rx[0], Y + JAR.h + 0.005, P.rx[2]]} on={fire > 0.4} opt={{ rate: 14, life: 2.2, size: [0.01, 0.05], speed: 0.04, spread: 0.7, color: '#f2f4f4', opacity: 0.35, accel: [0, 0.03, 0], drag: 0.7, jitter: 0.01 }} seed={7} />}
        </>}
      </Place>}
      lesson={<LessonBlock no="4" title="氯气" concept="氯气很活泼，能和大多数金属化合" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>实验室用二氧化锰和浓盐酸共热制氯气：</p>
          <p className="mt-1 font-formula text-[14px] text-white/85">MnO₂ + 4HCl(浓) =(△) MnCl₂ + Cl₂↑ + 2H₂O</p>
          <p className="mt-3">气体依次通过饱和食盐水（除去挥发出来的氯化氢）、浓硫酸（干燥），用向上排空气法收集，最后用氢氧化钠溶液吸收多余的氯气。氯气是黄绿色、有刺激性气味的有毒气体，密度比空气大。</p>
          <ul className="mt-2 flex flex-col gap-1 font-formula text-[14px] text-white/85">{SUBS.map(k => <li key={k}>{SUB[k].eq}</li>)}</ul>
          <p className="mt-3 text-[13.5px] text-white/65">制气的过程画快了。盐酸变稀以后反应就停了，所以 8.7 g 二氧化锰得到 2.24 L 是理论上的最大值。厂里的氯气不是这样制的：隔壁电解车间电解食盐水，氯气沿着管廊上的总管送过来。</p>
        </>} />}
      finale={T.finale && (
        <Panel className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">制了氯气，试了四样东西</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">氯气是黄绿色的有毒气体，比空气重</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">它很活泼，和金属化合时把金属氧化到高价：铁生成 FeCl₃，铜生成 CuCl₂；氢气在氯气里安静地燃烧，生成氯化氢。</p>
        </Panel>
      )}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">8.7 g 二氧化锰最多得到氯气</div>
            <div className="mt-1 text-[46px] leading-none font-bold tabular-nums">{T.done.yield ? fix(R.vCl2, 2) : '?'}<span className="ml-1 text-[15px] font-medium text-white/55">L</span></div>
          </div>
          <div className="mt-3 flex flex-col">
            <Row name="n(MnO₂)" value={sig3(R.nMnO2)} unit="mol" />
            <Row name="参加反应的 HCl" value={T.done.yield ? sig3(R.hclUsed) : '—'} unit="mol" />
            <Row name="其中被氧化的" value={T.done.yield ? sig3(R.hclOxidized) : '—'} unit="mol" />
            <Row name="氯气的密度" value={fix(D.rho, 2)} unit="g/L" />
          </div>
          {T.done.collect && !T.done.yield && <Ask q="8.7 g 二氧化锰和足量浓盐酸反应，标准状况下最多得到多少氯气？" options={['1.12 L', '2.24 L', '4.48 L']} answer={1} done={!!T.done.yield} pulse={next === 'ask' && task?.id === 'yield'} onRight={() => T.check(id => id === 'yield')} why="8.7 ÷ 87 = 0.100 mol MnO₂，按方程式得 0.100 mol Cl₂，× 22.4 L/mol = 2.24 L。" />}
          {T.done.yield && <>
            <h2 className="mt-4 text-[12.5px] text-white/55">送进氯气</h2>
            <div className="mt-1 flex flex-col">{SUBS.map(k => <Row key={k} name={SUB[k].name} value={done.includes(k) ? SUB[k].seen : '—'} dim={!done.includes(k)} />)}</div>
          </>}
          {T.done.react && <Ask q="铁丝在氯气中燃烧，生成的是？" options={['FeCl₂', 'FeCl₃', 'FeCl₂ 和 FeCl₃']} answer={1} done={!!T.done.ask} pulse={next === 'ask' && task?.id === 'ask'} onRight={() => T.check(id => id === 'ask')} why="FeCl₃。氯气的氧化性强，把铁氧化到 +3 价。" />}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'heat'} pulse={next === 'heat'} onClick={startHeat} disabled={busy || made}>加热制氯气</LabButton>
        <LabButton primary={next === 'coll'} pulse={next === 'coll'} onClick={() => coll.run()} disabled={busy || !made || full}>收集一瓶</LabButton>
        <LabButton primary={next === 'burn'} pulse={next === 'burn'} onClick={() => burn.run()} disabled={busy || !T.done.yield || done.includes(sub)}>送进氯气</LabButton>
      </>}
      extras={
        <Control label="送进去的东西">
          <Segmented label="送进去的东西" pulse={next === 'sub'} want={wantSub} value={sub} disabled={busy || !T.done.yield} onChange={k => setSub(k as Sub)} options={SUBS.map(k => ({ value: k, label: SUB[k].name }))} />
        </Control>
      }
    />
  )
}
