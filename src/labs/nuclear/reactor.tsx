// 反应堆压力容器（剖开一半）：厚壁钢筒、半球形底、螺栓压紧的顶盖、顶上的控制棒驱动机构；里面是燃料组件、控制棒和水。
// 尺寸按米，容器最底下在 y = 0。第 6 课的主角，别的课里它是厂区的一部分。
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal, bolts, useRipple } from '@/lab-kit'
import { arc, merge, pipe, revolve, rng, type V3 } from './geo'
import { RODS, type RodKey } from './physics'
import { canvas, glowTex, tex } from './mats'

/** 堆芯的底、高、半径；燃料组件的间距；容器总高 */
export const CORE = { y: 2.7, h: 4.0, r: 1.72, pitch: 0.215 }
export const VESSEL = { r: 2.35, t: 0.26, nozzle: 9.7, flange: 10.6, top: 13.7, crdm: 18.4 }
const V = VESSEL
export const ROD_X = [-1.29, -0.645, 0, 0.645, 1.29]

/** 燃料组件的侧面：一根根燃料棒，隔一段一道定位格架 */
function rodTex() {
  const [c, g] = canvas(128, 1024); g.fillStyle = '#11181c'; g.fillRect(0, 0, 128, 1024)
  for (let i = 0; i < 17; i++) { const x = i * 7.53, q = g.createLinearGradient(x, 0, x + 6.6, 0); q.addColorStop(0, '#4d5a61'); q.addColorStop(0.4, '#dfe8ea'); q.addColorStop(1, '#3d484e'); g.fillStyle = q; g.fillRect(x + 0.4, 0, 6.4, 1024) }
  for (let k = 0; k < 8; k++) { const y = 40 + k * 134; g.fillStyle = '#8d9a9e'; g.fillRect(0, y, 128, 26); g.fillStyle = 'rgba(20,28,32,0.6)'; for (let i = 0; i < 17; i++) g.fillRect(i * 7.53, y, 1.4, 26); g.fillRect(0, y + 24, 128, 3) }
  return tex(c)
}
function Fuel() {
  const ref = useRef<THREE.InstancedMesh>(null), caps = useRef<THREE.InstancedMesh>(null)
  const map = useMemo(rodTex, [])
  const spots = useMemo(() => { const o: [number, number][] = []; for (let i = -8; i <= 8; i++) for (let j = -8; j <= 0; j++) { const x = i * CORE.pitch, z = j * CORE.pitch; if (Math.hypot(x, z) <= CORE.r) o.push([x, z]) } return o }, [])
  const [box, cap] = useMemo(() => {
    const b = new THREE.BoxGeometry(0.204, CORE.h, 0.204); b.translate(0, CORE.y + CORE.h / 2, 0)
    const p = merge([0, 1].flatMap(k => { const y = k ? CORE.y + CORE.h + 0.09 : CORE.y - 0.09, g = new THREE.BoxGeometry(0.2, 0.1, 0.2), s = new THREE.BoxGeometry(0.14, 0.08, 0.14); g.translate(0, y, 0); s.translate(0, y + (k ? 0.08 : -0.08), 0); return [g, s] }))
    return [b, p]
  }, [])
  useLayoutEffect(() => { const m = new THREE.Matrix4(); spots.forEach(([x, z], i) => { m.makeTranslation(x, 0, z); ref.current!.setMatrixAt(i, m); caps.current!.setMatrixAt(i, m) }); ref.current!.instanceMatrix.needsUpdate = caps.current!.instanceMatrix.needsUpdate = true }, [spots])
  return <>
    <instancedMesh ref={ref} args={[box, undefined, spots.length]}><meshStandardMaterial map={map} color="#5d7f9c" roughness={0.45} metalness={0.4} emissive="#1c6fd0" emissiveIntensity={0.5} emissiveMap={map} /></instancedMesh>
    <instancedMesh ref={caps} args={[cap, undefined, spots.length]}><Metal kind="stainless" grain="brushed" /></instancedMesh>
  </>
}

