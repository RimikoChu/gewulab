// 氮的旅程 · 整条河谷：从上面看下去，化肥厂、麦田、豆田、河、湿地、湖都在一处。第 7 课最后走一圈、随堂检测的背景都用它。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Label } from '@/lab-kit'
import { clamp01, fuse, lerp, rng, tube, type V3 } from './kit'
import { Dots } from './lens'
import { Country, Scatter, Storm, Water, once } from './land'
import { REEDS } from './crops'
import { FarWorks } from './factory'
import { useJob, useLazy } from './job'
import { fbm } from './sdf'
import { clump } from './trees'
import { At, Spot, type ViewKey } from './stage'
import { CYCLE } from './physics'

type TSpot = [number, number, number, number]
const W = 150, D = 130, ZC = 6
/** 河的中线：从左后方的山里流到右前方的湖 */
const RIVER: [number, number][] = [[-44, -52], [-30, -36], [-24, -25], [-10, -20], [-3, -11], [2, -3], [8, 1], [14, 4], [22, 8]]
const CURVE = once(() => new THREE.CatmullRomCurve3(RIVER.map(p => new THREE.Vector3(p[0], 0, p[1]))).getSpacedPoints(160))
const toRiver = (x: number, z: number) => { let d = 1e9; for (const p of CURVE()) d = Math.min(d, (p.x - x) ** 2 + (p.z - z) ** 2); return Math.sqrt(d) }
const lakeK = (x: number, z: number) => { const a = Math.atan2((z - 12) / 9, (x - 25) / 14); return Math.hypot((x - 25) / 14, (z - 12) / 9) / (1 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5)) }
const ss = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const wetK = (x: number, z: number) => Math.hypot((x - 9.5) / 6.5, (z - 1.6) / 4.2)
const ground = (x: number, z: number, dr: number) => {
  const back = ss(-24, -52, z + 5 * fbm(x * 0.05, 1, 2, 2)) * (9 + 9 * fbm(x * 0.05 + 3, 2, z * 0.05, 5)), side = ss(34, 60, Math.abs(x + 2)) * (5 + 6 * fbm(x * 0.06, 7, z * 0.06, 4)), roll = 0.25 * fbm(x * 0.06, 4, z * 0.06, 2)
  const land = Math.max(0, back) + Math.max(0, side) * ss(10, -10, z) + roll + 0.3
  return Math.min(lerp(-0.6, land, ss(0.7, 2.3 + Math.max(0, back) * 1.3, dr)), lerp(-1.2, land, ss(0.9, 1.12, lakeK(x, z))))
}
/** 田块：沿着河的方向一条条的 */
const FIELDS = ['#b9a552', '#8da24a', '#cdb45e', '#6f9440', '#a8a850', '#7fa048', '#c2a956']
function paint() {
  const S = 2048, c = document.createElement('canvas'); c.width = S; c.height = Math.round(S * D / W); const g = c.getContext('2d')!, r = rng(19), px = S / W, X = (x: number) => (x + W / 2) * px, Y = (z: number) => (z - ZC + D / 2) * px
  g.fillStyle = '#6d8443'; g.fillRect(0, 0, S, c.height)
  g.save(); g.translate(X(-10), Y(0)); g.rotate(-0.12)
  for (let y = -26; y < 78;) { const h = 2.6 + r() * 3.2; for (let x = -74; x < 94;) { const w = 5 + r() * 9, col = FIELDS[Math.floor(r() * FIELDS.length)]; g.fillStyle = col; g.fillRect(x * px, y * px, w * px, h * px); g.lineWidth = 1.3; for (let k = 0; k < h * px; k += 5) { g.strokeStyle = k % 10 ? 'rgba(60,70,24,0.22)' : 'rgba(255,246,190,0.14)'; g.beginPath(); g.moveTo(x * px, y * px + k); g.lineTo((x + w) * px, y * px + k); g.stroke() } g.strokeStyle = 'rgba(84,96,50,0.9)'; g.lineWidth = 3; g.strokeRect(x * px, y * px, w * px, h * px); x += w } y += h; if (r() < 0.4) { g.fillStyle = '#c8bb96'; g.fillRect(-74 * px, y * px, 168 * px, 0.35 * px); y += 0.35 } }
  g.restore()
  const road = (pts: [number, number][], w: number, col: string) => { g.strokeStyle = col; g.lineWidth = w * px; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); g.stroke() }
  g.fillStyle = '#a9a596'; g.fillRect(X(-27), Y(-17), 15 * px, 9 * px); road([[-64, -6], [-20, -6.5], [-4, -5], [4, -9], [30, -14], [64, -16]], 1.0, '#8c8a82'); road([[-64, -6], [-20, -6.5], [-4, -5], [4, -9], [30, -14], [64, -16]], 0.08, '#e8e2cc'); road([[-19.5, -8], [-19.5, -6]], 1.4, '#8c8a82')
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(40,50,20,0.08)' : 'rgba(250,240,190,0.07)'; const R = 1 + r() * 5; g.fillRect(r() * S, r() * c.height, R, R) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 12; return t
}
function* terrain() {
  const nx = 260, nz = 224, g = new THREE.PlaneGeometry(W, D, nx, nz); g.rotateX(-Math.PI / 2); g.translate(0, 0, ZC)
  const p = g.attributes.position, c = new Float32Array(p.count * 3), q = new THREE.Color(), one = new THREE.Color('#ffffff'), wood = new THREE.Color('#a3b87c'), wood2 = new THREE.Color('#7f9a60'), rock = new THREE.Color('#8a8873'), bank = new THREE.Color('#b8b47e'), bed = new THREE.Color('#5a6148'), marsh = new THREE.Color('#7c9a48')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), dr = toRiver(x, z), h = ground(x, z, dr); p.setY(i, h)
    q.copy(one).lerp(wood, ss(1.2, 3, h)).lerp(wood2, ss(1.2, 3, h) * ss(-0.1, 0.35, fbm(x * 0.25, 9, z * 0.25, 3))).lerp(rock, ss(9, 15, h + 2.5 * fbm(x * 0.2, 1, z * 0.2, 3))); const b = Math.min(1 - ss(1.9, 2.8, dr) + 0, 1); q.lerp(bank, Math.max(b, (1 - ss(1.08, 1.2, lakeK(x, z)))) * 0.75); if (h < -0.1) q.copy(bed); q.lerp(marsh, (1 - ss(0.85, 1.1, wetK(x, z))) * (h > -0.4 ? 0.8 : 0.2)); c.set([q.r, q.g, q.b], i * 3); if (i % 1500 === 1499) yield
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g
}
export function ValleyGround() {
  const geo = useJob('valley', terrain, 1), map = useLazy('valleymap', paint, 1), reeds = useLazy('reeds', () => REEDS(), 3), flash = useRef(0)
  const spots = useMemo(() => {
    const r = rng(8), a: TSpot[] = [], put = (x: number, z: number, s: number) => { const d = toRiver(x, z), h = ground(x, z, d); if (h > 0.1 && d > 2.4 && lakeK(x, z) > 1.13 && !(x > -28 && x < -11 && z > -18 && z < -5)) a.push([x, z, r() * 6, s]) }
    for (let i = 0; i < 26; i++) { const p = CURVE()[Math.floor(r() * 150)], s = r() < 0.5 ? 1 : -1; put(p.x + s * (2.5 + r()), p.z + s * (1.5 + r()), 0.8 + r() * 0.4) }
    for (let i = 0; i < 700; i++) { const x = (r() - 0.5) * 118, z = -27 - r() * 28; put(x, z, 0.7 + r() * 0.6) }
    for (let k = 0; k < 7; k++) { const z = -18 + k * 7 + r() * 3, x0 = -40 + r() * 50; for (let i = 0; i < 11; i++) put(x0 + i * 1.3, z + r() * 0.4, 0.6 + r() * 0.3) }
    for (let i = 0; i < 40; i++) { const t = r() * 6.28; put(25 + Math.cos(t) * (16.5 + r() * 2), 12 + Math.sin(t) * (10.6 + r() * 1.5), 0.8 + r() * 0.5) }
    return a
  }, [])
  const rs = useMemo(() => { const r = rng(5), o: [number, number, number, number, number][] = []; while (o.length < 700) { const x = 3 + r() * 13, z = -3 + r() * 9; if (wetK(x, z) < 1 && toRiver(x, z) > 0.8) o.push([x, -0.1, z, 0.8 + r() * 0.5, r() * 6]) } return o }, [])
  useFrame(({ clock }) => { const t = clock.elapsedTime % 5.5; flash.current = t < 0.12 ? 1 : t > 0.2 && t < 0.3 ? 0.8 : 0 })
  return <>
    {geo && map && <mesh geometry={geo} receiveShadow castShadow><meshStandardMaterial map={map} vertexColors roughness={1} envMapIntensity={0.5} /></mesh>}
    <mesh rotation-x={-Math.PI / 2} position={[0, -0.3, 0]}><planeGeometry args={[900, 900]} /><meshStandardMaterial color="#8f9c58" roughness={1} /></mesh><Country s={1.3} seed={6} z0={-56} y={0.2} trees={0} />
    <Water w={W} d={D} z={ZC + D / 2} y={-0.12} color="#5a93a0" tile={30} ripple={0.07} />
    {geo && <TreesOn spots={spots} />}
    {reeds && [0, 1].map(k => <Scatter key={k} geo={reeds[k]} spots={rs.filter((_, i) => i % 2 === k)} shadow={false} />)}
    <FarWorks at={[-19.5, 0.42, -12.5]} s={0.17} />
    <Storm c={[-5, 12, -26]} w={17} h={7.5} n={120} flash={flash} tone={1} /><Bolt flash={flash} />
  </>
}
function TreesOn({ spots }: { spots: TSpot[] }) {
  const g = useLazy('clumplite', () => clump(true), 1), n = useLazy('clump', () => clump(), 1), at = useMemo(() => spots.map(s => [s[0], ground(s[0], s[1], toRiver(s[0], s[1])) - 0.05, s[1], s[3] * 0.9, s[2]] as [number, number, number, number, number]), [spots])
  const part = useMemo(() => [false, true].map(near => [0, 1, 2].map(k => at.filter((p, i) => i % 3 === k && p[2] > -20 === near))), [at])
  return <>{g?.map((q, k) => <Scatter key={k} geo={q} spots={part[0][k]} tint={0.14} />)}{n?.map((q, k) => <Scatter key={`n${k}`} geo={q} spots={part[1][k]} tint={0.14} />)}</>
}
function Bolt({ flash }: { flash: React.RefObject<number> }) {
  const r = useRef<THREE.Mesh>(null), g = useMemo(() => { const q = rng(6), p: V3[] = []; for (let i = 0; i <= 12; i++) p.push([-7 + (q() - 0.5) * 1.3 + i * 0.12, 12.6 - i, -24 + (q() - 0.5)]); return tube(p, 0.1, 0.05, '#ffffff', '#ffffff', 5, 60) }, [])
  useFrame(() => { if (r.current) r.current.visible = flash.current > 0.1 })
  return <mesh ref={r} geometry={g} visible={false}><meshBasicMaterial color="#f4f0ff" toneMapped={false} /></mesh>
}

