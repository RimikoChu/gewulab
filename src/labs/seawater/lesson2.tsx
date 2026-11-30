// 海水里的化学 · 第 2 课 钠。化验楼的水槽台：煤油里泡着的钠块、玻璃片和滤纸、小刀和镊子；三脚架上的坩埚和酒精灯；
// 一只玻璃水槽，水里滴了酚酞。切一块钠看切面；放进坩埚加热；投进水里看“浮、熔、游、响、红”；再用铝箔包住 0.23 g 钠，用倒扣的量筒收集氢气并点燃检验。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { lathe, shell, useTasks, type Label } from '@/lab-kit'
import { ClayTriangle, CYL, Crucible, Cylinder, DropBottle, Glass, GlassPlate, GripV, Knife, Lamp, LAMP_TOP, Tripod, Trough, Tweezers } from './gear'
import { Flame, Puffs, SMOKE } from './fx'
import { BZ, ST, TOP } from './layout'
import { LESSONS, goLesson } from './lessons'
import { along, ease, seg, useRun, type V3 } from './parts'
import { NA, fix, sig3, sodiumWater } from './physics'
import { Ask, Row } from './ui'
import { Place } from './world'

const X = ST.sink, Y = TOP, Z = BZ + 0.04
const JAR: V3 = [X - 0.27, Y, Z - 0.1], PLATE: V3 = [X - 0.15, Y, Z + 0.12], TRI: V3 = [X - 0.08, Y, Z - 0.05], TROUGH: V3 = [X + 0.13, Y, Z], CYLP: V3 = [X + 0.19, Y, Z - 0.02]
const TW = { w: 0.24, d: 0.18, h: 0.12, water: 0.085 }
const WATER_Y = Y + 0.004 + TW.water
const R = sodiumWater(NA.sample)
type Mode = 'direct' | 'foil'
const FIVE = [
  { k: '浮', why: '钠浮在水面上：钠的密度比水小' },
  { k: '熔', why: '熔成闪亮的小球：反应放热，钠的熔点低' },
  { k: '游', why: '小球四处游动：反应放出气体，推着它走' },
  { k: '响', why: '发出嘶嘶的响声：反应剧烈' },
  { k: '红', why: '溶液变红：生成了碱（氢氧化钠）' },
]
const TASKS: Task[] = [
  { id: 'cut', text: '切开一块钠：看切面的颜色，等它变暗', note: '切面银白色、有金属光泽，很快变暗：钠质软，常温下就被氧气氧化成氧化钠' },
  { id: 'heat', text: '在坩埚里加热钠：记下火焰和生成物的颜色', note: '钠熔成小球后燃烧，火焰是黄色的，生成淡黄色的过氧化钠' },
  { id: 'water', text: '把一小块钠投进水里，记下浮、熔、游、响、红', note: '2Na + 2H₂O = 2NaOH + H₂↑' },
  { id: 'gas', text: '用铝箔包住 0.23 g 钠收集气体，读体积并点燃', note: '量筒里收集到 112 mL，是 0.00500 mol 氢气；点燃时“噗”的一声' },
  { id: 'ask', text: '回答：钠着火能不能用水灭', note: '不能：钠和水反应放出氢气，火更大。用干燥的沙土盖灭' },
]

