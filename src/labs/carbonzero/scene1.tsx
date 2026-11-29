// 第 1 课的器材：展示厅门前的“地球能量收支”演示台。不锈钢台面上嵌一块黑色石板（代表地面），一角盖着白色的冰雪片；
// 左上方一盏带反光罩的太阳灯；石板上方的导轨能推入一片带金属框的“大气片”；一根立柱伸出两条横臂，装着四只辐射表；
// 石板旁竖着一支大温度计，台边一只“收—放”平衡表。能量的进出画成箭头：太阳短波亮黄，长波暗红，宽度按 W/m² 画。
import { useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { Led, Metal, Painted, disc, lathe, mergeParts, shell, type Part } from '@/lab-kit'
import { DEMO } from './layout'
import { box, cyl, type V3 } from './kit'
import { FONT, screenCanvas } from './mats'
import { Flow, GAS } from './flow'

/** 台面上各处的位置（相对台面中心，y 从台面量起） */
export const S1 = { slabY: 0.05, paneY: 0.45, lamp: [-0.95, 1.32, 0] as V3, post: [0.72, 0, -0.3] as V3, therm: [-0.55, 0, 0.32] as V3, gauge: [0.95, 0, 0.36] as V3 }
export type Meter = 'in' | 'up' | 'back' | 'space'
/** 四只辐射表的位置、朝向（1 朝上、−1 朝下）、量的是哪一支箭头 */
export const METERS: Record<Meter, { at: V3; face: 1 | -1; name: string; what: string }> = {
  in: { at: [0.32, 1.02, -0.08], face: 1, name: '朝上的表（大气片上方）', what: '太阳灯照下来的短波辐射' },
  space: { at: [0.32, 0.86, -0.08], face: -1, name: '朝下的表（大气片上方）', what: '往太空去的长波辐射（透过去的加上大气片向上的）' },
  back: { at: [0.32, 0.29, -0.08], face: 1, name: '朝上的表（大气片下方）', what: '大气片向下的长波辐射（逆辐射）' },
  up: { at: [0.32, 0.17, -0.08], face: -1, name: '朝下的表（大气片下方）', what: '地面（石板）向上的长波辐射' },
}
export const at1 = (p: V3): V3 => [DEMO.x + p[0], DEMO.top + p[1], DEMO.z + p[2]]
const K = 0.00062   // 箭头宽度：每 W/m² 多少米

/** 一支扁平的能量箭头，从 a 指到 b，宽 w */
function Beam({ a, b, w, color, on = 1 }: { a: V3; b: V3; w: number; color: string; on?: number }) {
  const geo = useMemo(() => {
    const s = new THREE.Shape(), hw = 0.5, hl = 0.2
    s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(hw, 1 - hl); s.lineTo(hw * 1.9, 1 - hl); s.lineTo(0, 1); s.lineTo(-hw * 1.9, 1 - hl); s.lineTo(-hw, 1 - hl); s.lineTo(-hw, 0)
    return new THREE.ShapeGeometry(s)
  }, [])
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) - Math.PI / 2
  if (w < 0.004 || on < 0.02) return null
  return <mesh geometry={geo} position={at1(a)} rotation-z={ang} scale={[w, L, 1]} renderOrder={8}>
    <meshBasicMaterial color={color} transparent opacity={0.62 * on} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
  </mesh>
}

