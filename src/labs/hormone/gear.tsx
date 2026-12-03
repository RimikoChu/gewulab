// 台面上的器材：烧杯、滴瓶、滴管、台式 pH 计和电极、戴手套的手、注射器、研钵、玻璃杯。尺寸按厘米写，外面用 scale 放大。
import { useMemo, type ReactNode } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Led, Metal, disc, lathe, shell, type RY } from '@/lab-kit'
import { useJob } from './job'
import type { V3 } from './kit'
import { canvasTex, clearGlass, plate } from './mats'
import { ellipsoid, lin, roundCone, smin, sminAll, sstep, mix3, surfaceNetsGen } from './sdf'

const glass = clearGlass(0.05, 0.5), thick = clearGlass(0.1, 0.6)
/** 一段液体：柱体加亮一点的液面。原点在底面正中 */
export function Liquid({ r, h, color, opacity = 0.5, cloudy = false }: { r: number; h: number; color: string; opacity?: number; cloudy?: boolean }) {
  if (h < 0.01) return null
  return <>
    <mesh position-y={h / 2} renderOrder={3}><cylinderGeometry args={[r, r * 0.985, h, 48]} /><meshPhysicalMaterial color={color} transparent opacity={opacity} roughness={cloudy ? 0.9 : 0.1} clearcoat={cloudy ? 0 : 0.5} depthWrite={false} /></mesh>
    <mesh position-y={h + 0.004} rotation-x={-Math.PI / 2} renderOrder={4}><circleGeometry args={[r, 48]} /><meshPhysicalMaterial color={color} transparent opacity={Math.min(0.95, opacity + 0.2)} roughness={cloudy ? 0.5 : 0.06} clearcoat={0.7} depthWrite={false} /></mesh>
  </>
}

// ---------- 烧杯 ----------
export const BK = { r: 2.1, h: 5.9 }
const beakerG = () => {
  const g = shell([[0, 0], [BK.r - 0.3, 0], [BK.r, 0.3], [BK.r, BK.h - 0.35], [BK.r + 0.16, BK.h - 0.08], [BK.r + 0.2, BK.h]] as RY[], 0.14, { segs: 64 })
  const p = g.attributes.position      // 倾倒口：杯沿在 −x 方向拉出一个小嘴
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.max(0, (y - BK.h + 0.75) / 0.75), a = Math.atan2(z, -x); if (k > 0) { const q = k * k * Math.exp(-a * a / 0.05) * 0.5; p.setX(i, x - q) } }
  g.computeVertexNormals(); return g
}
const marks = () => canvasTex(512, 512, g => { g.clearRect(0, 0, 512, 512); g.strokeStyle = g.fillStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 5; g.font = '600 44px sans-serif'; g.textBaseline = 'middle'; for (let i = 1; i <= 4; i++) { const y = 512 - i * 92; g.beginPath(); g.moveTo(150, y); g.lineTo(250, y); g.stroke(); g.fillText(String(i * 10), 268, y); g.beginPath(); g.moveTo(150, y + 46); g.lineTo(200, y + 46); g.stroke() } g.font = '700 46px sans-serif'; g.fillText('50 mL', 290, 60) })
let BG: { g: THREE.BufferGeometry; t: THREE.Texture } | null = null
/** 50 mL 烧杯。原点在杯底正中；level 液面高（cm） */
export function Beaker({ level, color, opacity, cloudy, children }: { level: number; color: string; opacity?: number; cloudy?: boolean; children?: ReactNode }) {
  const b = (BG ??= { g: beakerG(), t: marks() })
  return <group>
    <group position-y={0.15}><Liquid r={BK.r - 0.16} h={level} color={color} opacity={opacity} cloudy={cloudy} /></group>
    {children}
    <mesh geometry={b.g} material={glass} renderOrder={7} />
    <mesh position-y={2.75} rotation-y={Math.PI} renderOrder={8}><cylinderGeometry args={[BK.r + 0.015, BK.r + 0.015, 4.8, 40, 1, true, Math.PI - 0.85, 1.7]} /><meshBasicMaterial map={b.t} transparent depthWrite={false} side={THREE.DoubleSide} /></mesh>
  </group>
}

