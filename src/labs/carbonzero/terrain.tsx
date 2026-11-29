// 地面、山、海：园区的草地和路面（挖开两处剖面：林缘的土壤沟、注入井下的地层坑），北边和西边的山，东边的海湾。
// 海水在 z = SEA.cutZ 这一面朝镜头剖开，露出水下的海水、海底泥沙和下面的岩层。山的网格在空闲时生成，进页面不卡。
import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { useRipple } from '@/lab-kit'
import { FOREST, PIT, PIT_DEPTH, SEA, SOIL, depthY, hill, fbm, seabedY } from './layout'
import { asphaltTex, grassTex, litterTex, rep, sandTex, slabTex, soilTex, strataTex } from './mats'
import { rng } from './kit'

/** 一块竖直的面：从 (x0, z0) 走到 (x1, z1)，y 从 y0 到 y1。正面朝 (−dz, 0, dx)：沿 +x 走的面朝南（+z） */
function wall(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, u = 1, v = 1) {
  const g = new THREE.BufferGeometry(), dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz)
  g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0], 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(4).fill([-dz / l, 0, dx / l]).flat(), 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, v], 2))
  g.setIndex([0, 1, 2, 0, 2, 3])
  return g
}
/** 平铺的地面多边形（带洞），UV 按米 */
function flat(outer: [number, number][], holes: [number, number][][], y: number, k: number) {
  const s = new THREE.Shape(outer.map(([x, z]) => new THREE.Vector2(x, -z)))
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))))
  const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.translate(0, y, 0)
  const p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / k, p.getZ(i) / k)
  return g
}
const rect = (x0: number, z0: number, x1: number, z1: number): [number, number][] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]

/** 园区的地面：草地，挖开两处 */
export function Ground() {
  const geo = useMemo(() => flat([[-20000, -20000], [SEA.shore, -20000], [SEA.shore, 20000], [-20000, 20000]], [rect(PIT.x0, PIT.z0, PIT.x1, PIT.z1), rect(SOIL.x0, SOIL.z0, SOIL.x1, SOIL.z1)], 0, 1), [])
  const t = useMemo(() => rep(grassTex(), 1 / 9, 1 / 9), [])
  const litter = useMemo(() => rep(litterTex(), (FOREST.old.x1 - FOREST.young.x0) / 3, (FOREST.z1 - FOREST.z0) / 3), [])
  return <>
    <mesh geometry={geo} receiveShadow><meshStandardMaterial map={t} color="#b4b8a0" roughness={0.95} /></mesh>
    {/* 林下的落叶层 */}
    <mesh rotation-x={-Math.PI / 2} position={[(FOREST.young.x0 + FOREST.old.x1) / 2, 0.02, (FOREST.z0 + FOREST.z1) / 2]} receiveShadow><planeGeometry args={[FOREST.old.x1 - FOREST.young.x0 + 4, FOREST.z1 - FOREST.z0 + 2]} /><meshStandardMaterial map={litter} color="#9a8a78" roughness={1} /></mesh>
  </>
}
/** 一片硬化的地面（混凝土地坪或沥青路），略高出草地 */
export function Pave({ x0, z0, x1, z1, kind = 'slab', y = 0.03 }: { x0: number; z0: number; x1: number; z1: number; kind?: 'slab' | 'road'; y?: number }) {
  const t = useMemo(() => kind === 'slab' ? rep(slabTex(), (x1 - x0) / 6, (z1 - z0) / 6) : rep(asphaltTex(), (x1 - x0) / 8, (z1 - z0) / 8), [kind, x0, x1, z0, z1])
  return <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, y, (z0 + z1) / 2]} receiveShadow>
    <planeGeometry args={[x1 - x0, z1 - z0]} /><meshStandardMaterial map={t} color={kind === 'slab' ? '#a9a69e' : '#77777a'} roughness={0.92} polygonOffset polygonOffsetFactor={-1} />
  </mesh>
}

