// 赛车：四门房车赛车。车身是一张放样曲面：沿车长取一百多个截面（每个截面从车底中线绕到车顶中线），连成一张皮；
// 前后轮拱在曲面上挖出来。低矮的楔形车头、倾斜的前风挡、弧形车顶、溜下去的后窗、短尾；车漆带清漆高光，
// 机盖到车尾一道白色赛车条纹。另加前铲、侧裙、尾翼、扩散器、后视镜、车门号码。外形是自己画的，不是哪一款在售车型。
// 车的 +x 是车头，+y 是车顶，+z 是右手边；原点在四个轮子着地的平面中心。长 4.5 m、宽 1.8 m、高 1.33 m。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, bolts, disc, lathe, type RY } from '@/lab-kit'
import { makeNumber } from './mats'

const HALF = 2.25, AXLE = { f: 1.38, r: -1.36 }, WHEEL_R = 0.33, ARCH = 0.4, TRACK = 0.78

// ---------- 车身曲面 ----------
/** 过一串 [x, y] 点的光滑曲线（三次埃尔米特插值） */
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
// 侧面轮廓：车顶线、腰线（车窗下沿）、车底线；俯视：腰线处的半宽
const yTop = smooth([[-2.25, 0.5], [-2.22, 0.82], [-2.12, 0.93], [-1.85, 0.97], [-1.55, 0.99], [-1.0, 1.26], [-0.5, 1.33], [0.1, 1.32], [0.42, 1.25], [1.0, 0.9], [1.5, 0.8], [1.95, 0.69], [2.18, 0.57], [2.25, 0.4]])
const yBelt = smooth([[-2.25, 0.52], [-2.15, 0.88], [-1.5, 0.94], [-0.5, 0.93], [0.6, 0.9], [1.2, 0.84], [2.0, 0.66], [2.25, 0.42]])
const yBot = smooth([[-2.25, 0.4], [-2.2, 0.24], [-1.95, 0.13], [1.85, 0.12], [2.16, 0.13], [2.25, 0.2]])
const wBelt = smooth([[-2.25, 0.05], [-2.24, 0.55], [-2.18, 0.76], [-1.9, 0.88], [-1.2, 0.9], [1.2, 0.9], [1.8, 0.88], [2.08, 0.8], [2.2, 0.66], [2.245, 0.45], [2.25, 0.05]])
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

