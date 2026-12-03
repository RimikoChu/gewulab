// 第 1 课的器材：检定导轨上自左向右是源盒、电磁铁、挡板架、弧形探测屏；三种射线的径迹（示意）。房间坐标，按米。
import { useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Metal, Painted, bolts, disc, lathe, mergeParts, useSlide, type Part } from '@/lab-kit'
import { Track } from './fx'
import { TAU, ease, type V3 } from './geo'
import { glowTex, makeSign, makeTrefoil, canvas, tex } from './mats'
import { bendSign, passes, type RayKey, type ShieldKey } from './physics'
import { Bench } from './rooms'

/** 导轨所在的 z、台面高、射线的高度；各件的 x */
export const D1 = { z: 2.2, top: 0.85, y: 1.13, src: -0.92, hole: -0.78, mag: -0.36, magL: 0.24, shield: 0.0, R: 1.06 }
const D = D1
/** 画面里的偏转角（度）：α 画大了 */
const BEND: Record<RayKey, number> = { a: 9, b: 25, g: 0 }
export const RAY_COLOR: Record<RayKey, string> = { a: '#ffb02e', b: '#5cb8ff', g: '#b6ff7a' }
/** 弧形屏上的一点：从磁铁中间看过去的角度（度，正的朝镜头） */
export const onArc = (deg: number, y = D.y, r = D.R): V3 => [D.mag + r * Math.cos(deg * Math.PI / 180), y, D.z + r * Math.sin(deg * Math.PI / 180)]
export const rayDeg = (k: RayKey, f: number) => bendSign(k) * BEND[k] * f

function trackPts(k: RayKey, f: number) {
  const a = rayDeg(k, f) * Math.PI / 180, x0 = D.mag - D.magL / 2, pts: V3[] = [[D.hole, D.y, D.z], [(D.hole + x0) / 2, D.y, D.z], [x0, D.y, D.z]]
  let x = x0, z = D.z; const n = 8
  for (let i = 1; i <= n; i++) { const t = a * (i - 0.5) / n; x += D.magL / n; z += D.magL / n * Math.tan(t); pts.push([x, D.y, z]) }
  const hit = onArc(rayDeg(k, f), D.y, D.R - 0.012), u = (D.shield - x) / (hit[0] - x), s: V3 = [D.shield, D.y, z + (hit[2] - z) * u]
  return { before: [...pts, s], after: [s, [(s[0] + hit[0]) / 2, D.y, (s[2] + hit[2]) / 2], hit] as V3[], hit }
}

