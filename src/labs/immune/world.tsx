// 免疫调节实验室的大场景：放大了很多倍的人体内部，是一个连续的世界。
// 左边一块皮肤（朝镜头是断面），皮肤下面有毛细血管和毛细淋巴管；淋巴管通向中间一个朝镜头剖开的淋巴结；
// 淋巴结右边是一片组织细胞，再往右是一段黏膜；后面一根血管从左到右贯穿。最右边很远处是疫苗接种门诊（clinic.tsx）。
// 整个实验室只有这一个世界，换课时镜头飞过去。各课自己的细胞、抗体、病原体由各课画。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { LabStage, type Label } from '@/lab-kit'
import { blob } from './cells'
import { Clinic, CX } from './clinic'
import { rng, type V3 } from './kit'
import { curveOf, fbm } from './sdf'

// ---------- 布局 ----------
/** 皮肤、淋巴结、被感染的组织、黏膜各在哪（x） */
export const SKIN_X = -75, TISSUE_X = 70, MUCOSA_X = 120
/** 淋巴结里各课的细胞所在的那一层（z）：在剖面后面一点 */
export const ZN = -3.2
export interface Want { wound?: boolean; deep?: boolean }
const spot = (p: V3, w: number, h: number, view: [number, number], o: { room?: boolean; far?: boolean } = {}) => ({ target: new THREE.Vector3(...p), span: [w, h] as [number, number], view, ...o })
export const SPOT = {
  all: spot([-3, 0, -4], 74, 38, [-0.5, 0.36], { far: true }),
  node: spot([0, 0, -5], 70, 40, [-0.2, 0.3], { far: true }),
  lymph: spot([-9, 0.4, ZN], 15, 8, [-0.18, 0.28]),
  apc: spot([7.5, 0.4, ZN], 15, 9, [0.2, 0.3]),
  mol: spot([0, -7.4, ZN + 1], 9, 5, [-0.1, 0.34]),
  five: spot([-0.5, 0.4, ZN], 30, 13, [-0.3, 0.4]),
  two: spot([SKIN_X, 2.2, -1.5], 26, 15.5, [0.24, 0.3]),
  three: spot([-7, 0.2, ZN], 23, 12.5, [-0.22, 0.32]),
  four: spot([TISSUE_X - 3, 0.6, -1.5], 27, 15, [0.26, 0.36]),
  /** 第 5 课还没打针时：推近到三个细胞 */
  fiveA: spot([3.0, -0.5, ZN], 14.5, 12.4, [0.22, 0.28]),
  fiveL: spot([9.6, -0.2, ZN], 23.5, 12.5, [0.2, 0.28]),
  seven: spot([MUCOSA_X, 1.4, -2], 21, 12.5, [-0.28, 0.3]),
  six: spot([CX + 1.4, 9.7, 2.4], 14.5, 9.2, [-0.22, 0.3], { room: true }),
  herd: spot([CX - 27, 9.0, -19.6], 9.6, 6.6, [-0.35, 0.62], { room: true }),
  strip: spot([CX - 18.6, 8.7, -18.4], 1.6, 0.95, [-0.15, 0.92], { room: true }),
  quiz: spot([0.2, 1.4, ZN - 1], 37, 14, [0.3, 0.32]),
}
export type SpotKey = keyof typeof SPOT

/** 每一课用它代替 LabStage：只要说在哪一处。wound：这一课要不要把皮肤划破 */
export function Room({ at, labels, wound, children = null }: { at: SpotKey; labels: Label[]; wound?: boolean; children?: ReactNode }) {
  const v: { target: THREE.Vector3; span: [number, number]; view: [number, number]; room?: boolean; far?: boolean } = SPOT[at]
  if (v.room) return <LabStage<Want> world={{}} labels={labels} target={v.target} span={v.span} view={v.view} sky={false} studio env={0.85} sun={2.6} backdrop="#141a1f" fog={[140, 520]}>{children}</LabStage>
  return <LabStage<Want> world={{ wound, deep: at === 'seven' }} labels={labels} target={v.target} span={v.span} view={v.view} sky={false} studio env={v.far ? 0.85 : 0.75} sun={v.far ? 2.3 : 2.0}
    backdrop="#0a1016" fog={v.far ? [150, 520] : [48, 300]} bloom={0.45} free>{children}</LabStage>
}

