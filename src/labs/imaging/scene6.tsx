// 医学影像 · 第 6 课的三维场景：整具体模躺在床上，示踪剂的小亮点从手臂散开、聚到一处；γ 射线穿出体表，打在 γ 相机的大探头上。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, disc, lathe, shell, useSlide, type Label, type RY } from '@/lab-kit'
import { GEN } from './anat'
import { Bed, Monitor, Pole, txt, useScreen } from './gear'
import { useJob } from './job'
import { clamp, lerp, rng, smooth, type Story, type V3 } from './kit'
import { canvasTex, clearGlass, glowMat, shellPaint, trefoil } from './mats'
import { Lying, lie, type Look } from './phantom'
import { A0, TRACERS, T_BIO, activity, effectiveHalfLife, remain, type Tracer } from './physics'
import { Room, X } from './world'

export const INJECT = 5.2                                      // 注入以后散开、聚拢要几秒
const BT = 6.0, AT: V3 = [0, BT + 1.12, 0], N = 1000
const ELBOW: V3 = [-2.45, 1.7, 0.22], ROUTE: V3[] = [ELBOW, [-2.3, 2.9, 0.05], [-1.95, 4.1, 0.02], [-1.1, 4.6, 0.1], [-0.35, 4.3, 0.12], [0.1, 3.1, 0.2]]
const KID: V3[] = [[0.78, 1.15, -0.4], [-0.78, 1.15, -0.4]], BLAD: V3 = [0, -0.3, 0.36]

/** 三种示踪剂最后各停在哪些点上：从骨架、器官的表面上取 */
function useSpots() {
  const bones = useJob('bones', GEN.bones), limbs = useJob('limbs', GEN.limbs), ribs = useJob('ribs', GEN.ribs), org = useJob('organs', GEN.organs)
  return useMemo(() => {
    if (!bones || !limbs || !ribs || !org) return null
    const take = (g: THREE.BufferGeometry, n: number, seed: number, c?: V3): V3[] => { const p = g.attributes.position, r = rng(seed); return Array.from({ length: n }, () => { const i = Math.floor(r() * p.count), k = c ? 0.35 + 0.65 * Math.cbrt(r()) : 1; return (c ? [0, 1, 2].map(a => lerp(c[a], p.getComponent(i, a), k)) : [p.getX(i), p.getY(i), p.getZ(i)]) as V3 }) }
    const mix = (a: V3[], seed: number) => { const r = rng(seed); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
    const thy = take(org.thyroid, N, 5).map(p => p)
    return {
      tc: mix([...take(bones, 560, 1), ...take(ribs, 160, 2), ...take(limbs, N - 720, 3)], 4), iodine: mix(thy, 6),
      fluor: mix([...take(org.brain, 640, 7, [0, 7.2, -0.1]), ...take(org.heart, N - 640, 8, [0.2, 3.1, 0.25])], 9),
    } as Record<Tracer, V3[]>
  }, [bones, limbs, ribs, org])
}
/** 小亮点 */
function Dots({ spots, tr, inj, clk, on, out }: { spots: V3[]; tr: Tracer; inj: Story; clk: Story; on: boolean; out: boolean }) {
  const k = useMemo(() => {
    const r = rng(12), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(N), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 99)
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { s: { value: 1 }, o: { value: 1 } },
      vertexShader: 'attribute float a; varying float vA; void main(){ vA = a; vec4 m = modelViewMatrix * vec4(position,1.0); gl_PointSize = 300.0 / -m.z; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform float o; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float c = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(mix(vec3(1.0,0.62,0.12), vec3(1.0,0.97,0.75), c * c) , c * c * vA * 0.85 * o); }' })
    const route = new THREE.CatmullRomCurve3(ROUTE.map(p => new THREE.Vector3(...p)))
    return { g, mat, route, d: Float32Array.from({ length: N }, () => r()), j: Float32Array.from({ length: N * 3 }, () => r() - 0.5) }
  }, [])
  const v = useMemo(() => new THREE.Vector3(), []), away = useRef(new Float32Array(N))
  useEffect(() => { away.current.fill(0) }, [tr, on, out])
  useFrame(({ clock }, dt) => {
    const P = k.g.attributes.position as THREE.BufferAttribute, A = k.g.attributes.a as THREE.BufferAttribute, t = inj.ref.current, h = clk.ref.current, T = TRACERS[tr].T
    const inT = remain(h, out ? effectiveHalfLife(T, T_BIO) : T), all = remain(h, T), gone = Math.min(1, Math.min(dt, 1 / 30) / 1.1), z0 = smooth(2.6, 4.6, t)
    k.mat.uniforms.o.value = lerp(1, tr === 'iodine' ? 0.06 : tr === 'fluor' ? 0.2 : 0.9, z0)
    for (let i = 0; i < N; i++) {
      const u = i / N, d = k.d[i], s = (t - d * 1.5) / 3.6, q = spots[i]
      if (!on || s <= 0) { A.setX(i, 0); continue }
      if (s < 0.45) { k.route.getPoint(s / 0.45, v); v.x += k.j[i * 3] * 0.16; v.y += k.j[i * 3 + 1] * 0.16; v.z += k.j[i * 3 + 2] * 0.16 }
      else { const e = smooth(0.45, 1, s); v.set(lerp(0.1, q[0], e) + k.j[i * 3] * 0.8 * Math.sin(e * Math.PI), lerp(3.1, q[1], e) + k.j[i * 3 + 1] * 0.8 * Math.sin(e * Math.PI), lerp(0.2, q[2], e) + k.j[i * 3 + 2] * 0.5 * Math.sin(e * Math.PI)) }
      if (out && u >= inT) { const w = away.current; w[i] = Math.min(1, w[i] + gone); const kd = KID[i % 2], e = w[i]; if (e < 0.5) { const z = smooth(0, 0.5, e); v.set(lerp(q[0], kd[0], z), lerp(q[1], kd[1], z), lerp(q[2], kd[2], z)) } else { const z = smooth(0.5, 1, e); v.set(lerp(kd[0], BLAD[0] + k.j[i * 3] * 0.4, z), lerp(kd[1], BLAD[1] + k.j[i * 3 + 1] * 0.34, z), lerp(kd[2], BLAD[2] + k.j[i * 3 + 2] * 0.36, z)) } }
      P.setXYZ(i, v.x, v.y, v.z)
      const gonePhys = u >= all && (!out || away.current[i] >= 1)
      const want = gonePhys ? 0 : 0.75 + 0.25 * Math.sin(clock.elapsedTime * 4 + d * 40); A.setX(i, lerp(A.getX(i), want, 0.12))
    }
    P.needsUpdate = A.needsUpdate = true
  })
  return <points geometry={k.g} material={k.mat} renderOrder={15} />
}

