// 调试间的测试轨道（第 1、2 课）：两根铝型材导轨架在钢支腿上，一端电动卷线器拉着穿梭车底盘，导轨侧面夹一只光电门；
// 起点那一头可以垫一摞薄钢垫片补偿阻力。还有配重箱（灰色周转箱）。
// 原点约定：TestTrack 的原点在轨道起点那一头地面上、两根导轨中间；轨道沿 +x，长 3 m。小车的位置 s 是遮光条离出发处的距离。
import { forwardRef, type ReactNode, type RefObject } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Led, Metal, disc, lathe } from '@/lab-kit'
import { Plate } from './gear'
import { TRK, type V3 } from './layout'
import { once } from './mats'
import { RISE, TRACK } from './physics'

/** 导轨顶面高度、两根导轨的间距、遮光条在出发时离轨道起点多远、卷线器的卷筒在哪 */
export const RAIL = { top: TRK.top, gauge: 0.44, s0: 0.42, drum: TRACK.L + 0.28 }
/** 小车：底盘长宽、料框高 */
export const CART = { len: 0.62, wid: 0.5, deck: 0.075, basket: 0.24 }
/** 钢丝绳：从小车的拉钩拉到卷筒，s 是遮光条离出发处的距离 */
const hookAt = (s: number) => RAIL.s0 + s - 0.18 + CART.len / 2 + 0.034
const wireLen = (s: number) => Math.max(0.01, RAIL.drum - 0.04 - hookAt(s))
const wirePos = (s: number): V3 => [hookAt(s) + wireLen(s) / 2, RAIL.top + 0.08, 0]
export function placeWire(m: THREE.Object3D, s: number) { m.position.set(...wirePos(s)); m.scale.set(1, wireLen(s), 1) }
export const placeCart = (g: THREE.Object3D, s: number) => g.position.setX(RAIL.s0 + s)
/** 垫高的高度（m） */
export const RISE_M = RISE / 1000

const paint = (c: string, rough = 0.38) => <meshPhysicalMaterial color={c} roughness={rough} clearcoat={0.5} clearcoatRoughness={0.3} />
const black = <meshStandardMaterial color="#17191b" roughness={0.5} />
const rubber = <meshStandardMaterial color="#1b1d1f" roughness={0.85} />

/** 铝型材的截面：40×40，四面各一道 T 形槽 */
const PROFILE = once(() => {
  const s = new THREE.Shape(), a = 0.02, slot = 0.0042, d = 0.006
  const pts: [number, number][] = []
  const side = (sx: number, sy: number, ex: number, ey: number, nx: number, ny: number) => {
    const mx = (sx + ex) / 2, my = (sy + ey) / 2, tx = (ex - sx) / Math.hypot(ex - sx, ey - sy), ty = (ey - sy) / Math.hypot(ex - sx, ey - sy)
    pts.push([sx, sy], [mx - tx * slot, my - ty * slot], [mx - tx * slot - nx * d, my - ty * slot - ny * d], [mx + tx * slot - nx * d, my + ty * slot - ny * d], [mx + tx * slot, my + ty * slot])
  }
  side(-a, -a, a, -a, 0, -1); side(a, -a, a, a, 1, 0); side(a, a, -a, a, 0, 1); side(-a, a, -a, -a, -1, 0)
  s.moveTo(...pts[0]); pts.slice(1).forEach(p => s.lineTo(...p)); s.closePath()
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.0045, 0, Math.PI * 2, true); s.holes.push(hole)
  return s
})
function Extrusion({ len, axis = 'x', ...rest }: { len: number; axis?: 'x' | 'y' } & Record<string, unknown>) {
  const g = useExtrusion(len)
  return <mesh {...rest} geometry={g} rotation={axis === 'x' ? [0, Math.PI / 2, 0] : [-Math.PI / 2, 0, 0]} castShadow receiveShadow><Metal kind="aluminum" grain="brushed" rough={0.42} /></mesh>
}
const extr = new Map<number, THREE.BufferGeometry>()
function useExtrusion(len: number) {
  let g = extr.get(len)
  if (!g) { g = new THREE.ExtrudeGeometry(PROFILE(), { depth: len, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1, curveSegments: 6 }); extr.set(len, g) }
  return g
}

