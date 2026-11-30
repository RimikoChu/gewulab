// 元素周期律 · 拓展课的器材：三个角落。
// 1. 防爆展柜：厚玻璃罩里一只小水槽、一盘封好的金属粒，一台小机械手把铷、铯各一粒投进水里。
// 2. 墙的右半部：沿着金属和非金属的分界线描一道光；台上一块导电性实验板（两节电池、小灯泡、两只鳄鱼夹），依次夹进铜片、硅片、硫块。
// 3. 东墙的灯带：七条，一个周期一条，长短按这一周期有几种元素。
import { useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Metal, Rod, shell, type Label } from '@/lab-kit'
import { Glass, LiquidMat, NarrowBottle } from './gear'
import { Bubbles, Puffs } from './fx'
import { CONDUCT, periodLength, type ConductKey } from './physics'
import { CELL, CellGlow, cellAt, cellM } from './wall'
import { M, Place, ST, STRIP, TOP, type SpotKey, type V3 } from './world'
import { ease, liftPath, mixHex, seg } from './parts'

const u = (v: number) => v * M
// ---------- 防爆展柜 ----------
const BX = u(ST.x1[0]), BZ = u(ST.x1[1]), BY = u(TOP)
const POOL: V3 = [BX + u(0.12), BY, BZ + u(0.05)]
const DISH: V3 = [BX - u(0.3), BY, BZ + u(0.12)]
export const DROP_X = { pick: 1.2, move: 2.6, drop: 3.0, back: 4.2, end: 8 }
function Arm({ at }: { at: V3 }) {
  const base: V3 = [BX - u(0.12), BY + u(0.08), BZ - u(0.18)], el: V3 = [(base[0] + at[0]) / 2 - u(0.02), Math.max(base[1], at[1]) + u(0.16), (base[2] + at[2]) / 2 - u(0.05)]
  const wrist: V3 = [at[0], at[1] + u(0.04), at[2]]
  return <>
    <mesh position={[base[0], BY + u(0.006), base[2]]} castShadow receiveShadow><cylinderGeometry args={[u(0.085), u(0.09), u(0.012), 40]} /><Metal kind="aluminum" grain="turned" /></mesh>
    <mesh position={[base[0], BY + u(0.04), base[2]]} castShadow><cylinderGeometry args={[u(0.06), u(0.07), u(0.06), 32]} /><meshPhysicalMaterial color="#e9ebea" roughness={0.35} clearcoat={0.4} /></mesh>
    <mesh position={[base[0], BY + u(0.075), base[2]]} castShadow><sphereGeometry args={[u(0.03), 24, 16]} /><meshStandardMaterial color="#2b2f33" roughness={0.4} /></mesh>
    <mesh position={wrist} castShadow><sphereGeometry args={[u(0.016), 20, 14]} /><meshStandardMaterial color="#2b2f33" roughness={0.4} /></mesh>
    <Rod from={base} to={el} r={u(0.016)}><meshPhysicalMaterial color="#e9ebea" roughness={0.35} clearcoat={0.4} /></Rod>
    <Rod from={el} to={[at[0], at[1] + u(0.04), at[2]]} r={u(0.012)}><meshPhysicalMaterial color="#e9ebea" roughness={0.35} clearcoat={0.4} /></Rod>
    <mesh position={el} castShadow><sphereGeometry args={[u(0.024), 20, 14]} /><meshStandardMaterial color="#e08a1e" roughness={0.4} /></mesh>
    <group position={at}>{[-1, 1].map(s => <mesh key={s} position={[s * u(0.008), u(0.02), 0]}><boxGeometry args={[u(0.004), u(0.04), u(0.012)]} /><Metal kind="stainless" grain="brushed" /></mesh>)}</group>
  </>
}
function Blast({ n, t }: { n: number; t: number | null }) {
  const g = useMemo(() => shell([[0, 0], [u(0.1), 0], [u(0.11), u(0.01)], [u(0.11), u(0.066)], [u(0.113), u(0.07)]], u(0.006), { segs: 64 }), [])
  const x = t ?? 99
  const which = n - (t !== null ? 1 : 0)            // 正在投第几粒（0 铷，1 铯）
  const k1 = ease(seg(x, 0, DROP_X.pick)), k2 = seg(x, DROP_X.pick, DROP_X.move), k3 = ease(seg(x, DROP_X.back, DROP_X.back + 1.2))
  const over: V3 = [POOL[0], BY + u(0.16), POOL[2]], rest: V3 = [DISH[0] + u(0.1), BY + u(0.2), DISH[2] - u(0.05)]
  const at: V3 = t === null ? rest : x < DROP_X.pick ? liftPath(rest, [DISH[0], BY + u(0.03), DISH[2]], BY + u(0.2), k1) : x < DROP_X.move ? liftPath([DISH[0], BY + u(0.03), DISH[2]], over, BY + u(0.2), k2) : x < DROP_X.back ? over : liftPath(over, rest, BY + u(0.2), k3)
  const live = t !== null && x > DROP_X.drop && x < DROP_X.end - 0.3
  const lvl = which === 0 ? 1 : 1.4, burn = live ? Math.max(0, 1 - (x - DROP_X.drop) / 4.5) : 0
  const swim: V3 = [POOL[0] + u(0.04 * Math.sin(x * 3.1 * lvl)), BY + u(0.05), POOL[2] + u(0.035 * Math.sin(x * 2.3 * lvl + 1))]
  const pink = Math.min(1, n * 0.35 + (live ? (x - DROP_X.drop) / 6 : 0))
  return <>
    <group position={POOL}>
      <mesh geometry={g} renderOrder={6}><Glass opacity={0.2} /></mesh>
      <mesh position-y={u(0.026)} renderOrder={5}><cylinderGeometry args={[u(0.105), u(0.105), u(0.044), 48]} /><LiquidMat color={mixHex('#cfe4ea', '#e0407e', pink)} opacity={0.3 + pink * 0.35} vivid={pink > 0.1} /></mesh>
    </group>
    {/* 柜里的试剂：两只棕色瓶装着泡在煤油里的铷、铯，一瓶煤油 */}
    {(['铷', '铯', '煤油'] as const).map((n, i) => <group key={n} position={[DISH[0] - u(0.05) + u(i * 0.09), BY, DISH[2] - u(0.2)]}><NarrowBottle label={n} band={i < 2 ? '#c8372d' : '#6a7a84'} brown={i < 2} look={{ color: '#efe2a6', opacity: 0.3, vivid: false }} /></group>)}
    {/* 一盘切好的金属粒：铷、铯 */}
    <mesh position={DISH} castShadow receiveShadow><cylinderGeometry args={[u(0.06), u(0.055), u(0.015), 32]} /><meshPhysicalMaterial color="#1c2024" roughness={0.3} clearcoat={0.6} /></mesh>
    {[0, 1].map(i => i >= which + (t !== null && x > DROP_X.pick ? 1 : 0) && <mesh key={i} position={[DISH[0] + u((i - 0.5) * 0.04), BY + u(0.022), DISH[2]]}><sphereGeometry args={[u(0.008), 16, 12]} /><meshStandardMaterial color="#d8cfa8" metalness={0.6} roughness={0.35} /></mesh>)}
    <Arm at={at} />
    {t !== null && x > DROP_X.pick && x < DROP_X.drop && <mesh position={[at[0], at[1] + u(0.004), at[2]]}><sphereGeometry args={[u(0.008), 16, 12]} /><meshStandardMaterial color="#d8cfa8" metalness={0.6} roughness={0.35} /></mesh>}
    {live && burn > 0.02 && <>
      <mesh position={swim}><sphereGeometry args={[u(0.007 * (0.4 + 0.6 * burn)), 16, 12]} /><Metal kind="chrome" /></mesh>
      <mesh position={[swim[0], swim[1] + u(0.02), swim[2]]} scale={[1.2 * lvl, (2.2 + Math.sin(x * 40) * 0.4) * lvl, 1.2 * lvl]}><sphereGeometry args={[u(0.01), 16, 12]} /><meshBasicMaterial color={which === 0 ? '#e7a6ff' : '#b6c4ff'} transparent opacity={0.75} toneMapped={false} depthWrite={false} /></mesh>
      <pointLight position={[swim[0], swim[1] + u(0.04), swim[2]]} intensity={10 * lvl} distance={u(0.8)} color="#e0c0ff" />
      <Puffs at={[swim[0], swim[1] + u(0.02), swim[2]]} on opt={{ rate: 26 * lvl, life: 0.8, size: [u(0.008), u(0.04)], speed: u(0.12), color: '#f0e8ff', opacity: 0.5, spread: 0.6 }} seed={which + 3} />
      <Bubbles at={[swim[0], BY + u(0.01), swim[2]]} top={u(0.04)} on rate={60} r={u(0.002)} spread={u(0.02)} speed={u(0.06)} seed={which + 5} />
    </>}
  </>
}

