// 第 5 课的器材：双目显微镜和它看到的锆石、占半面墙的扇形磁场质谱仪、质谱屏、墙上的衰变链挂图。房间坐标，按米。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, bolts, disc, lathe, useSlide } from '@/lab-kit'
import { Lens } from './fossils'
import { rng, type V3 } from './geo'
import { FONT, canvas, tex } from './mats'
import { CHAIN238, ELEMENT, T_U235, T_U238, UPB, age235, age238, chainPoints, yi, type UKey } from './physics'
import { Bench, Screen } from './rooms'

export const UK = Object.keys(UPB) as UKey[]
export const MIC: V3 = [-0.86, 0.85, 1.62], LENS: V3 = [-0.8, 1.98, 1.42], LR = 0.4
export const MS: V3 = [0.58, -0.1, 0.75], WALL5 = { x: -3.1, y: 1.78, w: 1.86, h: 1.42 }

// ---------- 锆石 ----------
/** 两头带锥面的四方短柱 */
function makeZircon(w = 0.5, a = 0.72, b = 1.18) {
  const P: number[][] = [[w, 0], [0, w], [-w, 0], [0, -w]], pos: number[] = [], tri = (...v: number[][]) => v.forEach(q => pos.push(...q))
  for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4], A = [p[0], -a, p[1]], B = [q[0], -a, q[1]], C = [q[0], a, q[1]], D = [p[0], a, p[1]]; tri(A, C, B, A, D, C, D, [0, b, 0], C, A, B, [0, -b, 0]) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g
}
function Crystals({ round, run, busy, onPick }: { round: boolean; run: number; busy: boolean; onPick: () => void }) {
  const geo = useMemo(() => (round ? new THREE.SphereGeometry(1, 40, 28).scale(0.5, 0.86, 0.5) : makeZircon()), [round]), edge = useMemo(() => (round ? null : new THREE.EdgesGeometry(geo, 20)), [geo, round])
  const at = useMemo(() => { const r = rng(round ? 12 : 4); return ([[0.02, 0.0], [-0.2, 0.13], [0.17, 0.2], [-0.16, -0.16], [0.21, -0.11], [0.0, 0.26], [-0.03, -0.27], [-0.3, -0.02]] as const).map(([x, y], i) => ({ x, y, s: i ? 0.048 + r() * 0.02 : 0.078, a: r() * 3.1, t: r() * 0.8, c: ['#e8bd78', '#f0d6a0', '#d9a25c', '#e6c694'][i % 4] })) }, [round])
  const pick = useRef<THREE.Group>(null), needle = useRef<THREE.Group>(null), t = useRef(9), last = useRef(run)
  useFrame((_, dt) => {
    if (run !== last.current) { last.current = run; t.current = 0 } t.current += Math.min(dt, 1 / 20); const u = busy ? t.current : 0, go = Math.min(1, u / 0.7), up = Math.min(1, Math.max(0, (u - 0.8) / 0.9)), e = go * go * (3 - 2 * go), l = up * up * (3 - 2 * up), x = 0.02 + l * 0.34, y = l * 0.3
    pick.current?.position.set(x, y, 0.03 + l * 0.1); if (pick.current) pick.current.visible = l < 0.97
    needle.current?.position.set(x + (1 - e) * 0.16 + 0.03, y + (1 - e) * 0.14 + 0.03, 0.1 + l * 0.1)
  })
  const stone = (c: string) => <><mesh geometry={geo}><meshPhysicalMaterial color={c} transparent opacity={0.82} roughness={0.12} clearcoat={1} envMapIntensity={1.6} emissive={c} emissiveIntensity={0.28} flatShading={!round} side={THREE.DoubleSide} /></mesh>{edge && <lineSegments geometry={edge}><lineBasicMaterial color="#fff3d6" transparent opacity={0.75} /></lineSegments>}</>
  return <group>
    {at.map((q, i) => (i === 0 ? <group key={i} ref={pick} rotation={[0.3, 0.4, 0.5]} scale={q.s} onClick={e => { e.stopPropagation(); onPick() }}>{stone(q.c)}</group> : <group key={i} position={[q.x, q.y, 0]} rotation={[0.2, q.t, q.a]} scale={q.s} onClick={e => { e.stopPropagation(); onPick() }}>{stone(q.c)}</group>))}
    <group ref={needle}><mesh rotation-z={-0.82} position={[0.15, 0.14, 0]}><cylinderGeometry args={[0.011, 0.0015, 0.41, 14]} /><Metal kind="steel" rough={0.25} /></mesh></group>
    <ScaleBar />
  </group>
}
function ScaleBar() {
  const t = useMemo(() => { const [c, g] = canvas(256, 84); g.fillStyle = '#fff'; g.fillRect(38, 62, 180, 7); g.fillRect(38, 50, 6, 30); g.fillRect(212, 50, 6, 30); g.font = `600 40px ${FONT}`; g.textAlign = 'center'; g.fillText('0.1 mm', 128, 38); return tex(c) }, [])
  return <mesh position={[0.02, -0.335, 0.06]}><planeGeometry args={[0.17, 0.056]} /><meshBasicMaterial map={t} transparent toneMapped={false} depthWrite={false} /></mesh>
}