// ---------- 小工具 ----------
/** 粗细渐变的管子 */
export function taper(curve: THREE.Curve<THREE.Vector3>, r0: number, r1: number, segs = 24, radial = 10) {
  const g = new THREE.TubeGeometry(curve, segs, 1, radial), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3()
  for (let i = 0; i <= segs; i++) { curve.getPointAt(i / segs, c); const r = r0 + (r1 - r0) * i / segs; for (let j = 0; j <= radial; j++) { const k = i * (radial + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, v.x, v.y, v.z) } }
  g.computeVertexNormals(); return g
}
const tube = (pts: V3[], r0: number, r1 = r0, segs = 40, radial = 12) => taper(curveOf(pts, 0.5), r0, r1, segs, radial)
const soft = (color: string, o: Partial<THREE.MeshPhysicalMaterialParameters> = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.4, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffe9ee'), ...o })

// ---------- 淋巴结 ----------
/** 淋巴结的半轴、被膜的厚度。朝镜头的一半（z > 0）切掉，看得见里面 */
export const NODE = { a: [34, 20, 19] as V3, wall: 1.7 }
const HILUM: V3 = [0.24, -0.95, -0.2]
function nodeGeo() {
  const NU = 96, NV = 60, [ax, ay, az] = NODE.a
  const k = (x: number, y: number, z: number) => 1 + 0.035 * fbm(x * 2.4 + 3, y * 2.4, z * 2.4, 3) - 0.2 * Math.exp(-((x - HILUM[0]) ** 2 + (y - HILUM[1]) ** 2 + (z - HILUM[2]) ** 2) / 0.14)
  const grid = (t: number, flip: boolean) => {
    const pos: number[] = [], idx: number[] = []
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const u = i / NU * Math.PI, v = j / NV * Math.PI, x = Math.cos(u) * Math.sin(v), y = Math.cos(v), z = -Math.sin(u) * Math.sin(v), q = k(x, y, z)
      pos.push(x * (ax - t) * q, y * (ay - t) * q, z * (az - t) * q)
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
  }
  const outer = grid(0, false), inner = grid(NODE.wall, true)
  // 断面：外表面和内表面在 z = 0 上的两圈之间
  const po = outer.attributes.position, pi = inner.attributes.position, rp: number[] = [], ri: number[] = []
  const ring: [number, number][] = [...Array.from({ length: NV + 1 }, (_, j) => [j, 0] as [number, number]), ...Array.from({ length: NV + 1 }, (_, j) => [NV - j, NU] as [number, number])]
  ring.forEach(([j, i]) => { const n = j * (NU + 1) + i; rp.push(po.getX(n), po.getY(n), 0, pi.getX(n), pi.getY(n), 0) })
  for (let n = 0; n < ring.length; n++) { const a = n * 2, b = ((n + 1) % ring.length) * 2; ri.push(a, a + 1, b, b, a + 1, b + 1) }
  const rim = new THREE.BufferGeometry(); rim.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rim.setIndex(ri); rim.computeVertexNormals()
  return { outer, inner, rim }
}
/** 淋巴滤泡在哪：贴着里面靠后的壁，一团团密集的淋巴细胞 */
const FOLLICLES: V3[] = [[-22, 5, -9], [-11, 10.5, -12.5], [3, 12, -13.5], [16, 9, -12], [25, 1.5, -8.5]]
function Node() {
  const g = useMemo(() => {
    const n = nodeGeo(), rnd = rng(31)
    const pt = (): V3 => [-27 + rnd() * 54, -13 + rnd() * 26, -15 + rnd() * 8]
    const fibers = mergeGeometries(Array.from({ length: 30 }, () => { const a = pt(), b: V3 = [a[0] + (rnd() - 0.5) * 22, a[1] + (rnd() - 0.5) * 16, a[2] + (rnd() - 0.5) * 5]; return tube([a, [(a[0] + b[0]) / 2 + (rnd() - 0.5) * 3, (a[1] + b[1]) / 2 + (rnd() - 0.5) * 3, (a[2] + b[2]) / 2], b], 0.13, 0.1, 10, 5) }))
    return { ...n, fibers, cell: blob([1, 1, 1], 0.05, 2, 14) }
  }, [])
  const m = useMemo(() => ({ outer: soft('#b97f8c'), inner: soft('#6d3f5c', { roughness: 0.7, clearcoat: 0.1 }), rim: soft('#eab9a6', { roughness: 0.6 }), fibers: new THREE.MeshStandardMaterial({ color: '#8a6377', roughness: 0.8 }) }), [])
  const cells = useRef<THREE.InstancedMesh>(null)
  const per = 26
  useFrame(() => {
    const mesh = cells.current; if (!mesh || mesh.userData.done) return
    const o = new THREE.Object3D(), c = new THREE.Color(), rnd = rng(77)
    FOLLICLES.forEach((f, k) => { for (let i = 0; i < per; i++) {
      const a = rnd() * 6.283, b = Math.acos(rnd() * 2 - 1), q = 3.3 * Math.cbrt(rnd())
      o.position.set(f[0] + q * Math.sin(b) * Math.cos(a), f[1] + q * Math.cos(b) * 0.9, f[2] + q * Math.sin(b) * Math.sin(a) * 0.6); o.scale.setScalar(0.62 + rnd() * 0.3); o.rotation.set(rnd() * 3, rnd() * 3, 0); o.updateMatrix()
      mesh.setMatrixAt(k * per + i, o.matrix); mesh.setColorAt(k * per + i, c.set(rnd() < 0.7 ? '#5b7fd0' : '#4aa184').multiplyScalar(0.55 + rnd() * 0.2))
    } })
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; mesh.userData.done = true
  })
  return <group>
    <mesh geometry={g.outer} material={m.outer} castShadow receiveShadow />
    {/* 内壁不接阴影：细胞投在上面的大块暗影会让人误以为是别的东西 */}
    <mesh geometry={g.inner} material={m.inner} />
    <mesh geometry={g.rim} material={m.rim} />
    <mesh geometry={g.fibers} material={m.fibers} />
    <instancedMesh ref={cells} args={[g.cell, undefined, FOLLICLES.length * per]} frustumCulled={false}><meshStandardMaterial roughness={0.55} /></instancedMesh>
    {/* 每个滤泡外面一层半透明的套：看得出是一团一团的，不是散落的珠子 */}
    {FOLLICLES.map((f, i) => <mesh key={i} position={f} scale={[4.3, 3.9, 2.9]} renderOrder={3}><sphereGeometry args={[1, 32, 20]} /><meshPhysicalMaterial color="#c99ab8" roughness={0.6} sheen={0.8} sheenColor="#ffe4f0" transparent opacity={0.32} depthWrite={false} /></mesh>)}
  </group>
}

// ---------- 皮肤 ----------
/** 皮肤这一块：几列、几排（朝里）、每个细胞多宽；表面在 y = SKIN_TOP，伤口在正中、半宽 WOUND */
export const SKIN = { cols: 14, rows: 5, w: 1.95, top: 7.6, bottom: 1.2, wound: 2.3 }
const LAYERS = [{ h: 0.5, c: '#ead6b4' }, { h: 0.5, c: '#dfc49e' }, { h: 0.95, c: '#f3c0a4' }, { h: 1.2, c: '#f2aa98' }, { h: 1.35, c: '#ee9a90' }, { h: 1.45, c: '#e3838a' }]
function Skin({ wound }: { wound: boolean }) {
  const list = useMemo(() => {
    const rnd = rng(5), out: { p: V3; s: V3; c: THREE.Color; cut: boolean }[] = []
    let y = SKIN.top
    LAYERS.forEach((L, li) => {
      y -= L.h
      for (let r = 0; r < SKIN.rows; r++) for (let i = 0; i < SKIN.cols + (((li + r) % 2) ? 1 : 0); i++) {
        const x = (i - (SKIN.cols - 1) / 2 - (((li + r) % 2) ? 0.5 : 0)) * SKIN.w, z = -r * SKIN.w - SKIN.w / 2 + 0.3
        out.push({ p: [SKIN_X + x + (rnd() - 0.5) * 0.12, y + L.h / 2, z], s: [SKIN.w * 0.52, L.h * 0.54, SKIN.w * 0.52], c: new THREE.Color(L.c).multiplyScalar(0.9 + rnd() * 0.16), cut: Math.abs(x) < SKIN.wound })
      }
    })
    return out
  }, [])
  const g = useMemo(() => { const s = new THREE.SphereGeometry(1, 20, 14), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1.12 / Math.pow(x ** 4 + y ** 4 + z ** 4, 0.25) * 0.9 + 0.1; p.setXYZ(i, x * k, y * k, z * k) } s.computeVertexNormals(); return s }, [])
  const ref = useRef<THREE.InstancedMesh>(null), a = useRef(-1), o = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, dt) => {
    const mesh = ref.current; if (!mesh) return
    const to = wound ? 1 : 0, first = a.current < 0
    if (!first && a.current === to) return
    a.current = first ? to : a.current + Math.sign(to - a.current) * Math.min(Math.abs(to - a.current), dt * 1.4)
    list.forEach((q, i) => { const k = q.cut ? 1 - a.current : 1; o.position.set(...q.p); o.scale.set(q.s[0] * k, q.s[1] * k, q.s[2] * k); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); if (first) mesh.setColorAt(i, q.c) })
    mesh.instanceMatrix.needsUpdate = true; if (first && mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  })
  const under = useMemo(() => {
    const rnd = rng(19)
    const fibers = mergeGeometries(Array.from({ length: 16 }, () => { const x = SKIN_X - 13 + rnd() * 26, y = -6.5 + rnd() * 6.4, z = -8.5 + rnd() * 5; return tube([[x - 5, y + (rnd() - 0.5), z], [x, y + (rnd() - 0.5) * 1.6, z + (rnd() - 0.5)], [x + 5, y + (rnd() - 0.5), z]], 0.1, 0.08, 12, 5) }))
    // 毛细血管：从后面的血管分出来，在皮肤下面绕一个弯再回去
    const cap = tube([[SKIN_X - 16, -9, -24], [SKIN_X - 12, -5, -9], [SKIN_X - 6, -1.6, -6.4], [SKIN_X + 1, -0.9, -6.8], [SKIN_X + 7, -2, -7.4], [SKIN_X + 11, -6, -12], [SKIN_X + 14, -10, -24]], 0.62, 0.62, 60, 12)
    // 毛细淋巴管：一头是盲端，往右通向淋巴结
    const lymph = tube([[SKIN_X + 3.2, -4.6, -2.2], [SKIN_X + 7, -4.9, -2.6], [SKIN_X + 13, -4, -4], [-52, -1, -6], [-40, 4.5, -7.5], [-31, 5.2, -6.5]], 0.95, 1.15, 60, 14)
    const cup = new THREE.SphereGeometry(0.95, 14, 10).translate(SKIN_X + 3.2, -4.6, -2.2)
    return { fibers, cap, lymph: mergeGeometries([lymph, cup.toNonIndexed() as THREE.BufferGeometry].map(x => { const y = x.index ? x.toNonIndexed() : x; y.deleteAttribute('uv'); return y })) }
  }, [])
  return <group>
    <instancedMesh ref={ref} args={[g, undefined, list.length]} frustumCulled={false} castShadow receiveShadow><meshPhysicalMaterial roughness={0.55} clearcoat={0.25} sheen={0.6} sheenColor="#fff1e6" /></instancedMesh>
    <mesh geometry={under.fibers}><meshStandardMaterial color="#b9a3a6" roughness={0.8} transparent opacity={0.55} /></mesh>
    <mesh geometry={under.cap} material={VESSEL} castShadow />
    <mesh geometry={under.lymph} material={LYMPH} />
  </group>
}
const VESSEL = soft('#b53a4c', { roughness: 0.42, clearcoat: 0.6 })
const LYMPH = soft('#d8c98c', { transparent: true, opacity: 0.5, depthWrite: false, roughness: 0.3 })

