// 整车：一辆四门溜背电动轿车。车身是放样曲面（沿车长取一百多个截面连成一张皮），轮拱在曲面上挖出来；
// 车身里面是滑板底盘：地板下的电池包、前后副车架、车尾的电机和减速器、橙色高压线、座椅。
// ghost 为真时车身半透明，看得见里面。车头朝 +x，原点在四个车轮着地点的中心。外形是自己画的，不是哪一款在售车型。
import { useMemo, useRef, type ReactNode, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Metal, bolts, disc, lathe, type RY } from '@/lab-kit'
import { COL } from './layout'
import { makeRibs } from './mats'
import type { V3 } from './physics'

/** 尺寸（m）：半长、前后轴的位置、车轮半径、轮距的一半、轮拱半径 */
export const DIM = { half: 2.35, axF: 1.45, axR: -1.4, wheel: 0.33, track: 0.8, arch: 0.405 }
/** 电池包在车里的位置和大小 */
export const PACK_BOX = { c: [0.02, 0.235, 0] as V3, s: [2.06, 0.13, 1.46] as V3 }
/** 电机到电池包的高压线（车内坐标）：能量回收、充电时光点沿它走 */
export const HV_PATH: V3[] = [[-1.4, 0.56, 0.12], [-1.3, 0.6, 0.2], [-1.16, 0.5, 0.26], [-1.06, 0.34, 0.28], [-0.98, 0.31, 0.28]]
/** 充电口（车的右后方）到电池包的线 */
export const PORT: V3 = [-1.72, 0.93, 0.9]
export const PORT_PATH: V3[] = [PORT, [-1.66, 0.8, 0.8], [-1.5, 0.5, 0.62], [-1.2, 0.33, 0.5], [-0.98, 0.31, 0.44]]

// ---------- 车身曲面 ----------
/** 过一串 [x, y] 的光滑曲线 */
function smooth(P: [number, number][]) {
  const m = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]) })
  return (x: number) => {
    if (x <= P[0][0]) return P[0][1]
    if (x >= P[P.length - 1][0]) return P[P.length - 1][1]
    let i = 0; while (x > P[i + 1][0]) i++
    const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, t2 = t * t, t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * P[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * P[i + 1][1] + (t3 - t2) * h * m[i + 1]
  }
}
const yTop = smooth([[-2.35, 0.62], [-2.31, 0.88], [-2.18, 1.0], [-1.8, 1.1], [-1.05, 1.33], [-0.4, 1.44], [0.05, 1.45], [0.5, 1.37], [1.0, 1.08], [1.5, 0.96], [2.0, 0.85], [2.24, 0.74], [2.35, 0.52]])
const yBeltRaw = smooth([[-2.35, 0.64], [-2.2, 0.94], [-1.0, 0.96], [0.9, 0.91], [1.6, 0.85], [2.2, 0.71], [2.35, 0.56]])
const yBot = smooth([[-2.35, 0.54], [-2.3, 0.4], [-2.05, 0.27], [-1.6, 0.17], [1.7, 0.17], [2.12, 0.22], [2.31, 0.34], [2.35, 0.45]])
const wBelt = smooth([[-2.35, 0.05], [-2.33, 0.54], [-2.27, 0.7], [-2.12, 0.82], [-1.7, 0.9], [-0.5, 0.925], [1.0, 0.92], [1.8, 0.875], [2.14, 0.79], [2.27, 0.67], [2.33, 0.5], [2.35, 0.05]])
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

