// 卫星定位实验室的大场景：整个实验室只有这一个世界，各课在里面各占一处。换课时画布不重建，镜头飞过去。
// 山顶上一座卫星地面站（1 单位 = 1 m，山顶平台在 y = 0）：北边是天线场，中间是草坪试验场，西边是机房（原子钟、大屏），机房南边是观测墩。
// 山北面是海，东南方向山下 136 m 是一座小镇（广场、窄街、镇外的深谷）。
// 正上方 30 km 处是地球系（地球半径 10 单位，1 单位 = 637.1 km），地面站和太空是同一个连续的世界。
import { useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Metal, makeGround, useRipple } from '@/lab-kit'
import { Earth, FarSun, Stars, SUN_DIR } from './earth'
import { Dish, ClockRack, Pier, fuse, strut, type P3 } from './parts'
import { makeAsphalt, makeConcrete, makeCurtain, makeFacade, makeField, makeLawn, makePaving, makeRock, rep, rng } from './mats'
import { useJob } from './job'
import { R } from './physics'

/** 各处的位置 */
export const ST = {
  /** 草坪试验场的中心 */
  field: new THREE.Vector3(0, 0, 8),
  /** 天线场：第 1 课那部手机站的地方 */
  ant: new THREE.Vector3(4, 0, -44),
  /** 机房的中心（地面） */
  room: new THREE.Vector3(-48, 0, 2),
  /** 观测墩 */
  pier: new THREE.Vector3(-26, 0, 26),
  /** 小镇广场的中心 */
  town: new THREE.Vector3(420, -136, 300),
  /** 海上 */
  sea: new THREE.Vector3(30, -140, -520),
  /** 地球系的中心 */
  earth: new THREE.Vector3(0, 30000, 0),
}
/** 机房的大小（外墙）：x 方向 24 m，z 方向 14 m，高 6 m */
export const ROOM = { w: 24, d: 14, h: 6 }
/** 小镇：窄街、深谷的中心（地面） */
export const STREET = ST.town.clone().add(new THREE.Vector3(0, 0, -175))
export const CANYON = ST.town.clone().add(new THREE.Vector3(270, 0, -40))
/** 窄街：街宽 20 m，两边楼高 60 m（示意）；深谷：谷底宽 16 m，岩壁高 85 m */
export const STREET_W = 20, TOWER_H = 60, CANYON_W = 16, CANYON_H = 85

/** 试验场：1 格 1 km 画成 1.5 m；x 从 −2 到 18，y 从 −5 到 10。场上的 (fx, fy) 在世界里的位置 */
export const CELL = 1.5
export const FIELD = { x0: -2, x1: 18, y0: -5, y1: 10 }
export const fieldAt = (fx: number, fy: number, h = 0) => new THREE.Vector3(ST.field.x + (fx - 8) * CELL, ST.field.y + h, ST.field.z - (fy - 2.5) * CELL)

/** 地球系：地球半径（场景单位），以及 1 场景单位是多少 km */
export const RE = 10
export const KM = R / RE

/** 反过来：世界里的一个点在场上的坐标 (fx, fy) */
export const fieldFrom = (v: THREE.Vector3): [number, number] => [(v.x - ST.field.x) / CELL + 8, 2.5 - (v.z - ST.field.z) / CELL]

export interface Want {
  /** 在太空里：画星空、太阳和照着卫星的光 */
  space?: boolean
  /** 地球自转角（弧度） */
  spin?: number
  /** 夜面底色的亮度 */
  night?: number
}