/** 一块钠：灰白的小块；切开的那一面亮的程度 fresh（1 是刚切开的银白色，0 是变暗了） */
function NaLump({ s = 1, fresh = 0, cut = false }: { s?: number; fresh?: number; cut?: boolean }) {
  const face = new THREE.Color('#5f5d58').lerp(new THREE.Color('#e9eef2'), fresh)
  return <group scale={s}>
    <RoundedBox args={[0.022, 0.012, 0.016]} radius={0.003} smoothness={2} position-y={0.006} castShadow><meshStandardMaterial color="#8d8a80" roughness={0.75} metalness={0.2} /></RoundedBox>
    {cut && <mesh position={[0.0111, 0.006, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[0.0145, 0.0105]} /><meshStandardMaterial color={face} metalness={0.9 * fresh + 0.1} roughness={0.15 + 0.6 * (1 - fresh)} envMapIntensity={1.5} /></mesh>}
  </group>
}
/** 煤油里泡着钠块的广口瓶 */
function KeroseneJar() {
  const g = useMemo(() => ({ body: shell([[0, 0], [0.034, 0], [0.038, 0.004], [0.038, 0.07], [0.03, 0.082], [0.027, 0.084], [0.027, 0.095]], 0.0024, { segs: 44 }), cap: lathe([[0, 0.09], [0.026, 0.09], [0.026, 0.1], [0.031, 0.102], [0.031, 0.108], [0, 0.112]], { segs: 32 }) }), [])
  return <group>
    <mesh position-y={0.035} renderOrder={5}><cylinderGeometry args={[0.035, 0.035, 0.064, 36]} /><meshStandardMaterial color="#ece3c4" transparent opacity={0.35} roughness={0.1} depthWrite={false} /></mesh>
    {[[-0.012, 0.008, 0.006, 0.4], [0.01, 0.01, -0.008, 1.3], [0.002, 0.02, 0.01, 2.2]].map(([x, y, z, r], i) => <group key={i} position={[x, y, z]} rotation-y={r}><NaLump s={1.1} /></group>)}
    <mesh geometry={g.body} renderOrder={8}><Glass opacity={0.18} /></mesh>
    <mesh geometry={g.cap} position={[0.07, -0.09, 0.02]} castShadow><Glass opacity={0.45} /></mesh>
  </group>
}

export default function Lesson2() {
  const [mode, setMode] = useState<Mode>('direct')
  const [cut, setCut] = useState(false)
  const [heated, setHeated] = useState(false)
  const [dropped, setDropped] = useState(false)
  const [collected, setCollected] = useState(false)
  const [lit, setLit] = useState(false)
  const [peek, setPeek] = useState(false)
  const T = useTasks('gewu:seawater:2', TASKS)
  const cutRun = useRun(5.4, () => { setCut(true); T.check(id => id === 'cut') })
  const heatRun = useRun(6.0, () => { setHeated(true); T.check(id => id === 'heat') })
  const dropRun = useRun(7.0, () => { setDropped(true); T.check(id => id === 'water') })
  const foilRun = useRun(6.5, () => setCollected(true))
  const fireRun = useRun(4.4, () => { setLit(true); T.check(id => id === 'gas') })
  const busy = cutRun.busy || heatRun.busy || dropRun.busy || foilRun.busy || fireRun.busy
  const resetAll = () => { for (const r of [cutRun, heatRun, dropRun, foilRun, fireRun]) r.snap(0); setMode('direct'); setCut(false); setHeated(false); setDropped(false); setCollected(false); setLit(false); setPeek(false); T.reset() }
  const choose = (m: Mode) => { if (busy) return; setMode(m) }

  const task = T.current
  const { hint, next }: { hint: string; next: 'cut' | 'heat' | 'drop' | 'fire' | 'mode' | 'ask' | null } = (() => {
    if (!task) return { hint: '钠很活泼：浮在水上、熔成小球、放出氢气、生成氢氧化钠。', next: null }
    if (cutRun.busy) return { hint: '用镊子夹出一块钠，滤纸吸干煤油，用小刀切开…', next: null }
    if (heatRun.busy) return { hint: '钠在坩埚里先熔成小球，接着燃烧起来…', next: null }
    if (dropRun.busy) return { hint: '钠浮在水面上，熔成小球四处游动…', next: null }
    if (foilRun.busy) return { hint: '铝箔包着的钠沉在量筒口下面，气泡一串串升上去…', next: null }
    if (fireRun.busy) return { hint: '把量筒拿起来，管口朝下移近酒精灯火焰…', next: null }
    if (task.id === 'cut') return { hint: '切一块钠，看切面', next: 'cut' }
    if (task.id === 'heat') return { hint: '把一小块钠放进坩埚里加热', next: 'heat' }
    if (task.id === 'water') return mode !== 'direct' ? { hint: '选“直接投入”', next: 'mode' } : { hint: '把绿豆大的一块钠投进滴了酚酞的水里', next: 'drop' }
    if (task.id === 'gas') {
      if (mode !== 'foil') return { hint: '选“包上铝箔收集气体”', next: 'mode' }
      if (!collected) return { hint: '用铝箔包住 0.23 g 钠，投进水里，用量筒收集气体', next: 'drop' }
      return { hint: '量筒里收集到 112 mL 气体，点燃检验', next: 'fire' }
    }
    return { hint: '回答：钠着火能不能用水灭', next: 'ask' }
  })()

  // 视角：切、烧、点燃在整张水槽台上看；投进水里时换到水槽的侧面，水面在画面中线
  const atWater = (dropRun.busy || foilRun.busy || ((task?.id === 'water' || task?.id === 'gas') && !fireRun.busy && !collected)) && !(task?.id === 'gas' && mode !== 'foil')
  // —— 切 ——
  const ck = cutRun.busy ? cutRun.k : cut ? 1 : 0
  const lumpAt: V3 = cutRun.busy ? along([0, 0.08, 0.22, 0.36, 1], [[JAR[0], Y + 0.02, JAR[2]], [JAR[0], Y + 0.13, JAR[2]], [PLATE[0], Y + 0.1, PLATE[2]], [PLATE[0], Y + 0.006, PLATE[2]], [PLATE[0], Y + 0.006, PLATE[2]]], ck) : [PLATE[0], Y + 0.006, PLATE[2]]
  const showLump = cut || cutRun.busy
  const knifeK = cutRun.busy ? ease(seg(ck, 0.4, 0.55)) * (1 - ease(seg(ck, 0.6, 0.7))) : 0
  // 切面由亮变暗：切开以后两三秒
  const fresh = cutRun.busy ? 1 - 0.95 * seg(ck, 0.62, 1) : 0.05
  // —— 加热 ——
  const hk = heatRun.busy ? heatRun.k : heated ? 1 : 0
  const crucY = Y + 0.14 + 0.002
  const heatLump: V3 = heatRun.busy ? along([0, 0.12, 0.2, 1], [[PLATE[0] + 0.02, Y + 0.008, PLATE[2]], [TRI[0], crucY + 0.08, TRI[2]], [TRI[0], crucY + 0.004, TRI[2]], [TRI[0], crucY + 0.004, TRI[2]]], hk) : [TRI[0], crucY + 0.004, TRI[2]]
  const melt = seg(hk, 0.25, 0.4), burn = seg(hk, 0.42, 0.55) * (1 - seg(hk, 0.82, 0.95)), ash = seg(hk, 0.7, 0.95)
  const lampOn = heatRun.busy ? seg(hk, 0.15, 0.22) * (1 - seg(hk, 0.92, 1)) : fireRun.busy ? 1 : 0
  // —— 投进水里 ——
  const dk = dropRun.busy ? dropRun.k : dropped && mode === 'direct' ? 1 : 0
  const swim = seg(dk, 0.16, 0.92), ballR = 0.0045 * (1 - seg(dk, 0.55, 0.92)) + 0.0005
  const ballAt: V3 = dropRun.busy && dk < 0.16 ? along([0, 0.08, 0.16], [[PLATE[0] + 0.02, Y + 0.008, PLATE[2]], [TROUGH[0] - 0.05, Y + 0.18, TROUGH[2]], [TROUGH[0] - 0.05, WATER_Y + 0.002, TROUGH[2]]], dk / 0.16) : [TROUGH[0] - 0.05 + Math.sin(swim * 9) * 0.06 + swim * 0.06, WATER_Y + 0.002, TROUGH[2] + Math.sin(swim * 13 + 1) * 0.05]
  const pink = dropped || dropRun.busy ? Math.min(1, (dropped ? 1 : seg(dk, 0.2, 1)) * 1) : 0
  const water = `#${new THREE.Color('#d6e8ec').lerp(new THREE.Color('#f07aa8'), pink * 0.75).getHexString()}`
  const fiveOn = dropped ? 5 : dropRun.busy ? Math.floor(seg(dk, 0.18, 0.9) * 5.99) : 0
  // —— 铝箔收集 ——
  const fk = foilRun.busy ? foilRun.k : collected ? 1 : 0
  const gas = (collected ? 1 : seg(fk, 0.25, 0.95)) * R.vH2
  const showCyl = mode === 'foil' && (task?.id === 'gas' || collected || T.done.gas) || foilRun.busy || fireRun.busy
  const ik = fireRun.busy ? fireRun.k : lit ? 1 : 0
  const cylBase: V3 = [CYLP[0], WATER_Y - 0.045, CYLP[2]]
  const flameTop: V3 = [TRI[0], Y + LAMP_TOP + 0.1, TRI[2] + 0.06]
  const cylAt: V3 = fireRun.busy ? along([0, 0.15, 0.45, 0.85, 1], [cylBase, [cylBase[0], Y + 0.33, cylBase[2]], [flameTop[0], flameTop[1], flameTop[2]], [flameTop[0], flameTop[1], flameTop[2]], [flameTop[0], flameTop[1], flameTop[2]]], ik) : lit ? flameTop : cylBase
  const pop = fireRun.busy ? Math.max(0, 1 - Math.abs(ik - 0.62) / 0.06) : 0
  const lampLit = heatRun.busy ? lampOn : fireRun.busy ? 1 : lit ? 1 : 0

  const labels: Label[] = [
    { id: 'nJ', at: [JAR[0], Y - 0.005, JAR[2] + 0.05], ax: 0.5, name: true, className: 'scene-name', children: '煤油里的钠' },
    { id: 'nC', at: [TRI[0], Y - 0.005, TRI[2] + 0.07], ax: 0.5, name: true, className: 'scene-name', children: '坩埚和酒精灯' },
    { id: 'nT', at: [TROUGH[0], Y - 0.005, TROUGH[2] + 0.11], ax: 0.5, name: true, className: 'scene-name', children: '水槽（滴了酚酞）' },
    ...(cutRun.busy && ck > 0.6 || (cut && !heatRun.busy && task?.id === 'heat') ? [{ id: 'cf', at: [PLATE[0] + 0.03, Y + 0.04, PLATE[2]] as V3, ax: 0, className: 'scene-tag key -translate-y-1/2', children: <><small>切面</small>{fresh > 0.5 ? '银白色、有光泽' : '变暗了'}</> }] : []),
    ...(heatRun.busy && hk > 0.42 || (heated && task?.id === 'water' && !atWater) ? [{ id: 'hf', at: [TRI[0] + 0.05, crucY + 0.06, TRI[2]] as V3, ax: 0, className: 'scene-tag key -translate-y-1/2', children: <><small>{hk < 0.85 ? '火焰' : '生成物'}</small>{hk < 0.85 ? '黄色' : '淡黄色固体'}</> }] : []),
    ...(dropRun.busy && dk > 0.2 ? [{ id: 'ss', at: [ballAt[0], WATER_Y + 0.04, ballAt[2]] as V3, ax: 0.5, className: 'scene-tag -translate-y-full', children: '嘶嘶' }] : []),
    ...(peek && !atWater ? [] : peek ? [{ id: 'pk', at: [TROUGH[0] - 0.12, WATER_Y + 0.07, TROUGH[2]] as V3, ax: 0, className: 'scene-tag key -translate-y-full', children: '浮：密度比水小；熔：放热、熔点低；游：放出气体；响：反应剧烈' }] : []),
    ...(showCyl && (foilRun.busy || collected) && !fireRun.busy && !lit ? [{ id: 'gv', at: [CYLP[0] + 0.03, WATER_Y + 0.15, CYLP[2]] as V3, ax: 0, className: 'scene-tag key -translate-y-1/2', children: <><small>气体</small>{fix(gas, 0)} mL</> }] : []),
    ...(fireRun.busy && pop > 0.05 || lit && task?.id === 'ask' ? [{ id: 'pp', at: [flameTop[0] + 0.05, flameTop[1] + 0.08, flameTop[2]] as V3, ax: 0, className: 'scene-tag key -translate-y-1/2', children: '“噗”：是氢气' }] : []),
  ]
  return (
    <LabShell title="海水里的化学" lessons={LESSONS} current="2" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['2'], VOICE)} actionsLabel="钠"
      stage={<Place at={atWater ? 'l2w' : heatRun.busy ? 'l2h' : 'l2'} labels={labels}>
        <group position={JAR}><KeroseneJar /></group>
        {/* 玻璃片上垫着滤纸 */}
        <group position={[PLATE[0], Y, PLATE[2]]}><GlassPlate s={0.09} /></group>
        <mesh position={[PLATE[0], Y + 0.0035, PLATE[2]]} rotation-x={-Math.PI / 2} receiveShadow><circleGeometry args={[0.035, 32]} /><meshStandardMaterial color="#f4f2ea" roughness={1} /></mesh>
        {showLump && !(heatRun.busy || heated) && <group position={lumpAt}><NaLump s={1.2} cut={ck > 0.55} fresh={fresh} /></group>}
        {(cut || cutRun.busy) && ck > 0.55 && !(heatRun.busy || heated) && <group position={[lumpAt[0] + 0.03, lumpAt[1], lumpAt[2] + 0.002]}><NaLump s={0.7} /></group>}
        {/* 镊子：切之前夹着钠出瓶，之后放在玻璃片边 */}
        <group position={cutRun.busy && ck < 0.36 ? [lumpAt[0], lumpAt[1] + 0.004, lumpAt[2]] : [PLATE[0] - 0.02, Y + 0.004, PLATE[2] + 0.07]} rotation={cutRun.busy && ck < 0.36 ? [0, 0, 0] : [0, 0.3, Math.PI / 2]}>
          <Tweezers />
          {cutRun.busy && ck < 0.36 && <group position-y={0.09}><GripV /></group>}
        </group>
        <group position={[PLATE[0] + 0.012, Y + 0.006 + 0.035 * (1 - knifeK), PLATE[2] - 0.004]} rotation={cutRun.busy && ck > 0.3 && ck < 0.75 ? [Math.PI / 2, Math.PI, 0] : [Math.PI / 2, 0, 0.5]}>
          <group position={cutRun.busy && ck > 0.3 && ck < 0.75 ? [0, 0, 0] : [0.02, 0.06, 0.0]}><Knife /></group>
          {cutRun.busy && ck > 0.3 && ck < 0.75 && <group position={[0.11, 0.012, 0]} rotation-x={-Math.PI / 2}><GripV turn={0.4} /></group>}
        </group>
        {/* 三脚架、泥三角、坩埚；酒精灯 */}
        <group position={TRI}><Tripod h={0.14} r={0.045} /><group position-y={0.142}><ClayTriangle r={0.032} /></group></group>
        <group position={[TRI[0], crucY - 0.012, TRI[2]]}><Crucible /></group>
        <group position={[TRI[0], Y, TRI[2] + 0.002]}><Lamp lit={lampLit} /></group>
        {(heatRun.busy || heated) && <group position={heatLump}>
          {melt < 1 && !(ash > 0) && <NaLump s={0.7 * (1 - melt * 0.4)} />}
          {melt > 0 && ash < 1 && <mesh position-y={0.004}><sphereGeometry args={[0.0042, 20, 14]} /><meshStandardMaterial color="#f2f3f4" metalness={1} roughness={0.08} /></mesh>}
          {ash > 0 && <mesh position-y={0.003} scale={[1, 0.5, 1]}><sphereGeometry args={[0.009 * ash + 0.002, 16, 10]} /><meshStandardMaterial color="#e9d27a" roughness={0.9} /></mesh>}
          <Flame at={[0, 0.006, 0]} w={0.04} h={0.085} kind="sodium" level={burn} light={burn > 0 ? 0.25 : 0} lightColor="#ffcf4a" />
          <Puffs at={[0, 0.03, 0]} on={burn > 0.2} opt={SMOKE.white(0.02)} seed={3} />
        </group>}
        {heatRun.busy && hk < 0.14 && <group position={[heatLump[0], heatLump[1] + 0.004, heatLump[2]]}><Tweezers /><group position-y={0.09}><GripV /></group></group>}
        {/* 水槽 */}
        <group position={TROUGH}><Trough w={TW.w} d={TW.d} h={TW.h} water={TW.water} color={water} /></group>
        <group position={[X - 0.01, Y, Z + 0.1]}><DropBottle name="酚酞" brown={false} liquid="#eef0ee" band="#b5372b" /></group>
        {(dropRun.busy && dk > 0) && <group position={ballAt} onClick={e => { e.stopPropagation(); setPeek(p => !p) }}>
          {dk < 0.16 ? <NaLump s={0.5} /> : <mesh position-y={-ballR * 0.3}><sphereGeometry args={[ballR, 18, 12]} /><meshStandardMaterial color="#f2f3f4" metalness={1} roughness={0.08} /></mesh>}
          {dk > 0.16 && <Puffs at={[0, 0.003, 0]} on={dk < 0.9} opt={{ ...SMOKE.steam(0.012), rate: 18, opacity: 0.25 }} seed={2} />}
        </group>}
        {dropRun.busy && dk > 0.16 && <Ripples at={ballAt} />}
        {/* 铝箔包和倒扣的量筒 */}
        {showCyl && <>
          <group position={cylAt}><Cylinder inverted gas={gas} water={water} /></group>
          {!fireRun.busy && !lit && <mesh position={[CYLP[0], Y + 0.012, CYLP[2]]} castShadow><boxGeometry args={[0.03, 0.006, 0.02]} /><meshStandardMaterial color="#9aa0a6" metalness={0.5} roughness={0.35} /></mesh>}
          {!fireRun.busy && !lit && foilRun.busy && <FoilBubbles at={[CYLP[0], Y + 0.015, CYLP[2]]} top={WATER_Y - 0.01 - (Y + 0.015)} k={fk} />}
          {fireRun.busy && ik > 0.04 && ik < 0.96 && <group position={[cylAt[0], cylAt[1] + CYL.h * 0.45, cylAt[2]]}><GripV /></group>}
          <Flame at={[flameTop[0], flameTop[1] + 0.004, flameTop[2]]} w={0.04 * pop + 0.001} h={0.05 * pop + 0.001} kind="pale" level={pop} light={pop > 0 ? 0.8 : 0} lightColor="#e8eeff" />
        </>}
      </Place>}
      lesson={<LessonBlock no="2" title="钠" concept="钠很活泼，遇水放出氢气" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>钠是银白色的金属，质软，能用小刀切开；密度比水小，熔点低。钠很活泼，所以保存在煤油里。</p>
          <ul className="mt-2 flex flex-col gap-1 font-formula text-[14px] text-white/85">
            <li>常温：4Na + O₂ = 2Na₂O（切面变暗）</li>
            <li>加热：2Na + O₂ =(△) Na₂O₂（黄色火焰，淡黄色固体）</li>
            <li>和水：2Na + 2H₂O = 2NaOH + H₂↑</li>
          </ul>
          <p className="mt-3">工业上的钠是电解熔融的氯化钠得到的：2NaCl(熔融) =(电解) 2Na + Cl₂↑。</p>
          <p className="mt-3 text-[13.5px] text-white/65">收集到的气体按标准状况下的体积显示。铝箔也会和生成的氢氧化钠溶液反应，实际收集到的会比 112 mL 多一些，这里不计。</p>
        </>} />}
      finale={T.finale && (
        <Panel className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">钠的性质都看过了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">钠浮在水上、熔成小球、放出氢气、生成氢氧化钠</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">它太活泼，只能存放在煤油里；钠着火要用干燥的沙土盖灭。</p>
        </Panel>
      )}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">量筒里收集到的气体</div>
            <div className="mt-1 text-[46px] leading-none font-bold tabular-nums">{mode === 'foil' && (foilRun.busy || collected) ? fix(gas, 0) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">mL</span></div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="m(Na)" value={fix(NA.sample, 2)} unit="g" />
            <ParamTile symbol="n(Na)" value={sig3(R.nNa)} unit="mol" />
            <ParamTile symbol="n(H₂)" value={collected ? fix(R.nH2, 5) : '—'} unit="mol" />
            <ParamTile symbol="n(NaOH)" value={collected ? sig3(R.nNaOH) : '—'} unit="mol" />
          </div>
          <p className="mt-2 font-formula text-[13.5px] text-white/65">2Na + 2H₂O = 2NaOH + H₂↑</p>
          <h2 className="mt-4 text-[12.5px] text-white/55">钠投进水里</h2>
          <div className="mt-1 flex flex-col">{FIVE.map((f, i) => <Row key={f.k} name={<span><b className="mr-1.5">{f.k}</b><span className="text-[13px]">{f.why.split('：')[1]}</span></span>} value={i < fiveOn ? '✓' : ''} dim={i >= fiveOn} />)}</div>
          {T.done.gas && <Ask q="钠着火了，能不能用水灭？" options={['能', '不能']} answer={1} done={!!T.done.ask} pulse={next === 'ask'} onRight={() => T.check(id => id === 'ask')} why="不能。钠和水剧烈反应放出氢气，火会更大；要用干燥的沙土盖灭。" />}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'cut'} pulse={next === 'cut'} onClick={() => cutRun.run()} disabled={busy || cut}>切一块</LabButton>
        <LabButton primary={next === 'heat'} pulse={next === 'heat'} onClick={() => heatRun.run()} disabled={busy || !cut || heated}>加热</LabButton>
        <LabButton primary={next === 'drop' || next === 'fire'} pulse={next === 'drop' || next === 'fire'} onClick={() => { if (collected && mode === 'foil') fireRun.run(); else if (mode === 'foil') foilRun.run(); else dropRun.run() }} disabled={busy || !heated || (mode === 'direct' && dropped) || (mode === 'foil' && lit)}>{collected && mode === 'foil' ? '点燃检验' : '投入水中'}</LabButton>
      </>}
      extras={
        <Control label="怎样投">
          <Segmented label="怎样投" pulse={next === 'mode'} want={task?.id === 'gas' ? 'foil' : 'direct'} value={mode} disabled={busy} onChange={k => choose(k as Mode)} options={[{ value: 'direct', label: '直接投入' }, { value: 'foil', label: '包上铝箔收集气体' }]} />
        </Control>
      }
    />
  )
}

