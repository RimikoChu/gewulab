// 地形和水：一整块高度场网格（峡谷一带格子密），按高度和坡度上色：台地是戈壁砾石，峡谷两壁是一层层的红砂岩，
// 北面山脊是枯草坡，高处有雪；坝上游的水库、坝下的河、东边的高原湖、河谷里的农田；最远处一圈灰蓝的远山。
// 网格分几段在空闲时生成，进页面不卡。
import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { useRipple } from '@/lab-kit'
import { DAM, LAKE, PH, riverX, terrain, fbm } from './layout'
import { fieldTex, gravelTex, rep } from './mats'

/** 一段一段排开的坐标：[起点, 终点, 步长] */
const axis = (parts: [number, number, number][]) => {
  const out: number[] = []
  for (const [a, b, s] of parts) for (let v = a; v < b - 1e-6; v += s) out.push(v)
  out.push(parts[parts.length - 1][1])
  return out
}
const XS = axis([[-3400, -1500, 50], [-1500, -1300, 20], [-1300, -820, 5], [-820, -600, 10], [-600, 700, 16], [700, 1100, 25], [1100, 4200, 50]])
const ZS = axis([[-2800, -1000, 40], [-1000, -400, 9], [-400, 640, 8], [640, 1000, 16], [1000, 2400, 50]])

const C = {
  gobi: new THREE.Color('#a39274'), gobi2: new THREE.Color('#8c7d63'),
  meadow: new THREE.Color('#7f8452'), meadow2: new THREE.Color('#6b6a44'), dry: new THREE.Color('#9a8e62'),
  rock: new THREE.Color('#7b7670'), rock2: new THREE.Color('#9a948c'), red: new THREE.Color('#8a5f4a'), red2: new THREE.Color('#a8785c'),
  snow: new THREE.Color('#eef0f2'), wet: new THREE.Color('#6f8550'), bank: new THREE.Color('#7d7c54'),
  haze: new THREE.Color('#9fb0c0'),
}
/** 一个点的颜色：基地中部的台地是戈壁砾石，四周是一片片绿褐的高原草甸，坡陡处露出灰色裸岩，峡谷两壁是一层层的红砂岩，
 * 高处积雪，湖边湿地发绿；再按坡向烘进明暗，越远越偏蓝灰 */
const SUNV = new THREE.Vector3(0.812, 0.334, 0.478)
function shade(x: number, y: number, z: number, slope: number, c: THREE.Color, ndl = 1) {
  const n = fbm(x * 0.008, z * 0.008), n2 = fbm(x * 0.04 + 3, z * 0.04), n3 = fbm(x * 0.15 + 7, z * 0.15 - 2)
  // 台地中部是戈壁，往外渐渐变成草甸
  const core = Math.max(Math.abs(x + 150) / 820, Math.abs(z - 120) / 560)
  const gobi = Math.max(0, Math.min(1, (1.15 - core) * 3 + (n - 0.5) * 1.5))
  c.copy(C.meadow).lerp(C.meadow2, n2).lerp(C.dry, Math.max(0, n - 0.45) * 1.4)
  c.lerp(C.gobi.clone().lerp(C.gobi2, n2), gobi)
  if (y < -40 && x < -700) c.copy(C.bank).lerp(C.meadow, n * 0.6)
  // 陡坡露岩：峡谷一带是红砂岩，带一层层的层理；别处是灰色裸岩
  const rockK = Math.min(1, Math.max(0, (slope - 0.26 - 0.08 * n) * 4))
  if (rockK > 0) {
    const canyon = x < -760 && y < 200
    const band = 0.5 + 0.5 * Math.sin(y * 0.55 + n * 2.5) * Math.sin(y * 0.13 + 1)
    const r = canyon ? C.red.clone().lerp(C.red2, band) : C.rock.clone().lerp(C.rock2, n3 * 0.7 + band * 0.3)
    if (canyon) r.multiplyScalar(0.82 + 0.3 * (Math.sin(y * 1.7 + n2 * 4) > 0.6 ? 0 : 1) * 0.6)
    c.lerp(r, rockK)
  }
  if (y > 430 + 60 * n && slope < 0.55) c.lerp(C.snow, Math.min(0.92, (y - 430 - 60 * n) / 110))
  const dl = Math.hypot((x - LAKE.x) / 1.25, z - LAKE.z)
  if (dl < LAKE.r * 1.35) c.lerp(C.wet, 0.6 * (1 - Math.max(0, (dl - LAKE.r) / (LAKE.r * 0.35))))
  // 细碎的深浅：一小块一小块的草和石
  c.multiplyScalar(0.88 + 0.24 * n3)
  // 把阳光的明暗烘进颜色里，背阴的坡暗下去，山的起伏才看得出
  c.multiplyScalar(0.55 + 0.6 * ndl)
  // 空气透视：离基地中心越远越淡、越偏蓝灰
  const far = Math.min(1, Math.max(0, (Math.hypot(x + 200, z + 100) - 1300) / 2600))
  c.lerp(C.haze, 0.7 * far)
}

