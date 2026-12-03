// 两辆家用轿车（拓展课的充电站用）：车身是一张放样曲面，沿车长取一百多个截面（每个截面从车底中线绕到车顶中线）连成一张皮，
// 前后轮拱从曲面上挖出来；车窗、车灯、下边的黑色饰板按位置分到不同材质。车漆带清漆高光，轮子有胎侧、轮辋和五辐轮毂。
// 写法参照循环经济实验室的赛车（自己重写的外形：普通的四门轿车，电动车车头封闭、燃油车有进气格栅）。
// 车的 +x 是车头，+y 是车顶，+z 是右手边；原点在四个轮子着地的平面中心。长 4.7 m、宽 1.84 m、高 1.48 m。
import { useMemo } from 'react'
import * as THREE from 'three'
import { Metal, bolts, disc, lathe, type RY } from '@/lab-kit'

const HALF = 2.35, AXLE = { f: 1.42, r: -1.42 }, WHEEL_R = 0.34, ARCH = 0.41, TRACK = 0.8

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
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const inR = (x: number, a: number, b: number) => x >= a && x <= b

/** 轿车的侧面轮廓（车顶线、腰线、车底线）和俯视的半宽 */
const yTop = smooth([[-2.35, 0.5], [-2.32, 0.88], [-2.2, 1.0], [-1.9, 1.04], [-1.45, 1.1], [-0.95, 1.42], [-0.3, 1.48], [0.35, 1.45], [0.75, 1.32], [1.25, 1.0], [1.8, 0.9], [2.2, 0.8], [2.35, 0.55]])
const yBelt = smooth([[-2.35, 0.52], [-2.25, 0.95], [-1.6, 1.0], [-0.5, 0.98], [0.6, 0.95], [1.3, 0.9], [2.1, 0.78], [2.35, 0.55]])
const yBot = smooth([[-2.35, 0.42], [-2.28, 0.26], [-2.0, 0.17], [1.9, 0.16], [2.26, 0.2], [2.35, 0.3]])
const wBelt = smooth([[-2.35, 0.05], [-2.34, 0.6], [-2.26, 0.8], [-1.95, 0.9], [-1.2, 0.92], [1.2, 0.92], [1.85, 0.9], [2.15, 0.82], [2.3, 0.66], [2.345, 0.45], [2.35, 0.05]])

