// 放大出来的世界：一大片朝镜头剖开的细胞膜（磷脂双分子层、嵌在里面的几种蛋白质、糖被），膜下面细胞质里的线粒体、高尔基体、细胞骨架；
// 另有一只正在融合的细胞（第 4 课）。膜沿 x 摆，上面是细胞外，下面是细胞质；剖面在 z = 0，镜头在 +z 一侧。
// 会动的部分（载体蛋白开合、泵的循环、线粒体的亮度、膜右端的囊泡）读模块里的 live：哪一课在用，就由那一课每帧写进去；离开这一课时放回默认。
// 分子的大小、数量和形状都是示意，不按比例。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rng, useLazy, type V3 } from './kit'
import { FUSE, MEM } from './world'

// ---------- 尺寸和位置（相对 MEM） ----------
/** 磷脂分子：头的半径、上下两层头的高度、排列的间距 */
export const LIP = { head: 0.22, y: 0.98, step: 0.46 }
/** 主膜的范围（x），右边一段（胞吞胞吐）另做 */
export const SLAB = { x0: -25, x1: 15.4, z0: -10, z1: 0, x2: 36 }
/** 各种蛋白质在膜上的位置（x）和占的半径 */
export const PROT = {
  peri: { x: -19.5, r: 0.9 }, part: { x: -16.2, r: 1.0 }, trans: { x: -12.6, r: 1.15 },
  aqua: { x: -6.8, r: 1.0 }, carrier: { x: -2.2, r: 1.2 }, carrier2: { x: 1.6, r: 1.2 },
  pump: { x: 8.8, r: 1.45 },
}
export const PZ = -0.35          // 蛋白质的中心离剖面多远（略靠里，正好露出整个）
/** 线粒体、高尔基体、囊泡出芽处 */
export const MITO: V3 = [12.6, -5.6, -2.6], GOLGI: V3 = [26, -11.2, -5], VES = { x: 20.6, r: 2.1 }
/** 融合细胞的半径 */
export const FUSE_R = 3.6

/** 各课往这里写会动的部分的状态（每帧读）。默认值就是没人用时的样子 */
export const live = {
  carrier: 0,        // 载体蛋白：0 朝外开口，1 朝里开口
  carrier2: 0,       // 第二个载体蛋白长出来了多少（0–1，转运蛋白加倍时）
  pump: 0,           // 钾离子泵：0 朝外开口，1 朝里开口
  mito: 0.6,         // 线粒体的亮度（0–1）：供能多少
  ves: { cy: VES.r + LIP.y + 0.05, free: false, dx: 0 },   // 囊泡中心的高度（相对膜中线）；free 为真时囊泡已经脱离
  glow: '' as string, // 第 4 课正在认的那一种成分
}
export const resetLive = () => { live.carrier = 0; live.carrier2 = 0; live.pump = 0; live.mito = 0.6; live.ves.cy = VES.r + LIP.y + 0.05; live.ves.free = false; live.ves.dx = 0; live.glow = '' }