const K = 8          // 截面上每两个关键点之间取几段
const SEGS = 9       // 半个截面有几段（关键点 P0–P9）
/** x 处的半个截面：从车底中线到车顶中线的十个关键点 [z, y]，以及这里有多少“车厢”（0 是机盖、后备厢，1 是车厢） */
function keys(x: number) {
  const yT = yTop(x), yb = yBot(x), hs = Math.min(1, Math.max(0.12, (yT - yb) / 0.62))
  const yB = Math.min(yBeltRaw(x), yT - 0.06 * hs), w0 = wBelt(x), w = Math.max(w0, 0.34), t = sstep(0.08, 0.3, yT - yB)
  const wE = (1 - t) * w * 0.82 + t * Math.min(0.6, w * 0.8)
  const P: [number, number][] = [
    [0, yb], [0.62 * w, yb], [w - 0.06, yb + 0.025 * hs], [w - 0.012, yb + 0.14 * hs], [w, yb + 0.55 * (yB - yb)],
    [w - 0.018, yB - 0.015 * hs], [w - 0.055 - 0.02 * t, yB + 0.03 * hs], [wE + 0.015, yT - (0.012 + 0.05 * t) * hs], [0.5 * wE, yT - 0.006], [0, yT],
  ]
  for (const p of P) p[0] *= w0 / w        // 车头车尾最后几厘米：整个截面按比例收窄
  return { P, t }
}
function section(x: number) {
  const { P, t } = keys(x)
  const c = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal')
  return { c, t }
}
/** 车身表面上的一点：x 处截面的参数 a（0–9，对应关键点），side 取 1 是右侧（+z） */
export function skin(x: number, a: number, side = 1, out = 0): V3 {
  const p = section(x).c.getPoint(a / SEGS)
  return [x, p.y, (p.x + out) * side]
}

type Kind = 'body' | 'glass' | 'lamp' | 'tail' | 'trim' | 'gloss'
const inR = (x: number, a: number, b: number) => x >= a && x <= b
/** 一块面片归哪种材质：i 处的 x、它在截面的第几段、这里是不是车厢 */
function kindOf(x: number, a: number, t: number, fine: number): Kind {
  if (a <= 2) return 'trim'                                              // 车底和下裙：黑色塑料
  if (a === 5 && x > 1.96 && x < 2.3) return 'lamp'                      // 大灯：包住前角的一条
  if ((a === 5 && x < -2.1 && x > -2.34) || (a >= 6 && x < -2.318 && x > -2.343)) return 'tail'   // 尾灯：包住后角，再横贯车尾的一条
  if (a === 6 && t > 0.75) {
    if (inR(x, -0.13, 0.66) || inR(x, -1.22, -0.25) || inR(x, -1.52, -1.3)) return 'glass'
    if (inR(x, -1.6, 0.95)) return 'gloss'                               // 窗框和 B 柱：亮黑
  }
  if (a >= 7 && !(a === 7 && fine < 2)) {                               // 紧挨车顶边的一窄条留作 A 柱、C 柱和车顶纵梁
    if (inR(x, 0.47, 1.0) || inR(x, -1.74, -0.98)) return 'glass'        // 前风挡、后窗
    if (a === 8 && inR(x, -0.9, 0.4)) return 'glass'                     // 玻璃车顶
  }
  return 'body'
}