// ---------- 血管、淋巴管、远处 ----------
function Vessels() {
  const g = useMemo(() => ({
    main: tube([[-130, -16, -27], [-90, -11, -24], [-60, -16, -24], [-25, -27, -24], [10, -29, -24], [50, -17, -24], [90, -11, -22], [125, -9, -17], [170, -14, -26]], 3.1, 2.7, 120, 18),
    // 进出淋巴结的小血管，从门进去
    hilum: mergeGeometries([tube([[2, -29, -24], [4, -23, -14], [6.5, -17.5, -6]], 0.9, 0.6, 24, 10), tube([[12, -28.5, -24], [11, -23, -13], [9.5, -17.5, -5]], 0.75, 0.5, 24, 10)]),
    // 输出淋巴管：从门出去
    out: tube([[8, -16.5, -3.5], [16, -24, -5], [34, -30, -10], [60, -34, -18]], 1.3, 1.1, 40, 14),
    in2: tube([[-14, 34, -14], [-12, 26, -10], [-10.5, 19.5, -7]], 1.0, 1.1, 24, 12),
  }), [])
  return <group>
    <mesh geometry={g.main} material={VESSEL} castShadow receiveShadow />
    <mesh geometry={g.hilum} material={VESSEL} />
    <mesh geometry={g.out} material={LYMPH} />
    <mesh geometry={g.in2} material={LYMPH} />
  </group>
}
/** 一片细胞：n 列 m 排，摆成一面略有起伏的墙。组织细胞、黏膜上皮都用它 */
function Sheet({ at, cols, rows, size, gap, color, seed }: { at: V3; cols: number; rows: number; size: V3; gap: [number, number]; color: string; seed: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const g = useMemo(() => { const s = new THREE.SphereGeometry(1, 22, 16), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1.1 / Math.pow(x ** 4 + y ** 4 + z ** 4, 0.25) * 0.86 + 0.14; p.setXYZ(i, x * k, y * k, z * k) } s.computeVertexNormals(); return s }, [])
  useFrame(() => {
    const mesh = ref.current; if (!mesh || mesh.userData.done) return
    const o = new THREE.Object3D(), c = new THREE.Color(), rnd = rng(seed)
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      o.position.set(at[0] + (i - (cols - 1) / 2 + (j % 2 ? 0.5 : 0)) * gap[0], at[1] + (j - (rows - 1) / 2) * gap[1], at[2] + (rnd() - 0.5) * 0.8); o.scale.set(size[0] * (0.94 + rnd() * 0.1), size[1] * (0.94 + rnd() * 0.1), size[2]); o.updateMatrix()
      mesh.setMatrixAt(j * cols + i, o.matrix); mesh.setColorAt(j * cols + i, c.set(color).multiplyScalar(0.8 + rnd() * 0.25))
    }
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; mesh.userData.done = true
  })
  return <instancedMesh ref={ref} args={[g, undefined, cols * rows]} frustumCulled={false} receiveShadow><meshPhysicalMaterial roughness={0.6} clearcoat={0.2} sheen={0.6} sheenColor="#ffeef0" /></instancedMesh>
}
/** 黏膜上皮的上沿在哪（y）：第 7 课的过敏原从它上面落下来 */
export const MUCOSA_Y = 4.4
function Far() {
  const g = useMemo(() => {
    const rnd = rng(123), parts: THREE.BufferGeometry[] = []
    for (let i = 0; i < 16; i++) { const s = 2 + rnd() * 2.4; parts.push(blob([s, s * 0.92, s * 0.92], 0.03, i + 1, 18).translate(-150 + rnd() * 330, -50 + rnd() * 100, -48 - rnd() * 70).toNonIndexed()) }
    const dust = new Float32Array(260 * 3)
    for (let i = 0; i < 260; i++) dust.set([-110 + rnd() * 250, -24 + rnd() * 48, -30 + rnd() * 34], i * 3)
    return { far: mergeGeometries(parts), dust: new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dust, 3)) }
  }, [])
  return <group>
    <mesh geometry={g.far}><meshStandardMaterial color="#3d2638" roughness={0.9} emissive="#1c0f18" emissiveIntensity={0.6} /></mesh>
    <points geometry={g.dust}><pointsMaterial color="#f0c8d4" size={0.14} transparent opacity={0.3} sizeAttenuation depthWrite={false} /></points>
  </group>
}