/** 控制棒：五束，每束几根，顶上一只星形架，驱动杆一直伸到顶盖上面。depth 是插进堆芯的深度（0–1） */
export function Rods({ rod, drag = {} }: { rod: RodKey; drag?: Record<string, unknown> }) {
  const g = useRef<THREE.Group>(null), cur = useRef(RODS[rod].depth)
  const [rods, spider] = useMemo(() => {
    const a: THREE.BufferGeometry[] = [], s: THREE.BufferGeometry[] = []
    for (const x of ROD_X) {
      for (const dx of [-0.084, -0.042, 0, 0.042, 0.084]) { const c = new THREE.CapsuleGeometry(0.0165, CORE.h, 4, 12); c.translate(x + dx, CORE.h / 2, 0.135); a.push(c) }
      const b = new THREE.BoxGeometry(0.22, 0.06, 0.09); b.translate(x, CORE.h + 0.05, 0.135); s.push(b)
      const d = new THREE.CylinderGeometry(0.028, 0.028, 8.6, 14); d.translate(x, CORE.h + 4.35, 0.135); s.push(d)
    }
    return [merge(a), merge(s)]
  }, [])
  useFrame((_, dt) => { cur.current += (RODS[rod].depth - cur.current) * (1 - Math.exp(-Math.min(dt, 1 / 30) / 0.45)); if (g.current) g.current.position.y = CORE.y + CORE.h * (1 - cur.current) + 0.04 })
  return <group ref={g} {...drag}>
    <mesh geometry={rods} castShadow><meshPhysicalMaterial color="#1c1410" roughness={0.35} metalness={0.5} clearcoat={0.5} emissive="#ff8a3c" emissiveIntensity={0.16} /></mesh>
    <mesh geometry={spider} castShadow><Metal kind="stainless" /></mesh>
    {/* 看不见的一整块：棒和上面的驱动杆，抓哪里都能拖 */}
    <mesh position={[0, CORE.h / 2 + 4.3, 0.24]} visible={false}><boxGeometry args={[3.3, CORE.h + 8.8, 0.2]} /></mesh>
  </group>
}

/**
 * 堆芯里的中子：一个个小亮点在燃料组件之间乱窜。n 是此刻的中子数（1000 对应 count 个点），用多少个点亮着来表示
 */
