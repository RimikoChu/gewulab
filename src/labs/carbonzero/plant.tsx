// 燃气—蒸汽联合循环电厂：燃机厂房（朝镜头剖开一跨，看得见燃气轮机和发电机）、余热锅炉、红白相间的钢烟囱、汽机房、
// 机力通风冷却塔、天然气调压站。还有远景里的石灰窑。单位 m；燃机的轴线沿 x，从西往东是发电机、压气机、燃烧室、透平、排气扩压段。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal, Painted, bolts, disc, lathe, mergeParts, type Part } from '@/lab-kit'
import { KILN, PLANT } from './layout'
import { box, cyl, latheArc, ladderParts, platformParts, rng, type RY, type V3 } from './kit'
import { cladTex, makeSign, rep, slabTex } from './mats'
import { Paint, Pipe, Stub, useJacket, usePaint } from './vessels'

const H = PLANT.hall, GT_Z = (H.z0 + H.z1) / 2, GT_Y = 3.4
/** 燃机厂房朝镜头剖开的那一跨（x 范围） */
export const BAY = { x0: -38, x1: -14 }
/** 燃气轮机各段沿轴线（x）的位置 */
export const GT = { gen0: -36, gen1: -29.5, inlet: -27.6, c0: -26.4, c1: -20.6, comb: -19.4, t0: -18.2, t1: -15.6, ex1: -11.6, z: GT_Z, y: GT_Y }

// ---------- 厂房 ----------
/** 钢结构厂房：一排排 H 型钢柱、屋架、吊车梁，四面压型钢板墙；cutBay 那一跨的南墙不做 */
function Building({ x0, x1, z0, z1, h, cutBay, color = '#d9dcdc', roofColor = '#8c9599' }: { x0: number; x1: number; z0: number; z1: number; h: number; cutBay?: [number, number]; color?: string; roofColor?: string }) {
  const g = useMemo(() => {
    const P: Part[] = [], step = 6
    for (let x = x0; x <= x1 + 0.01; x += step) for (const z of [z0, z1]) {
      P.push(box(x, 0, z, 0.5, h, 0.6, '#58616a'), box(x, 0, z, 0.7, 0.4, 0.8, '#a8a59d'))    // 柱和柱脚
      P.push(box(x, h - 0.1, (z0 + z1) / 2, 0.36, 0.7, z1 - z0, '#5e676f'))                    // 屋面梁
      P.push(box(x, h * 0.62, z === z0 ? z + 0.7 : z - 0.7, 0.5, 0.9, 1.0, '#5e676f'))           // 牛腿
    }
    for (const z of [z0 + 0.8, z1 - 0.8]) P.push(box((x0 + x1) / 2, h * 0.62 + 0.9, z, x1 - x0, 1.2, 0.5, '#6b747b'))   // 吊车梁
    P.push(box((x0 + x1) / 2, h * 0.62 + 2.1, (z0 + z1) / 2, 1.0, 1.2, z1 - z0 - 2.2, '#d6a81e'))                          // 桥式吊车
    for (let x = x0 + 3; x < x1; x += step) P.push(box(x, h - 0.15, (z0 + z1) / 2, 0.12, 0.12, z1 - z0, '#6b747b'))
    // 南墙上剖开处的边柱涂成剖面色
    if (cutBay) for (const x of cutBay) P.push(box(x, 0, z1 + 0.32, 0.12, h, 0.08, '#c9a227'))
    return mergeParts(P)
  }, [x0, x1, z0, z1, h, cutBay])
  const clad = useMemo(() => ({ long: rep(cladTex(), (x1 - x0) / 4, h / 8), short: rep(cladTex(), (z1 - z0) / 4, h / 8), part: rep(cladTex(), 3, h / 8), lintel: rep(cladTex(), 6, 2.2 / 8), roof: rep(cladTex(), (x1 - x0) / 4, 3) }), [x0, x1, z0, z1, h])
  const floorMap = useMemo(() => rep(slabTex(), (x1 - x0) / 4, (z1 - z0) / 4), [x0, x1, z0, z1])
  const wall = (cx: number, cz: number, w: number, ry: number, map: THREE.Texture) => <mesh position={[cx, h / 2, cz]} rotation-y={ry} castShadow receiveShadow><boxGeometry args={[w, h, 0.18]} /><meshStandardMaterial map={map} color={color} roughness={0.6} metalness={0.3} /></mesh>
  const south = cutBay ? [[x0, cutBay[0]], [cutBay[1], x1]].filter(([a, b]) => b - a > 0.5) : [[x0, x1]]
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.5} metal={0.35} /></mesh>
    {wall((x0 + x1) / 2, z0 - 0.35, x1 - x0 + 0.6, 0, clad.long)}
    {south.map(([a, b], i) => <mesh key={i} position={[(a + b) / 2, h / 2, z1 + 0.35]} castShadow receiveShadow><boxGeometry args={[b - a, h, 0.18]} /><meshStandardMaterial map={clad.part} color={color} roughness={0.6} metalness={0.3} /></mesh>)}
    {cutBay && <mesh position={[(cutBay[0] + cutBay[1]) / 2, h - 1.1, z1 + 0.35]} castShadow><boxGeometry args={[cutBay[1] - cutBay[0], 2.2, 0.18]} /><meshStandardMaterial map={clad.lintel} color={color} roughness={0.6} metalness={0.3} /></mesh>}
    {wall(x0 - 0.35, (z0 + z1) / 2, z1 - z0 + 0.6, Math.PI / 2, clad.short)}
    {wall(x1 + 0.35, (z0 + z1) / 2, z1 - z0 + 0.6, Math.PI / 2, clad.short)}
    {/* 屋面：两坡，屋脊一条采光带 */}
    {[-1, 1].map(s => <mesh key={s} position={[(x0 + x1) / 2, h + 0.55, (z0 + z1) / 2 + s * (z1 - z0) / 4]} rotation-x={s * 0.08} castShadow receiveShadow><boxGeometry args={[x1 - x0 + 1.2, 0.25, (z1 - z0) / 2 + 0.6]} /><meshStandardMaterial map={clad.roof} color={roofColor} roughness={0.55} metalness={0.35} /></mesh>)}
    <mesh position={[(x0 + x1) / 2, h + 1.05, (z0 + z1) / 2]}><boxGeometry args={[x1 - x0 - 2, 0.3, 1.6]} /><meshStandardMaterial color="#cfe3ea" roughness={0.2} metalness={0.1} transparent opacity={0.8} /></mesh>
    {/* 屋里的地面 */}
    <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, 0.05, (z0 + z1) / 2]} receiveShadow><planeGeometry args={[x1 - x0, z1 - z0]} /><meshStandardMaterial map={floorMap} color="#b9b9b2" roughness={0.6} /></mesh>
  </group>
}

