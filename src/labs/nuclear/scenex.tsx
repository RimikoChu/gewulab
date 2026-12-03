// 拓展课的器材：长导轨上的放射源和探测器（离远一点），天花板上的烟雾报警器（剖开）。三道回路的管子在 plant.tsx。房间坐标，按米。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Led, Metal, Painted, disc, lathe, mergeParts, useSlide, type Part } from '@/lab-kit'
import { clamp01, merge, revolve, rng, type V3 } from './geo'
import { ROOMS } from './layout'
import { canvas, glowTex, makeTrefoil, tex } from './mats'
import { DISTS } from './physics'

// ---------- 离远一点 ----------
export const XR = { src: -2.25, y: 1.2, z: 2.2 }
/** 从源到每个距离处张开的方框：距离加倍，框的边长加倍、面积是四倍 */
const HALF = 0.14
export function SceneX1({ d, read, shown }: { d: number; read: string; shown: number[] }) {
  const x = useSlide(XR.src + d, 1.5), sign = useMemo(() => makeTrefoil('放射源'), [])
  const rail = useMemo(() => {
    const p: Part[] = [], c = '#aeb8bd'
    for (const z of [-0.16, 0.16]) { p.push({ p: [0.05, 0.62, XR.z + z], s: [5.3, 0.05, 0.05], c }, { p: [0.05, 0.56, XR.z + z], s: [5.3, 0.07, 0.03], c: '#7b868c' }) }
    for (const lx of [-2.5, -0.8, 0.9, 2.6]) for (const z of [-0.16, 0.16]) p.push({ p: [lx, 0.27, XR.z + z], s: [0.06, 0.54, 0.06], c: '#59636a' }, { p: [lx, 0.015, XR.z + z], s: [0.12, 0.03, 0.12], c: '#2a3034' })
    for (const lx of [-2.5, -0.8, 0.9, 2.6]) p.push({ p: [lx, 0.5, XR.z], s: [0.05, 0.06, 0.34], c: '#59636a' })
    return mergeParts(p)
  }, [])
  const ruler = useMemo(() => { const [c, g] = canvas(2048, 64); g.fillStyle = '#f2efe4'; g.fillRect(0, 0, 2048, 64); g.fillStyle = '#1d2327'; g.textAlign = 'center'; g.font = '700 34px ui-monospace, Menlo, monospace'; for (let i = 0; i <= 45; i++) { const px = i / 45 * 2036 + 6; g.fillRect(px - 1, 0, 2, i % 10 ? 14 : 24); if (i % 10 === 0 && i) g.fillText(String(i / 10), px, 56) } return tex(c) }, [])
  const cone = useMemo(() => { const L = 4.0, h = HALF * 4, g = new THREE.BufferGeometry(), c: V3[] = [[L, h, h], [L, -h, h], [L, -h, -h], [L, h, -h]], pos: number[] = []; c.forEach((p, i) => pos.push(0, 0, 0, ...p, ...c[(i + 1) % 4])); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g }, [])
  const det = useMemo(() => ({ ball: new THREE.SphereGeometry(0.1, 40, 28), neck: lathe([[0, 0], [0.034, 0], [0.034, 0.16], [0.05, 0.17], [0.05, 0.2], [0, 0.2]]) }), [])
  // 从源往外飞的光点：越远越稀
  const dots = useRef<THREE.InstancedMesh>(null), N = 150, st = useMemo(() => { const r = rng(3); return Array.from({ length: N }, () => ({ y: (r() - 0.5) * 2 * HALF, z: (r() - 0.5) * 2 * HALF, p: r() })) }, []), m = useMemo(() => new THREE.Matrix4(), [])
  useFrame((_, dt) => { st.forEach((q, i) => { q.p = (q.p + Math.min(dt, 1 / 30) * 0.34) % 1; const l = 0.1 + q.p * 3.95; m.makeTranslation(XR.src + l, XR.y + q.y * l, XR.z + q.z * l); dots.current!.setMatrixAt(i, m) }); dots.current!.instanceMatrix.needsUpdate = true })
  return <group>
    <mesh geometry={rail} castShadow receiveShadow><Painted rough={0.4} metal={0.5} /></mesh>
    <mesh position={[XR.src + 2.25, 0.6, XR.z + 0.187]}><planeGeometry args={[4.5, 0.075]} /><meshStandardMaterial map={ruler} roughness={0.7} /></mesh>
    {/* 源盒 */}
    <group position={[XR.src, 0, XR.z]}>
      <RoundedBox args={[0.34, 0.42, 0.36]} radius={0.02} smoothness={4} position={[-0.17, XR.y - 0.02, 0]} castShadow receiveShadow><meshStandardMaterial color="#848c92" roughness={0.55} metalness={0.45} /></RoundedBox>
      <RoundedBox args={[0.36, 0.05, 0.38]} radius={0.012} position={[-0.17, XR.y + 0.2, 0]} castShadow><meshStandardMaterial color="#6f777d" roughness={0.5} metalness={0.5} /></RoundedBox>
      <mesh position={[-0.17, XR.y + 0.28, 0]}><torusGeometry args={[0.07, 0.011, 14, 32, Math.PI]} /><Metal kind="stainless" /></mesh>
      <RoundedBox args={[0.26, XR.y - 0.86, 0.26]} radius={0.01} position={[-0.17, (XR.y - 0.22 + 0.64) / 2, 0]} castShadow><meshStandardMaterial color="#3a444a" roughness={0.5} metalness={0.4} /></RoundedBox>
      <mesh position={[-0.17, XR.y - 0.02, 0.182]}><planeGeometry args={[0.24, 0.29]} /><meshStandardMaterial map={sign} transparent alphaTest={0.4} /></mesh>
      <mesh rotation-y={Math.PI / 2} position-x={0.002}><circleGeometry args={[0.001, 8]} /><meshBasicMaterial /></mesh>
    </group>
    <group position={[XR.src, XR.y, XR.z]}>
      <mesh geometry={cone} renderOrder={4}><meshBasicMaterial color="#b6ff7a" transparent opacity={0.07} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
      {DISTS.map(k => { const h = HALF * k, on = shown.includes(k) || Math.abs(x - XR.src - k) < 0.02; return <group key={k} position-x={k}>{([[0, h, 0], [0, -h, 0], [0, 0, h], [0, 0, -h]] as V3[]).map((p, i) => <mesh key={i} position={p}><boxGeometry args={[0.008, i < 2 ? 0.008 : h * 2, i < 2 ? h * 2 : 0.008]} /><meshBasicMaterial color={on ? '#d8ffae' : '#7d9470'} transparent opacity={on ? 1 : 0.5} toneMapped={false} /></mesh>)}
        {/* 框里按 1 m 处那么大分格：1、4、16 格 */}
        {on && Array.from({ length: k - 1 }, (_, i) => -h + (i + 1) * 2 * HALF).map(v => <group key={v}><mesh position={[0, v, 0]}><boxGeometry args={[0.003, 0.003, h * 2]} /><meshBasicMaterial color="#b6ff7a" transparent opacity={0.6} /></mesh><mesh position={[0, 0, v]}><boxGeometry args={[0.003, h * 2, 0.003]} /><meshBasicMaterial color="#b6ff7a" transparent opacity={0.6} /></mesh></group>)}
      </group> })}
    </group>
    <instancedMesh ref={dots} args={[undefined, undefined, N]} frustumCulled={false}><sphereGeometry args={[0.011, 8, 6]} /><meshBasicMaterial color="#d8ffae" toneMapped={false} /></instancedMesh>
    {/* 探测器：小车、立杆、球形的探头、读数盒 */}
    <group position={[x, 0, XR.z]}>
      <RoundedBox args={[0.3, 0.07, 0.44]} radius={0.012} position-y={0.69} castShadow><meshPhysicalMaterial color="#2c6a9a" roughness={0.4} clearcoat={0.4} /></RoundedBox>
      {[-0.1, 0.1].flatMap(a => [-0.16, 0.16].map(z => <mesh key={`${a}${z}`} position={[a, 0.655, z]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.028, 0.028, 0.03, 20]} /><meshStandardMaterial color="#15181a" /></mesh>))}
      <mesh position-y={0.84}><cylinderGeometry args={[0.018, 0.018, 0.26, 18]} /><Metal kind="stainless" /></mesh>
      <mesh geometry={det.neck} position-y={XR.y - 0.28} castShadow><Metal kind="aluminum" grain="turned" /></mesh><mesh geometry={det.ball} position-y={XR.y} castShadow><meshPhysicalMaterial color="#e9ecea" roughness={0.45} clearcoat={0.3} /></mesh>
      <RoundedBox args={[0.3, 0.15, 0.1]} radius={0.012} position={[0, 0.82, 0.18]} castShadow><meshPhysicalMaterial color="#dfe3e4" roughness={0.45} /></RoundedBox><Led text={read} w={0.25} h={0.095} position={[0, 0.825, 0.2315]} />
    </group>
  </group>
}

