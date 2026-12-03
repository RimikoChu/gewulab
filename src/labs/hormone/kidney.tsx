// 放大的肾单位（肾小球、肾小囊、弯弯曲曲的肾小管）和一段剖开的集合管，旁边贴着毛细血管；以及放大的下丘脑—垂体：神经细胞的细胞体在下丘脑，轴突一直伸到垂体后叶。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Flow, taper } from './flow'
import { clamp, rng, type V3 } from './kit'
import { gel, wet } from './mats'
import { curveOf, ellipsoid, noise, segDist, sminAll } from './sdf'

export const KC = { water: '#4db5ff', adh: '#ff7cc8', ald: '#b7f06a', na: '#eaff8a', urine: '#f2cf55' }
const CX = 4.0, Y0 = 3.85, Y1 = 10.4, R = 1.05, NC = 7, CH = (Y1 - Y0) / NC
// ---------- 肾单位 ----------
const TUB: V3[] = [[1.1, 12.0, 0.2], [1.75, 11.6, 0.6], [1.5, 10.9, 0.9], [0.7, 10.8, 0.7], [0.5, 11.3, 0.2], [0.9, 10.2, 0.3], [0.35, 9.5, 0.4], [0.05, 8.2, 0.3], [0.05, 5.6, 0.3], [0.3, 4.5, 0.3], [0.8, 4.2, 0.3], [1.25, 4.6, 0.3], [1.35, 6.0, 0.3], [1.35, 8.6, 0.3], [1.75, 10.1, 0.4], [2.5, 10.8, 0.7], [2.9, 11.6, 0.5], [2.3, 12.3, 0.3], [3.0, 12.9, 0.3], [3.8, 12.6, 0.3], [CX, 11.6, 0.2], [CX, 10.5, 0.1]]
const GLO: V3 = [0.4, 12.5, 0]
const CAPL: V3[] = [[-2.2, 9.1, 0.4], [-1.2, 8.7, 0.8], [0.8, 9.0, 1.3], [2.1, 9.7, 0.9], [2.42, 8.6, 0.5], [2.3, 7.2, 0.6], [2.45, 5.8, 0.5], [2.3, 4.4, 0.6], [2.2, 3.4, 0.5], [1.5, 2.7, 0.3], [0.2, 2.4, 0.2]]
const CAPR: V3[] = [[6.6, 12.2, -0.4], [6.0, 11.0, 0.1], [5.65, 9.6, 0.5], [5.75, 8.2, 0.6], [5.6, 6.6, 0.5], [5.72, 5.0, 0.6], [5.6, 4.0, 0.5], [6.0, 3.1, 0.2], [6.8, 2.5, 0]]
/** open：水通道开多少（0–1）；urine：尿流多少（mL/min）；na：醛固酮让它多收回钠（0–1）；adh：抗利尿激素相对值 */
export function Nephron({ open, urine, na, adh, dark }: { open: number; urine: number; na: number; adh: number; dark: number }) {
  const g = useMemo(() => {
    const r = rng(5), glom: THREE.BufferGeometry[] = []
    for (let k = 0; k < 7; k++) { const a = k * 0.9, pts: V3[] = []; for (let i = 0; i <= 9; i++) { const t = i / 9 * Math.PI * 2, q = 0.35 + r() * 0.16; pts.push([Math.cos(t) * q * Math.cos(a) + Math.cos(a) * 0.12, Math.sin(t) * q * 1.25, Math.cos(t) * q * Math.sin(a) + Math.sin(a) * 0.12]) } glom.push(new THREE.TubeGeometry(curveOf(pts), 60, 0.12, 10)) }
    const cap = new THREE.SphereGeometry(0.92, 48, 32, 0, Math.PI, 0, Math.PI); cap.rotateY(Math.PI)      // 肾小囊：朝镜头的一半去掉
    const cap2 = new THREE.SphereGeometry(0.8, 48, 32, 0, Math.PI, 0, Math.PI); cap2.rotateY(Math.PI)
    return { glom: mergeGeometries(glom), cap, cap2, rim: new THREE.RingGeometry(0.8, 0.92, 48), aff: mergeGeometries([new THREE.TubeGeometry(curveOf([[-1.6, 13.6, -0.5], [-0.6, 13.5, -0.2], [0.1, 12.95, 0]]), 30, 0.17, 12), new THREE.TubeGeometry(curveOf([[0.6, 12.95, 0], [1.1, 13.6, -0.2], [1.9, 13.9, -0.5]]), 30, 0.13, 12)]), tub: taper(curveOf(TUB, 0.5), t => t > 0.36 && t < 0.62 ? 0.21 : 0.33, 320, 18), capl: taper(curveOf(CAPL), () => 0.33, 120, 18), capr: taper(curveOf(CAPR), () => 0.33, 120, 18),
      back: new THREE.CylinderGeometry(R + 0.1, R + 0.1, Y1 - Y0, 48, 1, true, Math.PI / 2, Math.PI), port: new THREE.TorusGeometry(0.12, 0.05, 10, 22) }
  }, [])
  const m = useMemo(() => ({ glom: wet('#d83038', { emissive: new THREE.Color('#7a0a10'), emissiveIntensity: 0.3 }), cap: wet('#f0c9a4', { side: THREE.DoubleSide }), art: wet('#d83038'), tub: wet('#eec294'), v: gel('#e0474b', 0.45), cell: wet('#f0b98e', { sheenColor: new THREE.Color('#ffe2c4') }), back: wet('#d99a72', { side: THREE.DoubleSide }), nuc: wet('#7d4a8a'), port: new THREE.MeshPhysicalMaterial({ color: '#3fa2ff', emissive: new THREE.Color('#2a8cff'), emissiveIntensity: 0.7, roughness: 0.3, clearcoat: 0.6 }), ur: gel(KC.urine, 0.35) }), [])
  const ports = useRef<(THREE.Group | null)[]>([]), cur = useRef(open)
  useFrame((_, dt) => {
    cur.current += (open - cur.current) * (1 - Math.exp(-Math.min(dt, 0.05) / 0.5))
    ports.current.forEach((p, i) => { if (!p) return; const rank = ((i * 7) % (NC * 4) + 0.5) / (NC * 4), k = clamp((cur.current - rank) * 8 + 0.5); p.scale.setScalar(0.3 + 0.7 * k); p.position.x = (i < NC * 2 ? -1 : 1) * (R + 0.02 + 0.3 * (1 - k)); p.visible = k > 0.02 })
    m.ur.color.set('#f7e9a6').lerp(DARK, dark); m.ur.opacity = 0.3 + 0.35 * dark
  })
  const cross = useMemo(() => Array.from({ length: NC }, (_, i) => { const y = Y0 + CH * (i + 0.5); return { y, l: [[CX - 0.5, y + 0.16, 0.5], [CX - R, y + 0.1, 0.62], [CX - R - 0.45, y + 0.05, 0.7], [2.35, y - 0.1, 0.75]] as V3[], r: [[CX + 0.5, y + 0.1, 0.5], [CX + R, y + 0.1, 0.62], [CX + R + 0.4, y + 0.05, 0.7], [5.68, y - 0.1, 0.75]] as V3[] } }), [])
  return <group>
    <group position={GLO}><mesh geometry={g.cap} material={m.cap} castShadow /><mesh geometry={g.cap2} material={m.cap} /><mesh geometry={g.rim} material={m.cap} /><mesh geometry={g.glom} material={m.glom} castShadow /></group>
    <mesh geometry={g.aff} material={m.art} castShadow /><mesh geometry={g.tub} material={m.tub} castShadow receiveShadow />
    <mesh geometry={g.capl} material={m.v} renderOrder={6} /><mesh geometry={g.capr} material={m.v} renderOrder={6} />
    {/* 集合管：两侧管壁的细胞切开看得见，后面半圈管壁 */}
    <mesh geometry={g.back} material={m.back} position={[CX, (Y0 + Y1) / 2, 0]} receiveShadow />
    {[-1, 1].map(s => Array.from({ length: NC }, (_, i) => <group key={`${s}${i}`} position={[CX + s * (R + 0.4), Y0 + CH * (i + 0.5), 0.1]}>
      <RoundedBox args={[0.72, CH - 0.06, 0.95]} radius={0.17} smoothness={4} material={m.cell} castShadow receiveShadow />
      <mesh position={[s * 0.12, -0.12, 0.42]} scale={[0.17, 0.2, 0.12]} material={m.nuc}><sphereGeometry args={[1, 16, 12]} /></mesh>
    </group>))}
    <group position={[CX, 0, 0.45]}>{[-1, 1].map((s, j) => Array.from({ length: NC * 2 }, (_, i) => { const n = j * NC * 2 + i; return <group key={n} ref={e => { ports.current[n] = e }} position={[s * R, Y0 + CH * (i * 0.5 + 0.25), i % 2 ? 0.18 : 0.1]}><mesh geometry={g.port} material={m.port} rotation-y={Math.PI / 2} scale={1.25} /><mesh position-x={s * 0.22} rotation-z={Math.PI / 2} material={m.port}><cylinderGeometry args={[0.07, 0.07, 0.36, 12]} /></mesh></group> }))}</group>
    <mesh position={[CX, (Y0 + Y1) / 2, 0]} material={m.ur} renderOrder={5}><cylinderGeometry args={[R - 0.14, R - 0.14, Y1 - Y0 - 0.05, 40]} /></mesh>
    {/* 水：顺着管子往下走，开着的通道把它们送进两侧的毛细血管 */}
    <Flow path={TUB} n={110} speed={0.035} size={0.07} color={KC.water} spread={0.14} seed={3} />
    <Flow path={[[CX, Y1 + 0.4, 0.5], [CX, 8, 0.6], [CX, 5, 0.6], [CX, Y0 - 0.4, 0.4]]} n={120} density={0.12 + 0.88 * clamp(urine / 5)} speed={0.16} size={0.095} color={KC.water} spread={0.62} seed={4} />
    <Flow path={[[CX, Y1 + 0.4, 0.5], [CX, 8.6, 0.6], [CX, 6.4, 0.6]]} n={50} density={0.85} speed={0.2} size={0.095} color={KC.water} spread={0.62} seed={5} />
    {cross.map((c, i) => <group key={i}><Flow path={c.l} n={10} density={open * 1.05 - 0.04} speed={0.32} size={0.085} color={KC.water} spread={0.14} seed={i + 40} /><Flow path={c.r} n={10} density={open * 1.05 - 0.04} speed={0.32} size={0.085} color={KC.water} spread={0.14} seed={i + 60} />{na > 0 && i % 2 === 0 && <Flow path={c.l} n={6} density={na} speed={0.22} size={0.12} color={KC.na} spread={0.2} seed={i + 80} />}</group>)}
    <Flow path={CAPL} n={60} density={adh / 260} speed={0.07} size={0.085} color={KC.adh} spread={0.18} seed={7} />
    <Flow path={CAPR} n={60} density={adh / 260} speed={0.07} size={0.085} color={KC.adh} spread={0.18} seed={8} />
    <Flow path={CAPL} n={60} density={0.3 + 0.7 * open} speed={0.06} size={0.07} color={KC.water} spread={0.2} seed={9} band={[0.35, 1]} />
    <Flow path={CAPR} n={60} density={0.3 + 0.7 * open} speed={0.06} size={0.07} color={KC.water} spread={0.2} seed={10} band={[0.2, 1]} />
    {na > 0 && <Flow path={CAPR} n={40} density={na} speed={0.06} size={0.1} color={KC.ald} spread={0.2} seed={11} />}
  </group>
}
const DARK = new THREE.Color('#d99a1c')

