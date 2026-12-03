// 各课用的器材和人造的东西：房子、树、公路、卡车、水尺、大坝、钻机、取样盘、工作台、标记。
// 尺寸都按画面好认放大过（地形一个单位是几十到上百米，房子和人画不了那么小）。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Metal, Rod, lathe, shell, useConcrete } from '@/lab-kit'
import { sample } from './geo'
import { GORGE, RIVERS, type Data, type Kind, OX } from './stations'
import { near } from './geo'
import type { V4 } from './ground'

export type V3 = [number, number, number]
/** 地面高度：按现在的状态权重 */
export const groundY = (d: Data, x: number, z: number, w: V4 = [1, 0, 0, 0]) => w.reduce((s, k, i) => k ? s + k * sample(d.H, x, z, i, 4) : s, 0)
/** 一个地段里的东西：坐标都相对这一段的原点 */
export const At = ({ kind, children }: { kind: Kind; children: ReactNode }) => <group position={[OX[kind], 0, 0]}>{children}</group>

function tint(g: THREE.BufferGeometry, col: string, jitter = 0) {
  const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { const k = 1 + jitter * (Math.sin(i * 12.9) * 0.5); a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv')
  return g.index ? g.toNonIndexed() : g
}
const box = (w: number, h: number, d: number, x: number, y: number, z: number, col: string) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), col)