// ---------- 双目显微镜 ----------
function Microscope() {
  const g = useMemo(() => ({ obj: lathe([[0, -0.07], [0.028, -0.07], [0.032, -0.062], [0.032, -0.02], [0.042, 0], [0.042, 0.05], [0, 0.05]], { segs: 40 }), eye: lathe([[0, 0], [0.0165, 0], [0.0165, 0.075], [0.022, 0.08], [0.022, 0.108], [0.019, 0.114], [0.012, 0.116], [0.012, 0.11], [0, 0.11]], { segs: 36 }), stage: disc(0.062, 0.008), ring: lathe([[0.038, -0.018], [0.058, -0.018], [0.06, -0.014], [0.06, 0.014], [0.038, 0.014]], { segs: 48, closed: true }), knob: lathe([[0, -0.02], [0.026, -0.02], [0.029, -0.016], [0.029, 0.016], [0.026, 0.02], [0, 0.02]], { segs: 32 }) }), [])
  const white = <meshPhysicalMaterial color="#dfe3e2" roughness={0.35} clearcoat={0.6} />, dark = <meshPhysicalMaterial color="#23292d" roughness={0.45} clearcoat={0.4} />
  return <group scale={1.28}>
    <RoundedBox args={[0.23, 0.032, 0.28]} radius={0.014} smoothness={4} position={[0, 0.016, 0]} castShadow receiveShadow>{white}</RoundedBox>
    <mesh geometry={g.stage} position={[0, 0.036, 0.03]} receiveShadow><meshPhysicalMaterial color="#eef1ee" roughness={0.3} emissive="#fff3d8" emissiveIntensity={0.35} /></mesh>
    {/* 样品靶：树脂圆片里嵌着几排锆石 */}
    <mesh position={[0, 0.047, 0.03]} castShadow><cylinderGeometry args={[0.026, 0.026, 0.013, 48]} /><meshPhysicalMaterial color="#a9bcb4" roughness={0.15} clearcoat={1} transparent opacity={0.85} /></mesh>
    {Array.from({ length: 24 }, (_, i) => <mesh key={i} position={[(i % 6 - 2.5) * 0.0062, 0.0542, 0.03 + (Math.floor(i / 6) - 1.5) * 0.0075]} rotation-y={i}><boxGeometry args={[0.0017, 0.0008, 0.0034]} /><meshStandardMaterial color="#e5a94c" /></mesh>)}
    <mesh position={[0, 0.2, -0.1]} castShadow><cylinderGeometry args={[0.017, 0.017, 0.34, 32]} /><Metal kind="chrome" rough={0.18} /></mesh>
    <RoundedBox args={[0.062, 0.085, 0.075]} radius={0.014} smoothness={3} position={[0, 0.225, -0.085]} castShadow>{white}</RoundedBox>
    {[-1, 1].map(s => <mesh key={s} geometry={g.knob} position={[s * 0.052, 0.225, -0.085]} rotation-z={Math.PI / 2} castShadow>{dark}</mesh>)}
    <RoundedBox args={[0.05, 0.034, 0.1]} radius={0.012} position={[0, 0.235, -0.02]} castShadow>{white}</RoundedBox>
    <RoundedBox args={[0.098, 0.12, 0.1]} radius={0.024} smoothness={4} position={[0, 0.262, 0.03]} castShadow>{white}</RoundedBox>
    <mesh geometry={g.obj} position={[0, 0.175, 0.03]} castShadow>{dark}</mesh>
    <mesh geometry={g.ring} position={[0, 0.142, 0.03]} castShadow>{dark}</mesh><mesh position={[0, 0.1235, 0.03]} rotation-x={Math.PI / 2}><ringGeometry args={[0.041, 0.056, 48]} /><meshBasicMaterial color="#fff6e2" toneMapped={false} /></mesh>
    <RoundedBox args={[0.112, 0.05, 0.085]} radius={0.02} smoothness={4} position={[0, 0.335, 0.045]} rotation-x={0.35} castShadow>{white}</RoundedBox>
    {[-1, 1].map(s => <mesh key={s} geometry={g.eye} position={[s * 0.032, 0.345, 0.07]} rotation={[0.85, 0, -s * 0.06]} castShadow>{dark}</mesh>)}
  </group>
}

