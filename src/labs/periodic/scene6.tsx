// 元素周期律 · 第 6 课的器材：墙第 3 行前的长台，从左到右三处。
// 左：铁架台夹着一支试管（滴了酚酞的冷水），下面一盏酒精灯，旁边一卷打磨过的镁条；
// 中：试管架上四支试管，两支盛氯化铝溶液、两支盛氯化镁溶液，后面一排滴瓶：氨水、盐酸、氢氧化钠溶液；
// 右：四只细口瓶：硅酸、磷酸、硫酸、高氯酸，先是乱放的，按“排一排”按酸性从弱到强排好。
// 墙上第 3 行八格里各有一只小原子模型，大小按原子半径（氩不参加比较，画得暗一些）。
import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import { Metal, lathe, shell, type Label } from '@/lab-kit'
import { DropBottle, Dropper, Glass, Glove, IronStand, LOOK, LiquidMat, NarrowBottle, TestTube, TubeRack, TUBE, type Look } from './gear'
import { Bubbles, Drop } from './fx'
import { AtomMini } from './atom'
import { ACIDS, HYDROXIDE, radius, shells, type L6Key } from './physics'
import { cellAt } from './wall'
import { M, Place, ST, TOP, type SpotKey, type V3 } from './world'
import { ease, lerp, liftPath, mixHex, seg } from './parts'

const u = (v: number) => v * M
const X = u(ST.l6[0]), Z0 = u(ST.l6[1]), Y = u(TOP)
// 镁和水
export const MG: V3 = [X - u(0.6), Y, Z0 + u(0.02)]
const MGTUBE: V3 = [MG[0], Y + u(0.17), MG[2] + u(0.0)]
export const MG_T = { drop: 1.4, cold: 3.6, light: 4.4, boil: 6.5, end: 10 }
// 两种氢氧化物
const RACK: V3 = [X - u(0.02), Y, Z0 + u(0.06)]
const GAP = 0.05
export const TUBES4: V3[] = [0, 1, 2, 3].map(i => [RACK[0] + u((i - 1.5) * GAP), Y + u(0.014), RACK[2]])
const DB = { nh3: [X - u(0.12), Y, Z0 - u(0.14)] as V3, hcl: [X + u(0.0), Y, Z0 - u(0.16)] as V3, naoh: [X + u(0.12), Y, Z0 - u(0.14)] as V3 }
export const HY_T = { pre: [0.4, 1.6], acid: 3.2, base: 4.6, end: 7.4 }
// 四种酸
const ACID0: V3 = [X + u(0.6), Y, Z0 - u(0.02)]
const SHUFFLE = [16, 14, 17, 15]
export const acidAt = (slot: number): V3 => [ACID0[0] + u((slot - 1.5) * 0.085), Y, ACID0[2]]

/** 酒精灯：玻璃灯身装着酒精，瓷灯芯管，棉灯芯；fire 0–1 是火焰 */
function Lamp({ fire, t }: { fire: number; t: number }) {
  const g = useMemo(() => ({
    body: shell([[0, 0], [u(0.034), 0], [u(0.04), u(0.012)], [u(0.04), u(0.04)], [u(0.026), u(0.058)], [u(0.012), u(0.064)]], u(0.002), { segs: 40 }),
    collar: lathe([[0, u(0.06)], [u(0.013), u(0.06)], [u(0.013), u(0.07)], [u(0.007), u(0.072)], [0, u(0.072)]] as [number, number][], { segs: 24 }),
  }), [])
  const flick = 1 + Math.sin(t * 23) * 0.06 + Math.sin(t * 37) * 0.04
  return <group>
    <mesh geometry={g.body} renderOrder={6}><Glass opacity={0.25} /></mesh>
    <mesh position-y={u(0.018)} renderOrder={5}><cylinderGeometry args={[u(0.035), u(0.037), u(0.03), 32]} /><LiquidMat color="#e8eef0" opacity={0.3} /></mesh>
    <mesh geometry={g.collar}><meshPhysicalMaterial color="#f2f1ec" roughness={0.3} clearcoat={0.6} /></mesh>
    <mesh position-y={u(0.077)}><cylinderGeometry args={[u(0.003), u(0.004), u(0.01), 12]} /><meshStandardMaterial color="#efe6cf" roughness={0.9} /></mesh>
    {fire > 0.01 && <group position-y={u(0.082)} scale={[fire, fire * flick, fire]}>
      <mesh position-y={u(0.02)}><coneGeometry args={[u(0.009), u(0.045), 16]} /><meshBasicMaterial color="#ffb347" transparent opacity={0.55} toneMapped={false} depthWrite={false} /></mesh>
      <mesh position-y={u(0.012)}><coneGeometry args={[u(0.005), u(0.022), 12]} /><meshBasicMaterial color="#7fb2ff" transparent opacity={0.65} toneMapped={false} depthWrite={false} /></mesh>
      <pointLight position-y={u(0.03)} intensity={5 * fire} distance={u(0.6)} color="#ffb060" />
    </group>}
  </group>
}

