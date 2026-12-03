// 医学影像 · 第 5 课的三维场景：水槽里穿过两根软管（动脉、静脉），蠕动泵让仿血液流起来；探头装在半圆角度架上斜着照，发出去的波和反射回来的波疏密不同。
import { useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, Rod, lathe, useSlide, type Label, type RY } from '@/lab-kit'
import { Monitor, txt, useScreen } from './gear'
import { rng, type Story, type V3 } from './kit'
import { beamMat, canvasTex, clearGlass, gel, shellPaint, wet } from './mats'
import { F_DOP, PERIOD, dopplerShift, flowAt, type Vessel } from './physics'
import { ProbeBody } from './scene4'
import { Room, TOP, X } from './world'

export const RUN = 3 * PERIOD                                  // 测一次：三次脉动
export const SLOW = 0.6                                        // 画面比真实慢
const CX = -2.75, LEN = 7.6, R = 0.5, WATER = 12.45, FACE = 1.85
const TUBE: Record<Vessel, V3> = { artery: [CX, 10.35, -0.65], vein: [CX, 9.75, 0.85] }
const rad = (d: number) => d * Math.PI / 180

/** 管里的颗粒：中间快、靠壁慢；泵一冲一冲，它就一快一慢 */
function Cells({ vs, story, n }: { vs: Vessel; story: Story; n: number }) {
  const r = useRef<THREE.InstancedMesh>(null), t = useRef(0)
  const m = useMemo(() => {
    const q = rng(vs === 'artery' ? 3 : 8), p = Array.from({ length: n }, () => { const a = q() * 6.283, s = Math.sqrt(q()) * 0.8; return { x: q() * LEN, y: Math.sin(a) * s, z: Math.cos(a) * s, k: 1 - 0.75 * s * s, e: new THREE.Euler(q() * 6, q() * 6, q() * 6) } })
    const g = lathe([[0, -0.028], [0.05, -0.034], [0.1, -0.045], [0.125, -0.02], [0.125, 0.02], [0.1, 0.045], [0.05, 0.034], [0, 0.028]] as RY[], { segs: 18 })
    return { p, g, mat: wet('#d8242b', { roughness: 0.35, emissive: new THREE.Color('#5a0a0c') }), o: new THREE.Object3D() }
  }, [vs, n])
  useFrame((_, dt) => {
    const d = Math.min(dt, 1 / 30) * SLOW, o = r.current; if (!o) return
    t.current = story.busy ? story.ref.current : t.current + d
    const v = flowAt(vs, t.current) * 10 * d * 0.75
    m.p.forEach((c, i) => { c.x = (c.x + v * c.k) % LEN; m.o.position.set(c.x - LEN / 2, c.y * R, c.z * R); m.o.rotation.set(c.e.x + c.x * 0.8, c.e.y, c.e.z + c.x * 0.5); m.o.scale.setScalar(0.62); m.o.updateMatrix(); o.setMatrixAt(i, m.o.matrix) })
    o.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={r} args={[m.g, m.mat, n]} frustumCulled={false} />
}
function Tank({ vs, story }: { vs: Vessel; story: Story }) {
  const m = useMemo(() => ({ glass: clearGlass(0.06, 0.45), water: gel('#5fb6cf', 0.08, { roughness: 0.05, side: THREE.DoubleSide }), tube: clearGlass(0.2, 1.1, '#fff0e8'), tubeOff: clearGlass(0.14, 0.85, '#f0f6f7'), fluid: gel('#d8483c', 0.16) }), [])
  const h = 4.3, d = 4.2, t = 0.13
  return <group>
    {([[0, TOP + t / 2, 0, LEN, t, d], [0, TOP + h / 2, d / 2, LEN, h, t], [0, TOP + h / 2, -d / 2, LEN, h, t], [LEN / 2, TOP + h / 2, 0, t, h, d], [-LEN / 2, TOP + h / 2, 0, t, h, d]] as number[][]).map((q, i) => <mesh key={i} position={[CX + q[0], q[1], q[2]]} material={m.glass} renderOrder={10}><boxGeometry args={[q[3], q[4], q[5]]} /></mesh>)}
    <mesh position={[CX, (TOP + WATER) / 2, 0]} material={m.water} renderOrder={9}><boxGeometry args={[LEN - 0.3, WATER - TOP - 0.2, d - 0.3]} /></mesh>
    <mesh position={[CX, WATER, 0]} rotation-x={-Math.PI / 2} renderOrder={9}><planeGeometry args={[LEN - 0.3, d - 0.3]} /><meshPhysicalMaterial color="#a9dfe9" transparent opacity={0.2} roughness={0.04} clearcoat={1} depthWrite={false} /></mesh>
    {(['artery', 'vein'] as Vessel[]).map(v => { const p = TUBE[v]; return <group key={v} position={p}>
      <Cells vs={v} story={story} n={v === 'artery' ? 74 : 64} />
      <mesh rotation-z={Math.PI / 2} material={m.fluid} renderOrder={5}><cylinderGeometry args={[R, R, LEN, 40, 1, true]} /></mesh>
      <mesh rotation-z={Math.PI / 2} material={v === vs ? m.tube : m.tubeOff} renderOrder={7}><cylinderGeometry args={[R + 0.09, R + 0.09, LEN + 0.1, 48, 1, true]} /></mesh>
      {[-1, 1].map(s => <mesh key={s} position-x={s * (LEN / 2 + 0.12)} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.66, 0.66, 0.34, 6]} /><meshStandardMaterial color="#e4e9e8" roughness={0.45} /></mesh>)}
    </group> })}
  </group>
}
/** 蠕动泵、储液瓶和硅胶管 */
function Loop({ story }: { story: Story }) {
  const rot = useRef<THREE.Group>(null), PX = 3.75, PZ = 1.7
  const m = useMemo(() => {
    const tube = (p: V3[]) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(...q)), false, 'centripetal'), 80, 0.2, 14)
    const xr = CX + LEN / 2 + 0.2, xl = CX - LEN / 2 - 0.2
    return {
      hoses: [tube([[xr, 10.35, -0.65], [xr + 0.7, 10.35, -0.6], [2.5, 9.6, -0.5], [2.35, 9.0, 0.2], [3.1, 8.95, 1.6], [PX - 0.55, 9.35, PZ + 0.95]]), tube([[xr, 9.75, 0.85], [xr + 0.45, 9.75, 0.9], [1.9, 10.3, 1.1], [2.15, 11.3, 1.2], [2.4, 11.2, 1.2]]),
        tube([[xl, 10.35, -0.65], [xl - 0.5, 10.3, -0.8], [xl - 0.5, 9.3, -2.4], [xl + 1, 8.85, -2.75], [2, 8.85, -2.7], [5, 8.85, -1.5]]), tube([[xl, 9.75, 0.85], [xl - 0.5, 9.7, 0.6], [xl - 0.7, 9.2, -1.2], [xl + 0.6, 8.85, -2.4], [2, 8.85, -2.3]])],
      hose: new THREE.MeshPhysicalMaterial({ color: '#d8695f', roughness: 0.25, clearcoat: 0.8, transparent: true, opacity: 0.88 }),
      bottle: lathe([[0, 0], [0.62, 0], [0.7, 0.08], [0.7, 1.75], [0.62, 2.0], [0.32, 2.2], [0.3, 2.45], [0, 2.45]] as RY[]), liquid: lathe([[0, 0.05], [0.62, 0.05], [0.63, 1.35], [0, 1.35]] as RY[]), glass: clearGlass(0.06, 0.6), blood: wet('#b32d33', { roughness: 0.2 }),
      paint: shellPaint('#eceeea'), face: canvasTex(256, 96, g => { g.fillStyle = '#0c1a20'; g.fillRect(0, 0, 256, 96); txt(g, '75 次/分', 128, 50, 44, '#7fe8ff', 'center', 700) }),
    }
  }, [])
  useFrame((_, dt) => { if (rot.current) rot.current.rotation.z -= Math.min(dt, 1 / 30) * SLOW * (0.6 + 5 * flowAt('artery', story.busy ? story.ref.current : performance.now() / 1000 * SLOW)) })
  return <group>
    {m.hoses.map((g, i) => <mesh key={i} geometry={g} material={m.hose} castShadow />)}
    <group position={[PX, TOP, PZ]}>
      <RoundedBox args={[2.9, 1.95, 1.7]} radius={0.18} smoothness={4} position-y={1.02} material={m.paint} castShadow receiveShadow />
      <mesh position={[-0.55, 1.08, 0.88]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.76, 0.76, 0.16, 48]} /><meshStandardMaterial color="#313c43" roughness={0.5} /></mesh>
      <mesh position={[-0.55, 1.08, 0.98]}><torusGeometry args={[0.6, 0.09, 14, 48]} /><primitive object={m.hose} attach="material" /></mesh>
      <group ref={rot} position={[-0.55, 1.08, 1.02]}>{[0, 1, 2].map(i => <group key={i} rotation-z={i * 2.094}><mesh position-y={0.2}><boxGeometry args={[0.16, 0.4, 0.1]} /><Metal kind="aluminum" rough={0.5} env={0.7} /></mesh><mesh position-y={0.42} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.14, 0.14, 0.22, 24]} /><Metal kind="stainless" /></mesh></group>)}<mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.12, 0.12, 0.2, 24]} /><Metal kind="steel" /></mesh></group>
      <mesh position={[0.82, 1.42, 0.86]}><planeGeometry args={[0.96, 0.36]} /><meshBasicMaterial map={m.face} toneMapped={false} /></mesh>
      {[0.5, 0.82, 1.14].map((x, i) => <mesh key={x} position={[x, 0.8, 0.87]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.1, 0.1, 0.08, 20]} /><meshStandardMaterial color={['#35c7b3', '#5d6b73', '#d8574c'][i]} /></mesh>)}
    </group>
    <group position={[2.35, TOP, 2.3]}><mesh geometry={m.liquid} material={m.blood} /><mesh geometry={m.bottle} material={m.glass} renderOrder={10} castShadow /><mesh position-y={2.5}><cylinderGeometry args={[0.36, 0.36, 0.34, 32]} /><meshStandardMaterial color="#d7dddb" /></mesh></group>
  </group>
}

