// 第 3 课的器材：开着门的铅室（里面一小份样品，坐在小加热炉上）、上方放大了的 1000 个核（10×10×10 的亮点）、计数器和衰变曲线屏。房间坐标，按米。
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Led, Metal, lathe, useSlide } from '@/lab-kit'
import { Screen } from './fx'
import { FONT, glowTex, makeTrefoil } from './mats'
import { ISOS, MAX_HALF, remaining, type IsoKey } from './physics'
import { Bench } from './rooms'

export const ISO_COLOR: Record<IsoKey, string> = { i131: '#b48cff', co60: '#54b4ff', cs137: '#ffc54a' }
const Z = 1.5, TOP = 0.85
export const CUBE = { x: -0.5, y: 1.93, z: Z, side: 0.8 }
export const CASTLE = { x: -0.5, y: TOP, z: Z }
export const MON = { x: 0.72, y: 1.84, z: 1.3, w: 1.22, h: 0.86 }

/** 放大了的核：没衰变的亮着，衰变的那一刻闪一下，然后变成一颗暗点 */
export function Cores({ times, x, color }: { times: number[]; x: React.RefObject<number>; color: string }) {
  const n = times.length, k = Math.round(Math.cbrt(n)), ref = useRef<THREE.InstancedMesh>(null), g = useRef<THREE.Group>(null)
  const pitch = k > 2 ? CUBE.side / (k - 1) : 0.38, r = k > 2 ? 0.0215 : 0.095
  const m = useMemo(() => new THREE.Matrix4(), []), on = useMemo(() => new THREE.Color(color).multiplyScalar(1.25), [color]), off = useMemo(() => new THREE.Color('#34424c'), []), c = useMemo(() => new THREE.Color(), []), hot = useMemo(() => new THREE.Color('#ffffff').multiplyScalar(2.4), [])
  useLayoutEffect(() => { ref.current!.setColorAt(0, on) }, [on, n])
  const still = useRef({ x: -1, f: 1 })
  useFrame((s, dt) => {
    const t = x.current ?? 0, q0 = still.current
    q0.f = t === q0.x ? q0.f * Math.exp(-Math.min(dt, 1 / 20) / 0.15) : 1; q0.x = t          // 时间停下来以后，刚衰变的那几颗也暗下去
    if (g.current) g.current.rotation.set(0.16, -0.42 + 0.22 * Math.sin(s.clock.elapsedTime * 0.25), 0)
    times.forEach((T, i) => {
      const d = t - T, q = d < 0 ? 1 : Math.max(0.52, 1 + 1.1 * q0.f * Math.exp(-d * 26) - Math.min(1, d * 9) * 0.5)
      m.makeScale(q, q, q).setPosition((i % k - (k - 1) / 2) * pitch, (Math.floor(i / k) % k - (k - 1) / 2) * pitch, (Math.floor(i / k / k) - (k - 1) / 2) * pitch); ref.current!.setMatrixAt(i, m)
      ref.current!.setColorAt(i, d < 0 ? on : c.copy(off).lerp(hot, q0.f * Math.exp(-d * 20)))
    })
    ref.current!.instanceMatrix.needsUpdate = true; if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true
  })
  const half = CUBE.side / 2 + 0.035
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(half * 2, half * 2, half * 2)), [half])
  return <group position={[CUBE.x, CUBE.y, CUBE.z]}><group ref={g}>
    <instancedMesh key={n} ref={ref} args={[undefined, undefined, n]} frustumCulled={false}><sphereGeometry args={[r, k > 2 ? 12 : 32, k > 2 ? 8 : 24]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>
    <lineSegments geometry={edges}><lineBasicMaterial color="#8fb4c8" transparent opacity={0.45} /></lineSegments>
  </group></group>
}

