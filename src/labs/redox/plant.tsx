// 车间和回收站里的大设备：水平喷淋蚀刻机（朝镜头剖开）、置换槽（衬胶钢槽，剖开）、填料再生塔（剖开）、
// 氯气钢瓶间、玻璃转子流量计、尾气碱洗罐、立式控制柜、管廊和三条回路管道。尺寸按米记在注释里，画面里乘 M。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Metal, Painted, bolts, disc, lathe, mergeParts, shell, type Part } from '@/lab-kit'
import { cutTex, makeSign, pipeTag } from './mats'
import { Bubbles, Puffs } from './fx'
import { M, m, u, type V3 } from './units'
import { SOL } from './parts'

// ---------- 位置 ----------
/** 蚀刻机：中心 x、z；传送辊面的高度 */
export const ETCH = { x: -26, z: -8, L: u(3.2), W: u(1.1), roll: u(0.86) }
/** 看板台和它上方的屏 */
export const BOARD3 = { x: -6, z: -6, screenY: u(1.75), sw: u(1.2), sh: u(0.68) }
/** 置换槽：中心、边长、高、壁厚、底座高 */
export const TANK = { x: 40, z: -12, s: u(2.4), h: u(1.6), t: u(0.1), base: u(0.3), fill: u(1.15) }
/** 置换槽前面的取样台（第 2 课） */
export const SAMPLE = { x: 34, z: 7, top: u(0.9) }
/** 再生塔：中心、半径、塔身高、裙座高 */
export const TOWER = { x: 76, z: -12, r: u(0.55), h: u(6.0), skirt: u(1.0) }
/** 控制柜（第 7 课） */
export const CAB = { x: 90, z: -2, w: u(0.8), h: u(2.0), d: u(0.5), screenY: u(1.45), sw: u(0.62), sh: u(0.4) }
/** 氯气钢瓶间 */
export const CYL = { x: 110, z: -20 }
/** 管廊：沿 z = PIPE_Z 走，管道高 PIPE_Y */
const PIPE_Z = -26, PIPE_Y = u(4.2)

const steelPaint = (c: string) => <meshPhysicalMaterial color={c} roughness={0.42} metalness={0.25} clearcoat={0.4} clearcoatRoughness={0.4} />

/** 一根按折线走的管子，拐角用小圆弧，两头一只法兰 */
export function Pipe({ pts, r, color, metal = false }: { pts: V3[]; r: number; color: string; metal?: boolean }) {
  const geo = useMemo(() => {
    const path = new THREE.CurvePath<THREE.Vector3>(), P = pts.map(p => new THREE.Vector3(...p)), R = r * 2.6
    let cur = P[0]
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], c = P[i + 1]
      if (!c) { path.add(new THREE.LineCurve3(cur, b)); break }
      const d1 = b.clone().sub(a).normalize(), d2 = c.clone().sub(b).normalize()
      const k = Math.min(R, a.distanceTo(b) / 2, b.distanceTo(c) / 2)
      const p1 = b.clone().addScaledVector(d1, -k), p2 = b.clone().addScaledVector(d2, k)
      path.add(new THREE.LineCurve3(cur, p1)); path.add(new THREE.QuadraticBezierCurve3(p1, b, p2)); cur = p2
    }
    const n = Math.max(24, pts.length * 14)
    return new THREE.TubeGeometry(path, n, r, 14, false)
  }, [JSON.stringify(pts), r])   // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh geometry={geo} castShadow receiveShadow>{metal ? <Metal kind="stainless" grain="brushed" /> : <meshPhysicalMaterial color={color} roughness={0.38} clearcoat={0.5} clearcoatRoughness={0.3} />}</mesh>
}
/** 一只法兰：两片圆盘加一圈螺栓，朝向 axis（'x' | 'y' | 'z'） */
export function Flange({ at, r, axis = 'y' }: { at: V3; r: number; axis?: 'x' | 'y' | 'z' }) {
  const g = useMemo(() => ({ d: disc(r * 1.9, r * 0.5), b: bolts(8, r * 1.55, r * 0.32) }), [r])
  const rot: V3 = axis === 'x' ? [0, 0, -Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0]
  return <group position={at} rotation={rot}>
    <mesh geometry={g.d} position-y={-r * 0.5} castShadow><Metal kind="steel" grain="turned" /></mesh>
    <mesh geometry={g.b} castShadow><Metal kind="steel" /></mesh>
  </group>
}

// ---------- 蚀刻机 ----------
/**
 * 水平喷淋蚀刻机（长 3.2 m、宽 1.1 m）：不锈钢机架和调平脚；下面是灰色聚丙烯储液槽和一台循环泵；
 * 上面是喷淋室：后壁、两头的进出板口、一道透明的上盖；里面一排传送辊（辊面 0.86 m 高），上下各一排喷淋管和扇形喷嘴。
 * 靠镜头的一面拿掉了，剖面贴上斜线。sump：储液槽里蚀刻液的颜色；run：在喷。children 放传送辊上的板子
 */