const WHEEL = once(() => lathe([[0, -0.016], [0.026, -0.016], [0.034, -0.012], [0.036, 0], [0.034, 0.012], [0.026, 0.016], [0, 0.016]], { segs: 32 }))
const HUB = once(() => disc(0.017, 0.035, { hole: 0.005 }))
/** 穿梭车底盘：喷漆钢板、四只黄色聚氨酯轮、铁丝料框、南侧竖一根黑色遮光条。原点在遮光条正下方的轨面上 */
export function Cart({ children = null, flag = true }: { children?: ReactNode; flag?: boolean }) {
  const dx = -0.18                                   // 遮光条在车身中线前面一点：车身中心相对遮光条的位置
  const wy = 0.036, half = RAIL.gauge / 2
  return <group>
    <group position-x={dx}>
      {/* 底盘：一块折边钢板，下面两根横梁装轮轴 */}
      <RoundedBox args={[CART.len, 0.022, CART.wid]} radius={0.006} smoothness={2} position-y={CART.deck} castShadow receiveShadow>{paint('#e0742a')}</RoundedBox>
      {[-1, 1].map(s => <mesh key={s} position={[s * (CART.len / 2 - 0.08), CART.deck - 0.022, 0]} castShadow><boxGeometry args={[0.04, 0.022, CART.wid - 0.02]} />{paint('#2b2f33', 0.5)}</mesh>)}
      {[-1, 1].flatMap(sx => [-1, 1].map(sz => <group key={`${sx}${sz}`} position={[sx * (CART.len / 2 - 0.08), wy, sz * half]}>
        <group rotation-x={Math.PI / 2}><mesh geometry={WHEEL()} castShadow><meshStandardMaterial color="#e3b43a" roughness={0.55} /></mesh><mesh geometry={HUB()} position-y={-0.0175}><Metal kind="steel" grain="turned" /></mesh></group>
        <mesh position={[0, 0.02, -sz * 0.03]}><boxGeometry args={[0.05, 0.03, 0.012]} /><Metal kind="zinc" /></mesh>
      </group>))}
      {/* 铁丝料框：四根立柱、上下两圈框、底网 */}
      <group position-y={CART.deck + 0.011}>
        {[-1, 1].flatMap(sx => [-1, 1].map(sz => <mesh key={`${sx}${sz}`} position={[sx * (CART.len / 2 - 0.03), CART.basket / 2, sz * (CART.wid / 2 - 0.03)]}><cylinderGeometry args={[0.005, 0.005, CART.basket, 8]} /><Metal kind="zinc" /></mesh>))}
        {[0.012, CART.basket / 2, CART.basket].map(y => [-1, 1].map(s => <group key={`${y}${s}`}>
          <mesh position={[0, y, s * (CART.wid / 2 - 0.03)]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.0035, 0.0035, CART.len - 0.06, 6]} /><Metal kind="zinc" /></mesh>
          <mesh position={[s * (CART.len / 2 - 0.03), y, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.0035, 0.0035, CART.wid - 0.06, 6]} /><Metal kind="zinc" /></mesh>
        </group>))}
        {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[-CART.len / 2 + 0.03 + i * (CART.len - 0.06) / 8, CART.basket / 2, CART.wid / 2 - 0.03]}><cylinderGeometry args={[0.0022, 0.0022, CART.basket, 5]} /><Metal kind="zinc" /></mesh>)}
        {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[-CART.len / 2 + 0.03 + i * (CART.len - 0.06) / 8, CART.basket / 2, -CART.wid / 2 + 0.03]}><cylinderGeometry args={[0.0022, 0.0022, CART.basket, 5]} /><Metal kind="zinc" /></mesh>)}
      </group>
      {/* 车头的拉钩 */}
      <mesh position={[CART.len / 2 + 0.02, CART.deck, 0]} rotation-z={Math.PI / 2}><torusGeometry args={[0.014, 0.004, 8, 16]} /><Metal kind="steel" /></mesh>
      {children}
    </group>
    {/* 遮光条：从底盘南侧伸出的黑色薄片，正好穿过光电门的两臂之间 */}
    {flag && <group position={[0, 0, half + 0.07]}>
      <mesh position={[0, CART.deck + 0.004, -0.04]}><boxGeometry args={[0.03, 0.006, 0.09]} /><Metal kind="steel" /></mesh>
      <mesh position={[0, CART.deck + 0.004 - 0.075, 0]} castShadow><boxGeometry args={[TRACK.flag, 0.17, 0.002]} />{black}</mesh>
    </group>}
  </group>
}