/** 注入井下方的地层坑：北壁是剖面（地层的颜色和纹理），东西两壁和底也贴地层 */
export function Pit() {
  const P = PIT, yb = depthY(PIT_DEPTH)
  const g = useMemo(() => ({
    north: wall(P.x0, P.z0, P.x1, P.z0, yb, 0), west: wall(P.x0, P.z1, P.x0, P.z0, yb, 0, 0.36), east: wall(P.x1, P.z0, P.x1, P.z1, yb, 0, 0.36), south: wall(P.x1, P.z1, P.x0, P.z1, yb, 0),
  }), [P, yb])
  // 贴图的上沿是地面（v = 1），往下是深处
  const t = useMemo(() => strataTex(), [])
  const ts = useMemo(() => rep(strataTex(), 0.36, 1), [])
  const m = (map: THREE.Texture) => <meshStandardMaterial map={map} color="#c9bfa8" roughness={0.95} />
  return <group>
    <mesh geometry={g.north} receiveShadow>{m(t)}</mesh>
    <mesh geometry={g.west} receiveShadow>{m(ts)}</mesh>
    <mesh geometry={g.east} receiveShadow>{m(ts)}</mesh>
    <mesh geometry={g.south} receiveShadow>{m(t)}</mesh>
    <mesh rotation-x={-Math.PI / 2} position={[(P.x0 + P.x1) / 2, yb, (P.z0 + P.z1) / 2]}><planeGeometry args={[P.x1 - P.x0, P.z1 - P.z0]} /><meshStandardMaterial color="#8d7a55" roughness={1} /></mesh>
    {/* 坑口一圈混凝土护边 */}
    {([[P.x0 - 0.4, P.z0 - 0.4, P.x1 + 0.4, P.z0], [P.x0 - 0.4, P.z0, P.x0, P.z1], [P.x1, P.z0, P.x1 + 0.4, P.z1]] as const).map(([a, b, c, d], i) => <mesh key={i} position={[(a + c) / 2, 0.06, (b + d) / 2]} receiveShadow castShadow><boxGeometry args={[c - a, 0.12, d - b]} /><meshStandardMaterial color="#b3b0a6" roughness={0.9} /></mesh>)}
  </group>
}

/** 林缘的土壤沟：北壁是土壤剖面 */
export function SoilCut() {
  const S = SOIL
  const g = useMemo(() => ({ north: wall(S.x0, S.z0, S.x1, S.z0, -S.d, 0, (S.x1 - S.x0) / 6, 1), west: wall(S.x0, S.z1, S.x0, S.z0, -S.d, 0, (S.z1 - S.z0) / 6, 1), east: wall(S.x1, S.z0, S.x1, S.z1, -S.d, 0, (S.z1 - S.z0) / 6, 1), south: wall(S.x1, S.z1, S.x0, S.z1, -S.d, 0, (S.x1 - S.x0) / 6, 1) }), [S])
  const t = useMemo(() => soilTex(), [])
  const grass = useMemo(() => rep(grassTex(), (S.x1 - S.x0) / 9, (S.z1 - S.z0) / 9), [S])
  return <group>
    {(['north', 'west', 'east', 'south'] as const).map(k => <mesh key={k} geometry={g[k]} receiveShadow><meshStandardMaterial map={t} roughness={1} /></mesh>)}
    {/* 沟底：靠剖面一条翻出来的土，往南是草地 */}
    <mesh rotation-x={-Math.PI / 2} position={[(S.x0 + S.x1) / 2, -S.d, S.z0 + 1.5]} receiveShadow><planeGeometry args={[S.x1 - S.x0, 3]} /><meshStandardMaterial color="#7a5a3e" roughness={1} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[(S.x0 + S.x1) / 2, -S.d - 0.01, (S.z0 + S.z1) / 2]} receiveShadow><planeGeometry args={[S.x1 - S.x0, S.z1 - S.z0]} /><meshStandardMaterial map={grass} color="#b4b8a0" roughness={1} /></mesh>
  </group>
}

/** 山上的林：深浅不匀的一团团树冠，远看像成片的林子 */
function canopyTex() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S
  const g = c.getContext('2d')!, r = rng(41)
  g.fillStyle = '#465f36'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 1800; i++) {
    const x = r() * S, y = r() * S, R = 8 + r() * 12, v = r()
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      const q = g.createRadialGradient(x + ox - R * 0.3, y + oy - R * 0.3, 0, x + ox, y + oy, R)
      q.addColorStop(0, v < 0.5 ? '#5f7a46' : '#536c3e'); q.addColorStop(0.7, v < 0.5 ? '#445f34' : '#3c5631'); q.addColorStop(1, 'rgba(40,58,32,0.6)')
      g.fillStyle = q; g.beginPath(); g.arc(x + ox, y + oy, R, 0, 7); g.fill()
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8
  return t
}
const HAZE = new THREE.Color('#d2dad8')
/** 远山：北边、西边更远处一道灰蓝的山脊剪影，只有轮廓，让近处的山退到中景 */
function FarRidge() {
  const geo = useMemo(() => {
    const pos: number[] = [], idx: number[] = [], n = 160, R = 4200
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * 0.55 + i / n * Math.PI * 0.95, x = Math.cos(a) * R - 60, z = -Math.sin(a) * R * 0.9 - 300
      const h = 260 + 340 * fbm(i * 0.09, 3.7) + 120 * fbm(i * 0.31, 8.1)
      pos.push(x, -20, z, x, h, z)
      if (i < n) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g
  }, [])
  return <mesh geometry={geo}><meshBasicMaterial color="#a9b6bf" fog={false} side={THREE.DoubleSide} transparent opacity={0.75} depthWrite={false} /></mesh>
}