// ---------- 滴瓶、滴管 ----------
/** 胶头滴管：原点在尖嘴，朝 +y，全长 11；fill 里面吸了多少 */
export function Dropper({ fill = 0.5, squeeze = 0, bulb = '#b9422f' }: { fill?: number; squeeze?: number; bulb?: string }) {
  const g = useMemo(() => ({ tube: shell([[0.08, 0], [0.1, 0.1], [0.14, 1.2], [0.34, 2.0], [0.34, 7.6]] as RY[], 0.06, { segs: 24 }), bulb: lathe([[0.36, 7.2], [0.52, 7.25], [0.55, 7.6], [0.5, 7.9], [0.62, 8.6], [0.64, 9.6], [0.5, 10.5], [0.25, 10.9], [0, 11]] as RY[], { segs: 28, crease: 60 }) }), [])
  return <group>
    {fill > 0.02 && <mesh position-y={2 + 5 * fill / 2} renderOrder={3}><cylinderGeometry args={[0.27, 0.27, 5 * fill, 18]} /><meshPhysicalMaterial color="#d7ecf2" transparent opacity={0.6} roughness={0.1} /></mesh>}
    <mesh geometry={g.tube} material={thick} renderOrder={7} />
    <mesh geometry={g.bulb} castShadow scale={[1 - 0.3 * squeeze, 1, 1]}><meshStandardMaterial color={bulb} roughness={0.55} /></mesh>
  </group>
}
/** 滴瓶：原点在瓶底。out 为真时滴管被拿走了 */
export function DropBottle({ title, sub, bg, out }: { title: string; sub: string; bg: string; out?: boolean }) {
  const g = useMemo(() => shell([[0, 0], [1.75, 0], [1.95, 0.2], [1.95, 4.2], [1.5, 5.1], [0.85, 5.5], [0.82, 6.4], [1.0, 6.5], [1.0, 6.8]] as RY[], 0.16, { segs: 48 }), [])
  const t = useMemo(() => plate(title, sub, { w: 384, h: 300, bg, size: 92 }), [title, sub, bg])
  return <group>
    <group position-y={0.16}><Liquid r={1.76} h={3.5} color="#d5e8ee" opacity={0.42} /></group>
    {!out && <group position-y={0.9}><Dropper fill={0.2} /></group>}
    <mesh geometry={g} material={glass} renderOrder={7} castShadow />
    <mesh position-y={2.2} renderOrder={8}><cylinderGeometry args={[1.97, 1.97, 2.8, 36, 1, true, -0.95, 1.9]} /><meshStandardMaterial map={t} roughness={0.75} side={THREE.DoubleSide} /></mesh>
  </group>
}