/** 一只辐射表：小表头加一只玻璃半球罩，face 朝上或朝下 */
function Radiometer({ at, face, hot, onPick }: { at: V3; face: 1 | -1; hot: boolean; onPick: () => void }) {
  const g = useMemo(() => ({ body: lathe([[0, 0], [0.05, 0], [0.052, 0.006], [0.052, 0.034], [0.038, 0.04], [0, 0.04]]), ring: disc(0.075, 0.006, { hole: 0.05 }) }), [])
  return <group position={at1(at)} rotation-x={face < 0 ? Math.PI : 0} onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onPick() }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
    <mesh geometry={g.body} castShadow><meshPhysicalMaterial color="#f1f1ec" roughness={0.3} clearcoat={0.6} /></mesh>
    <mesh geometry={g.ring} position-y={0.012} castShadow><Metal kind="aluminum" grain="turned" /></mesh>
    <mesh position-y={0.04}><cylinderGeometry args={[0.012, 0.012, 0.004, 20]} /><meshStandardMaterial color="#121314" /></mesh>
    <mesh position-y={0.04} renderOrder={4}><sphereGeometry args={[0.026, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color="#ffffff" roughness={0.02} transparent opacity={0.3} depthWrite={false} envMapIntensity={1.8} /></mesh>
    {hot && <mesh position-y={0.02}><torusGeometry args={[0.09, 0.006, 8, 40]} /><meshBasicMaterial color="#35c7b3" toneMapped={false} /></mesh>}
  </group>
}

/** 温度计：玻璃管、红色液柱、刻度板（−30 到 +30 ℃） */
function Thermometer({ tC }: { tC: number }) {
  const H = 0.62, y0 = 0.12
  const scale = useMemo(() => {
    const { g, t } = screenCanvas(128, 640)
    g.fillStyle = '#f6f5ef'; g.fillRect(0, 0, 128, 640)
    g.fillStyle = '#2b2c2e'; g.textAlign = 'right'; g.textBaseline = 'middle'
    for (let c = -30; c <= 30; c += 2) { const y = 620 - (c + 30) / 60 * 600; g.fillRect(c % 10 === 0 ? 76 : 92, y - 1.5, c % 10 === 0 ? 40 : 24, 3); if (c % 10 === 0) { g.font = `600 28px ${FONT}`; g.fillText(String(c), 70, y) } }
    g.fillStyle = '#c0392b'; g.font = `700 30px ${FONT}`; g.textAlign = 'center'; g.fillText('℃', 64, 20)
    t.needsUpdate = true; return t
  }, [])
  const tube = useMemo(() => shell([[0, 0], [0.022, 0], [0.022, H], [0.012, H + 0.02]], 0.003), [])
  const h = Math.max(0.01, Math.min(1, (tC + 30) / 60)) * (H - 0.06)
  return <group position={at1(S1.therm)}>
    <mesh position={[0, 0.03, 0]} castShadow><boxGeometry args={[0.16, 0.06, 0.1]} /><Metal kind="stainless" grain="brushed" /></mesh>
    <mesh position={[-0.055, y0 + H / 2, -0.03]}><planeGeometry args={[0.1, H]} /><meshStandardMaterial map={scale} roughness={0.6} /></mesh>
    <group position={[0.035, y0 - 0.06, 0]}>
      <mesh position-y={0.03}><sphereGeometry args={[0.026, 20, 14]} /><meshStandardMaterial color="#c4271b" roughness={0.3} /></mesh>
      <mesh position-y={0.05 + h / 2}><cylinderGeometry args={[0.008, 0.008, h, 12]} /><meshStandardMaterial color="#d22a1c" roughness={0.3} emissive="#5a0a04" /></mesh>
      <mesh geometry={tube} position-y={0.03} renderOrder={3}><meshPhysicalMaterial color="#ffffff" roughness={0.03} transparent opacity={0.28} depthWrite={false} side={THREE.DoubleSide} envMapIntensity={1.6} /></mesh>
    </group>
  </group>
}

/** “收—放”平衡表：表盘、指针。tilt −1 到 1：放出的少于收到的时偏向“收”一边 */
function Gauge({ tilt }: { tilt: number }) {
  const needle = useRef<THREE.Mesh>(null), cur = useRef(0)
  const face = useMemo(() => {
    const { g, t } = screenCanvas(256, 160)
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, 256, 160)
    g.strokeStyle = '#2b2c2e'; g.lineWidth = 4; g.beginPath(); g.arc(128, 140, 100, Math.PI * 1.15, Math.PI * 1.85); g.stroke()
    for (let k = -4; k <= 4; k++) { const a = Math.PI * 1.5 + k * 0.14; g.lineWidth = k === 0 ? 6 : 3; g.strokeStyle = k === 0 ? '#0b8277' : '#2b2c2e'; g.beginPath(); g.moveTo(128 + Math.cos(a) * 88, 140 + Math.sin(a) * 88); g.lineTo(128 + Math.cos(a) * (k === 0 ? 70 : 78), 140 + Math.sin(a) * (k === 0 ? 70 : 78)); g.stroke() }
    g.fillStyle = '#2b2c2e'; g.font = `700 26px ${FONT}`; g.textAlign = 'center'; g.fillText('收到', 52, 64); g.fillText('放出', 204, 64)
    t.needsUpdate = true; return t
  }, [])
  useFrame((_, d) => { cur.current += (tilt - cur.current) * (1 - Math.exp(-Math.min(d, 1 / 30) / 0.3)); if (needle.current) needle.current.rotation.z = -cur.current * 0.55 })
  return <group position={at1(S1.gauge)}>
    <mesh position={[0, 0.09, 0]} castShadow><boxGeometry args={[0.3, 0.2, 0.06]} /><meshPhysicalMaterial color="#2b3033" roughness={0.4} clearcoat={0.5} /></mesh>
    <mesh position={[0, 0.095, 0.031]}><planeGeometry args={[0.26, 0.16]} /><meshStandardMaterial map={face} roughness={0.5} /></mesh>
    <mesh ref={needle} position={[0, 0.03, 0.035]}><boxGeometry args={[0.006, 0.17, 0.004]} /><meshStandardMaterial color="#c0392b" /></mesh>
  </group>
}