/** 坡顶的农舍：石头勒脚、白墙、灰瓦屋顶带出檐、门窗、烟囱，旁边搭一间矮屋 */
function houseGeo(wall: string, roof: string) {
  const L = 1.5, D = 0.86, H = 0.66, g: THREE.BufferGeometry[] = []
  g.push(box(L + 0.06, 0.1, D + 0.06, 0, -0.02, 0, '#8b8378'), box(L, H, D, 0, 0.06, 0, wall))
  const gable = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, 0.42)])
  g.push(tint(new THREE.ExtrudeGeometry(gable, { depth: L, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-L / 2, H + 0.06, 0), wall))
  for (const s of [-1, 1]) {
    const a = Math.atan2(0.42, D / 2), len = Math.hypot(0.42, D / 2) + 0.16
    g.push(tint(new THREE.BoxGeometry(L + 0.26, 0.05, len).rotateX(s * a).translate(0, H + 0.06 + 0.21 - 0.035 + 0.03, s * (D / 4 + 0.03)), roof))
    for (let k = 0; k < 9; k++) g.push(tint(new THREE.BoxGeometry(0.028, 0.03, len).rotateX(s * a).translate(-L / 2 - 0.08 + k * (L + 0.16) / 8, H + 0.06 + 0.21 + 0.025, s * (D / 4 + 0.03)), '#3f4347'))
  }
  g.push(box(L + 0.28, 0.07, 0.09, 0, H + 0.48, 0, '#3d4145'), box(0.16, 0.42, 0.16, 0.42, H + 0.28, -0.14, '#9a6a52'), box(0.2, 0.05, 0.2, 0.42, H + 0.7, -0.14, '#6f6a64'))
  g.push(box(0.2, 0.4, 0.03, 0, 0.08, D / 2, '#6b4a33')); for (const x of [-0.48, 0.48]) g.push(box(0.24, 0.22, 0.03, x, 0.3, D / 2, '#39464f'), box(0.3, 0.03, 0.05, x, 0.27, D / 2, '#e8e2d4'), box(0.24, 0.22, 0.03, x, 0.3, -D / 2, '#39464f'))
  g.push(box(0.6, 0.42, 0.62, L / 2 + 0.3, 0, -0.08, wall), tint(new THREE.BoxGeometry(0.72, 0.045, 0.78).rotateZ(-0.24).translate(L / 2 + 0.33, 0.52, -0.08), roof))
  return mergeGeometries(g)!
}
/** 阔叶树：一根树干，几团不规则的树冠，颜色上浅下深 */
function treeGeo() {
  const g: THREE.BufferGeometry[] = [tint(new THREE.CylinderGeometry(0.035, 0.06, 0.5, 7).translate(0, 0.25, 0), '#5d4a38')]
  const blobs: [number, number, number, number][] = [[0, 0.78, 0, 0.34], [0.2, 0.66, 0.08, 0.24], [-0.2, 0.68, -0.06, 0.25], [0.04, 0.64, -0.22, 0.23], [-0.06, 0.62, 0.22, 0.23], [0.06, 1.02, 0.03, 0.22]]
  blobs.forEach(([x, y, z, r], k) => {
    const s = new THREE.IcosahedronGeometry(1, 3), p = s.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color('#2f4a22'), b = new THREE.Color('#6b8440'), c = new THREE.Color()
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), n = 1 + 0.12 * Math.sin(X * 7 + k) * Math.sin(Y * 8 + k * 2) + 0.1 * Math.sin(Z * 9 + X * 5)
      p.setXYZ(i, x + X * r * n, y + Y * r * n * 0.86, z + Z * r * n); c.copy(a).lerp(b, Math.max(0, Math.min(1, (y + Y * r - 0.45) * 1.3 + (n - 1) * 1.4))); col.set([c.r, c.g, c.b], i * 3)
    }
    s.computeVertexNormals(); s.deleteAttribute('uv'); s.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.push(s)
  })
  return mergeGeometries(g)!
}
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 })
let house: THREE.BufferGeometry[] | null = null, tree: THREE.BufferGeometry | null = null
export interface Spot3 { x: number; y: number; z: number; r: number; s: number }
export function Trees({ at }: { at: Spot3[] }) {
  const m = useMemo(() => {
    tree ??= treeGeo(); const im = new THREE.InstancedMesh(tree, MAT, at.length), o = new THREE.Object3D(), c = new THREE.Color()
    at.forEach((t, i) => { o.position.set(t.x, t.y - 0.03, t.z); o.rotation.set(0, t.r, 0); o.scale.set(t.s, t.s * (0.9 + 0.25 * Math.abs(Math.sin(i * 3.1))), t.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setHSL(0.24, 0.12, 0.72 + 0.2 * Math.abs(Math.sin(i * 7.7)))) })
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; return im
  }, [at])
  return <primitive object={m} />
}
/** 还没定下来的村子：半透明的房子 */
const GHOST = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, transparent: true, opacity: 0.62, emissive: '#fff2cf', emissiveIntensity: 0.14 })
/** 一个村子：十来座农舍围着一块晒场，房前屋后有树 */
export function Village({ data, x, z, dir = 0, spread = 1, n = 12, scale = 1, narrow = 0, ghost = false }: { data: Data; x: number; z: number; dir?: number; spread?: number; n?: number; scale?: number; narrow?: number; ghost?: boolean }) {
  const { houses, trees } = useMemo(() => {
    const houses: Spot3[] = [], trees: Spot3[] = [], c = Math.cos(dir), s = Math.sin(dir)
    for (let k = 0; k < n; k++) {
      const row = k % 2 ? 1 : -1, u = (Math.floor(k / 2) - (n / 2 - 1) / 2) * 2.5 + (k % 3) * 0.3, w = row * (1.5 + (k % 4) * 0.35) + (k % 5 === 4 && !narrow ? row * 1.9 : 0), fw = narrow ? w * narrow : w, X = x + (u * c - fw * s) * spread * scale, Z = z + (u * s + fw * c) * spread * scale
      houses.push({ x: X, y: groundY(data, X, Z), z: Z, r: -dir + (k % 3 - 1) * 0.16 + (row < 0 ? 0 : Math.PI), s: scale * (0.9 + (k % 3) * 0.1) })
      if (k % 2 === 0 || !narrow) { const tx = X + 1.25 * scale * (k % 2 ? 1 : -1), tz = Z - 0.9 * scale; trees.push({ x: tx, y: groundY(data, tx, tz), z: tz, r: k, s: scale * (0.85 + (k % 4) * 0.16) }) }
    }
    return { houses, trees }
  }, [data, x, z, dir, spread, n, scale, narrow])
  house ??= [houseGeo('#e9e2d3', '#555b60'), houseGeo('#d8c3a0', '#6a5248')]
  const meshes = useMemo(() => [0, 1].map(v => { const l = houses.filter((_, i) => (i % 3 === 2 ? 1 : 0) === v), im = new THREE.InstancedMesh(house![v], ghost ? GHOST : MAT, l.length), o = new THREE.Object3D(); l.forEach((h, i) => { o.position.set(h.x, h.y, h.z); o.rotation.set(0, h.r, 0); o.scale.setScalar(h.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix) }); im.castShadow = true; im.receiveShadow = !ghost; im.frustumCulled = false; return im }), [houses, ghost])
  return <><primitive object={meshes[0]} /><primitive object={meshes[1]} />{!ghost && <Trees at={trees} />}</>
}