/** 黏膜上皮下面的固有层：疏松结缔组织，有一根根胶原纤维、一个毛细血管袢、几个成纤维细胞，最后面是暗红的基质 */
function Lamina({ deep }: { deep: boolean }) {
  const g = useMemo(() => {
    const rnd = rng(41), X = MUCOSA_X
    const fibers = mergeGeometries(Array.from({ length: 24 }, () => {
      const y = -3.2 + rnd() * 7.2, z = -6.2 - rnd() * 4.6, x = X - 15 + rnd() * 30, L = 6 + rnd() * 8, tilt = (rnd() - 0.5) * 0.5
      return tube([[x - L / 2, y - tilt * L / 2, z], [x - L / 6, y + (rnd() - 0.5) * 1.2, z + (rnd() - 0.5) * 1.5], [x + L / 6, y + (rnd() - 0.5) * 1.2, z + (rnd() - 0.5) * 1.5], [x + L / 2, y + tilt * L / 2, z]], 0.13 + rnd() * 0.08, 0.12, 24, 6)
    }))
    // 毛细血管袢：从下面上来，贴着上皮底下拐个弯再下去
    const loop = mergeGeometries([
      tube([[X - 9, -9, -9.5], [X - 8.5, -3, -8.6], [X - 7.6, 2.4, -7.8], [X - 6, 3.8, -7.6], [X - 4.2, 2.6, -7.9], [X - 3.6, -3, -8.8], [X - 3.2, -9, -9.6]], 0.36, 0.36, 60, 10),
      tube([[X + 6, -9, -10], [X + 6.6, -2, -9.2], [X + 7.6, 3.2, -8.6], [X + 9.4, 4.0, -8.6], [X + 10.6, 2, -9], [X + 11, -9, -10]], 0.34, 0.34, 60, 10),
    ])
    const fibro = mergeGeometries(Array.from({ length: 5 }, (_, i) => blob([1.9, 0.42, 0.55], 0.12, i + 20, 20).rotateZ((rnd() - 0.5) * 0.6).translate(X - 12 + i * 6 + rnd() * 2, -2.6 + rnd() * 6, -9.6 - rnd() * 1.5).toNonIndexed()))
    return { fibers, loop, fibro }
  }, [])
  return <group>
    <mesh geometry={g.fibers}><meshStandardMaterial color="#d7b3b3" roughness={0.7} transparent opacity={0.8} /></mesh>
    <mesh geometry={g.loop} material={VESSEL} castShadow />
    <mesh geometry={g.fibro}><meshPhysicalMaterial color="#c58f9c" roughness={0.5} sheen={0.6} transparent opacity={0.85} /></mesh>
    {/* 最后面的基质只在看黏膜时画：远处看全景时它会是一块突兀的板 */}
    <mesh visible={deep} position={[MUCOSA_X, -2, -16]}><planeGeometry args={[90, 50]} /><meshStandardMaterial color="#3a1f2c" roughness={0.95} emissive="#24111b" emissiveIntensity={0.5} /></mesh>
  </group>
}