/** 铅室：厚壁的铅砖小柜，门朝左打开；里面一只小加热炉托着样品皿，旁边一只探头 */
function Castle({ heat, color }: { heat: number; color: string }) {
  const W = 0.52, H = 0.4, D = 0.44, t = 0.07, sign = useMemo(() => makeTrefoil(), [])
  const lead = <meshStandardMaterial color="#858d94" roughness={0.55} metalness={0.5} />
  const dish = useMemo(() => lathe([[0, 0], [0.042, 0], [0.047, 0.004], [0.047, 0.018], [0.044, 0.018], [0.043, 0.006], [0, 0.005]], { closed: true }), [])
  const furnace = useMemo(() => lathe([[0, 0], [0.075, 0], [0.078, 0.004], [0.078, 0.052], [0.072, 0.058], [0.056, 0.058], [0.054, 0.04], [0, 0.04]], { closed: true }), [])
  const coil = useMemo(() => { const p: THREE.Vector3[] = []; for (let i = 0; i <= 160; i++) { const a = i / 160 * Math.PI * 8, r = 0.02 + i / 160 * 0.03; p.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)) } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 200, 0.0026, 8) }, [])
  const gl = useMemo(glowTex, [])
  return <group position={[CASTLE.x, TOP, Z]}>
    {/* 上下左右后五块铅板，每块之间留一道缝 */}
    {([[0, t / 2, 0, W, t, D], [0, H - t / 2, 0, W, t, D], [-W / 2 + t / 2, H / 2, 0, t, H - 2 * t, D], [W / 2 - t / 2, H / 2, 0, t, H - 2 * t, D], [0, H / 2, -D / 2 + t / 2, W - 2 * t, H - 2 * t, t]] as const).map(([x, y, z, w, h, d], i) => <RoundedBox key={i} args={[w - 0.002, h - 0.002, d - 0.002]} radius={0.008} position={[x, y, z]} castShadow receiveShadow>{lead}</RoundedBox>)}
    <group position={[-W / 2, H / 2, D / 2]} rotation-y={-2.05}>
      <RoundedBox args={[W, H, t]} radius={0.01} position={[W / 2, 0, t / 2]} castShadow>{lead}</RoundedBox>
      <mesh position={[W / 2, 0, t + 0.001]}><planeGeometry args={[0.19, 0.23]} /><meshStandardMaterial map={sign} transparent alphaTest={0.4} side={THREE.DoubleSide} /></mesh>
      {[-0.12, 0.12].map(y => <mesh key={y} position={[0, y, t / 2]}><cylinderGeometry args={[0.014, 0.014, 0.08, 14]} /><Metal kind="steel" /></mesh>)}
    </group>
    <group position={[0.02, t, 0.04]}>
      <mesh geometry={furnace} castShadow receiveShadow><meshStandardMaterial color="#e8e2d3" roughness={0.8} /></mesh>
      <mesh geometry={coil} position-y={0.044}><meshStandardMaterial color="#8d8078" emissive="#ff4a12" emissiveIntensity={heat * 3.2} roughness={0.5} /></mesh>
      <mesh geometry={dish} position-y={0.05} castShadow><Metal kind="stainless" /></mesh>
      <mesh position-y={0.06}><cylinderGeometry args={[0.04, 0.041, 0.009, 28]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9} roughness={0.5} /></mesh>
      <mesh position={[0, 0.1, 0.05]} rotation-x={-0.4}><planeGeometry args={[0.36, 0.26]} /><meshBasicMaterial map={gl} color="#ff5a1e" transparent opacity={heat * 0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
    </group>
    {/* 探头：伸在样品上方的一支不锈钢管 */}
    <mesh position={[0.02, 0.245, 0.04]} castShadow><cylinderGeometry args={[0.03, 0.03, 0.12, 28]} /><Metal kind="stainless" grain="turned" /></mesh><mesh position={[0.02, 0.18, 0.04]}><cylinderGeometry args={[0.032, 0.032, 0.012, 28]} /><Metal kind="brass" /></mesh>
    {/* 从样品往上放大的几条细线 */}
    {[-1, 1].map(s => { const a = new THREE.Vector3(0.02 + s * 0.03, H, 0.1), b = new THREE.Vector3(s * 0.36, CUBE.y - TOP - 0.46, 0.12), d = b.clone().sub(a); return <mesh key={s} position={a.clone().add(b).multiplyScalar(0.5)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())}><cylinderGeometry args={[0.0022, 0.0022, d.length(), 6]} /><meshBasicMaterial color="#cfe0e8" transparent opacity={0.6} /></mesh> })}
  </group>
}

