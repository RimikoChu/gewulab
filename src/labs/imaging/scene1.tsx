// 医学影像 · 第 1 课的三维场景：悬吊的 X 射线管、升降台上的阶梯模块、平板探测器，射线从左往右水平穿过去。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, Rod, disc, useSlide, type Label } from '@/lab-kit'
import { Beam, Detector, LightColumn, XTube } from './gear'
import type { V3 } from './kit'
import { FONT, beamMat, canvasTex, plate } from './mats'
import { HVL, MADE_OF, MAT_NAME, STEPS, half, pct, transmit, type Tissue } from './physics'
import { Room, Table, X } from './world'

const T0 = 7.5, BY = 12.6, XF = -4.3, TS = 0.8, X0 = -1.55, XP = 1.45, SH = 1.02, SD = 1.7, DET = 3.4
/** 三组阶梯块各有一个固定的位置，前沿立着名牌；在用的一组升到射线里，别的留在原处 */
const PARK: Record<Tissue, V3> = { soft: [-4.7, T0, 0.5], bone: [-2.9, T0, 1.6], lung: [0.1, T0, 1.1] }
const SLOT: Record<Tissue, { x: number; z: number; w: number; c: string }> = { soft: { x: -4.0, z: 1.75, w: 1.55, c: '#c9514b' }, bone: { x: -2.65, z: 2.85, w: 0.9, c: '#8a6f36' }, lung: { x: 1.3, z: 2.35, w: 1.3, c: '#2f7fa8' } }
const foam = () => canvasTex(256, 256, g => { let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = '#8cc3df'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1500; i++) { g.fillStyle = r() > 0.5 ? `rgba(52,104,140,${0.2 + r() * 0.5})` : `rgba(226,246,255,${0.2 + r() * 0.4})`; g.beginPath(); g.ellipse(r() * 256, r() * 256, 1 + r() * 4.5, 1 + r() * 3.4, r() * 3, 0, 7); g.fill() } }, [1, 1])
/** 一套阶梯模块：最厚的一档在最下面。进光的一面对齐在 x = 0 */
function Wedge({ mat, step, active, onPick }: { mat: Tissue; step: number; active: boolean; onPick: (i: number) => void }) {
  const m = useMemo(() => ({
    soft: new THREE.MeshPhysicalMaterial({ color: '#e58f8a', roughness: 0.22, clearcoat: 0.8, transparent: true, opacity: 0.8 }),
    bone: new THREE.MeshPhysicalMaterial({ color: '#eee4cd', roughness: 0.42, clearcoat: 0.4, transparent: true, opacity: 0.92 }),
    lung: new THREE.MeshStandardMaterial({ map: foam(), roughness: 1, transparent: true, opacity: 0.92 }),
  }[mat]), [mat])
  const tags = useMemo(() => STEPS[mat].map(d => canvasTex(256, 96, g => { g.clearRect(0, 0, 256, 96); g.font = `700 62px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = mat === 'lung' ? '#0d2f45' : '#3a1b18'; g.fillText(String(d), 128, 50) })), [mat])
  const n = STEPS[mat].length
  return <group>{STEPS[mat].map((d, i) => {
    const l = d / 10, y = (n - 1 - i + 0.5) * SH, hot = active && i === step
    return <group key={d} position={[l / 2, y, 0]} onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onPick(i) }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
      <RoundedBox args={[l, SH - 0.02, SD]} radius={Math.min(0.05, l * 0.25)} smoothness={3} material={m} castShadow receiveShadow />
      {l > 0.3 && <mesh position={[0, SH * 0.28, SD / 2 + 0.006]}><planeGeometry args={[Math.min(l * 0.95, 0.72), Math.min(l * 0.95, 0.72) * 0.375]} /><meshBasicMaterial map={tags[i]} transparent opacity={hot ? 1 : 0.75} /></mesh>}
    </group>
  })}</group>
}
/** 在用的一套站到升降台上，其余的停在台面后排 */
function Carrier({ mat, active, lift, children }: { mat: Tissue; active: boolean; lift: number; children: ReactNode }) {
  const g = useRef<THREE.Group>(null), dst = useMemo(() => new THREE.Vector3(), []), first = useRef(true)
  useFrame((_, dt) => {
    const o = g.current; if (!o) return
    dst.set(...(active ? [X0, lift, 0] as V3 : PARK[mat]))
    if (first.current || (active && o.position.distanceTo(dst) < 0.05)) { first.current = false; o.position.copy(dst) } else o.position.lerp(dst, 1 - Math.exp(-Math.min(dt, 1 / 30) / 0.2))
  })
  return <group ref={g}>{children}</group>
}
/** 射线穿过一档：前面一段、模块里每个半值层一段、出来一段 */
function Ray({ thick, mat, y, k, src }: { thick: number; mat: Tissue; y: number; k: number; src: number }) {
  const L = thick / 10, n = thick / HVL[mat], I = transmit([[mat, thick]]), hh = 0.3, hw = 0.46, segs = Math.max(1, Math.ceil(n - 1e-6))
  const vis = (t: number) => Math.pow(t, 0.8)
  const line = useMemo(() => new THREE.MeshBasicMaterial({ color: '#f2feff', transparent: true, opacity: 0.95, depthTest: false, toneMapped: false }), [])
  const inner = useMemo(() => Array.from({ length: segs }, (_, i) => { const a = i / n * L, b = Math.min(1, (i + 1) / n) * L; return { a, b, I0: half(i), I1: half(Math.min(n, i + 1)) } }), [segs, n, L])
  if (k < 0.01) return null
  return <group>
    <Beam x0={src} x1={X0} y={BY + (y - BY) * 0.2} y1={y} a={[0.12, 0.16]} b={[hh, hw]} opacity={0.24 * k} />
    {inner.map((s, i) => <mesh key={i} position={[X0 + (s.a + s.b) / 2, y, 0]} renderOrder={13}><boxGeometry args={[s.b - s.a, hh * 2, hw * 2]} /><primitive object={insideMat(vis((s.I0 + s.I1) / 2) * 0.5 * k)} attach="material" /></mesh>)}
    {inner.slice(0, -1).concat(Math.abs(n - Math.round(n)) < 1e-6 ? inner.slice(-1) : []).map((s, i) => <mesh key={i} position={[X0 + s.b, y, SD / 2 + 0.02]} renderOrder={14} material={line}><boxGeometry args={[0.022, 0.86, 0.02]} /></mesh>)}
    <Beam x0={X0 + L} x1={XP} y={y} a={[hh, hw]} b={[hh * 1.3, hw * 1.3]} opacity={0.24 * vis(I) * k} />
    <mesh position={[XP - 0.01, y, 0]} rotation-y={-Math.PI / 2} renderOrder={13}><planeGeometry args={[hw * 2.6, hh * 2.6]} /><primitive object={insideMat(0.95 * vis(I) * k)} attach="material" /></mesh>
  </group>
}
/** 沿射线走的一串小箭头：管口到探测器。曝光以后，穿过材料的那些按剩下的份数变淡 */
function Arrows({ thick, mat, fired }: { thick: number; mat: Tissue; fired: number }) {
  const N = 8, A = XF + 2.25 * TS, g = useRef<THREE.Group>(null), t = useRef(0), L = thick / 10
  const m = useMemo(() => ({ head: new THREE.ConeGeometry(0.1, 0.24, 16).rotateZ(-Math.PI / 2), tail: new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10).rotateZ(Math.PI / 2).translate(-0.2, 0, 0), mats: Array.from({ length: N }, () => new THREE.MeshBasicMaterial({ color: '#8ff6ff', transparent: true, opacity: 0, depthTest: false, toneMapped: false })) }), [])
  useFrame((_, dt) => {
    t.current = (t.current + Math.min(dt, 1 / 30) * 0.5) % 1
    g.current?.children.forEach((c, i) => {
      const f = (i + t.current) / N, x = A + (XP - 0.12 - A) * f; c.position.x = x
      const left = half(Math.min(L, Math.max(0, x - X0)) * 10 / HVL[mat]), o = 1 + (Math.pow(left, 0.7) - 1) * Math.min(1, fired)
      m.mats[i].opacity = 0.95 * o * Math.min(1, f * 10, (1 - f) * 14)
    })
  })
  return <group ref={g} position={[0, BY, 0]}>{m.mats.map((q, i) => <group key={i}><mesh geometry={m.head} material={q} renderOrder={16} /><mesh geometry={m.tail} material={q} renderOrder={16} /></group>)}</group>
}
/** 台面上的三个位置：一块垫板，前沿一块立着的名牌 */
function Slots({ mat, onPick }: { mat: Tissue; onPick: (m: Tissue) => void }) {
  const t = useMemo(() => Object.fromEntries((Object.keys(SLOT) as Tissue[]).map(k => [k, plate(MAT_NAME[k], '', { w: Math.round(SLOT[k].w * 160), h: 100, size: 66, bg: SLOT[k].c, fg: '#ffffff' })])) as unknown as Record<Tissue, THREE.Texture>, [])
  return <>{(Object.keys(SLOT) as Tissue[]).map(k => { const s = SLOT[k], l = Math.max(...STEPS[k]) / 10, P = PARK[k]; return <group key={k} onClick={e => { e.stopPropagation(); onPick(k) }}>
    <RoundedBox args={[l + 0.3, 0.06, SD + 0.3]} radius={0.02} position={[P[0] + l / 2, T0 + 0.02, P[2]]} receiveShadow><meshStandardMaterial color={s.c} roughness={0.6} /></RoundedBox>
    <group position={[s.x, T0 + 0.32, s.z]} rotation-x={-0.16}><RoundedBox args={[s.w + 0.08, 0.62, 0.08]} radius={0.03} castShadow><meshStandardMaterial color={k === mat ? '#ffffff' : s.c} roughness={0.5} /></RoundedBox><mesh position-z={0.045}><planeGeometry args={[s.w, 0.54]} /><meshStandardMaterial map={t[k]} roughness={0.5} /></mesh></group>
  </group> })}</>
}
const pool = new Map<number, THREE.MeshBasicMaterial>()
function insideMat(o: number) { const q = Math.round(o * 40) / 40; let m = pool.get(q); if (!m) { m = beamMat('#63e6f2', q); m.depthTest = false; pool.set(q, m) } return m }

export default function Scene1({ mat, step, fire, seen, onPick }: { mat: Tissue; step: number; fire: boolean; seen: boolean; onPick: (m: Tissue, i: number) => void }) {
  const d = STEPS[mat][step], n = STEPS[mat].length, lift = useSlide(BY - (n - 1 - step + 0.5) * SH, 1.9)
  const steady = Math.abs(lift - (BY - (n - 1 - step + 0.5) * SH)) < 1e-3
  const on = useSlide(fire || seen ? 1 : 0, 3.2), k = steady ? on * (fire ? 1.25 : 0.95) : 0
  const compare = mat === 'bone' && step === 1, cmp = useSlide(compare ? 1 : 0, 1.6), T = transmit([[mat, d]]), T2 = transmit([['soft', d]])
  const post = useMemo(() => disc(0.95, 0.16), [])
  const Cy = BY + 2.0
  const labels: Label[] = [
    { id: 'in', at: [X0 - 0.35, BY + 0.62, 0], ax: 1, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: k > 0.3 ? 1 : 0 }, children: <><small>进来</small>100%</> },
    { id: 'out', at: [Math.max(X0 + d / 10 + 0.1, -0.4) + 0.3, BY - 0.72, 0], ax: 0.2, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: k > 0.3 ? 1 : 0 }, children: <><small>{MAT_NAME[mat]} {d} cm 后</small>{pct(T)}%</> },
    { id: 'cmp', at: [X0 + 1.0, Cy + 0.62, 0], ax: 0.3, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: cmp > 0.9 ? 1 : 0 }, children: <><small>对照：软组织 {d} cm</small>{k > 0.3 ? `${pct(T2)}%` : '同样厚'}</> },
    { id: 'what', at: [X0 + d / 20, lift + n * SH + 0.2, 0], ax: 0.45, className: 'scene-name max-lg:!hidden -translate-y-full transition-opacity', style: { opacity: steady && cmp < 0.1 && k < 0.2 ? 1 : 0 }, children: `${MAT_NAME[mat]}等效块：${MADE_OF[mat]}` },
    { id: 'nT', at: [XF, BY + 1.25, 0.8], ax: 0.5, name: true, className: 'scene-name max-lg:!hidden -translate-y-1/2', children: 'X 射线管' },
    { id: 'nD', at: [XP + 0.3, BY + 2.45, 0], ax: 0.5, name: true, className: 'scene-name max-lg:!hidden -translate-y-1/2', children: '平板探测器' },
  ]
  return <Room at="one" labels={labels}>
    <group position={[X.one, 0, 0]}>
      <XTube position={[XF, BY, 0]} hang={13.5 / TS} scale={TS} on={fire ? 1 : 0} />
      <Table x={-0.35} w={9.6} d={7.2} z={0} top={T0} color="#c6b89f" />
      <Slots mat={mat} onPick={k => onPick(k, 0)} />
      {/* 升降台：两级套筒，台面带倒角 */}
      <mesh geometry={post} position={[X0 + 0.9, T0, 0]} castShadow><meshStandardMaterial color="#3b464c" roughness={0.45} metalness={0.5} /></mesh>
      <mesh position={[X0 + 0.9, (T0 + lift) / 2, 0]} castShadow><cylinderGeometry args={[0.34, 0.34, lift - T0, 32]} /><Metal kind="stainless" /></mesh>
      <mesh position={[X0 + 0.9, T0 + (lift - T0) * 0.3, 0]} castShadow><cylinderGeometry args={[0.46, 0.46, (lift - T0) * 0.55, 32]} /><Metal kind="aluminum" rough={0.45} /></mesh>
      <RoundedBox args={[2.7, 0.14, 2.0]} radius={0.05} position={[X0 + 1.1, lift - 0.075, 0]} castShadow receiveShadow><meshStandardMaterial color="#56646b" roughness={0.4} metalness={0.4} /></RoundedBox>
      {(Object.keys(STEPS) as Tissue[]).map(m => <Carrier key={m} mat={m} active={m === mat} lift={lift}><Wedge mat={m} step={step} active={m === mat} onPick={i => onPick(m, i)} /></Carrier>)}
      {/* 对照块：同样厚的软组织，架在骨块上面一点 */}
      {cmp > 0.01 && <group position={[0, 0, -3.5 * (1 - cmp)]}>
        <Rod from={[X0 - 0.2, lift, -1.0]} to={[X0 - 0.2, Cy - 0.5, -1.0]} r={0.05}><Metal kind="stainless" /></Rod>
        <RoundedBox args={[0.9, 0.06, 2.1]} radius={0.02} position={[X0 + 0.12, Cy - 0.48, 0]} castShadow><meshStandardMaterial color="#56646b" metalness={0.4} roughness={0.4} /></RoundedBox>
        <RoundedBox args={[0.24, 0.88, SD]} radius={0.04} position={[X0 + 0.12, Cy, 0]} castShadow><meshPhysicalMaterial color="#e58f8a" roughness={0.22} clearcoat={0.8} transparent opacity={0.85} /></RoundedBox>
      </group>}
      <Detector position={[XP, BY + 0.4, 0]} column={18} size={DET} floor={0} />
      <Ray thick={d} mat={mat} y={BY} k={k} src={XF + 2.1 * TS} />
      {cmp > 0.95 && <Ray thick={d} mat="soft" y={Cy} k={k} src={XF + 2.1 * TS} />}
      <Arrows thick={d} mat={mat} fired={k} />
      <LightColumn position={[3.1, T0 + 0.02, 0.9]} v={k > 0.2 ? T : 0} h={4.2} />
      {cmp > 0.9 && <LightColumn position={[3.1, T0 + 0.02, 2.4]} v={k > 0.2 ? T2 : 0} h={4.2} color="#ff9f97" />}
    </group>
  </Room>
}