export function EtchMachine({ sump, run, children }: { sump: string; run: boolean; children?: ReactNode }) {
  const { L, W, roll } = ETCH, x0 = -L / 2, z0 = -W / 2
  const rollers = useRef<THREE.Group>(null)
  useFrame((_, d) => { if (run && rollers.current) rollers.current.children.forEach(c => { c.rotation.z -= Math.min(d, 1 / 30) * 3 }) })
  const pp = <meshPhysicalMaterial color="#9aa3a6" roughness={0.5} clearcoat={0.2} />
  const geo = useMemo(() => {
    const P: Part[] = []
    // 机架：两排方管立柱、上下横梁
    for (const x of [-0.46, -0.15, 0.15, 0.46]) for (const z of [-0.42, 0.42]) P.push({ p: [x * L, u(0.3), z * W * 2 * 0.5], s: [u(0.05), u(0.6), u(0.05)], c: '#b9bec2' })
    for (const z of [-0.42, 0.42]) P.push({ p: [0, u(0.62), z * W], s: [L * 0.96, u(0.05), u(0.05)], c: '#b9bec2' }, { p: [0, u(0.1), z * W], s: [L * 0.96, u(0.04), u(0.04)], c: '#b9bec2' })
    // 控制箱：进板口一头，黄色的急停
    P.push({ p: [x0 - u(0.25), u(1.0), z0 + u(0.1)], s: [u(0.32), u(0.5), u(0.22)], c: '#d9dcd8' }, { p: [x0 - u(0.25), u(0.62), z0 + u(0.1)], s: [u(0.06), u(0.3), u(0.06)], c: '#b9bec2' })
    return mergeParts(P)
  }, [L, W, x0, z0])
  // 进板、出板两段辊道 + 喷淋室里的传送辊：一根根横着的辊子，上面套几只胶轮
  const rollXs = useMemo(() => Array.from({ length: 30 }, (_, i) => x0 - u(0.35) + i * (L + u(0.7)) / 29), [L, x0])
  const nozzles = useMemo(() => Array.from({ length: 9 }, (_, i) => x0 + u(0.4) + i * (L - u(0.8)) / 8), [L, x0])
  const sumpH = u(0.42), chamber0 = u(0.66), chamberH = u(0.52)
  const cut = useMemo(() => { const t = cutTex().clone(); t.repeat.set(8, 1); t.needsUpdate = true; return t }, [])
  return <group position={[ETCH.x, 0, ETCH.z]}>
    <mesh geometry={geo} castShadow receiveShadow><Painted rough={0.4} metal={0.5} /></mesh>
    {[-0.46, -0.15, 0.15, 0.46].flatMap(x => [-0.42, 0.42].map(z => <mesh key={`${x}${z}`} position={[x * L, u(0.012), z * W]}><cylinderGeometry args={[u(0.035), u(0.04), u(0.024), 16]} /><meshStandardMaterial color="#222" roughness={0.8} /></mesh>))}
    {/* 储液槽：灰色聚丙烯，前壁剖开，里面是蚀刻液 */}
    <RoundedBox args={[L * 0.9, sumpH, u(0.03)]} radius={u(0.008)} position={[0, u(0.12) + sumpH / 2, z0 + u(0.05)]} castShadow receiveShadow>{pp}</RoundedBox>
    <RoundedBox args={[L * 0.9, u(0.03), W - u(0.1)]} radius={u(0.008)} position={[0, u(0.12), 0]} receiveShadow>{pp}</RoundedBox>
    {[-1, 1].map(s => <RoundedBox key={s} args={[u(0.03), sumpH, W - u(0.1)]} radius={u(0.008)} position={[s * L * 0.45, u(0.12) + sumpH / 2, 0]} castShadow>{pp}</RoundedBox>)}
    <mesh position={[0, u(0.12) + sumpH * 0.4, u(0.02)]} renderOrder={5}><boxGeometry args={[L * 0.89, sumpH * 0.78, W - u(0.16)]} /><meshStandardMaterial color={sump} emissive={sump} emissiveIntensity={0.18} transparent opacity={0.82} roughness={0.2} depthWrite={false} /></mesh>
    <mesh position={[0, u(0.12) + sumpH * 0.79 + 0.003, u(0.02)]} rotation-x={-Math.PI / 2} renderOrder={5}><planeGeometry args={[L * 0.89, W - u(0.16)]} /><meshPhysicalMaterial color={sump} roughness={0.05} clearcoat={1} transparent opacity={0.9} depthWrite={false} /></mesh>
    {/* 循环泵：电机加泵壳，泵出口一根竖管上到喷淋管 */}
    <group position={[L * 0.3, u(0.62), z0 - u(0.2)]}>
      <mesh rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[u(0.08), u(0.08), u(0.26), 24]} />{steelPaint('#2c5d8c')}</mesh>
      <mesh position={[-u(0.18), 0, 0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[u(0.07), u(0.09), u(0.1), 24]} />{steelPaint('#7d8489')}</mesh>
    </group>
    <Pipe pts={[[L * 0.3 - u(0.24), u(0.62), z0 - u(0.2)], [L * 0.3 - u(0.24), chamber0 + chamberH + u(0.08), z0 - u(0.2)], [L * 0.3 - u(0.24), chamber0 + chamberH + u(0.08), z0 + u(0.2)]]} r={u(0.022)} color="#c9cdc8" />
    {/* 喷淋室：后壁、两头的端板（中间一道进出板口）、上面的透明盖 */}
    <RoundedBox args={[L, chamberH, u(0.03)]} radius={u(0.008)} position={[0, chamber0 + chamberH / 2, z0 + u(0.015)]} castShadow receiveShadow>{pp}</RoundedBox>
    <RoundedBox args={[L, u(0.03), W]} radius={u(0.008)} position={[0, chamber0, 0]} receiveShadow>{pp}</RoundedBox>
    {[-1, 1].map(s => <group key={s}>
      <RoundedBox args={[u(0.03), roll - chamber0 - u(0.02), W]} radius={u(0.008)} position={[s * L / 2, (chamber0 + roll - u(0.02)) / 2, 0]} castShadow>{pp}</RoundedBox>
      <RoundedBox args={[u(0.03), chamber0 + chamberH - roll - u(0.04), W]} radius={u(0.008)} position={[s * L / 2, (roll + u(0.04) + chamber0 + chamberH) / 2, 0]} castShadow>{pp}</RoundedBox>
    </group>)}
    <mesh position={[0, chamber0 + chamberH + u(0.07), -u(0.05)]} rotation-x={-0.18} renderOrder={8}><boxGeometry args={[L, u(0.012), W * 0.92]} /><meshPhysicalMaterial color="#cfe0e4" transparent opacity={0.22} roughness={0.05} clearcoat={1} envMapIntensity={2.2} depthWrite={false} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * (L / 2 - u(0.01)), chamber0 + chamberH + u(0.04), 0]}><boxGeometry args={[u(0.04), u(0.08), W]} /><Metal kind="stainless" grain="brushed" /></mesh>)}
    <mesh position={[0, chamber0 + chamberH + u(0.04), z0 + u(0.02)]}><boxGeometry args={[L, u(0.08), u(0.04)]} /><Metal kind="stainless" grain="brushed" /></mesh>
    {/* 剖面：前沿一条斜线贴面，标出剖开的地方 */}
    {[chamber0 + u(0.01), chamber0 + chamberH - u(0.01)].map(y => <mesh key={y} position={[0, y, W / 2 - u(0.01)]}><planeGeometry args={[L, u(0.03)]} /><meshStandardMaterial map={cut} roughness={0.8} /></mesh>)}
    {/* 传送辊 */}
    <group ref={rollers}>
      {rollXs.map((x, i) => <group key={i} position={[x, roll - u(0.018), 0]}>
        <mesh rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[u(0.008), u(0.008), W * 0.96, 10]} /><Metal kind="stainless" /></mesh>
        {[-0.36, -0.12, 0.12, 0.36].map(z => <mesh key={z} position-z={z * W} rotation-x={Math.PI / 2}><cylinderGeometry args={[u(0.018), u(0.018), u(0.02), 16]} /><meshStandardMaterial color="#2d3134" roughness={0.6} /></mesh>)}
      </group>)}
    </group>
    {/* 进出板两段辊道的边框 */}
    {[-1, 1].map(s => <group key={s}>{[-1, 1].map(t => <mesh key={t} position={[s * (L / 2 + u(0.18)), roll - u(0.03), t * W * 0.48]}><boxGeometry args={[u(0.36), u(0.05), u(0.03)]} /><Metal kind="stainless" grain="brushed" /></mesh>)}</group>)}
    {/* 上下两排喷淋管，每排沿 x 一根总管、横着一排支管，支管上是扇形喷嘴 */}
    {[roll + u(0.17), roll - u(0.14)].map((y, k) => <group key={k}>
      <mesh position={[0, y, z0 + u(0.08)]} rotation-z={Math.PI / 2}><cylinderGeometry args={[u(0.02), u(0.02), L * 0.92, 14]} /><meshPhysicalMaterial color="#c9cdc8" roughness={0.4} clearcoat={0.4} /></mesh>
      {nozzles.map(x => <group key={x} position={[x, y, 0]}>
        <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[u(0.012), u(0.012), W * 0.84, 12]} /><meshPhysicalMaterial color="#c9cdc8" roughness={0.4} clearcoat={0.4} /></mesh>
        {[-0.3, 0, 0.3].map(z => <mesh key={z} position={[0, k ? u(0.018) : -u(0.018), z * W]} rotation-z={k ? 0 : Math.PI}><cylinderGeometry args={[u(0.006), u(0.011), u(0.022), 10]} /><meshStandardMaterial color="#1f6fb5" roughness={0.5} /></mesh>)}
        {/* 喷出的扇面 */}
        {run && [-0.3, 0, 0.3].map(z => <mesh key={`s${z}`} position={[0, k ? u(0.075) : -u(0.075), z * W]} rotation-z={k ? Math.PI : 0} renderOrder={9}><coneGeometry args={[u(0.07), u(0.11), 16, 1, true]} /><meshBasicMaterial color={SOL.fe3} transparent opacity={0.22} depthWrite={false} side={THREE.DoubleSide} /></mesh>)}
      </group>)}
    </group>)}
    {children}
  </group>
}