// ---------- 地形 ----------
function hash(x: number, y: number) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295 }
function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
function fbm(x: number, y: number, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f, y * f); f *= 2.03; a *= 0.5 } return s }
const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k) }
export const TOWN_Y = ST.town.y
/** 地面高度（m） */
export function groundH(x: number, z: number) {
  const n = fbm(x * 0.006 + 3, z * 0.006, 4)
  const edge = 90 + 26 * (n - 0.5), r = Math.hypot(x, z * 1.08)
  const t = smooth((r - edge) / 330)
  // 山坡：上陡下缓，坡面上有冲沟
  let h = TOWN_Y * Math.pow(t, 0.75) - 0.05
  const gully = (1 - Math.abs(noise(Math.atan2(z, x) * 9, r * 0.01) * 2 - 1)) ** 2
  h -= 22 * gully * t * (1 - t) * 4 + 9 * (fbm(x * 0.03, z * 0.03, 3) - 0.5) * smooth((r - edge) / 30)
  // 山下的平地：起伏很小
  h += 3 * (fbm(x * 0.01, z * 0.01, 2) - 0.5) * smooth((r - edge - 300) / 60)
  // 北面是海
  const s = smooth((-z - 350) / 150)
  h = h * (1 - s) + (-170 + 10 * n) * s
  // 远处的群山
  const far = smooth((Math.hypot(x - 200, z - 100) - 900) / 500)
  h += far * (60 + 170 * fbm(x * 0.004, z * 0.004 + 9, 5)) * (1 - s * 0.7)
  return h
}
function* terrainGen(): Generator<void, THREE.BufferGeometry> {
  const X0 = -900, X1 = 1300, Z0 = -1000, Z1 = 1100, NX = 230, NZ = 220, W = NX + 1, n = W * (NZ + 1)
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2)
  for (let j = 0; j <= NZ; j++) {
    for (let i = 0; i <= NX; i++) {
      // 网格往山顶附近加密：x、z 按 sinh 拉伸
      const u = i / NX, v = j / NZ
      const x = X0 + (X1 - X0) * u, z = Z0 + (Z1 - Z0) * v, k = j * W + i
      pos.set([x, groundH(x, z), z], k * 3); uv.set([x / 9, z / 9], k * 2)
    }
    if (j % 25 === 0) yield
  }
  const idx: number[] = []
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx.push(a, c, b, b, c, d) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals()
  yield
  const nrm = geo.attributes.normal as THREE.BufferAttribute, c = new THREE.Color(), t = new THREE.Color()
  for (let k = 0; k < n; k++) {
    const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2], q = fbm(x * 0.02, z * 0.02, 3), steep = smooth((0.86 - nrm.getY(k)) / 0.18)
    c.set('#5f7639').lerp(t.set('#8a8752'), q * 0.8)                                // 草坡，枯黄和青绿相间
    if (y < TOWN_Y + 8) c.lerp(t.set('#6c8247'), 0.6)                               // 山下的平地
    c.lerp(t.set('#706a5e').lerp(t.clone().set('#8b8578'), q), steep * 0.8)          // 陡处露出岩石
    if (y < -138 && y > -146) c.lerp(t.set('#a59c82'), 0.85)                         // 海边的沙滩
    if (y <= -146) c.set('#4c5348')
    if (y > TOWN_Y + 40 && Math.hypot(x - 200, z - 100) > 1000) c.lerp(t.set('#4f6044'), 0.5)   // 远山上的林子
    col.set([c.r, c.g, c.b], k * 3)
    if (k % 6000 === 0) yield
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return geo
}
function Terrain() {
  const geo = useJob('gnss-terrain', terrainGen, 0)
  const detail = useMemo(() => { const t = makeGround('#9a9a9a', '120,120,120', '176,176,176', 41); t.repeat.set(1, 1); return t }, [])
  if (!geo) return null
  return <mesh geometry={geo} receiveShadow><meshStandardMaterial vertexColors map={detail} roughness={0.95} /></mesh>
}
function Sea() {
  const nm = useRipple(260, 0.004)
  return <mesh position={[0, -140, -1600]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[9000, 3200]} /><meshStandardMaterial color="#1d3d52" roughness={0.12} metalness={0.2} normalMap={nm} normalScale={new THREE.Vector2(0.5, 0.5)} envMapIntensity={1.1} /></mesh>
}

// ---------- 山顶的地面站 ----------
/** 一块贴地的平面（铺装、草坪） */
function Patch({ at, size, map, y = 0.02, rough = 0.9, color = '#ffffff', rot = 0 }: { at: [number, number]; size: [number, number]; map: THREE.Texture; y?: number; rough?: number; color?: string; rot?: number }) {
  return <mesh position={[at[0], y, at[1]]} rotation={[-Math.PI / 2, 0, rot]} receiveShadow><planeGeometry args={size} /><meshStandardMaterial map={map} roughness={rough} color={color} polygonOffset polygonOffsetFactor={-1} /></mesh>
}

