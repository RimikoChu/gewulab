// 上游的化肥厂。合成氨装置的外观（第 1 课）：一高一矮两座反应塔、压缩机厂房、球形氨罐、管廊、火炬和出厂的槽车；
// 硝酸车间（第 4 课）在 acid.tsx。单位 m。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal, Painted, bolts, disc, lathe, mergeParts, type Part } from '@/lab-kit'
import { rng, type V3 } from './kit'
import { asphaltTex, cladTex, makeSign, rep, slabTex } from './mats'
import { Turf } from './land'
import { Manhole, Paint, PumpTank, Stack, Stub, Tanker, Tower, box, cyl, headPts, ladderParts, pipeGeo, platformParts, useJacket, usePaint } from './steel'

/** 厂房：压型钢板的墙、带坡的屋顶、屋脊上一排通风天窗、一列带框的窗、卷帘门 */
export function Hall({ at, w, d, h, color = '#b9c3c8', doors = [0] }: { at: V3; w: number; d: number; h: number; color?: string; doors?: number[] }) {
  const g = useMemo(() => {
    const s = new THREE.Shape([[-d / 2, 0], [d / 2, 0], [d / 2, h], [0, h + d * 0.13], [-d / 2, h]].map(p => new THREE.Vector2(p[0], p[1]))), body = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); body.rotateY(Math.PI / 2); body.translate(-w / 2, 0, 0)
    const P: Part[] = [], a = Math.atan2(d * 0.13, d / 2), L = Math.hypot(d / 2, d * 0.13) + 0.5
    for (const k of [-1, 1]) P.push({ p: [0, h + d * 0.065 + 0.1, k * d / 4], s: [w + 0.8, 0.16, L], c: '#6f7f88', r: [k * a, 0, 0] })
    for (let x = -w / 2 + 3; x < w / 2 - 1; x += 5) P.push(box(x, h + d * 0.13, 0, 2.6, 0.9, 1.8, '#8d989e'), box(x, h + d * 0.13 + 0.9, 0, 3, 0.14, 2.4, '#66757d'))
    for (let x = -w / 2 + 1.6; x < w / 2; x += 3.2) { P.push(box(x, h * 0.62, d / 2 + 0.03, 2.2, h * 0.2, 0.06, '#e5e8e8'), box(x, h * 0.635, d / 2 + 0.06, 2.0, h * 0.17, 0.04, '#33444f'), box(x, h * 0.635, d / 2 + 0.09, 0.06, h * 0.17, 0.03, '#e5e8e8')) }
    for (const x of doors) { P.push(box(x, 0, d / 2 + 0.05, 4.2, h * 0.5, 0.1, '#e3dccb')); for (let y = 0.15; y < h * 0.5; y += 0.28) P.push(box(x, y, d / 2 + 0.11, 3.8, 0.05, 0.05, '#b8ae98')) }
    for (let x = -w / 2; x <= w / 2 + 0.01; x += w / Math.round(w / 6)) P.push(box(x, 0, d / 2 + 0.08, 0.22, h, 0.16, '#97a3a9'))
    P.push(box(0, 0, d / 2 + 0.06, w, 0.9, 0.14, '#8f8b80'), box(0, h - 0.15, d / 2 + 0.25, w + 0.4, 0.22, 0.3, '#5f6f78'))
    return { body, trim: mergeParts(P) }
  }, [w, d, h, doors])
  const map = useMemo(() => rep(cladTex(), 0.16, 0.12), [])
  return <group position={at}><mesh geometry={g.body} castShadow receiveShadow><meshStandardMaterial map={map} color={color} roughness={0.7} metalness={0.2} /></mesh><mesh geometry={g.trim} castShadow receiveShadow><Painted rough={0.65} metal={0.15} /></mesh></group>
}
/** 球形氨罐：八根立柱、斜拉杆、赤道圈、盘梯和顶上的平台 */
export function Sphere({ at, r = 5 }: { at: V3; r?: number }) {
  const g = useMemo(() => {
    const P: Part[] = [], cy = r + 2, n = 8
    for (let i = 0; i < n; i++) { const a = i / n * 6.283, x = Math.cos(a) * r * 0.98, z = -Math.sin(a) * r * 0.98; P.push(cyl(x, 0, z, 0.24, cy, '#c9ccc9'), box(x, 0, z, 1, 0.3, 1, '#a8a59d')); const b = (i + 1) / n * 6.283, x2 = Math.cos(b) * r * 0.98, z2 = -Math.sin(b) * r * 0.98, L = Math.hypot(x2 - x, z2 - z), t = Math.atan2(cy - 1.6, L); for (const s of [1, -1]) P.push({ p: [(x + x2) / 2, (cy - 1) / 2 + 0.3, (z + z2) / 2], s: [Math.hypot(L, cy - 1.6), 0.06, 0.06], c: '#8d9498', r: [0, Math.atan2(-(z2 - z), x2 - x), s * t] }) }
    for (let i = 0; i < 46; i++) { const a = 3.4 + i * 0.062, el = -0.5 + i * 0.045, rr = r + 0.55; P.push({ p: [Math.cos(a) * rr * Math.cos(el), cy + Math.sin(el) * rr, -Math.sin(a) * rr * Math.cos(el)], s: [0.9, 0.05, 0.3], c: '#d9a51c', r: [0, a, 0] }) }
    P.push(...platformParts(1.2, cy + r + 0.1, 0, 6.283, 0.9), cyl(0, cy + r, 0, 0.5, 0.9, '#9aa0a4'))
    return mergeParts(P)
  }, [r])
  return <group position={at}><mesh position-y={r + 2} castShadow receiveShadow><sphereGeometry args={[r, 56, 40]} /><meshPhysicalMaterial color="#dfe3e1" roughness={0.42} metalness={0.1} clearcoat={0.4} /></mesh>{[0, 0.5, -0.5].map(k => <mesh key={k} position-y={r + 2 + r * Math.sin(k)} rotation-x={Math.PI / 2}><torusGeometry args={[r * Math.cos(k) + 0.005, 0.028, 6, 72]} /><meshStandardMaterial color="#aab0b0" /></mesh>)}<mesh geometry={g} castShadow><Painted rough={0.5} metal={0.3} /></mesh></group>
}
/** 管廊：两排钢柱，两层管子 */
export function Rack({ x0, x1, z, seed = 3 }: { x0: number; x1: number; z: number; seed?: number }) {
  const g = useMemo(() => {
    const P: Part[] = [], L = x1 - x0
    for (let x = x0; x <= x1 + 0.1; x += 6) { for (const dz of [-1.5, 1.5]) P.push(box(x, 0, z + dz, 0.3, 8.6, 0.3, '#7f878c'), box(x, 0, z + dz, 0.8, 0.25, 0.8, '#a9a59c')); for (const y of [5.6, 8]) P.push(box(x, y, z, 0.26, 0.3, 3.6, '#7f878c')) }
    for (const y of [5.6, 8]) for (const dz of [-1.5, 1.5]) P.push(box((x0 + x1) / 2, y, z + dz, L, 0.3, 0.18, '#7f878c'))
    const r = rng(seed), pal = ['#d5d8da', '#c9b24c', '#5b93a8', '#d5d8da', '#7aa06a', '#b9bec2']
    for (const y of [5.9, 8.3]) for (let k = 0; k < 6; k++) { const R = 0.1 + r() * 0.15; P.push({ p: [(x0 + x1) / 2, y + R, z - 1.2 + k * 0.48], s: [R, L, R], c: pal[Math.floor(r() * 6)], cyl: true, r: [0, 0, Math.PI / 2] }) }
    return mergeParts(P)
  }, [x0, x1, z, seed])
  return <mesh geometry={g} castShadow receiveShadow><Painted rough={0.5} metal={0.35} /></mesh>
}
/** 厂区地坪：混凝土分缝、沥青路、黄线 */
export function Yard({ w = 170, d = 90, z = 22, road = 15 }: { w?: number; d?: number; z?: number; road?: number | null }) {
  const slab = useMemo(() => rep(slabTex(), w / 5, d / 5), [w, d]), asp = useMemo(() => rep(asphaltTex(), w / 9, 1), [w])
  return <>
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, z - d / 2]} receiveShadow><planeGeometry args={[w, d]} /><meshStandardMaterial map={slab} color="#b4b2aa" roughness={0.92} /></mesh>
    {road !== null && <><mesh rotation-x={-Math.PI / 2} position={[0, 0.015, road]} receiveShadow><planeGeometry args={[w, 8]} /><meshStandardMaterial map={asp} roughness={0.95} /></mesh>
      {[-3.8, 3.8].map(k => <mesh key={k} rotation-x={-Math.PI / 2} position={[0, 0.025, road + k]}><planeGeometry args={[w, 0.14]} /><meshStandardMaterial color="#d9cfa6" /></mesh>)}</>}
  </>
}
/** 一座高压合成塔：很厚的筒体、上下大法兰和一圈粗螺栓，外面没有大平台，旁边一架检修钢架 */
function Reactor({ at }: { at: V3 }) {
  const skin = useJacket()
  const g = useMemo(() => {
    const r = 1.35, H = 21, P: Part[] = []
    for (const [x, z] of [[-2.3, -2.3], [2.3, -2.3], [2.3, 2.3], [-2.3, 2.3]]) P.push(box(x, 0, z, 0.34, 19, 0.34, '#4e7d8c'), box(x, 0, z, 0.9, 0.3, 0.9, '#a8a59d'))
    for (const y of [5, 10, 15, 18.8]) for (const k of [-1, 1]) { P.push(box(0, y, k * 2.3, 4.9, 0.26, 0.22, '#4e7d8c'), box(k * 2.3, y, 0, 0.22, 0.26, 4.9, '#4e7d8c')) }
    for (const y of [10, 15]) { P.push(box(0, y + 0.26, -2.9, 5.4, 0.06, 1.1, '#85857c')); for (let x = -2.6; x <= 2.7; x += 1.3) P.push(box(x, y + 0.3, -3.4, 0.05, 1.1, 0.05, '#d9a51c')); for (const q of [0.7, 1.3]) P.push(box(0, y + 0.2 + q, -3.4, 5.4, 0.05, 0.05, '#d9a51c')) }
    for (let k = 0; k < 3; k++) { const y = 0.3 + k * 5; P.push({ p: [2.3, y + 2.5, 0], s: [0.12, 6.6, 0.12], c: '#6a94a1', r: [k % 2 ? 0.75 : -0.75, 0, 0] }) }
    P.push(...ladderParts(1.5, Math.PI * 0.25, 0.4, 19))
    return { body: lathe([[0, 1.2], ...headPts(r, 1.8, 0.6, -1).reverse().slice(1), [r, 3], [r + 0.28, 3.05], [r + 0.28, 3.6], [r, 3.65], [r, H - 2], [r + 0.32, H - 1.95], [r + 0.32, H - 0.6], [r * 0.6, H - 0.5], [r * 0.55, H], [0, H]], { segs: 56 }), nb: bolts(18, r + 0.14, 0.2, 0.5), frame: mergeParts(P), base: disc(2, 0.6) }
  }, [])
  return <group position={at}><mesh geometry={g.base} receiveShadow castShadow><meshStandardMaterial color="#a8a59d" roughness={0.9} /></mesh><mesh position-y={0.9} castShadow><cylinderGeometry args={[1.1, 1.3, 1.4, 32]} /><Paint color="#6e7478" /></mesh><mesh geometry={g.body} castShadow receiveShadow><meshStandardMaterial {...skin} color="#cfd4d6" /></mesh><mesh geometry={g.nb} position-y={20.4} castShadow><Metal kind="steel" grain="cast" /></mesh><mesh geometry={g.nb} position-y={3.6} castShadow><Metal kind="steel" grain="cast" /></mesh><mesh geometry={g.frame} castShadow receiveShadow><Painted rough={0.5} metal={0.3} /></mesh></group>
}

