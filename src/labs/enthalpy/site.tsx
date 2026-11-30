// 试车站的室外部分：推进剂贮罐区（液氢球罐、液氧立式罐、液态甲烷卧式罐、管廊）、试车台（混凝土基座、钢桁架塔、发动机）、
// 导流槽和水蒸气云、测控间（半埋的混凝土掩体），以及四周的山。画面单位见 layout.ts。
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Metal, Painted, bolts, disc, lathe, mergeParts, type Part, type RY } from '@/lab-kit'
import { BUNKER, RACK, ROAD_Z, STAND, TANK, TRENCH, u } from './layout'
import { LIVE } from './live'
import { Engine, Plume } from './engine'
import { Puffs } from './fx'
import { canvas, concreteTex, gratingTex, hillTex, makeSign, rep, rng, scorchTex, tankLabel, tex } from './mats'

/** 一块板，贴图按它在世界里的位置铺，k 是贴图一格多大 */
export function slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k = 6) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) / k : p.getX(i) / k, Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) / k : p.getY(i) / k)
  return g
}
/** 两点之间的一根杆（方钢或圆管），加进一批合并的零件里 */
function bar(P: Part[], a: [number, number, number], b: [number, number, number], w: number, c: string, cyl = false) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length()
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q)
  P.push({ p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], s: cyl ? [w, len, w] : [w, len, w], c, r: [e.x, e.y, e.z], cyl })
}
const STEEL = '#5d6b76', YELLOW = '#e2b21c', WHITE = '#d9dcd8'

// ---------- 四周的山 ----------
function hill(x: number, z: number) {
  const cx = 60, cz = -40, d = Math.hypot((x - cx) * 0.8, z - cz)
  const base = Math.max(0, d - 900) * 0.42
  const n = Math.sin(x * 0.006 + 1.3) * Math.cos(z * 0.005) * 60 + Math.sin(x * 0.013 - z * 0.009) * 28 + Math.sin(x * 0.031 + z * 0.027) * 9
  return Math.max(0, base + (base > 0 ? n * Math.min(1, base / 120) : 0))
}
/** 山：一大块起伏的地面，中间平、四周隆起成山。网格大，延后一帧再生成，进页面不卡 */
function Mountains() {
  const [geo, setGeo] = useState<THREE.BufferGeometry | null>(null)
  useEffect(() => {
    const t = setTimeout(() => {
      const S = 4400, n = 200, g = new THREE.PlaneGeometry(S, S, n, n); g.rotateX(-Math.PI / 2); g.translate(60, 0, -400)
      const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), c = new THREE.Color(), haze = new THREE.Color('#a9b6c0')
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, hill(x, z) - 0.4); uv.setXY(i, x / 120, z / 120) }
      g.computeVertexNormals()
      const nr = g.attributes.normal
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i), slope = 1 - nr.getY(i)
        if (slope > 0.28) c.set('#9c9688'); else if (y > 260) c.set('#b3ad92'); else c.set('#ffffff')
        const far = Math.min(1, Math.max(0, (Math.hypot(p.getX(i) - 60, p.getZ(i) + 40) - 700) / 1400))
        c.lerp(haze, 0.15 + 0.55 * far)
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3))
      setGeo(g)
    }, 120)
    return () => clearTimeout(t)
  }, [])
  const map = useMemo(() => rep(hillTex(), 1, 1), [])
  return geo && <mesh geometry={geo} receiveShadow><meshStandardMaterial map={map} vertexColors roughness={1} /></mesh>
}