// ---------- γ 相机 ----------
const HEAD: V3 = [-3.1, 12.25, -4.2], TILT = 0.72, HW = 7.4, HH = 4.7
const face = (u: number, v: number): V3 => [HEAD[0] + u * HW, HEAD[1] + v * HH * Math.cos(TILT) - 0.8 * Math.sin(TILT), HEAD[2] + v * HH * Math.sin(TILT) * 1 + 0.8 * Math.cos(TILT)]
function Camera() {
  const m = useMemo(() => ({ paint: shellPaint('#eceeea'), grey: shellPaint('#93a1a6', 0.45), tri: trefoil(), face: canvasTex(512, 320, g => {
    g.fillStyle = '#66767d'; g.fillRect(0, 0, 512, 320); for (let j = 0; j < 30; j++) for (let i = 0; i < 46; i++) { g.fillStyle = '#161e22'; g.beginPath(); g.arc(10 + i * 11 + (j % 2) * 5.5, 10 + j * 10.4, 3.5, 0, 7); g.fill() } }) }), [])
  return <group>
    <group position={HEAD} rotation-x={TILT}>
      <RoundedBox args={[HW + 0.9, HH + 0.9, 1.5]} radius={0.32} smoothness={5} material={m.paint} castShadow receiveShadow />
      <RoundedBox args={[HW + 0.3, HH + 0.3, 0.3]} radius={0.12} position-z={0.72} material={m.grey} />
      <mesh position-z={0.88}><planeGeometry args={[HW, HH]} /><meshStandardMaterial map={m.face} roughness={0.5} metalness={0.2} /></mesh>
      <RoundedBox args={[3.4, 2.4, 1.0]} radius={0.2} position-z={-1.1} material={m.grey} castShadow />
    </group>
    {/* 立柱和摇臂 */}
    <RoundedBox args={[3.6, 19, 2.6]} radius={0.35} smoothness={4} position={[HEAD[0], 9.5, -9.6]} material={m.paint} castShadow receiveShadow />
    <RoundedBox args={[1.5, 1.5, 5.2]} radius={0.25} position={[HEAD[0], 13.6, -6.9]} material={m.grey} castShadow />
    <mesh position={[HEAD[0] + 1.1, 17.2, -8.27]}><planeGeometry args={[0.95, 1.1]} /><meshStandardMaterial map={m.tri} /></mesh>
    <RoundedBox args={[7.5, 0.6, 5]} radius={0.2} position={[HEAD[0], 0.3, -8.6]} castShadow><meshStandardMaterial color="#4a565c" roughness={0.5} /></RoundedBox>
  </group>
}
/** γ 射线：从亮点处射出的小短线，一半打到探头上，另一半往别处去 */
function Photons({ spots, on, inj, level }: { spots: V3[]; on: boolean; inj: Story; level: number }) {
  const M = 44, ref = useRef<THREE.InstancedMesh>(null), hit = useRef<THREE.InstancedMesh>(null)
  const k = useMemo(() => ({ r: rng(31), p: Array.from({ length: M }, (_, i) => ({ t: -i * 0.06, a: new THREE.Vector3(), d: new THREE.Vector3(0, 1, 0), l: 1, hit: false })), o: new THREE.Object3D(), up: new THREE.Vector3(0, 1, 0), geo: new THREE.CylinderGeometry(0.032, 0.032, 0.62, 8), mat: new THREE.MeshBasicMaterial({ color: '#ffe04a', toneMapped: false }), spot: glowMat('#ffe88a', 1.6), q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(TILT, 0, 0)) }), [])
  useFrame((_, dt) => {
    const go = on && inj.ref.current > 3.2, o = ref.current, h = hit.current; if (!o || !h) return
    k.p.forEach((p, i) => {
      p.t += Math.min(dt, 1 / 30) * 9
      const live = go && i < M * (0.12 + 0.88 * level)
      if (p.t > p.l + (p.hit ? 3 : 0) && live) { const s = lie(spots[Math.floor(k.r() * N * Math.max(0.02, level * 0.99))], AT), b = new THREE.Vector3(...face(k.r() - 0.5, k.r() - 0.5)); p.a.set(...s); p.hit = k.r() > 0.45; if (p.hit) p.d.copy(b).sub(p.a); else p.d.set(k.r() - 0.5, (k.r() - 0.25) * 1.2, k.r() - 0.1).normalize().multiplyScalar(6); p.l = p.d.length(); p.d.normalize(); p.t = -k.r() * 3 }
      const run = p.t > 0 && p.t < p.l && go
      k.o.position.copy(p.a).addScaledVector(p.d, Math.max(0, p.t)); k.o.quaternion.setFromUnitVectors(k.up, p.d); k.o.scale.setScalar(run ? (p.hit ? 1 : 1 - 0.8 * p.t / p.l) : 0); k.o.updateMatrix(); o.setMatrixAt(i, k.o.matrix)
      const fl = p.hit && go && p.t > p.l ? clamp(1 - (p.t - p.l) / 3) : 0; k.o.position.copy(p.a).addScaledVector(p.d, p.l); k.o.position.z += 0.1; k.o.quaternion.copy(k.q0); k.o.scale.setScalar(fl); k.o.updateMatrix(); h.setMatrixAt(i, k.o.matrix)
    })
    o.instanceMatrix.needsUpdate = h.instanceMatrix.needsUpdate = true
  })
  return <><instancedMesh ref={ref} args={[k.geo, k.mat, M]} frustumCulled={false} renderOrder={16} /><instancedMesh ref={hit} args={[undefined, undefined, M]} frustumCulled={false} material={k.spot}><circleGeometry args={[0.2, 20]} /></instancedMesh></>
}