/** 北边、西边的山：高度场网格，颜色按高度和坡度（林、草坡、岩石）。挂上以后才生成 */
export function Hills() {
  const [geo, setGeo] = useState<THREE.BufferGeometry | null>(null)
  useEffect(() => {
    const t = setTimeout(() => {
      const X0 = -2600, X1 = 500, Z0 = -2600, Z1 = 260, nx = 230, nz = 200
      const g = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2)
      const p = g.attributes.position, uv = g.attributes.uv, cl = new Float32Array(p.count * 3), c = new THREE.Color()
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, hill(x, z)); uv.setXY(i, x / 150, z / 150) }
      g.computeVertexNormals()
      const n = g.attributes.normal
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i), slope = 1 - n.getY(i), k = fbm(p.getX(i) * 0.02, p.getZ(i) * 0.02)
        c.set('#ffffff')
        if (slope > 0.32 + k * 0.1) c.set('#a49f90')              // 陡处露出岩石
        else if (y > 150 + k * 30) c.set('#b8b48c')                // 山顶的草坡
        else { const q = fbm(p.getX(i) * 0.004 + 9, p.getZ(i) * 0.004); c.setRGB(0.78 + q * 0.3, 0.82 + q * 0.24, 0.74 + q * 0.18) }
        // 空气透视：离园区越远，颜色越淡、越灰蓝；整体降一点饱和度
        const far = Math.min(1, Math.max(0, (Math.hypot(p.getX(i) + 60, p.getZ(i)) - 350) / 1300))
        c.lerp(HAZE, 0.25 + 0.6 * far)
        cl[i * 3] = c.r; cl[i * 3 + 1] = c.g; cl[i * 3 + 2] = c.b
      }
      g.setAttribute('color', new THREE.BufferAttribute(cl, 3))
      setGeo(g)
    }, 60)
    return () => clearTimeout(t)
  }, [])
  const map = useMemo(() => canopyTex(), [])
  if (!geo) return null
  return <>
    <mesh geometry={geo} receiveShadow><meshStandardMaterial map={map} vertexColors color="#c4cabb" roughness={0.98} envMapIntensity={0.45} /></mesh>
    <FarRidge />
  </>
}