// ---------- 置换槽 ----------
/** 海绵铜：一个凹凸不平的矮丘（半球的顶点随机往里外推一点，平着上色，看着是一团团的） */
const spongeCache = new Map<number, THREE.BufferGeometry>()
function spongeGeo(r: number) {
  const hit = spongeCache.get(r); if (hit) return hit
  const g = new THREE.SphereGeometry(r, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position
  let sd = 17; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < p.count; i++) { const k = 0.9 + rnd() * 0.18; p.setXYZ(i, p.getX(i) * k, p.getY(i) * (0.7 + rnd() * 0.6), p.getZ(i) * k) }
  g.computeVertexNormals(); spongeCache.set(r, g)
  return g
}
/**
 * 置换槽（2.4 m 见方、高 1.6 m）：钢板槽体内衬 6 mm 黑色橡胶，坐在混凝土底座上；靠镜头的一面剖开。
 * 槽上横着一根工字钢，中间一台减速电机带着搅拌轴和两层桨叶；右边一只锥形铁粉料斗，下面一根斜着伸进槽口的螺旋加料器；
 * 料斗旁一台台秤；槽底左前方一个出料阀，下面一只带滤布的不锈钢滤筐。
 * liquid：槽里溶液的颜色；copper：槽底海绵铜的多少（0–1）；stir：搅拌在转；feed：加料器在送铁粉；basket：滤筐里的铜（0–1）
 */