// ---------- 导电性实验板 ----------
const TB: V3 = [u(ST.x2[0]), u(TOP), u(ST.x2[1])]
function Circuit({ sample, glow }: { sample: ConductKey | null; glow: number }) {
  const wire = (pts: V3[], color: string) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); return <mesh castShadow><tubeGeometry args={[c, 40, u(0.003), 8]} /><meshStandardMaterial color={color} roughness={0.5} /></mesh> }
  const p = (x: number, y: number, z: number): V3 => [TB[0] + u(x), TB[1] + u(y), TB[2] + u(z)]
  return <>
    <RoundedBox args={[u(0.5), u(0.02), u(0.3)]} radius={u(0.005)} position={p(0, 0.01, 0)} castShadow receiveShadow><meshStandardMaterial color="#b98a58" roughness={0.6} /></RoundedBox>
    {/* 电池盒和两节电池 */}
    <RoundedBox args={[u(0.13), u(0.03), u(0.07)]} radius={u(0.004)} position={p(-0.15, 0.035, -0.06)} castShadow><meshStandardMaterial color="#1d2024" roughness={0.5} /></RoundedBox>
    {[-0.016, 0.016].map(z => <mesh key={z} position={p(-0.15, 0.045, -0.06 + z)} rotation-z={Math.PI / 2}><cylinderGeometry args={[u(0.0145), u(0.0145), u(0.1), 24]} /><meshStandardMaterial color={z < 0 ? '#2a5fb0' : '#c8372d'} roughness={0.35} metalness={0.3} /></mesh>)}
    {/* 灯座和小灯泡 */}
    <mesh position={p(0.12, 0.035, -0.07)} castShadow><cylinderGeometry args={[u(0.025), u(0.028), u(0.03), 24]} /><meshStandardMaterial color="#e9e6dd" roughness={0.5} /></mesh>
    <mesh position={p(0.12, 0.056, -0.07)}><cylinderGeometry args={[u(0.009), u(0.009), u(0.014), 16]} /><Metal kind="brass" /></mesh>
    <mesh position={p(0.12, 0.078, -0.07)} renderOrder={7}><sphereGeometry args={[u(0.017), 24, 16]} /><meshPhysicalMaterial color={glow > 0 ? '#fff3c4' : '#eef4f5'} emissive="#ffcc66" emissiveIntensity={glow * 3} transparent opacity={0.6} roughness={0.05} clearcoat={1} depthWrite={false} /></mesh>
    {glow > 0 && <pointLight position={p(0.12, 0.09, -0.07)} intensity={glow * 8} distance={u(0.6)} color="#ffd890" />}
    {/* 两只鳄鱼夹，中间夹着样品 */}
    {[-1, 1].map(s => <group key={s} position={p(s * 0.045, 0.03, 0.07)} rotation-y={s > 0 ? Math.PI : 0}>
      <mesh position-x={-u(0.02)}><boxGeometry args={[u(0.04), u(0.008), u(0.01)]} /><Metal kind="steel" grain="brushed" /></mesh>
      <mesh position={[-u(0.045), 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[u(0.006), u(0.006), u(0.02), 12]} /><meshStandardMaterial color={s < 0 ? '#c8372d' : '#1d2024'} roughness={0.5} /></mesh>
    </group>)}
    {sample === 'cu' && <mesh position={p(0, 0.03, 0.07)}><boxGeometry args={[u(0.06), u(0.002), u(0.025)]} /><Metal kind="copper" grain="brushed" /></mesh>}
    {sample === 'si' && <mesh position={p(0, 0.03, 0.07)}><boxGeometry args={[u(0.06), u(0.002), u(0.03)]} /><meshPhysicalMaterial color="#4a5060" metalness={0.7} roughness={0.15} clearcoat={1} /></mesh>}
    {sample === 's' && <mesh position={p(0, 0.032, 0.07)}><boxGeometry args={[u(0.055), u(0.012), u(0.025)]} /><meshStandardMaterial color="#e6c93a" roughness={0.8} /></mesh>}
    {wire([p(-0.21, 0.04, -0.06), p(-0.24, 0.03, 0.02), p(-0.12, 0.025, 0.08), p(-0.07, 0.03, 0.07)], '#c8372d')}
    {wire([p(-0.09, 0.04, -0.06), p(0.0, 0.03, -0.1), p(0.09, 0.04, -0.07)], '#1d2024')}
    {wire([p(0.15, 0.04, -0.07), p(0.2, 0.03, 0.02), p(0.1, 0.025, 0.08), p(0.07, 0.03, 0.07)], '#1d2024')}
  </>
}