/** 灰色周转箱，里面一块铸铁配重，侧面印着质量。原点在箱底中心 */
export function WeightBox({ kg }: { kg: 10 | 20 }) {
  const w = kg === 20 ? 0.36 : 0.26, d = 0.2, h = kg === 20 ? 0.12 : 0.1
  return <group>
    <RoundedBox args={[w, h, d]} radius={0.01} smoothness={2} position-y={h / 2} castShadow receiveShadow><meshStandardMaterial color="#6c737a" roughness={0.7} /></RoundedBox>
    <mesh position={[0, h + 0.001, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[w - 0.03, d - 0.03]} /><meshStandardMaterial color="#3b3f43" roughness={0.6} /></mesh>
    <mesh position={[0, h - 0.02, 0]}><boxGeometry args={[w - 0.05, 0.04, d - 0.05]} /><Metal kind="iron" grain="cast" /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * (w / 2 - 0.004), h * 0.7, 0]}><boxGeometry args={[0.01, 0.02, 0.07]} /><meshStandardMaterial color="#3b3f43" /></mesh>)}
    <Plate lines={[`${kg} kg`]} w={w * 0.55} h={h * 0.48} position={[0, h * 0.45, d / 2 + 0.002]} bg="#f2d33a" fg="#1b1d1f" />
  </group>
}
/** 车上码好的配重：big 只大箱、small 只小箱。原点在料框底面中心 */
export function Load({ big, small }: { big: number; small: number }) {
  const pos: { kg: 10 | 20; p: V3 }[] = []
  // 大箱两只并排放在底层，第三只压在上面；小箱放在大箱旁边或上面
  const slots: V3[] = [[-0.1, 0, -0.1], [-0.1, 0, 0.1], [-0.1, 0.12, 0]]
  for (let i = 0; i < big; i++) pos.push({ kg: 20, p: slots[i] })
  for (let i = 0; i < small; i++) pos.push({ kg: 10, p: big === 1 ? [-0.1, 0, 0.1] : [0.14, 0, 0] })
  return <>{pos.map((b, i) => <group key={i} position={b.p} rotation-y={Math.PI / 2}><WeightBox kg={b.kg} /></group>)}</>
}

/** 光电门：U 形黑色支架，两臂之间一束光，用夹子固定在南侧导轨上，一根线引到计时器。原点在光束的位置（轨面高度） */
export function Gate({ lit = false }: { lit?: boolean }) {
  return <group>
    <RoundedBox args={[0.05, 0.03, 0.13]} radius={0.006} smoothness={2} position={[0, -0.18, 0.0]} castShadow>{black}</RoundedBox>
    {[-1, 1].map(s => <RoundedBox key={s} args={[0.045, 0.2, 0.026]} radius={0.006} smoothness={2} position={[0, -0.08, s * 0.052]} castShadow>{black}</RoundedBox>)}
    {[-1, 1].map(s => <mesh key={s} position={[0, -0.05, s * 0.0385]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.006, 0.006, 0.002, 12]} /><meshBasicMaterial color={lit ? '#ff4040' : '#5a1a1a'} toneMapped={false} /></mesh>)}
    <mesh position={[0, -0.05, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.0012, 0.0012, 0.076, 6]} /><meshBasicMaterial color="#ff5050" transparent opacity={lit ? 0.9 : 0.25} toneMapped={false} /></mesh>
    {/* 夹在导轨侧面的夹子 */}
    <mesh position={[0, -0.17, -0.075]}><boxGeometry args={[0.04, 0.05, 0.03]} /><Metal kind="aluminum" grain="brushed" /></mesh>
  </group>
}

