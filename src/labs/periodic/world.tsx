// 元素周期律实验室的大场景：科技馆的元素厅。长方形展厅，深灰地面，顶上轨道射灯。
// 北墙整面是周期表墙（wall.tsx），墙前自西向东一排展台：原子模型台、碱金属台、原子核台、第三周期台、导电性小台、卤素通风橱、防爆展柜；
// 展厅中间是插卡台和曲线屏的位置，东墙一条“每个周期多少种元素”的灯带，南面是入口和休息凳。
// 整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。画面里 1 m 画成 M 个单位；下面的位置都先按米写，再乘 M。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { LabStage, Metal, Painted, disc, lathe, mergeParts, useConcrete, type Label, type Part } from '@/lab-kit'
import { benchTex, makeSign } from './mats'
import { PeriodicWall } from './wall'

export const M = 6
export type V3 = [number, number, number]
const u = (v: number) => v * M
/** 展台台面的高度（m） */
export const TOP = 0.9
/** 展厅：x 的范围、北墙（周期表墙面）z = 0、南墙的 z、层高（m） */
export const HALL = { x0: -11, x1: 11, z1: 27, h: 8.5 }

/** 各展台的中心（m）：x、z */
export const ST = {
  l1: [-8.0, 2.4], l4: [-4.8, 2.4], l3: [-2.6, 2.4], l6: [-0.2, 2.4], x2: [2.0, 2.4], l5: [4.2, 2.4], x1: [7.8, 2.4],
  l2: [-2.3, 6.2], l7: [2.6, 6.4],
} as const satisfies Record<string, readonly [number, number]>

const spot = (x: number, y: number, z: number, w: number, h: number, view: [number, number]) => ({ target: new THREE.Vector3(u(x), u(y), u(z)), span: [u(w), u(h)] as [number, number], view })
/** 各课的机位（都按米写）：主角放在画面中间，每一处的远近和角度都不一样。带后缀的是这一课里镜头会飞去的第二处 */
export const SPOT = {
  l1: spot(ST.l1[0] + 0.2, 1.5, ST.l1[1], 1.75, 1.2, [-0.38, 0.2]),
  l2: spot(-0.1, 3.75, 0.6, 10.7, 5.0, [0.0, 0.07]),
  l3: spot(ST.l3[0], TOP + 0.2, ST.l3[1], 0.85, 0.45, [0.22, 0.24]),
  l3h: spot(-4.35, 6.2, 0, 2.9, 1.7, [0.14, 0.04]),
  l3c: spot(2.8, 5.8, 0, 2.9, 1.7, [-0.1, 0.04]),
  l4: spot(ST.l4[0] + 0.02, TOP + 0.07, ST.l4[1] + 0.07, 0.4, 0.24, [0.3, 0.2]),
  l4w: spot(-4.45, 4.75, 0, 2.2, 3.0, [0.22, 0.04]),
  l5: spot(ST.l5[0] - 0.01, TOP + 0.12, ST.l5[1] + 0.02, 0.6, 0.34, [-0.1, 0.12]),
  l5w: spot(4.0, 4.95, 0, 2.6, 2.6, [-0.2, 0.04]),
  l6: spot(ST.l6[0] - 0.6, TOP + 0.16, ST.l6[1], 0.34, 0.44, [-0.25, 0.1]),
  l6b: spot(ST.l6[0] - 0.02, TOP + 0.12, ST.l6[1] - 0.02, 0.56, 0.34, [0.08, 0.2]),
  l6c: spot(ST.l6[0] + 0.6, TOP + 0.08, ST.l6[1], 0.5, 0.3, [0.3, 0.2]),
  l6w: spot(0, 4.94, 0, 10.3, 1.0, [0, 0.03]),
  l7: spot(ST.l7[0] - 0.4, 1.45, ST.l7[1], 3.2, 1.7, [0.12, 0.05]),
  l7w: spot(2.52, 4.82, 0, 2.6, 2.0, [0.1, 0.03]),
  x1: spot(ST.x1[0] - 0.06, TOP + 0.2, ST.x1[1] + 0.02, 0.72, 0.42, [-0.25, 0.22]),
  x2: spot(2.6, 4.9, 0, 4.2, 3.0, [0.12, 0.06]),
  x2t: spot(ST.x2[0], TOP + 0.05, ST.x2[1], 0.6, 0.36, [0.3, 0.38]),
  x3: spot(10.9, 3.6, 5.2, 7.5, 3.4, [-1.45, 0.08]),
  q: spot(0.5, 3.6, 2.5, 12.5, 6.0, [-0.42, 0.13]),
}
export type SpotKey = keyof typeof SPOT