// ---------- 五个环节 ----------
const A: V3 = [-20, 1.2, 6], B: V3 = [-3.5, 1.2, 14], P: V3 = [-4.5, 1.8, 3], R: V3 = [10.5, 1.2, 2.5], AIR: V3 = [0.5, 13.4, -12]
/** 每段箭头：起点、弯的最高处、终点、名字放哪儿 */
const PATH: Record<string, [V3, V3, V3, V3]> = {
  fix: [[-2, 13, -13], [-18, 13, -6], A, [-19.5, 10, -4]], nit: [[A[0] + 1, 1.2, A[2] + 1.4], [-13, 3, 14], B, [-13, 3.2, 14.6]], up: [[B[0] + 0.8, 1.2, B[2] - 1], [1.6, 4.6, 8], P, [1.8, 4.4, 8.6]],
  rot: [[P[0] - 1.2, 2, P[2]], [-12.5, 5.6, 2.5], [A[0] + 1.4, 1.6, A[2] - 0.6], [-12, 5.4, 3]], den: [R, [13, 10, -4], [3.6, 12, -13], [12.6, 8.6, -4]],
}
function Link({ k, color, on, hot, onPick }: { k: string; color: string; on: boolean; hot: boolean; onPick: () => void }) {
  const { g, fat, cone } = useMemo(() => {
    const [a, m, b] = PATH[k], c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3(m[0] * 2 - (a[0] + b[0]) / 2, m[1] * 2 - (a[1] + b[1]) / 2, m[2] * 2 - (a[2] + b[2]) / 2), new THREE.Vector3(...b)), e = c.getPointAt(0.93), t = c.getTangentAt(0.97)
    const part = new THREE.CatmullRomCurve3(c.getSpacedPoints(40).slice(0, 38)); return { g: new THREE.TubeGeometry(part, 50, 0.24, 10), fat: new THREE.TubeGeometry(c, 24, 0.85, 6), cone: { p: e.lerp(new THREE.Vector3(...b), 0.5), q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), t) } }
  }, [k])
  const m = useRef<THREE.Group>(null); useFrame(({ clock }) => { if (m.current) m.current.scale.setScalar(1); void clock })
  const mat = <meshBasicMaterial color={on ? color : '#dfe6e4'} transparent opacity={on ? 1 : 0.32} toneMapped={false} />
  return <group ref={m} onClick={e => { e.stopPropagation(); onPick() }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
    <mesh geometry={g}>{mat}</mesh><mesh geometry={fat} visible={false} /><mesh position={cone.p} quaternion={cone.q} scale={hot ? 1.35 : 1}><coneGeometry args={[0.72, 1.7, 20]} />{mat}</mesh></group>
}
/** 箭头上跑的小球 */
function Run({ k, color }: { k: string; color: string }) {
  const c = useMemo(() => { const [a, m, b] = PATH[k]; return new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3(m[0] * 2 - (a[0] + b[0]) / 2, m[1] * 2 - (a[1] + b[1]) / 2, m[2] * 2 - (a[2] + b[2]) / 2), new THREE.Vector3(...b)) }, [k])
  return <Dots n={9} size={0.46} speed={() => 0.32} color={() => color} order={6} path={(i, u, o) => { c.getPoint((u * 0.11 + i / 9 + 0) % 1, o); return 1 }} />
}
const CLOSE: Record<string, ViewKey> = { fix: 'v_fix', nit: 'v_field', up: 'v_field', rot: 'v_field', den: 'v_wet' }
export function ValleyScene({ lit, at, close, onPick }: { lit: string[]; at: string | null; close: boolean; onPick: (key: string) => void }) {
  const cls = 'scene-tag -translate-y-1/2 transition-opacity'
  const labels: Label[] = [
    ...CYCLE.map(c => ({ id: c.key, at: PATH[c.key][3], ax: 0.5, className: `${cls} ${at === c.key ? 'key' : ''}`, style: { opacity: lit.includes(c.key) || at === c.key ? 1 : 0.55 }, children: c.name })),
    { id: 'air', at: [AIR[0], AIR[1] + 1.2, AIR[2]] as V3, ax: 0.5, className: cls, children: '空气里的氮气' },
    ...([['化肥厂', [-19.5, 5.2, -13]], ['河', [-2.2, 0.6, -13]], ['湿地', [8, 1.6, 5.8]], ['湖', [24, 0.6, 11]]] as [string, V3][]).map(([t, p]) => ({ id: t, at: p, ax: 0.5, className: 'scene-name max-lg:!hidden', name: true, children: t })),
  ]
  return <Spot at={close && at ? CLOSE[at] : 'valley'} labels={labels}><At place="valley">
    {CYCLE.map(c => <Link key={c.key} k={c.key} color={c.color} on={lit.includes(c.key)} hot={at === c.key} onPick={() => onPick(c.key)} />)}
    {CYCLE.filter(c => lit.includes(c.key)).map(c => <Run key={c.key} k={c.key} color="#ffffff" />)}
    {/* 随水流走的硝酸根 */}
    <Dots n={14} size={0.3} speed={() => 0.1} color={() => '#ff9a3c'} order={5} path={(i, u, o) => { const t = (u * 0.07 + i / 14) % 1, p = CURVE()[78 + Math.floor(t * 46)]; o.set(p.x, 0.15, p.z); return lit.includes('nit') ? 1 : 0.0001 }} />
  </At></Spot>
}