/** 机房：外墙是白色的金属复合板（有分缝），东墙一排窗，屋顶有女儿墙、空调外机、一只测量型天线；里面是架空地板、灰墙、灯带 */
function Room() {
  const { w, d, h } = ROOM, B = ST.room
  const panel = useMemo(() => rep(makeConcrete([226, 226, 222], 51, 4), w / 6, h / 3), [w, h])
  const panelD = useMemo(() => rep(makeConcrete([226, 226, 222], 51, 4), d / 6, h / 3), [d, h])
  const floor = useMemo(() => rep(makeConcrete([196, 198, 200], 61, 8), w / 4.8, d / 4.8), [w, d])
  const wall = useMemo(() => rep(makeConcrete([150, 156, 162], 71, 2), 4, 1.5), [])
  return (
    <group position={B}>
      {/* 外墙：四面各一块（朝外的面才画），从里面看不挡视线 */}
      {[[0, h / 2, -d / 2, 0, w, panel], [0, h / 2, d / 2, Math.PI, w, panel], [w / 2, h / 2, 0, -Math.PI / 2, d, panelD], [-w / 2, h / 2, 0, Math.PI / 2, d, panelD]].map(([x, y, z, ry, len, map], i) => (
        <mesh key={i} position={[x as number, y as number, z as number]} rotation-y={(ry as number) + Math.PI} castShadow receiveShadow><planeGeometry args={[len as number, h]} /><meshStandardMaterial map={map as THREE.Texture} roughness={0.55} metalness={0.1} /></mesh>
      ))}
      {/* 屋顶和女儿墙 */}
      <mesh position-y={h} rotation-x={-Math.PI / 2} castShadow receiveShadow><planeGeometry args={[w, d]} /><meshStandardMaterial color="#9a9c98" roughness={0.9} /></mesh>
      <mesh position-y={h - 0.05} rotation-x={Math.PI / 2} castShadow><planeGeometry args={[w, d]} /><meshStandardMaterial color="#e8e9e6" roughness={0.8} /></mesh>
      {[[0, -d / 2, w, 0.25], [0, d / 2, w, 0.25], [w / 2, 0, 0.25, d], [-w / 2, 0, 0.25, d]].map(([x, z, a, b], i) => <mesh key={i} position={[x, h + 0.4, z]} castShadow><boxGeometry args={[a, 0.8, b]} /><meshStandardMaterial color="#d9dad6" roughness={0.6} /></mesh>)}
      {[[-6, -3], [-2, -3], [2, -3]].map(([x, z], i) => (
        <group key={i} position={[x, h, z]}>
          <RoundedBox args={[2.6, 1.3, 1.1]} radius={0.06} position-y={0.75} castShadow><meshStandardMaterial color="#d7d8d3" roughness={0.5} /></RoundedBox>
          {[-0.6, 0.6].map(fx => <mesh key={fx} position={[fx, 1.405, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.45, 32]} /><meshStandardMaterial color="#2b2e31" roughness={0.6} /></mesh>)}
        </group>
      ))}
      {/* 东墙的一排窗、门、门头的雨棚 */}
      {[-4.5, -1.5, 1.5, 4.5].map(z => (
        <group key={z} position={[w / 2 + 0.03, 3.4, z]}>
          <mesh position-x={0.04}><boxGeometry args={[0.08, 1.9, 2.5]} /><Metal kind="aluminum" grain="brushed" /></mesh>
          <mesh position-x={0.09} rotation-y={Math.PI / 2}><planeGeometry args={[2.3, 1.7]} /><meshPhysicalMaterial color="#20303a" roughness={0.05} metalness={0.3} clearcoat={1} envMapIntensity={1.4} /></mesh>
        </group>
      ))}
      {/* 南墙、北墙也各一排窗；墙脚一道深色的勒脚，檐口一道浅灰的线脚 */}
      {[-1, 1].flatMap(sz => [-8, -4, 0, 4, 8].map(x => (
        <group key={`${sz}${x}`} position={[x, 3.4, sz * (d / 2 + 0.03)]} rotation-y={sz > 0 ? 0 : Math.PI}>
          <mesh position-z={0.04}><boxGeometry args={[2.5, 1.9, 0.08]} /><Metal kind="aluminum" grain="brushed" /></mesh>
          <mesh position-z={0.09}><planeGeometry args={[2.3, 1.7]} /><meshPhysicalMaterial color="#20303a" roughness={0.05} metalness={0.3} clearcoat={1} envMapIntensity={1.4} /></mesh>
          <mesh position-z={0.12}><boxGeometry args={[0.05, 1.7, 0.03]} /><Metal kind="aluminum" /></mesh>
        </group>
      )))}
      {[[0.3, 0.6, 0.12, '#6d7072'], [h - 0.35, 0.18, 0.1, '#b9bcbd']].flatMap(([y, hh, t, c]) => [[0, -d / 2, w + 0.24, t], [0, d / 2, w + 0.24, t], [w / 2, 0, t, d], [-w / 2, 0, t, d]].map(([x, z, a, b], i) => (
        <mesh key={`${y}${i}`} position={[x as number, y as number, z as number]}><boxGeometry args={[a as number, hh as number, b as number]} /><meshStandardMaterial color={c as string} roughness={0.7} /></mesh>
      )))}
      <group position={[w / 2 + 0.03, 0, 6]}>
        <mesh position={[0.05, 1.3, -0.5]}><boxGeometry args={[0.1, 2.6, 2.0]} /><meshStandardMaterial color="#5c6268" metalness={0.6} roughness={0.4} /></mesh>
        <mesh position={[0.9, 2.9, -0.5]} castShadow><boxGeometry args={[1.8, 0.12, 2.6]} /><meshStandardMaterial color="#e2e3df" roughness={0.6} /></mesh>
      </group>
      {/* 里面：架空地板、墙、天花板和灯带（只画朝里的面） */}
      <mesh position-y={0.02} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[w - 0.3, d - 0.3]} /><meshStandardMaterial map={floor} roughness={0.6} /></mesh>
      <mesh position-y={h / 2} scale={[w - 0.3, h - 0.1, d - 0.3]}><boxGeometry /><meshStandardMaterial map={wall} color="#c4c9cf" roughness={0.85} side={THREE.BackSide} /></mesh>
      {[-7, 0, 7].map(x => <mesh key={x} position={[x, h - 0.1, 0]} rotation-x={Math.PI / 2}><planeGeometry args={[0.3, d - 2]} /><meshBasicMaterial color="#f4f7ff" toneMapped={false} /></mesh>)}
      <pointLight position={[-6, h - 0.8, 0]} intensity={30} distance={16} decay={1.6} color="#f2f5ff" />
      <pointLight position={[6, h - 0.8, 0]} intensity={30} distance={16} decay={1.6} color="#f2f5ff" />
      {/* 北墙边一排机柜，最东边那台是原子钟 */}
      {[-9, -8.3, -7.6, -6.2, -5.5, -4.8].map((x, i) => <group key={i} position={[x, 0.02, -d / 2 + 1.0]}><ClockRack text={i === 0 ? '10.000000 MHz' : i === 3 ? '1PPS  LOCK' : 'UTC 12:00:00'} /></group>)}
      {/* 西墙：大屏 */}
      <group position={[-w / 2 + 0.25, 3.2, 0]} rotation-y={Math.PI / 2}>
        <mesh><boxGeometry args={[9.4, 4.1, 0.2]} /><meshStandardMaterial color="#17191c" roughness={0.5} metalness={0.5} /></mesh>
        <mesh position-z={0.105}><planeGeometry args={[9.1, 3.8]} /><meshStandardMaterial color="#081422" emissive="#0b2236" roughness={0.2} /></mesh>
      </group>
    </group>
  )
}

