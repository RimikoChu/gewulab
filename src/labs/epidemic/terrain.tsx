// 地形和远景：河南岸的城区地面、石砌河堤和河水、北岸的小山（山上是树林）、四周的远山、阔叶树。
// 地形网格分段生成（useJob），进页面不卡。
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useRipple } from '@/lab-kit'
import { RIVER, ground, CDC, OVERLOOK } from './layout'
import { Batch, Kit, canvasTex, lerp, rng, sstep, tube, useJob, type V3 } from './parts'

/** 草皮贴图：灰底上几千道短短的草叶笔触，乘上地面的顶点色 */
function makeTurf() {
  return canvasTex(512, 512, g => {
    const r = rng(13); g.fillStyle = '#bdbdb4'; g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 9000; i++) {
      const x = r() * 512, y = r() * 512, a = -Math.PI / 2 + (r() - 0.5) * 1.4, L = 5 + r() * 14, v = r()
      g.strokeStyle = v < 0.45 ? `rgba(40,48,30,${0.25 + r() * 0.3})` : v < 0.85 ? `rgba(225,230,200,${0.2 + r() * 0.3})` : `rgba(255,240,180,${0.3 + r() * 0.3})`
      g.lineWidth = 0.8 + r() * 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke()
    }
  })
}
const n2 = (x: number, z: number) => Math.sin(x * 0.043 + Math.sin(z * 0.031) * 2) * Math.cos(z * 0.052 - x * 0.012) * 0.6 + Math.sin(x * 0.11 + z * 0.09) * 0.25
export function inForest(x: number, z: number) {
  const ov = Math.hypot(x - OVERLOOK.x, z - OVERLOOK.z) > 34 && !(Math.abs(x - OVERLOOK.x + 14) < 26 && z < OVERLOOK.z && z > OVERLOOK.z - 60)   // 观景台和它背后的机位
  const cdc = Math.hypot(x - CDC.x, z - CDC.z) > 40 && !(Math.abs(x - CDC.x) < 30 && z < CDC.z && z > CDC.z - 75)
  return z < RIVER.north - 10 && cdc && ov && n2(x, z) > -0.6
}

export function Terrain() {
  const geo = useJob('terrain', function* () {
    const S = 1400, N = 300, g = new THREE.PlaneGeometry(S, S, N, N); g.rotateX(-Math.PI / 2)
    const p = g.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color()
    const green = new THREE.Color('#5d7a35'), dry = new THREE.Color('#8a8650'), lush = new THREE.Color('#40602a'), floor = new THREE.Color('#3c4c26'), mud = new THREE.Color('#6a5e48'), rock = new THREE.Color('#7b766a')
    for (let i = 0; i < p.count; i++) {
      // 网格中间密、外面疏
      let x = p.getX(i), z = p.getZ(i); const rr = Math.hypot(x, z) / (S / 2), k = rr < 1e-6 ? 1 : Math.pow(rr, 1.7) / rr; x *= k; z *= k
      x += 10; z -= 20
      const h = ground(x, z); p.setXYZ(i, x, h, z)
      const n = n2(x, z)
      col.copy(green).lerp(dry, Math.max(0, Math.min(1, 0.3 + n))).lerp(lush, Math.max(0, -n * 0.7))
      if (inForest(x, z)) col.lerp(floor, 0.6)
      if (h < -1) col.copy(mud)
      if (h > 38) col.lerp(rock, Math.min(0.5, (h - 38) / 10))
      c.set([col.r, col.g, col.b], i * 3)
      if (i % 5000 === 0) yield
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); yield; g.computeVertexNormals()
    return g
  }, 1)
  const tex = useMemo(() => { const t = makeTurf(); t.repeat.set(700, 700); return t }, [])
  if (!geo) return null
  return <mesh geometry={geo} receiveShadow><meshStandardMaterial vertexColors map={tex} roughness={0.95} envMapIntensity={0.55} /></mesh>
}