/** 整块地形网格：挂上以后分几段生成 */
export function Terrain({ show = true }: { show?: boolean }) {
  const [geo, setGeo] = useState<THREE.BufferGeometry | null>(null)
  useEffect(() => {
    const nx = XS.length, nz = ZS.length, N = nx * nz
    const pos = new Float32Array(N * 3), uv = new Float32Array(N * 2)
    let row = 0, timer = 0, alive = true
    // 每次算一部分行，留出空隙给页面渲染
    const step = () => {
      if (!alive) return
      const end = Math.min(nz, row + 36)
      for (; row < end; row++) { const z = ZS[row]; for (let i = 0; i < nx; i++) { const x = XS[i], k = row * nx + i; pos[k * 3] = x; pos[k * 3 + 1] = terrain(x, z); pos[k * 3 + 2] = z; uv[k * 2] = x / 7; uv[k * 2 + 1] = z / 7 } }
      if (row < nz) { timer = window.setTimeout(step, 16); return }
      const idx = new Uint32Array((nx - 1) * (nz - 1) * 6); let q = 0
      for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1))
      g.computeVertexNormals()
      timer = window.setTimeout(() => {
        if (!alive) return
        const n = g.attributes.normal, col = new Float32Array(N * 3), c = new THREE.Color()
        for (let k = 0; k < N; k++) { const ndl = Math.max(0, n.getX(k) * SUNV.x + n.getY(k) * SUNV.y + n.getZ(k) * SUNV.z) / 0.334 * 0.5; shade(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2], 1 - n.getY(k), c, Math.min(1.4, ndl)); col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b }
        // 陡坡上的贴图坐标改用高度，岩壁上的纹理才不会被拉成一道道竖纹
        for (let k = 0; k < N; k++) if (n.getY(k) < 0.7) { uv[k * 2] = (pos[k * 3] + pos[k * 3 + 2]) / 7; uv[k * 2 + 1] = pos[k * 3 + 1] / 7 }
        g.attributes.uv.needsUpdate = true
        g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeBoundingSphere()
        setGeo(g)
      }, 16)
    }
    timer = window.setTimeout(step, 30)
    return () => { alive = false; clearTimeout(timer) }
  }, [])
  const map = useMemo(() => gravelTex(), [])
  if (!geo) return null
  return <group visible={show}>
    <mesh geometry={geo} receiveShadow><meshStandardMaterial map={map} vertexColors roughness={0.97} envMapIntensity={0.35} /></mesh>
    <FarRange />
  </group>
}

/** 最远处一圈灰蓝的山：只有轮廓，让近处的山退到中景 */
function FarRange() {
  const geo = useMemo(() => {
    const pos: number[] = [], idx: number[] = [], col: number[] = [], n = 260, R = 7000
    const base = new THREE.Color('#a9b6c2'), top = new THREE.Color('#d6dde3')
    for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R * 0.85
      const west = Math.max(0, -Math.cos(a)), hgt = 500 + 700 * fbm(i * 0.08, 2.1) * (0.4 + 0.9 * west) + 160 * fbm(i * 0.27, 6.3)
      pos.push(x, -150, z, x, hgt, z)
      col.push(base.r, base.g, base.b); const tc = base.clone().lerp(top, west * 0.7); col.push(tc.r, tc.g, tc.b)
      if (i < n) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g
  }, [])
  return <mesh geometry={geo}><meshBasicMaterial vertexColors fog={false} side={THREE.DoubleSide} transparent opacity={0.55} depthWrite={false} /></mesh>
}