const K = 8, SEGS = 9
/** x 处的半个截面：从车底中线到车顶中线的十个关键点 [z, y]；t 是这里有多少“车厢”（0 是机盖、后备厢，1 是车厢） */
function section(x: number) {
  const yT = yTop(x), yb = yBot(x), hs = Math.min(1, Math.max(0.12, (yT - yb) / 0.6))
  const yB = Math.min(yBelt(x), yT - 0.06 * hs), w0 = wBelt(x), w = Math.max(w0, 0.34), t = sstep(0.08, 0.3, yT - yB)
  const wE = (1 - t) * w * 0.86 + t * Math.min(0.66, w * 0.76)
  const P: [number, number][] = [
    [0, yb], [0.62 * w, yb], [w - 0.07, yb + 0.02 * hs], [w - 0.015, yb + 0.12 * hs], [w, yb + 0.55 * (yB - yb)],
    [w - 0.018, yB - 0.015 * hs], [w - 0.06 - 0.02 * t, yB + 0.03 * hs], [wE + 0.015, yT - (0.012 + 0.06 * t) * hs], [0.5 * wE, yT - 0.006], [0, yT],
  ]
  for (const p of P) p[0] *= w0 / w
  return { c: new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal'), t }
}

type Kind = 'paint' | 'glass' | 'lamp' | 'tail' | 'trim' | 'grille'
/** 一块面片归哪种材质：x、在截面的第几段、是不是车厢、这一段里的第几小格；grille 为真时车头下部是进气格栅 */
function kindOf(x: number, a: number, t: number, fine: number, grille: boolean): Kind {
  if (a <= 1) return 'trim'
  if (a <= 2 && (x > 2.15 || x < -2.2)) return 'trim'                        // 前后保险杠下沿
  if (grille && a === 3 && x > 2.22) return 'grille'
  if (a === 5 && x > 2.0 && x < 2.31) return 'lamp'
  if ((a === 5 && x < -2.12 && x > -2.33) || (a === 6 && x < -2.28)) return 'tail'
  if (a === 6 && t > 0.75 && (inR(x, -0.25, 0.62) || inR(x, -1.3, -0.35))) return 'glass'   // 前后侧窗，中间是 B 柱
  if (a >= 7 && !(a === 7 && fine < 2) && (inR(x, 0.78, 1.22) || inR(x, -1.42, -0.98))) return 'glass'   // 前风挡、后窗
  if (a === 8 && t > 0.9 && inR(x, -0.8, 0.5)) return 'glass'                // 全景天窗
  return 'paint'
}
function buildBody(grille: boolean) {
  const NS = 170, H = SEGS * K, R = 2 * H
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
  const idx: Record<Kind, number[]> = { paint: [], glass: [], lamp: [], tail: [], trim: [], grille: [] }
  for (let i = 0; i < NS; i++) for (let j = 0; j < R; j++) {
    const j1 = (j + 1) % R, a = i * R + j, b = (i + 1) * R + j, c = i * R + j1, d = (i + 1) * R + j1
    if (inside[a] && inside[b] && inside[c] && inside[d]) continue
    const jj = j < H ? j : R - 1 - j
    idx[kindOf((xs[i] + xs[i + 1]) / 2, Math.floor(jj / K), (ts[i] + ts[i + 1]) / 2, jj % K, grille)].push(a, b, c, b, d, c)
  }
  const tail = (NS + 1) * R, nose = tail + 1
  pos.set([xs[0], (yTop(xs[0]) + yBot(xs[0])) / 2, 0], tail * 3); pos.set([xs[NS], (yTop(xs[NS]) + yBot(xs[NS])) / 2, 0], nose * 3)
  for (let j = 0; j < R; j++) { idx.trim.push(tail, (j + 1) % R, j); idx.trim.push(nose, NS * R + j, NS * R + (j + 1) % R) }
  const all = new THREE.BufferGeometry()
  all.setAttribute('position', new THREE.BufferAttribute(pos, 3)); all.setIndex(Object.values(idx).flat()); all.computeVertexNormals()
  const out = {} as Record<Kind, THREE.BufferGeometry>
  for (const k of Object.keys(idx) as Kind[]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', all.attributes.position); g.setAttribute('normal', all.attributes.normal); g.setIndex(idx[k]); out[k] = g }
  return out
}

// ---------- 车轮 ----------
const TIRE: RY[] = [[0.24, -0.11], [0.27, -0.125], [0.31, -0.122], [0.332, -0.1], [0.34, -0.07], [0.34, 0.07], [0.332, 0.1], [0.31, 0.122], [0.27, 0.125], [0.24, 0.11]]
function buildWheel() {
  const tire = lathe(TIRE, { segs: 56, crease: 40, closed: true }); tire.rotateX(Math.PI / 2)
  const barrel = lathe([[0.2, -0.11], [0.242, -0.11], [0.246, -0.1], [0.232, -0.08], [0.232, 0.08], [0.246, 0.1], [0.242, 0.112], [0.2, 0.112]], { segs: 56, closed: true }); barrel.rotateX(Math.PI / 2)
  const s = new THREE.Shape(); s.absarc(0, 0, 0.232, 0, Math.PI * 2, false)
  for (let i = 0; i < 5; i++) {
    const a0 = i / 5 * Math.PI * 2 + 0.22, a1 = (i + 1) / 5 * Math.PI * 2 - 0.22, h = new THREE.Path()
    h.absarc(0, 0, 0.2, a0 - 0.08, a1 + 0.08, false); h.absarc(0, 0, 0.085, a1 - 0.2, a0 + 0.2, true); h.closePath(); s.holes.push(h)
  }
  const face = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2, curveSegments: 20 }); face.translate(0, 0, 0.065)
  const hub = disc(0.07, 0.03, { segs: 32 }); hub.rotateX(Math.PI / 2); hub.translate(0, 0, 0.07)
  const nuts = bolts(5, 0.046, 0.016, 0.012); nuts.rotateX(Math.PI / 2); nuts.translate(0, 0, 0.095)
  return { tire, barrel, face, hub, nuts }
}
let wheelCache: ReturnType<typeof buildWheel> | null = null
function Wheel() {
  const g = (wheelCache ??= buildWheel())
  return <group>
    <mesh geometry={g.tire} castShadow><meshStandardMaterial color="#151618" roughness={0.86} /></mesh>
    <mesh geometry={g.barrel}><meshStandardMaterial color="#2b2e33" metalness={0.8} roughness={0.4} /></mesh>
    <mesh geometry={g.face} castShadow><Metal kind="aluminum" grain="turned" /></mesh>
    <mesh geometry={g.hub}><meshStandardMaterial color="#26292d" metalness={0.7} roughness={0.35} /></mesh>
    <mesh geometry={g.nuts}><Metal kind="chrome" /></mesh>
  </group>
}