/** 每一课交给世界的要求：工作灯照到哪 */
export interface Want { at: [number, number, number] }

/** 这一课的舞台：选一处机位。展厅里自己打光，环境光是摄影棚式的柔光板 */
export function Place({ at, labels, children = null }: { at: SpotKey; labels: Label[]; children?: ReactNode }) {
  const v = SPOT[at]
  const want = useMemo<Want>(() => ({ at: [v.target.x, v.target.y, v.target.z] }), [v])
  return <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} sun={0.7} env={0.75} studio sky={false} backdrop="#1a1e22" fog={[u(45), u(160)]} bloom={0.55} world={want}>{children}</LabStage>
}

// ---------- 展台 ----------
/** 展台：深石墨色的柜体，底下一道退进去的黑色踢脚，顶上一块带圆边的白色人造石台面，前沿一条拉丝铝的护边，柜体正面一块说明牌 */
export function Bench({ x, z, w, d, sign }: { x: number; z: number; w: number; d: number; sign?: string }) {
  const tex = useMemo(() => sign ? makeSign([sign], '#1d2125', '#e9ecee', 512, 96) : null, [sign])
  return <group position={[u(x), 0, u(z)]}>
    <mesh position={[0, u(0.05), 0]} receiveShadow><boxGeometry args={[u(w - 0.08), u(0.1), u(d - 0.08)]} /><meshStandardMaterial color="#0d0f11" roughness={0.8} /></mesh>
    <RoundedBox args={[u(w), u(TOP - 0.14), u(d)]} radius={u(0.02)} smoothness={3} position={[0, u(0.1 + (TOP - 0.14) / 2), 0]} castShadow receiveShadow><meshPhysicalMaterial color="#2a2e33" roughness={0.5} clearcoat={0.3} /></RoundedBox>
    {/* 柜体正面的两道分缝 */}
    {[-1, 1].map(s => <mesh key={s} position={[s * u(w / 6), u(0.1 + (TOP - 0.14) / 2), u(d / 2 + 0.001)]}><planeGeometry args={[u(0.006), u(TOP - 0.2)]} /><meshBasicMaterial color="#121417" /></mesh>)}
    <RoundedBox args={[u(w + 0.04), u(0.04), u(d + 0.04)]} radius={u(0.012)} smoothness={3} position={[0, u(TOP - 0.02), 0]} castShadow receiveShadow><meshPhysicalMaterial map={benchTex()} roughness={0.45} clearcoat={0.35} clearcoatRoughness={0.4} /></RoundedBox>
    <mesh position={[0, u(TOP - 0.06), u(d / 2 + 0.006)]}><boxGeometry args={[u(w), u(0.03), u(0.01)]} /><Metal kind="aluminum" grain="brushed" /></mesh>
    {tex && <mesh position={[0, u(TOP - 0.2), u(d / 2 + 0.003)]}><planeGeometry args={[u(0.3), u(0.056)]} /><meshStandardMaterial map={tex} roughness={0.5} /></mesh>}
  </group>
}

