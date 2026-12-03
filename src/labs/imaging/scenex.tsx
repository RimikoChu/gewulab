// 医学影像 · 拓展课的三个专题场景：钡餐（X 光摄片室）、一对反向的光子（探测环）、磁共振（磁共振室）。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, Rod, lathe, shell, useSlide, type Label, type RY } from '@/lab-kit'
import { GEN } from './anat'
import { useFilm } from './film'
import { Beam, Bed, Detector, Monitor, Pole, XTube, txt, useScreen } from './gear'
import { useJob } from './job'
import { lerp, rng, smooth, type Story, type V3 } from './kit'
import { beamMat, canvasTex, clearGlass, glowMat, plate, shellPaint } from './mats'
import { Lying, Torso } from './phantom'
import { FOCUS, FY, PLATE, SIZE, shotOf, useScout } from './scene2'
import { Room, Table, X } from './world'

const nm = { className: 'scene-name -translate-y-1/2', style: { opacity: 1 } }
const L = (x0: number, id: string, at: V3, children: Label['children'], o: Partial<Label> = {}): Label => ({ id, at: [x0 + at[0], at[1], at[2]], ax: 0.5, className: 'scene-tag -translate-y-1/2', children, ...o })

// ---------- 钡餐 ----------
/** 胃：钡餐从底往上灌满 */
function Stomach({ fill }: { fill: number }) {
  const g = useJob('stomach', GEN.stomach), u = useRef({ value: 0 })
  const m = useMemo(() => {
    const ba = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.35, clearcoat: 0.5, side: THREE.DoubleSide, emissive: '#55605f' })
    ba.onBeforeCompile = s => { s.uniforms.uL = u.current; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLy = position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLy; uniform float uL;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vLy > uL) discard;') }
    ba.customProgramCacheKey = () => 'imaging-ba'
    return { ba, wall: new THREE.MeshPhysicalMaterial({ color: '#e8806a', transparent: true, opacity: 0.62, roughness: 0.4, clearcoat: 0.5, depthWrite: false }) }
  }, [])
  useFrame(() => { u.current.value = lerp(0.55, 2.3, fill) })
  return g && <><mesh geometry={g} material={m.ba} visible={fill > 0.01} /><mesh geometry={g} material={m.wall} scale={1.015} renderOrder={5} /></>
}
/** 烧杯：里面一层白色粉末。加酸以后，碳酸钡冒泡、溶成清液，硫酸钡还是白的 */
function Beaker({ at, name, dissolve, acid }: { at: V3; name: string; dissolve: boolean; acid: Story }) {
  const pile = useRef<THREE.Mesh>(null), liq = useRef<THREE.Mesh>(null), bub = useRef<THREE.InstancedMesh>(null)
  const m = useMemo(() => {
    const r = rng(dissolve ? 4 : 9), prof: RY[] = [[0.8, 0], [0.86, 0.06], [0.86, 1.95], [0.93, 2.02]]
    return { g: shell(prof, 0.05), glass: clearGlass(0.06, 0.6), pile: lathe([[0, 0], [0.76, 0], [0.74, 0.16], [0.5, 0.4], [0.2, 0.5], [0, 0.52]] as RY[]), tag: plate(name, '', { w: 300, h: 110, size: 74 }), b: Array.from({ length: 34 }, () => ({ a: r() * 6.28, d: Math.sqrt(r()) * 0.6, p: r(), v: 0.5 + r() * 0.6, s: 0.02 + r() * 0.035 })), o: new THREE.Object3D(), liq: new THREE.MeshPhysicalMaterial({ color: '#dfeff2', transparent: true, opacity: 0.3, roughness: 0.05, clearcoat: 1, depthWrite: false }), bm: new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, roughness: 0.05, depthWrite: false }), tmp: new THREE.Color() }
  }, [dissolve, name])
  useFrame(({ clock }) => {
    const t = acid.ref.current, h = smooth(0.2, 1.3, t) * 1.25, e = dissolve ? smooth(1.0, 5.0, t) : 0
    if (liq.current) { liq.current.visible = h > 0.02; liq.current.scale.y = Math.max(0.01, h); liq.current.position.y = 0.06 + h / 2 }
    const milky = dissolve ? smooth(0.3, 1.2, t) * (1 - smooth(3.4, 5, t)) : smooth(0.4, 1.6, t); m.liq.opacity = 0.28 + 0.5 * milky; m.liq.color.set('#d9eef2').lerp(m.tmp.set('#ffffff'), milky)
    if (pile.current) { pile.current.scale.set(1 - 0.25 * e, Math.max(0.001, 1 - e), 1 - 0.25 * e); pile.current.visible = e < 0.99 }
    const on = dissolve && t > 0.8 ? 1 - smooth(4.4, 5.2, t) : 0, o = bub.current; if (o) { m.b.forEach((b, i) => { const q = (clock.elapsedTime * b.v + b.p) % 1; m.o.position.set(Math.cos(b.a) * b.d, 0.2 + q * Math.max(0.1, h - 0.15), Math.sin(b.a) * b.d); m.o.scale.setScalar(b.s * on * (0.6 + q * 0.7)); m.o.updateMatrix(); o.setMatrixAt(i, m.o.matrix) }); o.instanceMatrix.needsUpdate = true }
  })
  return <group position={at}>
    <mesh ref={pile} geometry={m.pile} position-y={0.07}><meshStandardMaterial color="#f5f6f2" roughness={0.95} /></mesh>
    <mesh ref={liq} material={m.liq} renderOrder={8}><cylinderGeometry args={[0.79, 0.77, 1, 48]} /></mesh>
    <instancedMesh ref={bub} args={[undefined, undefined, 34]} material={m.bm} frustumCulled={false} renderOrder={9}><sphereGeometry args={[1, 14, 10]} /></instancedMesh>
    <mesh geometry={m.g} material={m.glass} renderOrder={10} castShadow />
    <mesh position={[0, -0.23, 1.73]}><planeGeometry args={[1.5, 0.55]} /><meshStandardMaterial map={m.tag} roughness={0.6} /></mesh>
  </group>
}
export interface BaLook { drunk: boolean; fire: boolean; film: 'plain' | 'ba' | null; acid: Story }
/** 钡餐拍的是腹部：体模比拍胸片时高，射线对着胃；身体这里厚，亮度调开一些 */
const BB: V3 = [0.2, FY - 1.75, 0], BS: V3 = [2.6, FY + 1.25, 4.5], BW = 3.7, BR = -0.9, BT2 = 8.9, BY0 = -Math.PI / 2 + 0.34
export function Barium({ drunk, fire, film, acid }: BaLook) {
  const f = useSlide(drunk ? 1 : 0, 0.5), k = useSlide(fire ? 1 : 0, 4), x0 = X.bar
  const labels = [L(x0, 'st', [BB[0] - 0.9, BB[1] + 1.0, 1.9], f > 0.9 ? '胃里装满钡餐' : '胃', nm), L(x0, 'sc', [BS[0], BS[1] + BW / 2 + 0.35, BS[2]], film === 'ba' ? '胃的形状显出来了' : film ? '看不出胃在哪里' : '片子', { ...nm, className: 'scene-name -translate-y-full' }),
    ...(acid.now > 4.9 ? [L(x0, 'b1', [1.9 - 1.1 * Math.cos(BR), BT2 + 2.4, 5.2 + 1.1 * Math.sin(BR)], <><small className="max-lg:hidden">还是白的</small>不溶</>), L(x0, 'b2', [1.9 + 1.1 * Math.cos(BR), BT2 + 2.4, 5.2 - 1.1 * Math.sin(BR)], '溶了')] : [])]
  return <Room at="bar" labels={labels}>
    <group position={[x0, 0, 0]}>
      <XTube position={FOCUS} hang={14.4} on={fire ? 1 : 0} /><Beam x0={FOCUS[0] + 2.1} x1={PLATE} y={FY} a={[0.68, 0.68]} b={[SIZE / 2, SIZE / 2]} opacity={0.04 + 0.2 * k} />
      <Torso position={BB} yaw={BY0} look={{ organs: [], lungs: false, ribs: 0.2, dim: 0.15 }}><Stomach fill={f} /></Torso>
      <mesh position={[BB[0], (BB[1] - 0.95) / 2, 0]} castShadow receiveShadow><cylinderGeometry args={[1.05, 1.25, BB[1] - 0.95, 48]} /><meshPhysicalMaterial color="#c9d1cf" roughness={0.4} clearcoat={0.4} /></mesh><mesh position={[BB[0], BB[1] - 1.15, 0]} castShadow><cylinderGeometry args={[1.9, 1.9, 0.22, 56]} /><meshStandardMaterial color="#55636a" roughness={0.4} metalness={0.5} /></mesh>
      <Detector position={[PLATE, FY, 0]} column={19} size={SIZE} /><BaFilm film={film} /><Pole x={BS[0] + 0.6} z={BS[2] - 0.7} h={FY} />
      <group position={[1.9, 0, 5.2]} rotation-y={BR}><Table x={0} w={4.4} d={3.0} z={0} top={BT2} color="#e3e7e4" />
        <Beaker at={[-1.1, BT2, 0]} name="硫酸钡" dissolve={false} acid={acid} /><Beaker at={[1.1, BT2, 0]} name="碳酸钡" dissolve acid={acid} /></group>
    </group>
  </Room>
}
function BaFilm({ film }: { film: BaLook['film'] }) {
  const f = useFilm(), idle = useScout('腹部', 11); f.shoot(shotOf('pa', 8, { at: BB, yaw: BY0, ball: null, win: [10.5, 2.6], ...(film ? { barium: film === 'ba' } : { scout: true, size: 11 }) }), false)
  return <Monitor w={BW} h={BW} mat={f.mat} position={BS} rotation={BR}>{!film && <mesh position-z={0.012}><planeGeometry args={[BW, BW]} /><meshBasicMaterial map={idle} transparent toneMapped={false} /></mesh>}</Monitor>
}