/** 源盒：铅做的方罐，前面贴电离辐射标志，右侧一个小孔，孔前一片黄铜快门 */
function Source({ open }: { open: boolean }) {
  const s = useSlide(open ? 1 : 0, 2.2), sign = useMemo(() => makeTrefoil('放射源'), [])
  const nut = useMemo(() => lathe([[0.012, 0], [0.034, 0], [0.04, 0.006], [0.04, 0.016], [0.03, 0.022], [0.012, 0.022]], { closed: true }), [])
  return <group position={[D.src, 0, D.z]}>
    <RoundedBox args={[0.25, 0.32, 0.27]} radius={0.018} smoothness={4} position-y={D.y - 0.01} castShadow receiveShadow><meshStandardMaterial color="#7d858b" roughness={0.58} metalness={0.45} /></RoundedBox>
    <RoundedBox args={[0.265, 0.045, 0.285]} radius={0.012} position-y={D.y + 0.16} castShadow><meshStandardMaterial color="#6c747a" roughness={0.5} metalness={0.5} /></RoundedBox>
    <mesh position={[0, D.y + 0.235, 0]} castShadow><torusGeometry args={[0.058, 0.009, 14, 32, Math.PI]} /><Metal kind="stainless" /></mesh>
    {[-1, 1].map(k => <mesh key={k} position={[k * 0.058, D.y + 0.208, 0]}><cylinderGeometry args={[0.009, 0.013, 0.055, 14]} /><Metal kind="stainless" /></mesh>)}
    <mesh position={[0, D.y - 0.012, 0.1365]}><planeGeometry args={[0.19, 0.23]} /><meshStandardMaterial map={sign} transparent alphaTest={0.4} roughness={0.5} /></mesh>
    <mesh geometry={nut} position={[0.125, D.y, 0]} rotation-z={-Math.PI / 2} castShadow><Metal kind="brass" grain="turned" /></mesh>
    <mesh position={[0.1488, D.y, 0]} rotation-y={Math.PI / 2}><circleGeometry args={[0.012, 24]} /><meshBasicMaterial color={open ? '#fff6d8' : '#0a0c0d'} toneMapped={false} /></mesh>
    <mesh position={[0.153, D.y + 0.004 + s * 0.07, 0]} castShadow><boxGeometry args={[0.006, 0.06, 0.05]} /><Metal kind="brass" grain="brushed" /></mesh>
    <mesh position={[0.156, D.y + 0.05 + s * 0.07, 0]} castShadow><sphereGeometry args={[0.011, 18, 14]} /><meshPhysicalMaterial color="#c8352a" roughness={0.3} clearcoat={0.8} /></mesh>
  </group>
}
/** 电磁铁：C 形铁轭，上下一对磁极各绕一只铜线圈，磁场方向从下往上 */
function Magnet({ f }: { f: number }) {
  const g = useMemo(() => {
    const p: Part[] = [], c = '#33566b', L = D.magL
    p.push({ p: [0, D.y, -0.235], s: [L, 0.5, 0.075], c }, { p: [0, D.y + 0.215, -0.08], s: [L, 0.07, 0.38], c }, { p: [0, D.y - 0.215, -0.08], s: [L, 0.07, 0.38], c })
    return mergeParts(p)
  }, [])
  const pole = useMemo(() => disc(0.098, 0.1, { chamfer: 0.01 }), []), coil = useMemo(() => lathe([[0.1, 0], [0.134, 0.004], [0.138, 0.01], [0.138, 0.064], [0.134, 0.07], [0.1, 0.074]], { closed: true }), []), b = useMemo(() => bolts(4, 0.07, 0.014), [])
  const wind = useMemo(() => { const [c, q] = canvas(8, 128); for (let y = 0; y < 128; y++) { const v = 0.55 + 0.45 * Math.abs(Math.sin(y / 128 * Math.PI * 12)); q.fillStyle = `rgb(${200 * v},${112 * v},${62 * v})`; q.fillRect(0, y, 8, 1) } return tex(c) }, [])
  return <group position={[D.mag, 0, D.z]}>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.42} metal={0.25} /></mesh>
    {[0, 1].map(k => <group key={k} position-y={D.y} scale-y={k ? 1 : -1}>
      <mesh geometry={pole} position-y={0.08} castShadow><meshPhysicalMaterial color={k ? '#2c6fd0' : '#d0392c'} roughness={0.35} clearcoat={0.6} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={coil} position-y={0.104} castShadow><meshStandardMaterial map={wind} roughness={0.36} metalness={0.55} emissive="#ff7a30" emissiveIntensity={f * 0.12} side={THREE.DoubleSide} /></mesh>
    </group>)}
    <mesh geometry={b} position={[0, D.y + 0.25, 0]}><Metal kind="steel" /></mesh>
    {/* 磁场：磁极之间几道向上的箭头 */}
    {f > 0.02 && [-0.07, 0, 0.07].map(x => <group key={x} position={[x, D.y, 0.112]}>
      <mesh renderOrder={5}><cylinderGeometry args={[0.0028, 0.0028, 0.11, 8]} /><meshBasicMaterial color="#8df5dc" transparent opacity={f * 0.95} toneMapped={false} /></mesh>
      <mesh position-y={0.062} renderOrder={5}><coneGeometry args={[0.0095, 0.024, 14]} /><meshBasicMaterial color="#8df5dc" transparent opacity={f * 0.95} toneMapped={false} /></mesh>
    </group>)}
  </group>
}
/** 挡板架和挡板：一张纸、几毫米厚的铝板、几厘米厚的铅板 */
function Shield({ k }: { k: ShieldKey }) {
  const y = useSlide(k === 'none' ? 1 : 0, 2.4), frame = useMemo(() => { const p: Part[] = [], c = '#22282c'; for (const s of [-1, 1]) p.push({ p: [0, D.y - 0.01, s * 0.235], s: [0.075, 0.28, 0.022], c }); p.push({ p: [0, D.y - 0.158, 0], s: [0.09, 0.024, 0.5], c }); return mergeParts(p) }, [])
  const t = { none: 0.002, paper: 0.0022, al: 0.01, pb: 0.056 }[k]
  return <group position={[D.shield, 0, D.z]}>
    <mesh geometry={frame} castShadow><Painted rough={0.4} metal={0.4} /></mesh>
    {k !== 'none' && <mesh key={k} position-y={D.y + y * 0.35} castShadow receiveShadow><boxGeometry args={[t, 0.25, 0.44]} />
      {k === 'paper' ? <meshStandardMaterial color="#f3efe2" roughness={0.95} /> : k === 'al' ? <Metal kind="aluminum" grain="brushed" /> : <meshStandardMaterial color="#59616a" roughness={0.55} metalness={0.5} />}</mesh>}
  </group>
}
/** 弧形探测屏：一条弯的荧光屏，后面铝背板，上下包边，带角度刻度 */
function ArcScreen({ spots }: { spots: { deg: number; color: string; k: number; s: number }[] }) {
  const a0 = -37, a1 = 25, h = 0.3, n = 48
  const { face, rim, back } = useMemo(() => {
    const strip = (r: number, y0: number, y1: number) => { const pos: number[] = [], uv: number[] = [], idx: number[] = []; for (let i = 0; i <= n; i++) { const t = a0 + (a1 - a0) * i / n, p = onArc(t, 0, r); pos.push(p[0], y0, p[2], p[0], y1, p[2]); uv.push(i / n, 0, i / n, 1); if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3) } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g }
    const tube = (y: number, r: number, w: number) => { const c = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => new THREE.Vector3(...onArc(a0 + (a1 - a0) * i / 23, y, r)))); return new THREE.TubeGeometry(c, 60, w, 10) }
    return { face: strip(D.R, D.y - h / 2, D.y + h / 2), back: strip(D.R + 0.022, D.y - h / 2, D.y + h / 2), rim: [tube(D.y + h / 2, D.R + 0.01, 0.015), tube(D.y - h / 2, D.R + 0.01, 0.015)] }
  }, [])
  const map = useMemo(() => {
    const [c, g] = canvas(1024, 280); g.fillStyle = '#17332c'; g.fillRect(0, 0, 1024, 280); g.strokeStyle = 'rgba(160,230,205,0.25)'; g.lineWidth = 2
    for (let d = a0; d <= a1; d++) { const x = (d - a0) / (a1 - a0) * 1024, big = d % 5 === 0; g.beginPath(); g.moveTo(x, 280); g.lineTo(x, big ? 244 : 262); g.stroke(); if (big) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 280); g.globalAlpha = 0.35; g.stroke(); g.globalAlpha = 1 } }
    g.beginPath(); g.moveTo(0, 140); g.lineTo(1024, 140); g.stroke(); return tex(c)
  }, [])
  const gl = useMemo(glowTex, [])
  return <group>
    <mesh geometry={face} receiveShadow><meshStandardMaterial map={map} emissive="#2f6b58" emissiveMap={map} emissiveIntensity={0.8} roughness={0.6} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={back} castShadow><meshStandardMaterial color="#8b969b" roughness={0.4} metalness={0.6} side={THREE.DoubleSide} /></mesh>
    {rim.map((g, i) => <mesh key={i} geometry={g} castShadow><Metal kind="aluminum" grain="brushed" /></mesh>)}
    {[-28, 0, 18].map(d => { const p = onArc(d, 0, D.R + 0.035); return <mesh key={d} position={[p[0], (D.top + D.y) / 2 - 0.03, p[2]]} castShadow><cylinderGeometry args={[0.012, 0.012, D.y - D.top, 14]} /><Metal kind="stainless" /></mesh> })}
    {spots.map((s, i) => { const p = onArc(s.deg, D.y, D.R - 0.008 - i * 0.001), a = s.deg * Math.PI / 180; return s.k > 0.01 && <group key={i} position={p} rotation-y={-Math.PI / 2 - a}>
      <mesh renderOrder={7}><planeGeometry args={[s.s * 2.6, s.s * 2.6]} /><meshBasicMaterial map={gl} color={s.color} transparent opacity={s.k * 0.85} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
      <mesh renderOrder={8} position-z={0.001}><planeGeometry args={[s.s, s.s]} /><meshBasicMaterial map={gl} color="#ffffff" transparent opacity={s.k} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
    </group> })}
  </group>
}