// ---------- 贮罐区 ----------
/** 一根液位计：竖着的玻璃管，里面一截液柱，高度从 LIVE 读 */
function LevelGauge({ at, h, read, color }: { at: [number, number, number]; h: number; read: () => number; color: string }) {
  const col = useRef<THREE.Mesh>(null)
  useFrame(() => { const k = Math.max(0.01, read()); if (col.current) { col.current.scale.y = k; col.current.position.y = -h / 2 + h * k / 2 } })
  return <group position={at}>
    <mesh><cylinderGeometry args={[0.55, 0.55, h + 1, 16]} /><meshPhysicalMaterial color="#cfe0e6" transparent opacity={0.35} roughness={0.05} depthWrite={false} /></mesh>
    <mesh ref={col}><cylinderGeometry args={[0.38, 0.38, h, 12]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position-y={s * (h / 2 + 0.8)}><cylinderGeometry args={[0.8, 0.8, 0.6, 16]} /><Metal kind="stainless" /></mesh>)}
  </group>
}
/** 安全阀和放空管：罐顶一只阀，接一根竖着的细管 */
function Vent({ at, h = 14 }: { at: [number, number, number]; h?: number }) {
  return <group position={at}>
    <mesh position-y={1.2}><cylinderGeometry args={[1.1, 1.3, 2.4, 20]} /><Metal kind="stainless" grain="cast" /></mesh>
    <mesh position-y={2.8}><cylinderGeometry args={[0.6, 0.6, 1.2, 16]} /><meshPhysicalMaterial color="#c23b2e" roughness={0.4} clearcoat={0.5} /></mesh>
    <mesh position-y={3.4 + h / 2}><cylinderGeometry args={[0.45, 0.45, h, 12]} /><Metal kind="stainless" grain="brushed" /></mesh>
    <mesh position-y={3.4 + h} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.5, 0.5, 2.2, 12]} /><Metal kind="stainless" /></mesh>
  </group>
}
function Tanks() {
  const H2 = TANK.h2, O2 = TANK.o2, CH4 = TANK.ch4
  const geo = useMemo(() => {
    // 球罐：外罐（真空夹层的外壳）是一只大球，赤道上一圈支柱，柱间交叉拉杆
    const P: Part[] = [], legs = 10
    for (let i = 0; i < legs; i++) {
      const a = i / legs * Math.PI * 2, x = H2.x + Math.cos(a) * H2.r * 0.98, z = H2.z + Math.sin(a) * H2.r * 0.98
      P.push({ p: [x, H2.y / 2, z], s: [1.7, H2.y, 1.7], c: '#a7aca8', cyl: true }, { p: [x, 5, z], s: [2.3, 10, 2.3], c: '#9b978c', cyl: true }, { p: [x, 0.6, z], s: [3.4, 1.2, 3.4], c: '#a9a69c' })
      const b = (i + 1) / legs * Math.PI * 2, x2 = H2.x + Math.cos(b) * H2.r * 0.98, z2 = H2.z + Math.sin(b) * H2.r * 0.98
      bar(P, [x, 10, z], [x2, H2.y - 8, z2], 0.5, '#7d8387', true); bar(P, [x2, 10, z2], [x, H2.y - 8, z], 0.5, '#7d8387', true)
    }
    // 球罐的盘梯：沿球面斜着上去的一段梯子（这里画成一串踏步）
    for (let i = 0; i < 26; i++) { const a = -0.3 + i * 0.045, y = H2.y - H2.r * 0.15 + i * 1.25, rr = Math.sqrt(Math.max(0, H2.r ** 2 - (y - H2.y) ** 2)) + 1.6; P.push({ p: [H2.x + Math.cos(a) * rr, y, H2.z + Math.sin(a) * rr], s: [2.4, 0.25, 1.2], c: '#9aa0a4', r: [0, -a, 0] }) }
    // 卧式罐的两只鞍座
    for (const s of [-1, 1]) P.push({ p: [CH4.x + s * CH4.len * 0.3, 2.6, CH4.z], s: [3, 5.2, CH4.r * 1.7], c: '#a9a69c' })
    // 液氧罐的裙座和爬梯
    P.push({ p: [O2.x, 2.5, O2.z], s: [O2.r * 2, 5, O2.r * 2], c: '#b9b6ac', cyl: true })
    for (let y = 6; y < O2.h + 6; y += 1.2) P.push({ p: [O2.x + O2.r + 1.4, y, O2.z], s: [0.25, 0.25, 2.2], c: YELLOW })
    for (const s of [-1, 1]) P.push({ p: [O2.x + O2.r + 1.4, O2.h / 2 + 6, O2.z + s * 1.1], s: [0.3, O2.h, 0.3], c: YELLOW })
    for (let y = 12; y < O2.h + 6; y += 4) P.push({ p: [O2.x + O2.r + 2.8, y, O2.z], s: [0.2, 0.2, 3.4], c: YELLOW })
    // 避雷针：罐区四角各一根细高的钢杆
    for (const [x, z] of [[-50, -116], [40, -116], [-50, -36], [100, -36]]) P.push({ p: [x, 45, z], s: [1.1, 90, 1.1], c: '#8a9298', cyl: true }, { p: [x, 0.8, z], s: [3, 1.6, 3], c: '#a9a69c' })
    // 罐区的防火堤：一圈矮墙
    for (const [x0, x1, z0, z1] of [[-120, 110, -120, -118], [-120, 110, -32, -30], [-120, -118, -120, -30], [108, 110, -120, -30]] as number[][]) P.push({ p: [(x0 + x1) / 2, 1.5, (z0 + z1) / 2], s: [x1 - x0, 3, z1 - z0], c: '#b4b1a7' })
    const vert: RY[] = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; vert.push([Math.sin(a) * O2.r, 5 + O2.r * 0.45 * (1 - Math.cos(a))]) } for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; vert.push([Math.cos(a) * O2.r, 5 + O2.h + O2.r * 0.45 * Math.sin(a)]) }
    vert.push([0, 5 + O2.h + O2.r * 0.45])
    return { parts: mergeParts(P), o2: lathe([[0, 5], ...vert], { segs: 64 }), ch4: (() => { const g = new THREE.CapsuleGeometry(CH4.r, CH4.len - CH4.r * 2, 12, 40); g.rotateZ(Math.PI / 2); g.translate(CH4.x, 5.2 + CH4.r * 0.7, CH4.z); return g })() }
  }, [H2, O2, CH4])
  const lab = useMemo(() => ({ h2: tankLabel('液氢', 'LH₂'), o2: tankLabel('液氧', 'LO₂', '#3a7fc2'), ch4: tankLabel('液态甲烷', 'LCH₄', '#c2853a') }), [])
  const white = <meshPhysicalMaterial color={WHITE} roughness={0.5} clearcoat={0.25} clearcoatRoughness={0.45} />
  return <group>
    <mesh position={[H2.x, H2.y, H2.z]} castShadow receiveShadow><sphereGeometry args={[H2.r, 72, 48]} />{white}</mesh>
    <mesh position={[H2.x, H2.y, H2.z]} rotation-x={Math.PI / 2}><torusGeometry args={[H2.r + 0.2, 0.5, 8, 96]} /><meshStandardMaterial color="#c9ccc8" roughness={0.6} /></mesh>
    <mesh position={[H2.x, H2.y + 6, H2.z + H2.r * 0.93]} rotation-x={-0.42}><planeGeometry args={[18, 9]} /><meshStandardMaterial map={lab.h2} roughness={0.6} polygonOffset polygonOffsetFactor={-2} /></mesh>
    <mesh geometry={geo.o2} position={[O2.x, 0, O2.z]} castShadow receiveShadow>{white}</mesh>
    <mesh position={[O2.x, 34, O2.z + O2.r + 0.05]}><planeGeometry args={[12, 6]} /><meshStandardMaterial map={lab.o2} roughness={0.6} /></mesh>
    <mesh geometry={geo.ch4} castShadow receiveShadow>{white}</mesh>
    <mesh position={[CH4.x, 5.2 + CH4.r * 0.7, CH4.z + CH4.r + 0.05]}><planeGeometry args={[14, 7]} /><meshStandardMaterial map={lab.ch4} roughness={0.6} /></mesh>
    <mesh geometry={geo.parts} castShadow receiveShadow><Painted rough={0.55} metal={0.2} /></mesh>
    <Vent at={[H2.x, H2.y + H2.r, H2.z]} h={16} />
    <Vent at={[O2.x, 5 + O2.h + O2.r * 0.45, O2.z]} h={10} />
    <Vent at={[CH4.x + 10, 5.2 + CH4.r * 1.7, CH4.z]} h={8} />
    <LevelGauge at={[H2.x + 9, 30, H2.z + H2.r * 0.75]} h={22} read={() => LIVE.h2} color="#8fd0ff" />
    <LevelGauge at={[O2.x - 8, 30, O2.z + O2.r + 1.4]} h={34} read={() => LIVE.o2} color="#5fa8ff" />
  </group>
}
/** 管廊：几根包着保冷层的输送管，架在钢支架上，从罐区一直通到试车台；加注时外面结一层霜 */
function PipeRack() {
  const R = RACK
  const geo = useMemo(() => {
    const P: Part[] = []
    for (let x = R.x0; x <= R.x1; x += 22) { for (const s of [-1, 1]) P.push({ p: [x, R.y / 2, R.z + s * 4], s: [0.9, R.y, 0.9], c: STEEL }); P.push({ p: [x, R.y, R.z], s: [1, 1, 9.6], c: STEEL }) }
    return mergeParts(P)
  }, [R])
  const frost = useRef<THREE.MeshStandardMaterial[]>([])
  useFrame(() => { for (const m of frost.current) if (m) m.color.setRGB(0.72 + LIVE.frost * 0.24, 0.74 + LIVE.frost * 0.23, 0.76 + LIVE.frost * 0.23) })
  const runs: { z: number; r: number; c: string }[] = [{ z: R.z - 2.6, r: 1.4, c: '#c9ccc8' }, { z: R.z, r: 1.1, c: '#c9ccc8' }, { z: R.z + 2.6, r: 0.8, c: '#9aa0a4' }]
  return <group>
    <mesh geometry={geo} castShadow receiveShadow><Painted rough={0.5} metal={0.3} /></mesh>
    {runs.map((p, i) => <mesh key={i} position={[(R.x0 + R.x1) / 2, R.y + 0.5 + p.r, p.z]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[p.r, p.r, R.x1 - R.x0, 20]} /><meshStandardMaterial ref={m => { if (m) frost.current[i] = m }} color={p.c} roughness={0.75} /></mesh>)}
    {/* 从罐子下来接到管廊的竖管 */}
    {[[TANK.h2.x + 18, TANK.h2.z + 24], [TANK.o2.x, TANK.o2.z + TANK.o2.r]].map(([x, z], i) => <group key={i}>
      <mesh position={[x, R.y / 2 + 2, z]}><cylinderGeometry args={[1.2, 1.2, R.y + 4, 16]} /><meshStandardMaterial ref={m => { if (m) frost.current[3 + i] = m }} color="#c9ccc8" roughness={0.75} /></mesh>
      <mesh position={[(x + R.x0) / 2, R.y + 1.9, (z + R.z) / 2]} rotation-y={Math.atan2(-(R.z - z), R.x0 - x)} rotation-z={Math.PI / 2}><cylinderGeometry args={[1.2, 1.2, Math.hypot(R.x0 - x, R.z - z), 16]} /><meshStandardMaterial ref={m => { if (m) frost.current[5 + i] = m }} color="#c9ccc8" roughness={0.75} /></mesh>
    </group>)}
  </group>
}