export function ReplaceTank({ liquid, copper = 0, stir = false, feed = false, basket = 0, cut = true }: { liquid: string; copper?: number; stir?: boolean; feed?: boolean; basket?: number; cut?: boolean }) {
  const { s, h, t, base, fill } = TANK, hs = s / 2
  const shaft = useRef<THREE.Group>(null)
  useFrame((_, d) => { if (stir && shaft.current) shaft.current.rotation.y += Math.min(d, 1 / 30) * 2.4 })
  const steel = steelPaint('#5d676c'), rubber = <meshStandardMaterial color="#1b1c1e" roughness={0.85} />
  const cutT = useMemo(() => { const x = cutTex().clone(); x.repeat.set(1, 6); x.needsUpdate = true; return x }, [])
  const hopper = useMemo(() => lathe(m([[0.05, 0], [0.06, 0.02], [0.32, 0.5], [0.32, 0.8], [0.34, 0.82]]), { segs: 40, crease: 30 }), [])
  const name = useMemo(() => makeSign(['置换槽', 'Fe + Cu²⁺ = Fe²⁺ + Cu'], '#f2f0ea', '#1e2a33', 512, 200), [])
  return <group position={[TANK.x, 0, TANK.z]}>
    {/* 底座 */}
    <RoundedBox args={[s + u(0.3), base, s + u(0.3)]} radius={u(0.03)} position-y={base / 2} castShadow receiveShadow><meshStandardMaterial color="#b4b2aa" roughness={0.9} /></RoundedBox>
    <group position-y={base}>
      {/* 槽底、后壁、两侧壁：钢板外壳 + 黑色内衬；前壁剖开，只留一道矮的剖面 */}
      <mesh position={[0, t / 2, 0]} castShadow receiveShadow><boxGeometry args={[s, t, s]} />{steel}</mesh>
      <mesh position={[0, h / 2, -hs + t / 2]} castShadow receiveShadow><boxGeometry args={[s, h, t]} />{steel}</mesh>
      {[-1, 1].map(k => <mesh key={k} position={[k * (hs - t / 2), h / 2, 0]} castShadow receiveShadow><boxGeometry args={[t, h, s]} />{steel}</mesh>)}
      <mesh position={[0, h / 2, -hs + t + 0.02]} receiveShadow><boxGeometry args={[s - 2 * t, h - t, 0.04]} />{rubber}</mesh>
      {[-1, 1].map(k => <mesh key={k} position={[k * (hs - t - 0.02), h / 2, 0]} receiveShadow><boxGeometry args={[0.04, h - t, s - 2 * t]} />{rubber}</mesh>)}
      <mesh position={[0, t + 0.02, 0]} receiveShadow><boxGeometry args={[s - 2 * t, 0.04, s - 2 * t]} />{rubber}</mesh>
      {cut ? [-1, 1].map(k => <mesh key={k} position={[k * (hs - t / 2), h / 2, hs + 0.01]}><planeGeometry args={[t, h]} /><meshStandardMaterial map={cutT} roughness={0.8} /></mesh>)
        : <mesh position={[0, h / 2, hs - t / 2]} castShadow><boxGeometry args={[s, h, t]} />{steel}</mesh>}
      {/* 槽口一圈角钢 */}
      {[-1, 1].map(k => <mesh key={k} position={[0, h + u(0.03), k * hs]}><boxGeometry args={[s + u(0.06), u(0.06), u(0.06)]} /><Metal kind="steel" grain="brushed" /></mesh>)}
      {[-1, 1].map(k => <mesh key={k} position={[k * hs, h + u(0.03), 0]}><boxGeometry args={[u(0.06), u(0.06), s + u(0.06)]} /><Metal kind="steel" grain="brushed" /></mesh>)}
      {/* 溶液 */}
      <mesh position={[0, t + 0.04 + (fill - t) / 2, 0]} renderOrder={5}><boxGeometry args={[s - 2 * t - 0.1, fill - t, s - 2 * t - 0.1]} /><meshStandardMaterial color={liquid} emissive={liquid} emissiveIntensity={0.1} transparent opacity={0.5} roughness={0.7} envMapIntensity={0.15} depthWrite={false} /></mesh>
      <mesh position={[0, fill + 0.05, 0]} rotation-x={-Math.PI / 2} renderOrder={5}><planeGeometry args={[s - 2 * t - 0.1, s - 2 * t - 0.1]} /><meshPhysicalMaterial color={liquid} roughness={0.05} clearcoat={1} transparent opacity={0.88} depthWrite={false} /></mesh>
      {/* 槽底的海绵铜 */}
      {copper > 0.01 && <mesh position={[0, t + 0.04, u(0.2)]} scale={[1, Math.max(0.05, copper) * 0.42, 0.8]} castShadow renderOrder={7}><primitive object={spongeGeo(s / 2 - t - 0.3)} attach="geometry" /><meshStandardMaterial color="#93452a" roughness={1} metalness={0.15} flatShading transparent opacity={0.97} /></mesh>}
      {/* 搅拌：工字钢横梁、减速电机、搅拌轴、两层四叶桨 */}
      <mesh position={[0, h + u(0.12), 0]} castShadow><boxGeometry args={[s + u(0.2), u(0.14), u(0.1)]} />{steelPaint('#e0b52a')}</mesh>
      <group position={[0, h + u(0.19), 0]}>
        <mesh position-y={u(0.12)} castShadow><cylinderGeometry args={[u(0.1), u(0.1), u(0.24), 24]} />{steelPaint('#2c5d8c')}</mesh>
        <mesh position-y={u(0.32)} castShadow><cylinderGeometry args={[u(0.13), u(0.13), u(0.18), 24]} />{steelPaint('#2c5d8c')}</mesh>
        {[0, 1, 2, 3].map(i => <mesh key={i} position={[Math.cos(i * 1.57) * u(0.13), u(0.32), Math.sin(i * 1.57) * u(0.13)]}><boxGeometry args={[u(0.02), u(0.16), u(0.02)]} />{steelPaint('#24507a')}</mesh>)}
      </group>
      <group ref={shaft}>
        <mesh position-y={h / 2 + u(0.1)}><cylinderGeometry args={[u(0.025), u(0.025), h - u(0.1), 14]} /><Metal kind="stainless" grain="turned" /></mesh>
        {[u(0.35), u(0.8)].map(y => [0, 1, 2, 3].map(i => <mesh key={`${y}${i}`} position={[Math.cos(i * 1.57) * u(0.2), y, Math.sin(i * 1.57) * u(0.2)]} rotation={[0.5, -i * 1.57, 0]} castShadow><boxGeometry args={[u(0.34), u(0.012), u(0.08)]} /><Metal kind="stainless" /></mesh>))}
      </group>
      {/* 铭牌 */}
      <mesh position={[0, h * 0.82, -hs + t + 0.05]}><planeGeometry args={[u(0.8), u(0.31)]} /><meshStandardMaterial map={name} roughness={0.6} /></mesh>
    </group>
    {/* 铁粉料斗、支架和螺旋加料器 */}
    <group position={[hs + u(0.75), 0, -u(0.4)]}>
      {[-1, 1].flatMap(a => [-1, 1].map(b => <mesh key={`${a}${b}`} position={[a * u(0.26), u(0.75), b * u(0.26)]} castShadow><boxGeometry args={[u(0.05), u(1.5), u(0.05)]} />{steelPaint('#58616a')}</mesh>))}
      <mesh geometry={hopper} position-y={u(1.4)} castShadow><Metal kind="stainless" grain="brushed" /></mesh>
      <mesh position-y={u(2.22)} rotation-x={-Math.PI / 2}><circleGeometry args={[u(0.32), 40]} /><meshStandardMaterial color="#2a2c2f" roughness={0.9} /></mesh>
      <group position={[-u(0.35), u(1.38), 0]} rotation-z={-0.28}>
        <mesh rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[u(0.07), u(0.07), u(0.95), 20]} /><Metal kind="stainless" grain="brushed" /></mesh>
        <mesh position={[u(0.5), 0, 0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[u(0.09), u(0.09), u(0.14), 20]} />{steelPaint('#2c5d8c')}</mesh>
      </group>
      {feed && <Puffs at={[-u(0.78), u(1.55), 0]} on opt={{ rate: 18, life: 0.9, size: [0.4, 1.2], speed: 2.4, dir: [0, -1, 0], spread: 0.18, color: '#3a3c3e', opacity: 0.7, accel: [0, -6, 0] }} />}
    </group>
    {/* 台秤和一袋铁粉 */}
    <group position={[hs + u(1.5), 0, u(0.7)]}>
      <RoundedBox args={[u(0.6), u(0.08), u(0.5)]} radius={u(0.01)} position-y={u(0.04)} castShadow receiveShadow><Metal kind="steel" grain="brushed" /></RoundedBox>
      <mesh position={[-u(0.27), u(0.5), -u(0.22)]}><boxGeometry args={[u(0.03), u(0.92), u(0.03)]} /><Metal kind="steel" /></mesh>
      <RoundedBox args={[u(0.2), u(0.14), u(0.06)]} radius={u(0.01)} position={[-u(0.27), u(0.98), -u(0.2)]} castShadow><meshStandardMaterial color="#e6e7e2" roughness={0.5} /></RoundedBox>
      <RoundedBox args={[u(0.42), u(0.2), u(0.32)]} radius={u(0.06)} position={[0, u(0.18), 0]} castShadow><meshStandardMaterial color="#d8d0b8" roughness={0.95} /></RoundedBox>
    </group>
    {/* 出料阀和滤筐 */}
    <group position={[-hs + u(0.4), 0, hs + u(0.6)]}>
      <Pipe pts={[[0, base + u(0.12), -u(0.6) - 0.3], [0, base + u(0.12), -u(0.2)], [0, u(0.95), -u(0.05)]]} r={u(0.04)} color="#8a9094" metal />
      <mesh position={[0, base + u(0.12), -u(0.35)]} rotation-x={Math.PI / 2}><cylinderGeometry args={[u(0.06), u(0.06), u(0.1), 16]} />{steelPaint('#c2402c')}</mesh>
      <mesh position={[0, u(0.45), 0.6]} castShadow><cylinderGeometry args={[u(0.3), u(0.26), u(0.5), 32, 1, true]} /><meshStandardMaterial color="#c8ccce" metalness={0.7} roughness={0.45} wireframe /></mesh>
      <mesh position={[0, u(0.45), 0.6]}><cylinderGeometry args={[u(0.295), u(0.255), u(0.5), 32, 1, true]} /><meshStandardMaterial color="#e7e2d2" roughness={0.95} side={THREE.DoubleSide} transparent opacity={0.6} /></mesh>
      <mesh position={[0, u(0.7), 0.6]} rotation-x={Math.PI / 2}><torusGeometry args={[u(0.3), u(0.012), 8, 40]} /><Metal kind="stainless" /></mesh>
      {basket > 0.01 && <mesh position={[0, u(0.2) + u(0.18) * basket, 0.6]} scale={[1, 0.6, 1]} castShadow><sphereGeometry args={[u(0.24), 20, 12]} /><meshStandardMaterial color="#a04c2b" roughness={0.95} metalness={0.25} /></mesh>}
      {[0, 1, 2].map(i => <mesh key={i} position={[Math.cos(i * 2.1) * u(0.27), u(0.1), 0.6 + Math.sin(i * 2.1) * u(0.27)]}><cylinderGeometry args={[u(0.015), u(0.015), u(0.2), 8]} /><Metal kind="stainless" /></mesh>)}
    </group>
  </group>
}

