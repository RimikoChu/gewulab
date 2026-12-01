// 工地：东门外一栋砖混小楼（x 4 ~ 12，z −6 ~ 6），二层楼板顶面离地 3.5 m，上面正在装轻钢屋架。
// 五榀三角形屋架（z = 6、3、0、−3、−6），中间那一榀只立了中柱（第 5 课扶正它）。檩条是 C 形钢，屋面板只铺了东坡的北半边。
// 南山墙没砌，从南边能直接看到三角形的屋架断面；北山墙已经砌好。北、东两面搭着脚手架和安全网。
// 周围：汽车吊、砂石堆、钢筋堆、工棚、围挡，远处是街道、楼房和树。
import { memo, useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { makeGround, Metal, useConcrete } from '@/lab-kit'
import { cPurlin, Tube } from './gear'
import { TruckCrane } from './crane'
import { makeBrick, makeRibs, makeSand, makeSign, rng } from './mats'
import { SLAB as S } from './spots'
import type { V3 } from './physics'

/** 屋架所在的五个位置（z） */
export const TRUSS_Z = [6, 3, 0, -3, -6]
/** 屋面上一点的高度：x 是东西位置 */
export const roofY = (x: number) => S + (x <= 8 ? 0.75 * (x - 4) : 0.75 * (12 - x))
/** 已经装好的檩条：西坡三道、东坡三道；第 4 课吊的是西坡第二道（x = 6） */
export const PURLINS_X = [4.4, 6, 7.6, 8.4, 10, 11.6]
const STEEL = '#8a969f'

/** 一榀屋架：下弦、两根上弦、中柱、两根斜腹杆，节点上一块节点板 */
function Truss({ z, bare = false }: { z: number; bare?: boolean }) {
  const y0 = S + 0.04
  if (bare) return <Tube a={[4, y0, z]} b={[12, y0, z]} s={0.09} color={STEEL} />
  return <group>
    <Tube a={[4, y0, z]} b={[12, y0, z]} s={0.09} color={STEEL} />
    <Tube a={[4, y0, z]} b={[8, S + 3, z]} s={0.09} color={STEEL} />
    <Tube a={[8, S + 3, z]} b={[12, y0, z]} s={0.09} color={STEEL} />
    <Tube a={[8, y0, z]} b={[8, S + 3, z]} s={0.08} color={STEEL} />
    <Tube a={[8, y0, z]} b={[6, S + 1.5, z]} s={0.06} color={STEEL} />
    <Tube a={[8, y0, z]} b={[10, S + 1.5, z]} s={0.06} color={STEEL} />
    {([[8, S + 2.92], [8, S + 0.12], [6, S + 1.5], [10, S + 1.5], [4.2, S + 0.12], [11.8, S + 0.12]] as [number, number][]).map(([x, y], i) => <mesh key={i} position={[x, y, z + 0.05]} castShadow><boxGeometry args={[0.32, 0.26, 0.012]} /><Metal kind="zinc" rough={0.5} /></mesh>)}
  </group>
}

/** 檩条：沿 z 方向的一根 C 形钢，顺着屋面坡度躺在檩托上。x 是它在哪一道，z0、z1 是两端 */
export function PurlinBar({ x, y, z0 = -6.2, z1 = 6.2, tilt, color }: { x: number; y?: number; z0?: number; z1?: number; tilt?: number; color?: string }) {
  const geo = useMemo(() => cPurlin(Math.abs(z1 - z0)), [z0, z1])
  const a = tilt ?? (x <= 8 ? Math.atan(0.75) : -Math.atan(0.75))
  return <mesh geometry={geo} position={[x, y ?? roofY(x) + 0.13, (z0 + z1) / 2]} rotation-z={a} castShadow receiveShadow>
    {color ? <meshStandardMaterial color={color} metalness={0.4} roughness={0.5} /> : <Metal kind="zinc" grain="brushed" rough={0.45} />}
  </mesh>
}

/** 砖墙上的一扇窗：深色玻璃、白色窗框 */
function Window({ at, w, h, ry = 0 }: { at: V3; w: number; h: number; ry?: number }) {
  return <group position={at} rotation-y={ry}>
    <mesh position={[0, 0, -0.01]}><boxGeometry args={[w + 0.12, h + 0.12, 0.04]} /><meshStandardMaterial color="#f0efea" roughness={0.6} /></mesh>
    <mesh position={[0, 0, 0.012]}><planeGeometry args={[w, h]} /><meshStandardMaterial color="#38505e" roughness={0.08} metalness={0.4} /></mesh>
    <mesh position={[0, 0, 0.02]}><boxGeometry args={[0.05, h, 0.03]} /><meshStandardMaterial color="#f0efea" roughness={0.6} /></mesh>
    <mesh position={[0, -h / 2 - 0.08, 0.06]}><boxGeometry args={[w + 0.24, 0.06, 0.14]} /><meshStandardMaterial color="#a9a69e" roughness={0.85} /></mesh>
  </group>
}

/** 小楼本身：一层砖墙、圈梁和楼板、北山墙 */
function House() {
  const [cd, cn, cr] = useConcrete(4, 6)
  const brick = (w: number, h: number) => { const t = makeBrick().clone(); t.repeat.set(w / 1.0, h / 0.9); t.needsUpdate = true; return t }
  const bS = useMemo(() => brick(8, 3.2), []), bW = useMemo(() => brick(12, 3.2), []), bG = useMemo(() => brick(8, 3), [])   // eslint-disable-line react-hooks/exhaustive-deps
  const gable = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(-4, 0); s.lineTo(4, 0); s.lineTo(0, 3); s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false })
    const p = g.attributes.position, uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 4) / 8, p.getY(i) / 3)
    return g
  }, [])
  return <group>
    <mesh position={[8, 1.6, 5.88]} castShadow receiveShadow><boxGeometry args={[8, 3.2, 0.24]} /><meshStandardMaterial map={bS} roughness={0.9} /></mesh>
    <mesh position={[8, 1.6, -5.88]} castShadow receiveShadow><boxGeometry args={[8, 3.2, 0.24]} /><meshStandardMaterial map={bS} roughness={0.9} /></mesh>
    <mesh position={[4.12, 1.6, 0]} castShadow receiveShadow><boxGeometry args={[0.24, 3.2, 12]} /><meshStandardMaterial map={bW} roughness={0.9} /></mesh>
    <mesh position={[11.88, 1.6, 0]} castShadow receiveShadow><boxGeometry args={[0.24, 3.2, 12]} /><meshStandardMaterial map={bW} roughness={0.9} /></mesh>
    {/* 圈梁和楼板 */}
    <mesh position={[8, 3.35, 0]} castShadow receiveShadow><boxGeometry args={[8.16, 0.3, 12.16]} /><meshStandardMaterial map={cd} normalMap={cn} roughnessMap={cr} color="#b8b5ad" /></mesh>
    {/* 北山墙 */}
    <mesh geometry={gable} position={[8, S, -6.12]} castShadow receiveShadow><meshStandardMaterial map={bG} roughness={0.9} /></mesh>
    {/* 门窗 */}
    <Window at={[6, 1.7, 6.02]} w={1.5} h={1.4} />
    <Window at={[10.4, 1.7, 6.02]} w={1.5} h={1.4} />
    <group position={[8.3, 1.05, 6.02]}>
      <mesh><boxGeometry args={[1.1, 2.1, 0.04]} /><meshStandardMaterial color="#5c3d2a" roughness={0.6} /></mesh>
      <mesh position={[0, 0, -0.01]}><boxGeometry args={[1.24, 2.2, 0.03]} /><meshStandardMaterial color="#f0efea" roughness={0.6} /></mesh>
    </group>
    {[-3.5, 0.5, 4].map(z => <Window key={z} at={[3.98, 1.7, z]} w={1.5} h={1.4} ry={-Math.PI / 2} />)}
    {[-3.5, 0.5, 4].map(z => <Window key={z} at={[12.02, 1.7, z]} w={1.5} h={1.4} ry={Math.PI / 2} />)}
    {/* 楼板上南北向的一道钢梁：和中间那榀的下弦十字相交，交点就是中柱的柱脚 */}
    <Tube a={[8, S + 0.045, -6]} b={[8, S + 0.045, 6]} s={0.09} color={STEEL} />
  </group>
}