// ---------- 屏幕：上面是 γ 图像，下面是活度曲线 ----------
const SW = 800, SH = 800
export interface Look6 { tr: Tracer; inj: Story; clk: Story; on: boolean; out: boolean; marks: number[]; info: boolean; onInfo: () => void }
function Screen({ spots, tr, inj, clk, on, out, marks }: Look6 & { spots: V3[] | null }) {
  const h = Math.round(clk.now * 5) / 5, p = on ? clamp((inj.now - 2.6) / 2.4) : 0, T = TRACERS[tr], lv = activity(tr, h, out) / A0, pn = Math.round(p * 24) / 24
  const t = useScreen(SW, SH, (g, w) => {
    txt(g, 'γ 相机的图像', 26, 34, 28, '#a9c3c9'); txt(g, T.name, w - 26, 34, 32, '#7fe3d4', 'right', 700)
    g.fillStyle = '#02060a'; g.fillRect(24, 62, w - 48, 262); g.strokeStyle = 'rgba(127,190,200,0.28)'; g.lineWidth = 2; g.strokeRect(24, 62, w - 48, 262)
    if (spots && pn > 0) { g.globalCompositeOperation = 'lighter'; const n = Math.min(N, Math.floor(N * pn * Math.max(0.03, lv))), z = tr === 'iodine' ? 5 : 7; for (let i = 0; i < n; i++) { const q = spots[i], x = 24 + (w - 48) * (8.3 - q[1]) / 17.5, y = 193 - q[0] * 43; g.fillStyle = tr === 'tc' ? 'rgba(190,220,235,0.34)' : 'rgba(255,214,130,0.14)'; g.beginPath(); g.arc(x, y, z, 0, 7); g.fill() } if (out) { const b = (remain(h, T.T) - lv) * N * 1.6; for (let i = 0; i < b; i++) { const a = i * 2.4, r = Math.sqrt(i / b) * 15; g.fillStyle = 'rgba(190,220,235,0.4)'; g.beginPath(); g.arc(24 + (w - 48) * 8.6 / 17.5 + r * Math.cos(a), 193 + r * Math.sin(a), 7, 0, 7); g.fill() } } g.globalCompositeOperation = 'source-over' }
    else txt(g, '还没有信号', w / 2, 193, 30, '#5f7f88', 'center')
    const X0 = 92, X1 = 770, Y0 = 400, Y1 = 730, px = (a: number) => X0 + a / 24 * (X1 - X0), py = (a: number) => Y1 - a / A0 * (Y1 - Y0)
    txt(g, '活度 MBq', 26, 362, 26, '#8fb0b8'); txt(g, '小时', X1, 780, 24, '#8fb0b8', 'right')
    for (const a of [0, 100, 200, 300, 400]) { g.fillStyle = a ? '#1b2d35' : '#5c7d87'; g.fillRect(X0, py(a) - 1, X1 - X0, a ? 2 : 3); txt(g, String(a), X0 - 10, py(a), 23, '#8fb0b8', 'right') }
    for (const a of [0, 6, 12, 18, 24]) txt(g, String(a), px(a), Y1 + 24, 23, '#8fb0b8', 'center')
    // 每过一个半衰期一条竖虚线
    const Te = out ? effectiveHalfLife(T.T, T_BIO) : T.T; g.setLineDash([7, 8]); g.strokeStyle = 'rgba(255,226,122,0.5)'; g.lineWidth = 2.5; for (let a = Te; a <= 24.01; a += Te) { g.beginPath(); g.moveTo(px(a), Y0); g.lineTo(px(a), Y1); g.stroke() } g.setLineDash([])
    const curve = (o: boolean, upto: number, c: string, lw: number) => { g.beginPath(); for (let i = 0; i <= 160; i++) { const a = i / 160 * upto, y = py(activity(tr, a, o)); if (i) g.lineTo(px(a), y); else g.moveTo(px(a), y) } g.strokeStyle = c; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke() }
    curve(out, 24, 'rgba(127,227,212,0.2)', 3); if (out) { curve(false, 24, 'rgba(255,255,255,0.35)', 3); txt(g, '不排出', px(13), py(activity(tr, 13)) - 24, 24, '#a9b8bd') }
    if (on) { if (h > 0) curve(out, h, '#7fe3d4', 7); for (const a of [0, ...marks.filter(q => q <= h + 0.05)]) { const v = activity(tr, a, out), x = px(a), y = py(v); g.beginPath(); g.arc(x, y, 9, 0, 7); g.fillStyle = '#ffffff'; g.fill(); txt(g, v < 20 ? v.toFixed(1) : String(Math.round(v)), x + (a > 22 ? -6 : 16), y - 24, 34, '#ffe27a', a > 22 ? 'right' : 'left', 700) } }
  }, [spots, tr, h, pn, on, out, marks.length])
  return <Monitor w={5.5} h={5.5} map={t} position={[4.5, 12.75, -3.6]} rotation={-0.1} tilt={-0.12} />
}

