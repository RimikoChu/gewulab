// 电动汽车 · 第 4 课的器材：电驱台架。钢架上一台剖开的电动机（铝壳、定子铁芯和一红一蓝两个磁极、嵌着铜线的转子），
// 右边是减速器，输出轴经半轴带着一只车轮。线圈两条边上的安培力用品红色箭头表示，磁场用蓝色箭头，电流用黄色箭头。
import { useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ForceArrow, Metal, Painted, bolts, disc, lathe, mergeParts, type Part } from '@/lab-kit'
import { DIM, Wheel, buildWheel, type CarLive } from './car'
import { Cable } from './fx'
import { COL, ST, ZS } from './layout'
import { makeRibs, makeText, makeWinding } from './mats'
import { MOTOR, type V3 } from './physics'

/** 电机轴的高度、电机中心的 x、转子半径、输出轴比电机轴低多少、车轮的 x */
export const R4 = { y: 1.02, mx: -0.5, rotor: 0.108, drop: 0.13, wheel: 0.74 }
/** 这一课每帧要用的量：转子转过的角度、车轮（转角按整车的约定） */
export interface Spin extends CarLive { rotor: number }

/** 一段有厚度的圆环（轴沿 x，长 len，中心在原点）：a0–a1 是保留的角度范围（度），90° 朝上，180° 朝前 */
function arc(r0: number, r1: number, len: number, a0: number, a1: number) {
  const s = new THREE.Shape(), A = a0 * Math.PI / 180, B = a1 * Math.PI / 180
  s.absarc(0, 0, r1, A, B, false); s.absarc(0, 0, r0, B, A, true); s.closePath()
  return new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, -len / 2).rotateY(Math.PI / 2)
}
const CUT: [number, number] = [188, 432]     // 机壳和定子保留的范围：上面到前面那一块剖掉
function standParts() {
  const P: Part[] = [], c = '#3d4850'
  for (const z of [-0.3, 0.3]) P.push({ p: [-0.1, 0.06, z], s: [1.9, 0.12, 0.1], c }, { p: [-0.5, 0.62, z], s: [1.0, 0.08, 0.08], c })
  for (const x of [-0.95, -0.05]) { for (const z of [-0.3, 0.3]) P.push({ p: [x, 0.35, z], s: [0.08, 0.5, 0.08], c }); P.push({ p: [x, 0.62, 0], s: [0.08, 0.08, 0.6], c }) }
  P.push({ p: [-0.5, 0.675, 0], s: [1.08, 0.03, 0.7], c: '#59646d' })
  // 台面是铸铁 T 形槽平台：几条纵向的槽
  for (const z of [-0.24, -0.08, 0.08, 0.24]) P.push({ p: [-0.5, 0.6905, z], s: [1.06, 0.002, 0.018], c: '#22282d' })
  // 电机下面的两只鞍座、轴承座下面的立柱
  for (const x of [-0.64, -0.36]) P.push({ p: [x, 0.76, 0], s: [0.06, 0.14, 0.3], c: '#4d565d' }, { p: [x, 0.695, 0], s: [0.12, 0.016, 0.36], c: '#4d565d' })
  P.push({ p: [0.5, 0.42, 0], s: [0.12, 0.72, 0.16], c }, { p: [0.5, 0.06, 0], s: [0.3, 0.12, 0.7], c })
  for (const x of [-0.95, 0.7]) for (const z of [-0.3, 0.3]) P.push({ p: [x, 0.005, z], s: [0.2, 0.01, 0.2], c: '#2b3238' })
  return P
}