/** 格构式的通信铁塔：四条腿往上收，层层斜撑，顶上几块天线和一盏航空障碍灯 */
function LatticeTower({ h = 30 }: { h?: number }) {
  const geo = useMemo(() => {
    const bars: THREE.BufferGeometry[] = [], half = (y: number) => 2.2 - 1.6 * y / h, N = 10
    const leg = (sx: number, sz: number, y: number): P3 => [sx * half(y), y, sz * half(y)]
    const C4: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    for (const [sx, sz] of C4) bars.push(strut(leg(sx, sz, 0), leg(sx, sz, h), 0.07, 6))
    for (let k = 0; k < N; k++) {
      const y0 = k * h / N, y1 = (k + 1) * h / N
      for (let s = 0; s < 4; s++) { const [ax, az] = C4[s], [bx, bz] = C4[(s + 1) % 4]; bars.push(strut(leg(ax, az, y1), leg(bx, bz, y1), 0.04, 5), strut(leg(ax, az, y0), leg(bx, bz, y1), 0.03, 5), strut(leg(bx, bz, y0), leg(ax, az, y1), 0.03, 5)) }
    }
    return fuse(bars)
  }, [h])
  return (
    <group>
      <mesh geometry={geo} castShadow><Metal kind="zinc" rough={0.5} /></mesh>
      {[0, 1, 2].map(k => <mesh key={k} position={[Math.cos(k * 2.1) * 0.9, h - 2, Math.sin(k * 2.1) * 0.9]} rotation-y={-k * 2.1}><boxGeometry args={[0.15, 1.8, 0.45]} /><meshStandardMaterial color="#e9e9e4" roughness={0.5} /></mesh>)}
      <mesh position-y={h + 1.2}><cylinderGeometry args={[0.05, 0.05, 2.4, 8]} /><Metal kind="zinc" /></mesh>
      <mesh position-y={h + 2.45}><sphereGeometry args={[0.14, 16, 12]} /><meshBasicMaterial color="#ff3b30" toneMapped={false} /></mesh>
    </group>
  )
}

