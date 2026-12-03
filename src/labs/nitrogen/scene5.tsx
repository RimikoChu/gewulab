// 氮的旅程 · 第 5 课的画面：三块并排的试验田，前面剖开露出土和排水暗管（1 个单位 45 厘米）。
// 农用无人机撒肥、浇水、麦子快放着长到熟、割掉，粮食装袋摆在地头；放大窗里看土粒和根毛。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Painted, lathe, mergeParts, type Label } from '@/lab-kit'
import { clamp01, lerp, rng, seg, type V3 } from './kit'
import { Arrow, C, Dots, Lens, Mol } from './lens'
import { Country, Rain, Scatter, SoilFace, Tilth, Turf, once, type Band } from './land'
import { Crop, TUFTS, WHEAT_LITE, fibrousRoot, rows, type Look } from './crops'
import { useLazy } from './job'
import { Mist } from './flow'
import { makeSign } from './mats'
import { box, cyl } from './steel'
import { At, Spot } from './stage'
import { fateKg, yieldOf, type Dose } from './physics'

export const DOSES: Dose[] = ['0', '150', '300']
export const PX: Record<Dose, number> = { '0': -2.95, '150': 0, '300': 2.95 }
const PW = 2.55, DEPTH = 5, SOIL = 4.8, PIPE = -2.4
const BANDS: Band[] = [{ to: 0.14, c: '#4d3826', a: '30,20,12', b: '128,96,64', stones: 0.5 }, { to: 0.2, c: '#6a4f35', a: '50,36,24', b: '146,114,80', stones: 0.3 }, { to: 0.5, c: '#86623a', a: '84,60,34', b: '172,134,86', stones: 0.9 }, { to: 1.3, c: '#6d5238', a: '58,42,28', b: '146,114,80', stones: 1 }]
export function PlotsGround() {
  const tufts = useLazy('tufts', () => TUFTS(), 3), roots = useLazy('proots', () => [0, 1, 2, 3].map(i => fibrousRoot(80 + i, 1.9, 10)), 3)
  const spots = useMemo(() => { const r = rng(4), o: [number, number, number, number, number][] = []; for (let i = 0; i < 420; i++) { const x = (r() - 0.5) * 60, z = -r() * 20, inP = z > -DEPTH - 0.2 && DOSES.some(d => Math.abs(x - PX[d]) < PW / 2 + 0.25); if (!inP) o.push([x, 0, z, 0.22 + r() * 0.3, r() * 6]) } return o }, [])
  const groups = useMemo(() => [0, 1, 2].map(k => spots.filter((_, i) => i % 3 === k)), [spots])
  const back = useLazy('wheatlite', () => WHEAT_LITE(), 2), far = useMemo(() => rows(-30, 30, -13, -24, 0.9, 0.62, 1.9, 91), []), look = useMemo<Look>(() => ({ h: 0.62, ear: 0, tone: '#b9cda0' }), [])
  const pipe = useMemo(() => mergeParts([...Array.from({ length: 34 }, (_, i): { p: V3; s: V3; c: string; r: V3; cyl: boolean } => ({ p: [-16.5 + i, PIPE, 0.02], s: [0.27, 0.97, 0.27], c: '#b2683f', r: [0, 0, Math.PI / 2], cyl: true }))]), [])
  const wall = useMemo(() => mergeParts([-4.35, -1.475, 1.475, 4.35].flatMap(x => [box(x, -2.0, 0.03, 0.05, 2.35, 0.05, '#2f3b41'), box(x, 0, -DEPTH / 2, 0.06, 0.34, DEPTH, '#2f3b41')])), [])
  return <>
    <SoilFace id="plots5" bands={BANDS} w={46} d={14} />
    <Turf w={130} d={60} tile={5} color="#e6e2c0" />
    {DOSES.map(d => <Tilth key={d} w={PW} d={DEPTH} x={PX[d]} y={0.012} tile={3} />)}
    <mesh geometry={pipe} castShadow receiveShadow><Painted rough={0.8} metal={0} /></mesh><mesh geometry={wall} castShadow><Painted rough={0.5} metal={0.2} /></mesh>
    {roots && DOSES.flatMap(d => Array.from({ length: 5 }, (_, i) => <mesh key={d + i} geometry={roots[(i * 3 + Number(d) / 150) % 4]} position={[PX[d] - 1.0 + i * 0.5, 0, 0.0]} castShadow><meshStandardMaterial vertexColors roughness={0.8} /></mesh>))}
    {tufts && groups.map((s, k) => <Scatter key={k} geo={tufts[k]} spots={s} shadow={false} />)}
    {back && <Crop geos={back} spots={far} look={look} shadow={false} />}
    <Country s={2.0} seed={11} z0={-32} trees={1} />
  </>
}