/** 水尺：红白相间的立杆，每格 1 m（m 是 1 m 画多高） */
export function Staff({ at, m, n = 8 }: { at: V3; m: number; n?: number }) {
  return <group position={at}>{Array.from({ length: n }, (_, k) => <mesh key={k} position={[0, (k + 0.5) * m, 0]} castShadow><boxGeometry args={[0.22, m, 0.07]} /><meshStandardMaterial color={k % 2 ? '#f2efe6' : '#c8372d'} roughness={0.6} /></mesh>)}</group>
}
/** 插在地上的标记：一根细杆，头上一颗球；可以点 */
export function Pin({ at, color = '#ffcf5c', h = 3, onClick, pulse = false }: { at: V3; color?: string; h?: number; onClick?: () => void; pulse?: boolean }) {
  const ball = useRef<THREE.Mesh>(null); useFrame(({ clock }) => { ball.current?.scale.setScalar(pulse ? 1 + 0.22 * Math.sin(clock.elapsedTime * 4) : 1) })
  const ev = onClick ? { onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onClick() }, onPointerOver: () => { document.body.style.cursor = 'pointer' }, onPointerOut: () => { document.body.style.cursor = '' } } : {}
  return (
    <group position={at} {...ev}>
      <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[0.06, 0.06, h, 8]} /><meshStandardMaterial color="#f4f1e8" roughness={0.5} /></mesh>
      <mesh ref={ball} position={[0, h, 0]} castShadow><sphereGeometry args={[0.42, 24, 16]} /><meshStandardMaterial color={color} roughness={0.35} emissive={color} emissiveIntensity={0.25} /></mesh>
      {onClick && <mesh position={[0, h * 0.6, 0]}><sphereGeometry args={[h * 0.75, 10, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>}
    </group>
  )
}
/** 量尺寸的线：两头有短横 */
export function Dim({ a, b, color = '#ffe9a8', r = 0.07 }: { a: V3; b: V3; color?: string; r?: number }) {
  const v = a[0] === b[0], cap = (p: V3): [V3, V3] => v ? [[p[0] - 0.7, p[1], p[2]], [p[0] + 0.7, p[1], p[2]]] : [[p[0], p[1] - 0.7, p[2]], [p[0], p[1] + 0.7, p[2]]], mat = <meshBasicMaterial color={color} toneMapped={false} />
  return <><Rod from={a} to={b} r={r}>{mat}</Rod>{[a, b].map((p, i) => { const [s, e] = cap(p); return <Rod key={i} from={s} to={e} r={r}>{mat}</Rod> })}</>
}
/** 一条贴着地面的带子：公路、路线、轮廓线。show 是画出来的比例 */
export function ribbon(pts: V3[], w: number, lift = 0.06) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), n = Math.max(40, pts.length * 4), pos: number[] = [], uv: number[] = [], idx: number[] = [], len = c.getLength()
  for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPointAt(t), d = c.getTangentAt(t), l = Math.hypot(d.x, d.z) || 1, sx = -d.z / l * w / 2, sz = d.x / l * w / 2; pos.push(p.x - sx, p.y + lift, p.z - sz, p.x + sx, p.y + lift, p.z + sz); uv.push(0, t * len, 1, t * len); if (i) { const a = i * 2 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals()
  const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) if (nn.getY(i) < 0) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i))
  return { g, curve: c, idx: idx.length }
}
let asphalt: THREE.CanvasTexture | null = null
function roadTex() {
  if (asphalt) return asphalt
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d')!
  g.fillStyle = '#4a4c4e'; g.fillRect(0, 0, 128, 256); for (let i = 0; i < 2600; i++) { const v = 55 + Math.random() * 50; g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.fillRect(Math.random() * 128, Math.random() * 256, 1.5, 1.5) }
  g.fillStyle = '#9a8c72'; g.fillRect(0, 0, 9, 256); g.fillRect(119, 0, 9, 256); g.fillStyle = '#e9e7df'; g.fillRect(13, 0, 4, 256); g.fillRect(111, 0, 4, 256); g.fillStyle = '#f0c64a'; g.fillRect(62, 0, 5, 150)
  asphalt = new THREE.CanvasTexture(c); asphalt.wrapT = THREE.RepeatWrapping; asphalt.repeat.set(1, 0.9); asphalt.anisotropy = 8; asphalt.colorSpace = THREE.SRGBColorSpace; return asphalt
}
export function Road({ road, show, w }: { road: ReturnType<typeof ribbon>; show: number; w: number }) {
  road.g.setDrawRange(0, Math.floor(road.idx * show / 6) * 6)
  const posts = useMemo(() => {                      // 外侧的护栏柱
    const n = Math.floor(road.curve.getLength() / 0.8), im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.3, 0.06), new THREE.MeshStandardMaterial({ color: '#e8e8e2', roughness: 0.5 }), n), o = new THREE.Object3D()
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = road.curve.getPointAt(t), d = road.curve.getTangentAt(t), l = Math.hypot(d.x, d.z) || 1, s = d.x > 0 ? 1 : -1; o.position.set(p.x - d.z / l * (w / 2) * s, p.y + 0.2, p.z + d.x / l * (w / 2) * s); o.updateMatrix(); im.setMatrixAt(i, o.matrix) }
    im.castShadow = true; im.frustumCulled = false; return im
  }, [road, w])
  posts.count = Math.floor(road.curve.getLength() / 0.8 * show)
  return <><mesh geometry={road.g} receiveShadow><meshStandardMaterial map={roadTex()} roughness={0.85} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} /></mesh><primitive object={posts} /></>
}
/** 卡车：车头、挡风玻璃、货箱、六个轮子。朝 +z 开 */
export function Truck({ s = 1 }: { s?: number }) {
  return (
    <group scale={s}>
      <RoundedBox args={[0.5, 0.48, 0.42]} radius={0.06} position={[0, 0.42, 0.56]} castShadow><meshPhysicalMaterial color="#c2452f" roughness={0.35} clearcoat={0.6} /></RoundedBox>
      <mesh position={[0, 0.52, 0.772]} rotation-x={-0.06}><planeGeometry args={[0.42, 0.18]} /><meshStandardMaterial color="#1d2a33" roughness={0.1} metalness={0.4} /></mesh>
      {[-1, 1].map(k => <mesh key={k} position={[k * 0.252, 0.53, 0.6]} rotation-y={k * Math.PI / 2}><planeGeometry args={[0.2, 0.15]} /><meshStandardMaterial color="#1d2a33" roughness={0.1} /></mesh>)}
      <mesh position={[0, 0.2, 0.05]} castShadow><boxGeometry args={[0.34, 0.08, 1.4]} /><meshStandardMaterial color="#2b2e31" roughness={0.6} /></mesh>
      <RoundedBox args={[0.54, 0.46, 0.94]} radius={0.02} position={[0, 0.49, -0.2]} castShadow><meshStandardMaterial color="#d8d4c6" roughness={0.6} /></RoundedBox>
      {Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[0, 0.49, -0.6 + i * 0.133]}><boxGeometry args={[0.555, 0.42, 0.02]} /><meshStandardMaterial color="#b9b4a4" roughness={0.7} /></mesh>)}
      {[-0.46, -0.2, 0.52].flatMap(z => [-1, 1].map(k => <group key={`${z}${k}`} position={[k * 0.24, 0.14, z]} rotation-z={Math.PI / 2}><mesh castShadow><cylinderGeometry args={[0.14, 0.14, 0.1, 20]} /><meshStandardMaterial color="#1b1c1d" roughness={0.9} /></mesh><mesh><cylinderGeometry args={[0.07, 0.07, 0.106, 14]} /><meshStandardMaterial color="#b8bbbd" metalness={0.7} roughness={0.4} /></mesh></group>))}
    </group>
  )
}