/** 原子模型的底座：一只矮圆柱展台，黑色台身、拉丝铝的台面圈 */
function Plinth({ x, z }: { x: number; z: number }) {
  const g = useMemo(() => lathe([[0, 0], [u(0.5), 0], [u(0.5), u(0.04)], [u(0.47), u(0.06)], [u(0.47), u(0.78)], [u(0.5), u(0.8)], [u(0.5), u(0.84)], [0, u(0.84)]] as [number, number][], { segs: 64 }), [])
  return <group position={[u(x), 0, u(z)]}>
    <mesh geometry={g} castShadow receiveShadow><meshPhysicalMaterial color="#25292d" roughness={0.42} clearcoat={0.45} /></mesh>
    <mesh position-y={u(0.82)} rotation-x={-Math.PI / 2}><ringGeometry args={[u(0.43), u(0.5), 64]} /><Metal kind="aluminum" grain="turned" /></mesh>
  </group>
}

/**
 * 卤素台的通风橱（无管道净气型）：白色钢制柜体，下面两扇门的柜子，黑色耐酸台面；两侧有厚度的侧板、内衬浅灰板，
 * 顶上一块前面板（写着“通风橱”）和一只过滤箱，里面一盏照明灯；前面一扇铝框玻璃视窗，拉到台面上方 0.42 m。
 */