const K = 8, SEGS = 9      // 每两个关键点之间几段；半个截面有几段
/** x 处的半个截面：从车底中线到车顶中线的十个关键点 [z, y]；t 是这里有多少“车厢”（0 是机盖、后备厢，1 是车厢） */
function section(x: number) {
  const yT = yTop(x), yb = yBot(x), hs = Math.min(1, Math.max(0.12, (yT - yb) / 0.6))
  const yB = Math.min(yBelt(x), yT - 0.06 * hs), w0 = wBelt(x), w = Math.max(w0, 0.34), t = sstep(0.08, 0.3, yT - yB)
  const wE = (1 - t) * w * 0.84 + t * Math.min(0.62, w * 0.78)          // 车顶比腰线收进去（侧窗向里倾）
  const P: [number, number][] = [
    [0, yb], [0.62 * w, yb], [w - 0.07, yb + 0.02 * hs], [w - 0.015, yb + 0.12 * hs], [w, yb + 0.55 * (yB - yb)],
    [w - 0.018, yB - 0.015 * hs], [w - 0.06 - 0.02 * t, yB + 0.03 * hs], [wE + 0.015, yT - (0.012 + 0.05 * t) * hs], [0.5 * wE, yT - 0.006], [0, yT],
  ]
  for (const p of P) p[0] *= w0 / w
  return { c: new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal'), t }
}

type Kind = 'paint' | 'stripe' | 'glass' | 'lamp' | 'tail' | 'trim' | 'gloss'
const inR = (x: number, a: number, b: number) => x >= a && x <= b
/** 一块面片归哪种材质：它的 x、在截面的第几段、这里是不是车厢、在这一段里的第几小格 */
function kindOf(x: number, a: number, t: number, fine: number): Kind {
  if (a <= 1) return 'trim'                                                 // 车底
  if (a <= 3 && x > 2.1) return 'trim'                                      // 前保险杠下的进气口
  if (a === 5 && x > 1.9 && x < 2.22) return 'lamp'                          // 大灯：包住前角的一条
  if ((a === 5 && x < -2.02 && x > -2.24) || (a === 6 && x < -2.2 && x > -2.245)) return 'tail'
  if (a === 6 && t > 0.75) {
    if (inR(x, -0.4, 0.36) || inR(x, -1.22, -0.5)) return 'glass'          // 前后侧窗，中间是 B 柱
    if (inR(x, -1.4, 0.5)) return 'gloss'                                   // 窗框：亮黑
  }
  if (a >= 7 && !(a === 7 && fine < 2)) {                                   // 紧挨车顶边的一窄条留作 A 柱、C 柱
    if (inR(x, 0.47, 0.98) || inR(x, -1.48, -0.98)) return 'glass'          // 前风挡、后窗
  }
  if (a === 8 && fine >= 4) return 'stripe'                                 // 中线两侧的白色赛车条纹
  return 'paint'
}

function buildBody() {
  const NS = 180, H = SEGS * K, R = 2 * H
  const xs = Array.from({ length: NS + 1 }, (_, i) => { const u = i / NS * 2 - 1; return HALF * (0.55 * Math.sin(u * Math.PI / 2) + 0.45 * u) })
  const pos = new Float32Array((NS + 1) * R * 3 + 6), inside = new Uint8Array((NS + 1) * R), ts: number[] = [], v = new THREE.Vector3()
  xs.forEach((x, i) => {
    const { c, t } = section(x); ts.push(t)
    for (let j = 0; j < R; j++) {
      const jj = j <= H ? j : R - j, side = j <= H ? 1 : -1
      c.getPoint(jj / H, v)
      let px = x, py = v.y
      // 轮拱：落在轮拱圆里的车侧顶点挪到圆周上，整块都在圆里的面片不要
      if (jj >= K && jj <= 6 * K) for (const ax of [AXLE.f, AXLE.r]) {
        const dx = px - ax, dy = py - WHEEL_R, d = Math.hypot(dx, dy)
        if (d < ARCH) {
          inside[i * R + j] = 1
          if (dy > 0) { const k = ARCH / Math.max(d, 1e-4); px = ax + dx * k; py = WHEEL_R + dy * k }
          else px = ax + Math.sign(dx || 1) * Math.sqrt(ARCH * ARCH - dy * dy)
        }
      }
      pos.set([px, py, v.x * side], (i * R + j) * 3)
    }
  })
  const idx: Record<Kind, number[]> = { paint: [], stripe: [], glass: [], lamp: [], tail: [], trim: [], gloss: [] }
  for (let i = 0; i < NS; i++) for (let j = 0; j < R; j++) {
    const j1 = (j + 1) % R, a = i * R + j, b = (i + 1) * R + j, c = i * R + j1, d = (i + 1) * R + j1
    if (inside[a] && inside[b] && inside[c] && inside[d]) continue
    const jj = j < H ? j : R - 1 - j
    idx[kindOf((xs[i] + xs[i + 1]) / 2, Math.floor(jj / K), (ts[i] + ts[i + 1]) / 2, jj % K)].push(a, b, c, b, d, c)
  }
  // 车头、车尾各补一个封口
  const tail = (NS + 1) * R, nose = tail + 1
  pos.set([xs[0], (yTop(xs[0]) + yBot(xs[0])) / 2, 0], tail * 3); pos.set([xs[NS], (yTop(xs[NS]) + yBot(xs[NS])) / 2, 0], nose * 3)
  for (let j = 0; j < R; j++) { idx.trim.push(tail, (j + 1) % R, j); idx.trim.push(nose, NS * R + j, NS * R + (j + 1) % R) }
  const all = new THREE.BufferGeometry()
  all.setAttribute('position', new THREE.BufferAttribute(pos, 3)); all.setIndex(Object.values(idx).flat()); all.computeVertexNormals()
  const out = {} as Record<Kind, THREE.BufferGeometry>
  for (const k of Object.keys(idx) as Kind[]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', all.attributes.position); g.setAttribute('normal', all.attributes.normal); g.setIndex(idx[k]); out[k] = g }
  return out
}

/** 尾翼：一片翼型截面拉成的翼板 */
function wingGeo() {
  const s = new THREE.Shape(); s.moveTo(-0.17, 0); s.quadraticCurveTo(-0.05, 0.05, 0.17, 0.035); s.quadraticCurveTo(0.05, 0.0, -0.17, 0)
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.66, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 12 })
  g.translate(0, 0, -0.83)
  return g
}