// ---------- 试车台 ----------
function Stand() {
  const S = STAND, W = S.w, x = S.x, z = S.z, top = S.base
  const geo = useMemo(() => {
    const P: Part[] = []
    // 四根立柱、每 20 一层水平梁；背面和两侧有斜撑，正面（朝镜头）只在发动机上方有斜撑，不挡住发动机
    const cols: [number, number][] = [[-W, -W], [W, -W], [-W, W], [W, W]]
    for (const [cx, cz] of cols) { P.push({ p: [x + cx, top + (S.tower - top) / 2, z + cz], s: [2.2, S.tower - top, 2.2], c: STEEL }); P.push({ p: [x + cx, top + 0.6, z + cz], s: [4, 1.2, 4], c: '#4b555e' }) }
    for (let y = top + 22; y <= S.tower; y += 22) {
      for (const s of [-1, 1]) { if (s < 0 || y > top + 44) P.push({ p: [x, y, z + s * W], s: [2 * W, 1.6, 1.6], c: STEEL }); P.push({ p: [x + s * W, y, z], s: [1.6, 1.6, 2 * W], c: STEEL }) }
      const y0 = y - 22
      for (const s of [-1, 1]) bar(P, [x + s * W, y0, z - W], [x + s * W, y, z + W], 0.9, STEEL)
      bar(P, [x - W, y0, z - W], [x + W, y, z - W], 0.9, STEEL)
      if (y0 > top + 30) bar(P, [x - W, y0, z + W], [x + W, y, z + W], 0.9, STEEL)
    }
    // 推力架：发动机上方一层厚钢梁平台，中间一圈托住常平座
    const ty = S.exit + u(2.95) + 1.2
    for (const s of [-1, 1]) { P.push({ p: [x, ty, z + s * 6], s: [2 * W, 2.4, 1.8], c: '#3f4a52' }); P.push({ p: [x + s * 6, ty, z], s: [1.8, 2.4, 2 * W], c: '#3f4a52' }) }
    // 平台的护栏（黄色）：每层平台四周
    for (const y of [top + 44, top + 88, S.tower]) {
      for (const s of [-1, 1]) {
        P.push({ p: [x, y + 6, z + s * (W + 1.2)], s: [2 * W + 2.4, 0.4, 0.4], c: YELLOW }, { p: [x, y + 3.2, z + s * (W + 1.2)], s: [2 * W + 2.4, 0.3, 0.3], c: YELLOW })
        P.push({ p: [x + s * (W + 1.2), y + 6, z], s: [0.4, 0.4, 2 * W + 2.4], c: YELLOW }, { p: [x + s * (W + 1.2), y + 3.2, z], s: [0.3, 0.3, 2 * W + 2.4], c: YELLOW })
        for (let k = -W; k <= W; k += 7.3) { P.push({ p: [x + k, y + 3, z + s * (W + 1.2)], s: [0.35, 6, 0.35], c: YELLOW }, { p: [x + s * (W + 1.2), y + 3, z + k], s: [0.35, 6, 0.35], c: YELLOW }) }
      }
    }
    // 塔顶的吊车梁：伸出塔外一截
    P.push({ p: [x - 8, S.tower + 9, z], s: [2 * W + 34, 2.6, 2.2], c: YELLOW }, { p: [x - W - 14, S.tower + 6, z], s: [1.4, 4, 1.4], c: '#2b2f33' })
    for (const s of [-1, 1]) P.push({ p: [x + s * (W - 2), S.tower + 4.5, z], s: [1.6, 9, 1.6], c: STEEL })
    // 楼梯塔：西侧一座之字形楼梯
    const sx = x - W - 10
    for (let y = 4; y < S.tower; y += 22) for (let k = 0; k < 11; k++) P.push({ p: [sx + (Math.floor(y / 22) % 2 ? -3 + k * 0.6 : 3 - k * 0.6), y + k * 2, z + (Math.floor(y / 22) % 2 ? 3 : -3)], s: [1.8, 0.25, 5], c: '#7b858c' })
    for (const [cx, cz] of [[-5, -6], [5, -6], [-5, 6], [5, 6]]) P.push({ p: [sx + cx, S.tower / 2, z + cz], s: [0.9, S.tower, 0.9], c: STEEL })
    for (let y = 22; y <= S.tower; y += 22) P.push({ p: [sx, y, z], s: [11, 0.6, 13], c: '#7b858c' }, { p: [(sx + x - W) / 2, y, z], s: [x - W - sx, 0.5, 4], c: '#7b858c' })
    // 两根推进剂输送管从塔上下来接到发动机：沿立柱下行，再水平伸到发动机上方
    return { parts: mergeParts(P), deck: mergeGeometries([top + 44, top + 88, S.tower].map(y => slab(x - W, x + W, y - 0.6, y, z - W, z + W, 4))) }
  }, [S, W, x, z, top])
  const grate = useMemo(() => rep(gratingTex(), 1, 1), [])
  // 混凝土基座：中间一个喷口通到下面的导流斗，东面开口接导流槽
  const base = useMemo(() => {
    const h = S.half, open = [z - 13, z + 13] as const
    return mergeGeometries([
      slab(x - h, x + h, 0, top, z - h, open[0], 8), slab(x - h, x + h, 0, top, open[1], z + h, 8),
      slab(x - h, x - 10, 0, top, open[0], open[1], 8), slab(x - 10, x + h, 20, top, open[0], open[1], 8),
    ])
  }, [S, x, z, top])
  const crete = useMemo(() => rep(concreteTex(), 1, 1), [])
  // 导流斗里的弯板：把往下喷的燃气转向东面
  const deflector = useMemo(() => { const g = new THREE.CylinderGeometry(14, 14, 26, 32, 1, true, Math.PI, Math.PI / 2); g.rotateX(Math.PI / 2); g.translate(x + 4, 15, z); return g }, [x, z])
  const mount = S.exit
  return <group>
    <mesh geometry={base} castShadow receiveShadow><meshStandardMaterial map={crete} color="#c9c6bd" roughness={0.9} /></mesh>
    <mesh geometry={deflector}><meshStandardMaterial map={rep(scorchTex(), 2, 1)} roughness={0.85} metalness={0.2} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={geo.parts} castShadow receiveShadow><Painted rough={0.5} metal={0.35} /></mesh>
    <mesh geometry={geo.deck} castShadow receiveShadow><meshStandardMaterial map={grate} roughness={0.7} metalness={0.4} /></mesh>
    <group position={[x, mount, z]}><EngineLive /><Plume /></group>
    {/* 喷口下面翻出来的白色水蒸气（第 3 课从测控间看）：往下冲到基座，再向四周散开 */}
    <Puffs at={[x, mount - 2, z]} level={() => LIVE.idle} seed={11} opt={{ rate: 14, life: 3.2, size: [5, 26], speed: 16, dir: [0, -1, 0], spread: 0.35, color: '#f4f6f7', opacity: 0.6, drag: 0.6, accel: [0, 3, 0], jitter: 2, max: 60 }} />
    {/* 两根输送管：液氢管（粗、白色保冷层）、液氧管，从塔的东侧下来 */}
    <mesh position={[x + W - 3, (S.tower + mount + u(3.6)) / 2, z - 5]} castShadow><cylinderGeometry args={[1.2, 1.2, S.tower - mount - u(3.6), 16]} /><meshStandardMaterial color="#d9dbd7" roughness={0.75} /></mesh>
    <mesh position={[x + (W - 3 + u(0.66)) / 2, mount + u(3.6), z - 5]} rotation-z={Math.PI / 2}><cylinderGeometry args={[1.0, 1.0, W - 3 - u(0.66), 16]} /><meshStandardMaterial color="#d9dbd7" roughness={0.75} /></mesh>
    <mesh position={[x - W + 3, (S.tower + mount + u(3.6)) / 2, z - 5]} castShadow><cylinderGeometry args={[1.0, 1.0, S.tower - mount - u(3.6), 16]} /><Metal kind="stainless" grain="brushed" /></mesh>
    <mesh position={[x - (W - 3 + u(0.55)) / 2, mount + u(3.6), z - 1]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.8, 0.8, W - 3 - u(0.55), 16]} /><Metal kind="stainless" grain="brushed" /></mesh>
    {/* 推力架上托着常平座的厚法兰 */}
    <mesh geometry={useMemo(() => disc(4.2, 1.4, { hole: 1.2 }), [])} position={[x, mount + u(2.95) - 0.2, z]} castShadow><Metal kind="steel" grain="cast" /></mesh>
    <mesh geometry={useMemo(() => bolts(12, 3.4, 0.7), [])} position={[x, mount + u(2.95) + 1.2, z]}><Metal kind="steel" /></mesh>
    <Trench />
  </group>
}
/** 场景里的发动机：第 2 课剖开，别的课完整 */
function EngineLive() {
  const [cut, setCut] = useState(LIVE.cut > 0.5)
  useFrame(() => { const c = LIVE.cut > 0.5; if (c !== cut) setCut(c) })
  return <Engine cut={cut} />
}
/** 导流槽和水蒸气云 */
function Trench() {
  const T = TRENCH
  const geo = useMemo(() => mergeGeometries([slab(T.x0, T.x1, 0, T.wall, T.z0 - 3, T.z0, 8), slab(T.x0, T.x1, 0, T.wall, T.z1, T.z1 + 3, 8)]), [T])
  const floor = useMemo(() => slab(T.x0 - 18, T.x1, 0, 0.4, T.z0, T.z1, 10), [T])
  const crete = useMemo(() => rep(concreteTex(), 1, 1), [])
  const sc = useMemo(() => rep(scorchTex(), 1, 1), [])
  const zc = (T.z0 + T.z1) / 2
  return <group>
    <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial map={crete} color="#c9c6bd" roughness={0.9} /></mesh>
    <mesh geometry={floor} receiveShadow><meshStandardMaterial map={sc} roughness={0.9} /></mesh>
    {/* 燃气冲出导流斗：沿槽往东翻滚，一边往上升，越远越大 */}
    <Puffs at={[T.x0 + 4, 8, zc]} level={() => LIVE.steam} seed={3} opt={{ rate: 26, life: 5.5, size: [12, 70], speed: 70, dir: [1, 0.18, 0], spread: 0.18, color: '#f4f6f7', opacity: 0.85, drag: 0.55, accel: [0, 9, 0], jitter: 4, max: 140 }} />
    <Puffs at={[T.x0 + 60, 14, zc]} level={() => LIVE.steam} seed={7} opt={{ rate: 9, life: 9, size: [40, 150], speed: 22, dir: [0.6, 1, 0], spread: 0.4, color: '#eef1f3', opacity: 0.7, drag: 0.25, accel: [3, 5, 0], jitter: 14, max: 80 }} />
  </group>
}

