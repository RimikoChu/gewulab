// 第 3 课的器材：一张热压台，台面上的方盘里摆着 1000 颗两面不同色的小圆片（朝上是蓝的算母核，橙的算子核）；
// 盘底有加热管，两侧立柱上有一块能压下来的厚玻璃板；后面墙上是柱状图和理论曲线的大屏。房间坐标，按米。
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Led, Metal, lathe, useSlide } from '@/lab-kit'
import { rng } from './geo'
import { FONT, glowTex } from './mats'
import { DECAY_RUN, N0, remain } from './physics'
import { Bench, Screen } from './rooms'

const Z = 1.45, TOP = 0.85, PW = 1.18, PD = 0.75, FLOOR = TOP + 0.075
export const BLUE = '#2a78e4', ORANGE = '#f07f1e'
export const SCREEN = { w: 1.12, h: 0.585, y: 1.165, z: 0.82 }
/** 每颗圆片在第几个半衰期翻面（从 1 数起；0 是一直没翻） */
function fates(counts: readonly number[], seed: number) {
  const n = counts[0], r = rng(seed), ids = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[ids[i], ids[j]] = [ids[j], ids[i]] }
  const out = new Uint8Array(n); let k = 0; for (let s = 1; s < counts.length; s++) for (let c = counts[s - 1] - counts[s]; c > 0; c--) out[ids[k++]] = s
  return out
}
export const BIG_FATE = fates([...DECAY_RUN.big, DECAY_RUN.hot], 7), FEW_FATE = [fates(DECAY_RUN.few[0], 12), fates(DECAY_RUN.few[1], 31)]
const coin = () => {
  const g = lathe([[0, -0.0022], [0.0108, -0.0022], [0.012, -0.001], [0.012, 0.001], [0.0108, 0.0022], [0, 0.0022]], { segs: 22 }), p = g.attributes.position, c = new Float32Array(p.count * 3), b = new THREE.Color(BLUE), o = new THREE.Color(ORANGE), e = new THREE.Color('#e9e4d8')
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), r = Math.hypot(p.getX(i), p.getZ(i)), k = Math.abs(y) < 0.0012 && r > 0.011 ? e : y > 0 ? b : o; c.set([k.r, k.g, k.b], i * 3) }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g
}
/** 盘里的圆片。half 是过了几个半衰期；刚过的那一个里，各片在不同时刻翻 */
export function Coins({ fate, half, big, onPick }: { fate: Uint8Array; half: number; big: boolean; onPick: (i: number) => void }) {
  const n = fate.length, ref = useRef<THREE.InstancedMesh>(null), geo = useMemo(coin, []), t = useRef(9), prev = useRef(half), q = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3() }), [])
  const jit = useMemo(() => { const r = rng(5); return Array.from({ length: n }, () => [r() - 0.5, r() - 0.5, r(), r() * 6.28]) }, [n])
  const put = (tt: number, h: number) => {
    const cols = big ? 5 : 40, rows = n / cols, dx = big ? 0.17 : 0.0272, dz = big ? 0.2 : 0.0268, sc = big ? 4.4 : 1
    for (let i = 0; i < n; i++) {
      const j = jit[i], f = fate[i], u = !f || f > h ? 0 : f < h ? 1 : Math.min(1, Math.max(0, (tt - j[2] * 1.15) / 0.42)), k = u * u * (3 - 2 * u)
      q.e.set(k * Math.PI, 0, 0); q.p.set((i % cols - (cols - 1) / 2) * dx + j[0] * 0.0022, FLOOR + 0.0034 * sc + Math.sin(k * Math.PI) * 0.045 * Math.sqrt(sc), Z + (Math.floor(i / cols) - (rows - 1) / 2) * dz + j[1] * 0.0022)
      ref.current!.setMatrixAt(i, q.m.compose(q.p, q.q.setFromEuler(q.e), q.s.setScalar(sc)))
    }
    ref.current!.instanceMatrix.needsUpdate = true
  }
  useLayoutEffect(() => { t.current = half > prev.current ? 0 : 9; prev.current = half; put(t.current, half); ref.current!.computeBoundingSphere() }, [half, fate, big])   // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, dt) => { if (t.current > 1.8) return; t.current += Math.min(dt, 1 / 20); put(t.current, half) })
  return <instancedMesh key={n} ref={ref} args={[geo, undefined, n]} castShadow receiveShadow frustumCulled={false} onClick={e => { e.stopPropagation(); if (e.instanceId !== undefined) onPick(e.instanceId) }}><meshPhysicalMaterial vertexColors roughness={0.42} clearcoat={0.4} clearcoatRoughness={0.3} /></instancedMesh>
}
/** 热压台：方盘、加热管、立柱、压板、压力表 */
function Press({ on }: { on: boolean }) {
  const heat = useSlide(on ? 1 : 0, 0.7), down = useSlide(on ? 1 : 0, 0.75), gl = useMemo(glowTex, []), PX = PW / 2 + 0.1
  const post = useMemo(() => lathe([[0, 0], [0.05, 0], [0.05, 0.02], [0.028, 0.03], [0.022, 0.045], [0.022, 1.9], [0, 1.9]], { segs: 32 }), []), nut = useMemo(() => lathe([[0.024, -0.05], [0.045, -0.05], [0.05, -0.044], [0.05, 0.044], [0.045, 0.05], [0.024, 0.05]], { segs: 32, closed: true }), [])
  const y = FLOOR + 0.032 + (1 - down) * 1.5, rim = <meshPhysicalMaterial color="#c9ced0" roughness={0.3} metalness={0.85} />
  return <group>
    {/* 底座和方盘：浅盘四边有卷边，盘底是深色的 */}
    <RoundedBox args={[PW + 0.36, 0.05, PD + 0.16]} radius={0.016} position={[0, TOP + 0.027, Z]} castShadow receiveShadow><meshPhysicalMaterial color="#2c3438" roughness={0.45} clearcoat={0.4} /></RoundedBox>
    <mesh position={[0, FLOOR - 0.008, Z]} receiveShadow><boxGeometry args={[PW, 0.014, PD]} /><meshStandardMaterial color={new THREE.Color('#20282c').lerp(new THREE.Color('#ff8a50'), heat * 0.55)} emissive="#ff4a14" emissiveIntensity={heat * 0.45} roughness={0.75} /></mesh>
    {([[0, -PD / 2, PW + 0.03, 0.022], [0, PD / 2, PW + 0.03, 0.022], [-PW / 2, 0, 0.022, PD], [PW / 2, 0, 0.022, PD]] as const).map(([x, z, w, d], i) => <RoundedBox key={i} args={[w, 0.045, d]} radius={0.008} position={[x, FLOOR + 0.004, Z + z]} castShadow>{rim}</RoundedBox>)}
    {/* 加热管：盘的前后两侧各两根 */}
    {[-1, 1].flatMap(s => [0.024, 0.05].map(o => <mesh key={`${s}${o}`} position={[0, TOP + 0.062, Z + s * (PD / 2 + o)]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.008, 0.008, PW, 14]} /><meshStandardMaterial color="#5c5550" emissive="#ff4a12" emissiveIntensity={heat * 3.4} roughness={0.5} metalness={0.4} /></mesh>))}
    {[-1, 1].map(s => <mesh key={s} position={[0, TOP + 0.085, Z + s * (PD / 2 + 0.06)]} rotation-x={-0.6}><planeGeometry args={[PW * 1.25, 0.34]} /><meshBasicMaterial map={gl} color="#ff5a1e" transparent opacity={heat * 0.6} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>)}
    {/* 立柱和压板 */}
    {[-1, 1].map(s => <group key={s}><mesh geometry={post} position={[s * PX, TOP + 0.05, Z]} castShadow><Metal kind="chrome" rough={0.16} /></mesh><mesh geometry={nut} position={[s * PX, y + 0.015, Z]} castShadow><Metal kind="brass" grain="turned" /></mesh></group>)}
    <group position={[0, y, Z]}>
      <mesh renderOrder={4}><boxGeometry args={[PW - 0.04, 0.026, PD - 0.04]} /><meshPhysicalMaterial color="#cfeee6" transparent opacity={0.2} roughness={0.05} depthWrite={false} envMapIntensity={1.4} /></mesh>
      {[-1, 1].map(s => <RoundedBox key={s} args={[2 * PX, 0.04, 0.05]} radius={0.01} position={[0, 0.012, s * (PD / 2 - 0.01)]} castShadow><Metal kind="aluminum" grain="brushed" /></RoundedBox>)}
      {[-1, 1].map(s => <RoundedBox key={s} args={[0.09, 0.05, PD]} radius={0.012} position={[s * PX, 0.012, 0]} castShadow><Metal kind="aluminum" grain="brushed" /></RoundedBox>)}
    </group>
  </group>
}
export interface Data3 { half: number; hot: boolean; hotAt: number; few: -1 | 0 | 1; trials: number[]; sel: number | null }
/** 大屏：柱子是盘里数出来的母核，曲线是理论值；只有 10 个核时画两次的结果 */
function Chart({ d }: { d: Data3 }) {
  return <group position={[0, SCREEN.y, SCREEN.z]} rotation-x={-0.34}><Screen w={SCREEN.w} h={SCREEN.h} px={900} deps={[JSON.stringify(d)]} draw={(g, W, HH) => {
    g.fillStyle = '#0f181e'; g.fillRect(0, 0, W, HH); const L = 118, R = W - 40, T = 148, B = HH - 92; g.textBaseline = 'middle'
    const title = (t: string) => { g.fillStyle = '#eef4f6'; g.font = `600 44px ${FONT}`; g.textAlign = 'left'; g.fillText(t, 40, 52) }
    g.strokeStyle = '#7f939f'; g.lineWidth = 3; g.beginPath(); g.moveTo(L, T - 18); g.lineTo(L, B); g.lineTo(R, B); g.stroke()
    if (d.few >= 0) {
      title('只有 10 个核：过一个半衰期剩几个'); const Y = (v: number) => B - v / 10 * (B - T)
      for (const v of [0, 5, 10]) { g.strokeStyle = v === 5 ? '#7fe3d4' : 'rgba(150,175,190,0.22)'; g.lineWidth = v === 5 ? 4 : 2; g.setLineDash(v === 5 ? [16, 12] : []); g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(R, Y(v)); g.stroke(); g.setLineDash([]); g.fillStyle = v === 5 ? '#7fe3d4' : '#a9bac4'; g.font = `500 34px ${FONT}`; g.textAlign = 'right'; g.fillText(String(v), L - 14, Y(v)) }
      d.trials.forEach((v, i) => { const x = L + (R - L) * (0.28 + 0.44 * i); g.fillStyle = BLUE; g.fillRect(x - 90, Y(v), 180, B - Y(v)); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `700 52px ${FONT}`; g.fillText(`${v} 个`, x, Y(v) - 36) })
      g.fillStyle = '#a9bac4'; g.textAlign = 'center'; g.font = `500 34px ${FONT}`; [0, 1].forEach(i => g.fillText(`第 ${i + 1} 次`, L + (R - L) * (0.28 + 0.44 * i), B + 40)); return
    }
    title('还剩多少个母核'); const run = [...DECAY_RUN.big, DECAY_RUN.hot], X = (n: number) => L + 80 + n * (R - L - 130) / 6, Y = (v: number) => B - v / N0 * (B - T)
    g.textAlign = 'right'; g.font = `500 34px ${FONT}`; g.fillStyle = '#7fe3d4'; g.fillText('虚线：理论值', R, 52)
    for (const v of [1000, 500, 250]) { g.strokeStyle = 'rgba(150,175,190,0.24)'; g.lineWidth = 2; g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(R, Y(v)); g.stroke(); g.fillStyle = '#b9c9d2'; g.font = `500 32px ${FONT}`; g.textAlign = 'right'; g.fillText(String(v), L - 12, Y(v)) }
    for (let n = 0; n <= 6; n++) {
      if (n <= d.half) { const v = run[n], on = d.sel === n; g.fillStyle = n === 6 ? '#e2553a' : BLUE; g.fillRect(X(n) - 40, Y(v), 80, B - Y(v)); if (on) { g.strokeStyle = '#ffe27a'; g.lineWidth = 6; g.strokeRect(X(n) - 46, Y(v) - 4, 92, B - Y(v) + 8) } g.fillStyle = '#fff'; g.font = `700 40px ${FONT}`; g.textAlign = 'center'; g.fillText(String(v), X(n) + (n ? 8 : 0), Y(v) - 30) }
      g.fillStyle = '#b9c9d2'; g.font = `500 32px ${FONT}`; g.textAlign = 'center'; g.fillText(String(n), X(n), B + 32)
    }
    g.strokeStyle = '#7fe3d4'; g.lineWidth = 4; g.setLineDash([14, 10]); g.beginPath(); for (let i = 0; i <= 120; i++) { const n = i / 20; g[i ? 'lineTo' : 'moveTo'](X(n), Y(N0 * remain(n, 1))) } g.stroke(); g.setLineDash([])
    g.fillStyle = '#a9bac4'; g.font = `500 30px ${FONT}`; g.textAlign = 'right'; g.fillText('过了几个半衰期', R, B + 70)
  }} /></group>
}
/** 该点哪根柱子：柱子外面一圈闪动的黄框 */
function Here({ n }: { n: number }) {
  const m = useRef<THREE.MeshBasicMaterial>(null), v = DECAY_RUN.big[n], W = SCREEN.w * 900, H = SCREEN.h * 900, B = H - 92, top = B - v / N0 * (B - 148) - 56, x = 198 + n * (W - 288) / 6, h = B + 54 - top
  const g = useMemo(() => { const s = new THREE.Shape(), w = 0.062, q = h / 1800, b = 0.006; s.moveTo(-w, -q); s.lineTo(w, -q); s.lineTo(w, q); s.lineTo(-w, q); const o = new THREE.Path(); o.moveTo(-w + b, -q + b); o.lineTo(w - b, -q + b); o.lineTo(w - b, q - b); o.lineTo(-w + b, q - b); s.holes.push(o); return new THREE.ShapeGeometry(s) }, [h])
  useFrame(s => { if (m.current) m.current.opacity = 0.55 + 0.45 * Math.sin(s.clock.elapsedTime * 5) })
  return <group position={[0, SCREEN.y, SCREEN.z]} rotation-x={-0.34}><mesh geometry={g} position={[(x - W / 2) / 900, (H / 2 - (top + h / 2)) / 900, 0.02]}><meshBasicMaterial ref={m} color="#ffe27a" transparent toneMapped={false} /></mesh></group>
}
export default function Scene3({ d, here, onPick, onBar }: { d: Data3; here: boolean; onPick: (i: number) => void; onBar: (n: number) => void }) {
  return <group>
    <Bench z={Z} w={3.2} d={1.3} top={TOP} color="#8f6238" /><Press on={d.hot} />
    <Coins fate={d.few >= 0 ? FEW_FATE[d.few] : BIG_FATE} half={d.half} big={d.few >= 0} onPick={onPick} /><Chart d={d} />{here && <Here n={3} />}
    {d.few < 0 && Array.from({ length: d.half + 1 }, (_, n) => <mesh key={n} position={[-SCREEN.w / 2 + (198 + n * (SCREEN.w * 900 - 288) / 6) / 900, SCREEN.y - 0.02, SCREEN.z + 0.06]} rotation-x={-0.34} onClick={e => { e.stopPropagation(); onBar(n) }}><planeGeometry args={[0.12, 0.52]} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh>)}
    {/* 盘前面两只计数窗 */}
    {([[-0.3, BLUE], [0.3, ORANGE]] as const).map(([x, c], i) => { const n0 = d.few >= 0 ? 10 : N0, a = (d.few >= 0 ? DECAY_RUN.few[d.few as 0 | 1] : [...DECAY_RUN.big, DECAY_RUN.hot])[d.half]; return <group key={i} position={[x, TOP + 0.075, Z + PD / 2 + 0.145]} rotation-x={-0.75}>
      <RoundedBox args={[0.34, 0.12, 0.04]} radius={0.01} position-z={-0.022} castShadow><meshPhysicalMaterial color="#20282c" roughness={0.4} clearcoat={0.4} /></RoundedBox><Led text={String(i ? n0 - a : a)} w={0.21} h={0.085} position={[0.045, 0, 0]} /><mesh position={[-0.12, 0, 0.002]}><circleGeometry args={[0.028, 32]} /><meshBasicMaterial color={c} toneMapped={false} /></mesh>
    </group> })}
  </group>
}