// ---------- 小推车：铅罐、带防护套的注射器、活度计 ----------
function Syringe() {
  const m = useMemo(() => ({ sleeve: lathe([[0.24, -0.6], [0.3, -0.6], [0.3, 0.75], [0.36, 0.78], [0.36, 0.9], [0.24, 0.9], [0.24, -0.6]] as RY[]), win: clearGlass(0.4, 0.5, '#e8d37c') }), [])
  return <group><mesh geometry={m.sleeve} castShadow><Metal kind="steel" rough={0.35} /></mesh>
    <mesh position-z={0.22}><boxGeometry args={[0.2, 0.9, 0.18]} /><primitive object={m.win} attach="material" /></mesh>
    <mesh position-y={1.2}><cylinderGeometry args={[0.07, 0.07, 0.8, 14]} /><meshStandardMaterial color="#f2f5f4" /></mesh><mesh position-y={1.6}><cylinderGeometry args={[0.24, 0.24, 0.07, 24]} /><meshStandardMaterial color="#f2f5f4" /></mesh>
    <mesh position-y={-0.72}><cylinderGeometry args={[0.14, 0.07, 0.26, 20]} /><meshStandardMaterial color="#e8913c" /></mesh><mesh position-y={-1.15}><cylinderGeometry args={[0.018, 0.018, 0.65, 8]} /><Metal kind="stainless" /></mesh></group>
}
const CART: V3 = [4.0, 5.0, 4.6]
function Cart({ inj, on, act }: { inj: Story; on: boolean; act: string }) {
  const s = useRef<THREE.Group>(null), tri = useMemo(() => trefoil(''), [])
  const m = useMemo(() => ({ pot: shell([[0.75, 0], [0.82, 0.08], [0.82, 1.25], [0.75, 1.32]] as RY[], 0.36), lid: disc(0.82, 0.3), well: shell([[0.8, 0], [0.8, 2.0], [0.7, 2.08]] as RY[], 0.3) }), [])
  const t = useScreen(256, 128, (g, w) => { txt(g, act, w / 2, 52, 56, '#7fe8ff', 'center', 700); txt(g, 'MBq', w / 2, 102, 30, '#8fb0b8', 'center') }, [act])
  const el = lie(ELBOW, AT), A: V3 = [CART[0] - 1.9, CART[1] + 0.42, CART[2] + 0.3], B: V3 = [el[0] + 0.5, el[1] + 1.25, el[2] + 0.75]
  useFrame(() => { const q = inj.ref.current, k = on ? smooth(0, 0.5, q) * (1 - smooth(1.5, 2.2, q)) : 0; if (s.current) { s.current.position.set(lerp(A[0], B[0], k), lerp(A[1], B[1], k) + Math.sin(k * Math.PI) * 0.9, lerp(A[2], B[2], k)); s.current.rotation.set(lerp(0, 0.5, k), 0, lerp(Math.PI / 2, -0.35, k)) } })
  return <group>
    <group position={[CART[0], 0, CART[2]]}>
      <RoundedBox args={[6.4, 0.2, 3.4]} radius={0.08} position-y={CART[1] - 0.1} castShadow receiveShadow><Metal kind="stainless" rough={0.42} env={0.7} /></RoundedBox>
      {[-1, 1].map(z => <RoundedBox key={z} args={[6.4, 0.42, 0.1]} radius={0.04} position={[0, CART[1] + 0.1, z * 1.68]}><Metal kind="stainless" rough={0.35} env={0.8} /></RoundedBox>)}
      {[-1, 1].flatMap(a => [-1, 1].map(b => <mesh key={`${a}${b}`} position={[a * 3, CART[1] / 2, b * 1.5]}><cylinderGeometry args={[0.1, 0.1, CART[1], 14]} /><Metal kind="stainless" /></mesh>))}
      <RoundedBox args={[6.2, 0.16, 3.2]} radius={0.06} position-y={1.4} receiveShadow><Metal kind="stainless" rough={0.45} env={0.6} /></RoundedBox>
    </group>
    <group position={[CART[0] + 0.1, CART[1], CART[2] + 0.1]}>
      <mesh geometry={m.pot} castShadow><meshStandardMaterial color="#6d777d" roughness={0.5} metalness={0.5} /></mesh><mesh geometry={m.lid} position={[0, 1.34, 0]} castShadow><meshStandardMaterial color="#7d878c" roughness={0.45} metalness={0.5} /></mesh>
      <mesh position={[0, 1.78, 0]}><torusGeometry args={[0.3, 0.06, 12, 32]} /><Metal kind="stainless" /></mesh>
      <mesh position={[0, 0.66, 0.835]}><planeGeometry args={[0.62, 0.72]} /><meshStandardMaterial map={tri} roughness={0.6} /></mesh>
    </group>
    <group position={[CART[0] + 2.05, CART[1], CART[2] - 0.1]}>
      <RoundedBox args={[1.9, 0.5, 2.6]} radius={0.12} position-y={0.25} castShadow><meshPhysicalMaterial color="#e6e8e4" roughness={0.36} clearcoat={0.4} /></RoundedBox>
      <mesh geometry={m.well} position={[0, 0.5, -0.4]} castShadow><meshPhysicalMaterial color="#dfe4e1" roughness={0.36} clearcoat={0.4} /></mesh>
      <mesh position={[0, 0.72, 1.14]} rotation-x={-0.5}><planeGeometry args={[1.5, 0.75]} /><meshBasicMaterial map={t} toneMapped={false} /></mesh><RoundedBox args={[1.7, 0.9, 0.12]} radius={0.05} position={[0, 0.69, 1.06]} rotation-x={-0.5}><meshStandardMaterial color="#20292e" /></RoundedBox>
    </group>
    <group ref={s} position={A}><Syringe /></group>
  </group>
}