// ---------- 一对反向的光子 ----------
const CY = 10.2, RI = 4.55, ND = 48, HOT: V3 = [-0.85, 0.6, 0], CNT = 200
interface Ln { a: number; b: number; p: V3 }
const hitOf = (p: V3, th: number) => { const c = Math.cos(th), s = Math.sin(th), b = p[0] * c + p[1] * s, q = Math.sqrt(b * b - (p[0] ** 2 + p[1] ** 2 - RI * RI)); return -b + q }
export interface PetLook { one: Story; n: number }
const LINES = (() => { const r = rng(17); return Array.from({ length: CNT }, (_, i): Ln & { th: number } => { const bg = i && r() < 0.2, a = r() * 6.28, d = bg ? Math.sqrt(r()) * 2.2 : Math.sqrt(r()) * 0.34, p: V3 = bg ? [Math.cos(a) * d, Math.sin(a) * d, 0] : [HOT[0] + Math.cos(a) * d, HOT[1] + Math.sin(a) * d, 0], th = i ? r() * Math.PI : 0.55; return { p, th, a: hitOf(p, th), b: hitOf(p, th + Math.PI) } }) })()
function PetIn({ one, n }: PetLook) {
  const k = useMemo(() => {
    const lines = LINES
    const ring = new THREE.Shape(); ring.absarc(0, 0, 8.1, 0, Math.PI * 2); const h = new THREE.Path(); h.absarc(0, 0, RI + 1.5, 0, Math.PI * 2, true); ring.holes.push(h)
    const back = new THREE.Shape(); back.absarc(0, 0, 7.9, 0, Math.PI * 2); const h2 = new THREE.Path(); h2.absarc(0, 0, RI - 0.25, 0, Math.PI * 2, true); back.holes.push(h2)
    const slice = canvasTex(640, 640, g => {
      g.clearRect(0, 0, 640, 640); g.translate(320, 320); const el = (a: number, b: number, c: string) => { g.beginPath(); g.ellipse(0, 0, a, b, 0, 0, 7); g.fillStyle = c; g.fill() }
      el(236, 288, '#c99a7c'); el(224, 276, '#efe6d0'); el(200, 252, '#8fb4c0'); el(192, 244, '#b98f8b')
      const q = rng(5); g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283, r = 0.96, l = 0.16 + q() * 0.16, b = a + (q() - 0.5) * 0.24; g.strokeStyle = '#7c5553'; g.lineWidth = 6; g.beginPath(); g.moveTo(Math.cos(a) * 192 * r, Math.sin(a) * 244 * r); g.quadraticCurveTo(Math.cos(a) * 192 * (r - l * 0.5), Math.sin(a) * 244 * (r - l * 0.5), Math.cos(b) * 192 * (r - l), Math.sin(b) * 244 * (r - l)); g.stroke() }
      g.strokeStyle = '#6d4a49'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, -240); g.lineTo(0, 240); g.stroke(); g.fillStyle = '#7fa9b8'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 34, -30, 17, 66, s * 0.3, 0, 7); g.fill(); g.beginPath(); g.ellipse(s * 42, 72, 13, 40, -s * 0.5, 0, 7); g.fill() }
    })
    return { lines, slice, shell: new THREE.ExtrudeGeometry(ring, { depth: 3.2, bevelEnabled: true, bevelSize: 0.28, bevelThickness: 0.28, bevelSegments: 5, curveSegments: 96 }).translate(0, 0, -2.9), back: new THREE.ExtrudeGeometry(back, { depth: 0.2, bevelEnabled: false, curveSegments: 96 }).translate(0, 0, -2.6), paint: shellPaint('#eceeea'), line: beamMat('#ffd866', 0.12), strong: beamMat('#ffe9a0', 0.95), cry: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.12, clearcoat: 1 }), glass: clearGlass(0.1, 0.55, '#cfe6ea'), water: new THREE.MeshPhysicalMaterial({ color: '#6fb7cf', transparent: true, opacity: 0.3, roughness: 0.08, depthWrite: false }) }
  }, [])
  const cry = useRef<THREE.InstancedMesh>(null), L3 = useRef<THREE.InstancedMesh>(null), ph = useRef<THREE.Group>(null), ep = useRef<THREE.Group>(null), o = useMemo(() => new THREE.Object3D(), []), c = useMemo(() => new THREE.Color(), [])
  const near = (th: number, p: V3, l: number) => { const a = Math.atan2(p[1] + Math.sin(th) * l, p[0] + Math.cos(th) * l); return ((Math.round(a / (2 * Math.PI) * ND) % ND) + ND) % ND }
  useFrame(() => {
    const t = one.ref.current, f = k.lines[0], fly = smooth(0, 1, (t - 2.0) / 1.3), hit = t > 3.25 && n <= 1
    if (cry.current) {
      const lit = new Set<number>(); if (hit) { lit.add(near(f.th, f.p, f.a)); lit.add(near(f.th + Math.PI, f.p, f.b)) } if (n > 1 && n < CNT) for (let i = Math.max(0, n - 4); i < n; i++) { const q = k.lines[i]; lit.add(near(q.th, q.p, q.a)); lit.add(near(q.th + Math.PI, q.p, q.b)) }
      for (let i = 0; i < ND; i++) { const a = i / ND * Math.PI * 2; o.position.set(Math.cos(a) * (RI + 0.62), Math.sin(a) * (RI + 0.62), 0); o.rotation.set(0, 0, a); o.scale.set(1, 1, 1); o.updateMatrix(); cry.current.setMatrixAt(i, o.matrix); cry.current.setColorAt(i, lit.has(i) ? c.setRGB(3.2, 2.3, 0.5) : c.setRGB(0.33, 0.62, 0.66)) }
      cry.current.instanceMatrix.needsUpdate = true; if (cry.current.instanceColor) cry.current.instanceColor.needsUpdate = true
    }
    if (L3.current) { for (let i = 0; i < CNT; i++) { const q = k.lines[i], l = q.a + q.b, m = (q.a - q.b) / 2; o.position.set(q.p[0] + Math.cos(q.th) * m, q.p[1] + Math.sin(q.th) * m, 0.05 + i * 0.0008); o.rotation.set(0, 0, q.th); o.scale.set(i < n && (i || n > 1 || hit) ? l : 0, 0.05, 1); o.updateMatrix(); L3.current.setMatrixAt(i, o.matrix) } L3.current.instanceMatrix.needsUpdate = true; k.line.opacity = n > 1 ? 0.13 : 0.75 }
    if (ph.current) ph.current.children.forEach((m, i) => { const l = (i ? f.b : f.a) * fly, th = f.th + i * Math.PI; m.visible = fly > 0 && fly < 1 && n <= 1; m.position.set(f.p[0] + Math.cos(th) * l, f.p[1] + Math.sin(th) * l, 0.3); m.rotation.z = th })
    if (ep.current) { const [p, e, fl] = ep.current.children, w = smooth(0.2, 1.8, t); p.visible = e.visible = t > 0.05 && t < 2 && n <= 1; p.position.set(f.p[0] + lerp(-0.9, 0, w) + 0.14 * Math.sin(w * 14) * (1 - w), f.p[1] + lerp(-0.7, 0, w) + 0.14 * Math.cos(w * 11) * (1 - w), 0.35); e.position.set(f.p[0] + lerp(1.0, 0, w), f.p[1] + lerp(0.55, 0, w), 0.35); fl.visible = t > 1.95 && t < 2.6 && n <= 1; fl.position.set(f.p[0], f.p[1], 0.34); fl.scale.setScalar(0.4 + (t - 1.95) * 2.2) }
  })
  return <group>
    <group position={[X.xb, CY, 0]}>
      <mesh geometry={k.shell} material={k.paint} castShadow receiveShadow /><mesh geometry={k.back}><meshStandardMaterial color="#27343b" roughness={0.6} metalness={0.3} /></mesh>
      <instancedMesh ref={cry} args={[undefined, undefined, ND]} material={k.cry} castShadow><boxGeometry args={[0.95, 0.5, 1.1]} /></instancedMesh>
      <mesh position-z={-0.6} rotation-x={Math.PI / 2} material={k.water} renderOrder={4}><cylinderGeometry args={[2.55, 2.55, 0.9, 72]} /></mesh><mesh position-z={-0.6} rotation-x={Math.PI / 2} material={k.glass} renderOrder={5}><cylinderGeometry args={[2.72, 2.72, 1.1, 72]} /></mesh>
      <mesh position-z={-0.1} renderOrder={6}><planeGeometry args={[5.5, 5.5]} /><meshStandardMaterial map={k.slice} transparent roughness={0.5} color="#b9c4c6" /></mesh><mesh position-z={-2.2}><circleGeometry args={[RI, 64]} /><meshStandardMaterial color="#101a20" roughness={0.9} /></mesh>
      <instancedMesh ref={L3} args={[undefined, undefined, CNT]} material={k.line} frustumCulled={false} renderOrder={12}><planeGeometry args={[1, 1]} /></instancedMesh>
      <group ref={ph}>{[0, 1].map(i => <mesh key={i} material={k.strong} renderOrder={14}><planeGeometry args={[0.95, 0.12]} /></mesh>)}</group>
      <group ref={ep}><mesh><sphereGeometry args={[0.17, 24, 16]} /><primitive object={glowMat('#ff6a5a', 1.3)} attach="material" /></mesh><mesh><sphereGeometry args={[0.17, 24, 16]} /><primitive object={glowMat('#5aa8ff', 1.3)} attach="material" /></mesh><mesh><circleGeometry args={[0.6, 32]} /><primitive object={beamMat('#fff2b0', 0.7)} attach="material" /></mesh></group>
    </group>
    <group position={[X.xb, 0, 0]}><RoundedBox args={[13, 2.6, 5]} radius={0.4} position={[0, 1.3, -1.6]} castShadow receiveShadow><meshStandardMaterial color="#56646b" roughness={0.5} /></RoundedBox></group>
  </group>
}
export function Pet(p: PetLook) {
  const { one, n } = p, x0 = X.xb
  const t = one.now, labels = [L(x0, 'r', [0, CY + 5.75, 1], '一圈探测器', nm), L(x0, 'p', [0, CY - 3.15, 0.9], '头部模型的一层', nm), ...(t > 0.2 && t < 1.7 && n <= 1 ? [L(x0, 'e', [HOT[0] - 1.6, CY + HOT[1] - 0.75, 0.5], '正电子'), L(x0, 'e2', [HOT[0] + 1.55, CY + HOT[1] + 0.95, 0.5], '电子')] : []), ...(t > 3.2 && n <= 1 ? [L(x0, 'g1', [LINES[0].p[0] + Math.cos(0.55) * 2.9, CY + LINES[0].p[1] + Math.sin(0.55) * 2.9 + 0.75, 0.4], '0.511 MeV'), L(x0, 'g2', [LINES[0].p[0] - Math.cos(0.55) * 2.6, CY + LINES[0].p[1] - Math.sin(0.55) * 2.6 - 0.75, 0.4], '0.511 MeV')] : []), ...(n >= CNT ? [L(x0, 'h', [HOT[0] - 0.2, CY + HOT[1] + 1.1, 0.5], '示踪剂聚在这里')] : [])]
  return <Room at="xb" labels={labels}><PetIn {...p} /></Room>
}