/** 计数器：台式仪器，前面板一只读数窗、几只旋钮，一根线接到铅室 */
function Counter({ n }: { n: number }) {
  const cable = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.22, 0.95, 1.66], [0.1, 0.9, 1.76], [-0.06, 0.865, 1.78], [-0.2, 0.9, 1.6], [-0.26, 1.02, 1.5]].map(v => new THREE.Vector3(...v as [number, number, number]))), 60, 0.007, 8), [])
  return <>
    <group position={[0.5, TOP, 1.66]}>
      <RoundedBox args={[0.56, 0.17, 0.3]} radius={0.012} position-y={0.1} castShadow><meshPhysicalMaterial color="#d5dadb" roughness={0.45} clearcoat={0.3} /></RoundedBox>
      <mesh position={[0, 0.1, 0.1512]}><planeGeometry args={[0.53, 0.145]} /><meshStandardMaterial color="#2a343b" roughness={0.5} /></mesh>
      <Led text={String(n)} w={0.22} h={0.085} position={[-0.12, 0.105, 0.153]} />
      {[0.06, 0.13, 0.2].map((x, i) => <group key={x} position={[x, 0.1, 0.152]} rotation-x={Math.PI / 2}><mesh castShadow><cylinderGeometry args={[0.02, 0.023, 0.028, 24]} /><meshPhysicalMaterial color={i === 2 ? '#c73a2d' : '#14181b'} roughness={0.35} clearcoat={0.5} /></mesh></group>)}
      {[-0.22, 0.22].map(x => <mesh key={x} position={[x, 0.008, 0.08]}><cylinderGeometry args={[0.015, 0.018, 0.016, 14]} /><meshStandardMaterial color="#111" /></mesh>)}
    </group>
    <mesh geometry={cable} castShadow><meshStandardMaterial color="#15181a" roughness={0.6} /></mesh>
  </>
}