/** 卷线器：立板上装着带减速箱的小电机、卷筒（绕着细钢丝绳），立板上方一块数码管拉力显示屏。原点在卷筒中心 */
function Winch({ text, spin }: { text: string; spin: number }) {
  return <group>
    <mesh position={[0.11, -0.12, 0]} castShadow><boxGeometry args={[0.012, 0.5, 0.36]} />{paint('#3a4148', 0.5)}</mesh>
    <group rotation-x={Math.PI / 2} rotation-y={spin}>
      <mesh castShadow><cylinderGeometry args={[0.04, 0.04, 0.12, 24]} /><Metal kind="steel" grain="turned" /></mesh>
      {[-1, 1].map(s => <mesh key={s} position-y={s * 0.062}><cylinderGeometry args={[0.06, 0.06, 0.008, 28]} /><Metal kind="steel" grain="turned" /></mesh>)}
      <mesh position-y={0.04}><cylinderGeometry args={[0.0415, 0.0415, 0.06, 24]} /><meshStandardMaterial color="#9aa1a6" metalness={0.8} roughness={0.45} /></mesh>
    </group>
    {/* 电机和减速箱在卷筒北侧 */}
    <mesh position={[0.02, 0, -0.14]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.055, 0.055, 0.08, 24]} />{paint('#2f5f8f')}</mesh>
    <mesh position={[0.02, 0, -0.24]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.05, 0.05, 0.13, 24]} />{paint('#2f5f8f')}</mesh>
    {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[0.02, 0, -0.2 - i * 0.012]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.053, 0.053, 0.004, 24]} />{paint('#28507a')}</mesh>)}
    <mesh position={[0.08, -0.33, 0]} castShadow><boxGeometry args={[0.16, 0.02, 0.36]} />{paint('#3a4148', 0.5)}</mesh>
    {/* 拉力显示屏 */}
    <group position={[0.1, 0.24, 0.02]}>
      <RoundedBox args={[0.05, 0.13, 0.26]} radius={0.01} smoothness={2} castShadow>{paint('#e9e7e1', 0.5)}</RoundedBox>
      <Led text={text} w={0.2} h={0.075} position={[-0.0255, 0.01, 0]} rotation-y={-Math.PI / 2} />
      <Plate lines={['拉力 / N']} w={0.12} h={0.024} position={[-0.0255, -0.045, 0]} rotation-y={-Math.PI / 2} />
    </group>
  </group>
}

/**
 * 整条测试轨道。s：遮光条离出发处多远；tilt：垫高了多少（0–1，动画用）；shim：垫片在不在；force：卷线器显示的拉力；
 * lit：光电门正被挡着；load：车上的配重；hand：推车的手（另外画，放在 children 里，坐标系和轨道一样）
 */