// ---------- 庄稼 ----------
export interface PlotState { grow: number; cut: number; fed: number }
const FULL: Record<Dose, Look> = { '0': { h: 0.66, tone: '#f3e7a6' }, '150': { h: 1, tone: '#ffffff' }, '300': { h: 1.14, tone: '#cfe8b4' } }
function lookOf(d: Dose, s: PlotState): Look {
  const g = s.grow, f = FULL[d], k = seg(g, 0.28, 0.72), ripe = seg(g, 0.74, 1)
  return { h: lerp(d === '0' ? 0.56 : 0.66, f.h, k), ear: seg(g, 0.52, 0.76), ripe, tone: ripe > 0.5 && d !== '0' ? '#ffffff' : f.tone, bend: d === '300' ? 1.15 * seg(g, 0.78, 0.98) : 0, cut: s.cut }
}
function Wheat({ d, s }: { d: Dose; s: PlotState }) {
  const geos = useLazy('wheatlite', () => WHEAT_LITE(), 2), z = useMemo<[number, number]>(() => [0, -DEPTH], [])
  const spots = useMemo(() => rows(-PW / 2 + 0.2, PW / 2 - 0.2, -0.12, -DEPTH + 0.2, 0.44, d === '0' ? 0.36 : 0.29, 2.45, 7 + Number(d)), [d])
  return geos && <group position-x={PX[d]}><Crop geos={geos} spots={spots} look={lookOf(d, s)} z={z} /></group>
}
// ---------- 粮食口袋：一袋代表每公顷 1 吨 ----------
const sack = once(() => { const g = lathe([[0, 0], [0.24, 0.0], [0.31, 0.08], [0.33, 0.3], [0.3, 0.56], [0.2, 0.7], [0.08, 0.76], [0.07, 0.8], [0.16, 0.9], [0, 0.88]], { segs: 22 }), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), k = 1 + 0.035 * Math.sin(a * 5 + y * 9) + 0.02 * Math.sin(a * 11 - y * 14); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k * 0.82) } g.computeVertexNormals(); return g })
function Sacks({ d, k }: { d: Dose; k: number }) {
  const y = yieldOf(Number(d)), n = Math.ceil(y - 0.001), w = 0.335
  return <group position={[PX[d], 0, 0]}>{Array.from({ length: n }, (_, i) => { const part = Math.min(1, y - i), q = clamp01(k * n * 1.1 - i), x = (i - (n - 1) / 2) * w; return q > 0 && <group key={i} position={[x, 0.02 + (1 - q) ** 2 * 1.6, -0.55 - (i % 2) * 0.08]} rotation-y={i * 1.3} scale={[0.56, 0.7 * (part < 1 ? 0.35 + 0.65 * part : 1), 0.56]}><mesh geometry={sack()} castShadow receiveShadow><meshStandardMaterial color="#c8a873" roughness={0.9} /></mesh><mesh position-y={0.74} castShadow><torusGeometry args={[0.1, 0.022, 8, 20]} /><meshStandardMaterial color="#7a3c28" /></mesh></group> })}</group>
}
/** 撒肥的农用无人机：四个机臂、旋翼、中间的料箱。k 0–1 从地头飞到地尾再回来 */
function Drone({ x, k }: { x: number; k: number }) {
  const g = useMemo(() => mergeParts([box(0, 0, 0, 0.62, 0.26, 0.8, '#e8ebea'), box(0, -0.5, 0, 0.72, 0.5, 0.72, '#f3a43a'), box(0, 0.26, 0.1, 0.36, 0.12, 0.4, '#2d3438'), { p: [0, 0.14, 0], s: [0.09, 0.07, 3.0], c: '#2d3438', r: [0, 0.78, 0] }, { p: [0, 0.14, 0], s: [0.09, 0.07, 3.0], c: '#2d3438', r: [0, -0.78, 0] }, ...[-1, 1].flatMap(s => [box(s * 0.5, -0.95, 0, 0.06, 0.06, 1.5, '#2d3438'), box(s * 0.46, -0.92, 0.5, 0.05, 0.95, 0.05, '#2d3438'), box(s * 0.46, -0.92, -0.5, 0.05, 0.95, 0.05, '#2d3438')]), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => cyl(a * 1.06, 0.1, b * 1.06, 0.1, 0.22, '#58646a')), cyl(0, -0.66, 0, 0.22, 0.14, '#2d3438')]), [])
  const r = useRef<THREE.Group>(null); useFrame(({ clock }, d) => { if (!r.current) return; r.current.position.y = 3.35 + Math.sin(clock.elapsedTime * 2.2) * 0.06; r.current.children.forEach((c, i) => { if (i > 0 && i < 5) c.rotation.y += d * 34 * (i % 2 ? 1 : -1) }) })
  if (k <= 0 || k >= 1) return null
  const z = lerp(-4.4, -0.6, k < 0.5 ? k * 2 : 2 - k * 2), px = x + (k < 0.5 ? -0.5 : 0.5) * Math.min(1, Math.abs(k - 0.5) * 10)
  return <><group ref={r} position={[px, 3.35, z]} scale={0.8} rotation-x={k < 0.5 ? 0.1 : -0.1}><mesh geometry={g} castShadow><Painted rough={0.4} metal={0.2} /></mesh>{[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b], i) => <group key={i} position={[a * 1.06, 0.36, b * 1.06]}><mesh rotation-x={-Math.PI / 2}><circleGeometry args={[0.62, 32]} /><meshBasicMaterial color="#1d2428" transparent opacity={0.16} side={THREE.DoubleSide} depthWrite={false} /></mesh><mesh><boxGeometry args={[1.2, 0.02, 0.09]} /><meshStandardMaterial color="#22282b" /></mesh></group>)}</group>
    <Dots n={90} size={0.045} speed={i => 1.5 + (i % 5) * 0.2} color={i => (i % 2 ? C.NH : C.NO3)} path={(i, u, o) => { const a = i * 2.4, s = u * 1.5; o.set(px + Math.cos(a) * s, 2.7 - u * u * 2.65, z + Math.sin(a) * s); return 1 }} /></>
}
// ---------- 放大窗 ----------
/** 土粒：带负电，吸住铵根；硝酸根跟着水从旁边流过 */
function Colloid() {
  const bg = useMemo(() => { const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, r = rng(8); g.fillStyle = '#6fb0cc'; g.fillRect(0, 0, S, S); for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 3; const x = 290 + r() * 220, y = r() * S; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 14, y + 40, x - 6, y + 90); g.stroke() } g.save(); g.beginPath(); g.ellipse(120, 280, 205, 250, 0.1, 0, 7); g.fillStyle = '#654830'; g.fill(); g.clip(); for (let i = 0; i < 900; i++) { const x = r() * 340, y = r() * S, R = 3 + r() * 15; g.fillStyle = r() < 0.5 ? `rgba(36,24,14,${0.15 + r() * 0.3})` : `rgba(168,128,86,${0.15 + r() * 0.25})`; g.beginPath(); g.ellipse(x, y, R * 1.4, R, r() * 3, 0, 7); g.fill() } g.restore(); g.font = '900 50px sans-serif'; g.fillStyle = '#ffe9a8'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const t of [-1.25, -0.8, -0.35, 0.1, 0.55, 1.0]) g.fillText('−', 120 + Math.cos(t + 0.1) * 172, 280 + Math.sin(t + 0.1) * 212); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }, [])
  return <><mesh position-z={-0.3}><circleGeometry args={[1, 64]} /><meshBasicMaterial map={bg} toneMapped={false} /></mesh>{[-1.12, -0.6, -0.08, 0.44, 0.94].map((t, i) => <Mol key={i} kind="NH4" at={[-0.53 + Math.cos(t + 0.1) * 0.92, -0.09 - Math.sin(t + 0.1) * 1.06, 0.1]} s={0.62} rot={i} halo={C.NH} />)}<Streams /></>
}
function Streams() { const g = useRef<THREE.Group>(null); useFrame(({ clock }) => g.current?.children.forEach((c, i) => { const u = (clock.elapsedTime * 0.16 + i / 4) % 1; c.position.set(0.62 + (i % 2) * 0.14 - 0.1 * Math.sin(u * 5), 0.85 - u * 1.7, 0.15); c.visible = Math.hypot(c.position.x, c.position.y) < 0.93 })); return <group ref={g}>{[0, 1, 2, 3].map(i => <group key={i}><Mol kind="NO3" s={0.62} rot={i} tumble={0.7} halo={C.NO3} /></group>)}</group> }
/** 根毛细胞的膜：载体蛋白一个个往里运，要消耗能量；里面的离子比外面多 */
function RootHair() {
  const bg = useMemo(() => { const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!; g.fillStyle = '#7fb2c6'; g.fillRect(0, 0, S, S); const q = g.createLinearGradient(250, 0, S, 0); q.addColorStop(0, '#e9e2bd'); q.addColorStop(1, '#d6dca4'); g.fillStyle = q; g.fillRect(246, 0, S, S); g.fillStyle = '#b99a63'; g.fillRect(168, 0, 24, S); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }, [])
  const lip = useMemo(() => { const G: THREE.Matrix4[] = []; for (let y = -0.96; y <= 0.97; y += 0.078) for (const x of [-0.1, 0.07]) if (Math.abs(y - 0.36) > 0.15 && Math.abs(y + 0.36) > 0.15 && Math.hypot(x, y) < 0.96) G.push(new THREE.Matrix4().makeTranslation(x, y, 0.02).scale(new THREE.Vector3(0.036, 0.036, 0.036))); return G }, [])
  const ref = (m: THREE.InstancedMesh | null) => { if (m) { lip.forEach((q, i) => m.setMatrixAt(i, q)); m.instanceMatrix.needsUpdate = true } }
  const mv = useRef<THREE.Group>(null); useFrame(({ clock }) => mv.current?.children.forEach((c, i) => { const u = (clock.elapsedTime * 0.24 + i * 0.5) % 1; c.position.set(lerp(-0.72, 0.5, u), (i ? -0.36 : 0.36) + Math.sin(u * 6) * 0.04 * (u < 0.3 || u > 0.7 ? 1 : 0), 0.2); c.scale.setScalar(Math.min(1, u / 0.08, (1 - u) / 0.08)) }))
  return <><mesh position-z={-0.3}><circleGeometry args={[1, 64]} /><meshBasicMaterial map={bg} toneMapped={false} /></mesh>
    <instancedMesh ref={ref} args={[undefined, undefined, lip.length]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#e8a65c" roughness={0.5} emissive="#8a5a20" emissiveIntensity={0.3} /></instancedMesh>
    {[0.36, -0.36].map(y => <group key={y} position={[-0.015, y, 0]}>{[-1, 1].map(s => <mesh key={s} position-y={s * 0.085} scale={[0.17, 0.06, 0.08]}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#8a6bd0" roughness={0.45} emissive="#4a2f90" emissiveIntensity={0.4} /></mesh>)}</group>)}
    {([[0.32, 0.02], [0.56, 0.62], [0.74, 0.2], [0.62, -0.12], [0.38, -0.7], [0.74, -0.44], [0.3, 0.74]] as const).map(([x, y], i) => <mesh key={i} position={[x, y, 0.05]}><sphereGeometry args={[0.048, 16, 12]} /><meshStandardMaterial color={i % 3 ? C.NO3 : C.NH} emissive={i % 3 ? C.NO3 : C.NH} emissiveIntensity={0.4} /></mesh>)}
    <mesh position={[-0.6, -0.02, 0.05]}><sphereGeometry args={[0.048, 16, 12]} /><meshStandardMaterial color={C.NO3} emissive={C.NO3} emissiveIntensity={0.4} /></mesh>
    <group ref={mv}><group><Mol kind="NO3" s={0.5} /></group><group><Mol kind="NH4" s={0.55} /></group></group><Arrow a={[0.34, 0.16, 0.2]} b={[0.06, 0.28, 0.2]} color="#e0443a" w={0.018} /></>
}

export interface S5 { plots: Record<Dose, PlotState>; d: Dose; drone: number; rain: number; fate: boolean; lens: number; onSoil: () => void }
const LA: V3 = [-2.35, 2.0, 2.0], LB: V3 = [2.35, 2.0, 2.0]
export default function Scene5({ plots, d, drone, rain, fate, lens, onSoil }: S5) {
  const signs = useMemo(() => DOSES.map(q => makeSign([q === '0' ? '不施氮' : `${q} kg`], '#f4f2e8', '#1f2a2e', 384, 150)), []), op = (v: boolean) => ({ opacity: v ? 1 : 0 }), cls = 'scene-tag -translate-y-1/2 transition-opacity'
  const post = useMemo(() => mergeParts([box(0, -0.75, 0, 0.08, 1.5, 0.06, '#7d6a4a'), box(0, 0.5, 0.02, 1.46, 0.6, 0.05, '#d8d4c6')]), [])
  const loss = (q: Dose) => (q === '0' ? 0 : fateKg(q, 'water'))
  const labels: Label[] = [
    ...DOSES.map(q => ({ id: 'y' + q, at: [PX[q], lens ? 0.2 : 1.8, 0.2] as V3, ax: 0.5, className: `${cls} ${q === d ? 'key' : ''}`, style: op(plots[q].cut >= 1 && !lens), children: <><small>每公顷</small>{yieldOf(Number(q)).toFixed(2)} 吨</> })),
    { id: 'pipe', at: [-4.2, PIPE - 0.42, 0.2], ax: 0, className: 'scene-name', name: true, children: '排水暗管，通到河里' },
    { id: 'bend', at: [PX['300'], 2.6, -1], ax: 0.5, className: cls, style: op(plots['300'].grow >= 1 && plots['300'].cut === 0), children: '麦秆细长，成片倒伏' },
    { id: 'sk', at: [PX[d], -0.45, 0.3], ax: 0.5, className: cls, style: op(plots[d].cut >= 1 && !fate && !lens), children: '一袋代表 1 吨' },
    { id: 'w1', at: [PX['150'], PIPE + 0.62, 0.2], ax: 0.5, className: cls, style: op(fate && plots['150'].cut >= 1), children: `流走 ${loss('150').toFixed(1)} kg` }, { id: 'w3', at: [PX['300'], PIPE + 0.62, 0.2], ax: 0.5, className: cls, style: op(fate && plots['300'].cut >= 1), children: `流走 ${loss('300').toFixed(1)} kg` },
    { id: 'la', at: [LA[0], LA[1] - 1.5, LA[2]], ax: 0.5, className: cls, style: op(lens > 0.5), children: 'NH₄⁺ 被土粒吸住，NO₃⁻ 跟着水走' }, { id: 'lb', at: [LB[0], LB[1] - 1.5, LB[2]], ax: 0.5, className: `${cls} max-lg:!hidden`, style: op(lens > 0.5), children: '根毛：主动运输，要耗能量' },
  ]
  return <Spot at="plots" labels={labels}><At place="plots">
    {DOSES.map((q, i) => <group key={q}><Wheat d={q} s={plots[q]} /><Sacks d={q} k={seg(plots[q].cut, 0.9, 1) * 1.01 + (plots[q].cut >= 1 ? 0.2 : 0)} />
      <group position={[PX[q] - 0.72, 0.48, 0.3]} scale={0.66}><mesh geometry={post} castShadow><Painted rough={0.8} metal={0} /></mesh><mesh position={[0, 0.8, 0.05]}><planeGeometry args={[1.38, 0.54]} /><meshBasicMaterial map={signs[i]} color="#dcdcd6" toneMapped={false} /></mesh></group>
      {q !== '0' && <>
        <Dots n={16} size={0.07} speed={() => 0.1} color={() => C.NH} path={(j, u, o) => { o.set(PX[q] + ((j * 0.618) % 1 - 0.5) * 2.2, -0.16 - ((j * 0.37) % 1) * 0.8 + Math.sin(u * 6.28 + j) * 0.02, 0.12); return plots[q].fed > 0.4 && j < (q === '150' ? 9 : 16) ? 1 : 0.0001 }} />
        <Dots n={26} size={0.07} speed={j => 0.09 + (j % 5) * 0.02} color={() => C.NO3} path={(j, u, o) => { const n = q === '150' ? 12 : 26, lost = j < (q === '150' ? 2 : 8), x = PX[q] + ((j * 0.618 + 0.2) % 1 - 0.5) * 2.2; o.set(x + Math.sin(u * 9 + j) * 0.1, -0.2 - u * (lost ? -PIPE - 0.25 : 1.4), 0.13); return plots[q].fed > 0.4 && j < n ? Math.min(1, u * 8, (1 - u) * 6) : 0.0001 }} />
        <Mist at={[PX[q], 1.5, -1.5]} size={[2.2, 2.6, 2.5]} n={14} color={C.NH} on={plots[q].fed > 0.4 && plots[q].cut === 0 ? (q === '150' ? 0.35 : 0.9) : 0} rise={0.4} r={0.6} opacity={0.08} /></>}</group>)}
    <Dots n={22} size={0.08} speed={j => 0.07 + (j % 3) * 0.01} color={() => C.NO3} path={(j, u, o) => { const a = plots['150'].fed > 0.6, b = plots['300'].fed > 0.6, x = -1.1 + u * 14; o.set(x, PIPE + Math.sin(j * 2.1) * 0.09, 0.36); return (x > 1.9 ? b : a && j % 4 === 0) ? 1 : 0.0001 }} />
    <Drone x={PX[d]} k={drone} />
    {rain > 0 && <Rain key={d} box={[PX[d] - PW / 2, PX[d] + PW / 2, -DEPTH, 0]} top={5.5} n={420} len={0.4} speed={9} on={rain} />}
    <mesh position={[0, -SOIL / 2, 0.45]} visible={false} onClick={e => { e.stopPropagation(); onSoil() }}><planeGeometry args={[14, SOIL]} /></mesh>
    <Lens at={LA} r={1.25} from={[PX['150'] - 0.8, -0.7, 0.2]} k={lens}><Colloid /></Lens><Lens at={LB} r={1.25} from={[PX['150'] + 0.8, -0.9, 0.2]} k={lens}><RootHair /></Lens>
  </At></Spot>
}