// ---------- 质谱仪：离子源在左，束流向右，电磁铁把它掰弯 45°，往右下进探测器 ----------
const Y0 = 1.5, XA = -0.2, RB = 0.72, PHI = Math.PI / 4, AC = [XA, Y0 - RB] as const, EX = [XA + RB * Math.sin(PHI), Y0 - RB * (1 - Math.cos(PHI))] as const, LEG = 0.46
const beam = (R: number, spread = 0) => { const ph = PHI * RB / R, p: THREE.Vector3[] = []; for (let i = 0; i <= 6; i++) p.push(new THREE.Vector3(-0.78 + (XA + 0.78) * i / 6, Y0, 0)); let x = XA, y = Y0; for (let i = 1; i <= 14; i++) { const a = ph * i / 14; x = XA + R * Math.sin(a); y = Y0 - R * (1 - Math.cos(a)); p.push(new THREE.Vector3(x, y, 0)) } for (let i = 1; i <= 6; i++) p.push(new THREE.Vector3(x + Math.cos(ph) * LEG * i / 6, y - Math.sin(ph) * LEG * i / 6 + spread * i, 0)); return new THREE.CatmullRomCurve3(p) }
function sector(r0: number, r1: number, a0: number, a1: number, depth: number) { const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth, curveSegments: 40, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3 }); g.translate(0, 0, -depth / 2); return g }
function Flange({ at, dir, r = 0.085 }: { at: V3; dir: number; r?: number }) {
  const g = useMemo(() => ({ d: disc(r, 0.022), b: bolts(8, r * 0.8, 0.0085) }), [r])
  return <group position={at} rotation-z={dir - Math.PI / 2}>{[-0.0125, 0.0125].map(y => <mesh key={y} geometry={g.d} position-y={y - 0.011} castShadow><Metal kind="stainless" grain="turned" /></mesh>)}<mesh geometry={g.b} position-y={0.024}><Metal kind="steel" /></mesh><mesh geometry={g.b} position-y={-0.029}><Metal kind="steel" /></mesh></group>
}
export function Spectrometer({ on }: { on: boolean }) {
  const k = useSlide(on ? 1 : 0, 0.5), light = useRef<THREE.MeshBasicMaterial[]>([])
  const g = useMemo(() => {
    const a0 = Math.PI / 2 - PHI - 0.02, a1 = Math.PI / 2 + 0.02, loop: THREE.Vector3[] = []
    for (let i = 0; i <= 24; i++) { const a = a0 + (a1 - a0) * i / 24; loop.push(new THREE.Vector3(Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0)) } for (let i = 24; i >= 0; i--) { const a = a0 + (a1 - a0) * i / 24; loop.push(new THREE.Vector3(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0)) }
    return {
      tube: new THREE.TubeGeometry(beam(RB), 90, 0.042, 28), coil: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true, 'catmullrom', 0.2), 160, 0.032, 14, true), back: sector(0.46, 1.0, a0 - 0.03, a1 + 0.03, 0.17), outer: sector(0.985, 1.07, a0 - 0.03, a1 + 0.03, 0.36), inner: sector(0.36, 0.475, a0 - 0.03, a1 + 0.03, 0.36), pole: sector(0.55, 0.9, a0, a1, 0.05),
      rays: [beam(RB * 0.965), beam(RB * 1.03)].map(c => new THREE.TubeGeometry(c, 90, 0.0075, 10)),
      src: lathe([[0, -0.19], [0.135, -0.19], [0.14, -0.185], [0.14, -0.16], [0.118, -0.155], [0.118, 0.155], [0.14, 0.16], [0.14, 0.185], [0.135, 0.19], [0, 0.19]], { segs: 64 }), pump: lathe([[0, 0], [0.115, 0], [0.12, 0.005], [0.12, 0.03], [0.095, 0.036], ...Array.from({ length: 9 }, (_, i) => [[0.095, 0.05 + i * 0.028], [0.108, 0.052 + i * 0.028], [0.108, 0.062 + i * 0.028], [0.095, 0.064 + i * 0.028]] as [number, number][]).flat(), [0.095, 0.31], [0.13, 0.314], [0.13, 0.34], [0, 0.34]], { segs: 56 }), win: disc(0.06, 0.02), b: bolts(12, 0.128, 0.0085), b2: bolts(12, 0.118, 0.0085),
    }
  }, [])
  useFrame(s => light.current.forEach((m, i) => { if (m) m.opacity = k * (0.8 + 0.2 * Math.sin(s.clock.elapsedTime * 9 + i * 2)) }))
  const blue = <meshPhysicalMaterial color="#2560a8" roughness={0.38} clearcoat={0.6} clearcoatRoughness={0.3} />, grey = <meshPhysicalMaterial color="#cfd5d6" roughness={0.45} clearcoat={0.3} />, dk = <meshPhysicalMaterial color="#2a3136" roughness={0.5} clearcoat={0.3} />
  return <group position={MS}>
    {/* 机柜 */}
    <RoundedBox args={[2.06, 0.7, 0.74]} radius={0.014} position={[0.02, 0.43, 0]} castShadow receiveShadow>{grey}</RoundedBox>{[-0.66, 0.02, 0.7].map(x => <RoundedBox key={x} args={[0.655, 0.62, 0.02]} radius={0.008} position={[x, 0.43, 0.372]} receiveShadow><meshPhysicalMaterial color="#b9c2c6" roughness={0.4} clearcoat={0.4} /></RoundedBox>)}
    {Array.from({ length: 14 }, (_, i) => <mesh key={i} position={[0.7 - 0.22 + i * 0.034, 0.64, 0.384]}><boxGeometry args={[0.016, 0.1, 0.004]} /><meshStandardMaterial color="#20272b" /></mesh>)}
    <mesh position={[0.02, 0.785, 0]} receiveShadow><boxGeometry args={[2.1, 0.02, 0.78]} /><Metal kind="aluminum" grain="brushed" /></mesh>
    {/* 离子源：横放的不锈钢真空腔，下面是涡轮泵 */}
    <group position={[-0.78, Y0, 0]}>
      <mesh geometry={g.src} rotation-z={Math.PI / 2} castShadow receiveShadow><Metal kind="stainless" grain="turned" /></mesh>{[-0.192, 0.186].map(x => <mesh key={x} geometry={g.b} position-x={x} rotation-z={Math.PI / 2}><Metal kind="steel" /></mesh>)}
      <group position={[-0.02, 0, 0.12]} rotation-x={Math.PI / 2}><mesh geometry={g.win} castShadow><Metal kind="stainless" grain="turned" /></mesh><mesh position-y={0.024} rotation-x={-Math.PI / 2}><circleGeometry args={[0.04, 40]} /><meshPhysicalMaterial color="#101a24" roughness={0.05} clearcoat={1} emissive="#6fc4ff" emissiveIntensity={k * 1.6} /></mesh></group>
      <mesh geometry={g.pump} position={[0, -0.71, 0]} castShadow><Metal kind="aluminum" grain="turned" /></mesh><mesh position={[0, -0.25, 0]} castShadow><cylinderGeometry args={[0.075, 0.075, 0.28, 40]} /><Metal kind="stainless" /></mesh><mesh geometry={g.b2} position={[0, -0.37, 0]}><Metal kind="steel" /></mesh>
      <mesh position={[0, 0.17, 0]} castShadow><cylinderGeometry args={[0.032, 0.04, 0.14, 32]} /><meshPhysicalMaterial color="#e9e4d6" roughness={0.25} clearcoat={0.8} /></mesh><mesh position={[0, 0.26, 0]} castShadow><cylinderGeometry args={[0.012, 0.012, 0.06, 20]} /><Metal kind="brass" /></mesh>
    </group>
    {/* 飞行管和法兰 */}
    <mesh geometry={g.tube} castShadow receiveShadow><Metal kind="stainless" rough={0.3} /></mesh><Flange at={[-0.42, Y0, 0]} dir={0} /><Flange at={[EX[0] + 0.14, EX[1] - 0.14, 0]} dir={-PHI} />
    {/* 电磁铁：前面敞着，看得见管子从两圈铜线中间弯过去 */}
    <group position={[AC[0], AC[1], 0]}>
      <mesh geometry={g.back} position-z={-0.2} castShadow receiveShadow>{blue}</mesh><mesh geometry={g.outer} position-z={-0.1} castShadow receiveShadow>{blue}</mesh><mesh geometry={g.inner} position-z={-0.1} castShadow receiveShadow>{blue}</mesh><mesh geometry={g.pole} position-z={-0.085}><Metal kind="steel" grain="brushed" /></mesh>
      {[-0.085, -0.03].map(z => <mesh key={z} geometry={g.coil} position-z={z - 0.01} castShadow><Metal kind="copper" rough={0.35} /></mesh>)}
    </group>
    <RoundedBox args={[0.3, 0.2, 0.36]} radius={0.012} position={[0.06, 0.89, -0.1]} castShadow receiveShadow>{dk}</RoundedBox>
    {/* 探测器 */}
    <group position={[EX[0] + Math.cos(PHI) * (LEG + 0.02), EX[1] - Math.sin(PHI) * (LEG + 0.02), 0]}><RoundedBox args={[0.24, 0.22, 0.28]} radius={0.016} rotation-z={-PHI} castShadow receiveShadow>{dk}</RoundedBox><mesh position={[0.0, -0.005, 0.143]} rotation-z={-PHI}><planeGeometry args={[0.13, 0.03]} /><meshBasicMaterial color={on ? '#5cf0a8' : '#2d6b50'} toneMapped={false} /></mesh></group>
    {g.rays.map((q, i) => <mesh key={i} geometry={q} renderOrder={6}><meshBasicMaterial ref={m => { if (m) light.current[i] = m }} color={i ? '#8ff06a' : '#ffc24a'} transparent opacity={0} depthTest={false} toneMapped={false} /></mesh>)}
  </group>
}