// ---------- 磁共振 ----------
const MY = 8.2
export interface MrLook { field: boolean; rf: Story; key1: Story }
function MriIn({ field, rf, key1 }: MrLook) {
  const f = useSlide(field ? 1 : 0, 0.6), ref = useRef<THREE.Group>(null), kg = useRef<THREE.Group>(null), wv = useRef<THREE.Group>(null)
  const k = useMemo(() => {
    const prof: RY[] = [[2.75, -5], [2.95, -5.35], [3.6, -5.6], [4.9, -5.55], [5.45, -5.2], [5.6, -4.6], [5.6, 4.6], [5.45, 5.2], [4.9, 5.55], [3.6, 5.6], [2.95, 5.35], [2.75, 5]]
    const r = rng(21), spins = Array.from({ length: 24 }, (_, i) => ({ p: [(i % 6 - 2.5) * 0.92, (1.5 - Math.floor(i / 6)) * 0.92, 0] as V3, a: r() * 6.28, b: (r() - 0.5) * 1.6, w: r() * 6 }))
    const key = new THREE.Shape(); key.absarc(0, 0, 0.42, 0, Math.PI * 2); const hole = new THREE.Path(); hole.absarc(0, 0.14, 0.15, 0, Math.PI * 2, true); key.holes.push(hole)
    const blade = new THREE.Shape(); blade.moveTo(-0.13, -0.36); blade.lineTo(0.13, -0.36); blade.lineTo(0.13, -1.5); blade.lineTo(0, -1.66); blade.lineTo(-0.13, -1.5); for (const [y, d] of [[-1.35, 0.1], [-1.2, 0], [-1.05, 0.12], [-0.9, 0.02], [-0.75, 0.1], [-0.6, 0]]) blade.lineTo(-0.13 + d, y)
    const ex = (s: THREE.Shape) => new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3 }).translate(0, 0, -0.035)
    const no = canvasTex(400, 480, g => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 400, 480); g.strokeStyle = '#d0262c'; g.lineWidth = 30; g.beginPath(); g.arc(200, 190, 140, 0, 7); g.moveTo(102, 92); g.lineTo(298, 288); g.stroke(); g.strokeStyle = '#1b2327'; g.lineWidth = 16; g.beginPath(); g.arc(172, 168, 30, 0, 7); g.moveTo(194, 190); g.lineTo(262, 256); g.moveTo(240, 234); g.lineTo(256, 216); g.stroke(); txt(g, '禁止带入铁质物品', 200, 416, 46, '#1b2327', 'center', 700) })
    return { mag: lathe(prof.concat([[2.75, -5]]) as RY[], { segs: 96 }).rotateZ(-Math.PI / 2), spins, key: ex(key), blade: ex(blade), no, paint: shellPaint('#f0f2ef', 0.3), arrow: new THREE.MeshStandardMaterial({ color: '#ffd45e', roughness: 0.4, emissive: '#6a4a00' }), ball: new THREE.MeshPhysicalMaterial({ color: '#d7f0f5', roughness: 0.2, clearcoat: 1 }), win: new THREE.MeshPhysicalMaterial({ color: '#0f2a35', transparent: true, opacity: 0.86, roughness: 0.3, depthWrite: false }), waves: Array.from({ length: 8 }, (_, i) => beamMat(i < 4 ? '#8ff4ff' : '#ffd34d', 0)) }
  }, [])
  const KEY0: V3 = [8.1, 13.6, 3.4], ROPE = 4.6
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, q = rf.ref.current, tip = smooth(0.4, 1.2, q) * (1 - smooth(1.6, 3.6, q))
    if (ref.current) ref.current.children.forEach((c, i) => { const s = k.spins[i], free = 1 - f, w = 0.12 * Math.sin(t * 2 + s.w); c.rotation.set(0, s.b * free, s.a * free + (w + tip * 1.45) * f + free * 0.25 * Math.sin(t * 0.9 + s.w)) })
    if (wv.current) wv.current.children.forEach((c, i) => { const out = i >= 4, j = i % 4, a = out ? (q - 1.7) / 1.8 : q / 1.1, u = (a * 1.6 - j * 0.16), on = u > 0 && u < 1 && q > 0.01; k.waves[i].opacity = on ? 0.85 * Math.sin(u * Math.PI) : 0; c.position.x = out ? lerp(3.1, 5.2, u) : lerp(5.2, 3.1, u) })
    if (kg.current) { const a = smooth(0, 1.6, key1.ref.current) * f, w = (1 - a) * 0.05 * Math.sin(t * 1.4) + a * 0.02 * Math.sin(t * 23); kg.current.rotation.z = -(a * 1.12) + w; kg.current.rotation.y = a * 0.12 }
  })
  return <group>
    <group position={[X.xc, 0, 0]}>
      <group position={[-3.4, MY, -2.6]}>
        <mesh geometry={k.mag} material={k.paint} castShadow receiveShadow />
        {[-3.4, 3.4].map(x => <mesh key={x} position-x={x} rotation-y={Math.PI / 2}><torusGeometry args={[5.6, 0.07, 10, 120]} /><meshStandardMaterial color="#35a8b8" emissive="#1c7f8e" emissiveIntensity={0.4 + f} /></mesh>)}
        <mesh rotation-z={Math.PI / 2} position-x={-0.1}><cylinderGeometry args={[2.74, 2.74, 10, 72, 1, true]} /><meshStandardMaterial color="#cfd8d8" side={THREE.BackSide} roughness={0.5} emissive="#4d6a70" emissiveIntensity={0.5} /></mesh>
        <RoundedBox args={[9.6, 3.2, 8]} radius={0.5} position-y={-6.6} castShadow receiveShadow><meshStandardMaterial color="#8d9a9f" roughness={0.5} /></RoundedBox>
      </group>
      <Bed position={[4.4, 0, -2.6]} l={10.5} w={3.6} top={MY - 1.6} color="#2d6478" />
      <group position={[4.2, 0, -2.6]} scale={0.56}><Lying position={[0, (MY - 1.6) / 0.56 + 1.15, 0]} look={{ organs: ['brain', 'heart', 'liver'] }} /></group>
      {/* 放大看：水里的氢核 */}
      <group position={[-1.1, MY + 0.2, 6.2]}>
        <RoundedBox args={[6.5, 4.5, 0.12]} radius={0.3} material={k.win} renderOrder={5} /><RoundedBox args={[6.7, 4.7, 0.06]} radius={0.3} position-z={-0.1}><meshStandardMaterial color="#7fe3d4" emissive="#2d8d80" /></RoundedBox>
        <group ref={ref} position-z={0.35}>{k.spins.map((s, i) => <group key={i} position={s.p}><mesh material={k.ball}><sphereGeometry args={[0.2, 24, 16]} /></mesh><mesh rotation-z={-Math.PI / 2} material={k.arrow}><cylinderGeometry args={[0.045, 0.045, 0.62, 12]} /></mesh><mesh position-x={0.38} rotation-z={-Math.PI / 2} material={k.arrow}><coneGeometry args={[0.12, 0.24, 18]} /></mesh></group>)}</group>
        <group ref={wv}>{k.waves.map((m, i) => <mesh key={i} material={m} position-z={0.4} renderOrder={15}><ringGeometry args={[1.5, 1.58, 40, 1, i < 4 ? Math.PI - 0.7 : -0.7, 1.4]} /></mesh>)}</group>
      </group>
      {f > 0.02 && <group position={[-1.1, MY + 2.95, 6.2]}><mesh rotation-z={-Math.PI / 2}><cylinderGeometry args={[0.07, 0.07, 3.4 * f, 14]} /><meshBasicMaterial color="#ff8a5c" toneMapped={false} /></mesh><mesh position-x={1.7 * f + 0.2} rotation-z={-Math.PI / 2}><coneGeometry args={[0.2, 0.45, 18]} /><meshBasicMaterial color="#ff8a5c" toneMapped={false} /></mesh></group>}
      {/* 门口：黄线、牌子、拴着的钥匙 */}
      <mesh rotation-x={-Math.PI / 2} position={[6.6, 0.03, 3]}><planeGeometry args={[0.35, 14]} /><meshStandardMaterial color="#f2c230" roughness={0.6} /></mesh>
      <group position={[9.6, 0, 2.2]}><mesh position-y={7.2} castShadow><cylinderGeometry args={[0.14, 0.14, 14.4, 18]} /><meshStandardMaterial color="#c9a26b" roughness={0.6} /></mesh><mesh position-y={0.15}><cylinderGeometry args={[1.1, 1.2, 0.3, 36]} /><meshStandardMaterial color="#8c6a42" roughness={0.6} /></mesh></group>
      <Rod from={[9.6, KEY0[1], 2.2]} to={[KEY0[0], KEY0[1], KEY0[2]]} r={0.11}><meshStandardMaterial color="#c9a26b" roughness={0.6} /></Rod>
      <mesh position={[9.6, 4.6, 2.5]} rotation-y={0.2}><boxGeometry args={[2.1, 2.5, 0.1]} /><meshStandardMaterial map={k.no} roughness={0.6} /></mesh>
      <group position={KEY0}><group ref={kg}><mesh position-y={-ROPE / 2}><cylinderGeometry args={[0.03, 0.03, ROPE, 8]} /><meshStandardMaterial color="#e9e2d0" roughness={0.9} /></mesh><group position-y={-ROPE - 0.3} scale={1.15}><mesh geometry={k.key} castShadow><Metal kind="steel" rough={0.35} /></mesh><mesh geometry={k.blade} castShadow><Metal kind="steel" rough={0.35} /></mesh></group></group></group>
    </group>
  </group>
}
export function Mri(p: MrLook) {
  const { field, rf, key1 } = p, x0 = X.xc
  const pulled = key1.now > 1.5 && field, labels = [L(x0, 'm', [-3.4, MY + 5.5, 3.0], '磁共振机', nm), L(x0, 'h', [-1.1, MY - 2.55, 6.7], field ? (rf.now > 0.4 && rf.now < 3.4 ? '氢核被“拨”偏，再转回来' : '氢核顺着磁场排齐') : '氢核：朝哪边的都有'), L(x0, 'k', pulled ? [4.0, 10.1, 3.4] : [8.1, 7.1, 3.4], pulled ? '被吸过去了' : '铁钥匙（拴着绳子）'), ...(rf.now > 0.05 && rf.now < 3.6 ? [L(x0, 'w', [3.4, MY + 2.6, 6.7], rf.now < 1.5 ? '无线电波进去' : '发回信号')] : [])]
  return <Room at="xc" labels={labels}><MriIn {...p} /></Room>
}