/** 屋面板：东坡北半边的压型钢板 */
function Sheets() {
  const ribs = useMemo(() => { const t = makeRibs().clone(); t.repeat.set(20, 1); t.needsUpdate = true; return t }, [])
  const L = 5.0, a = Math.atan(0.75)
  return <group position={[10, S + 1.5 + 0.26, -3]} rotation-z={-a}>
    <mesh rotation-x={-Math.PI / 2} castShadow receiveShadow><planeGeometry args={[L + 0.3, 6.2]} /><meshStandardMaterial color="#6f8796" metalness={0.5} roughness={0.42} normalMap={ribs} side={THREE.DoubleSide} /></mesh>
  </group>
}

/** 脚手架：北面（z = −7.1）和东面（x = 13.1），立杆、横杆、斜撑、脚手板，外面挂绿色安全网 */
function Scaffold() {
  const g = useMemo(() => {
    const L: THREE.BufferGeometry[] = [], r = 0.024
    const tube = (a: V3, b: V3) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), c = new THREE.CylinderGeometry(r, r, d.length(), 8); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); c.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); L.push(c) }
    const run = (p0: V3, p1: V3, inward: V3) => {
      const n = Math.round(Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) / 1.5)
      for (let i = 0; i <= n; i++) {
        const x = p0[0] + (p1[0] - p0[0]) * i / n, z = p0[2] + (p1[2] - p0[2]) * i / n
        for (const k of [0, 1]) tube([x + inward[0] * k, 0, z + inward[2] * k], [x + inward[0] * k, 8, z + inward[2] * k])
        for (let y = 0.3; y < 8; y += 1.8) tube([x, y, z], [x + inward[0], y, z + inward[2]])
        if (i < n) { const x2 = p0[0] + (p1[0] - p0[0]) * (i + 1) / n, z2 = p0[2] + (p1[2] - p0[2]) * (i + 1) / n; if (i % 2 === 0) tube([x, 0.2, z], [x2, 3.8, z2]) }
      }
      for (let y = 0.3; y < 8; y += 1.8) for (const k of [0, 1]) tube([p0[0] + inward[0] * k, y, p0[2] + inward[2] * k], [p1[0] + inward[0] * k, y, p1[2] + inward[2] * k])
    }
    run([3, 0, -7.5], [13.5, 0, -7.5], [0, 0, 0.9])
    run([13.5, 0, -7.5], [13.5, 0, 6.5], [-0.9, 0, 0])
    return mergeGeometries(L)
  }, [])
  return <group>
    <mesh geometry={g} castShadow><Metal kind="zinc" rough={0.5} /></mesh>
    {/* 脚手板 */}
    {[1.92, 3.72].map(y => <group key={y}>
      <mesh position={[8.25, y + 0.03, -7.05]} castShadow receiveShadow><boxGeometry args={[10.5, 0.05, 0.8]} /><meshStandardMaterial color="#9c7a4c" roughness={0.9} /></mesh>
      <mesh position={[13.05, y + 0.03, -0.5]} castShadow receiveShadow><boxGeometry args={[0.8, 0.05, 14]} /><meshStandardMaterial color="#9c7a4c" roughness={0.9} /></mesh>
    </group>)}
    <mesh position={[8.25, 4, -7.56]}><planeGeometry args={[10.6, 8]} /><meshStandardMaterial color="#2f7a43" roughness={0.9} transparent opacity={0.72} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    <mesh position={[13.56, 4, -0.5]} rotation-y={Math.PI / 2}><planeGeometry args={[14, 8]} /><meshStandardMaterial color="#2f7a43" roughness={0.9} transparent opacity={0.72} side={THREE.DoubleSide} depthWrite={false} /></mesh>
  </group>
}

