// 海水里的化学 · 第 3 课 钠的三种化合物。化验楼的加热台，从左到右三组实验：
// 往盛过氧化钠的试管里滴水，用带火星的木条检验，再滴酚酞；铁架台上斜夹着套管（大试管装碳酸钠、里面的小试管装碳酸氢钠），
// 两根导管分别通进两杯澄清石灰水，冷却后称剩下的固体；两支装盐酸的试管口各套一只气球，同时把两种盐倒进去比快慢。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useMemo, useState } from 'react'
import * as THREE from 'three'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { shell, useTasks, type Label } from '@/lab-kit'
import { Balance, Balloon, Beaker, DropBottle, Dropper, Glass, GlassTube, GripV, Lamp, Rack, Splint, Stand, Stopper, TestTube, TinyBubbles, TubeLiquid } from './gear'
import { Flame } from './fx'
import { BZ, ST, TOP } from './layout'
import { LESSONS, goLesson } from './lessons'
import { along, ease, seg, useRun, type V3 } from './parts'
import { bicarbHeat, carbonateAcid, f2, fix, peroxideOxygen, sig3 } from './physics'
import { Ask, Row } from './ui'
import { Place } from './world'

const X = ST.heat, Y = TOP, Z = BZ + 0.04
type Exp = 'a' | 'b' | 'c'
const EXP: Record<Exp, string> = { a: '过氧化钠和水', b: '套管加热', c: '和盐酸反应' }
const PO = peroxideOxygen(7.8), BI = bicarbHeat(8.4), CA = carbonateAcid('Na2CO3', 0.01), CB = carbonateAcid('NaHCO3', 0.01)
const TASKS: Task[] = [
  { id: 'pero', text: '往过氧化钠上滴水，检验放出的气体', note: '带火星的木条复燃：放出的是氧气。7.8 g 过氧化钠放出 1.12 L 氧气' },
  { id: 'tube', text: '套管加热：记下哪一杯石灰水变浑浊', note: '连着小试管（碳酸氢钠）的那杯变浑：碳酸氢钠受热分解出 CO₂，碳酸钠不分解' },
  { id: 'mass', text: '称一称：8.40 g 碳酸氢钠加热后剩多少', note: '剩 5.30 g，少了 3.10 g：走掉的是 CO₂ 和水' },
  { id: 'balloon', text: '两只气球比快慢：谁先鼓起来，最后一样大吗', note: '碳酸氢钠的气球先鼓起来；物质的量相同，最后一样大' },
  { id: 'ask', text: '回答：为什么把碳酸氢钠放在里面的小试管', note: '小试管不直接受热，温度较低；碳酸氢钠在这里照样分解，更能说明它不稳定' },
]

// 三组实验的位置
const A = { rack: [X - 0.36, Y, Z - 0.02] as V3, bottle: [X - 0.45, Y, Z - 0.08] as V3, phen: [X - 0.26, Y, Z - 0.1] as V3, splint: [X - 0.22, Y + 0.004, Z + 0.07] as V3 }
const Bc = { stand: [X - 0.02, Y, Z + 0.02] as V3, beakL: [X - 0.13, Y, Z + 0.03] as V3, beakR: [X + 0.12, Y, Z + 0.05] as V3, bal: [X + 0.17, Y, Z - 0.1] as V3 }
const C = { rack: [X + 0.36, Y, Z] as V3 }
/** 套管：斜放，管口（−x 那头）略向下。原点在套管的轴线和管口的交点 */
const SLOPE = -0.12
const TUBE_AT: V3 = [Bc.stand[0] - 0.08, Y + 0.15, Bc.stand[2]]