export const HOOD = { w: 1.5, d: 0.78, h: 2.3, sash: 0.42 }
function FumeHood({ x, z }: { x: number; z: number }) {
  const H = HOOD, T = 0.07, IN = H.w - 2 * T, FASCIA = 0.32, OPEN = H.h - FASCIA
  const white = <meshPhysicalMaterial color="#3d4248" roughness={0.38} clearcoat={0.45} />
  const liner = <meshStandardMaterial color="#dfe3e2" roughness={0.55} />
  const epoxy = <meshPhysicalMaterial color="#202326" roughness={0.38} clearcoat={0.5} clearcoatRoughness={0.3} />
  const sign = useMemo(() => makeSign(['通风橱'], '#f2f3f1', '#2a6f9e', 512, 128), [])
  const zf = H.d / 2
  return <group position={[u(x), 0, u(z)]}>
    {/* 下柜：两扇门，各一只拉手 */}
    <RoundedBox args={[u(H.w), u(TOP - 0.1), u(H.d)]} radius={u(0.012)} position={[0, u(0.05 + (TOP - 0.1) / 2), 0]} castShadow receiveShadow><meshPhysicalMaterial color="#2a2e33" roughness={0.5} clearcoat={0.3} /></RoundedBox>
    <mesh position={[0, u(TOP / 2), u(zf + 0.002)]}><planeGeometry args={[u(0.006), u(TOP - 0.2)]} /><meshBasicMaterial color="#9aa0a3" /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * u(0.1), u(TOP - 0.2), u(zf + 0.02)]} rotation-z={Math.PI / 2}><cylinderGeometry args={[u(0.008), u(0.008), u(0.16), 12]} /><Metal kind="stainless" grain="brushed" /></mesh>)}
    <mesh position={[0, u(0.025), 0]}><boxGeometry args={[u(H.w - 0.06), u(0.05), u(H.d - 0.08)]} /><meshStandardMaterial color="#111316" roughness={0.9} /></mesh>
    <RoundedBox args={[u(H.w - 0.01), u(0.04), u(H.d)]} radius={u(0.01)} position={[0, u(TOP - 0.02), 0]} receiveShadow castShadow>{epoxy}</RoundedBox>
    <RoundedBox args={[u(IN), u(0.02), u(0.03)]} radius={u(0.008)} position={[0, u(TOP + 0.01), u(zf - 0.03)]} castShadow>{epoxy}</RoundedBox>
    {/* 侧板、内衬、后面的导流挡板 */}
    {[-1, 1].map(s => <group key={s}>
      <RoundedBox args={[u(T), u(H.h - TOP), u(H.d)]} radius={u(0.012)} position={[s * u(H.w / 2 - T / 2), u(TOP + (H.h - TOP) / 2), 0]} castShadow receiveShadow>{white}</RoundedBox>
      <mesh position={[s * u(IN / 2 + 0.001), u(TOP + (OPEN - TOP) / 2), -u(0.01)]} rotation-y={-s * Math.PI / 2} receiveShadow><planeGeometry args={[u(H.d - 0.08), u(OPEN - TOP)]} />{liner}</mesh>
    </group>)}
    <mesh position={[0, u(TOP + (OPEN - TOP) / 2), -u(zf - 0.06)]} receiveShadow><boxGeometry args={[u(IN), u(OPEN - TOP), u(0.03)]} />{liner}</mesh>
    {[0.25, 0.8].map(k => <mesh key={k} position={[0, u(TOP + (OPEN - TOP) * k), -u(zf - 0.08)]}><boxGeometry args={[u(IN - 0.06), u(0.025), u(0.01)]} /><meshStandardMaterial color="#2c3134" roughness={0.9} /></mesh>)}
    <mesh position={[0, u(OPEN + 0.02), 0]}><boxGeometry args={[u(IN), u(0.04), u(H.d - 0.03)]} />{liner}</mesh>
    <mesh position={[0, u(OPEN - 0.002), -u(0.08)]} rotation-x={Math.PI / 2}><planeGeometry args={[u(IN - 0.2), u(0.14)]} /><meshBasicMaterial color="#fffaf0" toneMapped={false} /></mesh>
    <pointLight position={[0, u(OPEN - 0.1), -u(0.04)]} intensity={20} distance={u(1.8)} decay={1.6} color="#fff6e8" />
    {/* 前面板和顶上的过滤箱 */}
    <RoundedBox args={[u(H.w), u(FASCIA), u(H.d * 0.5)]} radius={u(0.015)} position={[0, u(OPEN + FASCIA / 2), u(zf - H.d * 0.25)]} castShadow>{white}</RoundedBox>
    <mesh position={[-u(0.18), u(OPEN + FASCIA * 0.5), u(zf + 0.001)]}><planeGeometry args={[u(0.6), u(0.15)]} /><meshStandardMaterial map={sign} roughness={0.6} /></mesh>
    <group position={[u(H.w / 2 - 0.2), u(OPEN + FASCIA * 0.5), u(zf + 0.001)]}>
      <mesh><planeGeometry args={[u(0.18), u(0.13)]} /><meshStandardMaterial color="#2b3035" roughness={0.5} /></mesh>
      <mesh position={[0, u(0.02), u(0.001)]}><planeGeometry args={[u(0.13), u(0.05)]} /><meshBasicMaterial color="#7dffb0" toneMapped={false} /></mesh>
    </group>
    <RoundedBox args={[u(H.w), u(0.06), u(H.d)]} radius={u(0.012)} position={[0, u(H.h - 0.03), 0]}>{white}</RoundedBox>
    <RoundedBox args={[u(H.w - 0.3), u(0.3), u(H.d - 0.2)]} radius={u(0.02)} position={[0, u(H.h + 0.15), -u(0.05)]} castShadow><meshPhysicalMaterial color="#d9ddda" roughness={0.45} clearcoat={0.3} /></RoundedBox>
    {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[u(-0.5 + i * 0.125), u(H.h + 0.15), u(H.d / 2 - 0.149)]}><planeGeometry args={[u(0.07), u(0.2)]} /><meshStandardMaterial color="#5c6266" roughness={0.8} /></mesh>)}
    {/* 视窗：铝框、钢化玻璃、底下一根不锈钢拉手 */}
    <group position={[0, u(TOP + H.sash), u(zf - 0.015)]}>
      <mesh position-y={u(0.5)} renderOrder={8}><planeGeometry args={[u(IN - 0.04), u(0.98)]} /><meshPhysicalMaterial color="#d6e6e8" transparent opacity={0.12} roughness={0.02} clearcoat={1} envMapIntensity={2.4} depthWrite={false} side={THREE.DoubleSide} /></mesh>
      <RoundedBox args={[u(IN - 0.02), u(0.05), u(0.04)]} radius={u(0.01)} position-y={u(0.005)}><meshPhysicalMaterial color="#dfe3e6" metalness={0.25} roughness={0.35} clearcoat={0.5} /></RoundedBox>
      {[-1, 1].map(s => <mesh key={s} position={[s * u(IN - 0.04) / 2, u(0.5), 0]}><boxGeometry args={[u(0.022), u(1.0), u(0.04)]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
      <mesh position={[0, -u(0.005), u(0.04)]} rotation-z={Math.PI / 2}><cylinderGeometry args={[u(0.011), u(0.011), u(IN - 0.3), 12]} /><Metal kind="stainless" grain="brushed" /></mesh>
    </group>
  </group>
}

/** 防爆展柜：钢框、四面厚玻璃，柜里一块不锈钢底板；底下一只黑色的柜座。里面的机械手和水槽在拓展课里画 */
export const BLAST = { w: 1.1, d: 0.7, h: 0.75 }
function BlastCase({ x, z }: { x: number; z: number }) {
  const B = BLAST, y0 = TOP
  const frame = useMemo(() => {
    const P: Part[] = [], c = '#3a3f44', t = 0.035
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push({ p: [sx * (B.w / 2), y0 + B.h / 2, sz * (B.d / 2)], s: [t, B.h, t], c })
    for (const y of [y0 + t / 2, y0 + B.h]) { for (const sz of [-1, 1]) P.push({ p: [0, y, sz * B.d / 2], s: [B.w + t, t, t], c }); for (const sx of [-1, 1]) P.push({ p: [sx * B.w / 2, y, 0], s: [t, t, B.d + t], c }) }
    return mergeParts(P.map(q => ({ ...q, p: q.p.map(u) as V3, s: q.s.map(u) as V3 })))
  }, [B.w, B.d, B.h, y0])
  const sign = useMemo(() => makeSign(['防爆展柜', '铷、铯和水的反应只在这里演给大家看'], '#1d2125', '#f0c24a', 768, 140), [])
  const glass = <meshPhysicalMaterial color="#cfe0e2" transparent opacity={0.1} roughness={0.02} clearcoat={1} envMapIntensity={2.6} depthWrite={false} side={THREE.DoubleSide} />
  return <group position={[u(x), 0, u(z)]}>
    <Bench x={0} z={0} w={B.w + 0.1} d={B.d + 0.1} />
    <mesh geometry={frame} castShadow><Painted rough={0.4} metal={0.6} /></mesh>
    <mesh position={[0, u(y0 + 0.005), 0]} receiveShadow><boxGeometry args={[u(B.w), u(0.01), u(B.d)]} /><Metal kind="stainless" grain="brushed" /></mesh>
    {[-1, 1].map(s => <mesh key={`z${s}`} position={[0, u(y0 + B.h / 2), s * u(B.d / 2)]} renderOrder={8}><planeGeometry args={[u(B.w), u(B.h)]} />{glass}</mesh>)}
    {[-1, 1].map(s => <mesh key={`x${s}`} position={[s * u(B.w / 2), u(y0 + B.h / 2), 0]} rotation-y={Math.PI / 2} renderOrder={8}><planeGeometry args={[u(B.d), u(B.h)]} />{glass}</mesh>)}
    <mesh position={[0, u(y0 + B.h + 0.02), 0]}><boxGeometry args={[u(B.w + 0.04), u(0.03), u(B.d + 0.04)]} /><meshPhysicalMaterial color="#2c3135" roughness={0.4} metalness={0.5} /></mesh>
    <mesh position={[0, u(TOP - 0.18), u((B.d + 0.1) / 2 + 0.003)]}><planeGeometry args={[u(0.62), u(0.113)]} /><meshStandardMaterial map={sign} roughness={0.5} /></mesh>
  </group>
}

/** 东墙的灯带：七条横着的灯槽，一个周期一条，长短按这一周期有几种元素；拓展课里一条条亮起来 */
export const STRIP = { x: HALL.x1 - 0.04, z0: 1.6, y0: 1.7, gap: 0.42, per: 0.2 }
function StripFrame() {
  const geo = useMemo(() => {
    const P: Part[] = []
    P.push({ p: [STRIP.x - 0.03, STRIP.y0 + 1.3, STRIP.z0 + 3.4], s: [0.04, 3.4, 7.4], c: '#1a1d20' })
    for (let i = 0; i < 7; i++) P.push({ p: [STRIP.x - 0.06, STRIP.y0 + (6 - i) * STRIP.gap, STRIP.z0 + 3.3], s: [0.02, 0.2, 6.6], c: '#2a2e32' })
    return mergeParts(P.map(q => ({ ...q, p: q.p.map(u) as V3, s: q.s.map(u) as V3 })))
  }, [])
  const title = useMemo(() => makeSign(['每个周期有多少种元素'], '#1a1d20', '#e9ecee', 1024, 128), [])
  return <group>
    <mesh geometry={geo} receiveShadow><Painted rough={0.6} metal={0.2} /></mesh>
    <mesh position={[u(STRIP.x - 0.075), u(STRIP.y0 + 3.15), u(STRIP.z0 + 3.4)]} rotation-y={-Math.PI / 2}><planeGeometry args={[u(3.2), u(0.4)]} /><meshStandardMaterial map={title} roughness={0.6} /></mesh>
  </group>
}

/** 北墙西段的灯箱：一块磨砂发光的展板，给原子模型台做亮一点的背景 */
function WestPanel() {
  const tex = useMemo(() => {
    const W = 1536, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H
    const g = c.getContext('2d')!
    const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#1d2429'); q.addColorStop(1, '#12171a'); g.fillStyle = q; g.fillRect(0, 0, W, H)
    // 磨砂灯箱：中间亮、四周暗，几道很淡的竖向接缝
    const r = g.createRadialGradient(W * 0.5, H * 0.45, 60, W * 0.5, H * 0.45, W * 0.62); r.addColorStop(0, 'rgba(210,226,232,0.55)'); r.addColorStop(1, 'rgba(210,226,232,0)'); g.fillStyle = r; g.fillRect(0, 0, W, H)
    g.fillStyle = 'rgba(255,255,255,0.06)'; for (let x = 256; x < W; x += 256) g.fillRect(x, 0, 3, H)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    return t
  }, [])
  return <group position={[u(-8.1), u(2.35), u(-0.55)]}>
    <RoundedBox args={[u(4.3), u(2.95), u(0.1)]} radius={u(0.03)} position-z={u(0.05)} castShadow receiveShadow><meshPhysicalMaterial color="#1a1d20" roughness={0.4} metalness={0.4} /></RoundedBox>
    <mesh position-z={u(0.105)}><planeGeometry args={[u(4.1), u(2.75)]} /><meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.85} roughness={0.6} /></mesh>
    <pointLight position={[0, u(0.2), u(1.6)]} intensity={60} distance={u(5)} decay={1.4} color="#e9f0f4" />
  </group>
}

// ---------- 展厅 ----------
/** 顶上的轨道射灯：三条黑色的轨道，轨道上一盏盏筒灯斜对着北墙和展台 */
function Tracks() {
  const geo = useMemo(() => {
    const P: Part[] = []
    for (const z of [1.6, 4.8, 9.5, 15, 21]) {
      P.push({ p: [0, HALL.h - 0.03, z], s: [HALL.x1 - HALL.x0 - 1, 0.04, 0.05], c: '#141618' })
      for (let x = HALL.x0 + 1.2; x < HALL.x1 - 1; x += 1.4) {
        P.push({ p: [x, HALL.h - 0.12, z], s: [0.02, 0.16, 0.02], c: '#141618' })
        P.push({ p: [x, HALL.h - 0.26, z - 0.04], s: [0.06, 0.18, 0.06], c: '#1b1d20', cyl: true, r: [-0.6, 0, 0] })
      }
    }
    return mergeParts(P.map(q => ({ ...q, p: q.p.map(u) as V3, s: q.s.map(u) as V3 })))
  }, [])
  return <mesh geometry={geo}><Painted rough={0.5} metal={0.4} /></mesh>
}

/** 南面的入口和休息凳：一樘玻璃门、门头的“元素厅”字牌，两条木面休息凳 */
function Entrance() {
  const name = useMemo(() => makeSign(['元素厅'], '#16191c', '#e9ecee', 512, 128), [])
  const geo = useMemo(() => {
    const P: Part[] = []
    for (const x of [-5, 5]) { P.push({ p: [x, 0.42, 21], s: [2.4, 0.06, 0.5], c: "#8a6a48" }); for (const s of [-1, 1]) P.push({ p: [x + s * 1.0, 0.2, 21], s: [0.06, 0.2, 0.44], c: '#1b1d20' }) }
    P.push({ p: [0, 1.35, HALL.z1 - 0.05], s: [3.2, 2.7, 0.05], c: '#20262a' })
    return mergeParts(P.map(q => ({ ...q, p: q.p.map(u) as V3, s: q.s.map(u) as V3 })))
  }, [])
  return <group>
    <mesh geometry={geo} castShadow receiveShadow><Painted rough={0.55} metal={0.15} /></mesh>
    <mesh position={[0, u(1.35), u(HALL.z1 - 0.09)]} rotation-y={Math.PI}><planeGeometry args={[u(3.0), u(2.6)]} /><meshPhysicalMaterial color="#465258" roughness={0.08} clearcoat={1} transparent opacity={0.7} /></mesh>
    <mesh position={[0, u(3.1), u(HALL.z1 - 0.09)]} rotation-y={Math.PI}><planeGeometry args={[u(1.6), u(0.4)]} /><meshStandardMaterial map={name} roughness={0.5} /></mesh>
  </group>
}

/** 工作灯：一盏聚光灯跟着这一课的主角，从前上方打下来，主角亮、四周暗 */
function Key({ at }: { at: [number, number, number] }) {
  const light = useRef<THREE.SpotLight>(null), cur = useRef(new THREE.Vector3(...at)), goal = useMemo(() => new THREE.Vector3(), [])
  const aim = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, d) => {
    const l = light.current; if (!l) return
    const k = 1 - Math.exp(-Math.min(d, 1 / 30) / 0.45)
    goal.set(...at); cur.current.lerp(goal, k)
    const c = cur.current
    l.position.set(c.x - u(1.2), Math.min(u(HALL.h - 0.3), c.y + u(4.5)), c.z + u(4.2)); aim.position.copy(c); aim.updateMatrixWorld()
  })
  return <>
    <primitive object={aim} />
    <spotLight ref={light} target={aim} angle={0.42} penumbra={0.85} intensity={150} distance={u(14)} decay={1.5} color="#fff3e2" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} />
  </>
}