/** 砂石堆：锥形，坡脚不规则，顶上略圆；按极坐标网格生成。R 坡脚半径，H 高 */
function pile(R: number, H: number, seed: number) {
  const r = rng(seed), ph = [r() * 6.28, r() * 6.28, r() * 6.28], nA = 64, nR = 14, pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (let j = 0; j <= nR; j++) for (let i = 0; i <= nA; i++) {
    const a = i / nA * Math.PI * 2, t = j / nR
    const edge = 1 + 0.13 * Math.sin(3 * a + ph[0]) + 0.07 * Math.sin(5 * a + ph[1]) + 0.04 * Math.sin(11 * a + ph[2])
    const rr = R * edge * t, y = H * (1 - Math.pow(t, 1.15)) * (0.92 + 0.08 * Math.cos(t * 3)) + (t > 0.97 ? -0.02 : 0) + 0.03 * Math.sin(a * 17 + t * 9) * t
    pos.push(rr * Math.cos(a), Math.max(0, y), rr * Math.sin(a)); uv.push(rr * Math.cos(a) / 1.5, rr * Math.sin(a) / 1.5)
  }
  for (let j = 0; j < nR; j++) for (let i = 0; i < nA; i++) { const a = j * (nA + 1) + i, b = a + nA + 1; idx.push(a, a + 1, b, b, a + 1, b + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals()
  return g
}

/** 远处的住宅楼：同一种浅米色，朝工地的一面开窗洞、挑出阳台；合成三个模型（墙、玻璃、阳台） */
function buildings() {
  const wall: THREE.BufferGeometry[] = [], glass: THREE.BufferGeometry[] = [], trim: THREE.BufferGeometry[] = []
  const box = (list: THREE.BufferGeometry[], w: number, h: number, d: number, x: number, y: number, z: number, ry: number, cx: number, cz: number) => {
    const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); g.rotateY(ry); g.translate(cx, 0, cz); g.deleteAttribute('uv'); list.push(g)
  }
  // [中心 x, 中心 z, 宽, 层数, 进深]；正面朝向工地中心
  const list: [number, number, number, number, number][] = [[-30, -78, 24, 8, 12], [4, -82, 30, 11, 13], [40, -76, 24, 9, 12], [80, -30, 26, 10, 12], [82, 14, 24, 7, 12], [-36, 82, 26, 8, 12], [10, 86, 30, 10, 13], [48, 80, 22, 9, 12]]
  for (const [cx, cz, w, n, d] of list) {
    const ry = Math.atan2(8 - cx, 0 - cz), H = n * 3
    box(wall, w, H, d, 0, H / 2, 0, ry, cx, cz)
    box(trim, w + 0.6, 0.5, d + 0.6, 0, H + 0.25, 0, ry, cx, cz)
    for (let f = 0; f < n; f++) for (let k = 0; k < Math.floor(w / 4); k++) {
      const x = -w / 2 + 2 + k * 4, y = f * 3 + 1.6
      box(glass, 1.6, 1.5, 0.1, x, y, d / 2 + 0.02, ry, cx, cz)
      if (f > 0 && k % 2 === 0) { box(trim, 3.0, 0.15, 1.1, x + 0.8, y - 0.95, d / 2 + 0.55, ry, cx, cz); box(trim, 3.0, 0.9, 0.06, x + 0.8, y - 0.45, d / 2 + 1.08, ry, cx, cz) }
    }
  }
  return { wall: mergeGeometries(wall), glass: mergeGeometries(glass), trim: mergeGeometries(trim) }
}

/** 远处：围挡、工棚、砂石堆、钢筋堆、街对面的楼和行道树 */
function Around() {
  const sand = useMemo(() => { const t = makeSand().clone(); t.repeat.set(4, 4); t.needsUpdate = true; return t }, [])
  const gravel = useMemo(() => { const t = makeGround('#8f8b84', '70,68,64', '170,166,158', 13); t.repeat.set(3, 3); return t }, [])
  const piles = useMemo(() => ({ sand: pile(2.6, 1.5, 3), gravel: pile(2.0, 1.15, 7) }), [])
  const sign = makeSign('文明施工  安全第一', 1024, 128, '#1f5f9a', '#ffffff', 0.46)
  const fence = useMemo(() => {
    const L: THREE.BufferGeometry[] = []
    const wall = (x0: number, z0: number, x1: number, z1: number) => { const l = Math.hypot(x1 - x0, z1 - z0), g = new THREE.BoxGeometry(l, 2.2, 0.06); g.rotateY(-Math.atan2(z1 - z0, x1 - x0)); g.translate((x0 + x1) / 2, 1.1, (z0 + z1) / 2); L.push(g) }
    wall(-4, -15, 26, -15); wall(26, -15, 26, 20); wall(26, 20, 8, 20); wall(-1, 20, -4, 20)
    return mergeGeometries(L)
  }, [])
  const rebar = useMemo(() => {
    const L: THREE.BufferGeometry[] = [], r = rng(9)
    for (let i = 0; i < 60; i++) { const g = new THREE.CylinderGeometry(0.014, 0.014, 9, 6); g.rotateX(Math.PI / 2); g.translate(16 + (i % 15) * 0.05 + r() * 0.02, 0.32 + Math.floor(i / 15) * 0.03, -10); L.push(g) }
    return mergeGeometries(L)
  }, [])
  const trees = useMemo(() => {
    const crowns: THREE.BufferGeometry[] = [], trunks: THREE.BufferGeometry[] = [], r = rng(21)
    const spots: [number, number][] = []
    for (let x = -40; x <= 50; x += 7.5) spots.push([x + r() * 2, 47 + r() * 1.5])
    for (let z = -36; z <= 40; z += 7.5) spots.push([42 + r() * 1.5, z])
    for (const [x, z] of spots) {
      const h = 4.5 + r() * 2
      const t = new THREE.CylinderGeometry(0.12, 0.2, h * 0.55, 8); t.translate(x, h * 0.27, z); t.deleteAttribute('uv'); trunks.push(t)
      for (let k = 0; k < 6; k++) {
        const c = mergeVertices(new THREE.IcosahedronGeometry(1.0 + r() * 0.8, 3)), p = c.attributes.position
        for (let i = 0; i < p.count; i++) { const f = 1 + 0.12 * Math.sin(p.getX(i) * 9 + k) * Math.sin(p.getY(i) * 8) + 0.07 * Math.sin(p.getZ(i) * 13 + k); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.85, p.getZ(i) * f) }
        c.computeVertexNormals(); c.deleteAttribute('uv')
        const a = r() * 6.28, d = r() * 1.2
        c.translate(x + Math.cos(a) * d, h * 0.62 + r() * 1.6, z + Math.sin(a) * d); crowns.push(c)
      }
    }
    return { crowns: mergeGeometries(crowns), trunks: mergeGeometries(trunks) }
  }, [])
  const town = useMemo(() => buildings(), [])
  return <group>
    <mesh geometry={fence} castShadow receiveShadow><meshStandardMaterial color="#e9ecef" roughness={0.6} /></mesh>
    <mesh position={[11, 1.6, -14.96]}><planeGeometry args={[9, 1.1]} /><meshStandardMaterial map={sign} roughness={0.6} /></mesh>
    {/* 砂石堆 */}
    <mesh geometry={piles.sand} position={[17.5, 0, 9]} castShadow receiveShadow><meshStandardMaterial map={sand} color="#cdb487" roughness={1} /></mesh>
    <mesh geometry={piles.gravel} position={[21.5, 0, 5.5]} castShadow receiveShadow><meshStandardMaterial map={gravel} color="#a8a49c" roughness={1} /></mesh>
    {/* 钢筋堆：垫木上一捆捆的钢筋 */}
    {[-13.5, -10, -6.5].map(z => <mesh key={z} position={[16.4, 0.15, z]} castShadow><boxGeometry args={[1.2, 0.2, 0.2]} /><meshStandardMaterial color="#6b5236" roughness={0.9} /></mesh>)}
    <mesh geometry={rebar} castShadow><meshStandardMaterial color="#6e4a36" metalness={0.5} roughness={0.7} /></mesh>
    {/* 工棚：两层集装箱板房 */}
    {[0, 2.6].map(y => <group key={y} position={[21, y, -10]}>
      <RoundedBox args={[6, 2.6, 2.4]} radius={0.04} position={[0, 1.3, 0]} castShadow receiveShadow><meshStandardMaterial color="#3e6fa8" roughness={0.6} /></RoundedBox>
      {[-1.6, 0, 1.6].map(x => <mesh key={x} position={[x, 1.5, 1.21]}><planeGeometry args={[0.9, 0.9]} /><meshStandardMaterial color="#2c3e4c" roughness={0.1} metalness={0.4} /></mesh>)}
    </group>)}
    {/* 远处的楼 */}
    <mesh geometry={town.wall} receiveShadow><meshStandardMaterial color="#d8d0c2" roughness={0.9} /></mesh>
    <mesh geometry={town.glass}><meshStandardMaterial color="#3d4c57" roughness={0.15} metalness={0.4} /></mesh>
    <mesh geometry={town.trim}><meshStandardMaterial color="#efece6" roughness={0.8} /></mesh>
    <mesh geometry={trees.trunks} castShadow><meshStandardMaterial color="#5a4636" roughness={0.9} /></mesh>
    <mesh geometry={trees.crowns} castShadow receiveShadow><meshStandardMaterial color="#4f7040" roughness={0.9} /></mesh>
    {/* 街道 */}
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 43]} receiveShadow><planeGeometry args={[200, 7]} /><meshStandardMaterial color="#4a4d50" roughness={0.9} /></mesh>
  </group>
}