// ---------- 材质 ----------
const HEAD = '#eaa27a', TAIL = '#f4e3a6'
/** 让磷脂分子在各自的那一层里轻轻漂：顶点着色器里按每个分子的种子偏移一点 */
const wobble = { value: 0 }
function fluid(m: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial, amp = 0.07) {
  m.onBeforeCompile = s => {
    s.uniforms.uTime = wobble
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;\nattribute float aSeed;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed.x += sin(uTime * 0.9 + aSeed * 6.283) * ${amp.toFixed(3)};\ntransformed.z += cos(uTime * 0.7 + aSeed * 4.1) * ${amp.toFixed(3)};`)
  }
  m.customProgramCacheKey = () => `fluid${amp}`
  return m
}
const headMat = () => fluid(new THREE.MeshPhysicalMaterial({ color: HEAD, roughness: 0.42, sheen: 0.6, sheenColor: new THREE.Color('#ffe2c8'), emissive: '#3a1608', emissiveIntensity: 0.35 }))
const tailMat = () => fluid(new THREE.MeshStandardMaterial({ color: TAIL, roughness: 0.55, emissive: '#3a3010', emissiveIntensity: 0.3 }))

/** 两条尾巴合成一个几何体：从头下面往膜中间伸，末端略分开、带一点弯 */
function tailGeo() {
  const mk = (dx: number, bend: number) => { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(dx * 0.6, 0, 0), new THREE.Vector3(dx, -0.3, bend * 0.5), new THREE.Vector3(dx * 1.2 + bend, -0.62, bend)]); return new THREE.TubeGeometry(c, 6, 0.055, 6) }
  return mergeGeometries([mk(-0.07, 0.03), mk(0.07, -0.05)])
}
const headGeo = () => new THREE.SphereGeometry(LIP.head, 12, 9)

/** 一片磷脂双分子层：在 x0..x1、z0..z1 的方格里排磷脂（有一点错位），挖掉蛋白质占的地方。返回每个分子的位置和朝向（上层 +1、下层 −1） */
function sheetLipids(x0: number, x1: number, z0: number, z1: number, holes: { x: number; z: number; r: number }[], seed: number) {
  const r = rng(seed), out: { x: number; z: number; up: number; seed: number }[] = []
  for (const up of [1, -1]) for (let z = z1 - LIP.step * 0.5; z > z0; z -= LIP.step * 0.88) {
    const row = Math.round((z1 - z) / (LIP.step * 0.88))
    for (let x = x0 + (row % 2) * LIP.step * 0.5; x < x1; x += LIP.step) {
      const px = x + (r() - 0.5) * 0.08, pz = z + (r() - 0.5) * 0.08
      if (holes.some(h => Math.hypot(px - h.x, pz - h.z) < h.r)) continue
      out.push({ x: px, z: pz, up, seed: r() })
    }
  }
  return out
}
/** 把一批磷脂做成两个实例网格（头、尾），带每个分子的种子 */
function lipidMeshes(list: { x: number; z: number; up: number; seed: number }[]) {
  const heads = new THREE.InstancedMesh(headGeo(), headMat(), list.length), tails = new THREE.InstancedMesh(tailGeo(), tailMat(), list.length)
  const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), seeds = new Float32Array(list.length)
  list.forEach((l, i) => {
    seeds[i] = l.seed
    M4.compose(p.set(l.x, l.up * LIP.y, l.z), q.identity(), one); heads.setMatrixAt(i, M4)
    q.setFromEuler(e.set(l.up > 0 ? 0 : Math.PI, l.seed * 6.28, 0)); M4.compose(p.set(l.x, l.up * (LIP.y - 0.16), l.z), q, one); tails.setMatrixAt(i, M4)
  })
  for (const m of [heads, tails]) { m.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1)); m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false }
  return { heads, tails }
}

// ---------- 蛋白质 ----------
/** 一团蛋白质：一串互相重叠的小球拼成的疙瘩（像蛋白质的折叠），合成一个几何体 */
export function blobGeo(balls: [number, number, number, number][], detail = 16) {
  return mergeGeometries(balls.map(([x, y, z, rr]) => { const g = new THREE.SphereGeometry(rr, detail, Math.round(detail * 0.7)); g.translate(x, y, z); return g }))
}
/** 一根螺旋：竖着的一段，表面有一圈圈的螺纹（像 α 螺旋） */
function helixGeo(h: number, r: number) {
  const g = new THREE.CylinderGeometry(r, r, h, 14, 24, false), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + 0.12 * Math.sin(y * 9 + Math.atan2(p.getZ(i), p.getX(i))); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k) }
  g.computeVertexNormals(); return g
}
/** 一圈螺旋围成的桶：n 根，围成半径 R；open 留不留中间的孔 */
function barrelGeo(n: number, R: number, h: number, r: number, tilt = 0.12) {
  return mergeGeometries(Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2, g = helixGeo(h * (0.92 + 0.08 * Math.sin(i * 2.3)), r)
    g.rotateZ(tilt * Math.sin(a * 2)); g.rotateX(tilt * Math.cos(a)); g.translate(Math.cos(a) * R, 0, Math.sin(a) * R); return g
  }))
}
const protMat = (c: string, glow = 0) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.5, sheen: 0.7, sheenColor: new THREE.Color('#ffffff'), emissive: c, emissiveIntensity: 0.12 + glow })

/** 水通道蛋白：六根螺旋围成的桶，中间一条窄孔 */
function Aquaporin() {
  const g = useMemo(() => barrelGeo(6, 0.62, 2.7, 0.3), [])
  return <mesh geometry={g} position={[PROT.aqua.x, 0, PZ]} material={useMemo(() => protMat('#3f9fd0'), [])} />
}
/** 载体蛋白：左右两瓣，绕中间一根轴摇摆——朝外开口时上面张开，朝里开口时下面张开。phase 0–1 */
function Carrier({ x, k, color, scale = 1, which }: { x: number; k: number; color: string; scale?: number; which: 'carrier' | 'carrier2' | 'pump' }) {
  const half = useMemo(() => blobGeo([[0.42, 0.95, 0, 0.42], [0.5, 0.35, 0.1, 0.46], [0.46, -0.3, -0.05, 0.47], [0.4, -0.95, 0.05, 0.42], [0.78, 0.6, -0.2, 0.3], [0.8, -0.55, 0.15, 0.3], [0.35, 0.1, -0.35, 0.34]]), [])
  const mat = useMemo(() => protMat(color), [color])
  const L = useRef<THREE.Group>(null), R = useRef<THREE.Group>(null), root = useRef<THREE.Group>(null)
  useFrame(() => {
    const t = which === 'pump' ? live.pump : live.carrier, a = 0.2 * (1 - 2 * t)     // 正：上面张开；负：下面张开
    if (L.current) L.current.rotation.z = a; if (R.current) R.current.rotation.z = -a
    if (root.current) { const s = which === 'carrier2' ? live.carrier2 : 1; root.current.scale.setScalar(Math.max(0.001, s) * scale); root.current.visible = s > 0.01 }
  })
  return <group ref={root} position={[x, 0, PZ]}>
    <group ref={L}><mesh geometry={half} material={mat} scale={[-1, 1, 1]} position-x={-0.05} /></group>
    <group ref={R}><mesh geometry={half} material={mat} position-x={0.05} /></group>
  </group>
}
/** 钾离子泵：比载体蛋白大一圈，细胞质一侧多一个能结合 ATP 的结构域 */
function Pump() {
  const dom = useMemo(() => blobGeo([[0, -1.85, 0.1, 0.62], [0.55, -2.05, -0.1, 0.5], [-0.45, -2.1, 0.15, 0.48], [0.1, -2.45, 0.05, 0.42]]), [])
  const mat = useMemo(() => protMat('#c95a7c'), [])
  return <group>
    <Carrier x={PROT.pump.x} k={0} color="#c95a7c" scale={1.18} which="pump" />
    <mesh geometry={dom} material={mat} position={[PROT.pump.x, 0, PZ]} />
  </group>
}
/** 第 4 课的三种位置的蛋白质：镶在表面、部分嵌入、贯穿；还有糖被 */
function Embedded() {
  const peri = useMemo(() => blobGeo([[0, 1.55, 0, 0.55], [0.5, 1.6, 0.15, 0.42], [-0.45, 1.5, -0.1, 0.45], [0.1, 1.95, 0, 0.38]]), [])
  const part = useMemo(() => blobGeo([[0, 0.9, 0, 0.62], [0.45, 0.6, 0.1, 0.5], [-0.4, 0.55, -0.1, 0.52], [0, 0.2, 0.1, 0.5], [0.1, 1.35, -0.1, 0.4]]), [])
  const trans = useMemo(() => barrelGeo(7, 0.7, 3.0, 0.3, 0.08), [])
  const cap = useMemo(() => blobGeo([[0, 1.65, 0, 0.6], [0.55, 1.5, 0.1, 0.4], [-0.5, 1.55, -0.1, 0.42], [0, -1.65, 0, 0.55], [0.5, -1.55, 0, 0.38]]), [])
  const mats = useMemo(() => ({ peri: protMat('#5fb77a'), part: protMat('#cfa63c'), trans: protMat('#5a84d6') }), [])
  const refs = { peri: useRef<THREE.Group>(null), part: useRef<THREE.Group>(null), trans: useRef<THREE.Group>(null) }
  useFrame(({ clock }) => {
    for (const k of ['peri', 'part', 'trans'] as const) {
      const g = refs[k].current; if (!g) continue
      const on = live.glow === k, m = mats[k]
      m.emissiveIntensity += ((on ? 0.55 + 0.2 * Math.sin(clock.elapsedTime * 4) : 0.12) - m.emissiveIntensity) * 0.15
    }
  })
  return <group>
    <group ref={refs.peri} position={[PROT.peri.x, 0.1, PZ]}><mesh geometry={peri} material={mats.peri} /></group>
    <group ref={refs.part} position={[PROT.part.x, 0.2, PZ]}><mesh geometry={part} material={mats.part} /></group>
    <group ref={refs.trans} position={[PROT.trans.x, 0, PZ]}><mesh geometry={trans} material={mats.trans} /><mesh geometry={cap} material={mats.trans} /></group>
  </group>
}
/** 糖被：伸向膜外的短糖链（一串小珠，末端分叉），长在贯穿的蛋白质和一些磷脂分子（糖脂）上 */
function glycoGeo() {
  const r = rng(41), gs: THREE.BufferGeometry[] = []
  const chain = (x: number, y: number, z: number, n: number) => {
    let px = x, py = y, pz = z, dx = (r() - 0.5) * 0.3, dz = (r() - 0.5) * 0.3
    for (let i = 0; i < n; i++) {
      const g = new THREE.SphereGeometry(0.15, 8, 6); g.translate(px, py, pz); gs.push(g)
      px += dx + (r() - 0.5) * 0.12; py += 0.24; pz += dz + (r() - 0.5) * 0.12
      if (i === Math.floor(n / 2)) { const b = new THREE.SphereGeometry(0.14, 8, 6); b.translate(px + 0.22, py - 0.08, pz); gs.push(b); const b2 = b.clone(); b2.translate(0.2, 0.18, 0); gs.push(b2) }
    }
  }
  chain(PROT.trans.x, 2.15, PZ, 6); chain(PROT.trans.x + 0.4, 2.05, PZ - 0.3, 5)
  for (let i = 0; i < 46; i++) { const x = SLAB.x0 + 1 + r() * (SLAB.x1 - SLAB.x0 - 2), z = -0.3 - r() * 9; if (Object.values(PROT).some(p => Math.abs(x - p.x) < p.r + 0.3) && z > -2) continue; chain(x, LIP.y + 0.22, z, 3 + Math.floor(r() * 4)) }
  return mergeGeometries(gs)
}
function Glyco() {
  const g = useLazy('mb-glyco', glycoGeo)
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#9ad48a', roughness: 0.45, sheen: 0.6, emissive: '#2c5a22', emissiveIntensity: 0.3 }), [])
  useFrame(({ clock }) => { const on = live.glow === 'glyco'; mat.emissiveIntensity += ((on ? 0.9 + 0.3 * Math.sin(clock.elapsedTime * 4) : 0.3) - mat.emissiveIntensity) * 0.15 })
  return g && <mesh geometry={g} material={mat} />
}

// ---------- 主膜 ----------
function Slab() {
  const meshes = useLazy('mb-slab', () => {
    const holes = Object.values(PROT).map(p => ({ x: p.x, z: PZ, r: p.r + 0.25 }))
    return lipidMeshes(sheetLipids(SLAB.x0, SLAB.x1, SLAB.z0, SLAB.z1, holes, 7))
  })
  const heads = useRef<THREE.InstancedMesh | null>(null)
  useFrame(({ clock }) => {
    wobble.value = clock.elapsedTime
    // 认膜时“磷脂双分子层”那一下：所有的头亮一下
    const m = meshes?.heads.material as THREE.MeshPhysicalMaterial | undefined
    if (m) m.emissiveIntensity += ((live.glow === 'lipid' ? 0.9 : 0.35) - m.emissiveIntensity) * 0.12
  })
  return meshes && <group ref={g => { heads.current = meshes.heads; void g }}>
    <primitive object={meshes.heads} /><primitive object={meshes.tails} />
  </group>
}

// ---------- 右端：会凹进去、出芽、融合的一段膜 ----------
/** 一个球面上近似均匀的 n 个方向 */
function fib(n: number) { const out: THREE.Vector3[] = [], g = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y * y); out.push(new THREE.Vector3(Math.cos(g * i) * r, y, Math.sin(g * i) * r)) } return out }
function Budding() {
  const data = useLazy('mb-bud', () => {
    const sheet = sheetLipids(SLAB.x1 + 0.1, SLAB.x2, SLAB.z0, SLAB.z1, [], 9)
    const outer = fib(380), inner = fib(190)
    const n = sheet.length + outer.length + inner.length
    const heads = new THREE.InstancedMesh(headGeo(), headMat(), n), tails = new THREE.InstancedMesh(tailGeo(), tailMat(), n)
    const seeds = new Float32Array(n); for (let i = 0; i < n; i++) seeds[i] = (i * 0.618) % 1
    for (const m of [heads, tails]) { m.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1)); m.frustumCulled = false; m.receiveShadow = true }
    return { sheet, outer, inner, heads, tails }
  })
  const last = useRef('')
  useFrame(() => {
    if (!data) return
    const { cy, free, dx } = live.ves, key = `${cy.toFixed(3)}|${free}|${dx.toFixed(3)}`
    if (key === last.current) return
    last.current = key
    const R = VES.r, a = !free && Math.abs(cy) < R ? Math.sqrt(R * R - cy * cy) : 0
    const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), e = new THREE.Euler()
    let i = 0
    // 平的那一片：凹进去的口子里不画
    for (const l of data.sheet) {
      const hide = Math.hypot(l.x - VES.x, l.z) < a + 0.15
      M4.compose(p.set(l.x, l.up * LIP.y, l.z), q.identity(), hide ? zero : one); data.heads.setMatrixAt(i, M4)
      q.setFromEuler(e.set(l.up > 0 ? 0 : Math.PI, l.seed * 6.28, 0)); M4.compose(p.set(l.x, l.up * (LIP.y - 0.16), l.z), q, hide ? zero : one); data.tails.setMatrixAt(i, M4); i++
    }
    // 囊泡（或者正在凹进去的那一部分）：只画膜中线以下的部分，并且只画剖面后面的一半
    const sphere = (dirs: THREE.Vector3[], rad: number, outward: boolean) => {
      for (const d of dirs) {
        const y = cy + d.y * rad, show = d.z < 0.02 && (free || y < 0)
        const n = outward ? d : d.clone().negate()
        q.setFromUnitVectors(up, n)
        M4.compose(p.set(VES.x + dx + d.x * rad, y, d.z * rad), q, show ? one : zero); data.heads.setMatrixAt(i, M4)
        M4.compose(p.set(VES.x + dx + d.x * (rad - (outward ? 0.16 : -0.16)), cy + d.y * (rad - (outward ? 0.16 : -0.16)), d.z * (rad - (outward ? 0.16 : -0.16))), q, show ? one : zero); data.tails.setMatrixAt(i, M4); i++
      }
    }
    sphere(data.outer, R + LIP.y, true); sphere(data.inner, Math.max(0.4, R - LIP.y), false)
    data.heads.instanceMatrix.needsUpdate = true; data.tails.instanceMatrix.needsUpdate = true
  })
  return data && <><primitive object={data.heads} /><primitive object={data.tails} /></>
}

/** 细胞质里的一个小囊泡：剖开的一半，壳是头的颜色，剖面上露出中间一圈尾巴的颜色。原点在球心 */
export function MiniVesicle({ r = 1.2 }: { r?: number }) {
  const geo = useMemo(() => ({
    outer: new THREE.SphereGeometry(r, 32, 20, Math.PI, Math.PI), inner: new THREE.SphereGeometry(r * 0.6, 28, 16, Math.PI, Math.PI),
    cut: new THREE.RingGeometry(r * 0.68, r * 0.92, 48), rimA: new THREE.RingGeometry(r * 0.92, r, 48), rimB: new THREE.RingGeometry(r * 0.6, r * 0.68, 48),
  }), [r])
  const head = useMemo(() => new THREE.MeshPhysicalMaterial({ color: HEAD, roughness: 0.42, sheen: 0.6, emissive: '#3a1608', emissiveIntensity: 0.35, side: THREE.DoubleSide }), [])
  return <group>
    <mesh geometry={geo.outer} material={head} /><mesh geometry={geo.inner} material={head} />
    <mesh geometry={geo.cut}><meshStandardMaterial color={TAIL} roughness={0.6} emissive="#3a3010" emissiveIntensity={0.3} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={geo.rimA} material={head} /><mesh geometry={geo.rimB} material={head} />
  </group>
}

// ---------- 细胞质里的东西 ----------
/** 线粒体：长圆形，朝镜头剖开一半，露出内膜折成的嵴；亮度跟着 live.mito */
function Mito() {
  const gl = useThree(s => s.gl)
  useEffect(() => { gl.localClippingEnabled = true }, [gl])
  const clip = useMemo(() => [new THREE.Plane(new THREE.Vector3(0, 0, -1), MEM[2] + MITO[2] + 0.05)], [])
  const outer = useMemo(() => { const g = new THREE.CapsuleGeometry(1.5, 3.4, 10, 28); g.rotateZ(Math.PI / 2); return g }, [])
  const inner = useMemo(() => { const g = new THREE.CapsuleGeometry(1.28, 3.2, 10, 28); g.rotateZ(Math.PI / 2); return g }, [])
  const cristae = useMemo(() => mergeGeometries([-1.8, -1.0, -0.2, 0.6, 1.4, 2.1].map((x, i) => { const g = new THREE.BoxGeometry(0.16, 1.9 - Math.abs(x) * 0.18, 1.6, 1, 8, 1); const p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) + Math.sin(p.getY(k) * 2.4 + i) * 0.14); g.computeVertexNormals(); g.translate(x, (i % 2 ? 0.25 : -0.25), -0.2); return g })), [])
  const mats = useMemo(() => ({
    out: new THREE.MeshPhysicalMaterial({ color: '#e07a4a', roughness: 0.45, sheen: 0.6, emissive: '#ff6a2a', emissiveIntensity: 0.2, side: THREE.DoubleSide, clippingPlanes: clip }),
    inn: new THREE.MeshPhysicalMaterial({ color: '#f2b06a', roughness: 0.5, emissive: '#ff8a3a', emissiveIntensity: 0.2, side: THREE.DoubleSide, clippingPlanes: clip }),
    cri: new THREE.MeshStandardMaterial({ color: '#f6c27e', roughness: 0.5, emissive: '#ff9a40', emissiveIntensity: 0.3, clippingPlanes: clip }),
    mat: new THREE.MeshStandardMaterial({ color: '#7a2f20', roughness: 0.8, emissive: '#3a0f08', emissiveIntensity: 0.4, side: THREE.BackSide, clippingPlanes: clip }),
  }), [clip])
  const lamp = useRef<THREE.PointLight>(null)
  useFrame(() => {
    const k = live.mito
    mats.out.emissiveIntensity += (0.05 + 0.5 * k - mats.out.emissiveIntensity) * 0.08
    mats.inn.emissiveIntensity += (0.05 + 0.6 * k - mats.inn.emissiveIntensity) * 0.08
    mats.cri.emissiveIntensity += (0.05 + 0.9 * k - mats.cri.emissiveIntensity) * 0.08
    if (lamp.current) lamp.current.intensity += (60 * k - lamp.current.intensity) * 0.08
  })
  return <group position={MITO} rotation-z={0.15}>
    <mesh geometry={outer} material={mats.out} /><mesh geometry={inner} material={mats.inn} /><mesh geometry={inner} material={mats.mat} scale={0.98} />
    <mesh geometry={cristae} material={mats.cri} />
    <pointLight ref={lamp} position={[0, 0, 2.5]} intensity={30} distance={12} decay={2} color="#ffb070" />
  </group>
}
/** 高尔基体：四层弯成弧的扁平囊，边上鼓起几个小泡 */
function Golgi() {
  const g = useMemo(() => mergeGeometries([0, 1, 2, 3].map(i => {
    const w = 5.6 - i * 0.7, s = new THREE.SphereGeometry(1, 40, 10); s.scale(w / 2, 0.22, 1.4)
    const p = s.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k); p.setY(k, p.getY(k) - (x * x) * 0.09 + i * 0.62) }
    s.computeVertexNormals(); return s
  })), [])
  return <group position={GOLGI} rotation-x={0.25} scale={1.7}>
    <mesh geometry={g}><meshPhysicalMaterial color="#d8c06a" roughness={0.45} sheen={0.7} emissive="#5a4410" emissiveIntensity={0.35} /></mesh>
  </group>
}
/** 细胞骨架：膜下面细细的几根纤维；细胞质里稀稀的核糖体 */
function Cytoplasm() {
  const fibers = useMemo(() => {
    const r = rng(5), gs: THREE.BufferGeometry[] = []
    for (let i = 0; i < 10; i++) { const y = -4.5 - r() * 6, z = -5 - r() * 8, pts = Array.from({ length: 6 }, (_, k) => new THREE.Vector3(SLAB.x0 + k * (SLAB.x2 - SLAB.x0) / 5, y + (r() - 0.5) * 1.6, z + (r() - 0.5) * 2)); gs.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.05 + r() * 0.04, 6)) }
    return mergeGeometries(gs)
  }, [])
  const ribo = useMemo(() => {
    const r = rng(9), m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshStandardMaterial({ color: '#6f7f86', roughness: 0.7, emissive: '#141c20', emissiveIntensity: 0.3 }), 110), M4 = new THREE.Matrix4()
    for (let i = 0; i < 110; i++) { M4.makeTranslation(SLAB.x0 + r() * (SLAB.x2 - SLAB.x0), -3 - r() * 10, -1.5 - r() * 12); m.setMatrixAt(i, M4) }
    return m
  }, [])
  return <group>
    <mesh geometry={fibers}><meshStandardMaterial color="#8fb7b0" roughness={0.6} emissive="#163a34" emissiveIntensity={0.5} /></mesh>
    <primitive object={ribo} />
  </group>
}
/** 背景：上面细胞外的组织液偏青，下面的细胞质偏暖；一个很大的球从里面看 */
function Backdrop() {
  const g = useMemo(() => {
    const s = new THREE.SphereGeometry(140, 48, 32), p = s.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color('#0f3a44'), b = new THREE.Color('#2a1a14'), c = new THREE.Color()
    for (let i = 0; i < p.count; i++) { const t = THREE.MathUtils.smoothstep(p.getY(i) / 140, -0.25, 0.25); c.copy(b).lerp(a, t); col.set([c.r, c.g, c.b], i * 3) }
    s.setAttribute('color', new THREE.BufferAttribute(col, 3)); return s
  }, [])
  return <mesh geometry={g}><meshBasicMaterial vertexColors side={THREE.BackSide} fog={false} /></mesh>
}

// ---------- 融合的细胞（第 4 课） ----------
function FuseCell() {
  const g = useMemo(() => { const s = new THREE.SphereGeometry(FUSE_R, 64, 48), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), k = 1 + 0.012 * Math.sin(v.x * 2.1) * Math.cos(v.y * 1.7 + v.z); p.setXYZ(i, v.x * k, v.y * k * 0.96, v.z * k) } const col = new Float32Array(p.count * 3), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { const n = Math.sin(p.getX(i) * 7.3) * Math.sin(p.getY(i) * 6.1 + p.getZ(i) * 5.2) * 0.5 + 0.5; c.set('#d8c2bc').lerp(new THREE.Color('#f6ece6'), n); col.set([c.r, c.g, c.b], i * 3) } s.setAttribute('color', new THREE.BufferAttribute(col, 3)); s.computeVertexNormals(); return s }, [])
  return <group position={FUSE}>
    <mesh geometry={g}><meshPhysicalMaterial vertexColors roughness={0.45} transparent opacity={0.3} sheen={1} sheenColor="#ffe8e0" clearcoat={0.3} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    <mesh scale={0.9}><sphereGeometry args={[FUSE_R, 48, 32]} /><meshStandardMaterial color="#3a2830" transparent opacity={0.35} roughness={0.8} depthWrite={false} /></mesh>
    {/* 两个细胞核：一个是人的，一个是鼠的 */}
    <mesh position={[-1.1, 0.1, -0.4]} scale={[1.1, 1, 1]}><sphereGeometry args={[1.0, 32, 24]} /><meshStandardMaterial color="#6f6aa8" roughness={0.6} emissive="#20183a" emissiveIntensity={0.4} /></mesh>
    <mesh position={[1.2, -0.2, -0.6]}><sphereGeometry args={[0.9, 32, 24]} /><meshStandardMaterial color="#6f6aa8" roughness={0.6} emissive="#20183a" emissiveIntensity={0.4} /></mesh>
    <pointLight position={[-4, 6, 9]} intensity={260} distance={40} decay={2} color="#eef8ff" />
    <pointLight position={[6, -3, 6]} intensity={140} distance={30} decay={2} color="#ffe8d8" />
  </group>
}

export function MemWorld() {
  return <group>
    <group position={FUSE}><Backdrop /></group>
    <FuseCell />
    <group position={MEM}>
      <Backdrop />
      <Slab /><Budding /><Glyco /><Embedded />
      <Aquaporin />
      <Carrier x={PROT.carrier.x} k={0} color="#8c66d6" which="carrier" />
      <Carrier x={PROT.carrier2.x} k={0} color="#8c66d6" which="carrier2" />
      <Pump />
      <Mito /><Golgi /><Cytoplasm />
      {[[-21, -6.5, -6], [3, -8, -8], [31, -8.5, -5], [16.5, -9.6, -4], [6.2, -6.4, -3], [8.6, -9.2, -5]].map((p, i) => <group key={i} position={p as V3}><MiniVesicle r={1 + (i % 2) * 0.3} /></group>)}
      {/* 灯：前上方一盏暖白的主灯，膜下方一盏偏暖的补光，后面一盏冷色的轮廓灯 */}
      <pointLight position={[-12, 12, 18]} intensity={1500} distance={70} decay={2} color="#fff3e0" />
      <pointLight position={[12, 10, 16]} intensity={1300} distance={70} decay={2} color="#f2fbff" />
      <pointLight position={[4, -10, 12]} intensity={700} distance={50} decay={2} color="#ffd6b0" />
      <pointLight position={[0, 6, -16]} intensity={600} distance={50} decay={2} color="#9fd8ff" />
    </group>
  </group>
}