// ---------- 分界线 ----------
/** 金属和非金属的分界线：一条沿着格子边走的台阶线（列、行按格子的边算） */
const STAIR: [number, number][] = [[12.5, 1.5], [12.5, 2.5], [13.5, 2.5], [13.5, 3.5], [14.5, 3.5], [14.5, 4.5], [15.5, 4.5], [15.5, 5.5], [16.5, 5.5], [16.5, 6.5], [17.5, 6.5], [17.5, 7.5]]
function Border({ k }: { k: number }) {
  const pts = STAIR.map(([c, r]) => { const [x, y] = cellM(r, c); return [u(x), u(y), u(0.06)] as V3 })
  const n = (pts.length - 1) * Math.min(1, k)
  return <>{pts.slice(1).map((b, i) => { if (i >= n) return null; const a = pts[i], f = Math.min(1, n - i), e: V3 = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2]]; return <Rod key={i} from={a} to={e} r={u(0.018)}><meshBasicMaterial color="#ffcf5c" toneMapped={false} /></Rod> })}</>
}

// ---------- 灯带 ----------
function Strip({ lit }: { lit: number }) {
  return <>{Array.from({ length: 7 }, (_, i) => {
    const on = Math.max(0, Math.min(1, lit - i)), len = 6.6 * periodLength(i + 1) / 32 * on
    if (on <= 0) return null
    return <mesh key={i} position={[u(STRIP.x - 0.075), u(STRIP.y0 + (6 - i) * STRIP.gap), u(STRIP.z0) + u(len) / 2]}><boxGeometry args={[u(0.02), u(0.16), u(Math.max(0.01, len))]} /><meshBasicMaterial color={['#c9d1d6', '#5fd0b4', '#5fd0b4', '#ffc65c', '#ffc65c', '#ff9f7a', '#ff9f7a'][i]} toneMapped={false} /></mesh>
  })}</>
}
export const stripEnd = (i: number, on = 1): V3 => [u(STRIP.x - 0.1), u(STRIP.y0 + (6 - i) * STRIP.gap), u(STRIP.z0 + 6.6 * periodLength(i + 1) / 32 * on + 0.15)]

export default function SceneX({ view, s, labels }: { view: SpotKey; s: { blastN: number; blastT: number | null; border: number; sample: ConductKey | null; lit: number }; labels: Label[] }) {
  return <Place at={view} labels={labels}>
    <Blast n={s.blastN} t={s.blastT} />
    <Circuit sample={s.sample} glow={s.sample ? CONDUCT[s.sample].glow : 0} />
    <Border k={s.border} />
    {s.border >= 1 && [5, 14, 32, 33, 51, 52, 84, 85].map(z => <CellGlow key={z} at={cellAt(z)} color="#ffcf5c" k={0.5} fill={0.08} />)}
    <Strip lit={s.lit} />
  </Place>
}