/** 山顶边上一圈护栏：镀锌立柱、两道横杆 */
function Fence() {
  const { posts, rails } = useMemo(() => {
    const pts: P3[] = []
    for (let a = 0; a < Math.PI * 2; a += 0.035) { const r = 84 + 4 * Math.sin(a * 3), x = Math.cos(a) * r, z = Math.sin(a) * r / 1.08; if (z > 70 && Math.abs(x) < 6) continue; pts.push([x, groundH(x, z), z]) }
    const p = fuse(pts.map(([x, y, z]) => new THREE.CylinderGeometry(0.04, 0.04, 1.2, 6).translate(x, y + 0.6, z)))
    const r: THREE.BufferGeometry[] = []
    for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]]; if (Math.hypot(a[0] - b[0], a[2] - b[2]) > 5) continue; for (const hh of [0.55, 1.12]) r.push(strut([a[0], a[1] + hh, a[2]], [b[0], b[1] + hh, b[2]], 0.025, 5)) }
    return { posts: p, rails: fuse(r) }
  }, [])
  return <group><mesh geometry={posts} castShadow><Metal kind="zinc" /></mesh><mesh geometry={rails}><Metal kind="zinc" grain="brushed" /></mesh></group>
}

/** 路灯：灰色的灯杆和一只扁灯头 */
function Lamp({ h = 6 }: { h?: number }) {
  return (
    <group>
      <mesh position-y={h / 2} castShadow><cylinderGeometry args={[0.06, 0.09, h, 12]} /><Metal kind="zinc" grain="brushed" /></mesh>
      <mesh position={[0.4, h, 0]} rotation-z={-Math.PI / 2}><cylinderGeometry args={[0.035, 0.035, 0.8, 8]} /><Metal kind="zinc" /></mesh>
      <RoundedBox args={[0.6, 0.1, 0.25]} radius={0.03} position={[0.8, h - 0.02, 0]}><meshStandardMaterial color="#5a6066" metalness={0.5} roughness={0.4} /></RoundedBox>
    </group>
  )
}

function Station() {
  const lawn = useMemo(() => rep(makeLawn(), 30, 30), [])
  const conc = useMemo(() => rep(makeConcrete([176, 174, 168], 9, 4), 10, 4), [])
  const concR = useMemo(() => rep(makeConcrete([176, 174, 168], 9, 4), 2, 14), [])
  const asph = useMemo(() => rep(makeAsphalt(true), 1, 12), [])
  const fieldMap = useMemo(() => makeField(FIELD.x0, FIELD.x1, FIELD.y0, FIELD.y1), [])
  const F = ST.field, fw = (FIELD.x1 - FIELD.x0) * CELL, fh = (FIELD.y1 - FIELD.y0) * CELL
  const fc = fieldAt((FIELD.x0 + FIELD.x1) / 2, (FIELD.y0 + FIELD.y1) / 2)
  return (
    <group>
      {/* 山顶平台的草坪 */}
      <mesh position-y={0.005} rotation-x={-Math.PI / 2} receiveShadow><circleGeometry args={[92, 96]} /><meshStandardMaterial map={lawn} roughness={0.95} polygonOffset polygonOffsetFactor={-1} /></mesh>
      {/* 试验场：画着坐标格的草坪，四周一圈水泥路缘 */}
      <Patch at={[fc.x, fc.z]} size={[fw, fh]} map={fieldMap} y={0.03} rough={0.95} />
      {[[fc.x, fc.z - fh / 2 - 0.15, fw + 0.6, 0.3], [fc.x, fc.z + fh / 2 + 0.15, fw + 0.6, 0.3], [fc.x - fw / 2 - 0.15, fc.z, 0.3, fh], [fc.x + fw / 2 + 0.15, fc.z, 0.3, fh]].map(([x, z, a, b], i) => <mesh key={i} position={[x, 0.06, z]} receiveShadow castShadow><boxGeometry args={[a, 0.12, b]} /><meshStandardMaterial color="#c9c7bf" roughness={0.8} /></mesh>)}
      {/* 天线场的水泥地坪、进站的柏油路、机房前的铺装 */}
      <Patch at={[0, -54]} size={[64, 24]} map={conc} y={0.025} rough={0.85} />
      <Patch at={[F.x + 26, 30]} size={[8, 120]} map={asph} y={0.022} rough={0.9} />
      <Patch at={[ST.room.x + 16, ST.room.z + 2]} size={[8, 22]} map={concR} y={0.024} rough={0.85} />
      {/* 天线场：大中小三面天线，中间那面正对天顶 */}
      <group position={[-24, 0, -54]}><Dish d={11} elev={38} az={2.5} /></group>
      <group position={[-6, 0, -58]}><Dish d={7} elev={90} /></group>
      <group position={[18, 0, -52]}><Dish d={4.6} elev={55} az={-2.2} /></group>
      {/* 天线场边上的设备方舱 */}
      <group position={[8, 0, -64]}>
        <RoundedBox args={[6, 2.9, 2.6]} radius={0.06} position-y={1.45} castShadow receiveShadow><meshStandardMaterial color="#e3e4e0" roughness={0.55} /></RoundedBox>
        <mesh position={[1.6, 1.2, 1.31]}><planeGeometry args={[0.9, 2.0]} /><meshStandardMaterial color="#9aa1a6" metalness={0.5} roughness={0.4} /></mesh>
        <RoundedBox args={[1.0, 0.8, 0.5]} radius={0.04} position={[-1.6, 1.8, 1.5]} castShadow><meshStandardMaterial color="#d1d2cd" roughness={0.5} /></RoundedBox>
        {/* 电缆桥架通到天线 */}
        <mesh position={[-8, 0.5, 0]}><boxGeometry args={[10, 0.12, 0.5]} /><Metal kind="zinc" grain="brushed" /></mesh>
      </group>
      <group position={[38, 0, -30]}><LatticeTower h={30} /></group>
      <Room />
      <group position={ST.pier}><Pier /></group>
      <Fence />
      {[[-14, -38], [24, -40], [-38, 38], [30, 34], [-34, -20]].map(([x, z], i) => <group key={i} position={[x, 0, z]} rotation-y={i * 1.3}><Lamp /></group>)}
    </group>
  )
}