// ---------- pH 计 ----------
/** 复合电极：原点在玻璃泡底，朝 +y，长 15 */
export function Electrode() {
  return <group>
    <mesh position-y={0.5} material={thick} renderOrder={6}><sphereGeometry args={[0.5, 24, 16]} /></mesh>
    <mesh position-y={2.0} material={thick} renderOrder={6}><cylinderGeometry args={[0.56, 0.56, 2.8, 24, 1, true]} /></mesh>
    <mesh position-y={2.0}><cylinderGeometry args={[0.14, 0.14, 2.6, 12]} /><Metal kind="zinc" /></mesh>
    <mesh position-y={8.8} castShadow><cylinderGeometry args={[0.62, 0.62, 11, 28]} /><meshPhysicalMaterial color="#23384a" roughness={0.4} clearcoat={0.5} /></mesh>
    <mesh position-y={14.6} castShadow><cylinderGeometry args={[0.45, 0.7, 1.2, 20]} /><meshStandardMaterial color="#14181c" roughness={0.5} /></mesh>
  </group>
}
/** 台式 pH 计：斜面板上一块大读数屏、一排按键。原点在底面正中，屏朝 +z */
export function PhMeter({ text, sub }: { text: string; sub: string }) {
  const body = useMemo(() => { const s = new THREE.Shape(); s.moveTo(-5, 0); s.lineTo(5, 0); s.quadraticCurveTo(5.4, 0, 5.4, 0.5); s.lineTo(5.4, 1.6); s.lineTo(0.2, 8.6); s.quadraticCurveTo(-0.2, 9.1, -0.9, 9.1); s.lineTo(-4.4, 9.1); s.quadraticCurveTo(-5.4, 9.1, -5.4, 8.2); s.lineTo(-5.4, 0.5); s.quadraticCurveTo(-5.4, 0, -5, 0); const g = new THREE.ExtrudeGeometry(s, { depth: 16, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.35, bevelSegments: 3, curveSegments: 10 }); g.translate(0, 0.35, -8); g.rotateY(-Math.PI / 2); return g }, [])
  const tag = useMemo(() => canvasTex(1050, 100, g => { g.fillStyle = '#0c1410'; g.fillRect(0, 0, 1050, 100); g.fillStyle = '#8fd8b0'; g.font = '600 76px "PingFang SC", sans-serif'; g.textBaseline = 'middle'; g.fillText(sub, 26, 54) }), [sub])
  return <group>
    <mesh geometry={body} castShadow receiveShadow><meshPhysicalMaterial color="#e4e8e8" roughness={0.42} clearcoat={0.4} /></mesh>
    <group position={[0, 5.55, 3.18]} rotation-x={-0.64}>
      <RoundedBox args={[14, 6, 0.3]} radius={0.12} position={[0, 0.9, 0.1]}><meshPhysicalMaterial color="#10171b" roughness={0.25} clearcoat={1} /></RoundedBox>
      <Led text={text} w={12.6} h={4.1} position={[0, 1.35, 0.28]} />
      <mesh position={[0, -1.35, 0.28]}><planeGeometry args={[12.6, 1.2]} /><meshBasicMaterial map={tag} toneMapped={false} /></mesh>
      {[-5.2, -1.75, 1.75, 5.2].map((x, i) => <RoundedBox key={x} args={[2.7, 1.2, 0.3]} radius={0.14} position={[x, -3.15, 0.15]}><meshStandardMaterial color={i === 3 ? '#1f8f7c' : '#55636a'} roughness={0.5} /></RoundedBox>)}
    </group>
  </group>
}

