// 化验楼：一层敞着门脸，靠后墙一条化验台。西头水槽台（水槽和鹅颈龙头）、中间加热台、东头一台宽通风橱、
// 通风橱旁边是漂白台，后墙上开一扇朝阳的窗。楼上是二层的外墙和窗。单位 m。台面上的器材由各课自己画。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, Painted, mergeParts, type Part } from '@/lab-kit'
import { BENCH, BZ, HALL, HOOD, ST, TOP, WIN } from './layout'
import { benchTex, makeSign, rep, tileTex, wallTex } from './mats'
import { box, rng } from './parts'

function hallParts() {
  const P: Part[] = [], H = HALL, B = BENCH, len = H.x1 - H.x0, cx = (H.x0 + H.x1) / 2
  // 门脸上的柱子和大梁；后墙上的壁柱
  for (let x = H.x0; x <= H.x1 + 0.01; x += 5.5) P.push(box(x, 0, H.z1 - 0.3, 0.5, H.h, 0.5, '#e4e4df'), box(x, 0, H.z0 + 0.2, 0.45, H.h, 0.4, '#e9e9e4'))
  P.push(box(cx, H.h - 0.6, H.z1 - 0.3, len, 0.6, 0.55, '#d9d8d1'))
  // 化验台：一条长的柜体，柜门一扇扇，每扇一只拉手；通风橱那一段的柜子另做
  for (let x = H.x0 + 0.6; x < H.x1 - 1.2; x += 0.9) {
    if (Math.abs(x + 0.45 - HOOD.x) < HOOD.w / 2 + 0.1) continue
    P.push(box(x + 0.45, 0.1, B.z1 - 0.02, 0.86, TOP - 0.16, 0.04, '#8c979c'), box(x + 0.45, TOP - 0.16, B.z1, 0.24, 0.025, 0.03, '#7b8085'))
  }
  P.push(box(cx, 0, (B.z0 + B.z1) / 2, len - 1, 0.1, B.z1 - B.z0 - 0.1, '#3d4146'))
  // 台面后面的挡板、墙上的试剂架（两层搁板），通风橱和窗那里空着
  for (const [a, b] of [[H.x0 + 0.5, HOOD.x - HOOD.w / 2 - 0.05], [HOOD.x + HOOD.w / 2 + 0.05, WIN.x - WIN.w / 2 - 0.2], [WIN.x + WIN.w / 2 + 0.2, H.x1 - 0.5]]) {
    const c = (a + b) / 2, w = b - a
    P.push(box(c, TOP, B.z0 + 0.04, w, 0.3, 0.06, '#dfe2df'))
    for (const y of [TOP + 0.66, TOP + 1.02]) P.push(box(c, y, B.z0 + 0.14, w, 0.025, 0.24, '#c9ccc9'))
  }
  // 吊柜
  for (const x of [H.x0 + 3, H.x0 + 8, ST.heat + 0.2, H.x1 - 3]) P.push(box(x, TOP + 1.4, H.z0 + 0.25, 3.2, 0.7, 0.4, '#e8e7e1'), box(x, TOP + 1.4, H.z0 + 0.46, 0.02, 0.7, 0.02, '#a8aca9'))
  // 水槽台：台面上一只深的不锈钢水槽（四壁）
  const sx = ST.sink + 0.62, sz = (B.z0 + B.z1) / 2 + 0.06
  P.push(box(sx, TOP - 0.22, sz, 0.56, 0.02, 0.42, '#9aa0a4'))
  for (const [dx, dz, w, d] of [[0, -0.21, 0.58, 0.02], [0, 0.21, 0.58, 0.02], [-0.28, 0, 0.02, 0.42], [0.28, 0, 0.02, 0.42]]) P.push(box(sx + dx, TOP - 0.22, sz + dz, w, 0.22, d, '#a9aeb2'))
  // 屋里靠门脸一侧两张学生实验桌，几把凳子
  for (const x of [H.x0 + 6, H.x0 + 16, H.x0 + 26, H.x0 + 36]) { P.push(box(x, 0, -1.6, 2.4, 0.76, 0.06, '#5d646b'), box(x, 0.76, -1.6, 2.5, 0.04, 1.0, '#c9c3b6')); for (const dx of [-0.7, 0.7]) P.push(box(x + dx, 0, -0.6, 0.34, 0.46, 0.34, '#3e5f7c')) }
  return P
}
/** 楼的外壳：屋顶、二层、女儿墙、二层的窗 */
function buildingParts() {
  const P: Part[] = [], H = HALL, len = H.x1 - H.x0, cx = (H.x0 + H.x1) / 2, cz = (H.z0 + H.z1) / 2, d = H.z1 - H.z0
  P.push(box(cx, H.h, cz, len + 1, 0.45, d + 0.8, '#d6d2c8'), box(cx, H.h + 0.45, cz, len + 1.4, 3.6, d + 1.2, '#e1ddd2'), box(cx, H.h + 4.05, cz, len + 1.8, 0.5, d + 1.6, '#bdb8ad'))
  for (let x = H.x0 + 2; x < H.x1 - 1; x += 3.2) P.push(box(x, H.h + 1.1, H.z1 + 0.62, 1.9, 1.9, 0.08, '#33454f'), box(x, H.h + 1.0, H.z1 + 0.66, 2.1, 0.1, 0.12, '#c9c5ba'))
  return P
}
/** 试剂架上的瓶子 */
function bottles() {
  const P: Part[] = [], r = rng(17)
  for (const [a, b] of [[HALL.x0 + 0.8, HOOD.x - HOOD.w / 2 - 0.3], [HOOD.x + HOOD.w / 2 + 0.3, WIN.x - WIN.w / 2 - 0.3], [WIN.x + WIN.w / 2 + 0.3, HALL.x1 - 0.8]]) for (const y of [TOP + 0.685, TOP + 1.045]) for (let x = a; x < b; x += 0.1) {
    if (r() < 0.35) continue
    const rad = 0.022 + r() * 0.016, h = 0.09 + r() * 0.08, z = BENCH.z0 + 0.12 + (r() - 0.5) * 0.08
    P.push({ p: [x, y + h / 2, z], s: [rad, h, rad], c: r() < 0.5 ? '#5a3214' : '#b9cccf', cyl: true }, { p: [x, y + h + 0.02, z], s: [rad * 0.55, 0.04, rad * 0.55], c: r() < 0.5 ? '#1f2124' : '#d6d4cc', cyl: true })
  }
  return mergeParts(P)
}
function slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k: number) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); const [u, v] = ay > 0.5 ? [p.getX(i), p.getZ(i)] : ax > 0.5 ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)]; uv.setXY(i, u / k, v / k) }
  return g
}