/** 还没打开源盒时，从小孔到探测屏的一串小箭头：射线要走的路 */
function Guide({ k }: { k: number }) {
  const xs = useMemo(() => Array.from({ length: 14 }, (_, i) => D.hole + 0.06 + i * 0.1).filter(x => x < D.mag + D.R - 0.06), [])
  return <group visible={k > 0.01}>{xs.map(x => <mesh key={x} position={[x, D.y, D.z]} rotation-z={-Math.PI / 2} renderOrder={6}><coneGeometry args={[0.011, 0.045, 12]} /><meshBasicMaterial color="#fff0b8" transparent opacity={k * 0.85} toneMapped={false} depthWrite={false} /></mesh>)}</group>
}

export default function Scene1({ open, field, shield, onRay }: { open: boolean; field: boolean; shield: ShieldKey; onRay: (k: RayKey) => void }) {
  const f = ease(useSlide(field ? 1 : 0, 0.9)), beam = useSlide(open ? 1 : 0, 1.8)
  const keys: RayKey[] = ['g', 'b', 'a'], tr = useMemo(() => Object.fromEntries(keys.map(k => [k, trackPts(k, f)])) as Record<RayKey, ReturnType<typeof trackPts>>, [f])   // eslint-disable-line react-hooks/exhaustive-deps
  const wide: Record<RayKey, number> = { a: 0.0085, b: 0.005, g: 0.003 }
  const name = useMemo(() => makeSign(['射线检定导轨'], '#e9edef', '#24313a', 512, 90), [])
  const rail = useMemo(() => {
    const p: Part[] = [], L = 2.1, c = '#b4bdc2'
    p.push({ p: [-0.05, D.top + 0.018, D.z - 0.045], s: [L, 0.036, 0.03], c }, { p: [-0.05, D.top + 0.018, D.z + 0.045], s: [L, 0.036, 0.03], c }, { p: [-0.05, D.top + 0.01, D.z], s: [L, 0.014, 0.07], c: '#7d878c' })
    // 源盒、磁铁、挡板架下面的滑座
    for (const [x, w, h] of [[D.src, 0.22, 0.12], [D.mag, 0.2, 0.05], [D.shield, 0.12, 0.11]] as const) p.push({ p: [x, D.top + 0.036 + 0.022, D.z], s: [w, 0.044, 0.15], c: '#2c3338' }, { p: [x, D.top + 0.08 + h / 2 - 0.02, D.z], s: [0.05, h, 0.06], c: '#59636a' }, { p: [x, D.top + 0.055, D.z + 0.09], s: [0.014, 0.03, 0.014], c: '#15181a', cyl: true, r: [Math.PI / 2, 0, 0] })
    return mergeParts(p)
  }, [])
  return <group>
    <Bench x={0} z={D.z - 0.07} w={2.6} d={1.1} top={D.top} />
    <mesh geometry={rail} castShadow receiveShadow><Painted rough={0.35} metal={0.55} /></mesh>
    <mesh position={[-0.5, D.top - 0.025, D.z + 0.4885]}><planeGeometry args={[0.28, 0.026]} /><meshStandardMaterial map={name} /></mesh>
    <Guide k={1 - beam} /><Source open={open} /><Magnet f={f} /><Shield k={shield} />
    <ArcScreen spots={keys.map(k => ({ deg: rayDeg(k, f), color: RAY_COLOR[k], k: beam * passes(k, shield) * (k === 'g' ? 0.8 : 1), s: k === 'a' ? 0.075 : k === 'b' ? 0.06 : 0.045 }))} />
    {keys.map(k => <group key={k}>
      <Track pts={tr[k].before} r={wide[k]} color={RAY_COLOR[k]} opacity={beam} speed={k === 'a' ? 0.7 : 2} onClick={() => onRay(k)} />
      <Track pts={tr[k].after} r={wide[k] * (passes(k, shield) < 1 ? 0.6 : 1)} color={RAY_COLOR[k]} opacity={beam * passes(k, shield)} speed={k === 'a' ? 0.7 : 2} onClick={() => onRay(k)} />
      {/* 看不见的粗管：好点中 */}
      {open && <mesh position={[(tr[k].before.at(-1)![0] + tr[k].hit[0]) / 2, D.y, (tr[k].before.at(-1)![2] + tr[k].hit[2]) / 2]} rotation-y={-rayDeg(k, f) * TAU / 360} onClick={e => { e.stopPropagation(); onRay(k) }}><boxGeometry args={[0.8, 0.06, 0.05]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>}
    </group>)}
  </group>
}