const cache: Partial<Record<'ev' | 'ice', Record<Kind, THREE.BufferGeometry>>> = {}
/** 一辆轿车。at 位置；color 车漆；ev 为真时是电动车（车头封闭、左后翼子板上一个充电口），否则是燃油车（进气格栅、排气管） */
export function Sedan({ at, color, yaw = 0, ev = false }: { at: [number, number, number]; color: string; yaw?: number; ev?: boolean }) {
  const g = useMemo(() => (cache[ev ? 'ev' : 'ice'] ??= buildBody(!ev)), [ev])
  const side = THREE.DoubleSide
  return <group position={at} rotation-y={yaw}>
    <mesh geometry={g.paint} castShadow receiveShadow><meshPhysicalMaterial color={color} roughness={0.3} metalness={0.35} clearcoat={1} clearcoatRoughness={0.06} envMapIntensity={1} side={side} /></mesh>
    <mesh geometry={g.glass}><meshPhysicalMaterial color="#0b1117" roughness={0.04} metalness={0.2} clearcoat={1} clearcoatRoughness={0.02} envMapIntensity={1.8} transparent opacity={0.9} side={side} /></mesh>
    <mesh geometry={g.trim} castShadow><meshStandardMaterial color="#161719" roughness={0.7} side={side} /></mesh>
    <mesh geometry={g.grille}><meshStandardMaterial color="#0d0e10" roughness={0.45} metalness={0.5} side={side} /></mesh>
    <mesh geometry={g.lamp}><meshStandardMaterial color="#f4f1e6" emissive="#fff3d0" emissiveIntensity={0.6} roughness={0.15} side={side} /></mesh>
    <mesh geometry={g.tail}><meshStandardMaterial color="#c8231c" emissive="#90100a" emissiveIntensity={0.5} roughness={0.25} side={side} /></mesh>
    {/* 车舱里的内饰：玻璃后面不是空的 */}
    <mesh position={[-0.3, 1.02, 0]}><boxGeometry args={[1.6, 0.3, 1.36]} /><meshStandardMaterial color="#0a0b0c" roughness={0.9} /></mesh>
    {/* 后视镜和门把手 */}
    {[-1, 1].map(s => <group key={s}>
      <mesh position={[0.72, 1.04, s * 0.98]} castShadow><boxGeometry args={[0.16, 0.1, 0.16]} /><meshPhysicalMaterial color={color} roughness={0.3} clearcoat={1} /></mesh>
      {[0.25, -0.75].map(x => <mesh key={x} position={[x, 0.95, s * 0.915]}><boxGeometry args={[0.16, 0.03, 0.02]} /><Metal kind="chrome" /></mesh>)}
    </group>)}
    {ev ? <mesh position={[-1.75, 0.92, -0.9]}><boxGeometry args={[0.16, 0.12, 0.02]} /><meshStandardMaterial color="#1b1d20" roughness={0.4} /></mesh>
      : <mesh position={[-2.33, 0.26, -0.45]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.04, 0.04, 0.14, 16, 1, true]} /><meshStandardMaterial color="#9aa0a6" metalness={0.9} roughness={0.3} side={side} /></mesh>}
    {([[AXLE.f, 1], [AXLE.f, -1], [AXLE.r, 1], [AXLE.r, -1]] as const).map(([x, s], i) => <group key={i} position={[x, WHEEL_R, s * TRACK]} rotation-y={s > 0 ? 0 : Math.PI}><Wheel /></group>)}
  </group>
}
/** 车尾排气管口的位置（车的本地坐标） */
export const TAILPIPE: [number, number, number] = [-2.4, 0.26, -0.45]