// ---------- 再生塔 ----------
/**
 * 填料吸收塔：直径 1.1 m、塔身 6 m，分三段用法兰连起来，坐在 1 m 高的裙座上；靠镜头的半边剖开，里面三段填料（小瓷环）。
 * 塔顶一只喷淋头淋下氯化亚铁溶液，塔底侧面进氯气。塔外一架直梯、塔顶一圈护栏。
 * k：再生的进度（0–1）：塔里自上而下从浅绿变成棕黄；gas：正在通氯气
 */
export function RegenTower({ k = 0, gas = false }: { k?: number; gas?: boolean }) {
  const { r, h, skirt } = TOWER, y0 = skirt
  const ringGeo = useMemo(() => new THREE.TorusGeometry(u(0.03), u(0.012), 5, 10), [])
  const rings = useMemo(() => {
    // 三段填料，每段一层层码放：每层在后半圆里按同心圈排开，环的朝向只在三种之间轮换，看着整齐
    const out: { p: V3; q: V3; band: number }[] = []
    let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
    for (const [a, b] of [[0.62, 1.98], [2.42, 3.78], [4.22, 5.38]]) for (let yy = a; yy <= b; yy += 0.085) {
      const layer = Math.round(yy / 0.085)
      for (let rr = u(0.06); rr < r - u(0.05); rr += u(0.085)) {
        const n = Math.max(2, Math.round(Math.PI * rr / u(0.085)))
        for (let i = 0; i <= n; i++) {
          const ang = (i + (layer % 2) * 0.5) / n * Math.PI, k = (i + layer) % 3
          if (ang > Math.PI) continue
          out.push({ p: [Math.cos(ang) * rr, u(yy), -Math.sin(ang) * rr], q: k === 0 ? [Math.PI / 2, 0, 0] : k === 1 ? [0, ang, 0] : [0.4, ang + 1.2, 0.3 * rnd()], band: yy / 6 })
        }
      }
    }
    return out
  }, [r])
  const ringRef = useRef<THREE.InstancedMesh>(null)
  const colA = useMemo(() => new THREE.Color(SOL.fe2), []), colB = useMemo(() => new THREE.Color(SOL.fe3), [])
  useFrame(() => {
    const mm = ringRef.current; if (!mm) return
    const d = new THREE.Object3D(), c = new THREE.Color()
    rings.forEach((g, i) => {
      if (!mm.userData.set) { d.position.set(...g.p); d.rotation.set(...g.q); d.updateMatrix(); mm.setMatrixAt(i, d.matrix) }
      // 自下而上被氯气氧化：下面先变棕黄
      const turned = Math.max(0, Math.min(1, (k * 1.25 - g.band) * 3))
      c.copy(colA).lerp(colB, turned).lerp(new THREE.Color('#e9e4d8'), 0.08); mm.setColorAt(i, c)
    })
    mm.userData.set = true; mm.instanceMatrix.needsUpdate = true; if (mm.instanceColor) mm.instanceColor.needsUpdate = true
  })
  const shellHalf = useMemo(() => { const g = new THREE.CylinderGeometry(r, r, h, 48, 1, true, Math.PI / 2, Math.PI); g.translate(0, h / 2, 0); return g }, [r, h])
  const cutT = useMemo(() => { const x = cutTex().clone(); x.repeat.set(0.2, 20); x.needsUpdate = true; return x }, [])
  const name = useMemo(() => makeSign(['再生塔', '2FeCl₂ + Cl₂ = 2FeCl₃'], '#f2f0ea', '#1e2a33', 512, 200), [])
  const fallCol = new THREE.Color(SOL.fe2).lerp(new THREE.Color(SOL.fe3), Math.min(1, k * 1.2)).getStyle()
  return <group position={[TOWER.x, 0, TOWER.z]}>
    {/* 裙座和基础 */}
    <mesh position-y={u(0.1)} receiveShadow castShadow><cylinderGeometry args={[r + u(0.3), r + u(0.35), u(0.2), 40]} /><meshStandardMaterial color="#b4b2aa" roughness={0.9} /></mesh>
    <mesh position-y={skirt / 2 + u(0.1)} castShadow><cylinderGeometry args={[r * 0.96, r * 0.96, skirt - u(0.2), 40, 1, true]} />{steelPaint('#d6d8d3')}</mesh>
    <group position-y={y0}>
      {/* 塔身：背面半圆筒（外漆、内衬），前面剖开，剖口两条斜线 */}
      <mesh geometry={shellHalf} castShadow receiveShadow><meshPhysicalMaterial color="#d9dbd6" roughness={0.4} clearcoat={0.4} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={shellHalf} scale={[0.97, 1, 0.97]}><meshStandardMaterial color="#5d6468" roughness={0.7} side={THREE.BackSide} /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * r * 0.985, h / 2, 0]} rotation-y={Math.PI / 2 * 0}><boxGeometry args={[r * 0.03, h, u(0.02)]} /><meshStandardMaterial map={cutT} roughness={0.8} /></mesh>)}
      {/* 三段之间、塔顶、塔底的法兰 */}
      {[0, u(2.2), u(4.0), h].map(y => <group key={y} position-y={y}>
        <mesh castShadow><cylinderGeometry args={[r + u(0.06), r + u(0.06), u(0.06), 48, 1, true, Math.PI / 2, Math.PI]} /><Metal kind="steel" grain="turned" /></mesh>
        {Array.from({ length: 12 }, (_, i) => { const a = Math.PI / 2 + (i + 0.5) / 12 * Math.PI; return <mesh key={i} position={[Math.sin(a) * (r + u(0.04)), u(0.045), Math.cos(a) * (r + u(0.04))]}><cylinderGeometry args={[u(0.012), u(0.012), u(0.03), 6]} /><Metal kind="steel" /></mesh> })}
      </group>)}
      {/* 填料托板 */}
      {[0.55, 2.35, 4.15].map(y => <mesh key={y} position-y={u(y)}><cylinderGeometry args={[r * 0.96, r * 0.96, u(0.03), 40, 1, false, Math.PI / 2, Math.PI]} /><Metal kind="stainless" /></mesh>)}
      {/* 填料：一个个小瓷环，颜色随溶液变 */}
      <instancedMesh ref={ringRef} args={[ringGeo, undefined, rings.length]} castShadow receiveShadow><meshStandardMaterial roughness={0.7} /></instancedMesh>
      {/* 塔顶封头、喷淋头、进液管 */}
      <mesh position-y={h} scale={[1, 0.42, 1]} castShadow><sphereGeometry args={[r, 48, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color="#d9dbd6" roughness={0.4} clearcoat={0.4} /></mesh>
      <mesh position-y={h - u(0.25)}><cylinderGeometry args={[u(0.14), u(0.06), u(0.12), 24]} /><Metal kind="stainless" /></mesh>
      {/* 从喷淋头淋下来的液体：几道细线 */}
      {(gas || (k > 0 && k < 1)) && Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[(i - 4) * u(0.1), h - u(0.33) - u(0.15), -u(0.05) - Math.abs(i - 4) * u(0.02)]} rotation-z={(i - 4) * 0.06} renderOrder={9}><cylinderGeometry args={[u(0.012), u(0.006), u(0.3), 8]} /><meshStandardMaterial color={fallCol} emissive={fallCol} emissiveIntensity={0.5} transparent opacity={0.85} depthWrite={false} /></mesh>)}
      {/* 氯气进口、出液口 */}
      <mesh position={[r + u(0.15), u(0.3), -u(0.1)]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[u(0.05), u(0.05), u(0.3), 16]} /><Metal kind="stainless" /></mesh>
      <Flange at={[r + u(0.3), u(0.3), -u(0.1)]} r={u(0.05)} axis="x" />
      {gas && <>
        <Puffs at={[0, u(0.35), 0.4]} on opt={{ rate: 10, life: 3.6, size: [0.8, 2.2], speed: 2.8, dir: [0, 1, 0], spread: 0.25, color: SOL.chlorine, opacity: 0.4, jitter: [r * 0.6, 0.2, 0.4] }} />
        <Bubbles at={[0, u(0.2), 0.3]} top={u(0.25)} on rate={14} r={0.08} spread={[r * 0.7, 0.4]} speed={0.6} color={SOL.chlorine} opacity={0.6} />
      </>}
      {/* 塔底的液封段：再生后的溶液 */}
      <mesh position={[0, u(0.25), 0]} renderOrder={5}><cylinderGeometry args={[r * 0.95, r * 0.95, u(0.5), 40, 1, false, Math.PI / 2, Math.PI]} /><meshStandardMaterial color={new THREE.Color(SOL.fe2).lerp(new THREE.Color(SOL.fe3), Math.min(1, k * 1.4)).getStyle()} transparent opacity={0.78} depthWrite={false} roughness={0.2} /></mesh>
      {/* 带护笼的爬梯：两根梯梁、一档档踏棍；离地 2.2 m 往上一圈圈护笼箍，几根竖条连着 */}
      <group position={[-r - u(0.25), 0, -u(0.25)]}>
        {[-1, 1].map(s2 => <mesh key={s2} position={[0, h / 2 + u(0.5), s2 * u(0.22)]} castShadow><boxGeometry args={[u(0.05), h + u(1), u(0.05)]} />{steelPaint('#e0b52a')}</mesh>)}
        {Array.from({ length: 21 }, (_, i) => <mesh key={i} position={[0, u(0.3) + i * u(0.3), 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[u(0.014), u(0.014), u(0.44), 8]} />{steelPaint('#e0b52a')}</mesh>)}
        {Array.from({ length: 7 }, (_, i) => <mesh key={`h${i}`} position={[-u(0.34), u(2.2) - y0 + i * u(0.75), 0]} rotation-x={Math.PI / 2}><torusGeometry args={[u(0.36), u(0.018), 6, 32]} />{steelPaint('#e0b52a')}</mesh>)}
        {[0.5, 1.3, 2.1, 2.9, 3.7].map(a => <mesh key={a} position={[-u(0.34) + Math.cos(a) * u(0.36), u(2.2) - y0 + u(2.25), Math.sin(a) * u(0.36)]}><boxGeometry args={[u(0.03), u(4.6), u(0.03)]} />{steelPaint('#e0b52a')}</mesh>)}
      </group>
      <mesh position-y={h + u(0.9)}><torusGeometry args={[r + u(0.2), u(0.02), 6, 40]} />{steelPaint('#e0b52a')}</mesh>
      {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[Math.cos(i * 0.785) * (r + u(0.2)), h + u(0.45), Math.sin(i * 0.785) * (r + u(0.2))]}><boxGeometry args={[u(0.03), u(0.9), u(0.03)]} />{steelPaint('#e0b52a')}</mesh>)}
      <mesh position={[0, u(1.2), -r + u(0.02)]}><planeGeometry args={[u(0.8), u(0.31)]} /><meshStandardMaterial map={name} roughness={0.6} side={THREE.DoubleSide} /></mesh>
    </group>
  </group>
}