export interface CurveData { iso: IsoKey; x: number; alive: number; dots: number[]; hot: boolean; cold: number[]; few: boolean; trials: number[] }
/** 衰变曲线屏：细线是理论值，圆点是每过一个半衰期实际剩下的；只有 8 个核时改画每次剩几个 */
function Curve({ d }: { d: CurveData }) {
  const I = ISOS[d.iso], col = ISO_COLOR[d.iso]
  return <group position={[MON.x, MON.y, MON.z]}><Screen w={MON.w} h={MON.h} px={1000} stand deps={[JSON.stringify(d)]} draw={(g, W, H) => {
    g.fillStyle = '#0d151b'; g.fillRect(0, 0, W, H)
    const L = 128, R = W - 46, T = 128, B = H - 120; g.textBaseline = 'middle'
    g.fillStyle = '#e8f0f3'; g.font = `600 46px ${FONT}`; g.textAlign = 'left'; g.fillText(d.few ? '只有 8 个核，过一个半衰期剩几个' : `${I.name} 的衰变曲线`, 46, 60)
    if (d.hot && !d.few) { g.textAlign = 'right'; g.fillStyle = '#ff9a5c'; g.font = `600 38px ${FONT}`; g.fillText('样品正在加热', R, 60) }
    g.strokeStyle = '#7f939f'; g.lineWidth = 3; g.beginPath(); g.moveTo(L, T - 24); g.lineTo(L, B); g.lineTo(R, B); g.stroke()
    if (d.few) {
      const Y = (v: number) => B - v / 8 * (B - T), w = (R - L) / 6; g.font = `500 34px ${FONT}`
      for (const v of [0, 2, 4, 6, 8]) { g.strokeStyle = v === 4 ? '#7fe3d4' : 'rgba(150,175,190,0.22)'; g.lineWidth = v === 4 ? 4 : 2; g.setLineDash(v === 4 ? [16, 12] : []); g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(R, Y(v)); g.stroke(); g.setLineDash([]); g.fillStyle = v === 4 ? '#7fe3d4' : '#a9bac4'; g.textAlign = 'right'; g.fillText(v === 4 ? '一半 4' : String(v), L - 12, Y(v)) }
      d.trials.forEach((v, i) => { const x = L + w * (i + 0.5); g.fillStyle = col; g.fillRect(x - w * 0.26, Y(v), w * 0.52, B - Y(v)); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `700 46px ${FONT}`; g.fillText(String(v), x, Y(v) - 32) })
      g.fillStyle = '#a9bac4'; g.textAlign = 'center'; g.font = `500 32px ${FONT}`; for (let i = 0; i < 6; i++) g.fillText(`第 ${i + 1} 次`, L + w * (i + 0.5), B + 38)
      return
    }
    const X = (n: number) => L + n / MAX_HALF * (R - L - 20), Y = (v: number) => B - v / 1000 * (B - T)
    g.font = `500 33px ${FONT}`
    for (const v of [1000, 500, 250, 125]) { g.strokeStyle = 'rgba(150,175,190,0.26)'; g.lineWidth = 2; g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(R, Y(v)); g.stroke(); g.fillStyle = '#b9c9d2'; g.textAlign = 'right'; g.fillText(String(v), L - 14, Y(v)) }
    for (let n = 0; n <= MAX_HALF; n++) { if (n) { g.strokeStyle = 'rgba(150,175,190,0.2)'; g.beginPath(); g.moveTo(X(n), T); g.lineTo(X(n), B); g.stroke() } g.fillStyle = '#b9c9d2'; g.textAlign = 'center'; g.fillText(String(+(n * I.T).toFixed(1)), X(n), B + 34) }
    g.fillStyle = '#8fe3d3'; g.font = `600 32px ${FONT}`; g.textAlign = 'right'; g.fillText(`时间 / ${I.unit}`, R, B + 82); g.textAlign = 'left'; g.fillText('剩下的核数', L + 46, T - 14)
    const line = (to: number, c: string, w: number) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 100; i++) { const n = to * i / 100; g[i ? 'lineTo' : 'moveTo'](X(n), Y(remaining(1000, n, 1))) } g.stroke() }
    line(MAX_HALF, 'rgba(255,255,255,0.34)', 3); line(d.x, col, 7)
    const dot = (n: number, v: number, c: string, r: number, ring = false) => { g.beginPath(); g.arc(X(n), Y(v), r, 0, 7); if (ring) { g.strokeStyle = c; g.lineWidth = 5; g.stroke() } else { g.fillStyle = c; g.fill() } }
    if (d.hot) d.cold.forEach((v, n) => dot(n, v, '#ffffff', 15, true))
    d.dots.forEach((v, n) => { dot(n, v, d.hot ? '#ff8a4c' : col, 13); if (n) { g.fillStyle = '#fff'; g.font = `700 36px ${FONT}`; g.textAlign = 'left'; g.fillText(String(v), X(n) + 18, Y(v) - 30) } })
    dot(d.x, d.alive, '#ffffff', 10)
  }} /></group>
}

export default function Scene3({ d, times, x }: { d: CurveData; times: number[]; x: React.RefObject<number> }) {
  const heat = useSlide(d.hot ? 1 : 0, 0.9), col = d.hot ? '#ff9a5c' : ISO_COLOR[d.iso]
  return <group>
    <Bench x={0} z={Z} w={2.9} d={0.95} top={TOP} door="#5a4ea6" />
    <Castle heat={heat} color={ISO_COLOR[d.iso]} /><Cores times={times} x={x} color={col} /><Counter n={d.alive} /><Curve d={d} />
  </group>
}