const tmp = { d: 0, y: 0, t: 0, side: 1 }
/** 混凝土重力坝：断面上窄下宽，坝顶有闸墩、闸门和启闭机房，坝面有竖向分缝。grow 从 0 长到 1 */
export function GravityDam({ data, grow }: { data: Data; grow: number }) {
  const [d, n, r] = useConcrete(0.12, 0.12), z0 = GORGE.dam
  const { cx, half, base } = useMemo(() => { near(RIVERS.v1, 0, z0, tmp); const row = Array.from({ length: 81 }, (_, i) => -20 + i * 0.5); let cx = 0, best = 99; for (const x of row) { const y = groundY(data, x, z0); if (y < best) { best = y; cx = x } } let half = 1; while (half < 12 && Math.min(groundY(data, cx - half, z0), groundY(data, cx + half, z0)) < -4.2) half += 0.25; return { cx, half: half + 1.4, base: best - 1 } }, [data, z0])
  const top = -4.2, H = top - base
  const geo = useMemo(() => { const s = new THREE.Shape([new THREE.Vector2(-0.6, 0), new THREE.Vector2(H * 0.42, 0), new THREE.Vector2(1.0, H - 2.4), new THREE.Vector2(1.0, H), new THREE.Vector2(-0.6, H)]); const g = new THREE.ExtrudeGeometry(s, { depth: half * 2, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(half, 0, 0); return g }, [H, half])
  const bays = Math.max(3, Math.round(half * 2 / 2.4))
  return (
    <group position={[cx, base - H * (1 - grow), z0]} visible={grow > 0.001}>
      <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial map={d} normalMap={n} roughnessMap={r} color="#d3d0c6" /></mesh>
      {Array.from({ length: bays + 1 }, (_, i) => { const x = -half + i * 2 * half / bays; return <group key={i}>
        <RoundedBox args={[0.34, 2.1, 2.1]} radius={0.05} position={[x, H + 0.6, 0.25]} castShadow><meshStandardMaterial color="#a5a297" roughness={0.85} /></RoundedBox>
        <mesh position={[x, H * 0.46, H * 0.235]} rotation-x={-Math.atan2(H * 0.42 - 1, H - 2.4)}><boxGeometry args={[0.05, H * 0.86, 0.05]} /><meshStandardMaterial color="#8d8a80" roughness={1} /></mesh>
      </group> })}
      {Array.from({ length: bays }, (_, i) => { const x = -half + (i + 0.5) * 2 * half / bays; return <mesh key={i} position={[x, H + 0.7, 0.5]} castShadow><boxGeometry args={[2 * half / bays - 0.34, 1.6, 0.12]} /><meshStandardMaterial color="#3f6f8c" metalness={0.5} roughness={0.45} /></mesh> })}
      <RoundedBox args={[half * 2, 0.22, 1.7]} radius={0.05} position={[0, H + 1.72, 0.2]} castShadow receiveShadow><meshStandardMaterial color="#9c998e" roughness={0.8} /></RoundedBox>
      {Array.from({ length: bays }, (_, i) => <RoundedBox key={i} args={[0.8, 0.6, 0.8]} radius={0.06} position={[-half + (i + 0.5) * 2 * half / bays, H + 2.1, 0.1]} castShadow><meshStandardMaterial color="#c4bfb0" roughness={0.6} /></RoundedBox>)}
    </group>
  )
}

/** 钻机：四条腿的井架，里面一根钻杆；depth 是钻下去多深。旁边立着提上来的岩芯 */
export const LAYER_COL = ['#6b6360', '#a9a596', '#a5644a', '#d0b482', '#8a9278']
export function Rig({ at, depth, core }: { at: V3; depth: number; core: number | null }) {
  const H = 5.4, spin = useRef<THREE.Group>(null); useFrame((_, dt) => { if (spin.current && depth > 0 && depth < 1) spin.current.rotation.y += dt * 9 })
  const leg = (sx: number, sz: number): [V3, V3] => [[sx * 0.85, 0, sz * 0.85], [sx * 0.2, H, sz * 0.2]], paint = <meshStandardMaterial color="#d9772b" metalness={0.3} roughness={0.5} />
  const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  const legs = [leg(-1, -1), leg(1, -1), leg(1, 1), leg(-1, 1)]
  return (
    <group position={at}>
      <RoundedBox args={[2.2, 0.24, 2.2]} radius={0.04} position={[0, 0.12, 0]} castShadow receiveShadow><meshStandardMaterial color="#474c50" metalness={0.5} roughness={0.5} /></RoundedBox>
      {legs.map(([a, b], i) => <Rod key={i} from={a} to={b} r={0.06}>{paint}</Rod>)}
      {[0.25, 0.5, 0.75].flatMap(t => legs.map(([a, b], i) => { const [c, e] = legs[(i + 1) % 4]; return <group key={`${t}${i}`}><Rod from={lerp(a, b, t)} to={lerp(c, e, t)} r={0.03}>{paint}</Rod><Rod from={lerp(a, b, t - 0.25)} to={lerp(c, e, t)} r={0.025}>{paint}</Rod></group> }))}
      <mesh position={[0, H + 0.1, 0]} castShadow><boxGeometry args={[0.6, 0.22, 0.5]} /><meshStandardMaterial color="#3a3e42" roughness={0.5} /></mesh>
      <group ref={spin}><mesh position={[0, H * 0.75 - depth * 2.4 - 0.9, 0]}><cylinderGeometry args={[0.07, 0.07, H * 0.9, 12]} /><Metal kind="steel" grain="turned" /></mesh><mesh position={[0, H * 0.82 - depth * 2.4, 0]}><boxGeometry args={[0.34, 0.4, 0.34]} /><meshStandardMaterial color="#c8372d" roughness={0.4} /></mesh></group>
      {/* 提上来的岩芯：一截圆柱，颜色就是打到的那一层 */}
      {core && <group position={[2.0, 0, 0.5]}>{[0, 1, 2].map(k => <mesh key={k} position={[0, 0.62 + k * 1.08, 0]} castShadow><cylinderGeometry args={[0.42, 0.42, 1.04, 28]} /><meshStandardMaterial color={LAYER_COL[core - 1]} roughness={0.85} /></mesh>)}<mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.62, 0.66, 0.12, 28]} /><meshStandardMaterial color="#8a6a45" roughness={0.8} /></mesh></group>}
    </group>
  )
}