/** I：线圈里的电流（A，正负表示方向）；live：转子和车轮的转角 */
export function Rig4({ I = 0, live }: { I?: number; live?: RefObject<Spin> }) {
  const rotor = useRef<THREE.Group>(null), shaft = useRef<THREE.Group>(null)
  useFrame(() => { const L = live?.current; if (!L) return; if (rotor.current) rotor.current.rotation.x = L.rotor; if (shaft.current) shaft.current.rotation.x = L.rotor / MOTOR.gear })
  const geo = useMemo(() => ({
    stand: mergeParts(standParts()),
    shell: arc(0.166, 0.176, 0.44, ...CUT), stator: arc(0.126, 0.166, 0.3, ...CUT),
    fins: mergeGeometries(Array.from({ length: 11 }, (_, i) => arc(0.176, 0.19, 0.012, ...CUT).translate(-0.16 + i * 0.032, 0, 0))),
    north: arc(0.114, 0.126, 0.3, -48, 48), south: arc(0.114, 0.126, 0.3, 188, 228),
    core: new THREE.CylinderGeometry(R4.rotor - 0.006, R4.rotor - 0.006, 0.3, 48).rotateZ(Math.PI / 2),
    bars: mergeGeometries(Array.from({ length: 12 }, (_, i) => new THREE.BoxGeometry(0.34, 0.016, 0.022).translate(0, R4.rotor - 0.004, 0).rotateX(i / 12 * Math.PI * 2))),
    ends: mergeGeometries([-0.17, 0.17].map(x => new THREE.TorusGeometry(R4.rotor - 0.022, 0.02, 12, 40).rotateY(Math.PI / 2).translate(x, 0, 0))),
    bell: disc(0.176, 0.03, { segs: 48 }), bellBolts: bolts(8, 0.15, 0.016),
    gearA: lathe([[0, 0], [0.13, 0], [0.15, 0.02], [0.15, 0.18], [0.13, 0.2], [0, 0.2]], { segs: 48 }), gearB: lathe([[0, 0], [0.2, 0], [0.22, 0.02], [0.22, 0.16], [0.2, 0.18], [0, 0.18]], { segs: 48 }),
    boltsB: bolts(10, 0.19, 0.014),
    boot: lathe([[0.02, 0], [0.05, 0.005], [0.03, 0.025], [0.046, 0.04], [0.028, 0.055], [0.04, 0.07], [0.02, 0.09], [0.016, 0.09], [0.016, 0]], { segs: 24, closed: true }),
    bearing: lathe([[0.03, 0], [0.075, 0], [0.085, 0.01], [0.085, 0.09], [0.075, 0.1], [0.03, 0.1]], { segs: 32, closed: true }),
  }), [])
  const wheel = useMemo(buildWheel, [])
  const tex = useMemo(() => ({ lam: (() => { const t = makeRibs(40, '#4a4f55').clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.rotation = Math.PI / 2; t.repeat.set(1, 1); t.needsUpdate = true; return t })(), wind: makeWinding(24) }), [])
  const plate = makeText(['减速器  9.9 : 1'], { w: 512, h: 96, bg: '#d8d6cf', fg: '#22313f', size: 50 })
  const k = Math.min(1, Math.abs(I) / MOTOR.I), s = Math.sign(I), yo = R4.y - R4.drop
  const cast = <Metal kind="aluminum" grain="cast" rough={0.5} />
  return <group position={[ST.l4, 0, ZS]}>
    <mesh geometry={geo.stand} castShadow receiveShadow><Painted rough={0.55} metal={0.4} /></mesh>
    {/* 电动机：机壳（带散热筋）、后端盖、定子铁芯和两个磁极 */}
    <group position={[R4.mx, R4.y, 0]}>
      <mesh geometry={geo.shell} castShadow>{cast}</mesh>
      <mesh geometry={geo.fins} castShadow>{cast}</mesh>
      <mesh geometry={geo.bell} rotation-z={Math.PI / 2} position={[-0.22, 0, 0]} castShadow>{cast}</mesh>
      <mesh geometry={geo.bellBolts} rotation-z={Math.PI / 2} position={[-0.25, 0, 0]}><Metal kind="zinc" /></mesh>
      <mesh geometry={geo.stator} castShadow><meshStandardMaterial map={tex.lam} color="#8a9096" metalness={0.7} roughness={0.5} /></mesh>
      <mesh geometry={geo.north}><meshPhysicalMaterial color={COL.N} roughness={0.4} clearcoat={0.5} /></mesh>
      <mesh geometry={geo.south}><meshPhysicalMaterial color={COL.S} roughness={0.4} clearcoat={0.5} /></mesh>
      {/* 转子：叠片铁芯、槽里的铜线、两端的线圈端部、轴 */}
      <group ref={rotor}>
        <mesh geometry={geo.core} castShadow><meshStandardMaterial map={tex.lam} color="#9aa0a6" metalness={0.75} roughness={0.45} /></mesh>
        <mesh geometry={geo.bars}><Metal kind="copper" grain="brushed" rough={0.3} /></mesh>
        <mesh geometry={geo.ends}><meshPhysicalMaterial map={tex.wind} color="#e09a6a" roughness={0.4} metalness={0.5} clearcoat={0.6} /></mesh>
        <mesh rotation-z={Math.PI / 2} position={[0.03, 0, 0]}><cylinderGeometry args={[0.024, 0.024, 0.62, 24]} /><Metal kind="steel" grain="turned" /></mesh>
        <mesh position={[0.2, 0.03, 0]}><boxGeometry args={[0.03, 0.02, 0.012]} /><meshStandardMaterial color="#e8c020" roughness={0.5} /></mesh>
      </group>
      {/* 磁场：从后面的 N 极指向前面的 S 极 */}
      {[-0.1, 0, 0.1].map(x => <ForceArrow key={x} tip={[x, 0.135, 0.105]} dir={[0, 0, 1]} len={0.2} color={COL.S} thick={0.16} opacity={0.9} />)}
      {/* 线圈前后两条边里的电流（黄）和受到的安培力（品红） */}
      {I !== 0 && <>
        <ForceArrow tip={[s * 0.14, 0, R4.rotor + 0.012]} dir={[s, 0, 0]} len={0.28} color={COL.cur} thick={0.2} />
        <ForceArrow tip={[0, -s * (0.06 + 0.2 * k), R4.rotor + 0.012] as V3} dir={[0, -s, 0]} len={0.06 + 0.2 * k} color={COL.F} thick={0.3} />
        <ForceArrow tip={[0, s * (0.06 + 0.2 * k), -R4.rotor - 0.012] as V3} dir={[0, s, 0]} len={0.06 + 0.2 * k} color={COL.F} thick={0.3} opacity={0.75} />
      </>}
      {/* 接线盒和三根高压线 */}
      <RoundedBox args={[0.14, 0.07, 0.16]} radius={0.012} position={[-0.1, -0.02, -0.21]} castShadow>{cast}</RoundedBox>
    </group>
    {[-0.04, 0, 0.04].map(d => <Cable key={d} pts={[[R4.mx - 0.1 + d, R4.y - 0.02, -0.29], [R4.mx - 0.1 + d, R4.y - 0.06, -0.4], [-0.92 + d, 0.98, -0.36], [-1.02 + d, 0.98, -0.16]]} r={0.012} color={COL.hv} />)}
    {/* 控制器 */}
    <RoundedBox args={[0.2, 0.26, 0.34]} radius={0.016} position={[-1.0, 0.83, 0]} castShadow><Metal kind="aluminum" grain="brushed" /></RoundedBox>
    {/* 减速器：两个鼓包的铸铝壳体 */}
    <group position={[R4.mx + 0.22, 0, 0]}>
      <mesh geometry={geo.gearA} rotation-z={-Math.PI / 2} position={[0, R4.y, 0]} castShadow>{cast}</mesh>
      <mesh geometry={geo.gearB} rotation-z={-Math.PI / 2} position={[0.01, yo, 0]} castShadow>{cast}</mesh>
      <mesh geometry={geo.boltsB} rotation-z={-Math.PI / 2} position={[0.19, yo, 0]}><Metal kind="zinc" /></mesh>
      <mesh position={[0.192, yo + 0.02, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[0.2, 0.038]} /><meshStandardMaterial map={plate} roughness={0.5} /></mesh>
      <RoundedBox args={[0.16, 0.1, 0.3]} radius={0.02} position={[0.09, 0.75, 0]} castShadow>{cast}</RoundedBox>
    </group>
    {/* 半轴、防尘套、轴承座、车轮 */}
    <group ref={shaft} position={[0, yo, 0]}>
      <mesh rotation-z={Math.PI / 2} position={[0.2, 0, 0]}><cylinderGeometry args={[0.017, 0.017, 0.8, 20]} /><Metal kind="steel" grain="turned" /></mesh>
      <mesh geometry={geo.boot} rotation-z={-Math.PI / 2} position={[-0.08, 0, 0]}><meshStandardMaterial color="#16181a" roughness={0.7} /></mesh>
      <mesh geometry={geo.boot} rotation-z={Math.PI / 2} position={[0.42, 0, 0]}><meshStandardMaterial color="#16181a" roughness={0.7} /></mesh>
    </group>
    <mesh geometry={geo.bearing} rotation-z={-Math.PI / 2} position={[0.45, yo, 0]} castShadow><Metal kind="iron" grain="cast" /></mesh>
    <group position={[R4.wheel, yo - DIM.wheel, 0]} rotation-y={Math.PI / 2}><Wheel at={[0, 0]} side={1} live={live} geo={wheel} /></group>
    {/* 车轮对地面的驱动力（把车轮放到地上时） */}
    {I !== 0 && <ForceArrow tip={[R4.wheel, yo - DIM.wheel - 0.02, s * (0.12 + 0.4 * k)] as V3} dir={[0, 0, s]} len={0.12 + 0.4 * k} color={COL.F} thick={0.45} />}
  </group>
}