/** 汽车吊：黄色车身、驾驶室、四条支腿撑开，转台上的伸缩吊臂伸到屋架上空。tip 是吊臂端头 */
export const CRANE_TIP: V3 = [6, 11.2, 0]
/** 吊臂收起来时的端头：顺着车身往北平放 */
export const CRANE_REST: V3 = [0.4, 3.6, -6.6]
/** parked：吊完檩条以后开到场地西北角停着，吊臂收起来 */
export function Crane({ tip = CRANE_TIP, parked = false }: { tip?: V3; parked?: boolean }) {
  return <TruckCrane tip={tip} parked={parked} />
}

/** 吊钩和吊索：从吊臂端头垂下钢丝绳，吊钩下两根吊索拴在檩条的两个吊点 a、b 上 */
export function Hook({ a, b, tip = CRANE_TIP }: { a: V3; b: V3; tip?: V3 }) {
  const hy = Math.max(a[1], b[1]) + 2.6, hx = (a[0] + b[0]) / 2, hz = (a[2] + b[2]) / 2
  return <group>
    <Tube a={tip} b={[hx - 0.05, hy + 0.45, hz]} s={0.022} color="#30353a" />
    <Tube a={[tip[0] + 0.1, tip[1], tip[2]]} b={[hx + 0.05, hy + 0.45, hz]} s={0.022} color="#30353a" />
    <group position={[hx, hy, hz]}>
      {/* 吊钩滑轮组：两块侧板夹一只滑轮，下面是旋转的钩子 */}
      {[-0.11, 0.11].map(z => <RoundedBox key={z} args={[0.42, 0.5, 0.05]} radius={0.02} position={[0, 0.25, z]} castShadow><meshStandardMaterial color="#e3b21c" roughness={0.45} /></RoundedBox>)}
      <mesh position={[0, 0.3, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.17, 0.17, 0.12, 24]} /><Metal kind="steel" grain="turned" /></mesh>
      <mesh position={[0, -0.03, 0]}><cylinderGeometry args={[0.05, 0.06, 0.12, 12]} /><Metal kind="steel" /></mesh>
      <mesh position={[0.05, -0.2, 0]}><torusGeometry args={[0.1, 0.035, 10, 24, Math.PI * 1.55]} /><Metal kind="steel" rough={0.4} /></mesh>
    </group>
    <Tube a={[hx, hy - 0.15, hz]} b={a} s={0.02} color="#d8862c" metal={0.1} rough={0.8} />
    <Tube a={[hx, hy - 0.15, hz]} b={b} s={0.02} color="#d8862c" metal={0.1} rough={0.8} />
  </group>
}