/** 小球游过时水面上的一圈圈涟漪 */
function Ripples({ at }: { at: V3 }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { const g = ref.current; if (!g) return; g.children.forEach((c, i) => { const t = (clock.elapsedTime * 1.6 + i / 3) % 1; c.scale.setScalar(0.004 + t * 0.02); ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - t) }) })
  return <group ref={ref} position={[at[0], WATER_Y + 0.0012, at[2]]}>{[0, 1, 2].map(i => <mesh key={i} rotation-x={-Math.PI / 2} renderOrder={7}><ringGeometry args={[0.9, 1, 32]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.4} depthWrite={false} /></mesh>)}</group>
}
/** 铝箔包上冒出的气泡：一串串升进倒扣的量筒 */
function FoilBubbles({ at, top, k }: { at: V3; top: number; k: number }) {
  const seeds = useMemo(() => Array.from({ length: 16 }, (_, i) => ({ x: ((i * 7) % 5 - 2) * 0.0025, z: ((i * 3) % 5 - 2) * 0.0025, u: (i * 0.37) % 1, v: 0.5 + (i * 0.29) % 0.5 })), [])
  const ref = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, d) => { const m = ref.current; if (!m) return; seeds.forEach((s, i) => { s.u = (s.u + Math.min(d, 1 / 30) * s.v) % 1; o.position.set(at[0] + s.x, at[1] + s.u * top * (1 - k * 0.6), at[2] + s.z); o.scale.setScalar(0.0014 * (0.7 + s.u) * (k < 0.95 ? 1 : 0)); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }); m.instanceMatrix.needsUpdate = true })
  return <instancedMesh ref={ref} args={[undefined, undefined, 16]} renderOrder={10} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.85} depthWrite={false} /></instancedMesh>
}