/** 白色搪瓷取样盘：蓝边，盘里是实体的颗粒。d 是粒径（mm） */
export function Tray({ at, d, s = 1, mixed = false }: { at: V3; d: number; s?: number; mixed?: boolean }) {
  const dish = useMemo(() => shell([[0, 0], [1.5, 0], [1.62, 0.06], [1.95, 0.52], [2.06, 0.55]], 0.05), [])
  const rim = useMemo(() => lathe([[1.99, 0.5], [2.1, 0.53], [2.1, 0.58], [1.99, 0.58], [1.96, 0.55]], { closed: true }), [])
  const grains = useMemo(() => {
    const r = mixed ? 0.16 : d >= 10 ? 0.36 : d >= 3 ? 0.2 : d >= 0.9 ? 0.085 : d >= 0.2 ? 0.05 : 0; if (!r) return null
    const base = new THREE.IcosahedronGeometry(1, 2), p = base.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.1 * Math.sin(p.getX(i) * 4 + 1) * Math.cos(p.getZ(i) * 3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.72, p.getZ(i) * k * 0.86) } base.computeVertexNormals()
    const n = Math.min(2600, Math.round(2.6 / (r * r) * (mixed ? 2.6 : 1.35))), im = new THREE.InstancedMesh(base, new THREE.MeshStandardMaterial({ roughness: mixed || d > 2 ? 0.7 : 0.95 }), n), o = new THREE.Object3D(), c = new THREE.Color()
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, pal = d > 2 || mixed ? ['#8d8a84', '#b9b1a2', '#6f6a66', '#a2836a', '#d1cabb'] : ['#d8bd8a', '#c9a972', '#e2cda2']
    for (let i = 0; i < n; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * (1.62 - r * 0.4), k = r * (mixed ? Math.pow(rnd(), 5) * 4.6 + 0.2 : 0.75 + rnd() * 0.5); o.position.set(Math.cos(a) * q, 0.12 + k * 0.4 + rnd() * 0.28 * (1 - q / 2.2), Math.sin(a) * q); o.rotation.set(rnd() * 0.8, rnd() * 6, rnd() * 0.8); o.scale.setScalar(k); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(pal[Math.floor(rnd() * pal.length)]).multiplyScalar(0.85 + rnd() * 0.25)) }
    im.castShadow = im.receiveShadow = true; return im
  }, [d, mixed])
  return (
    <group position={at} scale={s}>
      <mesh geometry={dish} castShadow receiveShadow><meshPhysicalMaterial color="#f1f0ea" roughness={0.25} clearcoat={0.7} /></mesh>
      <mesh geometry={rim}><meshPhysicalMaterial color="#274a86" roughness={0.25} clearcoat={0.7} /></mesh>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[1.66, 1.58, 0.16, 40]} /><meshStandardMaterial color={d < 0.1 ? '#6d5f4b' : mixed ? '#8f8777' : d > 2 ? '#9c9484' : '#cfb17c'} roughness={d < 0.1 ? 0.45 : 1} /></mesh>
      {d < 0.1 && <mesh position={[0.1, 0.27, 0]} scale={[1, 0.16, 1]}><sphereGeometry args={[1.3, 32, 16]} /><meshStandardMaterial color="#75664f" roughness={0.4} /></mesh>}
      {grains && <primitive object={grains} />}
    </group>
  )
}

