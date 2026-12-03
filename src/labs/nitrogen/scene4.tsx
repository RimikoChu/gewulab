// 氮的旅程 · 第 4 课的画面：剖开的硝酸车间——氧化炉（发红的催化剂网）、冷却器、吸收塔，管子一路连着（单位 m）；
// 麦田的土壤剖面和放大窗里的两种硝化细菌（1 个单位 15 厘米）。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal, Painted, lathe, mergeParts, type Label } from '@/lab-kit'
import { clamp01, lerp, rng, seg, type V3 } from './kit'
import { Arrow, C, Dots, Germ, Lens, Mol, React2, pair, spread } from './lens'
import { Country, Water } from './land'
import { Hall, Rack, Yard } from './factory'
import { Flow, Mist, mix } from './flow'
import { Layer, Manhole, Stack, Stub, Tanker, Tower, Vessel, box, cyl, headPts, pipeGeo, useHatch, usePaint, type MatP } from './steel'
import { FONT } from './mats'
import { ACID, NOO } from './scene2'
import { At, Spot } from './stage'

export function AcidGround() { return <><Yard z={26} road={17} /><Country s={1.4} seed={9} z0={-40} trees={0.9} /><Rack x0={-46} x1={50} z={-15} /><Hall at={[-22, 0, -30]} w={30} d={14} h={10} color="#c9c2b2" doors={[-6, 6]} /><Stack at={[20, 0, -34]} H={42} /></> }

const BX = -8.6, BR = 2.3, TX = 7.6, TR = 1.9, CY = 3.3, NET = 7.3
const PIPES: { pts: V3[]; r: number; c: string; name: string }[] = [
  { name: 'in', pts: [[-18, 1.4, 1], [-13.4, 1.4, 1], [-13.4, 13.4, 0], [BX, 13.4, 0], [BX, 10.6, 0]], r: 0.42, c: '#35a597' },
  { name: 'mid', pts: [[BX, 1.9, 0], [BX, 0.95, 0], [-5.6, 0.95, 0], [-5.6, CY, 0], [-4.6, CY, 0]], r: 0.42, c: '#c3c8ca' },
  { name: 'air', pts: [[-0.2, 8.4, -3], [-0.2, 6.6, 0], [-0.2, CY + 1.2, 0]], r: 0.26, c: '#8fb8d4' },
  { name: 'out', pts: [[2.8, CY, 0], [4.3, CY, 0], [4.3, 2.9, 0], [TX - TR, 2.9, 0]], r: 0.42, c: '#b98a74' },
  { name: 'back', pts: [[TX, 13.6, 0], [TX, 15.2, 0], [2.9, 15.2, -2.4], [2.9, 6.6, -2.4], [1.6, 6.6, 0], [1.6, CY + 1.1, 0]], r: 0.26, c: '#dfe3e4' },
  { name: 'water', pts: [[10.9, 0.6, -1.2], [10.9, 12.6, -0.6], [TX + TR, 12.6, 0]], r: 0.16, c: '#4d8fc4' },
  { name: 'acid', pts: [[TX, 1.2, 0], [TX, 0.7, 0], [9.6, 0.7, 1.6], [10.6, 0.7, 1.9]], r: 0.2, c: '#d8a24c' },
]
/** 发红的催化剂网：细密的织纹，越亮说明反应越烈 */
function Gauze({ on }: { on: number }) {
  const tex = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!; g.fillStyle = '#5a2a14'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; for (let i = 0; i < 64; i += 8) { g.fillRect(i, 0, 3, 64); g.fillRect(0, i, 64, 3) } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); return t }, [])
  const m = useRef<THREE.MeshStandardMaterial>(null), l = useRef<THREE.PointLight>(null)
  useFrame(({ clock }) => { const f = 1 + 0.05 * Math.sin(clock.elapsedTime * 7) + 0.03 * Math.sin(clock.elapsedTime * 17); if (m.current) m.current.emissiveIntensity = (0.55 + 1.9 * on) * f; if (l.current) l.current.intensity = (3 + 9 * on) * f })
  const half = useMemo(() => { const g = new THREE.CircleGeometry(BR - 0.1, 56, 0, Math.PI); g.rotateX(-Math.PI / 2); return g }, [])
  return <group position={[BX, NET, 0]}>{[0, 0.16, 0.32].map(y => <mesh key={y} geometry={half} position-y={y}><meshStandardMaterial ref={y === 0.32 ? m : undefined} color="#7a3517" map={tex} emissive="#ff5a1c" emissiveMap={tex} emissiveIntensity={0.55 + 1.2 * on} side={THREE.DoubleSide} roughness={0.6} /></mesh>)}
    <mesh position={[0, 0.16, 0.015]}><boxGeometry args={[(BR - 0.1) * 2, 0.4, 0.03]} /><meshStandardMaterial color="#8a3d18" emissive="#ff6a24" emissiveIntensity={0.5 + 1.8 * on} transparent opacity={0.85} /></mesh><pointLight ref={l} position={[0, 0.8, 0.9]} color="#ff7a3a" distance={9} decay={1.7} /></group>
}
const NH3O2 = (() => pair(
  spread([...([[-0.95, 0.7], [0.95, 0.75], [-0.85, -0.45], [0.75, -0.5]] as const).map(([x, y]) => ({ kind: 'NH3' as const, at: [x, y, 0] as V3 })), ...([[0, 0.95], [0, 0.35], [-0.2, -0.2], [0, -0.85], [1.15, 0.1]] as const).map(([x, y]) => ({ kind: 'O2' as const, at: [x, y, 0] as V3 }))]),
  spread([...([[-0.95, 0.55], [-0.2, 0.95], [0.55, 0.7], [1.05, 0.2]] as const).map(([x, y]) => ({ kind: 'NO' as const, at: [x, y, 0] as V3 })), ...([[-1.05, -0.1], [-0.45, 0.3], [0.2, 0.15], [-0.7, -0.75], [0.05, -0.6], [0.8, -0.55]] as const).map(([x, y]) => ({ kind: 'H2O' as const, at: [x, y, 0] as V3 }))])))()