/** 玻璃转子流量计：一根竖着的锥形玻璃管，里面一只浮子，两头不锈钢接头，装在一块面板上。原点在面板底下；q 浮子的高度（0–1） */
export function Rotameter({ q = 0 }: { q?: number }) {
  return <group>
    <mesh position={[0, u(0.55), -u(0.03)]} castShadow><boxGeometry args={[u(0.22), u(1.1), u(0.03)]} />{steelPaint('#e6e8e4')}</mesh>
    <mesh position={[0, u(0.08), 0]}><boxGeometry args={[u(0.05), u(1.0), u(0.05)]} /><Metal kind="steel" /></mesh>
    <mesh position={[0, u(0.55), u(0.03)]} renderOrder={8}><cylinderGeometry args={[u(0.03), u(0.022), u(0.4), 24]} /><meshPhysicalMaterial color="#e8f2f2" transparent opacity={0.3} roughness={0.03} clearcoat={1} depthWrite={false} /></mesh>
    {[u(0.33), u(0.77)].map(y => <mesh key={y} position={[0, y, u(0.03)]}><cylinderGeometry args={[u(0.04), u(0.04), u(0.05), 20]} /><Metal kind="stainless" grain="turned" /></mesh>)}
    <mesh position={[0, u(0.37) + q * u(0.34), u(0.03)]}><coneGeometry args={[u(0.018), u(0.03), 16]} /><meshStandardMaterial color="#c62e2e" roughness={0.4} /></mesh>
    {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[u(0.045), u(0.37) + i * u(0.042), u(0.01)]}><planeGeometry args={[u(i % 2 ? 0.015 : 0.025), u(0.003)]} /><meshBasicMaterial color="#222" /></mesh>)}
  </group>
}