export function World({ wound, deep = false }: { wound: boolean; deep?: boolean }) {
  return <group>
    <Far />
    <Vessels />
    <Node />
    <Skin wound={wound} />
    {/* 被感染的组织后面的两层组织细胞 */}
    <Sheet at={[TISSUE_X, 0, -7.6]} cols={7} rows={4} size={[2.45, 2.1, 2.0]} gap={[5.1, 4.4]} color="#8f5f6c" seed={3} />
    <Sheet at={[TISSUE_X + 1.5, 0.6, -12.4]} cols={8} rows={5} size={[2.45, 2.1, 2.0]} gap={[5.1, 4.4]} color="#5f3f4e" seed={4} />
    {/* 黏膜：上面一排柱状上皮细胞，下面是组织 */}
    <Sheet at={[MUCOSA_X, MUCOSA_Y + 1.9, -2.6]} cols={12} rows={1} size={[1.02, 1.8, 1.3]} gap={[2.1, 3.6]} color="#f0aab4" seed={6} />
    <Sheet at={[MUCOSA_X + 1, MUCOSA_Y + 1.9, -5.4]} cols={12} rows={1} size={[1.02, 1.8, 1.3]} gap={[2.1, 3.6]} color="#d88f9c" seed={7} />
    <Sheet at={[MUCOSA_X - 1, MUCOSA_Y + 1.9, -8.2]} cols={13} rows={1} size={[1.02, 1.8, 1.3]} gap={[2.1, 3.6]} color="#b57484" seed={8} />
    <Lamina deep={deep} />
    <Sheet at={[MUCOSA_X, -5.6, -11]} cols={9} rows={2} size={[2.3, 1.9, 1.8]} gap={[4.8, 4.0]} color="#5a3a4a" seed={9} />
    <Clinic />
  </group>
}