/** 套管：外面一支大试管（装碳酸钠），里面套一支小试管（装碳酸氢钠），管口一只塞子插两根导管；朝 +x 放平 */
function TubeInTube({ heat, drops }: { heat: number; drops: number }) {
  const g = useMemo(() => ({ outer: shell([[0, 0], [0.011, 0.004], [0.016, 0.016], [0.016, 0.2], [0.0175, 0.202]], 0.0014, { segs: 32 }), inner: shell([[0, 0], [0.006, 0.002], [0.0085, 0.009], [0.0085, 0.235], [0.0095, 0.237]], 0.0009, { segs: 24 }) }), [])
  // 局部 y 轴转到世界的 +x；再翻过来，让管口在原点、管底在 +x 0.2 处
  return <group rotation-z={-Math.PI / 2}><group position-y={0.2} rotation-x={Math.PI}>
    <mesh position-y={0.04} renderOrder={5}><cylinderGeometry args={[0.0142, 0.0142, 0.07, 24]} /><meshStandardMaterial color="#f3f1ea" roughness={0.95} /></mesh>
    <mesh geometry={g.outer} renderOrder={8}><Glass opacity={0.17} /></mesh>
    <group position-y={-0.02}>
      <mesh position-y={0.06} renderOrder={6}><cylinderGeometry args={[0.0074, 0.0074, 0.09, 18]} /><meshStandardMaterial color={new THREE.Color('#f7f6f1').lerp(new THREE.Color('#f2f0e8'), heat)} roughness={0.95} /></mesh>
      <mesh geometry={g.inner} renderOrder={9}><Glass opacity={0.22} /></mesh>
      {drops > 0.05 && Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[Math.cos(i) * 0.006, 0.2 + i * 0.005, Math.sin(i) * 0.006]}><sphereGeometry args={[0.0011 * drops, 8, 6]} /><meshPhysicalMaterial color="#e6f2f6" transparent opacity={0.85} roughness={0.02} clearcoat={1} /></mesh>)}
    </group>
  </group></group>
}