// ---------- 质谱屏 ----------
export interface Data5 { k: UKey; measured: UKey[]; aged: UKey[]; checked: UKey[] }
const SW = 1.36, SH = 0.58
function Spectrum({ d }: { d: Data5 }) {
  const m = d.measured.includes(d.k), a = d.aged.includes(d.k), c = d.checked.includes(d.k), grow = useSlide(m ? 1 : 0, 0.5), S = UPB[d.k]
  return <group position={[MS[0] + 0.02, 2.26, 0.5]}><Screen w={SW} h={SH} px={900} deps={[JSON.stringify(d), Math.round(grow * 40)]} draw={(g, W, H) => {
    g.fillStyle = '#0f181e'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'
    const txt = (t: string, x: number, y: number, size: number, col: string, al: CanvasTextAlign = 'left', wt = 600) => { g.fillStyle = col; g.font = `${wt} ${size}px ${FONT}`; g.textAlign = al; g.fillText(t, x, y) }
    const chart = (x0: number, x1: number, y0: number, y1: number, r: number, pb: string, u: string, idle = false) => {
      const B = y1 - 56, T = y0 + 66, top = Math.max(1, r), f = idle ? 1 : grow; g.strokeStyle = '#7f939f'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, B); g.lineTo(x1, B); g.stroke()
      const pk = (x: number, h: number, col: string) => { g.beginPath(); for (let i = -40; i <= 40; i++) { const q = i / 40 * 64; g.lineTo(x + q, B - h * f * (B - T) * Math.exp(-((i / 14) ** 2))) } g.closePath(); g.fillStyle = col; g.globalAlpha = idle ? 0.12 : 0.85; g.fill(); g.globalAlpha = idle ? 0.6 : 1; if (idle) g.setLineDash([14, 10]); g.strokeStyle = col; g.lineWidth = 5; g.stroke(); g.setLineDash([]); g.globalAlpha = 1 }
      pk(x0 + (x1 - x0) * 0.27, r / top, '#ffc24a'); pk(x0 + (x1 - x0) * 0.73, 1 / top, '#8ff06a'); txt(pb, x0 + (x1 - x0) * 0.27, B + 30, 32, '#ffd98a', 'center'); txt(u, x0 + (x1 - x0) * 0.73, B + 30, 32, '#b8f59c', 'center')
    }
    if (!m) { txt(S.long, 40, 54, 44, '#eef4f6'); chart(40, W * 0.5 - 40, 60, H, 0.5, '铅-206', '铀-238', true); txt('铅 ÷ 铀 = ？', W * 0.75, H * 0.42, 64, '#dfe9ee', 'center'); txt('放进一粒锆石就能测', W * 0.75, H * 0.64, 36, '#8aa0ab', 'center'); return }
    const x = W * 0.5; txt(S.long, 40, 48, 42, '#eef4f6')
    chart(40, x - 40, c ? 74 : 60, H, c ? S.r235 : S.r238, c ? '铅-207' : '铅-206', c ? '铀-235' : '铀-238')
    if (!c) {
      txt('铅-206 ÷ 铀-238', x + 10, 92, 38, '#a9bac4'); txt(S.r238.toPrecision(3), x + 10, 168, 92, '#ffffff', 'left', 700)
      if (a) { txt(`t = ${T_U238} 亿年`, x + 10, 284, 36, '#c3d1d9'); txt(`× log₂(1 + ${S.r238.toPrecision(3)})`, x + 10, 334, 36, '#c3d1d9'); txt(`= ${yi(age238(d.k))} 亿年`, x + 10, 430, 70, '#7fe3d4', 'left', 700) }
    } else {
      txt('铀-238 → 铅-206', x + 10, 92, 34, '#a9bac4'); txt(`${yi(age238(d.k))} 亿年`, x + 10, 152, 66, '#7fe3d4', 'left', 700); txt('铀-235 → 铅-207', x + 10, 250, 34, '#a9bac4'); txt(`${T_U235} × log₂(1 + ${S.r235.toPrecision(3)})`, x + 10, 298, 34, '#c3d1d9'); txt(`${yi(age235(d.k))} 亿年`, x + 10, 360, 66, '#ffe27a', 'left', 700); txt('两只钟对上了', x + 10, 456, 42, '#ffffff')
    }
  }} /></group>
}