// ---------- 手 ----------
/** 捏着东西的手：蓝色丁腈手套，白大褂的袖子伸出画面。被捏的东西竖着穿过原点；手从右上方（后面一点）伸来。单位 cm */
const FINGERS: [V3, V3, V3, number][] = [
  [[3.5, 3.3, -1.5], [1.3, 2.6, -2.3], [0.05, 0.35, -1.15], 0.82], [[4.0, 2.3, -2.1], [1.7, 0.9, -3.0], [0.55, -1.0, -1.55], 0.82], [[4.5, 1.2, -2.2], [2.4, -0.7, -3.0], [1.6, -2.1, -1.3], 0.78], [[5.0, 0.3, -2.0], [3.3, -1.5, -2.5], [2.7, -2.5, -1.0], 0.68],
]
const WR: V3 = [7.6, 5.2, -1.5], FA: V3 = [17, 15, -4.5], FB: V3 = [36, 34, -10]
const gloveF = (x: number, y: number, z: number) => {
  let d = sminAll([ellipsoid(x, y, z, [4.9, 2.6, -1.0], [1.9, 2.0, 1.5], 0.6), roundCone(x, y, z, [5.2, 3.0, -1.1], WR, 1.75, 1.75)], 0.9)
  for (const [a, b, c, r] of FINGERS) d = smin(d, Math.min(roundCone(x, y, z, a, b, r + 0.1, r), roundCone(x, y, z, b, c, r, r * 0.86)), 0.35)
  d = smin(d, smin(roundCone(x, y, z, [4.6, 1.7, 0.5], [2.1, 0.9, 1.9], 1.05, 0.86), roundCone(x, y, z, [2.1, 0.9, 1.9], [0.05, 0.15, 1.2], 0.86, 0.74), 0.2), 0.5)
  return smin(d, roundCone(x, y, z, WR, [9.4, 7.0, -2.0], 2.0, 2.15), 0.4)
}
const sleeveF = (x: number, y: number, z: number) => { const f = Math.sin(x * 0.9 + y * 0.8) * 0.09 + Math.sin(x * 0.35 - z) * 0.14; return Math.max(roundCone(x, y, z, FA, FB, 3.5, 4.4), 0) * 0 + smin(roundCone(x, y, z, [9.6, 7.3, -2.1], FA, 2.75, 3.4), roundCone(x, y, z, FA, FB, 3.4, 4.3), 1.2) + f }
export function* handGen() {
  const blue = lin('#78b2ee'), dark = lin('#4a86cc')
  const glove = yield* surfaceNetsGen(gloveF, [[-1.6, -3.8, -4.6], [11.8, 9.6, 3.4]], 0.3, p => mix3(dark, blue, sstep(-3, 2, p[1])))
  const sleeve = yield* surfaceNetsGen(sleeveF, [[6, 3.5, -15], [41, 39, 3]], 0.75)
  return { glove, sleeve }
}
export function Hand() {
  const g = useJob('hand', handGen)
  if (!g) return null
  return <group>
    <mesh geometry={g.glove} castShadow><meshPhysicalMaterial vertexColors roughness={0.5} clearcoat={0.25} clearcoatRoughness={0.5} /></mesh>
    <mesh geometry={g.sleeve} castShadow><meshStandardMaterial color="#e9ebe6" roughness={0.9} /></mesh>
  </group>
}