/** 一盏洗墙灯：从顶上斜照北墙 */
function Wash({ x }: { x: number }) {
  const aim = useMemo(() => { const o = new THREE.Object3D(); o.position.set(u(x), u(3.6), 0); o.updateMatrixWorld(); return o }, [x])
  return <><primitive object={aim} /><spotLight target={aim} position={[u(x), u(HALL.h - 0.4), u(3.2)]} angle={0.62} penumbra={0.9} intensity={300} distance={u(13)} decay={1.3} color="#fff2e0" /></>
}

export function World({ at = [SPOT.l1.target.x, SPOT.l1.target.y, SPOT.l1.target.z] }: Partial<Want>) {
  const [cd, cn, cr] = useConcrete(16, 10)
  const geo = useMemo(() => {
    const H = HALL, W = H.x1 - H.x0, cx = (H.x0 + H.x1) / 2
    const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => { const g = new THREE.BoxGeometry(u(x1 - x0), u(y1 - y0), u(z1 - z0)); g.translate(u((x0 + x1) / 2), u((y0 + y1) / 2), u((z0 + z1) / 2)); return g }
    return {
      walls: mergeGeometries([box(H.x0 - 0.3, H.x0, 0, H.h, -0.8, H.z1), box(H.x1, H.x1 + 0.3, 0, H.h, -0.8, H.z1), box(H.x0, H.x1, 0, H.h, H.z1, H.z1 + 0.3)]),
      north: box(H.x0, H.x1, 0, H.h, -0.9, -0.6),
      ceil: box(H.x0, H.x1, H.h, H.h + 0.2, -0.8, H.z1),
      skirt: mergeGeometries([box(H.x0, H.x0 + 0.02, 0, 0.12, -0.6, H.z1), box(H.x1 - 0.02, H.x1, 0, 0.12, -0.6, H.z1), box(H.x0, H.x1, 0, 0.12, H.z1 - 0.02, H.z1)]),
      w: W, cx,
    }
  }, [])
  const floorMaps = useMemo(() => [cd, cn, cr], [cd, cn, cr])
  return (
    <group>
      <hemisphereLight args={['#d4dbe3', '#3a3530', 1.5]} />
      {/* 洗墙灯：顶上一排灯斜照北墙，墙面亮、展厅暗 */}
      {[-6.5, -3.2, 0, 3.2, 6.5].map(x => <Wash key={x} x={x} />)}
      {/* 顶上几盏大筒灯：展厅地面和展台有一层底光，背景暗但不死黑 */}
      {[[-7, 8], [0, 9], [7, 8], [0, 15], [-6, 18], [6, 18]].map(([x, z]) => <pointLight key={`${x}${z}`} position={[u(x), u(HALL.h - 0.6), u(z)]} intensity={70} distance={u(14)} decay={1.3} color="#f3ece2" />)}
      <Key at={at} />
      {/* 地面：深灰的磨光水泥地，墙根一圈黑色踢脚 */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, u(HALL.z1 / 2 - 0.4)]} receiveShadow><planeGeometry args={[u(geo.w), u(HALL.z1 + 0.8)]} /><meshStandardMaterial map={floorMaps[0]} normalMap={floorMaps[1]} roughnessMap={floorMaps[2]} color="#6e7276" roughness={0.5} /></mesh>
      <mesh geometry={geo.skirt}><meshStandardMaterial color="#0e1012" roughness={0.6} /></mesh>
      <mesh geometry={geo.walls} receiveShadow><meshStandardMaterial color="#4b5157" roughness={0.9} /></mesh>
      <mesh geometry={geo.north} receiveShadow><meshStandardMaterial color="#1e2226" roughness={0.9} /></mesh>
      <mesh geometry={geo.ceil}><meshStandardMaterial color="#15171a" roughness={0.95} /></mesh>
      <Tracks />
      <Entrance />
      <PeriodicWall />
      <WestPanel />
      {/* 墙前一排展台 */}
      <Plinth x={ST.l1[0]} z={ST.l1[1]} />
      <Bench x={ST.l4[0]} z={ST.l4[1]} w={1.5} d={0.7} sign="碱金属" />
      <Bench x={ST.l3[0]} z={ST.l3[1]} w={1.1} d={0.7} sign="原子核" />
      <Bench x={ST.l6[0]} z={ST.l6[1]} w={2.1} d={0.7} sign="第三周期" />
      <Bench x={ST.x2[0]} z={ST.x2[1]} w={1.0} d={0.7} sign="导电性" />
      <FumeHood x={ST.l5[0]} z={ST.l5[1]} />
      <BlastCase x={ST.x1[0]} z={ST.x1[1]} />
      <StripFrame />
    </group>
  )
}