const PIPES: { pts: V3[]; r: number; c: string }[] = [
  { pts: [[-13, 8, -5], [-13, 11.5, -5], [-6, 11.5, -5], [-6, 2.6, -1], [-1.8, 2.6, -1]], r: 0.32, c: '#c9b24c' },
  { pts: [[0, 21, 0], [0, 23.2, 0], [4.4, 23.2, 0], [4.4, 12.6, 0], [6.6, 12.6, 0]], r: 0.34, c: '#c6cacc' },
  { pts: [[10.2, 4, 0], [12.8, 4, 0], [12.8, 1.4, 2.5], [17, 1.4, 2.5], [17, 1.4, -5], [17, 2.4, -5]], r: 0.22, c: '#35a597' },
  { pts: [[8.5, 15.4, 0], [8.5, 17.4, 0], [8.5, 17.4, -9], [8.5, 8.6, -9]], r: 0.24, c: '#c6cacc' },
]
/** 合成氨装置：厂房 → 合成塔 → 氨分离器 → 球罐，前面一条厂区公路。go 0–1：槽车往厂门外开 */
export function AmmoniaWorks({ go = 0 }: { go?: number }) {
  const cream = usePaint('#d4cdb6', 23), sign = useMemo(() => makeSign(['合成氨装置'], '#1f6f66', '#ffffff', 640, 128), []), truck = useRef<THREE.Group>(null), p1 = useMemo(() => [6.5, 12.5], [])
  const pipes = useMemo(() => PIPES.map(p => pipeGeo(p.pts, p.r)), [])
  useFrame(() => { if (truck.current) truck.current.position.x = -8 + go * 26 })
  return <>
    <Yard /><Turf w={300} d={90} z={112} y={-0.04} tile={5} />
    <Hall at={[-19, 0, -9]} w={20} d={13} h={8} doors={[-4]} />
    <mesh position={[-19, 9.2, -2.2]}><planeGeometry args={[7, 1.4]} /><meshStandardMaterial map={sign} /></mesh>
    <Reactor at={[0, 0, 0]} />
    <Tower at={[8.5, 0, 0]} r={1.7} y0={1.8} y1={14.6} skin={cream} plats={p1} ladder={0.3} extra={<><Stub at={[0, 15.0, 0]} dir={[0, 1, 0]} r={0.36} len={0.5} color="#c4bda8" /><Manhole at={[0, 4.6, 1.67]} dir={[0, 0, 1]} /><Manhole at={[0, 10.6, 1.67]} dir={[0, 0, 1]} r={0.34} /></>} />
    <PumpTank at={[4.4, 0, 5.2]} color="#35a597" />
    <Sphere at={[21, 0, -7]} r={5.2} />
    <Sphere at={[36, 0, -10]} r={5.2} />
    <Rack x0={-42} x1={54} z={-19} />
    <Stack at={[-34, 0, -30]} H={40} />
    <Hall at={[10, 0, -36]} w={34} d={14} h={10} color="#c9c2b2" doors={[-8, 6]} />
    {pipes.map((g, i) => <mesh key={i} geometry={g} castShadow receiveShadow><meshStandardMaterial color={PIPES[i].c} roughness={0.42} metalness={0.4} /></mesh>)}
    <group ref={truck} position={[-8, 0, 14]}><Tanker at={[0, 0, 0]} /></group>
  </>
}

/** 远处看得见的合成氨厂：厂房、塔、球罐和烟囱 */
export function FarWorks({ at, s }: { at: V3; s: number }) {
  const grey = usePaint('#cfd3d2', 5), p1 = useMemo(() => [7, 13], [])
  return <group position={at} scale={s}>
    <Hall at={[-22, 0, -6]} w={26} d={14} h={9} doors={[-5]} /><Hall at={[14, 0, -16]} w={34} d={13} h={10} color="#c9c2b2" doors={[-8, 6]} /><Sphere at={[26, 0, 6]} r={5.6} /><Sphere at={[38, 0, 2]} r={5.6} />
    <Tower at={[4, 0, 4]} r={2.2} y0={1.8} y1={20} skin={grey} plats={p1} ladder={0.3} /><Tower at={[10, 0, 4]} r={1.7} y0={1.8} y1={15} skin={grey} plats={p1} ladder={0.3} /><Stack at={[-4, 0, -18]} H={40} />
  </group>
}