/** 整张车皮：按材质分成几块，共用一套顶点 */
function buildBody() {
  const NS = 190, H = SEGS * K, R = 2 * H
  const xs = Array.from({ length: NS + 1 }, (_, i) => { const u = i / NS * 2 - 1; return DIM.half * (0.55 * Math.sin(u * Math.PI / 2) + 0.45 * u) })
  const pos = new Float32Array((NS + 1) * R * 3 + 6), inside = new Uint8Array((NS + 1) * R), ts: number[] = []
  const v = new THREE.Vector3()
  xs.forEach((x, i) => {
    const { c, t } = section(x); ts.push(t)
    for (let j = 0; j < R; j++) {
      const jj = j <= H ? j : R - j, side = j <= H ? 1 : -1
      c.getPoint(jj / H, v)
      let px = x, py = v.y
      // 轮拱：落在轮拱圆里的车侧顶点挪到圆上，全在圆里的面片不要
      if (jj >= K && jj <= 6 * K) for (const ax of [DIM.axF, DIM.axR]) {
        const dx = px - ax, dy = py - DIM.wheel, d = Math.hypot(dx, dy)
        if (d < DIM.arch) {
          inside[i * R + j] = 1
          if (dy > 0) { const k = DIM.arch / Math.max(d, 1e-4); px = ax + dx * k; py = DIM.wheel + dy * k }
          else px = ax + Math.sign(dx || 1) * Math.sqrt(DIM.arch * DIM.arch - dy * dy)
        }
      }
      pos.set([px, py, v.x * side], (i * R + j) * 3)
    }
  })
  const idx: Record<Kind, number[]> = { body: [], glass: [], lamp: [], tail: [], trim: [], gloss: [] }
  for (let i = 0; i < NS; i++) for (let j = 0; j < R; j++) {
    const j1 = (j + 1) % R, a = i * R + j, b = (i + 1) * R + j, c = i * R + j1, d = (i + 1) * R + j1
    if (inside[a] && inside[b] && inside[c] && inside[d]) continue
    const jj = j < H ? j : R - 1 - j, seg = Math.floor(jj / K)
    idx[kindOf((xs[i] + xs[i + 1]) / 2, seg, (ts[i] + ts[i + 1]) / 2, jj % K)].push(a, b, c, b, d, c)
  }
  // 车头、车尾各补一个封口
  const tail = (NS + 1) * R, nose = tail + 1
  pos.set([xs[0], (yTop(xs[0]) + yBot(xs[0])) / 2, 0], tail * 3); pos.set([xs[NS], (yTop(xs[NS]) + yBot(xs[NS])) / 2, 0], nose * 3)
  for (let j = 0; j < R; j++) { idx.body.push(tail, (j + 1) % R, j); idx.body.push(nose, NS * R + j, NS * R + (j + 1) % R) }
  const all = new THREE.BufferGeometry()
  all.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  all.setIndex(Object.values(idx).flat()); all.computeVertexNormals()
  const out = {} as Record<Kind, THREE.BufferGeometry>
  for (const k of Object.keys(idx) as Kind[]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', all.attributes.position); g.setAttribute('normal', all.attributes.normal); g.setIndex(idx[k]); out[k] = g }
  return out
}
/** 门缝、机盖缝：贴着车皮的细黑线 */
function buildSeams() {
  const gs: THREE.BufferGeometry[] = []
  const line = (pts: V3[]) => gs.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), pts.length * 2, 0.0035, 5))
  for (const side of [1, -1]) {
    for (const x of [0.97, -0.2, -1.27]) line(Array.from({ length: 12 }, (_, i) => skin(x + (x < -1 ? -0.12 * sstep(0, 1, 1 - i / 11) : 0), 2.9 + i / 11 * 3, side, 0.002)))
    line(Array.from({ length: 30 }, (_, i) => skin(-1.27 + i / 29 * 2.24, 2.9, side, 0.002)))
  }
  line(Array.from({ length: 25 }, (_, i) => { const a = 6.2 + i / 24 * 5.6; const p = a <= 9 ? skin(1.06, a, 1, 0) : skin(1.06, 18 - a, -1, 0); return [p[0], p[1] + 0.002, p[2]] as V3 }))
  return mergeGeometries(gs)
}