// ---------- 燃气轮机 ----------
/** 燃机外壳的截面线（r 到轴的距离，y 沿轴向），从压气机进口一直到排气扩压段 */
const CASE: RY[] = [[1.55, GT.c0], [1.42, GT.c0 + 1.2], [1.2, GT.c1], [1.75, GT.c1 + 0.2], [1.85, GT.comb + 0.6], [1.6, GT.t0], [1.7, GT.t0 + 0.4], [2.0, GT.t1], [2.6, GT.ex1]]
/** 燃气轮机：下半个外壳剖开朝镜头，看得见转子上一级级的叶片。spin：转速（转每秒，画面上放慢） */
function GasTurbine({ spin }: { spin: number }) {
  const rotor = useRef<THREE.Group>(null)
  const g = useMemo(() => {
    const t = 0.1, outer = CASE, inner = CASE.map(([r, y]) => [r - t, y] as RY).reverse()
    const poly: RY[] = [...outer, ...inner]
    const back = latheArc(poly, 0, Math.PI, { segs: 48 }), front = latheArc(poly, Math.PI, Math.PI * 0.45, { segs: 24 })
    // 叶片：压气机 12 级由长到短，透平 4 级由短到长
    const blades: THREE.BufferGeometry[] = [], hubs: THREE.BufferGeometry[] = []
    const stage = (y: number, rh: number, rt: number, n: number, tw: number) => {
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = new THREE.BoxGeometry(0.05, rt - rh, 0.22); b.translate(0, (rh + rt) / 2, 0); b.rotateY(tw); b.rotateZ(a); b.rotateY(Math.PI / 2); b.translate(0, y, 0); blades.push(b) }
      const h = new THREE.CylinderGeometry(rh, rh, 0.3, 32); h.translate(0, y, 0); hubs.push(h)
    }
    for (let k = 0; k < 12; k++) { const y = GT.c0 + 0.35 + k * (GT.c1 - GT.c0 - 0.6) / 11, rr = 1.42 - (k / 11) * 0.3; stage(y, 0.62 + k * 0.02, rr - 0.08, 28, 0.6) }
    for (let k = 0; k < 4; k++) { const y = GT.t0 + 0.3 + k * 0.62, rr = 1.6 + k * 0.12; stage(y, 0.8, rr - 0.08, 22, -0.7) }
    return { back, front, blades: mergeGeometryList(blades), hubs: mergeGeometryList(hubs), shaft: new THREE.CylinderGeometry(0.42, 0.42, GT.ex1 - GT.gen1 + 1, 24) }
  }, [])
  const skin = usePaint('#9aa7ae', 9)
  useFrame((_, d) => { if (rotor.current) rotor.current.rotation.y += Math.min(d, 1 / 30) * spin * Math.PI * 2 })
  // 燃烧室：一圈 12 个火焰筒
  const cans = useMemo(() => Array.from({ length: 12 }, (_, i) => i / 12 * Math.PI * 2), [])
  return <group position={[0, GT.y, GT.z]} rotation-z={-Math.PI / 2}>
    <mesh geometry={g.back} castShadow receiveShadow><meshStandardMaterial attach="material-0" {...skin} side={THREE.DoubleSide} /><meshStandardMaterial attach="material-1" color="#c9a227" roughness={0.6} /></mesh>
    <mesh geometry={g.front} castShadow receiveShadow><meshStandardMaterial attach="material-0" {...skin} side={THREE.DoubleSide} /><meshStandardMaterial attach="material-1" color="#c9a227" roughness={0.6} /></mesh>
    <group ref={rotor}>
      <mesh geometry={g.blades} castShadow><Metal kind="stainless" grain="brushed" /></mesh>
      <mesh geometry={g.hubs} castShadow><Metal kind="steel" grain="turned" /></mesh>
      <mesh geometry={g.shaft} position-y={(GT.ex1 + GT.gen1) / 2}><Metal kind="steel" grain="turned" /></mesh>
    </group>
    {cans.map(a => <group key={a} rotation-y={a}><mesh position={[0, GT.comb, 2.05]} rotation-x={0.5} castShadow><cylinderGeometry args={[0.26, 0.3, 1.5, 16]} /><Metal kind="stainless" grain="turned" /></mesh></group>)}
  </group>
}
function mergeGeometryList(list: THREE.BufferGeometry[]) {
  const pos: number[] = [], nor: number[] = []
  for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; g.computeVertexNormals(); pos.push(...(g.attributes.position.array as Float32Array)); nor.push(...(g.attributes.normal.array as Float32Array)) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g
}
/** 发电机、底座、进气道、排气扩压段到余热锅炉的烟道 */
function TurbineTrain({ spin }: { spin: number }) {
  const green = usePaint('#4f7d8a', 13)
  const g = useMemo(() => {
    const P: Part[] = []
    P.push(box((GT.gen0 + GT.ex1) / 2, 0, GT.z, GT.ex1 - GT.gen0 + 1, 1.2, 5.2, '#9f9c94'))                       // 混凝土基础
    P.push(box((GT.gen0 + GT.ex1) / 2, 1.2, GT.z, GT.ex1 - GT.gen0, 0.35, 4.4, '#56606a'))                        // 钢底座
    for (let x = GT.c0; x < GT.t1; x += 2.2) P.push(box(x, 1.55, GT.z, 0.4, GT.y - 2.4, 0.4, '#56606a'))           // 支腿
    // 围着机组的检修平台和栏杆（只在北侧，南侧敞开对着镜头）
    P.push(box((GT.c0 + GT.ex1) / 2, 2.4, GT.z - 3.1, GT.ex1 - GT.c0, 0.1, 1.4, '#7d858a'))
    for (let x = GT.c0; x <= GT.ex1; x += 1.5) P.push(box(x, 2.5, GT.z - 3.75, 0.05, 1.1, 0.05, '#d9a51c'))
    P.push(box((GT.c0 + GT.ex1) / 2, 3.55, GT.z - 3.75, GT.ex1 - GT.c0, 0.05, 0.05, '#d9a51c'))
    return mergeParts(P)
  }, [])
  const inlet = useMemo(() => lathe([[1.7, 0], [1.55, 0.4], [1.62, 1.2], [2.2, 1.6], [2.4, 1.62]], { segs: 40 }), [])
  const casing = usePaint('#9aa7ae', 9), duct = usePaint('#a8b0b4', 15)
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.55} metal={0.3} /></mesh>
    {/* 发电机：一只圆角的长箱，端盖上一圈螺栓 */}
    <mesh position={[(GT.gen0 + GT.gen1) / 2, GT.y, GT.z]} castShadow><boxGeometry args={[GT.gen1 - GT.gen0, 3.0, 3.2]} /><meshStandardMaterial {...green} /></mesh>
    <mesh position={[(GT.gen0 + GT.gen1) / 2, GT.y, GT.z]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[1.62, 1.62, GT.gen1 - GT.gen0 - 0.6, 40]} /><meshStandardMaterial {...green} /></mesh>
    <mesh position={[(GT.gen0 + GT.gen1) / 2, GT.y + 1.85, GT.z]} castShadow><boxGeometry args={[2.4, 0.7, 1.6]} /><meshStandardMaterial {...green} /></mesh>
    {/* 进气口的喇叭口（压气机前） */}
    <mesh geometry={inlet} position={[GT.inlet, GT.y, GT.z]} rotation-z={Math.PI / 2} castShadow><meshStandardMaterial {...casing} side={THREE.DoubleSide} /></mesh>
    {/* 进气道：从屋顶上的过滤器房垂下来 */}
    <mesh position={[GT.inlet - 0.8, (GT.y + H.h) / 2 + 1.5, GT.z]} castShadow><boxGeometry args={[2.4, H.h - GT.y, 3.6]} /><meshStandardMaterial {...duct} /></mesh>
    <GasTurbine spin={spin} />
  </group>
}

