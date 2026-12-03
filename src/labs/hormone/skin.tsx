// 放大的皮肤剖面：表皮、真皮、皮下脂肪，最下面一层骨骼肌；真皮里有动脉、静脉和一排毛细血管，一根汗腺、一根毛和立毛肌。第 6 课和拓展课用。
// 宽 10、高约 6.6、厚 3；朝镜头的剖面在 z = 1.5，皮肤表面在 y ≈ 5。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Flow, swelling, taper } from './flow'
import { rng, type V3 } from './kit'
import { wet } from './mats'
import { curveOf } from './sdf'

const top = (x: number) => 4.95 + 0.07 * Math.sin(x * 1.7 + 1) + 0.05 * Math.sin(x * 4.1)
const pap = (x: number) => 4.12 + 0.2 * Math.sin(x * 4.2)
const fat = (x: number) => 1.45 + 0.14 * Math.sin(x * 1.3 + 2)
const slab = (a: (x: number) => number, b: (x: number) => number, inset = 0) => {
  const s = new THREE.Shape(), W = 5 - inset; s.moveTo(-W, a(-W)); for (let i = 1; i <= 120; i++) { const x = -W + i / 120 * 2 * W; s.lineTo(x, a(x)) } for (let i = 120; i >= 0; i--) { const x = -W + i / 120 * 2 * W; s.lineTo(x, b(x)) } s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: 3 - inset, bevelEnabled: false }); g.translate(0, 0, -1.5); return g
}
const ART: V3[] = [[-5.0, 2.05, 1.5], [-2.5, 2.0, 1.52], [0, 2.1, 1.5], [2.0, 2.0, 1.52], [5.0, 2.1, 1.5]]
const VEN: V3[] = [[5.0, 2.75, 1.48], [2.5, 2.65, 1.5], [0, 2.75, 1.48], [-2.5, 2.66, 1.5], [-5, 2.75, 1.48]]
const LOOPS = [-4.1, -3.1, -0.9, 0.1, 1.1, 2.1, 3.9]
/** swell：血管变粗变细（−1 到 1）；sweat：出汗多少（0–1）；cold：竖毛、战栗；extra 放在剖面前面的东西 */
export function Skin({ swell, sweat, cold, shiver, children }: { swell: number; sweat: number; cold: boolean; shiver: boolean; children?: ReactNode }) {
  const g = useMemo(() => {
    const r = rng(8), lob: THREE.BufferGeometry[] = [], fib: THREE.BufferGeometry[] = []
    for (let i = 0; i < 46; i++) { const x = -4.7 + (i % 16) * 0.625 + r() * 0.15, y = 0.25 + Math.floor(i / 16) * 0.42 + r() * 0.08; if (y < fat(x) - 0.1) lob.push(new THREE.SphereGeometry(0.33, 16, 12).scale(1, 0.78, 0.5).translate(x, y, 1.45)) }
    for (let i = 0; i < 7; i++) fib.push(new THREE.CapsuleGeometry(0.125, 9.7, 6, 14).rotateZ(Math.PI / 2).scale(1, 1, 1).translate(0, -1.28 + i * 0.2, 1.36 + 0.06 * (i % 2)))
    const loop = (x: number): V3[] => [[x - 0.16, 2.06, 1.5], [x - 0.2, 3.0, 1.52], [x - 0.15, 3.85, 1.52], [x, 4.07, 1.52], [x + 0.15, 3.85, 1.52], [x + 0.2, 3.2, 1.52], [x + 0.17, 2.72, 1.5]]
    const coil: V3[] = []; for (let i = 0; i <= 26; i++) { const a = i * 1.15; coil.push([3.0 + Math.cos(a) * (0.36 - i * 0.004), 1.35 + i * 0.024 + Math.sin(a) * 0.27, 1.52 + 0.1 * Math.sin(a * 0.5)]) }
    coil.push([3.0, 2.5, 1.55], [3.07, 3.2, 1.55], [2.95, 3.9, 1.55], [3.03, 4.5, 1.54], [3.0, 5.0, 1.5])
    return {
      horn: slab(x => top(x) - 0.22, top), epi: slab(pap, x => top(x) - 0.2), der: slab(fat, pap), fat: slab(() => 0, fat), mus: slab(() => -1.45, () => -0.02), lob: mergeGeometries(lob), fib: mergeGeometries(fib),
      art: taper(curveOf(ART), () => 0.2, 80, 20), ven: taper(curveOf(VEN), () => 0.21, 80, 20), up: mergeGeometries(LOOPS.map(x => taper(curveOf(loop(x)), t => 0.1 + 0.03 * Math.abs(t - 0.5), 46, 12))), loop,
      coil: new THREE.TubeGeometry(curveOf(coil), 260, 0.085, 10), duct: coil,
      foll: taper(curveOf([[-1.9, 1.3, 1.45], [-1.95, 1.6, 1.5], [-2.0, 3.2, 1.5], [-2.06, 4.9, 1.5]]), t => t < 0.12 ? 0.12 + t * 1.6 : 0.24 - 0.06 * t, 40, 18), hair: taper(curveOf([[0, 0, 0], [-0.04, 1.9, 0], [-0.14, 4.0, 0], [-0.5, 6.0, 0]]), t => 0.085 * (1 - 0.65 * t), 50, 12), pili: taper(curveOf([[-1.85, 2.0, 1.52], [-1.4, 2.9, 1.52], [-1.05, 3.95, 1.5]]), t => 0.1 * Math.sin(Math.PI * (0.15 + 0.7 * t)) + 0.03, 24, 10),
    }
  }, [])
  const m = useMemo(() => {
    const art = swelling(wet('#e0262f', { emissive: new THREE.Color('#8f0d12'), emissiveIntensity: 0.35 })), ven = swelling(wet('#4b62c4', { emissive: new THREE.Color('#1b2a74'), emissiveIntensity: 0.3 })), up = swelling(wet('#e4343b', { emissive: new THREE.Color('#8f0d12'), emissiveIntensity: 0.35 }))
    return { art, ven, up, horn: wet('#f3d3b4'), epi: wet('#e2a184'), der: wet('#f0b7a6'), fat: wet('#f2cf82'), lob: wet('#f8dc97'), mus: wet('#8f2f2e'), fib: wet('#c04a42'), coil: wet('#f3e0a0', { emissive: new THREE.Color('#3aa6ff'), emissiveIntensity: 0 }), hair: wet('#33241a'), foll: wet('#b96f57'), pili: wet('#c65348'), sweat: new THREE.MeshPhysicalMaterial({ color: '#bfe6ff', roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.85, emissive: new THREE.Color('#5cb8ff'), emissiveIntensity: 0.25 }) }
  }, [])
  const c = useRef({ s: 0, w: 0, h: 0 }), hair = useRef<THREE.Group>(null), mus = useRef<THREE.Group>(null), drop = useRef<THREE.Group>(null)
  useFrame(({ clock }, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.05) / 0.55), q = c.current, t = clock.elapsedTime
    q.s += (swell - q.s) * k; q.w += (sweat - q.w) * k; q.h += ((cold ? 1 : 0) - q.h) * k
    const p = 0.012 * Math.sin(t * 6.5); m.art.u.uSwell.value = q.s * (q.s > 0 ? 0.16 : 0.1) + p; m.ven.u.uSwell.value = q.s * (q.s > 0 ? 0.15 : 0.1); m.up.u.uSwell.value = q.s * (q.s > 0 ? 0.095 : 0.07)
    m.epi.color.set('#e2a184').lerp(q.s > 0 ? RED : PALE, Math.abs(q.s) * 0.6); m.horn.color.set('#f3d3b4').lerp(q.s > 0 ? RED : PALE, Math.abs(q.s) * 0.45)
    m.coil.emissiveIntensity = 0.5 * q.w
    if (hair.current) hair.current.rotation.z = 0.42 * (1 - q.h)
    if (mus.current) { mus.current.position.x = shiver ? 0.06 * Math.sin(t * 52) : 0; mus.current.position.y = shiver ? 0.035 * Math.sin(t * 43) : 0 }
    if (drop.current) drop.current.children.forEach((d, i) => { const u = (t * 0.22 + i * 0.37) % 1, s = q.w * (u < 0.7 ? Math.sqrt(u / 0.7) : 1 - (u - 0.7) / 0.3) * (i ? 0.75 : 1); d.scale.setScalar(Math.max(0.001, s)) })
  })
  return <group>
    <mesh geometry={g.der} material={m.der} receiveShadow castShadow /><mesh geometry={g.epi} material={m.epi} castShadow receiveShadow /><mesh geometry={g.horn} material={m.horn} castShadow receiveShadow /><mesh geometry={g.fat} material={m.fat} castShadow /><mesh geometry={g.lob} material={m.lob} />
    <group ref={mus}><mesh geometry={g.mus} material={m.mus} castShadow /><mesh geometry={g.fib} material={m.fib} /></group>
    <mesh geometry={g.art} material={m.art.mat} /><mesh geometry={g.ven} material={m.ven.mat} /><mesh geometry={g.up} material={m.up.mat} />
    <mesh geometry={g.coil} material={m.coil} /><mesh geometry={g.foll} material={m.foll} /><mesh geometry={g.pili} material={m.pili} />
    <group position={[-2.0, 1.55, 1.55]}><group ref={hair}><mesh geometry={g.hair} material={m.hair} castShadow /></group></group>
    <group ref={drop}>{([[3.0, 5.05, 1.3], [-3.6, 5.0, 0.6], [0.6, 5.02, 0.2], [4.3, 5.0, -0.2], [-0.4, 5.0, 1.1]] as V3[]).map((p, i) => <mesh key={i} position={p} material={m.sweat}><sphereGeometry args={[0.36, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>)}</group>
    <Flow path={g.duct} n={40} density={sweat} speed={0.12} size={0.07} color="#8fd6ff" spread={0.05} seed={12} />
    {children}
  </group>
}
const RED = new THREE.Color('#f0625a'), PALE = new THREE.Color('#dcd6d8')