/** 河：两道石砌直堤、堤顶栏杆、河水 */
export function River() {
  const ripple = useRipple([40, 6], 0.02)
  const stone = useMemo(() => canvasTex(512, 256, g => {
    const r = rng(9); g.fillStyle = '#8d8778'; g.fillRect(0, 0, 512, 256)
    for (let y = 0; y < 256; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < 512; x += 64) { g.fillStyle = `rgb(${130 + r() * 30},${124 + r() * 28},${110 + r() * 24})`; g.fillRect(x + 2, y + 2, 60, 28) }
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(40,36,30,${r() * 0.2})`; g.fillRect(r() * 512, r() * 256, 2, 2) }
  }, [40, 1]), [])
  const rail = useMemo(() => {
    const K = new Kit()
    for (const z of [RIVER.south - 0.4, RIVER.north + 0.4]) {
      for (let x = -340; x <= 340; x += 2.5) K.box(0.14, 1.05, 0.14, x, 0, z, '#d8d4c8')
      K.box(680, 0.1, 0.2, 0, 1.0, z, '#e6e2d6'); K.box(680, 0.06, 0.08, 0, 0.5, z, '#cfcabd')
    }
    return K.build()
  }, [])
  const W = 700, mid = (RIVER.south + RIVER.north) / 2, wide = RIVER.south - RIVER.north
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, RIVER.water, mid]} receiveShadow>
        <planeGeometry args={[W, wide]} />
        <meshStandardMaterial color="#2c5157" roughness={0.06} metalness={0.15} normalMap={ripple} normalScale={new THREE.Vector2(0.5, 0.5)} envMapIntensity={1.3} />
      </mesh>
      {/* 堤：朝河的一面是石砌的，顶上一条压顶石 */}
      {[[RIVER.south, -1], [RIVER.north, 1]].map(([z, s]) => (
        <group key={z}>
          <mesh position={[0, -3.2, z + s * 0.6]} receiveShadow castShadow><boxGeometry args={[W, 6.6, 1.2]} /><meshStandardMaterial map={stone} roughness={0.9} /></mesh>
          <mesh position={[0, 0.05, z]} receiveShadow><boxGeometry args={[W, 0.3, 1.6]} /><meshStandardMaterial color="#b9b3a4" roughness={0.85} /></mesh>
        </group>
      ))}
      <mesh geometry={rail}><meshStandardMaterial vertexColors roughness={0.6} metalness={0.2} /></mesh>
    </group>
  )
}

/** 远山：一圈起伏柔和的山脊，越远越淡、偏冷 */
function ridgeGeo(seed: number, len: number, depth: number, h: number, near: string, far: string) {
  const r = rng(seed), g = new THREE.PlaneGeometry(len, depth, 200, 16); g.rotateX(-Math.PI / 2)
  const p = g.attributes.position, ph = [r() * 6, r() * 6, r() * 6, r() * 6], col = new Float32Array(p.count * 3), c = new THREE.Color(), a = new THREE.Color(near), b = new THREE.Color(far)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), u = x / len, w = z / depth + 0.5
    const crest = 0.55 + 0.25 * Math.sin(u * 9 + ph[0]) + 0.13 * Math.sin(u * 23 + ph[1]) + 0.06 * Math.sin(u * 51 + ph[2]) + 0.04 * Math.sin(u * 97 + ph[3])
    const y = h * crest * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, w))), 1.6)
    p.setY(i, Math.max(0, y) - 2)
    c.copy(a).lerp(b, Math.min(1, Math.max(0, y / h)) * 0.8 + 0.2 * w); col.set([c.r, c.g, c.b], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals()
  return g
}
export function Mountains() {
  const gs = useMemo(() => [
    { g: ridgeGeo(3, 1600, 260, 150, '#4c5f44', '#7d8c8a'), p: [0, 0, -620] as V3, ry: 0 },
    { g: ridgeGeo(7, 1500, 220, 90, '#56684a', '#8a9894'), p: [0, 0, 560] as V3, ry: Math.PI },
    { g: ridgeGeo(11, 1300, 240, 120, '#506246', '#82918d'), p: [-640, 0, 0] as V3, ry: Math.PI / 2 },
    { g: ridgeGeo(17, 1300, 240, 110, '#506246', '#82918d'), p: [640, 0, 0] as V3, ry: -Math.PI / 2 },
  ], [])
  return <>{gs.map((m, i) => <mesh key={i} geometry={m.g} position={m.p} rotation-y={m.ry}><meshStandardMaterial vertexColors roughness={1} envMapIntensity={0.4} /></mesh>)}</>
}

// ---------- 阔叶树：树干分出几根主枝，枝头一团团小叶片。几种样子，同一种用 InstancedMesh 摆很多棵 ----------
function leafyTree(seed: number, cards: number, palette: [string, string], leafR = 0.026) {
  const r = rng(seed), B = new Batch(), leaf = new THREE.CircleGeometry(leafR, 6).toNonIndexed(), c0 = new THREE.Color(palette[0]), c1 = new THREE.Color(palette[1]), c = new THREE.Color()
  leaf.scale(1.5, 0.8, 1)
  const top: V3 = [(r() - 0.5) * 0.04, 0.4, (r() - 0.5) * 0.04]
  B.addGeo(tube([[0, -0.02, 0], [0.01, 0.22, 0], top], 0.03, 0.018, '#4a3d30', '#5b4a3a'))
  const nb = 6 + Math.floor(r() * 3)
  for (let b = 0; b < nb; b++) {
    const a = (b / nb) * 6.28 + r() * 0.6, up = 0.45 + r() * 0.7, len = 0.24 + r() * 0.12
    const end: V3 = [top[0] + Math.cos(a) * Math.cos(up) * len, top[1] + Math.sin(up) * len, top[2] + Math.sin(a) * Math.cos(up) * len]
    B.addGeo(tube([top, [(top[0] + end[0]) / 2, (top[1] + end[1]) / 2 + 0.03, (top[2] + end[2]) / 2], end], 0.013, 0.005, '#4a3d30', '#5b4a3a', 4, 5))
    const R = 0.15 + r() * 0.07
    for (let k = 0; k < cards; k++) {
      const th = r() * 6.28, ph = Math.acos(2 * r() - 1), rr = R * Math.pow(r(), 0.35)
      const p: V3 = [end[0] + Math.sin(ph) * Math.cos(th) * rr, end[1] + Math.cos(ph) * rr * 0.75, end[2] + Math.sin(ph) * Math.sin(th) * rr]
      c.copy(c0).lerp(c1, Math.max(0, Math.min(1, (p[1] - 0.5) / 0.6 + (r() - 0.5) * 0.5)))
      B.add(leaf, p, r() * 6.28, r() * 3, 1 + r() * 0.8, r() * 3, c)
    }
  }
  return B.build()
}
const PALETTES: [string, string][] = [['#25401f', '#76994a'], ['#2a4522', '#86a24e'], ['#223a24', '#5f8a4a'], ['#33461f', '#9aab52'], ['#283f27', '#6d9452']]
/** 一片树：spots 是 [x, z, 高]；树根落在地面上 */
export function Trees({ spots, shadows = false, cards = 110, leaf = 0.026, id }: { spots: [number, number, number][]; shadows?: boolean; cards?: number; leaf?: number; id: string }) {
  const vs = useJob(`trees-${cards}-${leaf}`, function* () { const out: THREE.BufferGeometry[] = []; for (let i = 0; i < PALETTES.length; i++) { out.push(leafyTree(11 + i * 17, cards, PALETTES[i], leaf)); yield } return out }, 3)
  const groups = useMemo(() => {
    const r = rng(5), out: THREE.Matrix4[][] = PALETTES.map(() => [])
    const q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
    spots.forEach(([x, z, h], i) => { const w = h * (0.85 + r() * 0.35); out[i % PALETTES.length].push(new THREE.Matrix4().compose(p.set(x, ground(x, z) - 0.15, z), q.setFromAxisAngle(up, r() * 6.28), s.set(w, h, w))) })
    return out
  }, [spots])
  if (!vs) return null
  return <>{vs.map((g, i) => groups[i].length ? <TreeKind key={`${id}${i}`} geo={g} mats={groups[i]} shadows={shadows} /> : null)}</>
}
function TreeKind({ geo, mats, shadows }: { geo: THREE.BufferGeometry; mats: THREE.Matrix4[]; shadows: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useEffect(() => { const m = ref.current; if (!m) return; mats.forEach((x, i) => m.setMatrixAt(i, x)); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere() }, [mats])
  return <instancedMesh ref={ref} args={[geo, undefined, mats.length]} castShadow={shadows} receiveShadow><meshStandardMaterial vertexColors roughness={0.85} side={THREE.DoubleSide} envMapIntensity={0.6} /></instancedMesh>
}
/** 北岸山上的树林：按噪声撒，避开疾控中心和观景台 */
export function forestSpots() {
  const r = rng(77), out: [number, number, number][] = []
  for (let i = 0; i < 6000 && out.length < 1700; i++) {
    const x = lerp(-330, 340, r()), z = lerp(RIVER.north - 12, -330, Math.pow(r(), 0.8))
    if (!inForest(x, z)) continue
    out.push([x, z, 9 + r() * 6 + 4 * sstep(-90, -200, z)])
  }
  return out
}