// ---------- 车轮 ----------
const TIRE: RY[] = [[0.236, -0.1], [0.262, -0.117], [0.3, -0.114], [0.322, -0.094], [0.33, -0.07], [0.33, -0.05], [0.324, -0.046], [0.324, -0.036], [0.33, -0.032], [0.33, -0.008], [0.324, -0.004], [0.324, 0.004], [0.33, 0.008], [0.33, 0.032], [0.324, 0.036], [0.324, 0.046], [0.33, 0.05], [0.33, 0.07], [0.322, 0.094], [0.3, 0.114], [0.262, 0.117], [0.236, 0.1]]
export function buildWheel() {
  const tire = lathe(TIRE, { segs: 56, crease: 40, closed: true })
  const barrel = lathe([[0.2, -0.1], [0.236, -0.1], [0.24, -0.09], [0.236, -0.08], [0.226, 0.07], [0.24, 0.092], [0.236, 0.102], [0.2, 0.102], [0.214, 0.07], [0.214, -0.08]], { segs: 56, closed: true })
  // 轮辐：一块圆盘上开五个窗
  const s = new THREE.Shape(); s.absarc(0, 0, 0.222, 0, Math.PI * 2, false)
  for (let i = 0; i < 5; i++) {
    const a0 = i / 5 * Math.PI * 2 + 0.2, a1 = (i + 1) / 5 * Math.PI * 2 - 0.2, h = new THREE.Path()
    h.absarc(0, 0, 0.198, a0 - 0.08, a1 + 0.08, false); h.absarc(0, 0, 0.082, a1 - 0.2, a0 + 0.2, true); h.closePath(); s.holes.push(h)
  }
  const face = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2, curveSegments: 20 })
  face.translate(0, 0, 0.062)
  return { tire, barrel, face, hub: disc(0.07, 0.03, { segs: 32 }), nuts: bolts(5, 0.048, 0.017, 0.012), rotor: disc(0.165, 0.024, { hole: 0.06, segs: 48 }) }
}

/** 车每帧要用的量：车轮转过的角度（rad）、刹车盘有多热（0–1） */
export interface CarLive { wheel: number; disc: number }

export function Wheel({ at, side, live, geo }: { at: [number, number]; side: 1 | -1; live?: RefObject<CarLive>; geo: ReturnType<typeof buildWheel> }) {
  const spin = useRef<THREE.Group>(null), rotor = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(() => {
    const L = live?.current; if (!L) return
    if (spin.current) spin.current.rotation.z = -L.wheel
    if (rotor.current) { rotor.current.emissiveIntensity = L.disc * 2.6; rotor.current.emissive.set(L.disc > 0.02 ? COL.hot : '#000000') }
  })
  return <group position={[at[0], DIM.wheel, at[1] * side]} scale={[1, 1, side]}>
    <group ref={spin}>
      <mesh geometry={geo.tire} rotation-x={Math.PI / 2} castShadow><meshStandardMaterial color="#17181a" roughness={0.88} /></mesh>
      <mesh geometry={geo.barrel} rotation-x={Math.PI / 2}><meshStandardMaterial color="#6f777e" metalness={0.9} roughness={0.4} /></mesh>
      <mesh geometry={geo.face}><meshStandardMaterial color="#7d858c" metalness={0.9} roughness={0.36} /></mesh>
      <mesh geometry={geo.hub} rotation-x={Math.PI / 2} position={[0, 0, 0.062]}><meshStandardMaterial color="#2a2d31" metalness={0.7} roughness={0.35} /></mesh>
      <mesh geometry={geo.nuts} rotation-x={Math.PI / 2} position={[0, 0, 0.09]}><Metal kind="chrome" /></mesh>
      <mesh geometry={geo.rotor} rotation-x={Math.PI / 2} position={[0, 0, 0.012]}><meshStandardMaterial ref={rotor} color="#8d9094" metalness={0.9} roughness={0.42} emissive="#000000" toneMapped={false} /></mesh>
    </group>
    {/* 卡钳不转 */}
    <RoundedBox args={[0.1, 0.17, 0.07]} radius={0.016} position={[-0.135, 0.06, 0.026]} rotation-z={0.5}><meshPhysicalMaterial color="#c8312a" roughness={0.4} clearcoat={0.6} /></RoundedBox>
  </group>
}