// ---------- 下丘脑—垂体（放大） ----------
/** 原点在垂体后叶中心；下丘脑在上面 3.2 处。lit：哪一个亮 0 下丘脑 1 垂体 */
const SOMA: V3[] = [[-0.75, 3.35, 0.75], [0.1, 3.75, 0.85], [0.75, 3.15, 0.8]]
const AXON: V3[][] = SOMA.map((s, i) => [s, [s[0] * 0.5, 2.5, 0.55], [(i - 1) * 0.12, 1.6, 0.42], [(i - 1) * 0.2, 0.75, 0.5], [(i - 1) * 0.42 + 0.1, 0.0, 0.72]])
const OUT: V3[] = [[0.9, 1.0, 0.5], [0.95, 0.2, 0.75], [0.5, -0.5, 0.85], [-0.3, -0.75, 0.6], [-0.6, -1.3, 0.5], [-1.1, -2.0, 0.4]]
const lump = (f: (x: number, y: number, z: number) => number, b: number) => { const s = new THREE.IcosahedronGeometry(1, 12), p = s.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let lo = 0, hi = b; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (f(v.x * m, v.y * m, v.z * m) < 0) lo = m; else hi = m } const q = lo * (1 + 0.03 * noise(v.x * 4, v.y * 4, v.z * 4)); p.setXYZ(i, v.x * q, v.y * q, v.z * q) } s.deleteAttribute('normal'); s.computeVertexNormals(); return s }
export function HypoPit({ adh, sel, onPick }: { adh: number; sel: (0 | 1)[]; onPick?: (i: 0 | 1) => void }) {
  const g = useMemo(() => {
    const nerve: THREE.BufferGeometry[] = [], r = rng(12)
    SOMA.forEach((s, i) => { nerve.push(new THREE.SphereGeometry(0.22, 20, 14).scale(1, 1.15, 0.9).translate(...s), new THREE.TubeGeometry(curveOf(AXON[i]), 60, 0.05, 8), new THREE.SphereGeometry(0.11, 14, 10).translate(...AXON[i][4])); for (let k = 0; k < 5; k++) { const a = k * 1.25 + r(), e: V3 = [s[0] + Math.cos(a) * 0.5, s[1] + Math.abs(Math.sin(a)) * 0.42 + 0.05, s[2] + (r() - 0.5) * 0.2]; nerve.push(taper(curveOf([s, [(s[0] + e[0]) / 2 + 0.05, (s[1] + e[1]) / 2, s[2]], e]), t => 0.08 * (1 - t) + 0.015, 12, 7)) } })
    return { hypo: lump((x, y, z) => sminAll([ellipsoid(x, y, z, [0, 0.1, 0], [1.5, 0.95, 0.75]), ellipsoid(x, y, z, [0, -0.7, 0], [0.5, 0.7, 0.4])], 0.5), 3), stalk: taper(curveOf([[0, 2.6, 0], [0, 1.8, 0], [0, 0.7, 0]]), t => 0.42 - 0.16 * Math.sin(t * Math.PI), 30, 24), post: lump((x, y, z) => ellipsoid(x, y, z, [0, 0, 0], [0.82, 0.72, 0.6]), 2), ant: lump((x, y, z) => sminAll([ellipsoid(x, y, z, [0, 0, 0], [0.85, 0.82, 0.62]), segDist(x, y, z, [0, 0, 0], [0.25, 0.7, 0]) - 0.25], 0.3), 2), nerve: mergeGeometries(nerve.map(q => q.index ? q.toNonIndexed() : q)), cap: taper(curveOf(OUT), () => 0.17, 60, 14) }
  }, [])
  const m = useMemo(() => ({ h: gel('#b58cf2', 0.5, { emissive: new THREE.Color('#8f54ff'), emissiveIntensity: 0.1 }), p: gel('#67c0f2', 0.55, { emissive: new THREE.Color('#2aa4ff'), emissiveIntensity: 0.1 }), a: wet('#e0a6b4'), n: wet('#ffe9a8', { emissive: new THREE.Color('#ffc53d'), emissiveIntensity: 0.4 }), v: gel('#e0474b', 0.5) }), [])
  useFrame(({ clock }) => { const b = 0.55 + 0.2 * Math.sin(clock.elapsedTime * 4); m.h.emissiveIntensity = sel.includes(0) ? b : 0.12; m.p.emissiveIntensity = sel.includes(1) ? b : 0.12 })
  const ev = (i: 0 | 1) => onPick ? { onClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); onPick(i) } } : {}
  return <group>
    <mesh geometry={g.ant} material={m.a} position={[-1.15, 0.05, -0.15]} castShadow />
    <mesh geometry={g.nerve} material={m.n} />
    <mesh geometry={g.cap} material={m.v} renderOrder={5} />
    <mesh geometry={g.hypo} material={m.h} position={[0, 3.2, 0]} renderOrder={6} {...ev(0)} /><mesh geometry={g.stalk} material={m.h} renderOrder={6} /><mesh geometry={g.post} material={m.p} renderOrder={6} {...ev(1)} />
    {AXON.map((p, i) => <Flow key={i} path={p} n={22} density={adh / 260} speed={0.16} size={0.075} color={KC.adh} spread={0.05} seed={i + 2} />)}
    <Flow path={OUT} n={40} density={adh / 260} speed={0.16} size={0.085} color={KC.adh} spread={0.09} seed={9} band={[0.2, 1]} />
  </group>
}