export function Neutrons({ n }: { n: number }) {
  const MAX = 420, ref = useRef<THREE.InstancedMesh>(null), want = useRef(n); want.current = n
  const st = useMemo(() => { const r = rng(9); return { r, a: Array.from({ length: MAX }, () => ({ p: new THREE.Vector3((r() - 0.5) * 3, CORE.y + r() * CORE.h, 0.1 + r() * 0.35), v: new THREE.Vector3(r() - 0.5, r() - 0.5, 0).multiplyScalar(3), life: r() })) } }, [])
  const m = useMemo(() => new THREE.Matrix4(), []), lit = useRef(0)
  useFrame((_, dt) => {
    const d = Math.min(dt, 1 / 30), k = Math.min(MAX, want.current * 0.15); lit.current += (k - lit.current) * (1 - Math.exp(-d / 0.18))
    st.a.forEach((q, i) => {
      q.life -= d * 0.9
      if (q.life < 0) { q.life = 0.6 + st.r() * 0.8; q.p.set((st.r() - 0.5) * 3, CORE.y + 0.1 + st.r() * (CORE.h - 0.2), 0.1 + st.r() * 0.35); const t = st.r() * 6.283; q.v.set(Math.cos(t), Math.sin(t), 0).multiplyScalar(1.2 + st.r() * 1.6) }
      q.p.addScaledVector(q.v, d); if (Math.abs(q.p.x) > CORE.r - 0.1) q.v.x *= -1; if (q.p.y < CORE.y || q.p.y > CORE.y + CORE.h) q.v.y *= -1
      const s = Math.min(1, Math.max(0, lit.current - i)) * Math.min(1, q.life * 5); m.makeScale(s, s, s).setPosition(q.p); ref.current!.setMatrixAt(i, m)
    })
    ref.current!.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[undefined, undefined, MAX]} frustumCulled={false}><sphereGeometry args={[0.048, 12, 8]} /><meshBasicMaterial color={[3, 2.3, 0.9]} toneMapped={false} /></instancedMesh>
}

/** 容器本体。rods 为假时不画控制棒（第 6 课自己画，可以拖） */
export function Vessel({ rod = 'crit', rods = true }: { rod?: RodKey; rods?: boolean }) {
  const g = useMemo(() => {
    const r = V.r, t = V.t, body = revolve([...arc(0, r, r, r, -90, 0, 14), [r, 8.9], [r + 0.16, 9.1], [r + 0.16, 10.2], [r + 0.42, 10.35], [r + 0.42, V.flange + 0.1], [r - t, V.flange + 0.1], [r - t, r], ...arc(0, r, r - t, r - t, 0, -90, 14)], 0, Math.PI, 56)
    const hy = V.flange + 0.72, hr = r - 0.12, head = revolve([[r - t, V.flange + 0.12], [r + 0.42, V.flange + 0.12], [r + 0.42, hy], [hr + 0.06, hy + 0.06], ...arc(0, hy, hr, hr * 0.98, 2, 90, 14), ...arc(0, hy, hr - 0.2, hr * 0.98 - 0.2, 90, 0, 14)], 0, Math.PI, 56)
    const barrel = revolve([[1.95, 1.6], [2.01, 1.6], [2.01, 10.2], [1.95, 10.2]], 0, Math.PI, 48)
    const plates = merge([[2.28, 0.14], [CORE.y + CORE.h + 0.28, 0.1], [9.35, 0.22]].map(([y, h]) => { const q = revolve([[0, y], [1.94, y], [1.94, y + h], [0, y + h]], 0, Math.PI, 40); return merge([q.body, q.caps]) }))
    // 顶盖一圈主螺栓；顶上一丛驱动机构
    const bolt = merge(Array.from({ length: 17 }, (_, i) => { const a = (i + 0.5) / 17 * Math.PI, c = new THREE.CylinderGeometry(0.075, 0.075, 1.15, 10), n = new THREE.CylinderGeometry(0.13, 0.13, 0.2, 6); c.translate(0, hy + 0.1, 0); n.translate(0, hy + 0.14, 0); const m = merge([c, n]); m.translate((r + 0.22) * Math.cos(a), 0, -(r + 0.22) * Math.sin(a)); return m }))
    const tubes: THREE.BufferGeometry[] = [], coils: THREE.BufferGeometry[] = []
    const add = (x: number, z: number) => {
      const y0 = hy + Math.sqrt(Math.max(0, hr * hr - x * x - z * z)) * 0.98 - 0.1, c = new THREE.CylinderGeometry(0.075, 0.075, V.crdm - y0, 12); c.translate(x, (V.crdm + y0) / 2, z); tubes.push(c)
      const b = new THREE.CylinderGeometry(0.135, 0.135, 1.5, 14); b.translate(x, 15.7, z); coils.push(b); const b2 = new THREE.CylinderGeometry(0.11, 0.11, 0.2, 14); b2.translate(x, V.crdm, z); coils.push(b2)
    }
    ROD_X.forEach(x => add(x, 0.135)); for (let i = -3; i <= 3; i++) for (let j = 1; j <= 3; j++) { const x = (i + (j % 2) * 0.5) * 0.43, z = -j * 0.43; if (Math.hypot(x, z) < 1.6) add(x, z) }
    const guides = merge(ROD_X.map(x => { const q = new THREE.BoxGeometry(0.28, 2.3, 0.1); q.translate(x, 8.1, -0.02); return q }))
    const ring = bolts(34, r + 0.27, 0.1, 0.1); ring.translate(0, V.flange - 0.34, 0)
    return { body, head, barrel, plates, bolt, tubes: merge(tubes), coils: merge(coils), guides }
  }, [])
  // 水的剖面：上面平、下面是半圆，和容器内壁贴合
  const waterGeo = useMemo(() => { const R = V.r - V.t - 0.01, s = new THREE.Shape(); s.moveTo(-R, 10); s.lineTo(-R, V.r); s.absarc(0, V.r, R, Math.PI, Math.PI * 2, false); s.lineTo(R, 10); s.closePath(); return new THREE.ShapeGeometry(s, 40) }, [])
  const glow = useMemo(glowTex, []), ripple = useRipple(0.22, 0.05), water = useRef<THREE.Mesh>(null)
  const cut = <meshStandardMaterial color="#c9774a" roughness={0.55} metalness={0.25} side={THREE.DoubleSide} />
  const steel = <meshStandardMaterial color="#7d8a93" roughness={0.42} metalness={0.55} />
  return <group>
    <mesh geometry={g.body.body} castShadow receiveShadow>{steel}</mesh><mesh geometry={g.body.caps} receiveShadow>{cut}</mesh>
    <mesh geometry={g.head.body} castShadow receiveShadow>{steel}</mesh><mesh geometry={g.head.caps}>{cut}</mesh>
    <mesh geometry={g.barrel.body} receiveShadow><Metal kind="stainless" grain="brushed" rough={0.4} /></mesh><mesh geometry={g.barrel.caps}><meshStandardMaterial color="#e3a27c" roughness={0.5} /></mesh>
    <mesh geometry={g.plates} receiveShadow><Metal kind="stainless" grain="brushed" /></mesh>
    <mesh geometry={g.guides} receiveShadow><meshStandardMaterial color="#4d6e84" roughness={0.5} metalness={0.5} /></mesh>
    <mesh geometry={g.bolt} castShadow><Metal kind="steel" grain="turned" /></mesh>
    <mesh geometry={g.tubes} castShadow><Metal kind="stainless" /></mesh>
    <mesh geometry={g.coils} castShadow><meshPhysicalMaterial color="#38566b" roughness={0.45} clearcoat={0.4} /></mesh>
    <Fuel />
    {rods && <Rods rod={rod} />}
    {/* 水：剖面上一层淡蓝，堆芯四周更亮（高速带电粒子在水里发出的蓝光） */}
    <mesh ref={water} geometry={waterGeo} position-z={0.1} renderOrder={3}><meshPhysicalMaterial color="#0f5fa8" transparent opacity={0.3} roughness={0.12} normalMap={ripple} normalScale={new THREE.Vector2(0.15, 0.15)} depthWrite={false} envMapIntensity={0.8} /></mesh>
    <mesh position={[0, CORE.y + CORE.h / 2, 0.11]} renderOrder={4}><planeGeometry args={[5.6, 6.6]} /><meshBasicMaterial map={glow} color="#2a86ff" transparent opacity={0.6} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
  </group>
}
export const legs = (pts: V3[], r: number, bend: number) => pipe(pts, r, bend, 20)