// ---------- 底盘 ----------
/** 电池包：铝合金托盘和盖板，盖板上一条电量条；heat 0–1 时盖板发红 */
export function PackBox({ soc = null, heat = 0, lid = true }: { soc?: number | null; heat?: number; lid?: boolean }) {
  const ribs = useMemo(() => { const t = makeRibs(18, '#7d868d').clone(); t.repeat.set(1, 1); t.needsUpdate = true; return t }, [])
  const [w, h, d] = PACK_BOX.s
  const hot = useMemo(() => new THREE.Color('#99a2a8').lerp(new THREE.Color('#ff5a2a'), Math.min(1, heat)), [heat])
  return <group position={PACK_BOX.c}>
    <RoundedBox args={[w, h, d]} radius={0.02} castShadow><Metal kind="aluminum" grain="cast" rough={0.5} /></RoundedBox>
    {lid && <mesh position={[0, h / 2 + 0.002, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[w - 0.08, d - 0.08]} /><meshStandardMaterial map={ribs} color={hot} metalness={0.5} roughness={0.5} emissive={COL.hot} emissiveIntensity={heat * 0.9} /></mesh>}
    {/* 两侧的边梁和一圈螺栓头 */}
    {[-1, 1].map(s => <mesh key={s} position={[0, -0.01, s * (d / 2 + 0.02)]}><boxGeometry args={[w - 0.1, 0.07, 0.04]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
    {/* 高压接插件 */}
    <RoundedBox args={[0.1, 0.07, 0.2]} radius={0.012} position={[-w / 2 + 0.03, h / 2 + 0.03, 0.34]}><meshStandardMaterial color={COL.hv} roughness={0.5} /></RoundedBox>
    {soc !== null && <group position={[0, h / 2 + 0.006, 0]}>
      <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[w - 0.3, 0.2]} /><meshBasicMaterial color="#0d1512" /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[-(w - 0.34) * (1 - soc) / 2, 0.002, 0]}><planeGeometry args={[(w - 0.34) * Math.max(0.01, soc), 0.16]} /><meshBasicMaterial color={soc < 0.25 ? '#ffb23a' : COL.li} toneMapped={false} /></mesh>
    </group>}
  </group>
}

function tube(pts: V3[], r: number, segs = 24) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), segs, r, 10) }
function Chassis({ soc, heat }: { soc: number | null; heat: number }) {
  const geo = useMemo(() => ({
    hv: tube(HV_PATH, 0.017), port: tube(PORT_PATH, 0.014),
    motor: lathe([[0, -0.15], [0.12, -0.15], [0.14, -0.13], [0.14, 0.13], [0.12, 0.15], [0, 0.15]], { segs: 40 }),
    fins: mergeGeometries(Array.from({ length: 9 }, (_, i) => { const g = disc(0.152, 0.008, { hole: 0.13, segs: 40 }); g.translate(0, -0.108 + i * 0.026, 0); return g })),
    gear: lathe([[0, -0.06], [0.16, -0.06], [0.18, -0.04], [0.18, 0.04], [0.16, 0.06], [0, 0.06]], { segs: 40 }),
    frame: mergeGeometries([
      ...[DIM.axF, DIM.axR].flatMap(x => [new THREE.BoxGeometry(0.09, 0.07, 1.2).translate(x + 0.26, 0.24, 0), new THREE.BoxGeometry(0.09, 0.07, 1.2).translate(x - 0.26, 0.24, 0),
        ...[-1, 1].flatMap(s => [new THREE.BoxGeometry(0.62, 0.07, 0.07).translate(x, 0.24, s * 0.5), new THREE.BoxGeometry(0.05, 0.035, 0.34).translate(x + 0.1, 0.22, s * 0.62), new THREE.BoxGeometry(0.05, 0.035, 0.34).translate(x - 0.12, 0.22, s * 0.62),
          new THREE.CylinderGeometry(0.035, 0.035, 0.46, 14).rotateZ(x > 0 ? -0.12 : 0.12).translate(x, 0.55, s * 0.6), new THREE.CylinderGeometry(0.055, 0.055, 0.2, 14).translate(x, 0.74, s * 0.6)])]),
      ...[-1, 1].map(s => new THREE.BoxGeometry(2.9, 0.06, 0.1).translate(0.02, 0.2, s * 0.8)),
      new THREE.CylinderGeometry(0.022, 0.022, 1.36, 10).rotateX(Math.PI / 2).translate(DIM.axF - 0.14, 0.32, 0),
    ]),
    shafts: mergeGeometries([new THREE.CylinderGeometry(0.02, 0.02, 1.5, 12).rotateX(Math.PI / 2).translate(DIM.axR, DIM.wheel, 0)]),
  }), [])
  const seat = (x: number, z: number, w: number) => <group key={`${x}${z}`} position={[x, 0.33, z]}>
    <RoundedBox args={[0.5, 0.12, w]} radius={0.045} position={[0, 0.08, 0]}><meshStandardMaterial color="#2a2d33" roughness={0.8} /></RoundedBox>
    <RoundedBox args={[0.13, 0.62, w]} radius={0.05} position={[-0.25, 0.4, 0]} rotation-z={0.24}><meshStandardMaterial color="#30343a" roughness={0.8} /></RoundedBox>
    {w < 1 && <RoundedBox args={[0.1, 0.2, 0.26]} radius={0.04} position={[-0.36, 0.8, 0]} rotation-z={0.18}><meshStandardMaterial color="#2a2d33" roughness={0.8} /></RoundedBox>}
  </group>
  return <group>
    <PackBox soc={soc} heat={heat} />
    <mesh geometry={geo.frame} castShadow><meshStandardMaterial color="#23272c" metalness={0.6} roughness={0.5} /></mesh>
    <mesh geometry={geo.shafts}><Metal kind="steel" grain="turned" /></mesh>
    {/* 后桥上的电驱：电机、减速器、上面的控制器 */}
    <group position={[DIM.axR, DIM.wheel, 0]}>
      <mesh geometry={geo.motor} rotation-x={Math.PI / 2} position={[0, 0, -0.05]} castShadow><Metal kind="aluminum" grain="cast" rough={0.45} /></mesh>
      <mesh geometry={geo.fins} rotation-x={Math.PI / 2} position={[0, 0, -0.05]}><Metal kind="aluminum" grain="cast" rough={0.5} /></mesh>
      <mesh geometry={geo.gear} rotation-x={Math.PI / 2} position={[0.04, -0.02, 0.17]} castShadow><Metal kind="aluminum" grain="cast" rough={0.5} /></mesh>
      <RoundedBox args={[0.3, 0.1, 0.34]} radius={0.02} position={[0, 0.2, 0]}><Metal kind="aluminum" grain="brushed" /></RoundedBox>
      <RoundedBox args={[0.08, 0.05, 0.1]} radius={0.01} position={[0, 0.23, 0.12]}><meshStandardMaterial color={COL.hv} roughness={0.5} /></RoundedBox>
    </group>
    <mesh geometry={geo.hv}><meshStandardMaterial color={COL.hv} roughness={0.45} /></mesh>
    <mesh geometry={geo.port}><meshStandardMaterial color={COL.hv} roughness={0.45} /></mesh>
    {/* 座椅和方向盘 */}
    {seat(0.22, -0.4, 0.5)}{seat(0.22, 0.4, 0.5)}{seat(-0.78, 0, 1.3)}
    <mesh position={[0.74, 0.93, -0.4]} rotation={[0, Math.PI / 2, -0.4]}><torusGeometry args={[0.17, 0.016, 10, 32]} /><meshStandardMaterial color="#1c1e22" roughness={0.6} /></mesh>
    <RoundedBox args={[0.3, 0.2, 1.5]} radius={0.06} position={[0.95, 0.86, 0]}><meshStandardMaterial color="#25282d" roughness={0.8} /></RoundedBox>
  </group>
}