// ---------- 车轮 ----------
const TIRE: RY[] = [[0.235, -0.12], [0.262, -0.135], [0.3, -0.132], [0.322, -0.11], [0.33, -0.08], [0.33, 0.08], [0.322, 0.11], [0.3, 0.132], [0.262, 0.135], [0.235, 0.12]]
function buildWheel() {
  const tire = lathe(TIRE, { segs: 56, crease: 40, closed: true }); tire.rotateX(Math.PI / 2)
  const barrel = lathe([[0.2, -0.12], [0.236, -0.12], [0.24, -0.11], [0.226, -0.09], [0.226, 0.09], [0.24, 0.11], [0.236, 0.122], [0.2, 0.122]], { segs: 56, closed: true }); barrel.rotateX(Math.PI / 2)
  // 轮辐：一块圆盘开五个窗，留下五根辐条
  const s = new THREE.Shape(); s.absarc(0, 0, 0.226, 0, Math.PI * 2, false)
  for (let i = 0; i < 5; i++) {
    const a0 = i / 5 * Math.PI * 2 + 0.2, a1 = (i + 1) / 5 * Math.PI * 2 - 0.2, h = new THREE.Path()
    h.absarc(0, 0, 0.2, a0 - 0.08, a1 + 0.08, false); h.absarc(0, 0, 0.08, a1 - 0.2, a0 + 0.2, true); h.closePath(); s.holes.push(h)
  }
  const face = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2, curveSegments: 20 })
  face.translate(0, 0, 0.07)
  const hub = disc(0.07, 0.03, { segs: 32 }); hub.rotateX(Math.PI / 2); hub.translate(0, 0, 0.075)
  const nuts = bolts(5, 0.046, 0.016, 0.012); nuts.rotateX(Math.PI / 2); nuts.translate(0, 0, 0.1)
  const rotor = disc(0.17, 0.024, { hole: 0.06, segs: 48 }); rotor.rotateX(Math.PI / 2)
  return { tire, barrel, face, hub, nuts, rotor }
}
let wheelCache: ReturnType<typeof buildWheel> | null = null

/** 一只车轮（轴沿 z，外侧朝 +z）：有胎肩和胎侧的轮胎、轮辋、五辐轮辐、中心盖和轮毂螺母 */
export function Wheel({ r = WHEEL_R, brake = false }: { r?: number; brake?: boolean }) {
  const g = (wheelCache ??= buildWheel())
  return <group scale={r / WHEEL_R}>
    <mesh geometry={g.tire} castShadow><meshStandardMaterial color="#151618" roughness={0.86} /></mesh>
    <mesh geometry={g.barrel}><meshStandardMaterial color="#2b2e33" metalness={0.8} roughness={0.4} /></mesh>
    <mesh geometry={g.face} castShadow><meshStandardMaterial color="#b9bec4" metalness={0.9} roughness={0.3} /></mesh>
    <mesh geometry={g.hub}><meshStandardMaterial color="#26292d" metalness={0.7} roughness={0.35} /></mesh>
    <mesh geometry={g.nuts}><Metal kind="chrome" /></mesh>
    {brake && <mesh geometry={g.rotor}><meshStandardMaterial color="#8d9094" metalness={0.9} roughness={0.42} /></mesh>}
  </group>
}

// ---------- 整车 ----------
let carCache: { body: Record<Kind, THREE.BufferGeometry>; wing: THREE.BufferGeometry } | null = null
const getCar = () => (carCache ??= { body: buildBody(), wing: wingGeo() })