export const TestTrack = forwardRef<THREE.Group, { s: number; tilt: number; shim: number; force: string; lit?: boolean; load?: { big: number; small: number }; spin?: number; cartRef?: RefObject<THREE.Group | null>; wireRef?: RefObject<THREE.Mesh | null>; onGate?: () => void; children?: ReactNode }>(
  function TestTrack({ s, tilt, shim, force, lit = false, load = { big: 0, small: 0 }, spin = 0, cartRef, wireRef, onGate, children = null }, ref) {
    const L = TRACK.L, half = RAIL.gauge / 2, top = RAIL.top, legs = [0.15, 1.5, 2.85]
    const ang = -Math.atan2(RISE_M * tilt, legs[2] - legs[0])
        return <group ref={ref}>
      {/* 垫片：一摞薄钢片，塞在起点那一头两只地脚下面 */}
      {[-1, 1].map(sz => <group key={sz} position={[legs[0], 0, sz * (half + 0.02)]}>
        {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[(1 - shim) * -0.5, 0.0051 + i * 0.0102, 0]} visible={shim > 0.01} castShadow><boxGeometry args={[0.12 - i * 0.004, 0.0098, 0.1]} /><Metal kind={i % 2 ? 'steel' : 'zinc'} /></mesh>)}
      </group>)}
      {/* 整条轨道绕终点那一头的地脚转一个小角度：起点那一头抬高 */}
      <group position={[legs[2], 0, 0]} rotation-z={ang}><group position={[-legs[2], 0, 0]}>
        {/* 支腿：方钢管、可调地脚 */}
        {legs.map(x => [-1, 1].map(sz => <group key={`${x}${sz}`} position={[x, 0, sz * (half + 0.02)]}>
          <mesh position-y={(top - 0.04) / 2 + 0.03} castShadow><boxGeometry args={[0.04, top - 0.1, 0.04]} />{paint('#3a4148', 0.5)}</mesh>
          <mesh position-y={0.018}><cylinderGeometry args={[0.035, 0.04, 0.012, 20]} />{rubber}</mesh>
          <mesh position-y={0.04}><cylinderGeometry args={[0.008, 0.008, 0.04, 10]} /><Metal kind="zinc" grain="turned" /></mesh>
        </group>))}
        {legs.map(x => <mesh key={x} position={[x, top - 0.13, 0]} castShadow><boxGeometry args={[0.04, 0.04, RAIL.gauge + 0.04]} />{paint('#3a4148', 0.5)}</mesh>)}
        {legs.map(x => <mesh key={x} position={[x, 0.16, 0]}><boxGeometry args={[0.03, 0.03, RAIL.gauge + 0.04]} />{paint('#3a4148', 0.5)}</mesh>)}
        {/* 两根导轨：40×40 铝型材 */}
        {[-1, 1].map(sz => <Extrusion key={sz} len={L + 0.4} position={[-0.05, top - 0.02, sz * half]} />)}
        {/* 两头的端板和缓冲块 */}
        {[-0.05, L + 0.35].map(x => <mesh key={x} position={[x, top - 0.02, 0]} castShadow><boxGeometry args={[0.012, 0.06, RAIL.gauge + 0.06]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
        {[-1, 1].map(sz => <mesh key={sz} position={[RAIL.s0 + 2.62 + CART.len / 2 - 0.18 + 0.04, top + 0.03, sz * half]} castShadow><boxGeometry args={[0.04, 0.05, 0.05]} />{rubber}</mesh>)}
        {/* 导轨侧面贴的刻度尺（南侧） */}
        <mesh position={[L / 2, top - 0.02, half + 0.0205]}><planeGeometry args={[L, 0.022]} /><meshStandardMaterial color="#e8e4d4" roughness={0.6} /></mesh>
        {Array.from({ length: 31 }, (_, i) => <mesh key={i} position={[RAIL.s0 - 0.42 + i * 0.1 + 0.0, top - 0.02 + (i % 5 ? 0.004 : 0), half + 0.021]}><planeGeometry args={[0.003, i % 5 ? 0.012 : 0.02]} /><meshBasicMaterial color="#26292c" /></mesh>)}
        {/* 光电门：夹在南侧导轨上，离出发处 1.00 m */}
        <group position={[RAIL.s0 + TRACK.gate, top + 0.11, half + 0.07]} onClick={e => { e.stopPropagation(); onGate?.() }}><Gate lit={lit} />
          <mesh position={[0.06, -0.19, -0.03]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.003, 0.003, 0.12, 6]} />{black}</mesh>
        </group>
        {/* 卷线器和钢丝绳 */}
        <group position={[RAIL.drum, top + 0.04, 0]}><Winch text={force} spin={spin} /></group>
        <mesh ref={wireRef} position={wirePos(s)} scale={[1, wireLen(s), 1]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.0018, 0.0018, 1, 6]} /><Metal kind="chrome" /></mesh>
        {/* 小车 */}
        <group ref={cartRef} position={[RAIL.s0 + s, top, 0]}><Cart><group position={[0, CART.deck + 0.012, 0]}><Load {...load} /></group></Cart></group>
        {children}
      </group></group>
    </group>
  })