/**
 * 整车。ghost：车身半透明；live：车轮转角和刹车盘温度；soc：电池包上的电量条（null 不画）；heat：电池包发红的程度；
 * color：车漆的颜色。children 画在车的坐标里（力的箭头、流动的光点）。
 */
export function Car({ ghost = false, live, soc = null, heat = 0, color = '#2f6f96', children }: { ghost?: boolean; live?: RefObject<CarLive>; soc?: number | null; heat?: number; color?: string; children?: ReactNode }) {
  const body = useMemo(buildBody, []), seams = useMemo(buildSeams, []), wheel = useMemo(buildWheel, [])
  const liner = useMemo(() => new THREE.CylinderGeometry(DIM.arch + 0.004, DIM.arch + 0.004, 0.42, 36, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateZ(-Math.PI / 2), [])
  const mirror = useMemo(() => new THREE.SphereGeometry(1, 20, 14), [])
  const paint = ghost
    ? <meshPhysicalMaterial color="#cfe6f2" transparent opacity={0.13} roughness={0.2} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} />
    : <meshPhysicalMaterial color={color} metalness={0.55} roughness={0.34} clearcoat={1} clearcoatRoughness={0.12} side={THREE.DoubleSide} />
  const soft = (c: string, o: number) => ghost ? <meshStandardMaterial color="#cfe6f2" transparent opacity={0.08} side={THREE.DoubleSide} depthWrite={false} /> : <meshPhysicalMaterial color={c} roughness={0.3} clearcoat={o} side={THREE.DoubleSide} />
  return <group>
    <mesh geometry={body.body} castShadow={!ghost} renderOrder={ghost ? 6 : 0}>{paint}</mesh>
    <mesh geometry={body.trim} castShadow={!ghost} renderOrder={ghost ? 6 : 0}>{ghost ? soft('#000', 0) : <meshStandardMaterial color="#1b1d20" roughness={0.75} side={THREE.DoubleSide} />}</mesh>
    <mesh geometry={body.gloss} renderOrder={ghost ? 6 : 0}>{soft('#0c0d0f', 1)}</mesh>
    <mesh geometry={body.glass} renderOrder={7}><meshStandardMaterial color="#0b1216" transparent opacity={ghost ? 0.1 : 0.84} roughness={0.08} metalness={0} side={THREE.DoubleSide} depthWrite={false} envMapIntensity={0.55} /></mesh>
    <mesh geometry={body.lamp} renderOrder={ghost ? 6 : 0}><meshStandardMaterial color="#f4f8ff" emissive="#dfeaff" emissiveIntensity={ghost ? 0.5 : 1.1} roughness={0.2} transparent={ghost} opacity={ghost ? 0.5 : 1} /></mesh>
    <mesh geometry={body.tail} renderOrder={ghost ? 6 : 0}><meshStandardMaterial color="#b3121a" emissive="#ff2a2a" emissiveIntensity={ghost ? 0 : 1.0} roughness={0.25} transparent={ghost} opacity={ghost ? 0.1 : 1} depthWrite={!ghost} /></mesh>
    {!ghost && <mesh geometry={seams}><meshBasicMaterial color="#111316" /></mesh>}
    {/* 后视镜、门把手 */}
    {[1, -1].map(s => <group key={s}>
      <mesh geometry={mirror} position={skin(0.82, 6.15, s, 0.1)} scale={[0.1, 0.055, 0.045]} castShadow={!ghost} renderOrder={ghost ? 6 : 0}>{paint}</mesh>
      {!ghost && [0.02, -1.02].map(x => <RoundedBox key={x} args={[0.17, 0.022, 0.012]} radius={0.005} position={skin(x, 5.25, s, 0.002)}><meshStandardMaterial color="#17191c" roughness={0.4} metalness={0.5} /></RoundedBox>)}
    </group>)}
    {/* 轮拱里的黑色内衬 */}
    {!ghost && [DIM.axF, DIM.axR].flatMap(x => [1, -1].map(s => <mesh key={`${x}${s}`} geometry={liner} position={[x, DIM.wheel, s * 0.68]}><meshStandardMaterial color="#0e0f11" roughness={0.95} side={THREE.DoubleSide} /></mesh>))}
    {[DIM.axF, DIM.axR].flatMap(x => ([1, -1] as const).map(s => <Wheel key={`${x}${s}`} at={[x, DIM.track]} side={s} live={live} geo={wheel} />))}
    <Chassis soc={soc} heat={heat} />
    {children}
  </group>
}