// ---------- 注射器、研钵、杯子 ----------
/** 玻璃注射器：原点在针尖，朝 +y。push 推进去多少（0–1） */
export function Syringe({ push = 0, color = '#cfe6ee' }: { push?: number; color?: string }) {
  const g = useMemo(() => ({ barrel: shell([[0.5, 4], [0.5, 4.8], [1.1, 5.2], [1.1, 12.4], [1.9, 12.45], [1.9, 12.75]] as RY[], 0.12, { segs: 36 }), piston: lathe([[0, 0], [0.92, 0], [0.96, 0.1], [0.96, 1.0], [0.35, 1.1], [0.35, 7.8], [1.2, 7.9], [1.2, 8.2], [0, 8.3]] as RY[], { segs: 32 }) }), [])
  const L = 5.6 * (1 - push)
  return <group>
    <mesh position-y={2}><cylinderGeometry args={[0.07, 0.05, 4, 12]} /><Metal kind="chrome" /></mesh>
    <mesh position-y={4.1}><cylinderGeometry args={[0.55, 0.4, 0.9, 20]} /><Metal kind="brass" /></mesh>
    {L > 0.05 && <mesh position-y={5.3 + L / 2} renderOrder={3}><cylinderGeometry args={[0.95, 0.95, L, 32]} /><meshPhysicalMaterial color={color} transparent opacity={0.75} roughness={0.15} /></mesh>}
    <mesh geometry={g.piston} position-y={5.3 + L} castShadow><meshPhysicalMaterial color="#eef3f4" roughness={0.25} clearcoat={0.6} /></mesh>
    {[0, 1, 2, 3, 4, 5].map(i => <mesh key={i} position={[0, 5.9 + i, 0]} renderOrder={8}><cylinderGeometry args={[1.115, 1.115, 0.05, 24, 1, true, -0.4, i % 2 ? 0.5 : 0.8]} /><meshBasicMaterial color="#22343c" side={THREE.DoubleSide} /></mesh>)}
    <mesh geometry={g.barrel} material={thick} renderOrder={7} />
  </group>
}
/** 研钵和研杵：里面是磨碎的小肠黏膜和细沙。原点在底面正中 */
export function Mortar({ grind = false }: { grind?: boolean }) {
  const g = useMemo(() => ({ bowl: shell([[0, 0], [2.6, 0], [2.7, 0.5], [2.5, 0.8], [3.9, 2.0], [4.7, 3.6], [4.95, 4.8], [5.05, 5.0]] as RY[], 0.55, { segs: 56 }), pestle: lathe([[0, 0], [0.8, 0.15], [1.15, 0.7], [1.1, 1.4], [0.6, 2.2], [0.5, 7.5], [0.75, 8.3], [0.7, 8.8], [0, 9.0]] as RY[], { segs: 32, crease: 60 }) }), [])
  return <group>
    <mesh geometry={g.bowl} castShadow receiveShadow><meshPhysicalMaterial color="#f0eee6" roughness={0.3} clearcoat={0.5} side={THREE.DoubleSide} /></mesh>
    <mesh position-y={1.9} scale={[1, 0.25, 1]}><sphereGeometry args={[3.2, 32, 16]} /><meshStandardMaterial color="#c98276" roughness={0.75} /></mesh>
    <group position={[0.4, 1.4, 0.2]} rotation={[0.25, grind ? 1 : 0, -0.5]}><mesh geometry={g.pestle} castShadow><meshPhysicalMaterial color="#f0eee6" roughness={0.35} clearcoat={0.4} /></mesh></group>
  </group>
}
/** 一只玻璃杯，原点在手心（杯子中段）。fill 剩多少；color 里面的液体 */
export function Cup({ fill, color = '#f3e6bd', r = 0.36, h = 1.25 }: { fill: number; color?: string; r?: number; h?: number }) {
  const g = useMemo(() => shell([[0, 0], [r * 0.82, 0], [r * 0.86, 0.04], [r, h]] as RY[], 0.03, { segs: 40 }), [r, h])
  return <group position-y={-h * 0.45}>
    <group position-y={0.06}><Liquid r={r * 0.86} h={(h - 0.2) * fill} color={color} opacity={0.75} /></group>
    <mesh geometry={g} material={thick} renderOrder={7} />
  </group>
}
/** 一支带橡胶塞的小架子上的量筒：接胰液、接尿。原点在底面正中；ml 液面占满刻度的几成 */
export function Cylinder({ r, h, fill, color, ticks = 10, label }: { r: number; h: number; fill: number; color: string; ticks?: number; label: string }) {
  const g = useMemo(() => ({ c: mergeGeometries([shell([[0, 0.12 * h], [r * 0.9, 0.12 * h], [r, 0.13 * h], [r, h * 0.98], [r * 1.12, h]] as RY[], r * 0.07, { segs: 40 }), disc(r * 1.9, 0.05 * h), new THREE.CylinderGeometry(r * 0.5, r * 0.8, 0.09 * h, 32).translate(0, 0.09 * h, 0)].map(q => { const n = q.index ? q.toNonIndexed() : q; return n })) }), [r, h])
  const t = useMemo(() => canvasTex(256, 1024, c => { c.clearRect(0, 0, 256, 1024); c.strokeStyle = c.fillStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 6; c.font = '600 46px sans-serif'; c.textBaseline = 'middle'; for (let i = 0; i <= ticks; i++) { const y = 1000 - i * 940 / ticks; c.beginPath(); c.moveTo(30, y); c.lineTo(i % 2 ? 90 : 130, y); c.stroke() } c.fillText(label, 110, 30) }), [ticks, label])
  return <group>
    <group position-y={0.14 * h}><Liquid r={r * 0.9} h={0.8 * h * Math.min(1.02, fill)} color={color} opacity={0.75} /></group>
    <mesh geometry={g.c} material={thick} renderOrder={7} />
    <mesh position-y={0.14 * h + 0.4 * h} renderOrder={8}><cylinderGeometry args={[r * 1.01, r * 1.01, 0.84 * h, 32, 1, true, -0.7, 1.4]} /><meshBasicMaterial map={t} transparent depthWrite={false} side={THREE.DoubleSide} /></mesh>
  </group>
}