// ---------- 烟雾报警器 ----------
/** 报警器装在天花板上；下面的尺寸是真实大小（直径 12 cm 左右） */
export const ALARM: V3 = [-0.3, ROOMS.l3.h, 2.6]
export function SceneX3({ smoke }: { smoke: boolean }) {
  const s = useSlide(smoke ? 1 : 0, 0.45), a0 = -28 * Math.PI / 180, a1 = 208 * Math.PI / 180
  const g = useMemo(() => {
    const base = revolve([[0, -0.006], [0.062, -0.006], [0.063, -0.005], [0.063, 0], [0, 0]], 0, Math.PI * 2, 72).body
    const cover = revolve([[0.0575, -0.0075], [0.0595, -0.0075], [0.0595, -0.02], [0.056, -0.0245], [0.054, -0.0245], [0.0572, -0.0195]], a0, a1, 72), cap = revolve([[0, -0.0455], [0.04, -0.0455], [0.047, -0.043], [0.0495, -0.0395], [0.0475, -0.0395], [0.0455, -0.0415], [0.0395, -0.0437], [0, -0.0437]], a0, a1, 72)
    // 进烟的格栅：一圈竖条
    const fins: THREE.BufferGeometry[] = []; for (let d = -24; d <= 204; d += 6) { const b = new THREE.BoxGeometry(0.0055, 0.0165, 0.0011); b.translate(0.0515, -0.032, 0); b.rotateY(d * Math.PI / 180); fins.push(b) }
    const pcb = disc(0.054, 0.0016, { segs: 72 }); pcb.translate(0, -0.0105, 0)
    const parts: Part[] = []; for (const [x, z, w, h, d, c] of [[-0.036, 0.008, 0.012, 0.003, 0.008, '#15181a'], [0.034, 0.012, 0.009, 0.0025, 0.009, '#15181a'], [0.026, 0.032, 0.006, 0.002, 0.003, '#c8b26a'], [-0.022, 0.034, 0.005, 0.002, 0.003, '#2c6a9a'], [-0.03, -0.02, 0.008, 0.002, 0.004, '#8a5a3a']] as const) parts.push({ p: [x, -0.0105 - h / 2, z], s: [w, h, d], c })
    for (const [x, z, r, h, c] of [[0.04, -0.012, 0.0045, 0.009, '#2a3a6a'], [-0.042, -0.006, 0.0038, 0.008, '#1d2327'], [0.02, 0.041, 0.0025, 0.005, '#c8352a']] as const) parts.push({ p: [x, -0.0105 - h / 2, z], s: [r, h, r], c, cyl: true })
    // 电离室：一只金属小罩，朝镜头剖开；里面上下两块极板，上面那块中间一小片放射源
    const can = revolve([[0.0235, -0.0115], [0.0245, -0.0115], [0.0245, -0.0345], [0, -0.0345], [0, -0.0337], [0.0235, -0.0337]], a0, a1, 56)
    const plate = disc(0.019, 0.0008), src = disc(0.0042, 0.0011); plate.translate(0, -0.0148, 0); src.translate(0, -0.0159, 0)
    const low = disc(0.019, 0.0008); low.translate(0, -0.0318, 0); const post = new THREE.CylinderGeometry(0.0013, 0.0013, 0.004, 12); post.translate(0, -0.013, 0)
    return { base, cover, cap, fins: merge(fins), pcb, parts: mergeParts(parts), can, plate: merge([plate, low, post]), src }
  }, [a0, a1])
  // 电离室里的离子：正的往下走、负的往上走。烟粒进来以后粘住一部分，剩下的走得慢
  const N = 60, pos = useRef<THREE.InstancedMesh>(null), neg = useRef<THREE.InstancedMesh>(null), smk = useRef<THREE.InstancedMesh>(null), led = useRef<THREE.MeshStandardMaterial>(null), gl = useMemo(glowTex, [])
  const st = useMemo(() => { const r = rng(21); return { ions: Array.from({ length: N }, () => ({ a: r() * 6.28, r: Math.sqrt(r()) * 0.0165, y: r(), v: 0.7 + r() * 0.6 })), smoke: Array.from({ length: 70 }, () => ({ a: -1.57 + (r() - 0.5) * 2.2, r: r(), y: r(), w: r() * 6.28, s: 0.6 + r() * 0.8 })) } }, []), m = useMemo(() => new THREE.Matrix4(), [])
  useFrame((c, dt) => {
    const d = Math.min(dt, 1 / 30), keep = 1 - s * 0.72, t = c.clock.elapsedTime
    st.ions.forEach((q, i) => { q.y += d * 0.75 * q.v * (1 - s * 0.6); if (q.y > 1) q.y -= 1; const on = i / N < keep ? 1 : 0.0001, x = q.r * Math.cos(q.a), z = q.r * Math.sin(q.a); m.makeScale(on, on, on).setPosition(x, -0.0162 - q.y * 0.0148, z); pos.current!.setMatrixAt(i, m); m.makeScale(on, on, on).setPosition(-x * 0.9, -0.0308 + q.y * 0.0146, z * 0.95); neg.current!.setMatrixAt(i, m) })
    st.smoke.forEach((q, i) => { const k = clamp01(s * 1.6 - q.r * 0.6), R = 0.085 - k * (0.085 - 0.02 * (0.2 + q.r)), a = q.a + 0.12 * Math.sin(t * 0.6 + q.w), y = -0.02 - q.y * 0.02 + 0.0012 * Math.sin(t * 1.1 + q.w), z = k > 0.01 ? q.s : 0.0001; m.makeScale(z, z, z).setPosition(R * Math.cos(a), y, -R * Math.sin(a)); smk.current!.setMatrixAt(i, m) })
    for (const o of [pos, neg, smk]) o.current!.instanceMatrix.needsUpdate = true
    if (led.current) led.current.emissiveIntensity = s > 0.96 ? 2.4 + 2.4 * Math.sign(Math.sin(t * 9)) : 0.25
  })
  const white = <meshPhysicalMaterial color="#eceeea" roughness={0.5} clearcoat={0.2} side={THREE.DoubleSide} />
  return <group position={ALARM}>
    <mesh position={[0, -0.0003, 0]} rotation-x={Math.PI / 2}><planeGeometry args={[3, 3]} /><meshStandardMaterial color="#7f8b91" roughness={0.95} /></mesh>
    <mesh geometry={g.base} castShadow receiveShadow>{white}</mesh><mesh geometry={g.cover.body}>{white}</mesh><mesh geometry={g.cover.caps}><meshStandardMaterial color="#d9885a" side={THREE.DoubleSide} /></mesh>
    <mesh geometry={g.cap.body}>{white}</mesh><mesh geometry={g.cap.caps}><meshStandardMaterial color="#d9885a" side={THREE.DoubleSide} /></mesh><mesh geometry={g.fins}>{white}</mesh>
    <mesh geometry={g.pcb}><meshPhysicalMaterial color="#1f6b45" roughness={0.45} clearcoat={0.4} /></mesh><mesh geometry={g.parts}><Painted rough={0.5} metal={0.2} /></mesh>
    <mesh geometry={g.can.body}><meshStandardMaterial color="#aab3b7" roughness={0.35} metalness={0.8} side={THREE.DoubleSide} /></mesh><mesh geometry={g.can.caps}><meshStandardMaterial color="#d9885a" side={THREE.DoubleSide} /></mesh>
    <mesh geometry={g.plate}><Metal kind="stainless" /></mesh><mesh geometry={g.src}><meshStandardMaterial color="#ffd87a" emissive="#ffb02e" emissiveIntensity={1.4} /></mesh>
    <mesh position={[0, -0.0235, 0.012]}><planeGeometry args={[0.05, 0.03]} /><meshBasicMaterial map={gl} color="#ffc870" transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
    <mesh position={[0.02, -0.0168, 0.041]}><sphereGeometry args={[0.0026, 16, 12]} /><meshStandardMaterial ref={led} color="#7a1a12" emissive="#ff2a1a" emissiveIntensity={0.25} /></mesh>
    <instancedMesh ref={pos} args={[undefined, undefined, N]} frustumCulled={false}><sphereGeometry args={[0.00055, 10, 8]} /><meshBasicMaterial color="#ff8a6a" toneMapped={false} /></instancedMesh>
    <instancedMesh ref={neg} args={[undefined, undefined, N]} frustumCulled={false}><sphereGeometry args={[0.00055, 10, 8]} /><meshBasicMaterial color="#7cc8ff" toneMapped={false} /></instancedMesh>
    <instancedMesh ref={smk} args={[undefined, undefined, 70]} frustumCulled={false}><sphereGeometry args={[0.0011, 12, 10]} /><meshStandardMaterial color="#6a6f73" roughness={1} transparent opacity={0.85} /></instancedMesh>
  </group>
}