/** 戴手套的手拿着一支滴管：从 a 挪到 b 上方。k 0–1 */
function Hand({ at, look }: { at: V3; look: Look }) {
  return <group position={at}><Dropper fill={0.4} look={look} /><group position-y={u(0.105)}><Glove s={0.0055 * M} /></group></group>
}

export interface S6 { exp: L6Key; t: number | null; done: L6Key[]; sorted: boolean }
export default function Scene6({ view, s, labels }: { view: SpotKey; s: S6; labels: Label[] }) {
  return <Place at={view} labels={labels}><Gear s={s} /><Row /></Place>
}

/** 墙上第 3 行：钠到氩八格里的小原子模型 */
function Row() {
  return <>{[11, 12, 13, 14, 15, 16, 17, 18].map(z => { const s = shells(z), r = radius(z); return <AtomMini key={z} at={cellAt(z, 0.1)} r={(r ?? 0.1) * 1.05} shells={s} dim={!r} spin={0.4} /> })}</>
}

function Gear({ s }: { s: S6 }) {
  const { exp, t, done, sorted } = s
  const x = t ?? 0
  // ---- 镁和水 ----
  const mgRun = exp === 'mg' && t !== null, mgDone = done.includes('mg')
  const stripIn = mgDone ? 1 : mgRun ? ease(seg(x, 0.3, MG_T.drop)) : 0
  const fire = mgDone ? 0 : mgRun ? ease(seg(x, MG_T.cold, MG_T.light)) : 0
  const pinkMg = mgDone ? 0.3 : mgRun ? 0.3 * ease(seg(x, MG_T.boil, MG_T.end - 0.5)) : 0
  const boil = mgRun && x > MG_T.boil - 0.6
  // ---- 氢氧化物 ----
  const pair = exp === 'al' ? 0 : exp === 'mgoh' ? 2 : -1
  const run = (pair >= 0 && t !== null) ? x : -1
  const tubeLook = (i: number): { look: Look; cloud: number } => {
    const al = i < 2, key: L6Key = al ? 'al' : 'mgoh'
    const fin = done.includes(key), live = run >= 0 && Math.floor(i / 2) * 2 === pair
    const cloud = fin ? (i % 2 === 1 && !al ? 1 : 0) : live ? ease(seg(run, HY_T.pre[0], HY_T.pre[1] + 0.8)) * (1 - (i % 2 === 0 || al ? ease(seg(run, (i % 2 ? HY_T.base : HY_T.acid) + 0.5, (i % 2 ? HY_T.base : HY_T.acid) + 2.2)) : 0)) : 0
    return { look: { color: mixHex('#c4dbe2', '#f4f4f0', cloud), opacity: 0.4 + 0.45 * cloud, vivid: false }, cloud }
  }
  // 滴管的路线：先给这一对试管各滴氨水（或氢氧化钠），再左管滴盐酸、右管滴氢氧化钠
  const handAt = (): { at: V3; look: Look } | null => {
    if (run < 0 || run > HY_T.end - 1.2) return null
    const a = TUBES4[pair], b = TUBES4[pair + 1], top = (p: V3): V3 => [p[0], p[1] + u(TUBE.h + 0.035), p[2]]
    const src = run < HY_T.acid - 0.6 ? (exp === 'al' ? DB.nh3 : DB.naoh) : run < HY_T.base - 0.6 ? DB.hcl : DB.naoh
    const look = src === DB.hcl ? LOOK.clear : LOOK.clear
    const from: V3 = [src[0], src[1] + u(0.12), src[2]]
    if (run < HY_T.pre[0]) return { at: liftPath(from, top(a), from[1], run / HY_T.pre[0]), look }
    if (run < HY_T.pre[1]) return { at: liftPath(top(a), top(b), top(a)[1], seg(run, HY_T.pre[0] + 0.3, HY_T.pre[1])), look }
    if (run < HY_T.acid) return { at: liftPath(top(b), top(a), top(a)[1] + u(0.03), seg(run, HY_T.pre[1] + 0.3, HY_T.acid - 0.2)), look }
    if (run < HY_T.base) return { at: liftPath(top(a), top(b), top(a)[1] + u(0.03), seg(run, HY_T.acid + 0.4, HY_T.base - 0.2)), look }
    return { at: top(b), look }
  }
  const hand = handAt()
  const drops = run < 0 ? [] : [HY_T.pre[0], HY_T.pre[1] + 0.1, HY_T.acid, HY_T.base].map((d, k) => ({ i: pair + (k === 1 || k === 3 ? 1 : 0), t: (run - d) / 0.55 }))
  // ---- 四种酸 ----
  const order = (z: number) => sorted ? ACIDS.indexOf(z) : SHUFFLE.indexOf(z)
  const acidRun = exp === 'acid' && t !== null
  const acidPos = (z: number): V3 => {
    if (!acidRun || done.includes('acid')) return acidAt(order(z))
    const i = ACIDS.indexOf(z), d0 = i * 0.7, k = seg(x, d0, d0 + 1.4)
    return liftPath(acidAt(SHUFFLE.indexOf(z)), acidAt(i), Y + u(0.06), k)
  }
  return <>
    {/* 镁和水 */}
    <group position={MG}><IronStand rodH={0.4} rodZ={-0.07} w={0.13} d={0.2} /></group>
    <group position={[MG[0], MGTUBE[1] + u(0.12), MG[2] - u(0.07)]}>
      <mesh position={[0, 0, u(0.035)]} rotation-x={Math.PI / 2}><cylinderGeometry args={[u(0.004), u(0.004), u(0.07), 12]} /><Metal kind="steel" /></mesh>
      <RoundedBox args={[u(0.03), u(0.018), u(0.02)]} radius={u(0.004)} position={[0, 0, u(0.07)]}><meshStandardMaterial color="#2b2f33" roughness={0.5} /></RoundedBox>
    </group>
    <group position={MGTUBE}>
      <TestTube fill={0.38} look={pinkMg > 0.02 ? { color: mixHex('#c4dbe2', '#e0407e', pinkMg / 0.5), opacity: 0.35 + pinkMg * 0.6, vivid: true } : { color: '#c4dbe2', opacity: 0.38, vivid: false }} />
      <mesh position={[0, u(0.03 + 0.12 * (1 - stripIn)), 0]} rotation-z={0.15}><boxGeometry args={[u(0.004), u(0.06), u(0.0008)]} /><Metal kind="aluminum" grain="brushed" rough={0.3} /></mesh>
      <Bubbles at={[0, u(0.015), 0]} top={u(0.05)} on={boil} rate={30} r={u(0.0012)} spread={u(0.005)} speed={u(0.05)} />
    </group>
    <group position={[MG[0], Y, MG[2]]}><Lamp fire={fire} t={x} /></group>
    {/* 两种氢氧化物 */}
    <group position={RACK}><TubeRack n={4} gap={GAP} pegs={0} /></group>
    {TUBES4.map((p, i) => { const L = tubeLook(i); return <group key={i} position={p}><TestTube fill={0.55} look={L.look} />{L.cloud > 0.1 && Array.from({ length: 10 }, (_, k) => <mesh key={k} position={[u(Math.sin(k * 2.1) * 0.005), u(0.02 + (k % 5) * 0.016), u(Math.cos(k * 1.7) * 0.005)]} scale={L.cloud}><sphereGeometry args={[u(0.0035), 8, 6]} /><meshStandardMaterial color="#ffffff" roughness={0.9} transparent opacity={0.8} /></mesh>)}</group> })}
    <group position={DB.nh3}><DropBottle label="氨水" look={LOOK.clear} dropper={!(hand && exp === 'al' && run < HY_T.acid - 0.6)} /></group>
    <group position={DB.hcl}><DropBottle label="盐酸" look={LOOK.clear} dropper={!(hand && run >= HY_T.acid - 0.6 && run < HY_T.base - 0.6)} /></group>
    <group position={DB.naoh}><DropBottle label="NaOH" look={LOOK.clear} dropper={!(hand && ((exp === 'mgoh' && run < HY_T.acid - 0.6) || run >= HY_T.base - 0.6))} /></group>
    <group position={[X - u(0.2), Y, Z0 - u(0.2)]}><NarrowBottle label="AlCl₃" sub="溶液" /></group>
    <group position={[X + u(0.2), Y, Z0 - u(0.2)]}><NarrowBottle label="MgCl₂" sub="溶液" /></group>
    {hand && <Hand at={hand.at} look={hand.look} />}
    {drops.map((d, k) => <Drop key={k} at={[TUBES4[d.i][0], TUBES4[d.i][1] + u(TUBE.h + 0.035), TUBES4[d.i][2]]} drop={u(0.09)} t={d.t} r={u(0.0028)} />)}
    {/* 四种酸 */}
    {ACIDS.map(z => <group key={z} position={acidPos(z)}><NarrowBottle label={HYDROXIDE[z].f} band={['#8a9aa6', '#5b8fb3', '#2f6fb3', '#1f4e79'][ACIDS.indexOf(z)]} /></group>)}
  </>
}