/** 半圆角度架：刻度板在后面，探头夹在能转的臂上 */
function Arc({ vs, deg, story, shift, live, onDeg }: { vs: Vessel; deg: number; story: Story; shift: number; live: boolean; onDeg: (d: number) => void }) {
  const a = useSlide(deg, 70), y = useSlide(TUBE[vs][1], 1.4), z = useSlide(TUBE[vs][2], 3), th = rad(a), drag = useRef(false), controls = useThree(s => s.controls) as { enabled: boolean } | null
  const m = useMemo(() => {
    const W = 1024, half = W / 2, RO = 3.95, px = half / RO
    const t = canvasTex(W, half + 40, g => {
      g.clearRect(0, 0, W, half + 40); g.translate(half, half)
      g.beginPath(); g.arc(0, 0, 3.95 * px - 2, Math.PI, 0); g.arc(0, 0, 3.15 * px, 0, Math.PI, true); g.closePath(); g.fillStyle = '#e9edea'; g.fill(); g.strokeStyle = '#8b989d'; g.lineWidth = 5; g.stroke()
      for (let d = 15; d <= 165; d += 5) { const c = Math.cos(rad(d)), s = -Math.sin(rad(d)), big = d % 30 === 0, r0 = 3.2 * px, r1 = r0 + (big ? 34 : d % 10 ? 12 : 20); g.strokeStyle = '#22323a'; g.lineWidth = big ? 6 : 3; g.beginPath(); g.moveTo(c * r0, s * r0); g.lineTo(c * r1, s * r1); g.stroke(); if (big) { g.save(); g.translate(c * 3.68 * px, s * 3.68 * px); g.rotate(Math.PI / 2 - rad(d)); txt(g, `${d}°`, 0, 2, 44, '#14252d', 'center', 700); g.restore() } }
    })
    const ring = new THREE.Shape(); ring.absarc(0, 0, RO, 0.16, Math.PI - 0.16, false); ring.absarc(0, 0, 3.15, Math.PI - 0.16, 0.16, true); ring.closePath()
    return { t, ring: new THREE.ExtrudeGeometry(ring, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, curveSegments: 60 }).translate(0, 0, -0.18) }
  }, [])
  const move = (e: ThreeEvent<PointerEvent>) => { if (!drag.current) return; const k = (z - e.ray.origin.z) / e.ray.direction.z, x = e.ray.origin.x + k * e.ray.direction.x - X.five - CX, yy = e.ray.origin.y + k * e.ray.direction.y - y; onDeg(Math.min(150, Math.max(30, Math.round(Math.atan2(Math.max(0.01, yy), x) * 180 / Math.PI / 30) * 30))) }
  return <group position={[CX, y, z]}>
    <group position-z={-0.75}>
      <mesh geometry={m.ring} castShadow><meshPhysicalMaterial color="#dfe5e2" roughness={0.4} clearcoat={0.3} /></mesh>
      <mesh position={[0, (RO5 * (552 / 512)) / 2 - RO5 * 40 / 512, 0.02]}><planeGeometry args={[RO5 * 2, RO5 * 552 / 512]} /><meshStandardMaterial map={m.t} transparent alphaTest={0.4} roughness={0.5} /></mesh>
    </group>
    <group rotation-z={th - Math.PI / 2} onPointerDown={e => { e.stopPropagation(); (e.target as Element).setPointerCapture(e.pointerId); drag.current = true; if (controls) controls.enabled = false }} onPointerMove={move} onPointerUp={() => { drag.current = false; if (controls) controls.enabled = true }} onPointerOver={() => { document.body.style.cursor = 'grab' }} onPointerOut={() => { document.body.style.cursor = '' }}>
      <group position-y={FACE}><ProbeBody kind="linear" s={0.215} /></group>
      {/* 夹子、滑臂、指针 */}
      <RoundedBox args={[0.95, 0.42, 0.62]} radius={0.08} position={[0, FACE + 1.35, -0.05]} castShadow><meshStandardMaterial color="#2f8fa0" roughness={0.45} /></RoundedBox>
      <Rod from={[0, FACE + 1.35, -0.3]} to={[0, FACE + 1.35, -0.78]} r={0.12}><Metal kind="stainless" /></Rod>
      <mesh position={[0, 3.2, -0.64]}><boxGeometry args={[0.07, 0.75, 0.05]} /><meshStandardMaterial color="#e2483f" /></mesh>
    </group>
    <Waves deg={a} shift={shift} live={live} story={story} />
    <Arrows deg={a} vs={vs} story={story} />
  </group>
}
const RO5 = 3.95
/** 发出去的波间隔均匀；反射回来的波按频移挤密或拉开（夸大） */
function Waves({ deg, shift, live }: { deg: number; shift: number; live: boolean; story: Story }) {
  const g = useRef<THREE.Group>(null), N = 9, t = useRef(0), k = useRef(1)
  const m = useMemo(() => {
    const arc = (w: number, th: number) => { const s: number[] = [], ix: number[] = [], n = 14; for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * 0.55; s.push(Math.sin(a) * w / 0.27, (1 - Math.cos(a)) * 1.6 - th, 0, Math.sin(a) * w / 0.27, (1 - Math.cos(a)) * 1.6 + th, 0); if (i < n) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(s, 3)); q.setIndex(ix); return q }
    return { g: arc(0.3, 0.036), mats: Array.from({ length: N * 2 }, (_, i) => { const q = beamMat(i < N ? '#8ff4ff' : '#ffd34d', 0); q.depthTest = false; return q }) }
  }, [])
  useFrame((_, dt) => {
    const o = g.current; if (!o) return; t.current += Math.min(dt, 1 / 30) * 0.9; k.current += (1 - 0.42 * shift / 3300 - k.current) * 0.1
    const gap = 0.3, L = FACE - 0.12
    o.children.forEach((c, i) => {
      const up = i >= N, j = up ? i - N : i, q = up ? gap * k.current : gap, s = (t.current % q) + j * q, on = s < L, me = c as THREE.Mesh
      me.visible = on; if (!on) return
      me.position.set(up ? 0.4 : -0.4, up ? s + 0.1 : L - s + 0.1, 0); me.rotation.z = up ? Math.PI : 0
      m.mats[i].opacity = (live ? 0.95 : 0.0) * Math.min(1, s / 0.15, (L - s) / 0.15)
    })
  })
  return <group ref={g} position-z={0.46} rotation-z={rad(deg) - Math.PI / 2}>{m.mats.map((q, i) => <mesh key={i} geometry={m.g} material={q} renderOrder={18} />)}</group>
}
/** 流速箭头，沿声束的那一份，夹角的弧 */
function Arrows({ deg, vs, story }: { deg: number; vs: Vessel; story: Story }) {
  const flow = useRef<THREE.Group>(null), part = useRef<THREE.Group>(null), t = useRef(0)
  const m = useMemo(() => {
    const mk = (c: string) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, depthTest: false, transparent: true })
    return { w: mk('#ffffff'), y: mk('#ffe27a'), d: mk('#9fe9ff') }
  }, [])
  const arc = useMemo(() => new THREE.RingGeometry(0.98, 1.03, 48, 1, 0, rad(deg)), [deg])
  useFrame((_, dt) => {
    t.current = story.busy ? story.ref.current : t.current + Math.min(dt, 1 / 30) * SLOW
    const v = 0.55 + 1.75 * flowAt(vs, t.current), c = Math.cos(rad(deg)) * v
    const set = (g: THREE.Group | null, l: number) => { if (!g) return; const a = Math.abs(l); g.visible = a > 0.06; g.children[0].scale.y = Math.max(0.01, a - 0.24); g.children[0].position.y = Math.max(0.01, a - 0.24) / 2; g.children[1].position.y = Math.max(0.1, a - 0.12); const q = Math.min(1, a / 0.4); g.children[1].scale.setScalar(q); g.scale.y = l < 0 ? -1 : 1 }
    set(flow.current, v); set(part.current, c)
  })
  const A = ({ mat, r }: { mat: THREE.Material; r: number }) => <><mesh material={mat} renderOrder={22}><cylinderGeometry args={[r, r, 1, 14]} /></mesh><mesh material={mat} renderOrder={22}><coneGeometry args={[r * 2.8, 0.28, 18]} /></mesh></>
  return <group position-z={0.5}>
    <group ref={flow} rotation-z={-Math.PI / 2}><A mat={m.w} r={0.055} /></group>
    <group ref={part} rotation-z={rad(deg) - Math.PI / 2}><A mat={m.y} r={0.055} /></group>
    <mesh geometry={arc} material={m.d} renderOrder={21} />
  </group>
}