export default function Lesson3() {
  const [exp, setExp] = useState<Exp>('a')
  const [st, setSt] = useState<Record<Exp, { start: boolean; check: boolean; rec: boolean }>>({ a: { start: false, check: false, rec: false }, b: { start: false, check: false, rec: false }, c: { start: false, check: false, rec: false } })
  const T = useTasks('gewu:seawater:3', TASKS)
  const set = (e: Exp, k: 'start' | 'check' | 'rec') => setSt(s => ({ ...s, [e]: { ...s[e], [k]: true } }))
  const startA = useRun(3.6, () => set('a', 'start'))
  const checkA = useRun(6.0, () => set('a', 'check'))
  const startB = useRun(7.5, () => { set('b', 'start'); T.check(id => id === 'tube') })
  const checkB = useRun(4.2, () => { set('b', 'check'); T.check(id => id === 'mass') })
  const startC = useRun(6.0, () => set('c', 'start'))
  const checkC = useRun(2.6, () => { set('c', 'check'); T.check(id => id === 'balloon') })
  const runs = [startA, checkA, startB, checkB, startC, checkC]
  const busy = runs.some(r => r.busy)
  const resetAll = () => { runs.forEach(r => r.snap(0)); setExp('a'); setSt({ a: { start: false, check: false, rec: false }, b: { start: false, check: false, rec: false }, c: { start: false, check: false, rec: false } }); T.reset() }
  const record = () => { set(exp, 'rec'); if (exp === 'a') T.check(id => id === 'pero') }
  const s = st[exp]
  const task = T.current
  const wantExp: Exp = task?.id === 'pero' ? 'a' : task?.id === 'tube' || task?.id === 'mass' ? 'b' : task?.id === 'balloon' ? 'c' : exp
  const pending = (['a', 'b', 'c'] as Exp[]).find(e => !st[e].rec && (e !== exp || st[e].check))

  const { hint, next }: { hint: string; next: 'start' | 'check' | 'rec' | 'exp' | 'ask' | null } = (() => {
    if (!task && !pending) return { hint: '过氧化钠放出氧气；碳酸氢钠受热分解、和酸反应更快。', next: null }
    if (startA.busy) return { hint: '过氧化钠上冒出大量气泡，试管外壁发热…', next: null }
    if (checkA.busy) return { hint: '伸进带火星的木条；再滴两滴酚酞…', next: null }
    if (startB.busy) return { hint: '加热套管，看两杯石灰水…', next: null }
    if (checkB.busy) return { hint: '冷却后把小试管里的固体倒出来称…', next: null }
    if (startC.busy) return { hint: '两种盐同时落进盐酸，气球鼓起来…', next: null }
    if (checkC.busy) return { hint: '比一比两只气球…', next: null }
    if (s.check && !s.rec) return { hint: `记录“${EXP[exp]}”这一组`, next: 'rec' }
    if (!task) return { hint: '过氧化钠放出氧气；碳酸氢钠受热分解、和酸反应更快。', next: null }
    if (task.id === 'ask') return { hint: '回答：为什么把碳酸氢钠放在里面的小试管', next: 'ask' }
    if (exp !== wantExp) return { hint: `选“${EXP[wantExp]}”`, next: 'exp' }
    if (exp === 'a') return !s.start ? { hint: '往过氧化钠上滴水', next: 'start' } : { hint: '检验：伸进带火星的木条，再滴酚酞', next: 'check' }
    if (exp === 'b') return !s.start ? { hint: '点燃酒精灯，加热套管', next: 'start' } : { hint: '冷却后称一称碳酸氢钠剩下多少', next: 'check' }
    return !s.start ? { hint: '把两种盐同时倒进盐酸', next: 'start' } : { hint: '比一比两只气球', next: 'check' }
  })()

  // —— a：过氧化钠和水 ——
  const ak = startA.busy ? startA.k : st.a.start ? 1 : 0, ck = checkA.busy ? checkA.k : st.a.check ? 1 : 0
  const tubeA: V3 = [A.rack[0], Y + 0.06, A.rack[2]]
  const dropAt: V3 = startA.busy ? along([0, 0.15, 0.35, 0.75, 1], [[A.bottle[0], Y + 0.11, A.bottle[2]], [A.bottle[0], Y + 0.2, A.bottle[2]], [tubeA[0], Y + 0.25, tubeA[2]], [tubeA[0], Y + 0.25, tubeA[2]], [A.bottle[0], Y + 0.11, A.bottle[2]]], ak) : [A.bottle[0], Y + 0.11, A.bottle[2]]
  const fizz = st.a.start || startA.busy ? (st.a.start ? (st.a.check ? 0.2 : 0.6) : seg(ak, 0.45, 0.6)) : 0
  const splintAt: V3 = checkA.busy ? along([0, 0.12, 0.25, 0.5, 0.6, 1], [A.splint, [A.splint[0], Y + 0.3, A.splint[2]], [tubeA[0], Y + 0.27, tubeA[2]], [tubeA[0], Y + 0.17, tubeA[2]], [A.splint[0] + 0.05, Y + 0.004, A.splint[2]], [A.splint[0] + 0.05, Y + 0.004, A.splint[2]]], ck) : A.splint
  const relit = checkA.busy ? seg(ck, 0.38, 0.45) * (1 - seg(ck, 0.52, 0.56)) : 0
  const ember = checkA.busy ? (ck < 0.38 ? 1 : 0) : 0
  const phenK = checkA.busy ? seg(ck, 0.62, 0.75) : st.a.check ? 1 : 0
  const red = phenK * (1 - (checkA.busy ? seg(ck, 0.8, 1) : 1) * 0.9)
  const liqA = `#${new THREE.Color('#e7e9e2').lerp(new THREE.Color('#e8336f'), red * 0.85).getHexString()}`
  const phenAt: V3 = checkA.busy && ck > 0.56 ? along([0.56, 0.62, 0.74, 0.8], [[A.phen[0], Y + 0.1, A.phen[2]], [tubeA[0], Y + 0.25, tubeA[2]], [tubeA[0], Y + 0.25, tubeA[2]], [A.phen[0], Y + 0.1, A.phen[2]]], ck) : [A.phen[0], Y + 0.1, A.phen[2]]
  // —— b：套管加热 ——
  const bk = startB.busy ? startB.k : st.b.start ? 1 : 0, wk = checkB.busy ? checkB.k : st.b.check ? 1 : 0
  const lampB = startB.busy ? seg(bk, 0.05, 0.12) * (1 - seg(bk, 0.94, 1)) : 0
  const turbid = st.b.start ? 1 : seg(bk, 0.35, 0.95)
  const limeR = `#${new THREE.Color('#e4eef0').lerp(new THREE.Color('#f4f3ee'), turbid).getHexString()}`
  const scale = checkB.busy ? (wk < 0.35 ? '0.00' : wk < 0.55 ? f2(BI.rest + (8.4 - BI.rest) * (1 - seg(wk, 0.35, 0.55))) : f2(BI.rest)) : st.b.check ? f2(BI.rest) : '0.00'
  // —— c：两只气球 ——
  const pk = startC.busy ? startC.k : st.c.start ? 1 : 0
  const vB = st.c.start ? 1 : seg(pk, 0.15, 0.45), vA = st.c.start ? 1 : seg(pk, 0.2, 0.95)
  const tipC = startC.busy ? ease(seg(pk, 0.02, 0.12)) : st.c.start ? 1 : 0

  const exps: { e: Exp; at: V3 }[] = [{ e: 'a', at: [A.rack[0], Y, A.rack[2] + 0.1] }, { e: 'b', at: [Bc.stand[0], Y, Bc.stand[2] + 0.12] }, { e: 'c', at: [C.rack[0], Y, C.rack[2] + 0.1] }]
  const labels: Label[] = [
    ...exps.filter(x => x.e === exp).map(x => ({ id: `n${x.e}`, at: x.at, ax: 0.5, name: true, className: 'scene-name', children: EXP[x.e] })),
    ...(exp === 'a' && (relit > 0.05 || st.a.check) ? [{ id: 'ra', at: [tubeA[0] + 0.03, Y + 0.24, tubeA[2]] as V3, ax: 0, className: 'scene-tag key -translate-y-1/2', children: st.a.check ? <><small>氧气</small>木条复燃；酚酞先红后褪</> : '木条复燃' }] : []),
    ...(exp === 'b' && turbid > 0.3 ? [{ id: 'rb1', at: [Bc.beakR[0] + 0.035, Y + 0.08, Bc.beakR[2]] as V3, ax: 0, className: 'scene-tag key -translate-y-1/2', children: <><small>连小试管</small>变浑浊</> }, { id: 'rb2', at: [Bc.beakL[0] - 0.035, Y + 0.08, Bc.beakL[2]] as V3, ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>连大试管</small>没有变化</> }] : []),
    ...(exp === 'b' ? [{ id: 'bal', at: [Bc.bal[0], Y + 0.1, Bc.bal[2] + 0.1] as V3, ax: 0.5, className: 'scene-tag', children: <><small>电子天平</small>{scale} g</> }] : []),
    ...(exp === 'c' && (startC.busy || st.c.start) ? [{ id: 'c1', at: [C.rack[0] - 0.035, Y + 0.25, C.rack[2]] as V3, ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>NaHCO₃</small>{fix(CB.vCO2 * vB, 0)} mL</> }, { id: 'c2', at: [C.rack[0] + 0.035, Y + 0.25, C.rack[2]] as V3, ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>Na₂CO₃</small>{fix(CA.vCO2 * vA, 0)} mL</> }] : []),
  ]
  const at = exp === 'a' ? 'l3a' : exp === 'b' ? 'l3' : 'l3c'
  return (
    <LabShell title="海水里的化学" lessons={LESSONS} current="3" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['3'], VOICE)} actionsLabel={EXP[exp]}
      stage={<Place at={at} labels={labels}>
        {/* a：试管架上一支盛过氧化钠的试管；滴水的滴瓶、酚酞滴瓶、一根木条 */}
        <group position={A.rack}><Rack n={3} /></group>
        <group position={[tubeA[0], Y + 0.012, tubeA[2]]}>
          <TestTube r={0.009} len={0.15}>
            <TubeLiquid h={0.012} color="#e9cf5a" opacity={1} />
            {fizz > 0 && <TubeLiquid h={0.03} color={liqA} opacity={0.55} glow={red * 0.3} />}
            <TinyBubbles at={[0, 0.012, 0]} h={0.04} on={fizz} spread={0.005} n={18} />
          </TestTube>
        </group>
        <group position={A.bottle}><DropBottle name="水" brown={false} liquid="#e6eef0" dropper={!startA.busy} /></group>
        {startA.busy && <group position={dropAt}><Dropper full={0.5} color="#e6eef0" /><group position-y={0.09}><GripV /></group></group>}
        <group position={[A.phen[0], Y, A.phen[2]]}><DropBottle name="酚酞" brown={false} liquid="#eef0ee" band="#b5372b" dropper={!(checkA.busy && ck > 0.56 && ck < 0.8)} /></group>
        {checkA.busy && ck > 0.56 && ck < 0.8 && <group position={phenAt}><Dropper full={0.4} color="#eef0ee" /><group position-y={0.09}><GripV /></group></group>}
        <group position={splintAt} rotation={checkA.busy && ck > 0.1 && ck < 0.56 ? [0, 0, 0] : [0, 0.4, Math.PI / 2]}>
          <Splint ember={ember} char={st.a.check || checkA.busy ? 0.8 : 0} />
          <Flame at={[0, 0.0, 0]} w={0.012} h={0.03} kind="wood" level={relit} light={relit > 0 ? 0.4 : 0} />
          {checkA.busy && ck > 0.1 && ck < 0.56 && <group position-y={0.12}><GripV /></group>}
        </group>
        {/* b：套管、铁架台、酒精灯、两杯石灰水、电子天平 */}
        <group position={Bc.stand}><Stand rodH={0.4} rodZ={-0.08} clamps={[{ y: 0.15, x: -0.06, open: 0.017 }]} /></group>
        <group position={TUBE_AT} rotation-z={SLOPE}>
          <TubeInTube heat={turbid} drops={st.b.start ? 1 : seg(bk, 0.4, 0.9)} />
          <group position={[0.012, 0, 0]} rotation-z={Math.PI / 2}><Stopper r0={0.012} r1={0.0155} h={0.016} /></group>
        </group>
        <GlassTube pts={[[TUBE_AT[0] - 0.015, TUBE_AT[1] + 0.0, TUBE_AT[2] + 0.004], [TUBE_AT[0] - 0.05, TUBE_AT[1] + 0.0, TUBE_AT[2] + 0.004], [Bc.beakL[0], TUBE_AT[1] + 0.0, Bc.beakL[2]], [Bc.beakL[0], Y + 0.02, Bc.beakL[2]]]} r={0.0025} />
        <GlassTube pts={[[TUBE_AT[0] - 0.015, TUBE_AT[1] + 0.0, TUBE_AT[2] - 0.004], [TUBE_AT[0] - 0.03, TUBE_AT[1] + 0.035, TUBE_AT[2] - 0.004], [Bc.beakR[0], TUBE_AT[1] + 0.035, Bc.beakR[2]], [Bc.beakR[0], Y + 0.02, Bc.beakR[2]]]} r={0.0025} />
        <group position={Bc.beakL}><Beaker r={0.026} h={0.07} fill={0.045} color="#e4eef0" opacity={0.4}><TinyBubbles at={[0, 0.02, 0]} h={0.025} on={startB.busy ? 0.25 : 0} /></Beaker></group>
        <group position={Bc.beakR}><Beaker r={0.026} h={0.07} fill={0.045} color={limeR} opacity={0.4 + 0.5 * turbid}><TinyBubbles at={[0, 0.02, 0]} h={0.025} on={startB.busy ? 0.8 : 0} /></Beaker></group>
        <group position={[TUBE_AT[0] + 0.11, Y, TUBE_AT[2]]}><Lamp lit={lampB} /></group>
        <group position={Bc.bal}><Balance text={scale} /></group>
        {(checkB.busy && wk > 0.3 || st.b.check) && <mesh position={[Bc.bal[0], Y + 0.075, Bc.bal[2] - 0.01]} scale={[1, 0.4, 1]}><sphereGeometry args={[0.014, 16, 10]} /><meshStandardMaterial color="#f4f3ee" roughness={0.95} /></mesh>}
        {/* c：试管架上两支盛盐酸的试管，管口各套一只气球（气球里装着盐） */}
        <group position={C.rack}><Rack n={2} gap={0.07} /></group>
        {[[-0.035, vB, '#d9473a'], [0.035, vA, '#3a7bd9']].map(([dx, v, col], i) => <group key={i} position={[C.rack[0] + (dx as number), Y + 0.012, C.rack[2]]}>
          <TestTube r={0.009} len={0.13}><TubeLiquid h={0.05} color="#eef1ee" opacity={0.45} /><TinyBubbles at={[0, 0.006, 0]} h={0.04} on={(startC.busy ? (i === 0 ? 1 - seg(pk, 0.3, 0.6) : 1 - seg(pk, 0.7, 1)) : 0) * (tipC > 0.5 ? 1 : 0)} /></TestTube>
          <group position-y={0.13} rotation-z={(1 - tipC) * (i === 0 ? 1.2 : -1.2)}><Balloon v={v as number} color={col as string} /></group>
        </group>)}
      </Place>}
      lesson={<LessonBlock no="3" title="钠的三种化合物" concept="小苏打受热分解，纯碱不分解" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>过氧化钠是淡黄色固体，和水、和二氧化碳反应都放出氧气，用在呼吸面具和潜水艇里供氧：</p>
          <ul className="mt-2 flex flex-col gap-1 font-formula text-[14px] text-white/85">
            <li>2Na₂O₂ + 2H₂O = 4NaOH + O₂↑</li><li>2Na₂O₂ + 2CO₂ = 2Na₂CO₃ + O₂</li>
          </ul>
          <p className="mt-3">碳酸钠（纯碱）受热不分解；碳酸氢钠（小苏打）受热分解，是发酵粉的主要成分之一：</p>
          <ul className="mt-2 flex flex-col gap-1 font-formula text-[14px] text-white/85">
            <li>2NaHCO₃ =(△) Na₂CO₃ + H₂O + CO₂↑</li><li>Na₂CO₃ + 2HCl = 2NaCl + H₂O + CO₂↑</li><li>NaHCO₃ + HCl = NaCl + H₂O + CO₂↑</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">气球的体积按标准状况下 CO₂ 的体积显示，不考虑气球的弹力和 CO₂ 的溶解。</p>
        </>} />}
      finale={T.finale && (
        <Panel className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三组实验都做完了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">过氧化钠遇水、遇二氧化碳都放出氧气</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">碳酸氢钠受热分解、和酸反应更快；碳酸钠受热不分解。等物质的量的两种盐放出的 CO₂ 一样多，碳酸钠耗的盐酸多一倍。</p>
        </Panel>
      )}
      panel={
        <Panel className="px-4 py-4">
          {exp === 'a' && <>
            <div className="text-center"><div className="text-[13px] text-white/60">7.8 g 过氧化钠放出氧气</div><div className="mt-1 text-[46px] leading-none font-bold tabular-nums">{st.a.check ? fix(PO.vO2, 2) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">L</span></div></div>
            <div className="mt-3 flex flex-col"><Row name="n(Na₂O₂)" value={sig3(PO.n)} unit="mol" /><Row name="n(O₂)" value={st.a.check ? fix(PO.nO2, 4) : '—'} unit="mol" /><Row name="转移的电子" value={st.a.check ? sig3(PO.e) : '—'} unit="mol" /></div>
            <p className="mt-2 font-formula text-[13.5px] text-white/65">2Na₂O₂ + 2H₂O = 4NaOH + O₂↑</p>
          </>}
          {exp === 'b' && <>
            <div className="text-center"><div className="text-[13px] text-white/60">8.40 g 碳酸氢钠加热以后</div><div className="mt-1 text-[46px] leading-none font-bold tabular-nums">{st.b.check ? f2(BI.rest) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">g</span></div></div>
            <div className="mt-3 flex flex-col"><Row name="少了" value={st.b.check ? f2(BI.loss) : '—'} unit="g" /><Row name="其中 CO₂" value={st.b.check ? f2(BI.mCO2) : '—'} unit="g" /><Row name="其中 H₂O" value={st.b.check ? f2(BI.mH2O) : '—'} unit="g" /></div>
            <p className="mt-2 font-formula text-[13.5px] text-white/65">2NaHCO₃ =(△) Na₂CO₃ + H₂O + CO₂↑</p>
          </>}
          {exp === 'c' && <>
            <div className="text-center"><div className="text-[13px] text-white/60">两种盐各 0.0100 mol，放出 CO₂</div><div className="mt-1 text-[46px] leading-none font-bold tabular-nums">{st.c.start ? fix(CB.vCO2, 0) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">mL</span></div></div>
            <div className="mt-3 flex flex-col"><Row name="NaHCO₃ 耗 HCl" value={st.c.check ? fix(CB.hcl, 4) : '—'} unit="mol" /><Row name="Na₂CO₃ 耗 HCl" value={st.c.check ? fix(CA.hcl, 4) : '—'} unit="mol" /><Row name="谁快" value={st.c.check ? '碳酸氢钠' : '—'} /></div>
          </>}
          <h2 className="mt-4 text-[12.5px] text-white/55">记录</h2>
          <div className="mt-1 flex flex-col">
            <Row name="过氧化钠和水" value={st.a.rec ? '放出氧气' : '—'} dim={!st.a.rec} />
            <Row name="套管加热" value={st.b.rec ? '小苏打分解' : '—'} dim={!st.b.rec} />
            <Row name="和盐酸反应" value={st.c.rec ? '小苏打更快' : '—'} dim={!st.c.rec} />
          </div>
          {T.done.balloon && <Ask q="套管里为什么把碳酸氢钠放在里面的小试管？" options={['小试管温度较低，它照样分解，更有说服力', '小试管装的药品多', '放哪支都一样']} answer={0} done={!!T.done.ask} pulse={next === 'ask'} onRight={() => T.check(id => id === 'ask')} why="小试管不直接受热，温度比外面的大试管低。碳酸氢钠在较低的温度下就分解，碳酸钠在更高的温度下也不分解，对比更明显。" />}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'start'} pulse={next === 'start'} onClick={() => (exp === 'a' ? startA : exp === 'b' ? startB : startC).run()} disabled={busy || s.start}>{exp === 'a' ? '滴水' : exp === 'b' ? '点燃酒精灯' : '倒进盐酸'}</LabButton>
        <LabButton primary={next === 'check'} pulse={next === 'check'} onClick={() => (exp === 'a' ? checkA : exp === 'b' ? checkB : checkC).run()} disabled={busy || !s.start || s.check}>{exp === 'a' ? '检验' : exp === 'b' ? '冷却后称量' : '比气球'}</LabButton>
        <LabButton primary={next === 'rec'} pulse={next === 'rec'} onClick={record} disabled={busy || !s.check || s.rec}>记录</LabButton>
      </>}
      extras={
        <Control label="实验">
          <Segmented label="实验" pulse={next === 'exp'} want={wantExp} value={exp} disabled={busy} onChange={k => setExp(k as Exp)} options={(['a', 'b', 'c'] as Exp[]).map(k => ({ value: k, label: EXP[k] }))} />
        </Control>
      }
    />
  )
}