// ---------- 测控间 ----------
function Bunker() {
  const B = BUNKER, W = B.win, t = 2.4
  const geo = useMemo(() => {
    const walls = mergeGeometries([
      slab(B.x0, B.x1, 0, W.y0, B.z0, B.z0 + t), slab(B.x0, B.x1, W.y1, B.h, B.z0, B.z0 + t),
      slab(B.x0, W.x0, W.y0, W.y1, B.z0, B.z0 + t), slab(W.x1, B.x1, W.y0, W.y1, B.z0, B.z0 + t),
      slab(B.x0, B.x0 + t, 0, B.h, B.z0, B.z1), slab(B.x1 - t, B.x1, 0, B.h, B.z0, B.z1), slab(B.x0, B.x1, 0, B.h, B.z1 - t, B.z1),
      slab(B.x0 - 1, B.x1 + 1, B.h, B.h + 3, B.z0 - 1, B.z1),
    ])
    // 土堆：盖在掩体的顶上和东、西、南三面，四周缓缓坡下去；北面齐着墙切开，露出观察窗
    const R = 34, top = B.h + 5, gx = 90, gz = 70
    const berm = new THREE.PlaneGeometry(B.x1 - B.x0 + 2 * R, B.z1 - B.z0 + R, gx, gz); berm.rotateX(-Math.PI / 2); berm.translate((B.x0 + B.x1) / 2, 0, (B.z0 + B.z1 + R) / 2)
    { const p = berm.attributes.position, uv = berm.attributes.uv
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), dx = Math.max(0, B.x0 - 1 - x, x - B.x1 - 1), dz = Math.max(0, z - B.z1)
        const d = Math.hypot(dx, dz), k = Math.max(0, 1 - d / R), sm = k * k * (3 - 2 * k)
        const bump = Math.sin(x * 0.21) * Math.cos(z * 0.17) * 0.6
        p.setY(i, z < B.z0 + 0.5 ? 0 : Math.max(0, top * sm + bump * sm)); uv.setXY(i, x / 30, z / 30)
      }
      berm.computeVertexNormals() }
    const P: Part[] = []
    // 两侧靠墙各一排控制台，台面朝屋子中间
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      const cz = B.z0 + 18 + i * 10, cx = side < 0 ? B.x0 + 5.5 : B.x1 - 5.5
      P.push({ p: [cx, 2.2, cz], s: [4.6, 4.4, 9.2], c: '#3a4047' }, { p: [cx - side * 0.6, 4.5, cz], s: [5.6, 0.3, 9.6], c: '#5b636a' })
      for (const s of [-1, 1]) P.push({ p: [cx + side * 1.0, 6.4, cz + s * 2.3], s: [0.3, 2.6, 3.8], c: '#16191c' })
    }
    return { walls, berm, desks: mergeParts(P) }
  }, [B, W])
  const crete = useMemo(() => rep(concreteTex(), 1, 1), [])
  const grass = useMemo(() => rep(hillTex(), 1, 1), [])
  const sign = useMemo(() => makeSign(['测控间'], '#2a3a46', '#ffffff', 512, 128), [])
  return <group>
    <mesh geometry={geo.walls} castShadow receiveShadow><meshStandardMaterial map={crete} color="#c9c6bd" roughness={0.92} /></mesh>
    <mesh geometry={geo.berm} castShadow receiveShadow><meshStandardMaterial map={grass} color="#c9c8b4" roughness={1} /></mesh>
    <mesh position={[(B.x0 + B.x1) / 2, 0.05, (B.z0 + B.z1) / 2]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[B.x1 - B.x0 - 2 * t, B.z1 - B.z0 - 2 * t]} /><meshStandardMaterial color="#6c7377" roughness={0.6} /></mesh>
    <mesh position={[(B.x0 + B.x1) / 2, B.h - 0.05, (B.z0 + B.z1) / 2]} rotation-x={Math.PI / 2}><planeGeometry args={[B.x1 - B.x0 - 2 * t, B.z1 - B.z0 - 2 * t]} /><meshStandardMaterial color="#c8c9c4" roughness={0.9} /></mesh>
    {/* 厚玻璃观察窗：两层玻璃，钢窗框 */}
    {[0.4, 1.9].map(d => <mesh key={d} position={[(W.x0 + W.x1) / 2, (W.y0 + W.y1) / 2, B.z0 + d]} renderOrder={8}><planeGeometry args={[W.x1 - W.x0, W.y1 - W.y0]} /><meshPhysicalMaterial color="#a8c4cc" transparent opacity={0.12} roughness={0.03} clearcoat={1} envMapIntensity={1.6} depthWrite={false} side={THREE.DoubleSide} /></mesh>)}
    {[W.x0, W.x1].map(xx => <mesh key={xx} position={[xx, (W.y0 + W.y1) / 2, B.z0 + 1.2]}><boxGeometry args={[0.8, W.y1 - W.y0, 2.6]} /><Metal kind="steel" grain="brushed" /></mesh>)}
    <mesh geometry={geo.desks} castShadow receiveShadow><Painted rough={0.45} metal={0.2} /></mesh>
    {Array.from({ length: 16 }, (_, i) => { const side = i < 8 ? -1 : 1, j = i % 8, cz = B.z0 + 18 + Math.floor(j / 2) * 10 + (j % 2 ? 2.3 : -2.3), cx = side < 0 ? B.x0 + 5.5 + 1.0 * side + 0.16 : B.x1 - 5.5 + 1.0 * side - 0.16
      return <mesh key={i} position={[cx, 6.4, cz]} rotation-y={side < 0 ? Math.PI / 2 : -Math.PI / 2}><planeGeometry args={[3.5, 2.3]} /><meshBasicMaterial color={i % 3 ? '#1d3a4f' : '#24453a'} toneMapped={false} /></mesh> })}
    {/* 顶上的灯带 */}
    {[-1, 1].map(s => <mesh key={s} position={[(B.x0 + B.x1) / 2 + s * 14, B.h - 0.1, B.z0 + 30]} rotation-x={Math.PI / 2}><planeGeometry args={[16, 2]} /><meshBasicMaterial color="#fff6e6" toneMapped={false} /></mesh>)}
    <pointLight position={[(B.x0 + B.x1) / 2, B.h - 3, B.z0 + 34]} intensity={260} distance={70} decay={1.6} color="#fff2e0" />
    <mesh position={[B.x0 + 12, B.h - 4, B.z0 - 0.05]} rotation-y={Math.PI}><planeGeometry args={[14, 3.5]} /><meshStandardMaterial map={sign} roughness={0.6} /></mesh>
  </group>
}