/** 通风橱：下面一节柜子，上面白色的箱体，前面一扇上下推拉的玻璃视窗（sash 0 推上去、1 拉下来），顶上一盏灯、一根排风管 */
function Hood({ sash }: { sash: number }) {
  const H = HOOD, z0 = BENCH.z0, z1 = z0 + H.d, cx = H.x, glassY = useRef(0)
  const g = useMemo(() => {
    const P: Part[] = []
    P.push(box(cx, 0, (z0 + z1) / 2, H.w, TOP - 0.04, H.d - 0.02, '#8c979c'))
    for (const s of [-1, 1]) P.push(box(cx + s * H.w / 4, TOP - 0.2, z1 + 0.01, 0.3, 0.025, 0.03, '#7b8085'))
    for (const s of [-1, 1]) P.push(box(cx + s * (H.w / 2 - 0.04), TOP, (z0 + z1) / 2, 0.08, H.h, H.d, '#eceee9'))
    P.push(box(cx, TOP + H.h, (z0 + z1) / 2, H.w, 0.32, H.d, '#eceee9'), box(cx, TOP + H.h + 0.32, (z0 + z1) / 2 - 0.1, 0.36, 0.7, 0.36, '#c9ccc9'))
    P.push(box(cx, TOP, z0 + 0.03, H.w - 0.16, H.h, 0.04, '#e3e6e2'))
    // 视窗两侧的导轨
    for (const s of [-1, 1]) P.push(box(cx + s * (H.w / 2 - 0.06), TOP, z1 - 0.02, 0.04, H.h, 0.04, '#9aa0a4'))
    // 台面下的一道收边、侧板上的开关面板
    P.push(box(cx + H.w / 2 - 0.04, TOP + 0.25, z1 - 0.06, 0.09, 0.2, 0.12, '#2e3236'))
    return mergeParts(P)
  }, [cx, z0, z1, H])
  const top = useMemo(() => slab(cx - H.w / 2 + 0.08, cx + H.w / 2 - 0.08, TOP - 0.04, TOP, z0 + 0.05, z1 - 0.02, 1), [cx, z0, z1, H])
  const sashRef = useRef<THREE.Group>(null)
  useFrame((_, d) => { const s = sashRef.current; if (!s) return; glassY.current += (sash - glassY.current) * (1 - Math.exp(-Math.min(d, 1 / 30) / 0.35)); s.position.y = TOP + 0.62 + (1 - glassY.current) * 0.5 })
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.5} metal={0.1} /></mesh>
    <mesh geometry={top} receiveShadow><meshPhysicalMaterial color="#3b3f42" roughness={0.55} clearcoat={0.3} /></mesh>
    <mesh position={[cx, TOP + H.h - 0.02, (z0 + z1) / 2]} rotation-x={Math.PI / 2}><planeGeometry args={[H.w - 0.3, 0.2]} /><meshBasicMaterial color="#fff6e6" toneMapped={false} /></mesh>
    <group ref={sashRef} position={[cx, TOP + 1.1, z1]}>
      <mesh renderOrder={11}><boxGeometry args={[H.w - 0.12, 0.62, 0.012]} /><meshPhysicalMaterial color="#d9e6e8" transparent opacity={0.12} roughness={0.03} clearcoat={1} envMapIntensity={1.4} depthWrite={false} /></mesh>
      <mesh position-y={-0.31}><boxGeometry args={[H.w - 0.1, 0.05, 0.04]} /><Metal kind="aluminum" grain="brushed" /></mesh>
      <mesh position-y={0.31}><boxGeometry args={[H.w - 0.1, 0.03, 0.03]} /><Metal kind="aluminum" grain="brushed" /></mesh>
      <mesh position={[0, -0.31, 0.04]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.012, 0.012, H.w * 0.5, 12]} /><Metal kind="chrome" /></mesh>
    </group>
  </group>
}