/** 带铅衬的废物桶、一只转凳：放在床前 */
function Floor() {
  const m = useMemo(() => ({ bin: lathe([[0, 0], [1.1, 0], [1.2, 0.1], [1.28, 2.9], [1.34, 2.95], [1.34, 3.1], [0, 3.1]] as RY[]), lid: lathe([[0, 0.75], [0.5, 0.7], [1.1, 0.35], [1.36, 0.1], [1.36, 0], [0, 0]] as RY[]), tri: trefoil('放射性废物'), seat: lathe([[0, 0], [1.35, 0], [1.5, 0.12], [1.5, 0.42], [1.35, 0.58], [0, 0.62]] as RY[]), foot: lathe([[0, 0], [1.6, 0], [1.65, 0.1], [0.4, 0.34], [0.22, 0.6], [0.22, 3.4], [0, 3.4]] as RY[]) }), [])
  return <group>
    <group position={[-8.9, 0, 3.6]}><mesh geometry={m.bin} castShadow receiveShadow><meshPhysicalMaterial color="#e0b63a" roughness={0.45} clearcoat={0.4} /></mesh><mesh geometry={m.lid} position-y={3.1} castShadow><meshPhysicalMaterial color="#c99c22" roughness={0.45} clearcoat={0.4} /></mesh><mesh position={[0, 1.6, 1.27]}><planeGeometry args={[1.05, 1.23]} /><meshStandardMaterial map={m.tri} roughness={0.6} /></mesh><RoundedBox args={[0.9, 0.16, 0.8]} radius={0.06} position={[0, 0.2, 1.5]}><meshStandardMaterial color="#39434a" /></RoundedBox></group>
    <group position={[-5.4, 0, 4.4]}><mesh geometry={m.foot} castShadow><Metal kind="stainless" rough={0.35} /></mesh><mesh geometry={m.seat} position-y={3.4} castShadow><meshStandardMaterial color="#2d6478" roughness={0.6} /></mesh></group>
  </group>
}