// ---------- 余热锅炉、烟囱、汽机房、冷却塔、调压站 ----------
/** 余热锅炉：方形的高箱体，外面一层带肋的保温护板，钢架、楼梯间，顶上一只汽包 */
function HRSG() {
  const R = PLANT.hrsg, w = R.x1 - R.x0, d = R.z1 - R.z0
  const tex = useMemo(() => rep(cladTex(), w / 3, R.h / 6), [w, R.h]), jacket = useJacket(), duct = useMemo(() => rep(cladTex(), 2, 2), [])
  const g = useMemo(() => {
    const P: Part[] = []
    for (const x of [R.x0 - 0.6, R.x1 + 0.6]) for (const z of [R.z0 - 0.6, R.z1 + 0.6]) P.push(box(x, 0, z, 0.6, R.h + 1.5, 0.6, '#5a636b'))
    for (let y = 4; y < R.h; y += 5.5) { P.push(box((R.x0 + R.x1) / 2, y, R.z1 + 0.6, w + 1.8, 0.45, 0.5, '#5a636b'), box((R.x0 + R.x1) / 2, y, R.z0 - 0.6, w + 1.8, 0.45, 0.5, '#5a636b')) }
    // 南侧的楼梯间：一层层平台和斜梯
    for (let y = 2; y < R.h; y += 4) { P.push(box(R.x1 - 2, y, R.z1 + 2.2, 3.2, 0.12, 2.4, '#7a8288')); P.push(box(R.x1 - 2, y + 1, R.z1 + 3.35, 3.2, 0.05, 0.05, '#d9a51c')); P.push(box(R.x1 - 2, y - 2, R.z1 + 2.2, 0.8, 0.1, 4.3, '#6d7377', [0.95, 0, 0])) }
    for (const x of [R.x1 - 3.6, R.x1 - 0.4]) P.push(box(x, 0, R.z1 + 3.4, 0.2, R.h, 0.2, '#5a636b'))
    // 顶上的汽包支座
    P.push(box((R.x0 + R.x1) / 2, R.h, (R.z0 + R.z1) / 2, w - 2, 0.6, 3, '#5a636b'))
    return mergeParts(P)
  }, [R, w])
  return <group>
    <mesh position={[(R.x0 + R.x1) / 2, R.h / 2, (R.z0 + R.z1) / 2]} castShadow receiveShadow><boxGeometry args={[w, R.h, d]} /><meshStandardMaterial map={tex} color="#c7ccce" roughness={0.5} metalness={0.45} /></mesh>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.5} metal={0.3} /></mesh>
    <mesh position={[(R.x0 + R.x1) / 2, R.h + 2.1, (R.z0 + R.z1) / 2]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[1.3, 1.3, w - 3, 32]} /><meshStandardMaterial {...jacket} /></mesh>
    {/* 燃机排气进来的扩大烟道：从圆的变成方的 */}
    <mesh position={[(GT.ex1 + R.x0) / 2 + 0.2, GT.y + 4, GT.z]} castShadow><boxGeometry args={[R.x0 - GT.ex1 + 0.5, 9, 7]} /><meshStandardMaterial map={duct} color="#c0c5c7" roughness={0.5} metalness={0.45} /></mesh>
    {/* 去烟囱的出口烟道 */}
    <mesh position={[(R.x1 + PLANT.stack.x) / 2, R.h - 4, PLANT.stack.z]} castShadow><boxGeometry args={[PLANT.stack.x - R.x1, 5, 5]} /><meshStandardMaterial map={duct} color="#c0c5c7" roughness={0.5} metalness={0.45} /></mesh>
  </group>
}
/** 钢烟囱：收分的钢筒，顶上红白相间，两圈平台和一架护笼直梯 */
export function Stack() {
  const S = PLANT.stack, h = S.h, r0 = 3.2, r1 = 2.5, rr = (y: number) => r0 + (r1 - r0) * y / h
  const g = useMemo(() => {
    const band = (ya: number, yb: number) => lathe([[rr(ya) + 0.02, ya], [rr(yb) + 0.02, yb]], { segs: 48 })
    const red: THREE.BufferGeometry[] = [], white: THREE.BufferGeometry[] = []
    for (let k = 0; k < 6; k++) (k % 2 ? white : red).push(band(h - 18 + k * 3, h - 15 + k * 3))
    return {
      body: lathe([[0, 0], [r0 + 0.7, 0], [r0 + 0.7, 1.2], [r0, 1.4], [r1, h], [r1 - 0.12, h], [r1 - 0.12, h - 0.4], [0, h - 0.4]], { segs: 48 }),
      red, white, rings: [12, 24, 36].map(y => lathe([[rr(y) + 0.04, y], [rr(y) + 0.14, y], [rr(y) + 0.14, y + 0.25], [rr(y) + 0.04, y + 0.25]], { segs: 48, closed: true })),
      plat: mergeParts([...platformParts(rr(h - 20), h - 20, 0, Math.PI * 2, 1.0), ...platformParts(rr(h - 2), h - 2, 0, Math.PI * 2, 0.9), ...ladderParts(rr(h / 2) + 0.1, Math.PI * 1.25, 1.4, h - 2)]),
      bolts: bolts(36, r0 + 0.35, 0.12, 0.1),
    }
  }, [h, r0, r1])  // eslint-disable-line react-hooks/exhaustive-deps
  const steel = usePaint('#b8bcbd', 41)
  return <group position={[S.x, 0, S.z]}>
    <mesh geometry={g.body} castShadow receiveShadow><meshStandardMaterial {...steel} /></mesh>
    {g.red.map((b, i) => <mesh key={i} geometry={b}><meshStandardMaterial color="#b8352a" roughness={0.6} metalness={0.2} /></mesh>)}
    {g.white.map((b, i) => <mesh key={i} geometry={b}><meshStandardMaterial color="#e8e6df" roughness={0.6} metalness={0.2} /></mesh>)}
    {g.rings.map((b, i) => <mesh key={i} geometry={b} castShadow><Paint color="#8d9294" /></mesh>)}
    <mesh geometry={g.plat} castShadow><Painted rough={0.55} metal={0.2} /></mesh>
    <mesh geometry={g.bolts} position-y={1.2} castShadow><Metal kind="steel" grain="cast" /></mesh>
  </group>
}
/** 机力通风冷却塔：一排冷却单元，四周百叶进风，顶上一只只风筒，风机在转 */
function CoolingTower({ fan = 1 }: { fan?: number }) {
  const C = PLANT.cool, n = 5, w = (C.x1 - C.x0) / n
  const fans = useRef<THREE.Group[]>([])
  useFrame((_, d) => { for (const f of fans.current) if (f) f.rotation.y += Math.min(d, 1 / 30) * fan * 5 })
  const g = useMemo(() => {
    const P: Part[] = []
    for (let i = 0; i <= n; i++) P.push(box(C.x0 + i * w, 0, (C.z0 + C.z1) / 2, 0.5, C.h, C.z1 - C.z0, '#8c9396'))
    // 百叶：一道道斜板
    for (let y = 0.6; y < C.h * 0.55; y += 0.45) for (const z of [C.z0, C.z1]) P.push(box((C.x0 + C.x1) / 2, y, z, C.x1 - C.x0, 0.06, 0.4, '#a7b0b3', [z === C.z1 ? 0.6 : -0.6, 0, 0]))
    P.push(box((C.x0 + C.x1) / 2, C.h * 0.55, (C.z0 + C.z1) / 2, C.x1 - C.x0 + 0.4, C.h * 0.45, C.z1 - C.z0 + 0.4, '#b9bfc1'))
    P.push(box((C.x0 + C.x1) / 2, C.h, (C.z0 + C.z1) / 2, C.x1 - C.x0 + 0.8, 0.3, C.z1 - C.z0 + 0.8, '#9aa2a5'))
    for (let x = C.x0; x <= C.x1; x += 1.5) P.push(box(x, C.h + 0.3, C.z1 + 0.3, 0.05, 1.1, 0.05, '#d9a51c'))
    P.push(box((C.x0 + C.x1) / 2, C.h + 1.35, C.z1 + 0.3, C.x1 - C.x0, 0.05, 0.05, '#d9a51c'))
    return mergeParts(P)
  }, [C, w])
  const stackG = useMemo(() => lathe([[w * 0.36, 0], [w * 0.4, 0], [w * 0.36, 1.2], [w * 0.38, 3.2], [w * 0.42, 3.4], [w * 0.4, 3.4], [w * 0.36, 3.2], [w * 0.34, 1.2], [w * 0.34, 0]], { segs: 40, closed: true }), [w])
  const blade = useMemo(() => { const b = new THREE.BoxGeometry(w * 0.32, 0.06, 0.9); b.translate(w * 0.17, 0, 0); return b }, [w])
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.6} metal={0.25} /></mesh>
    {Array.from({ length: n }, (_, i) => <group key={i} position={[C.x0 + (i + 0.5) * w, C.h + 0.15, (C.z0 + C.z1) / 2]}>
      <mesh geometry={stackG} castShadow receiveShadow><meshStandardMaterial color="#d3d7d6" roughness={0.5} metalness={0.2} side={THREE.DoubleSide} /></mesh>
      <group ref={e => { if (e) fans.current[i] = e }} position-y={1.4}>{[0, 1, 2, 3, 4, 5].map(k => <mesh key={k} geometry={blade} rotation-y={k / 6 * Math.PI * 2} rotation-x={0.25}><meshStandardMaterial color="#3c4246" roughness={0.5} /></mesh>)}<mesh><cylinderGeometry args={[0.4, 0.4, 0.5, 20]} /><Metal kind="steel" /></mesh></group>
    </group>)}
  </group>
}
/** 天然气调压站：一块围起来的场地，几台过滤器和调压撬，黄色的燃气管 */
function GasStation() {
  const S = PLANT.gas
  const g = useMemo(() => {
    const P: Part[] = []
    P.push(box(S.x, 0, S.z, 14, 0.3, 10, '#a8a59d'))
    for (let x = S.x - 7; x <= S.x + 7; x += 1.4) for (const z of [S.z - 5, S.z + 5]) P.push(box(x, 0.3, z, 0.06, 2.2, 0.06, '#7c8489'))
    for (const z of [S.z - 5, S.z + 5]) P.push(box(S.x, 2.4, z, 14, 0.05, 0.05, '#7c8489'), box(S.x, 1.2, z, 14, 0.04, 0.04, '#7c8489'))
    for (let i = 0; i < 3; i++) P.push(cyl(S.x - 4 + i * 4, 0.3, S.z - 1.5, 0.55, 2.6, '#c9b23a'), cyl(S.x - 4 + i * 4, 2.9, S.z - 1.5, 0.35, 0.3, '#a99a2a'))
    for (let i = 0; i < 4; i++) P.push(box(S.x - 4.5 + i * 3, 0.3, S.z + 2.2, 1.6, 1.4, 1.2, '#d0b84a'))
    return mergeParts(P)
  }, [S])
  const pipes = useMemo<V3[][]>(() => [[[S.x - 7, 1.2, S.z + 0.6], [S.x + 7, 1.2, S.z + 0.6], [S.x + 10, 1.2, S.z + 0.6], [GT.c1, 1.2, GT.z + 2.6]], [[S.x - 7, 1.9, S.z - 2.8], [S.x + 6, 1.9, S.z - 2.8]]], [S])
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.55} metal={0.25} /></mesh>
    {pipes.map((p, i) => <Pipe key={i} pts={p} r={0.2} color="#d7b632" />)}
  </group>
}
/** 厂区的铭牌 */
function Signs() {
  const t = useMemo(() => makeSign(['燃气—蒸汽联合循环电厂'], '#2b5f86', '#ffffff', 1024, 128), [])
  return <mesh position={[(H.x0 + H.x1) / 2, H.h - 3.4, H.z1 + 0.46]}><planeGeometry args={[16, 2]} /><meshStandardMaterial map={t} roughness={0.6} /></mesh>
}