/** 海：海面、海底，剖开的那一段露出水下 */
export function Sea({ cold = 0, cut = true }: { cold?: number; cut?: boolean }) {
  const S = SEA, normal = useRipple([60, 60], 0.012)
  const g = useMemo(() => {
    // 海底：两块，按离岸的距离往下倾（剖开的那一段让出来）
    const bed = (x0: number, x1: number, z0: number, z1: number) => {
      const nx = Math.max(2, Math.round((x1 - x0) / 6)), q = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, 2); q.rotateX(-Math.PI / 2); q.translate((x0 + x1) / 2, 0, (z0 + z1) / 2)
      const p = q.attributes.position, uv = q.attributes.uv; for (let i = 0; i < p.count; i++) { p.setY(i, seabedY(p.getX(i))); uv.setXY(i, p.getX(i) / 12, p.getZ(i) / 12) }
      q.computeVertexNormals(); return q
    }
    // 剖面：水和海底下面的岩层，沿 z = cutZ 朝南，x 从岸到 cutX1；东边一段沿 x = cutX1 朝西
    const face = (seg: (u: number) => [number, number], n: number, nrm: [number, number, number], top: (x: number) => number, bot: (x: number) => number) => {
      const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = []
      for (let i = 0; i <= n; i++) { const [x, z] = seg(i / n), xx = x; pos.push(x, bot(xx), z, x, top(xx), z); uv.push(i / n * 8, 0, i / n * 8, 1); nor.push(...nrm, ...nrm) }
      for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); q.setIndex(idx); return q
    }
    const along = (u: number): [number, number] => [S.shore + (S.cutX1 - S.shore) * u, S.cutZ]
    return {
      bedA: bed(S.shore, 3200, -3200, S.cutZ), bedB: bed(S.cutX1, 3200, S.cutZ, 3200),
      water: face(along, 80, [0, 0, 1], () => S.y, x => seabedY(x)),
      rock: face(along, 80, [0, 0, 1], x => seabedY(x), () => S.floor),
      waterE: face(u => [S.cutX1, S.cutZ + u * 600], 4, [-1, 0, 0], () => S.y, () => seabedY(S.cutX1)),
      rockE: face(u => [S.cutX1, S.cutZ + u * 600], 4, [-1, 0, 0], () => seabedY(S.cutX1), () => S.floor),
      landE: wall(S.shore, 3000, S.shore, S.cutZ, S.floor, 0, 30, 1),
    }
  }, [S])
  const sand = useMemo(() => rep(sandTex(), 1, 1), [])
  const faceTex = useMemo(() => {
    // 剖开的水：上浅下深的蓝绿色
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const q = c.getContext('2d')!, gr = q.createLinearGradient(0, 0, 0, 256)
    gr.addColorStop(0, '#062a3c'); gr.addColorStop(0.6, '#0f5a78'); gr.addColorStop(1, '#2f93b4'); q.fillStyle = gr; q.fillRect(0, 0, 4, 256)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
  }, [])
  const rockTex = useMemo(() => { const a = rep(strataTex(), 1, 0.12); a.offset.set(0, 0.85); return a }, [])
  const tone = new THREE.Color('#1f5f6e').lerp(new THREE.Color('#123f63'), cold)
  return <group>
    {/* 海面：A 是剖面以北的整片海，B 是剖开那一段以东 */}
    <mesh rotation-x={-Math.PI / 2} position={[(S.shore + 20000) / 2, S.y, (S.cutZ - 20000) / 2]} receiveShadow><planeGeometry args={[20000 - S.shore, 20000 + S.cutZ]} /><meshPhysicalMaterial color={tone} normalMap={normal} normalScale={new THREE.Vector2(0.6, 0.6)} roughness={0.12} metalness={0.05} transparent opacity={0.9} envMapIntensity={0.9} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[(S.cutX1 + 20000) / 2, S.y, (S.cutZ + 20000) / 2]} receiveShadow><planeGeometry args={[20000 - S.cutX1, 20000 - S.cutZ]} /><meshPhysicalMaterial color={tone} normalMap={normal} normalScale={new THREE.Vector2(0.6, 0.6)} roughness={0.12} metalness={0.05} transparent opacity={0.9} envMapIntensity={0.9} /></mesh>
    <mesh geometry={g.bedA} receiveShadow><meshStandardMaterial map={sand} roughness={1} /></mesh>
    <mesh geometry={g.bedB} receiveShadow><meshStandardMaterial map={sand} roughness={1} /></mesh>
    {/* 不看剖面的课：剖开的那一段也盖上海面 */}
    {!cut && <mesh rotation-x={-Math.PI / 2} position={[(S.shore + S.cutX1) / 2, S.y, (S.cutZ + 20000) / 2]}><planeGeometry args={[S.cutX1 - S.shore, 20000 - S.cutZ]} /><meshPhysicalMaterial color={tone} normalMap={normal} normalScale={new THREE.Vector2(0.6, 0.6)} roughness={0.12} metalness={0.05} envMapIntensity={0.9} /></mesh>}
    {/* 剖面上的水：半透明，看得见里面的东西 */}
    <mesh geometry={g.water} renderOrder={2}><meshBasicMaterial map={faceTex} color={new THREE.Color('#ffffff').lerp(new THREE.Color('#7fa2ff'), cold * 0.5)} transparent opacity={0.8} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>
    <mesh geometry={g.waterE} renderOrder={2}><meshBasicMaterial map={faceTex} transparent opacity={0.5} depthWrite={false} toneMapped={false} /></mesh>
    <mesh geometry={g.rock} receiveShadow><meshStandardMaterial map={rockTex} color="#8f8270" roughness={1} /></mesh>
    <mesh geometry={g.rockE}><meshStandardMaterial map={rockTex} color="#8f8270" roughness={1} /></mesh>
    <mesh geometry={g.landE}><meshStandardMaterial map={rockTex} color="#8a7e6c" roughness={1} /></mesh>
    {/* 剖开那一段下面的底座 */}
    <mesh rotation-x={-Math.PI / 2} position={[(S.shore + S.cutX1) / 2, S.floor, S.cutZ + 300]}><planeGeometry args={[S.cutX1 - S.shore, 600]} /><meshStandardMaterial color="#1e2022" roughness={1} /></mesh>
  </group>
}