/** 中柱：方钢管，柱脚一块带四颗螺栓的底板。tilt 是歪了多少度，az 是往哪个方向歪（从正东起，往北为正） */
export function KingPost({ tilt = 0, az = 0, color }: { tilt?: number; az?: number; color?: string }) {
  const t = tilt * Math.PI / 180, a = az * Math.PI / 180
  const top: V3 = [8 + 3 * Math.sin(t) * Math.cos(a), S + 3 * Math.cos(t), -3 * Math.sin(t) * Math.sin(a)]
  return <group>
    <mesh position={[8, S + 0.1, 0]} castShadow receiveShadow><boxGeometry args={[0.36, 0.02, 0.36]} /><Metal kind="steel" grain="cast" rough={0.5} /></mesh>
    {[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]) => <mesh key={`${x}${z}`} position={[8 + x * 0.13, S + 0.125, z * 0.13]} castShadow><cylinderGeometry args={[0.018, 0.018, 0.03, 6]} /><Metal kind="zinc" /></mesh>)}
    <Tube a={[8, S + 0.1, 0]} b={top} s={0.16} color={color ?? '#b9c2c9'} />
  </group>
}

/** 整个工地的静态部分 */
export const Site = memo(function Site() {
  const dirt = useMemo(() => { const t = makeGround('#8a7b66', '110,96,78', '150,138,118', 5); t.repeat.set(30, 30); return t }, [])
  return <group>
    <mesh rotation-x={-Math.PI / 2} position={[20, 0, 0]} receiveShadow><planeGeometry args={[260, 200]} /><meshStandardMaterial map={dirt} roughness={0.98} /></mesh>
    <House />
    {TRUSS_Z.map(z => <Truss key={z} z={z} bare={z === 0} />)}
    <Tube a={[8, S + 3.09, -6.2]} b={[8, S + 3.09, 6.2]} s={0.12} color={STEEL} />
    {PURLINS_X.filter(x => x !== 6).map(x => <PurlinBar key={x} x={x} />)}
    {/* 檩托：每榀上弦上一块小角钢 */}
    {TRUSS_Z.filter(z => z !== 0).map(z => PURLINS_X.map(x => <mesh key={`${x}${z}`} position={[x, roofY(x) + 0.08, z]} rotation-z={x <= 8 ? Math.atan(0.75) : -Math.atan(0.75)}><boxGeometry args={[0.1, 0.1, 0.1]} /><Metal kind="zinc" rough={0.5} /></mesh>))}
    <Sheets />
    <Scaffold />
    <Around />
  </group>
})