/** 整座电厂。spin：燃机转不转（0–1）；fan：冷却塔风机 */
export function PowerPlant({ spin = 0.3, fan = 1 }: { spin?: number; fan?: number }) {
  const S = PLANT.steam, filter = useMemo(() => rep(cladTex(), 2, 1.5), [])
  return <group>
    <Building x0={H.x0} x1={H.x1} z0={H.z0} z1={H.z1} h={H.h} cutBay={[BAY.x0, BAY.x1]} />
    {/* 屋顶上的进气过滤器房 */}
    <mesh position={[GT.inlet - 0.8, H.h + 3.6, GT.z]} castShadow receiveShadow><boxGeometry args={[7, 5, 9]} /><meshStandardMaterial map={filter} color="#d3d6d6" roughness={0.6} metalness={0.3} /></mesh>
    <TurbineTrain spin={spin} />
    <HRSG />
    <Stack />
    <Building x0={S.x0} x1={S.x1} z0={S.z0} z1={S.z1} h={S.h} color="#cfd5d8" />
    <CoolingTower fan={fan} />
    <GasStation />
    <Signs />
    {/* 余热锅炉给水、蒸汽管道（保温） */}
    <Pipe pts={[[PLANT.hrsg.x0 + 3, PLANT.hrsg.h + 2.1, PLANT.hrsg.z0 + 2], [PLANT.hrsg.x0 + 3, PLANT.hrsg.h + 4, S.z1 - 2], [-20, PLANT.hrsg.h + 4, S.z1 - 2], [-20, S.h - 3, S.z1 - 0.3]]} r={0.45} jacket />
    <Stub at={[PLANT.hrsg.x1, 6, PLANT.hrsg.z0 + 4]} dir={[1, 0, 0]} r={0.4} />
  </group>
}