// ---------- 衰变链挂图 ----------
const CP = chainPoints(), PX = 640
const gx = (Z: number, W: number) => W * (0.15 + (Z - 81.5) / 11.2 * 0.8), gy = (A: number, H: number) => H * (0.16 + (238 - A) / 32 * 0.68)
export function Chain({ lit, sel, onSel }: { lit: number; sel: number | null; onSel: (i: number) => void }) {
  return <group position={[WALL5.x, WALL5.y, 0.05]}>
    <Screen w={WALL5.w} h={WALL5.h} px={PX} frame="#7a5230" deps={[lit, sel]} onTap={(u, v) => { const W = WALL5.w * PX, H = WALL5.h * PX; let b = 0, bd = 1e9; CHAIN238.forEach((_, i) => { const d = Math.hypot((gx(CP[i][0], W) + gx(CP[i + 1][0], W)) / 2 - u * W, (gy(CP[i][1], H) + gy(CP[i + 1][1], H)) / 2 - v * H); if (d < bd) { bd = d; b = i } }); onSel(b) }} draw={(g, W, H) => {
      g.fillStyle = '#e9e2d0'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; const txt = (t: string, x: number, y: number, size: number, col: string, al: CanvasTextAlign = 'center', wt = 600) => { g.fillStyle = col; g.font = `${wt} ${size}px ${FONT}`; g.textAlign = al; g.fillText(t, x, y) }
      txt('铀-238 怎样变成铅-206', W * 0.15, H * 0.07, 44, '#2a2620', 'left', 700)
      for (let Z = 82; Z <= 92; Z++) { g.strokeStyle = 'rgba(80,70,50,0.16)'; g.lineWidth = 2; g.beginPath(); g.moveTo(gx(Z, W), H * 0.12); g.lineTo(gx(Z, W), H * 0.885); g.stroke(); txt(String(Z), gx(Z, W), H * 0.92, 26, '#5a5140') }
      for (let A = 206; A <= 238; A += 4) { g.beginPath(); g.moveTo(W * 0.12, gy(A, H)); g.lineTo(W * 0.97, gy(A, H)); g.stroke(); txt(String(A), W * 0.095, gy(A, H), 26, '#5a5140', 'right') }
      txt('电荷数', W * 0.95, H * 0.965, 28, '#5a5140', 'right'); g.save(); g.translate(W * 0.026, H * 0.2); g.rotate(-Math.PI / 2); txt('质量数', 0, 0, 28, '#5a5140'); g.restore()
      CHAIN238.forEach((s, i) => {
        const [z0, a0] = CP[i], [z1, a1] = CP[i + 1], x0 = gx(z0, W), y0 = gy(a0, H), x1 = gx(z1, W), y1 = gy(a1, H), on = i < lit || sel === i, L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, col = !on ? '#a59c88' : s === 'a' ? '#c8461e' : '#1f63b8', ax = x0 + ux * 20, ay = y0 + uy * 20, bx = x1 - ux * 22, by = y1 - uy * 22
        g.strokeStyle = g.fillStyle = col; g.lineWidth = sel === i ? 12 : on ? 8 : 5; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx - ux * 10, by - uy * 10); g.stroke(); g.beginPath(); g.moveTo(bx + ux * 4, by + uy * 4); g.lineTo(bx - ux * 18 - uy * 11, by - uy * 18 + ux * 11); g.lineTo(bx - ux * 18 + uy * 11, by - uy * 18 - ux * 11); g.fill()
        if (on) txt(s === 'a' ? 'α' : 'β', (x0 + x1) / 2 + (s === 'a' ? -20 : 0), (y0 + y1) / 2 - (s === 'a' ? 16 : 24), 34, col, 'center', 700)
      })
      CP.forEach(([Z, A], i) => { const x = gx(Z, W), y = gy(A, H), end = i === 0 || i === CP.length - 1; g.beginPath(); g.arc(x, y, end ? 19 : 13, 0, 7); g.fillStyle = i === 0 ? '#3f8f3a' : end ? '#6b7278' : i <= lit && lit ? '#2a2620' : '#8d8471'; g.fill(); if (end) txt(i ? '铅-206' : '铀-238', x + (i ? 34 : -30), y + (i ? 0 : -2), 34, i ? '#4a5156' : '#2f7a2c', i ? 'left' : 'right', 700); else if (i % 3 === 1 || i === 6) txt(`${ELEMENT[Z]}-${A}`, x, y + 32, 22, '#5a5140') })
      const n = CHAIN238.slice(0, lit), A = n.filter(s => s === 'a').length; txt(`α 衰变  ${A} 次`, W * 0.97, H * 0.62, 50, '#c8461e', 'right', 700); txt(`β 衰变  ${n.length - A} 次`, W * 0.97, H * 0.7, 50, '#1f63b8', 'right', 700)
      if (sel !== null) txt(CHAIN238[sel] === 'a' ? '质量数减 4，电荷数减 2' : '质量数不变，电荷数加 1', W * 0.97, H * 0.79, 32, '#2a2620', 'right')
    }} />
  </group>
}
export default function Scene5({ d, run, busy, beamOn, lit, sel, onSel, onPick }: { d: Data5; run: number; busy: boolean; beamOn: boolean; lit: number; sel: number | null; onSel: (i: number) => void; onPick: () => void }) {
  return <group>
    <Bench x={-0.98} z={1.62} w={1.5} d={0.66} color="#8f6238" door="#3b4f74" /><group position={MIC} rotation-y={0.35}><Microscope /></group>
    <Lens at={LENS} r={LR} from={[MIC[0] + 0.02, 1.3, MIC[2]]}><Crystals key={d.k === 'sand' ? 's' : 'z'} round={d.k === 'sand'} run={run} busy={busy} onPick={onPick} /></Lens>
    <Spectrometer on={beamOn} /><Spectrum d={d} /><Chain lit={lit} sel={sel} onSel={onSel} />
  </group>
}