/** 漂白台边的窗：铝框、两扇玻璃，窗外是亮的天光；sun 时从窗外斜照进一束阳光 */
function Window({ sun }: { sun: boolean }) {
  const W = WIN, z = HALL.z0 + 0.02
  // 窗外：上面是亮的天，下面远处一排厂房和储罐的剪影
  const view = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 360; const g = c.getContext('2d')!
    const q = g.createLinearGradient(0, 0, 0, 360); q.addColorStop(0, '#9fc4e6'); q.addColorStop(0.7, '#e2eef6'); q.addColorStop(1, '#f2ede2'); g.fillStyle = q; g.fillRect(0, 0, 256, 360)
    g.fillStyle = '#b9c2c6'; g.fillRect(0, 290, 256, 70); g.fillStyle = '#a3adb2'; for (const [x, w, h] of [[10, 70, 40], [95, 50, 60], [160, 90, 34]]) g.fillRect(x, 300 - h, w, h + 60)
    g.fillStyle = '#c9cdcf'; g.beginPath(); g.arc(130, 255, 20, Math.PI, 0); g.fill(); g.fillRect(110, 255, 40, 40)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
  }, [])
  const aim = useMemo(() => { const o = new THREE.Object3D(); o.position.set(ST.bleach - 0.1, TOP + 0.1, BZ + 0.05); o.updateMatrixWorld(); return o }, [])
  const light = useRef<THREE.SpotLight>(null)
  useFrame((_, d) => { const l = light.current; if (l) l.intensity += ((sun ? 30 : 0) - l.intensity) * (1 - Math.exp(-Math.min(d, 1 / 30) / 0.4)) })
  return <group>
    <mesh position={[W.x, (W.y0 + W.y1) / 2, z]}><planeGeometry args={[W.w, W.y1 - W.y0]} /><meshBasicMaterial map={view} toneMapped={false} /></mesh>
    {[[W.x, W.y0, W.w + 0.08, 0.06], [W.x, W.y1, W.w + 0.08, 0.06], [W.x, (W.y0 + W.y1) / 2, W.w, 0.04]].map(([x, y, w, h], i) => <mesh key={i} position={[x, y, z + 0.03]} castShadow><boxGeometry args={[w, h, 0.07]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
    {[-1, 0, 1].map(s => <mesh key={s} position={[W.x + s * W.w / 2, (W.y0 + W.y1) / 2, z + 0.03]} castShadow><boxGeometry args={[0.05, W.y1 - W.y0, 0.07]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
    <mesh position={[W.x, W.y0 - 0.04, z + 0.12]} castShadow receiveShadow><boxGeometry args={[W.w + 0.2, 0.04, 0.22]} /><meshStandardMaterial color="#e6e3da" roughness={0.6} /></mesh>
    <primitive object={aim} />
    <spotLight ref={light} target={aim} position={[W.x - 0.9, W.y1 + 1.2, HALL.z0 - 2.4]} angle={0.32} penumbra={0.6} intensity={0} distance={12} decay={1.2} color="#ffe2b0" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0003} />
  </group>
}

/** 化验楼 */
export function Hall({ sash = 0, sun = false }: { sash?: number; sun?: boolean }) {
  const H = HALL
  const tex = useMemo(() => ({ tile: rep(tileTex(), 1, 1), bench: rep(benchTex(), 3, 3), splash: rep(tileTex(), (HALL.x1 - HALL.x0 - 1) / 0.3, 1.0 / 0.3), wall: rep(wallTex(), 1, 1), name: makeSign(['化验楼'], '#2b5f86', '#ffffff', 768, 128), rules: makeSign(['有毒气体在通风橱里操作'], '#b5372b', '#ffffff', 768, 96) }), [])
  const geo = useMemo(() => ({
    hall: mergeParts(hallParts()), bottles: bottles(), outside: mergeParts(buildingParts()),
    floor: slab(H.x0, H.x1, 0, 0.05, H.z0, H.z1, 1.2),
    back: [slab(H.x0, WIN.x - WIN.w / 2, 0, H.h, H.z0 - 0.3, H.z0, 2), slab(WIN.x + WIN.w / 2, H.x1, 0, H.h, H.z0 - 0.3, H.z0, 2), slab(WIN.x - WIN.w / 2, WIN.x + WIN.w / 2, 0, WIN.y0, H.z0 - 0.3, H.z0, 2), slab(WIN.x - WIN.w / 2, WIN.x + WIN.w / 2, WIN.y1, H.h, H.z0 - 0.3, H.z0, 2)],
    ends: [slab(H.x0 - 0.3, H.x0, 0, H.h, H.z0, H.z1, 2), slab(H.x1, H.x1 + 0.3, 0, H.h, H.z0, H.z1, 2)],
    ceil: slab(H.x0, H.x1, H.h - 0.05, H.h, H.z0, H.z1, 2),
    top: [slab(H.x0 + 0.5, HOOD.x - HOOD.w / 2, TOP - 0.04, TOP, BENCH.z0, BENCH.z1, 1), slab(HOOD.x + HOOD.w / 2, H.x1 - 0.5, TOP - 0.04, TOP, BENCH.z0, BENCH.z1, 1)],
  }), [H])
  const tap = useMemo(() => { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.32, 0), new THREE.Vector3(0, 0.4, 0.08), new THREE.Vector3(0, 0.34, 0.2)]); return new THREE.TubeGeometry(c, 24, 0.011, 12) }, [])
  return <group>
    <mesh geometry={geo.floor} receiveShadow><meshStandardMaterial map={tex.tile} roughness={0.35} /></mesh>
    {geo.back.map((g, i) => <mesh key={i} geometry={g} receiveShadow><meshStandardMaterial map={tex.wall} roughness={0.9} /></mesh>)}
    {geo.ends.map((g, i) => <mesh key={i} geometry={g} receiveShadow castShadow><meshStandardMaterial map={tex.wall} roughness={0.9} /></mesh>)}
    <mesh geometry={geo.ceil}><meshStandardMaterial color="#dadad5" roughness={0.9} /></mesh>
    {Array.from({ length: 6 }, (_, i) => H.x0 + 3.5 + i * 7.3).flatMap(cx => [-6.5, -2].map(cz => <mesh key={`${cx}${cz}`} position={[cx, H.h - 0.06, cz]} rotation-x={Math.PI / 2}><planeGeometry args={[1.2, 0.6]} /><meshBasicMaterial color="#fff8ea" toneMapped={false} /></mesh>))}
    {[[H.x0 + 0.5, HOOD.x - HOOD.w / 2], [HOOD.x + HOOD.w / 2, WIN.x - WIN.w / 2 - 0.1], [WIN.x + WIN.w / 2 + 0.1, H.x1 - 0.5]].map(([a, b], i) => <mesh key={i} position={[(a + b) / 2, TOP + 0.3, H.z0 + 0.075]} receiveShadow><planeGeometry args={[b - a, 0.6]} /><meshPhysicalMaterial map={tex.splash} roughness={0.25} clearcoat={0.5} /></mesh>)}
    <mesh geometry={geo.hall} castShadow receiveShadow><Painted rough={0.6} metal={0.1} /></mesh>
    {geo.top.map((g, i) => <mesh key={i} geometry={g} castShadow receiveShadow><meshPhysicalMaterial map={tex.bench} roughness={0.42} clearcoat={0.55} clearcoatRoughness={0.3} /></mesh>)}
    <mesh geometry={geo.bottles} castShadow><meshPhysicalMaterial vertexColors roughness={0.15} clearcoat={1} transparent opacity={0.9} /></mesh>
    {/* 水槽的鹅颈龙头 */}
    <group position={[ST.sink + 0.62, TOP, BENCH.z0 + 0.1]}>
      <mesh geometry={tap} castShadow><Metal kind="chrome" rough={0.1} /></mesh>
      <RoundedBox args={[0.05, 0.03, 0.05]} radius={0.01} position-y={0.015}><Metal kind="chrome" rough={0.1} /></RoundedBox>
    </group>
    <Hood sash={sash} />
    <Window sun={sun} />
    <mesh position={[HOOD.x + HOOD.w / 2 + 0.75, TOP + 1.75, H.z0 + 0.03]}><planeGeometry args={[1.0, 0.13]} /><meshStandardMaterial map={tex.rules} roughness={0.7} /></mesh>
    <mesh position={[(H.x0 + H.x1) / 2, H.h + 2.3, H.z1 + 0.68]}><planeGeometry args={[9, 1.5]} /><meshStandardMaterial map={tex.name} roughness={0.6} /></mesh>
    <mesh geometry={geo.outside} castShadow receiveShadow><Painted rough={0.85} metal={0} /></mesh>
  </group>
}