/** 标本台：靠画面底部的一条长托台，正面一直落到画面外面 */
export function Bench({ at, w = 26, children }: { at: V3; w?: number; children?: ReactNode }) {
  const D = 7
  return (
    <group position={at}>
      <RoundedBox args={[w, 0.5, D]} radius={0.12} position={[0, -0.25, 0]} castShadow receiveShadow><meshStandardMaterial color="#5c6a62" roughness={0.75} /></RoundedBox>
      <RoundedBox args={[w + 0.3, 0.34, D + 0.3]} radius={0.12} position={[0, -0.36, 0]}><Metal kind="aluminum" grain="brushed" /></RoundedBox>
      <RoundedBox args={[w - 0.5, 9, D - 0.6]} radius={0.15} position={[0, -4.9, 0]}><meshStandardMaterial color="#39423f" roughness={0.8} /></RoundedBox>
      {children}
    </group>
  )
}
/** 地质锤：一头方一头尖，木柄 */
export const Hammer = (p: { position: V3; rotation?: V3 }) => {
  const tip = useMemo(() => new THREE.ConeGeometry(0.34, 1.5, 4).rotateY(Math.PI / 4).rotateZ(-Math.PI / 2), [])
  return <group {...p}><mesh position={[0, 0, 0]} rotation-x={Math.PI / 2} castShadow><capsuleGeometry args={[0.2, 4.2, 6, 14]} /><meshStandardMaterial color="#2f6ea3" roughness={0.6} /></mesh><group position={[0, 0.05, -2.5]}><RoundedBox args={[1.5, 0.5, 0.5]} radius={0.06} position={[-0.5, 0, 0]} castShadow><Metal kind="steel" grain="brushed" /></RoundedBox><mesh geometry={tip} position={[0.98, 0, 0]} castShadow><Metal kind="steel" grain="brushed" /></mesh></group></group>
}
/** 放大镜 */
export const Loupe = (p: { position: V3; rotation?: V3 }) => <group {...p}><mesh rotation-x={Math.PI / 2} castShadow><torusGeometry args={[0.9, 0.1, 14, 44]} /><Metal kind="steel" grain="turned" /></mesh><mesh rotation-x={Math.PI / 2}><circleGeometry args={[0.88, 40]} /><meshPhysicalMaterial color="#dff1f5" transparent opacity={0.28} roughness={0.03} side={THREE.DoubleSide} /></mesh><mesh position={[1.75, 0, 0]} rotation-z={Math.PI / 2} castShadow><capsuleGeometry args={[0.15, 1.4, 6, 14]} /><meshStandardMaterial color="#26211d" roughness={0.4} /></mesh></group>