// ---------- 山下的小镇 ----------
/** 一栋楼：盒子加外墙贴图（每 4 m 一层），平顶，顶上一圈女儿墙 */
function Block({ at, size, map, ry = 0 }: { at: P3; size: P3; map: THREE.Texture; ry?: number }) {
  const m = useMemo(() => rep(map, size[0] / 8, size[1] / 8), [map, size[0], size[1]])   // eslint-disable-line react-hooks/exhaustive-deps
  const mz = useMemo(() => rep(map, size[2] / 8, size[1] / 8), [map, size[2], size[1]])   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group position={at} rotation-y={ry}>
      <mesh position-y={size[1] / 2} castShadow receiveShadow>
        <boxGeometry args={size} />
        <meshStandardMaterial attach="material-0" map={mz} roughness={0.5} metalness={0.2} />
        <meshStandardMaterial attach="material-1" map={mz} roughness={0.5} metalness={0.2} />
        <meshStandardMaterial attach="material-2" color="#6f726f" roughness={0.95} />
        <meshStandardMaterial attach="material-3" color="#8f918e" roughness={0.9} />
        <meshStandardMaterial attach="material-4" map={m} roughness={0.5} metalness={0.2} />
        <meshStandardMaterial attach="material-5" map={m} roughness={0.5} metalness={0.2} />
      </mesh>
      {[[0, size[2] / 2, size[0] + 0.3, 0.3], [0, -size[2] / 2, size[0] + 0.3, 0.3], [size[0] / 2, 0, 0.3, size[2]], [-size[0] / 2, 0, 0.3, size[2]]].map(([x, z, a, b], i) => <mesh key={i} position={[x, size[1] + 0.5, z]}><boxGeometry args={[a, 1, b]} /><meshStandardMaterial color="#cfccc5" roughness={0.7} /></mesh>)}
    </group>
  )
}
/** 窄街两边的高楼：玻璃幕墙，朝街的一面每层一道阳台 */
function Tower({ at, side, w = 26, d = 26, h = TOWER_H, seed = 1 }: { at: P3; side: 1 | -1; w?: number; d?: number; h?: number; seed?: number }) {
  const curtain = useMemo(() => makeCurtain(seed), [seed])
  const balc = useMemo(() => {
    const list: THREE.BufferGeometry[] = []
    for (let y = 6; y < h - 2; y += 4) { list.push(new THREE.BoxGeometry(1.4, 0.18, w * 0.8).translate(-side * (d / 2 + 0.7), y, 0)); list.push(new THREE.BoxGeometry(0.06, 1.0, w * 0.8).translate(-side * (d / 2 + 1.38), y + 0.5, 0)) }
    return fuse(list)
  }, [h, w, d, side])
  return (
    <group position={at}>
      <Block at={[0, 0, 0]} size={[d, h, w]} map={curtain} />
      {/* 屋顶上的电梯机房和空调外机 */}
      <mesh position={[side * 3, h + 2, -w * 0.18]} castShadow><boxGeometry args={[d * 0.35, 4, w * 0.3]} /><meshStandardMaterial color="#c9c8c2" roughness={0.7} /></mesh>
      {[-1, 1].map(k => <mesh key={k} position={[-side * 4, h + 0.9, k * w * 0.22]} castShadow><boxGeometry args={[3, 1.8, 2.2]} /><meshStandardMaterial color="#9ea2a4" roughness={0.5} metalness={0.4} /></mesh>)}
      <mesh geometry={balc} castShadow receiveShadow><meshStandardMaterial color="#dcdcd6" roughness={0.6} metalness={0.2} /></mesh>
      {/* 一层的底商：深色的玻璃和雨棚 */}
      <mesh position={[-side * (d / 2 + 1.2), 4, 0]}><boxGeometry args={[2.4, 0.25, w]} /><meshStandardMaterial color="#5a5e62" roughness={0.5} /></mesh>
    </group>
  )
}
/** 岩壁：一块长条的岩体，表面按噪声起伏；朝谷底的一面接近直立 */
function Cliff({ at, side, len = 210, h = CANYON_H, t = 60 }: { at: P3; side: 1 | -1; len?: number; h?: number; t?: number }) {
  const geo = useMemo(() => {
    const g = new THREE.BoxGeometry(t, h, len, 12, 26, 60), p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), top = (y + h / 2) / h
      const inner = x * side < 0 ? 1 : 0       // 朝谷底的那一面
      const d = -Math.abs(14 * (fbm(z * 0.025 + side * 7, y * 0.03, 4) - 0.5) + 3 * (noise(z * 0.2, y * 0.15) - 0.5))
      p.setX(i, x + side * d * (inner ? 1 : 0.5) + (inner ? side * top * top * 4 : 0) + (top > 0.98 ? 0 : 0))
      p.setY(i, y + (y > h / 2 - 1 ? 6 * (fbm(x * 0.05, z * 0.04, 3) - 0.5) : 0))
    }
    g.computeVertexNormals(); g.translate(0, h / 2, 0)
    return g
  }, [len, h, t, side])
  const rock = useMemo(() => rep(makeRock(), len / 40, h / 40), [len, h])
  return <mesh geometry={geo} position={at} castShadow receiveShadow><meshStandardMaterial map={rock} color="#c9bfae" roughness={0.95} /></mesh>
}
function Town() {
  const T = ST.town
  const pave = useMemo(() => rep(makePaving(64), 14, 14), [])
  const asph = useMemo(() => rep(makeAsphalt(true), 1, 16), [])
  const facade = [useMemo(() => makeFacade(7), []), useMemo(() => makeFacade(9, [196, 190, 180]), []), useMemo(() => makeFacade(13, [222, 214, 200]), [])]
  const S = STREET, K = CANYON
  // 镇上别的房子：一圈一圈的多层住宅（写死的位置）
  const houses = useMemo(() => {
    const r = rng(77), out: { at: P3; size: P3; f: number; ry: number }[] = []
    for (let i = 0; i < 46; i++) {
      const a = r() * Math.PI * 2, d = 80 + r() * 200, x = T.x + Math.cos(a) * d * 1.2, z = T.z + Math.sin(a) * d
      if (Math.abs(x - S.x) < 50 && z < T.z - 60 && z > S.z - 110) continue
      if (Math.abs(x - K.x) < 80) continue
      out.push({ at: [x, groundH(x, z) - 0.5, z], size: [14 + r() * 12, 9 + Math.floor(r() * 5) * 3, 12 + r() * 8], f: i % 3, ry: Math.round(r() * 3) * Math.PI / 2 })
    }
    return out
  }, [T.x, T.z, S.x, S.z, K.x])
  return (
    <group>
      {/* 广场：花岗岩铺装、旗杆、路灯、四周一圈矮楼 */}
      <mesh position={[T.x, T.y + 0.06, T.z]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[90, 90]} /><meshStandardMaterial map={pave} roughness={0.8} /></mesh>
      <mesh position={[T.x, T.y + 0.04, T.z]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[110, 110]} /><meshStandardMaterial color="#6b6d6a" roughness={0.9} /></mesh>
      <group position={[T.x + 20, T.y, T.z + 22]}>
        <mesh geometry={useMemo(() => new THREE.CylinderGeometry(1.6, 1.8, 0.5, 24), [])} position-y={0.25}><meshStandardMaterial color="#b8b4aa" roughness={0.8} /></mesh>
        <mesh position-y={9}><cylinderGeometry args={[0.07, 0.12, 18, 12]} /><Metal kind="stainless" grain="brushed" /></mesh>
        <mesh position={[1.5, 16.5, 0]}><planeGeometry args={[3, 2]} /><meshStandardMaterial color="#d8312a" roughness={0.8} side={THREE.DoubleSide} /></mesh>
      </group>
      {[[-30, -30], [30, -30], [-30, 30], [30, 30], [0, -40], [-40, 0]].map(([x, z], i) => <group key={i} position={[T.x + x, T.y, T.z + z]} rotation-y={i}><Lamp h={7} /></group>)}
      <Block at={[T.x - 60, T.y, T.z + 10]} size={[18, 15, 46]} map={facade[0]} />
      <Block at={[T.x + 62, T.y, T.z - 10]} size={[20, 12, 40]} map={facade[1]} />
      <Block at={[T.x - 10, T.y, T.z + 62]} size={[50, 18, 18]} map={facade[2]} />
      {/* 窄街：两排 60 m 高的楼夹着 20 m 宽的路 */}
      <mesh position={[S.x, S.y + 0.05, S.z]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[STREET_W - 6, 220]} /><meshStandardMaterial map={asph} roughness={0.9} /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[S.x + s * (STREET_W / 2 - 1.5), S.y + 0.1, S.z]} receiveShadow><boxGeometry args={[3, 0.2, 220]} /><meshStandardMaterial color="#a6a39b" roughness={0.85} /></mesh>)}
      {[-1, 1].flatMap(s => [-78, -50, -22, 6, 34, 62].map((z, i) => <Tower key={`${s}${z}`} at={[S.x + s * (STREET_W / 2 + 13), S.y, S.z + z]} side={s as 1 | -1} seed={i * 2 + (s > 0 ? 1 : 0) + 3} h={TOWER_H + ((i * 7 + (s > 0 ? 3 : 0)) % 4) * 3} />))}
      {/* 镇外的深谷：两面近乎直立的岩壁，中间一条小路 */}
      <Cliff at={[K.x - CANYON_W / 2 - 30, K.y, K.z]} side={1} />
      <Cliff at={[K.x + CANYON_W / 2 + 30, K.y, K.z]} side={-1} />
      <mesh position={[K.x, K.y + 0.05, K.z]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[CANYON_W, 210]} /><meshStandardMaterial color="#8a806c" roughness={0.95} /></mesh>
      {houses.map((h, i) => <Block key={i} at={h.at} size={h.size} map={facade[h.f]} ry={h.ry} />)}
    </group>
  )
}