/** 坝的轴线：圆心在坝下游 R 处的一段圆弧。θ 是从中线量的角，r 是到圆心的距离 */
export const ARCH = { R: 300, cx: DAM.x, cz: DAM.z + 300 }
export const archPt = (r: number, th: number): [number, number] => [ARCH.cx + r * Math.sin(th), ARCH.cz - r * Math.cos(th)]

const waterMat = (normal: THREE.Texture, color: string, opacity = 0.92) => <meshPhysicalMaterial color={color} normalMap={normal} normalScale={new THREE.Vector2(0.5, 0.5)} roughness={0.08} metalness={0.05} transparent opacity={opacity} envMapIntensity={1} />

/** 水：坝上游的水库（水位 levelUp）、坝下的河（水位 −58）、高原湖、河谷里的农田 */
export function Waters({ levelUp = DAM.up, show = true }: { levelUp?: number; show?: boolean }) {
  const normal = useRipple([80, 80], 0.01)
  const res = useMemo(() => {
    const s = new THREE.Shape(), pts: [number, number][] = []
    for (let i = 0; i <= 40; i++) pts.push(archPt(ARCH.R + 6, -0.95 + 1.31 * i / 40))
    s.moveTo(pts[0][0], -pts[0][1]); for (const [x, z] of pts) s.lineTo(x, -z)
    s.lineTo(pts[pts.length - 1][0], -(-1600)); s.lineTo(-1900, -(-1600)); s.lineTo(-1900, -pts[0][1]); s.closePath()
    const g = new THREE.ShapeGeometry(s, 4); g.rotateX(-Math.PI / 2)
    const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 40, p.getZ(i) / 40)
    return g
  }, [])
  /** 顺着河中线的一条带子：z 从 z0 到 z1，左右各 w */
  const strip = (z0: number, z1: number, w0: number, w1: number, n = 60) => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = []
    for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n, cx = riverX(z); pos.push(cx + w0, 0, z, cx + w1, 0, z); uv.push((cx + w0) / 40, z / 40, (cx + w1) / 40, z / 40); if (i < n) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g
  }
  const river = useMemo(() => strip(PH.z1 + 1, 2400, -62, 62, 120), [])   // eslint-disable-line react-hooks/exhaustive-deps
  const fieldsL = useMemo(() => strip(160, 640, -205, -52, 40), [])        // eslint-disable-line react-hooks/exhaustive-deps
  const fieldsR = useMemo(() => strip(160, 640, 52, 205, 40), [])          // eslint-disable-line react-hooks/exhaustive-deps
  const ft = useMemo(() => rep(fieldTex(), 0.35, 0.35), [])
  return <group visible={show}>
    <mesh geometry={res} position-y={levelUp} receiveShadow>{waterMat(normal, '#2c5f73')}</mesh>
    <mesh geometry={river} position-y={DAM.down} receiveShadow>{waterMat(normal, '#3a6c70')}</mesh>
    <mesh geometry={fieldsL} position-y={-53.85} receiveShadow><meshStandardMaterial map={ft} roughness={0.95} polygonOffset polygonOffsetFactor={-2} /></mesh>
    <mesh geometry={fieldsR} position-y={-53.85} receiveShadow><meshStandardMaterial map={ft} roughness={0.95} polygonOffset polygonOffsetFactor={-2} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[LAKE.x, LAKE.y, LAKE.z]} scale={[1.25, 1, 1]} receiveShadow><circleGeometry args={[LAKE.r * 1.02, 72]} />{waterMat(normal, '#3d7486')}</mesh>
  </group>
}