/** 远处站区的几栋配套房子：压缩机房、气瓶库、门卫，和一排路灯 */
function Others() {
  const geo = useMemo(() => {
    const P: Part[] = []
    for (let x = -260; x <= 460; x += 40) P.push({ p: [x, 9, ROAD_Z - 8], s: [0.6, 18, 0.6], c: '#8a9298', cyl: true }, { p: [x + 1.4, 18, ROAD_Z - 8], s: [3.4, 0.5, 0.9], c: '#6a7278' })
    return mergeParts(P)
  }, [])
  return <group>
    <mesh geometry={geo} castShadow receiveShadow><Painted rough={0.75} metal={0.1} /></mesh>
    <Hut x={150} z={-110} w={46} d={26} h={18} name="压缩机房" />
    <Hut x={200} z={-120} w={30} d={20} h={15} name="气瓶库" />
    <Hut x={130} z={70} w={28} d={18} h={13} name="配电室" />
    <Hut x={-40} z={80} w={40} d={24} h={16} name="值班室" />
  </group>
}

/** 外墙：浅灰的涂料墙，下面一圈深灰的勒脚，一点雨水的流痕 */
const wallTex = (() => { let t: THREE.CanvasTexture | null = null; return () => {
  if (t) return t
  const { c, g } = canvas(512, 256), r = rng(77)
  g.fillStyle = '#d6d2c6'; g.fillRect(0, 0, 512, 256)
  for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '150,146,136' : '245,243,236'},0.18)`; g.fillRect(r() * 512, r() * 256, 2, 2) }
  for (let i = 0; i < 14; i++) { const x = r() * 512, w = 3 + r() * 10, q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, 'rgba(110,104,92,0.18)'); q.addColorStop(1, 'rgba(110,104,92,0)'); g.fillStyle = q; g.fillRect(x, 0, w, 120 + r() * 100) }
  g.fillStyle = '#7d7f7c'; g.fillRect(0, 222, 512, 34); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 220, 512, 3)
  t = tex(c); return t } })()
/** 卷帘门：一道道横向的板条 */
const shutterTex = (() => { let t: THREE.CanvasTexture | null = null; return () => {
  if (t) return t
  const { c, g } = canvas(128, 256)
  for (let y = 0; y < 256; y += 8) { const q = g.createLinearGradient(0, y, 0, y + 8); q.addColorStop(0, '#b9bdbf'); q.addColorStop(0.7, '#9da2a5'); q.addColorStop(1, '#72777a'); g.fillStyle = q; g.fillRect(0, y, 128, 8) }
  t = tex(c); return t } })()
/**
 * 站区里的一栋配套小房子：涂料外墙和勒脚、一扇卷帘门和门上的雨棚、一排铝合金窗（窗台、窗框）、
 * 屋面一圈女儿墙，屋顶上空调外机和排风机，墙角一根落水管，门边一块铭牌。原点在房子底面正中，门朝 +z（朝路）
 */
function Hut({ x, z, w, d, h, name }: { x: number; z: number; w: number; d: number; h: number; name: string }) {
  const g = useMemo(() => {
    const P: Part[] = []
    P.push({ p: [0, h + 0.9, d / 2 - 0.3], s: [w + 0.6, 1.8, 0.6], c: '#c9c5ba' }, { p: [0, h + 0.9, -d / 2 + 0.3], s: [w + 0.6, 1.8, 0.6], c: '#c9c5ba' })
    for (const s of [-1, 1]) P.push({ p: [s * (w / 2 - 0.0), h + 0.9, 0], s: [0.6, 1.8, d], c: '#c9c5ba' })
    P.push({ p: [0, h + 0.15, 0], s: [w - 0.4, 0.3, d - 0.4], c: '#8d8f8c' })
    // 屋顶：两三台空调外机（带风扇罩）、一台排风机
    for (let i = 0; i < Math.max(2, Math.floor(w / 14)); i++) { const ax = -w / 2 + 6 + i * 9; P.push({ p: [ax, h + 1.6, -d / 2 + 4], s: [5, 2.6, 2.6], c: '#e6e6e1' }, { p: [ax, h + 0.4, -d / 2 + 4], s: [5.4, 0.4, 3], c: '#6c7175' }) }
    P.push({ p: [w / 2 - 5, h + 1.4, 1], s: [3, 2.4, 3], c: '#a8adb0' }, { p: [w / 2 - 5, h + 3, 1], s: [2.2, 0.8, 2.2], c: '#7b8085', cyl: true })
    // 雨棚：门上一块挑出去的板，两根斜拉杆
    const dx = -w / 2 + 7
    P.push({ p: [dx, 8.4, d / 2 + 2], s: [9, 0.5, 4], c: '#b8bcbf' })
    for (const s of [-1, 1]) bar(P, [dx + s * 4, 8.4, d / 2 + 3.8], [dx + s * 4, 11.5, d / 2 + 0.1], 0.25, '#7b8085')
    // 门框、台阶
    P.push({ p: [dx, 3.8, d / 2 + 0.12], s: [6.6, 7.6, 0.3], c: '#6c7175' }, { p: [dx, 0.2, d / 2 + 1.4], s: [8, 0.4, 2.8], c: '#a9a69c' })
    // 落水管
    for (const s of [-1, 1]) P.push({ p: [s * (w / 2 - 0.5), h / 2, d / 2 + 0.4], s: [0.5, h, 0.5], c: '#9aa0a4', cyl: true })
    // 窗：窗台、窗框、中梃
    const wins: number[] = []; for (let k = dx + 8; k < w / 2 - 3; k += 6.5) wins.push(k)
    for (const k of wins) P.push({ p: [k, h * 0.42 - 2.1, d / 2 + 0.35], s: [4.6, 0.3, 0.7], c: '#e2ded4' }, { p: [k, h * 0.42 + 0.6, d / 2 + 0.12], s: [4.2, 5.6, 0.3], c: '#eeeeea' }, { p: [k, h * 0.42 + 0.6, d / 2 + 0.3], s: [0.25, 5.2, 0.12], c: '#eeeeea' })
    return { parts: mergeParts(P), wins, dx }
  }, [w, d, h])
  const wall = useMemo(() => { const f = wallTex().clone(); f.repeat.set(w / 24, 1); f.needsUpdate = true; const s = wallTex().clone(); s.repeat.set(d / 24, 1); s.needsUpdate = true; return { f, s } }, [w, d])
  const plate = useMemo(() => makeSign([name], '#2a3a46', '#ffffff', 512, 128), [name])
  return <group position={[x, 0, z]}>
    {/* 墙：前后两面、两侧，各自按尺寸铺贴图 */}
    {[1, -1].map(s => <mesh key={s} position={[0, h / 2, s * d / 2]} rotation-y={s > 0 ? 0 : Math.PI} castShadow receiveShadow><planeGeometry args={[w, h]} /><meshStandardMaterial map={wall.f} color="#b9b5ab" roughness={0.9} /></mesh>)}
    {[1, -1].map(s => <mesh key={s} position={[s * w / 2, h / 2, 0]} rotation-y={s * Math.PI / 2} castShadow receiveShadow><planeGeometry args={[d, h]} /><meshStandardMaterial map={wall.s} color="#b9b5ab" roughness={0.9} /></mesh>)}
    <mesh position={[0, h / 2, 0]}><boxGeometry args={[w - 0.1, h - 0.1, d - 0.1]} /><meshStandardMaterial color="#8f8b82" roughness={1} /></mesh>
    <mesh geometry={g.parts} castShadow receiveShadow><Painted rough={0.6} metal={0.15} /></mesh>
    <mesh position={[g.dx, 3.6, d / 2 + 0.3]}><planeGeometry args={[6, 7.2]} /><meshStandardMaterial map={shutterTex()} roughness={0.5} metalness={0.5} /></mesh>
    {g.wins.map(k => <mesh key={k} position={[k, h * 0.42 + 0.6, d / 2 + 0.28]}><planeGeometry args={[3.8, 5.2]} /><meshPhysicalMaterial color="#3a4a55" roughness={0.08} metalness={0.2} clearcoat={1} envMapIntensity={1.4} /></mesh>)}
    <mesh position={[g.dx + 6, 6.5, d / 2 + 0.05]}><planeGeometry args={[4.2, 1.05]} /><meshStandardMaterial map={plate} roughness={0.6} /></mesh>
  </group>
}

export function Site() {
  return <group>
    <Mountains />
    <Tanks />
    <PipeRack />
    <Stand />
    <Bunker />
    <Others />
  </group>
}