/** 氯气钢瓶间：钢结构的雨棚，下面两只横放在托架上的钢瓶（两头护罩、瓶阀），一根紫铜管接到流量计 */
export function CylinderRoom() {
  const geo = useMemo(() => {
    const P: Part[] = []
    for (const x of [-u(1.6), u(1.6)]) for (const z of [-u(1.2), u(1.2)]) P.push({ p: [x, u(1.4), z], s: [u(0.1), u(2.8), u(0.1)], c: '#7a8288' })
    P.push({ p: [0, u(2.85), 0], s: [u(3.6), u(0.08), u(2.8)], c: '#c7cbcc' })
    P.push({ p: [0, u(1.4), -u(1.22)], s: [u(3.2), u(2.8), u(0.05)], c: '#d8dad6' })
    for (const z of [-u(0.5), u(0.5)]) for (const x of [-u(0.8), u(0.8)]) P.push({ p: [x, u(0.18), z], s: [u(0.12), u(0.36), u(0.5)], c: '#3d4146' })
    P.push({ p: [0, u(0.05), 0], s: [u(3.4), u(0.1), u(2.6)], c: '#9e9c94' })
    return mergeParts(P)
  }, [])
  const sign = useMemo(() => makeSign(['氯气钢瓶间', '有毒气体 · 非工作人员勿入'], '#f6d23a', '#1d1d1b', 768, 200), [])
  return <group position={[CYL.x, 0, CYL.z]}>
    <mesh geometry={geo} castShadow receiveShadow><Painted rough={0.6} metal={0.3} /></mesh>
    {[-u(0.5), u(0.5)].map(z => <group key={z} position={[0, u(0.58), z]}>
      <mesh rotation-z={Math.PI / 2} castShadow><capsuleGeometry args={[u(0.3), u(1.5), 8, 32]} />{steelPaint('#6f7a72')}</mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * u(1.05), 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[u(0.2), u(0.2), u(0.2), 24, 1, true]} /><Metal kind="steel" grain="cast" /></mesh>)}
      <mesh position={[u(1.12), u(0.12), 0]}><cylinderGeometry args={[u(0.03), u(0.03), u(0.1), 10]} /><Metal kind="brass" /></mesh>
    </group>)}
    <mesh position={[0, u(2.4), -u(1.19)]}><planeGeometry args={[u(1.6), u(0.42)]} /><meshStandardMaterial map={sign} roughness={0.6} /></mesh>
  </group>
}

/** 立式控制柜：不锈钢柜体、门上一块大屏（屏面由第 7 课另画）、三只指示灯、几只按钮。lamps：三盏灯亮没亮 */
export function ControlCabinet({ lamps = [false, false, false] }: { lamps?: boolean[] }) {
  const { w, h, d, screenY, sw, sh } = CAB
  const labels = useMemo(() => ['原子', '电荷', '电子'].map(t => makeSign([t], '#2a2f33', '#ffffff', 192, 72)), [])
  return <group position={[CAB.x, 0, CAB.z]}>
    <mesh position-y={u(0.05)} castShadow receiveShadow><boxGeometry args={[w + u(0.04), u(0.1), d + u(0.04)]} /><meshStandardMaterial color="#2a2d30" roughness={0.7} /></mesh>
    <RoundedBox args={[w, h - u(0.1), d]} radius={u(0.02)} smoothness={3} position-y={u(0.1) + (h - u(0.1)) / 2} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.32} /></RoundedBox>
    {/* 门缝、铰链、门锁 */}
    {[-1, 1].map(s => <mesh key={s} position={[s * (w / 2 - u(0.02)), h / 2 + u(0.05), d / 2 + 0.01]}><boxGeometry args={[u(0.004), h - u(0.2), u(0.004)]} /><meshStandardMaterial color="#3a3e42" /></mesh>)}
    <mesh position={[w / 2 - u(0.07), u(1.0), d / 2 + u(0.02)]}><boxGeometry args={[u(0.03), u(0.12), u(0.03)]} /><meshStandardMaterial color="#202326" roughness={0.4} /></mesh>
    {/* 屏的黑边框 */}
    <RoundedBox args={[sw + u(0.05), sh + u(0.05), u(0.03)]} radius={u(0.01)} position={[0, screenY, d / 2 + u(0.012)]}><meshStandardMaterial color="#141618" roughness={0.4} /></RoundedBox>
    <mesh position={[0, screenY, d / 2 + u(0.028)]}><planeGeometry args={[sw, sh]} /><meshStandardMaterial color="#0d1a22" roughness={0.3} /></mesh>
    {/* 三只指示灯和下面的字牌 */}
    {[-1, 0, 1].map((s, i) => <group key={i} position={[s * u(0.18), screenY - sh / 2 - u(0.14), d / 2 + u(0.01)]}>
      <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[u(0.035), u(0.04), u(0.03), 24]} /><Metal kind="chrome" /></mesh>
      <mesh position-z={u(0.018)}><sphereGeometry args={[u(0.028), 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={lamps[i] ? '#46e07a' : '#1f3a28'} emissive={lamps[i] ? '#3cff78' : '#000'} emissiveIntensity={lamps[i] ? 1.6 : 0} toneMapped={!lamps[i]} roughness={0.3} /></mesh>
      <mesh position={[0, -u(0.07), 0.005]}><planeGeometry args={[u(0.12), u(0.045)]} /><meshStandardMaterial map={labels[i]} roughness={0.6} /></mesh>
    </group>)}
    {[-0.12, 0, 0.12].map(x => <mesh key={x} position={[u(x), u(0.95), d / 2 + u(0.015)]} rotation-x={Math.PI / 2}><cylinderGeometry args={[u(0.03), u(0.03), u(0.03), 20]} /><meshStandardMaterial color={x < 0 ? '#2f8f6b' : x > 0 ? '#c2402c' : '#d9a520'} roughness={0.4} /></mesh>)}
  </group>
}