// ---------- 屏幕 ----------
const PW = 760, PH = 760, GX = 96, GY = 452, GW = 630, GH = 258, FMAX = 4000
export interface Look5 { story: Story; vs: Vessel; deg: number; shown: boolean; pick: 'peak' | 'low' | null; read: { peak: boolean; low: boolean }; onPick: (k: 'peak' | 'low') => void; onDeg: (d: number) => void }
const PEAK_T = PERIOD + 0.12, LOW_T = 2 * PERIOD - 0.02
function Screen({ story, vs, deg, shown, pick, read, onPick }: Look5) {
  const now = shown ? Math.round(story.now * 30) / 30 : 0, py = (f: number) => GY + GH / 2 - f / FMAX * GH / 2, px = (t: number) => GX + t / RUN * GW
  const base = useMemo(() => canvasTex(640, 300, g => { const r = rng(6); g.fillStyle = '#12181b'; g.fillRect(0, 0, 640, 300); for (let i = 0; i < 9000; i++) { const b = 40 + r() * 90; g.fillStyle = `rgba(${b},${b + 6},${b + 10},0.5)`; g.fillRect(r() * 640, r() * 300, 4 + r() * 6, 2) } }), [])
  const t = useScreen(PW, PH, (g, w) => {
    const pk = dopplerShift(F_DOP, 1, deg), sgn = Math.sign(pk)
    txt(g, `${vs === 'artery' ? '动脉' : '静脉'} · 5 MHz`, 26, 36, 30, '#a9c3c9'); txt(g, `夹角 ${deg}°`, w - 26, 36, 32, '#7fe3d4', 'right', 700)
    g.save(); g.beginPath(); g.roundRect(60, 66, 640, 250, 14); g.clip(); g.drawImage(base.image as HTMLCanvasElement, 60, 66)
    const y0 = 226, h = 34
    g.strokeStyle = '#dfe9ea'; g.lineWidth = 5; g.beginPath(); g.moveTo(60, y0 - h); g.lineTo(700, y0 - h); g.moveTo(60, y0 + h); g.lineTo(700, y0 + h); g.stroke(); g.fillStyle = '#05090b'; g.fillRect(60, y0 - h + 3, 640, h * 2 - 6)
    if (shown && now > 0) { const v = flowAt(vs, now), k = sgn === 0 ? 0 : 0.35 + 0.65 * Math.sqrt(v); if (k) for (let i = -2; i <= 2; i++) { const c = 1 - Math.abs(i) * 0.2; g.fillStyle = sgn > 0 ? `rgba(${Math.round(245 * k)},${Math.round(90 * k * c)},40,0.95)` : `rgba(40,${Math.round(130 * k * c)},${Math.round(250 * k)},0.95)`; g.fillRect(60, y0 + i * 12.4 - 6.4, 640, 13) } }
    // 声束方向
    const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)), tx = 380, L = 158 / s; g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(tx, y0); g.lineTo(tx + c * L, y0 - s * L); g.stroke(); g.setLineDash([]); g.restore()
    g.fillStyle = '#f0552f'; g.fillRect(108, 338, 26, 26); txt(g, '朝着探头流', 144, 352, 25, '#e6d3cc'); g.fillStyle = '#2f86f0'; g.fillRect(330, 338, 26, 26); txt(g, '背着探头流', 366, 352, 25, '#cbd9ea'); txt(g, '（通常的画法）', 520, 352, 23, '#7c959c')
    txt(g, '频移 Hz', 20, 416, 24, '#8fb0b8'); txt(g, '时间 s', w - 34, 738, 22, '#8fb0b8', 'right')
    for (const f of [-4000, -2000, 0, 2000, 4000]) { g.fillStyle = f ? '#1d3038' : '#5c7d87'; g.fillRect(GX, py(f) - 1, GW, f ? 2 : 3); txt(g, f ? `${f > 0 ? '' : '−'}${Math.abs(f)}` : '0', GX - 10, py(f), 21, '#8fb0b8', 'right') }
    for (const q of [0, 0.8, 1.6, 2.4]) txt(g, q.toFixed(1), px(q), GY + GH + 26, 21, '#8fb0b8', 'center')
    if (!shown) { txt(g, '等着测', GX + GW / 2, py(0) - 50, 34, '#7fa0a8', 'center'); return }
    const col = sgn >= 0 ? '#ff9a6b' : '#74b6ff', n = 360
    g.beginPath(); g.moveTo(px(0), py(0)); let last = 0; for (let i = 0; i <= n; i++) { const q = i / n * RUN; if (q > now) break; last = q; g.lineTo(px(q), py(dopplerShift(F_DOP, flowAt(vs, q), deg))) } g.lineTo(px(last), py(0)); g.closePath(); g.globalAlpha = 0.28; g.fillStyle = col; g.fill(); g.globalAlpha = 1
    g.beginPath(); for (let i = 0; i <= n; i++) { const q = i / n * RUN; if (q > now) break; const y = py(dopplerShift(F_DOP, flowAt(vs, q), deg)); if (i) g.lineTo(px(q), y); else g.moveTo(px(q), y) } g.strokeStyle = col; g.lineWidth = 5; g.lineJoin = 'round'; g.stroke()
    if (now >= RUN - 0.05) {
      const mk = (q: number, key: 'peak' | 'low') => { const f = dopplerShift(F_DOP, flowAt(vs, q), deg), x = px(q), y = py(f); g.beginPath(); g.arc(x, y, 14, 0, 7); g.strokeStyle = pick === key ? '#ffe27a' : '#ffffff'; g.lineWidth = 4; g.stroke(); if (read[key]) txt(g, `${f < 0 ? '−' : ''}${Math.abs(Math.round(f))}`, x + (key === 'peak' ? 24 : 20), y + (key === 'peak' ? 0 : f < 0 ? -24 : 27), 34, pick === key ? '#ffe27a' : '#ffffff', 'left', 700) }
      if (vs === 'artery' && deg !== 90) { mk(PEAK_T, 'peak'); mk(LOW_T, 'low') } else txt(g, deg === 90 ? '贴着零线' : `平平的，${Math.round(dopplerShift(F_DOP, flowAt(vs, 0), deg))}`.replace('-', '−'), GX + GW / 2, py(0) - (deg > 90 ? -60 : 70), 34, '#ffffff', 'center', 700)
    }
  }, [vs, deg, shown, now, pick, read.peak, read.low])
  const W = 4.1
  return <Monitor w={W} h={W} map={t} position={[3.7, 13.5, 0]} rotation={-0.1}>
    <mesh position={[0, 0, 0.03]} onClick={e => { e.stopPropagation(); const u = e.uv!.x * PW; onPick(Math.abs(u - px(PEAK_T)) < Math.abs(u - px(LOW_T)) ? 'peak' : 'low') }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}><planeGeometry args={[W, W]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
  </Monitor>
}