// ---------- 地球系 ----------
function EarthSystem({ want }: { want: Want }) {
  const target = useMemo(() => { const o = new THREE.Object3D(); o.position.copy(ST.earth); o.updateMatrixWorld(); return o }, [])
  return (
    <group>
      <primitive object={target} />
      {want.space && <directionalLight target={target} position={ST.earth.clone().addScaledVector(SUN_DIR, 300).toArray()} intensity={3.2} color="#fff4e6" />}
      {want.space && <ambientLight intensity={0.08} />}
      <group position={ST.earth}><Earth r={RE} spin={want.spin ?? 0} night={want.night ?? 1} /></group>
    </group>
  )
}

export function World({ want = {} }: { want?: Want }) {
  return (
    <group>
      <Terrain />
      <Sea />
      <Station />
      <Town />
      <EarthSystem want={want} />
      {want.space && <Stars />}
      {want.space && <FarSun />}
    </group>
  )
}

/** 各处的舞台设置：地面、室内、太空 */
export const GROUND = { fog: [500, 3800] as [number, number], sun: 3.2, env: 1.0 }
export const INDOOR = { fog: [80, 300] as [number, number], sun: 1.0, env: 0.55, studio: true, sky: false, backdrop: '#1a1e22' }
export const SPACE = { sky: false, backdrop: '#020308', env: 0.14, sun: 0, free: true, fog: [1e5, 2e5] as [number, number], bloom: 0.5 }