/** 尾气碱洗罐：一只立着的玻璃钢罐，底下四条腿 */
export function Scrubber({ at }: { at: V3 }) {
  return <group position={at}>
    {[0, 1, 2, 3].map(i => <mesh key={i} position={[Math.cos(i * 1.57 + 0.78) * u(0.42), u(0.3), Math.sin(i * 1.57 + 0.78) * u(0.42)]}><boxGeometry args={[u(0.06), u(0.6), u(0.06)]} />{steelPaint('#58616a')}</mesh>)}
    <mesh position-y={u(1.4)} castShadow><cylinderGeometry args={[u(0.5), u(0.5), u(1.7), 32]} /><meshPhysicalMaterial color="#d7d2b8" roughness={0.5} clearcoat={0.3} /></mesh>
    <mesh position-y={u(2.3)} castShadow><sphereGeometry args={[u(0.5), 32, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color="#d7d2b8" roughness={0.5} clearcoat={0.3} /></mesh>
    <mesh position-y={u(0.6)} castShadow><sphereGeometry args={[u(0.5), 32, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshPhysicalMaterial color="#d7d2b8" roughness={0.5} clearcoat={0.3} /></mesh>
  </group>
}

/**
 * 管廊和回路：一排门形钢支架上三根管子。蚀刻机出来的废液（蓝绿）→ 置换槽；置换槽出来的氯化亚铁（浅绿）→ 再生塔；再生塔出来的氯化铁（棕黄）→ 蚀刻机。
 * 每段管子上一块流向标。colors 覆盖三段的颜色（第 6 课里随流程变）
 */
export function PipeLoop({ colors }: { colors?: { waste?: string; fe2?: string; fe3?: string } }) {
  const c = { waste: SOL.waste, fe2: SOL.fe2, fe3: SOL.fe3, ...colors }
  const r = u(0.05), y = PIPE_Y
  const rack = useMemo(() => {
    const P: Part[] = []
    for (let x = -20; x <= 100; x += 12) { P.push({ p: [x, y / 2, PIPE_Z - u(0.6)], s: [u(0.18), y + u(0.2), u(0.18)], c: '#6c757c' }, { p: [x, y / 2, PIPE_Z + u(0.6)], s: [u(0.18), y + u(0.2), u(0.18)], c: '#6c757c' }, { p: [x, y - u(0.12), PIPE_Z], s: [u(0.16), u(0.2), u(1.4)], c: '#6c757c' }) }
    return mergeParts(P)
  }, [y])
  const tags = useMemo(() => ({ waste: pipeTag('蚀刻废液', '#2f7f70'), fe2: pipeTag('氯化亚铁溶液', '#6a9a5a'), fe3: pipeTag('氯化铁溶液', '#a8721a') }), [])
  const E = ETCH, T = TANK, W = TOWER
  return <group>
    <mesh geometry={rack} castShadow receiveShadow><Painted rough={0.5} metal={0.4} /></mesh>
    {/* 废液：蚀刻机储液槽 → 管廊 → 置换槽口 */}
    <Pipe pts={[[E.x + E.L * 0.4, u(0.3), E.z - E.W / 2 - u(0.1)], [E.x + E.L * 0.4, u(0.3), PIPE_Z + u(0.35)], [E.x + E.L * 0.4, y + r, PIPE_Z + u(0.35)], [T.x - u(0.5), y + r, PIPE_Z + u(0.35)], [T.x - u(0.5), T.base + T.h + u(0.35), PIPE_Z + u(0.35)], [T.x - u(0.5), T.base + T.h + u(0.35), T.z - T.s / 2 + u(0.3)], [T.x - u(0.5), T.base + T.h - u(0.1), T.z - T.s / 2 + u(0.3)]]} r={r} color={c.waste} />
    {/* 氯化亚铁：置换槽 → 再生塔顶 */}
    <Pipe pts={[[T.x + u(0.5), T.base + T.h + u(0.2), T.z - T.s / 2 + u(0.25)], [T.x + u(0.5), y + r, T.z - T.s / 2 + u(0.25)], [T.x + u(0.5), y + r, PIPE_Z], [W.x, y + r, PIPE_Z], [W.x, W.skirt + W.h + u(0.8), PIPE_Z], [W.x, W.skirt + W.h + u(0.8), W.z], [W.x, W.skirt + W.h + u(0.25), W.z]]} r={r} color={c.fe2} />
    {/* 氯化铁：再生塔底 → 管廊 → 蚀刻机 */}
    <Pipe pts={[[W.x - W.r - u(0.1), W.skirt + u(0.2), W.z - u(0.2)], [W.x - W.r - u(0.6), W.skirt + u(0.2), W.z - u(0.2)], [W.x - W.r - u(0.6), W.skirt + u(0.2), PIPE_Z - u(0.35)], [W.x - W.r - u(0.6), y + r, PIPE_Z - u(0.35)], [E.x - E.L * 0.3, y + r, PIPE_Z - u(0.35)], [E.x - E.L * 0.3, u(0.4), PIPE_Z - u(0.35)], [E.x - E.L * 0.3, u(0.4), E.z - E.W / 2 - u(0.05)]]} r={r} color={c.fe3} />
    {/* 流向标 */}
    {([['waste', T.x - u(4.5), PIPE_Z + u(0.35)], ['fe2', W.x - u(3.5), PIPE_Z], ['fe3', T.x - u(1.5), PIPE_Z - u(0.35)]] as [keyof typeof tags, number, number][]).map(([k, x, z]) => <mesh key={k} position={[x, y + r, z + r + 0.02]}><planeGeometry args={[u(1.4), u(0.26)]} /><meshStandardMaterial map={tags[k]} roughness={0.6} /></mesh>)}
  </group>
}