/** 一辆赛车。color：车漆；no：车门上的号码；spin：一个 { a } 对象，a 是车轮转过的角度（每帧读）；ghost：半透明的影子；children：挂在车上的东西 */
export function Car({ color = '#c8231c', no = '7', spin, ghost = false, children }: { color?: string; no?: string; spin?: { a: number }; ghost?: boolean; children?: ReactNode }) {
  const g = getCar(), num = useMemo(() => makeNumber(no), [no])
  const wheels = useRef<(THREE.Group | null)[]>([])
  useFrame(() => { if (spin) wheels.current.forEach((w, i) => { if (w) w.rotation.z = (i % 2 ? 1 : -1) * spin.a }) })
  if (ghost) return <group>{(['paint', 'stripe', 'glass', 'gloss'] as Kind[]).map(k => <mesh key={k} geometry={g.body[k]}><meshBasicMaterial color="#ffffff" transparent opacity={k === 'glass' ? 0.12 : 0.22} depthWrite={false} side={THREE.DoubleSide} /></mesh>)}</group>
  const black = <meshStandardMaterial color="#141517" roughness={0.6} metalness={0.2} />
  return <group>
    <mesh geometry={g.body.paint} castShadow receiveShadow><meshPhysicalMaterial color={color} roughness={0.32} metalness={0.05} clearcoat={1} clearcoatRoughness={0.08} envMapIntensity={0.9} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={g.body.stripe} castShadow><meshPhysicalMaterial color="#f1efe8" roughness={0.35} clearcoat={1} clearcoatRoughness={0.08} envMapIntensity={0.9} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={g.body.glass}><meshPhysicalMaterial color="#0b1117" roughness={0.04} metalness={0.2} clearcoat={1} clearcoatRoughness={0.02} envMapIntensity={1.8} transparent opacity={0.88} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={g.body.gloss}><meshPhysicalMaterial color="#0c0d0f" roughness={0.18} clearcoat={1} envMapIntensity={1.2} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={g.body.trim} castShadow><meshStandardMaterial color="#121315" roughness={0.75} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={g.body.lamp}><meshStandardMaterial color="#f4f1e6" emissive="#fff3d0" emissiveIntensity={0.8} roughness={0.15} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={g.body.tail}><meshStandardMaterial color="#d6261f" emissive="#b0120c" emissiveIntensity={0.7} roughness={0.25} side={THREE.DoubleSide} /></mesh>
    {/* 车舱里面：深色的内饰，让玻璃后面不是空的 */}
    <mesh position={[-0.35, 0.92, 0]}><boxGeometry args={[1.5, 0.3, 1.3]} /><meshStandardMaterial color="#0a0b0c" roughness={0.9} /></mesh>
    {/* 前铲、侧裙、扩散器和它的导流片 */}
    <RoundedBox args={[0.24, 0.025, 1.7]} radius={0.01} position={[2.16, 0.11, 0]} castShadow>{black}</RoundedBox>
    {[-1, 1].map(s => <RoundedBox key={s} args={[2.15, 0.09, 0.08]} radius={0.03} position={[0.01, 0.16, s * 0.88]} castShadow>{black}</RoundedBox>)}
    <mesh position={[-2.16, 0.15, 0]} rotation-z={-0.18} castShadow><boxGeometry args={[0.32, 0.025, 1.5]} />{black}</mesh>
    {[-0.6, -0.3, 0, 0.3, 0.6].map(z => <mesh key={z} position={[-2.17, 0.2, z]} rotation-z={-0.18}><boxGeometry args={[0.3, 0.1, 0.012]} />{black}</mesh>)}
    {[-0.42, 0.42].map(z => <mesh key={z} position={[-2.26, 0.27, z]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.045, 0.045, 0.08, 18, 1, true]} /><meshStandardMaterial color="#6d7176" metalness={0.9} roughness={0.35} side={THREE.DoubleSide} /></mesh>)}
    {/* 尾翼：翼板、两块端板、两根鹅颈支架 */}
    <mesh geometry={g.wing} position={[-2.05, 1.2, 0]} rotation-z={-0.08} castShadow>{black}</mesh>
    {[-1, 1].map(s => <group key={s}>
      <RoundedBox args={[0.42, 0.2, 0.012]} radius={0.005} position={[-2.06, 1.2, s * 0.84]} castShadow>{black}</RoundedBox>
      <mesh position={[-1.98, 1.06, s * 0.42]} rotation-z={0.35} castShadow><boxGeometry args={[0.035, 0.3, 0.025]} />{black}</mesh>
    </group>)}
    {/* 后视镜 */}
    {[-1, 1].map(s => <group key={s} position={[0.68, 0.95, s * 0.88]}>
      <mesh position={[0, -0.02, -s * 0.05]}><boxGeometry args={[0.04, 0.03, 0.1]} />{black}</mesh>
      <RoundedBox args={[0.13, 0.09, 0.16]} radius={0.03} position={[0, 0, s * 0.06]} castShadow><meshPhysicalMaterial color={color} roughness={0.32} clearcoat={1} clearcoatRoughness={0.08} /></RoundedBox>
    </group>)}
    {/* 车门上的号码牌 */}
    {[-1, 1].map(s => <mesh key={s} position={[-0.25, 0.58, s * 0.912]} rotation-y={s > 0 ? 0 : Math.PI}><circleGeometry args={[0.19, 32]} /><meshStandardMaterial map={num} transparent roughness={0.5} polygonOffset polygonOffsetFactor={-2} /></mesh>)}
    {([[AXLE.f, 1], [AXLE.f, -1], [AXLE.r, 1], [AXLE.r, -1]] as const).map(([x, s], i) => <group key={i} position={[x, WHEEL_R, s * TRACK]} rotation-y={s > 0 ? 0 : Math.PI}><group ref={e => { wheels.current[i] = e }}><Wheel brake /></group></group>)}
    {children}
  </group>
}