/** 整个演示台。flux：各项（W/m²，已经按当前温度算好）；lamp 灯亮没亮；pane 推入的大气片（null 没有）；ice 冰雪片的大小（0–1）；tC 地面温度 */
export function DemoRig({ flux, lamp, pane, ice, tC, tilt, pick, onPick, ledT }: {
  flux: { inc: number; refl: number; up: number; caught: number; back: number; through: number; atmUp: number }; lamp: number; pane: 'now' | 'more' | null; ice: number; tC: number; tilt: number
  pick: Meter | null; onPick: (m: Meter) => void; ledT: string
}) {
  const g = useMemo(() => {
    const P: Part[] = []
    // 台子：不锈钢的框架、四条腿、调平脚、下面一层搁板
    for (const x of [-1.25, 1.25]) for (const z of [-0.45, 0.45]) P.push(box(x, -DEMO.top, z, 0.05, DEMO.top - 0.04, 0.05, '#b9bdc0'), cyl(x, -DEMO.top, z, 0.035, 0.03, '#2b2f33'))
    P.push(box(0, -DEMO.top + 0.18, 0, 2.5, 0.03, 0.9, '#c9cdd0'))
    for (const z of [-0.47, 0.47]) P.push(box(0, -0.12, z, 2.56, 0.1, 0.03, '#b9bdc0'))
    // 太阳灯：立柱、横臂
    P.push(box(S1.lamp[0] - 0.15, 0, -0.38, 0.06, S1.lamp[1] + 0.12, 0.06, '#3a3f43'), box(S1.lamp[0] - 0.05, S1.lamp[1] + 0.1, -0.38, 0.28, 0.05, 0.05, '#3a3f43'), box(S1.lamp[0] + 0.05, S1.lamp[1] - 0.05, -0.2, 0.05, 0.05, 0.4, '#3a3f43'))
    // 大气片的导轨：石板两侧各一条，往右伸出去
    for (const z of [-0.36, 0.36]) P.push(box(0.35, S1.paneY - 0.02, z, 1.6, 0.02, 0.025, '#aeb3b6'), box(-0.42, 0, z, 0.03, S1.paneY - 0.02, 0.03, '#aeb3b6'), box(1.1, 0, z, 0.03, S1.paneY - 0.02, 0.03, '#aeb3b6'))
    // 辐射表的立柱和两条横臂
    P.push(box(S1.post[0], 0, S1.post[2], 0.05, 1.08, 0.05, '#3a3f43'), box(S1.post[0], 0, S1.post[2], 0.18, 0.02, 0.18, '#3a3f43'))
    for (const y of [0.23, 0.94]) P.push(box((S1.post[0] + 0.32) / 2, y, -0.08 - 0.11, S1.post[0] - 0.32 + 0.03, 0.025, 0.025, '#3a3f43', [0, -0.38, 0]))
    // 控制盒
    P.push(box(-1.0, 0, 0.3, 0.32, 0.14, 0.2, '#2b3033'))
    return mergeParts(P)
  }, [])
  const top = useMemo(() => ({ hood: shell([[0.03, 0], [0.09, 0.02], [0.2, 0.13], [0.22, 0.16]], 0.004), fins: lathe([[0.06, 0], [0.09, 0], [0.09, 0.1], [0.06, 0.1]], { closed: true }) }), [])
  const px = pane ? 0 : 0.92
  const paneCol = pane === 'more' ? '#b2475a' : '#4f8fbf'
  // 太阳灯的方向：从灯指向石板中心
  const lampAim = Math.atan2(S1.slabY - S1.lamp[1], 0.05 - S1.lamp[0])
  // 箭头
  const W = (v: number) => v * K
  const sx = -0.06
  const inA: V3 = [S1.lamp[0] + 0.12, S1.lamp[1] - 0.12, 0.06], inB: V3 = [sx - 0.05, S1.slabY + 0.02, 0.06]
  const upTop = pane ? S1.paneY - 0.02 : 1.25
  return <group>
    <mesh geometry={g} position={[DEMO.x, DEMO.top, DEMO.z]} castShadow receiveShadow><Painted rough={0.35} metal={0.55} /></mesh>
    {/* 台面：拉丝不锈钢，中间嵌一块黑色石板 */}
    <mesh position={[DEMO.x, DEMO.top - 0.02, DEMO.z]} castShadow receiveShadow><boxGeometry args={[2.6, 0.04, 1.0]} /><Metal kind="stainless" grain="brushed" repeat={[3, 1]} /></mesh>
    <mesh position={at1([0, 0.025, 0])} castShadow receiveShadow><boxGeometry args={[0.62, 0.05, 0.62]} /><meshPhysicalMaterial color="#141516" roughness={0.55} clearcoat={0.2} /></mesh>
    {/* 冰雪片：一角的白色小片，冰雪少一点时缩小一圈 */}
    <mesh position={at1([-0.2 + 0.08 * (1 - ice), 0.052, 0.2 - 0.08 * (1 - ice)])} rotation-x={-Math.PI / 2} scale={[0.4 + 0.6 * ice, 0.4 + 0.6 * ice, 1]}><planeGeometry args={[0.2, 0.2]} /><meshPhysicalMaterial color="#f4f8fb" roughness={0.35} clearcoat={0.6} /></mesh>
    {/* 太阳灯 */}
    <group position={at1(S1.lamp)} rotation-z={lampAim + Math.PI / 2}>
      <mesh geometry={top.hood} rotation-x={Math.PI} castShadow><meshStandardMaterial color="#d8dadb" metalness={0.9} roughness={0.15} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={top.fins} castShadow><Metal kind="aluminum" grain="turned" /></mesh>
      <mesh position-y={-0.08}><sphereGeometry args={[0.05, 20, 14]} /><meshBasicMaterial color={lamp > 0.5 ? '#fff6d0' : '#8a8a84'} toneMapped={false} /></mesh>
    </group>
    {lamp > 0.5 && <pointLight position={at1([S1.lamp[0] + 0.1, S1.lamp[1] - 0.15, 0])} intensity={3} distance={4} color="#fff1c8" />}
    {/* 大气片：一片带金属框的玻璃，沿导轨推入 */}
    <group position={at1([px, S1.paneY, 0])}>
      <mesh renderOrder={4}><boxGeometry args={[0.7, 0.012, 0.7]} /><meshPhysicalMaterial color={paneCol} roughness={0.05} transparent opacity={0.28} depthWrite={false} envMapIntensity={1.5} /></mesh>
      {[[-0.36, 0], [0.36, 0]].map(([x], i) => <mesh key={i} position={[x, 0, 0]} castShadow><boxGeometry args={[0.025, 0.03, 0.74]} /><meshStandardMaterial color={paneCol} metalness={0.6} roughness={0.35} /></mesh>)}
      {[-0.36, 0.36].map(z => <mesh key={z} position={[0, 0, z]} castShadow><boxGeometry args={[0.74, 0.03, 0.025]} /><meshStandardMaterial color={paneCol} metalness={0.6} roughness={0.35} /></mesh>)}
    </group>
    {/* 四只辐射表 */}
    {(Object.keys(METERS) as Meter[]).map(k => <Radiometer key={k} at={METERS[k].at} face={METERS[k].face} hot={pick === k} onPick={() => onPick(k)} />)}
    <Thermometer tC={tC} />
    <Gauge tilt={tilt} />
    <Led text={ledT} w={0.24} h={0.08} position={at1([-1.0, 0.07, 0.401])} />
    {/* 能量箭头：短波（亮黄）进来、弹回去一部分；长波（暗红）从石板往上，到大气片处分成被拦下的和透过去的 */}
    <Beam a={inA} b={inB} w={W(flux.inc)} color={GAS.sun} on={lamp} />
    <Beam a={[sx + 0.08, S1.slabY + 0.03, 0.06]} b={[0.62, 1.18, 0.06]} w={W(flux.refl)} color="#fff3a6" on={lamp} />
    <Beam a={[0.08, S1.slabY + 0.02, 0.07]} b={[0.08, upTop, 0.07]} w={W(flux.up)} color={GAS.ir} />
    {pane && <>
      <Beam a={[0.08 - W(flux.up) / 2 + W(flux.through) / 2, S1.paneY + 0.02, 0.07]} b={[0.08 - W(flux.up) / 2 + W(flux.through) / 2, 1.25, 0.07]} w={W(flux.through)} color={GAS.ir} />
      <Beam a={[0.3, S1.paneY + 0.02, 0.07]} b={[0.3, 1.25, 0.07]} w={W(flux.atmUp)} color="#e0604c" />
      <Beam a={[-0.2, S1.paneY - 0.02, 0.07]} b={[-0.2, S1.slabY + 0.03, 0.07]} w={W(flux.back)} color="#e0604c" />
    </>}
    <Flow paths={[[at1(inA), at1(inB)]]} density={14} speed={0.7} size={0.012} color={() => GAS.sun} on={lamp} />
    <Flow paths={[[at1([0.08, S1.slabY + 0.03, 0.08]), at1([0.08, upTop, 0.08])]]} density={Math.max(4, flux.up / 30)} speed={0.4} size={0.01} color={() => '#ff8a70'} on={flux.up > 5 ? 1 : 0} />
    {pane && <Flow paths={[[at1([-0.2, S1.paneY - 0.03, 0.08]), at1([-0.2, S1.slabY + 0.03, 0.08])]]} density={Math.max(4, flux.back / 30)} speed={0.35} size={0.01} color={() => '#ff8a70'} on={flux.back > 5 ? 1 : 0} />}
  </group>
}