export default function Scene6(p: Look6) {
  const { tr, inj, clk, on, out, info, onInfo } = p, spots = useSpots(), x0 = X.six
  const g = on ? clamp((inj.now - 3) / 2) : 0, lv = activity(tr, clk.now, out) / A0, gl = useSlide(g * (0.12 + 0.6 * lv), 1.6)
  const look: Look = { organs: ['brain', 'thyroid', 'heart', 'liver', 'kidney', 'bladder'], dim: on ? 0.55 : 0, boneGlow: tr === 'tc' ? gl * 0.55 : 0, glow: tr === 'iodine' ? { thyroid: gl * 2 } : tr === 'fluor' ? { brain: gl * 0.9, heart: gl * 1.1 } : out && clk.now > 1 ? { kidney: 0.35, bladder: 0.7 } : {} }
  const spot: Record<Tracer, [V3, string][]> = { tc: [[[0, 1.0, 0.4], '骨架']], iodine: [[[0, 5.35, 0.4], '甲状腺']], fluor: [[[0, 7.3, 0.5], '脑'], [[0.2, 3.1, 0.7], '心脏']] }
  const A = (q: V3): V3 => { const w = lie(q, AT); return [x0 + w[0], w[1], w[2]] }
  const nm = { className: 'scene-name -translate-y-1/2', style: { opacity: 1 } }, sub = { ...nm, className: `${nm.className} max-lg:!hidden` }, L = (id: string, at: V3, children: Label['children'], o: Partial<Label> = {}): Label => ({ id, at, ax: 0.5, className: 'scene-tag -translate-y-full', children, ...o })
  const labels: Label[] = [
    L('cam', [x0 + HEAD[0], 14.9, -3.2], 'γ 相机的探头', nm), L('pot', [x0 + CART[0] + 0.1, CART[1] - 0.25, CART[2] + 1.9], '铅罐', sub), L('syr', [x0 + CART[0] - 2.1, CART[1] - 0.25, CART[2] + 1.9], '带防护套的注射器', sub), L('cal', [x0 + CART[0] + 2.15, CART[1] - 0.25, CART[2] + 1.9], '活度计', sub),
    ...(g > 0.9 ? spot[tr].map(([q, n], i) => L(`o${i}`, A([q[0], q[1], q[2] + 0.75]), info && i === 0 ? <span className="block w-[13em] text-left text-[13px] leading-snug whitespace-normal">{TRACERS[tr].why}</span> : n)) : []),
    ...(out && clk.now > 3 ? [L('bl', A([0, -0.4, 1.2]), '膀胱')] : []),
  ]
  return <Room at="six" labels={labels}>
    <group position={[x0, 0, 0]}>
      <Bed l={19} w={6.6} top={BT} color="#2d6478" />
      <Lying position={AT} look={look}>
        {spots && <Dots spots={spots[tr]} tr={tr} inj={inj} clk={clk} on={on} out={out} />}
        {g > 0.9 && spot[tr].map(([q], i) => <mesh key={i} position={q} scale={tr === 'tc' ? [1.5, 2.2, 1] : [0.6, 0.6, 0.6]} onClick={e => { e.stopPropagation(); onInfo() }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}><sphereGeometry args={[1, 12, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>)}
      </Lying>
      <Floor /><Camera />{spots && <Photons spots={spots[tr]} on={on} inj={inj} level={lv} />}
      <Screen {...p} spots={spots ? spots[tr] : null} /><Pole x={4.5} z={-4.6} h={10.5} />
      <Cart inj={inj} on={on} act={on ? (activity(tr, clk.now, out) < 20 ? activity(tr, clk.now, out).toFixed(1) : String(Math.round(activity(tr, clk.now, out)))) : String(A0)} />
    </group>
  </Room>
}