// ---------- 石灰窑 ----------
/** 钢壳立窑：窑身、窑顶的上料平台、斜桥和料车、窑底出灰；旁边一堆灰白色的石灰石 */
export function Kiln() {
  const K = KILN
  const g = useMemo(() => {
    const body = lathe([[0, 0], [K.r + 1.2, 0], [K.r + 1.2, 4], [K.r, 4.6], [K.r, K.h - 4], [K.r - 0.9, K.h - 1.6], [1.2, K.h], [0, K.h]], { segs: 48 })
    const P: Part[] = []
    // 窑顶平台和上料房
    P.push(box(K.x, K.h - 2.6, K.z, 9, 0.3, 9, '#6b7378'), box(K.x - 1, K.h - 2.3, K.z, 5, 4.2, 5, '#c6c4bc'))
    for (const [dx, dz] of [[-4.4, -4.4], [4.4, -4.4], [-4.4, 4.4], [4.4, 4.4]]) P.push(box(K.x + dx, 0, K.z + dz, 0.5, K.h - 2.6, 0.5, '#5d666c'))
    for (let y = 6; y < K.h - 4; y += 7) for (const s of [-1, 1]) P.push(box(K.x, y, K.z + s * 4.4, 9, 0.35, 0.35, '#5d666c'), box(K.x + s * 4.4, y, K.z, 0.35, 0.35, 9, '#5d666c'))
    // 斜桥：从地面的料坑斜着上到窑顶
    const L = 46, a = Math.atan2(K.h - 2, L * 0.9)
    for (const s of [-1, 1]) P.push(box(K.x - L * 0.45 * Math.cos(0) - 2, (K.h - 2) / 2 - 0.5, K.z + s * 1.3, 0.4, 0.6, 0.4, '#d9a51c', [0, 0, -a]))
    P.push({ p: [K.x - L * 0.45 - 2.2, (K.h - 2) / 2, K.z], s: [L, 0.5, 2.8], c: '#5d666c', r: [0, 0, a] })
    for (let i = 1; i < 5; i++) P.push(box(K.x - 4.4 - i * 8.5, 0, K.z, 0.4, (K.h - 2) * (1 - i / 5.2), 0.4, '#5d666c'))
    // 出灰口和灰仓
    P.push(box(K.x + 6.5, 0, K.z, 4, 6, 4, '#a9a69d'), box(K.x + 6.5, 6, K.z, 3, 2, 3, '#8f8c84'))
    return { body, parts: mergeParts(P) }
  }, [K])
  const pile = useMemo(() => {
    const r = rng(9), q = new THREE.ConeGeometry(11, 8, 48, 8); const p = q.attributes.position
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > -3.9 && y < 3.9) { const k = 1 + (r() - 0.5) * 0.12; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y + (r() - 0.5) * 0.4) } }
    q.computeVertexNormals(); q.translate(0, 4, 0); return q
  }, [])
  const steel = usePaint('#8e7f6c', 51)
  const sign = useMemo(() => makeSign(['石灰窑', 'CaCO₃ → CaO + CO₂'], '#e9e7e0', '#2b2c2e', 768, 256), [])
  const top = useMemo(() => disc(1.4, 1.2, { hole: 0.9 }), [])
  return <group>
    <mesh geometry={g.body} position={[K.x, 0, K.z]} castShadow receiveShadow><meshStandardMaterial {...steel} /></mesh>
    <mesh geometry={g.parts} castShadow receiveShadow><Painted rough={0.6} metal={0.25} /></mesh>
    <mesh geometry={pile} position={[K.x - 30, 0, K.z + 18]} castShadow receiveShadow><meshStandardMaterial color="#d8d4c8" roughness={1} map={rep(slabTex(), 3, 3)} /></mesh>
    <mesh position={[K.x + 0.2, 7, K.z + K.r + 1.25]}><planeGeometry args={[7, 2.3]} /><meshStandardMaterial map={sign} roughness={0.6} /></mesh>
    <mesh geometry={top} position={[K.x, K.h - 0.2, K.z]} castShadow><Paint color="#6d6458" /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[K.x - 4, 0.04, K.z + 4]} receiveShadow><planeGeometry args={[80, 50]} /><meshStandardMaterial map={rep(slabTex(), 10, 6)} color="#c4c1b6" roughness={0.95} polygonOffset polygonOffsetFactor={-1} /></mesh>
  </group>
}