export default function Scene5(p: Look5) {
  const { story, vs, deg, shown } = p, x0 = X.five, T = TUBE[vs], pk = shown ? dopplerShift(F_DOP, vs === 'artery' ? 1 : 0.15, deg) : 0
  const L = (id: string, at: V3, children: Label['children'], o: Partial<Label> = {}): Label => ({ id, at: [x0 + at[0], at[1], at[2]], ax: 0.5, className: 'scene-tag -translate-y-1/2', children, ...o })
  const mid = rad(deg * 0.3), labels: Label[] = [
    L('v1', [CX - LEN / 2 + 1.1, TUBE.artery[1], TUBE.artery[2]], '动脉', { className: `scene-name -translate-y-1/2 ${vs === 'artery' ? 'font-bold' : ''}`, style: { opacity: 1 } }), L('v2', [CX - LEN / 2 + 1.1, TUBE.vein[1], TUBE.vein[2]], '静脉', { className: 'scene-name -translate-y-1/2', style: { opacity: 1 } }),
    L('th', [CX + 1.75 * Math.cos(mid), T[1] + 1.75 * Math.sin(mid) + 0.12, T[2] + 0.5], <>{deg}°</>),
    L('v', [CX + 2.65, T[1] - 0.05, T[2] + 0.5], <small>流速</small>, { ax: 0 }),
    L('pump', [4.2, TOP - 0.05, 2.9], '蠕动泵', { className: 'scene-name max-lg:!hidden', style: { opacity: 1 } }),
  ]
  return <Room at="five" labels={labels}>
    <group position={[x0, 0, 0]}>
      {/* 实心的矮柜当台子：前面是柜门，没有桌腿 */}
      <RoundedBox args={[17, 0.45, 7.4]} radius={0.12} smoothness={3} position={[0, TOP - 0.22, 0]} castShadow receiveShadow><meshStandardMaterial color="#b8b0c8" roughness={0.5} /></RoundedBox>
      <mesh position={[0, (TOP - 0.45) / 2, -0.2]} castShadow receiveShadow><boxGeometry args={[16.6, TOP - 0.45, 6.8]} /><meshStandardMaterial color="#7d719c" roughness={0.6} /></mesh>
      {[-6.2, -2.07, 2.07, 6.2].map(x => <group key={x} position={[x, TOP / 2 - 0.3, 3.24]}><RoundedBox args={[3.95, TOP - 1.4, 0.12]} radius={0.05} receiveShadow><meshStandardMaterial color="#948ab0" roughness={0.55} /></RoundedBox><mesh position={[0, TOP / 2 - 1.3, 0.14]}><boxGeometry args={[1.4, 0.13, 0.14]} /><Metal kind="stainless" /></mesh></group>)}
      <Tank vs={vs} story={story} /><Loop story={story} />
      <Arc vs={vs} deg={deg} story={story} shift={pk} live={story.busy || shown} onDeg={p.onDeg} />
      <Rod from={[CX, TOP, -2.5]} to={[CX, 14.6, -2.5]} r={0.14}><Metal kind="stainless" /></Rod><mesh position={[CX, TOP + 0.12, -2.5]} castShadow><cylinderGeometry args={[0.8, 0.9, 0.24, 40]} /><meshStandardMaterial color="#39434a" roughness={0.5} metalness={0.4} /></mesh><Rod from={[CX, 14.25, -2.5]} to={[CX, 14.25, -1.3]} r={0.12}><Metal kind="stainless" /></Rod>
      <Screen {...p} /><mesh position={[3.7, TOP + 1.6, -0.7]} castShadow><cylinderGeometry args={[0.2, 0.24, 3.2, 24]} /><Metal kind="aluminum" rough={0.5} env={0.7} /></mesh><RoundedBox args={[2.4, 0.14, 1.6]} radius={0.06} position={[3.7, TOP + 0.07, -0.7]} castShadow><meshStandardMaterial color="#3a444a" metalness={0.5} roughness={0.45} /></RoundedBox>
    </group>
  </Room>
}