/** 硝酸车间。s 走到第几步（0–3，带小数是正在走） */
function Works({ s }: { s: number }) {
  const warm = usePaint('#b9b2a4', 5), grey = usePaint('#bcc3c5', 9), cream = usePaint('#d4cdb6', 23), hatch = useHatch()
  const pipes = useMemo(() => PIPES.map(p => pipeGeo(p.pts, p.r)), []), none = useMemo(() => [7.4], []), p1 = useMemo(() => [6.2, 10.6], [])
  const drum = useMemo<[number, number][]>(() => [...headPts(1.25, -3.5, 0.5, -1).reverse(), ...headPts(1.25, 3.5, 0.5, 1)], [])
  const inner = useMemo(() => {
    const coil = mergeParts([3.2, 3.9, 4.6, 5.3].flatMap(y => [-1.5, -0.9, -0.3].map(z => ({ p: [0, y + (z + 0.9) * 0.2, z] as V3, s: [0.15, 4.2 * Math.sqrt(1 - (z / 2.2) ** 2), 0.15] as V3, c: '#c98a52', cyl: true, r: [0, 0, Math.PI / 2] as V3 }))))
    const tubes = mergeParts([-0.8, -0.4, 0, 0.4, 0.8].flatMap(y => [-0.75, -0.35].map(z => ({ p: [0, y, z] as V3, s: [0.1, 6.6, 0.1] as V3, c: '#b7c4c8', cyl: true, r: [0, 0, Math.PI / 2] as V3 }))))
    const feet = mergeParts([box(-3, 0, 0, 0.5, 2.1, 1.8, '#a8a59d'), box(1.2, 0, 0, 0.5, 2.1, 1.8, '#a8a59d'), box(BX - 4.8, 0, 1, 0.5, 1.0, 0.8, '#a8a59d')])
    const tank = lathe([[0, 0], [2.1, 0], [2.14, 0.08], [2.14, 3.4], [1.9, 3.75], [0, 4.1]], { segs: 48 })
    return { coil, tubes, feet, tank }
  }, [])
  const tray: MatP = { color: '#9aa7ab', metalness: 0.5, roughness: 0.45 }, trays = [3.8, 5.3, 6.8, 8.3, 9.8, 11.3]
  const a = clamp01(s), b = clamp01(s - 1), c = clamp01(s - 2)
  const paths = useMemo(() => {
    const top: V3[] = [...PIPES[0].pts.slice(0), [BX, 9.2, 0.2]], P1: V3[][] = [-1.2, -0.4, 0.4, 1.2].map(x => [...top, [BX + x, 8.4, 0.25], [BX + x, NET, 0.25]])
    const P2: V3[][] = [-1.2, -0.4, 0.4, 1.2].map(x => [[BX + x, NET, 0.25], [BX + x, 3.1, 0.25], [BX, 2.2, 0.2], [BX, 0.95, 0.5], [-5.6, 0.95, 0.5], [-5.6, CY, 0.5], [-4.6, CY, 0.3]])
    const P3: V3[][] = [-0.6, 0, 0.6].map(y => [[-4.6, CY, 0.3], [-3.4, CY + y, 0.35], [2.0, CY + y, 0.35], [2.8, CY, 0.4], [4.3, CY, 0.5], [4.3, 2.9, 0.5], [TX - TR, 2.9, 0.4]])
    const P4: V3[][] = [0, 1].map(k => [[TX - TR, 2.9, 0.4], ...trays.flatMap((y, i) => [[TX + ((i + k) % 2 ? 1 : -1) * 1.0, y - 0.5, 0.3] as V3, [TX + ((i + k) % 2 ? 1.2 : -1.2), y + 0.4, 0.3] as V3]), [TX, 12.8, 0.2]])
    const back: V3[] = [[TX, 12.8, 0.2], ...PIPES[4].pts.map(p => [p[0], p[1], p[2] + 0.32] as V3)]
    const air: V3[] = PIPES[2].pts.map(p => [p[0], p[1], p[2] + 0.32] as V3)
    const rain: V3[][] = [-1.2, -0.5, 0.3, 1.0].map(x => [[TX + x, 12.2, 0.3], [TX + x * 0.9, 2.2, 0.3], [TX, 1.2, 0.3]]), acid: V3[] = PIPES[6].pts.map(p => [p[0], p[1], p[2] + 0.28] as V3)
    return { P1, P2, P3, P4, back: [back], air: [air], rain, acid: [acid] }
  }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  return <group>
    <mesh geometry={inner.feet} castShadow receiveShadow><Painted rough={0.9} metal={0} /></mesh>
    <Tower at={[BX, 0, 0]} r={BR} y0={2.6} y1={9.8} t={0.16} skin={warm} cut plats={none} extra={<><Stub at={[0, 10.4, 0]} dir={[0, 1, 0]} r={0.44} len={0.6} /></>}>
      <Layer r1={BR - 0.16} ya={NET - 0.7} yb={NET - 0.28} top={{ color: '#c9c2b2', roughness: 0.9 }} face={{ color: '#b8ae9a', roughness: 0.9 }} />
      <mesh geometry={inner.coil} castShadow><Painted rough={0.35} metal={0.7} /></mesh>
    </Tower>
    <Gauze on={s > 0 ? 1 : 0} />
    {/* 冷却器：一只卧着的筒，里面是走冷水的管子 */}
    <group position={[-0.9, CY, 0]} rotation-z={Math.PI / 2}><Vessel outer={drum} t={0.1} cut skin={grey} section={hatch} /></group>
    <mesh geometry={inner.tubes} position={[-0.9, CY, 0]} castShadow><Painted rough={0.3} metal={0.8} /></mesh>
    <Tower at={[TX, 0, 0]} r={TR} y0={1.9} y1={12.9} t={0.1} skin={cream} cut plats={p1} ladder={0.3} extra={<Manhole at={[-TR - 0.02, 7.6, -0.2]} dir={[-1, 0, 0]} r={0.36} />}>
      {trays.map(y => <Layer key={y} r1={TR - 0.1} ya={y} yb={y + 0.12} top={tray} face={tray} />)}
      {trays.map(y => <mesh key={y} position={[0, y + 0.24, -0.02]} renderOrder={2}><cylinderGeometry args={[TR - 0.12, TR - 0.12, 0.22, 40, 1, false, Math.PI / 2, Math.PI]} /><meshPhysicalMaterial color={mix('#a9cfe0', '#e8b868', c * (1 - (y - 3) / 11))} transparent opacity={0.6} roughness={0.1} depthWrite={false} /></mesh>)}
      <mesh position={[0, 12.3, -0.4]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.09, 0.09, 3.2, 12]} /><meshStandardMaterial color="#4d8fc4" metalness={0.4} roughness={0.4} /></mesh>
    </Tower>
    <group position={[11.9, 0, 2.6]} scale={0.86}><mesh geometry={inner.tank} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.4} /></mesh><mesh position={[0, 1.9, 2.16]}><planeGeometry args={[2.0, 0.7]} /><meshBasicMaterial map={NAME()} toneMapped={false} /></mesh></group>
    {pipes.map((g, i) => <mesh key={i} geometry={g} castShadow receiveShadow><meshStandardMaterial color={PIPES[i].c} roughness={0.4} metalness={0.4} /></mesh>)}
    {/* 走的是什么气体 */}
    <Flow paths={paths.P1} on={1} density={0.75} speed={3} size={0.13} color={() => C.NH} />
    <Flow paths={paths.P2} on={a} density={0.9} speed={3} size={0.13} color={u => mix(C.NH, '#ffffff', u * 12)} />
    <Flow paths={paths.P3} on={b} density={0.95} speed={2.8} size={0.13} color={u => mix('#ffffff', C.NO2, (u - 0.15) * 2.2)} />
    <Flow paths={paths.air} on={b} density={1} speed={2} size={0.11} color={() => C.O2} />
    <Flow paths={paths.P4} on={c} density={1.3} speed={2.6} size={0.13} color={u => mix(C.NO2, '#ffffff', u * 1.1)} />
    <Flow paths={paths.back} on={c} density={0.8} speed={3} size={0.11} color={() => '#ffffff'} />
    <Flow paths={paths.rain} on={c} density={1.1} speed={3.4} size={0.1} color={u => mix('#8fc4e4', C.NO3, u * 1.3)} /><Flow paths={paths.acid} on={c} density={1.6} speed={2} size={0.12} color={() => C.NO3} />
    <Mist at={[-0.6, CY, 0.3]} size={[5, 1.4, 0.5]} n={16} color="#a8431c" on={b} r={0.8} opacity={0.2} rise={0.15} /><Mist at={[TX, 5.2, 0.2]} size={[2.4, 5.4, 0.4]} n={16} color="#a8431c" on={c} r={0.8} opacity={0.16} rise={0.5} />
    <Lens at={[-1.2, 11.2, 2]} r={2.75} from={s <= 1 ? [BX + 1.4, NET + 0.3, 0.4] : s <= 2 ? [-0.6, CY + 0.6, 0.5] : [TX - 1.2, 6.0, 0.4]} k={s > 0 ? 1 : 0}><React2 t={s <= 1 ? a : s <= 2 ? b : c} {...(s <= 1 ? NH3O2 : s <= 2 ? NOO : ACID)} s={s <= 1 ? 0.6 : 1.15} /></Lens>
    <Tanker at={[13.9, 0, 8.6]} yaw={-1.36} />
  </group>
}
const NAME = (() => { let t: THREE.CanvasTexture | null = null; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = 512; c.height = 180; const g = c.getContext('2d')!; g.fillStyle = '#c8791e'; g.fillRect(0, 0, 512, 180); g.fillStyle = '#fff'; g.font = `800 110px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('硝 酸', 256, 96); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t } })()

// ---------- 土壤里的细菌 ----------
/** 放大窗的底：土粒和土粒之间的孔隙；wet 时孔隙里全是水 */
function soilBg(wet: boolean) {
  const S = 768, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, r = rng(33)
  g.fillStyle = wet ? '#3d7fa8' : '#cfe0e2'; g.fillRect(0, 0, S, S)
  const G: [number, number, number, number, number][] = [[90, 150, 150, 118, 0.2], [60, 470, 130, 150, 0.5], [250, 660, 190, 120, -0.2], [560, 690, 170, 130, 0.3], [700, 420, 120, 150, 0.1], [640, 110, 170, 110, -0.3], [360, 60, 120, 80, 0.2], [330, 560, 60, 40, 0.4], [120, 320, 50, 44, 0]]
  for (const [x, y, a, b, t] of G) {
    g.save(); g.translate(x, y); g.rotate(t)
    // 土粒外面一圈水膜
    g.fillStyle = wet ? 'rgba(86,154,196,0.9)' : 'rgba(112,170,200,0.85)'; blob(g, r, a + 15, b + 15); g.fill()
    g.fillStyle = '#5f432b'; blob(g, r, a, b); g.fill(); g.save(); g.clip()
    for (let i = 0; i < 260; i++) { const px = (r() - 0.5) * 2 * a, py = (r() - 0.5) * 2 * b, R = 3 + r() * 16; g.fillStyle = r() < 0.5 ? `rgba(38,24,14,${0.2 + r() * 0.3})` : `rgba(166,126,84,${0.15 + r() * 0.3})`; g.beginPath(); g.ellipse(px, py, R * 1.3, R, r() * 3, 0, 7); g.fill() }
    g.restore(); g.restore()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
function blob(g: CanvasRenderingContext2D, r: () => number, a: number, b: number) { const n = 12, p = Array.from({ length: n }, (_, i) => { const t = i / n * 6.283, k = 0.93 + Math.sin(i * 5.1 + a) * 0.07; return [Math.cos(t) * a * k, Math.sin(t) * b * k] }); void r; g.beginPath(); for (let i = 0; i <= n; i++) { const A = p[i % n], B = p[(i + 1) % n], m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; if (i === 0) g.moveTo(m[0], m[1]); else g.quadraticCurveTo(A[0], A[1], m[0], m[1]) } g.closePath() }
const GA: V3[] = [[-0.5, 0.3, 0], [-0.42, -0.02, 0]], GB: V3[] = [[0.44, -0.32, 0], [0.62, -0.08, 0]]
function Nitrifiers({ s, wet }: { s: number; wet: number }) {
  const bg = useMemo(() => [soilBg(false), soilBg(true)], []), a = clamp01(s), b = clamp01(s - 1), on = wet > 0.5 ? 0 : 1
  return <>
    <mesh position-z={-0.3}><circleGeometry args={[1, 64]} /><meshBasicMaterial map={bg[0]} toneMapped={false} /></mesh><mesh position-z={-0.29} visible={wet > 0.01}><circleGeometry args={[1, 64]} /><meshBasicMaterial map={bg[1]} transparent opacity={wet} toneMapped={false} /></mesh>
    {GA.map((p, i) => <Germ key={i} at={p} s={0.82} rot={0.5 + i * 0.9} color="#f2b04a" on={on * (s > 0 ? 1 : 0.65)} />)}{GB.map((p, i) => <Germ key={i} at={p} s={0.95} rot={i} color="#e87aa8" round on={on * (s > 1 ? 1 : 0.65)} />)}
    {([[0.06, 0.58], [0.3, 0.3], [-0.05, 0.08], [0.14, -0.62], [-0.62, 0.66]] as const).map(([x, y], i) => wet < 0.5 && <Mol key={i} kind="O2" at={[x, y, -0.05]} s={0.52} tumble={1} rot={i} />)}
    {[0, 1, 2].map(i => { const d = i * 0.16, u = clamp01(a * 1.4 - d), v = clamp01(b * 1.4 - d), x0 = -0.7 + i * 0.1, y0 = -0.36 - i * 0.16, mx = -0.12 + i * 0.14, my = -0.2 - i * 0.13, ex = 0.3 + i * 0.18, ey = -0.78 + i * 0.12, at: V3 = v > 0 ? [lerp(mx, v < 0.5 ? 0.52 : ex, v < 0.5 ? v * 2 : 1) + (v >= 0.5 ? lerp(0.52 - ex, 0, v * 2 - 1) : 0), lerp(my, v < 0.5 ? -0.2 : ey, v < 0.5 ? v * 2 : 1) + (v >= 0.5 ? lerp(-0.2 - ey, 0, v * 2 - 1) : 0), 0.22] : [u < 0.5 ? lerp(x0, -0.45, u * 2) : lerp(-0.45, mx, u * 2 - 1), u < 0.5 ? lerp(y0, 0.14, u * 2) : lerp(0.14, my, u * 2 - 1), 0.22]
      const kind = v > 0.5 ? 'NO3' : u > 0.5 ? 'NO2' : 'NH4'; return <Mol key={i} kind={kind} at={at} s={0.62} rot={i} tumble={0.8} halo={kind === 'NO3' ? C.NO3 : kind === 'NH4' ? C.NH : '#e8d27a'} /> })}
    {s > 0.6 && wet < 0.5 && <><Mol kind="CO2" at={[-0.2, 0.78, 0.2]} s={0.62} /><Arrow a={[-0.28, 0.68, 0.22]} b={[-0.42, 0.44, 0.22]} color={C.ORG} w={0.018} /></>}
  </>
}
/** 插在地里的土壤温度计：表盘指着 20 ℃ */
function Thermo({ at }: { at: V3 }) {
  const tex = useMemo(() => { const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!; g.fillStyle = '#f7f7f2'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.strokeStyle = g.fillStyle = '#22282b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 30px sans-serif'; for (let v = 0; v <= 50; v += 5) { const a = Math.PI * 0.75 + v / 50 * Math.PI * 1.5, b = v % 10 === 0; g.lineWidth = b ? 5 : 3; g.beginPath(); g.moveTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112); g.lineTo(128 + Math.cos(a) * (b ? 94 : 102), 128 + Math.sin(a) * (b ? 94 : 102)); g.stroke(); if (b) g.fillText(`${v}`, 128 + Math.cos(a) * 72, 128 + Math.sin(a) * 72) } g.font = '600 26px sans-serif'; g.fillText('℃', 128, 190); const a = Math.PI * 0.75 + 20 / 50 * Math.PI * 1.5; g.strokeStyle = '#c8322a'; g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86); g.stroke(); g.beginPath(); g.arc(128, 128, 11, 0, 7); g.fillStyle = '#c8322a'; g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }, [])
  return <group position={at}><mesh position-y={-1.2} castShadow><cylinderGeometry args={[0.05, 0.03, 3.4, 12]} /><Metal kind="stainless" grain="brushed" /></mesh><mesh position={[0, 0.95, 0]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.72, 0.72, 0.18, 44]} /><Metal kind="stainless" grain="turned" /></mesh><mesh position={[0, 0.95, 0.1]}><circleGeometry args={[0.65, 44]} /><meshBasicMaterial map={tex} color="#e4e4e0" toneMapped={false} /></mesh></group>
}

export interface S4 { at: 'works' | 'soil'; s: number; g: number; wet: number; make: boolean }
const LC: V3 = [2.7, -1.0, 2.6], LR = 2.9
export default function Scene4({ at, s, g, wet, make }: S4) {
  const op = (v: boolean) => ({ opacity: v ? 1 : 0 }), cls = 'scene-tag -translate-y-1/2 transition-opacity'
  const labels: Label[] = at === 'works' ? [
    { id: 'b', at: [BX, 11.2, 2.4], ax: 0.5, className: 'scene-name', name: true, children: '氧化炉' }, { id: 'c', at: [-2.9, 1.55, 1.4], ax: 0.5, className: 'scene-name', name: true, children: '冷却器' }, { id: 't', at: [TX - 2.3, 10.2, 0], ax: 1, className: 'scene-name', name: true, children: '吸收塔' },
    { id: 'n', at: [BX - 1.0, NET - 1.7, 1.6], ax: 0.5, className: cls, style: op(s < 1.5), children: '发红的催化剂网' },
    { id: 'i', at: [BX + 0.8, 12.6, 0], ax: 0, className: cls, style: op(s <= 1), children: '氨 + 空气' },
    { id: 'a', at: [0.1, 7.4, 0], ax: 0, className: cls, style: op(s > 1.2 && s <= 2), children: '通进空气' },
    { id: 'r', at: [3.2, 13.9, 0], ax: 0, className: cls, style: op(s > 2.4), children: 'NO 回去再用' },
    { id: 'p', at: [10.4, 4.9, 2.6], ax: 1, className: `${cls} key`, style: op(make), children: <><small>1 吨氨</small>3.71 吨硝酸</> },
  ] : [
    { id: 'x', at: [LC[0] - 1.75, LC[1] + 1.65, LC[2]], ax: 0.5, className: `${cls} ${g > 0.6 ? 'max-lg:!hidden' : ''}`, style: op(g <= 2 && wet < 0.5), children: '第一类硝化细菌' }, { id: 'y', at: [LC[0] + 2.2, LC[1] - 0.2, LC[2]], ax: 0.5, className: cls, style: op(g > 0.9 && wet < 0.5), children: '第二类硝化细菌' },
    { id: 'e', at: [LC[0] - 0.4, LC[1] + 2.75, LC[2]], ax: 0.5, className: cls, style: op(g > 0.6 && wet < 0.5), children: 'CO₂ → 有机物，能量来自氧化氨' },
    { id: 'w', at: [LC[0], LC[1] + 2.75, LC[2]], ax: 0.5, className: `${cls} key`, style: op(wet > 0.5), children: '孔隙灌满水，没有氧气' },
    { id: 'o', at: [LC[0] + 0.6, LC[1] - 3.1, LC[2]], ax: 0.5, className: `${cls} key`, style: op(g >= 2 && wet < 0.5), children: <><small>−3 → +3 → +5</small>NO₃⁻</> },
    { id: 'th', at: [-5.4, 2.5, 0.5], ax: 0.5, className: 'scene-name', name: true, children: '土温 20 ℃' },
  ]
  return <Spot at={at === 'works' ? 'acid' : 'soil'} labels={labels}>
    <At place="acid">{at === 'works' && <Works s={s} />}</At>
    <At place="soil">{at === 'soil' && <>
      <Thermo at={[-5.4, 0.2, 0.5]} />
      <group visible={wet > 0.01}><mesh position={[0, -2.2, 0.16]} renderOrder={2}><planeGeometry args={[70, 4.8]} /><meshBasicMaterial color="#2f6f98" transparent opacity={0.42 * wet} depthWrite={false} /></mesh><Water w={70} d={22} y={0.7 * wet} z={0.2} color="#5f93a6" opacity={0.78} tile={6} /><mesh position={[0, 0.35 * wet, 0.21]} renderOrder={3}><planeGeometry args={[70, 0.7 * wet + 0.001]} /><meshPhysicalMaterial color="#6fa9c0" transparent opacity={0.6} roughness={0.1} depthWrite={false} /></mesh></group>
      <Dots n={12} size={0.1} speed={i => 0.06 + (i % 4) * 0.02} color={() => C.NH} path={(i, u, o) => { o.set(-3 + Math.sin(i * 7.3) * 2.6, -0.6 - (i % 5) * 0.5 + Math.sin(u * 6.28) * 0.07, 0.3); return g < 1.5 ? 1 : 0.0001 }} />
      <Dots n={14} size={0.1} speed={i => 0.07 + (i % 4) * 0.02} color={() => C.NO3} path={(i, u, o) => { o.set(-2.6 + Math.sin(i * 5.1) * 3, -0.8 - u * 3.2, 0.3); return g >= 1.5 && wet < 0.5 ? 1 : 0.0001 }} />
      <Lens at={LC} r={LR} from={[-2.6, -1.4, 0.3]}><Nitrifiers s={g} wet={seg(wet, 0.3, 0.9)} /></Lens>
    </>}</At>
  </Spot>
}
void cyl
