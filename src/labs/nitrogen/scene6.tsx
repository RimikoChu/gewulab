// 氮的旅程 · 第 6 课的画面：下游的湖，前面剖开（1 米水深画成 1.6 个单位）。湖水的颜色、浮沫、水草、鱼、溶解氧都跟着上游施肥走。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Led, Painted, lathe, mergeParts, shell, useLiftDrag, type Label } from '@/lab-kit'
import { clamp01, lerp, makeWood, rng, seg, type V3 } from './kit'
import { C, Dots, Germ, Lens, Mol } from './lens'
import { Country, Scatter, SoilFace, Turf, Water, once, type Band } from './land'
import { EELS, REEDS, TUFTS } from './crops'
import { useJob, useLazy } from './job'
import { U, cone, ell, fbm, lin, mix3, nets, sstep } from './sdf'
import { box, cyl } from './steel'
import { At, OX, Spot } from './stage'
import { DEPTH, oxygenAt, planOf, type Plan } from './physics'

const M = 2.1, BED = -DEPTH * M                                    // 湖底
export const ALGAE: Record<Plan, number> = { n300: 1, n150: 0.34, buffer: 0.06 }
const MUD: Band[] = [{ to: 0.12, c: '#2f2c24', a: '14,13,10', b: '92,84,62', stones: 0 }, { to: 0.34, c: '#4d4637', a: '30,26,20', b: '122,110,84', stones: 0.2 }, { to: 1.3, c: '#6f6450', a: '56,48,36', b: '150,136,106', stones: 0.7 }]
export function LakeGround() {
  const reeds = useLazy('reeds', () => REEDS(), 3), tufts = useLazy('tufts', () => TUFTS(), 3)
  const rs = useMemo(() => { const r = rng(14), o: [number, number, number, number, number][] = []; for (let i = 0; i < 300; i++) { const z = -22 - r() * 5, x = (r() - 0.5) * 80; o.push([x, -0.2, z, 2.4 + r() * 1.3, r() * 6]) } for (let i = 0; i < 70; i++) o.push([-12.5 + r() * 4.5, -0.3, -3 - r() * 9, 2.4 + r(), r() * 6]); return o }, [])
  const ts = useMemo(() => { const r = rng(15); return Array.from({ length: 300 }, () => [(r() - 0.5) * 80, 0.2, -26.5 - r() * 10, 0.6 + r() * 0.8, r() * 6] as [number, number, number, number, number]) }, [])
  return <>
    <SoilFace id="mud" bands={MUD} w={60} d={12} y={BED} />
    <mesh rotation-x={-Math.PI / 2} position={[0, BED, -14]} receiveShadow><planeGeometry args={[60, 28]} /><meshStandardMaterial color="#4a4434" roughness={1} /></mesh>
    <Turf w={200} d={50} z={-26} y={0.15} tile={6} /><Country s={2.2} seed={12} z0={-60} y={0.1} trees={1} />
    {reeds && [0, 1, 2, 3].map(k => <Scatter key={k} geo={reeds[k]} spots={rs.filter((_, i) => i % 4 === k)} shadow={false} />)}{tufts && [0, 1, 2].map(k => <Scatter key={k} geo={tufts[k]} spots={ts.filter((_, i) => i % 3 === k)} shadow={false} />)}
  </>
}
// ---------- 水体 ----------
const CLEAR = ['#4f97a6', '#1b4a58'], GREEN = ['#7d9638', '#2c3c16']
/** 湖水：后面一张从上到下变暗的底，前面一层半透明的水 */
function Body({ a }: { a: number }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({ uniforms: { t: { value: new THREE.Color() }, b: { value: new THREE.Color() } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 u; uniform vec3 t, b; void main(){ float k = pow(u.y, 1.5); gl_FragColor = vec4(mix(b, t, k), 1.0); }' }), [])
  const c = useMemo(() => [new THREE.Color(), new THREE.Color(), new THREE.Color()], [])
  mat.uniforms.t.value.set(CLEAR[0]).lerp(c[0].set(GREEN[0]), a); mat.uniforms.b.value.set(CLEAR[1]).lerp(c[1].set(GREEN[1]), Math.min(1, a * 1.2)); const tint = `#${c[2].set('#2f7d8c').lerp(c[0].set('#55761a'), a).getHexString()}`
  return <><mesh position={[0, BED / 2, -6.5]} material={mat}><planeGeometry args={[60, -BED]} /></mesh>{[-0.02, -2.2].map((z, i) => <mesh key={z} position={[0, BED / 2, z]} renderOrder={7 - i}><planeGeometry args={[60, -BED]} /><meshBasicMaterial color={tint} transparent opacity={lerp(0.1, 0.3, a)} depthWrite={false} /></mesh>)}</>
}
/** 蓝绿色的浮沫：一道道像漆一样的条纹 */
const scumTex = once(() => {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, d = g.createImageData(S, S)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S * 5, v = y / S * 9, w = fbm(u + 1.6 * fbm(u * 0.8, 3, v * 0.5, 2), 1, v, 4), k = sstep(-0.12, 0.3, w), i = (y * S + x) * 4, f = fbm(x * 0.08, 8, y * 0.08, 2) * 0.5 + 0.5; d.data[i] = 96 + 60 * k + 24 * f; d.data[i + 1] = 158 + 40 * k + 20 * f; d.data[i + 2] = 46 + 60 * (1 - k) + 20 * f; d.data[i + 3] = 255 * (0.18 + 0.82 * k) }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(2.4, 1.3); t.anisotropy = 8; return t
})
function Scum({ a }: { a: number }) { const t = useLazy('scum', () => scumTex(), 4); useFrame((_, d) => { if (t) t.offset.x += d * 0.002 }); return t && a > 0.02 ? <><mesh rotation-x={-Math.PI / 2} position={[0, 0.025, -12.6]} renderOrder={8}><planeGeometry args={[60, 25]} /><meshStandardMaterial map={t} transparent opacity={a} roughness={0.5} depthWrite={false} /></mesh><mesh position={[0, -0.05, 0.03]} renderOrder={9}><planeGeometry args={[60, 0.17]} /><meshBasicMaterial color="#86b033" transparent opacity={a * 0.9} /></mesh></> : null }
function Shafts({ a }: { a: number }) {
  const st = useMemo(() => { const r = rng(5); return Array.from({ length: 13 }, (_, i) => ({ x: -9.5 + i * 1.55 + r(), z: -0.7 - r() * 3.4, w: 0.35 + r() * 0.7, o: 0.5 + r() * 0.5 })) }, [])
  const t = useMemo(() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d')!, d = g.createImageData(64, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) { const i = (y * 64 + x) * 4; d.data[i] = 220; d.data[i + 1] = 245; d.data[i + 2] = 235; d.data[i + 3] = 255 * Math.pow(1 - y / 255, 1.4) * Math.sin(x / 63 * Math.PI) ** 2 } g.putImageData(d, 0, 0); return new THREE.CanvasTexture(c) }, []), L = lerp(6.1, 1.1, Math.min(1, a * 1.1))
  return <>{st.map((s, i) => <mesh key={i} position={[s.x + L * 0.12, -L / 2, s.z]} rotation-z={0.24} renderOrder={6}><planeGeometry args={[s.w, L * 1.03]} /><meshBasicMaterial map={t} transparent opacity={lerp(0.3, 0.16, a) * s.o} blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>)}</>
}
/** 湖底的苦草：照不到光就发黄、倒伏 */
function Weeds({ dead }: { dead: number }) {
  const geos = useLazy('eels', () => EELS(), 2), u = useMemo(() => ({ t: { value: 0 }, d: { value: 0 } }), [])
  const spots = useMemo(() => { const r = rng(31), o: [number, number, number, number, number][] = []; for (let i = 0; i < 190; i++) o.push([-11 + r() * 22, BED, -0.35 - r() * 5.4, 2.1 + r() * 1.5, r() * 6]); return o }, [])
  const mat = useMemo(() => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, envMapIntensity: 0.5 }); m.onBeforeCompile = s => { s.uniforms.uT = u.t; s.uniforms.uD = u.d; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uD;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 w0 = instanceMatrix * vec4(0.0,0.0,0.0,1.0); float q = transformed.y; transformed.x += sin(uT * 0.9 + w0.x * 1.3 + q * 2.4) * 0.06 * q + uD * q * 0.75; transformed.y *= mix(1.0, 0.28, uD);') }; return m }, [u])
  useFrame(({ clock }) => { u.t.value = clock.elapsedTime }); u.d.value = dead; mat.color.set('#ffffff').lerp(new THREE.Color('#d8a24a'), dead)
  return geos && <>{geos.map((g, k) => <Scatter key={k} geo={g} spots={spots.filter((_, i) => i % 3 === k)} mat={mat} shadow={false} />)}</>
}
// ---------- 鲫鱼 ----------
const fishF = (x: number, y: number, z: number) => U(0.035,
  ell(x, y, z, [-0.06, 0, 0], [0.43, 0.185, 0.095]), ell(x, y, z, [-0.36, -0.02, 0], [0.15, 0.1, 0.072]), cone(x, y, z, [0.2, 0.005, 0], [0.46, 0.0, 0], 0.085, 0.034),
  Math.max(ell(x, y, z, [0.62, 0.085, 0], [0.17, 0.085, 0.013], 0.62), -1), ell(x, y, z, [0.62, -0.085, 0], [0.17, 0.085, 0.013], -0.62),
  ell(x, y, z, [0.03, 0.2, 0], [0.22, 0.085, 0.012], -0.16), ell(x, y, z, [0.2, -0.16, 0], [0.085, 0.07, 0.011], 0.5), ell(x, y, z, [-0.1, -0.19, 0.03], [0.08, 0.06, 0.011], 0.5), ell(x, y, z, [-0.17, -0.07, 0.1], [0.1, 0.04, 0.012], 0.4), ell(x, y, z, [-0.17, -0.07, -0.1], [0.1, 0.04, 0.012], 0.4))
const BACK = lin('#4f5230'), SIDE = lin('#b9a563'), BELLY = lin('#efe6c8'), FIN = lin('#7d7448')
const fishGeo = () => nets({ f: fishF, lo: [-0.58, -0.32, -0.16], hi: [0.84, 0.34, 0.16], cell: 0.0155, color: p => { const fin = p[0] > 0.48 || p[1] > 0.2 || Math.abs(p[2]) > 0.1, v = sstep(-0.15, 0.14, p[1]); if (fin) return mix3(FIN, BACK, 0.3); const c = v < 0.5 ? mix3(BELLY, SIDE, v * 2) : mix3(SIDE, BACK, v * 2 - 1), s = 0.86 + 0.14 * Math.sin(p[0] * 120 + Math.floor(p[1] * 38) * 3.14) * (p[0] > -0.28 ? 1 : 0), g = p[0] > -0.3 && p[0] < -0.275 ? 0.7 : 1; return [c[0] * s * g, c[1] * s * g, c[2] * s * g] } })
const FISH = [{ x: -3.2, y: -1.5, z: -1.1, s: 1.7, v: 0.5 }, { x: 1.0, y: -3.3, z: -0.7, s: 1.85, v: -0.42 }, { x: -1.2, y: -4.3, z: -2.3, s: 1.5, v: 0.36 }, { x: 3.6, y: -2.0, z: -2.0, s: 1.6, v: -0.5 }, { x: -5.2, y: -3.6, z: -1.8, s: 1.5, v: 0.4 }]
/** sick 0 正常游，1 浮到水面张嘴，有两条翻了肚 */
function Fish({ sick }: { sick: number }) {
  const geo = useJob('fish', fishGeo, 2), g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { const t = clock.elapsedTime; g.current?.children.forEach((c, i) => {
    const f = FISH[i], dir = Math.sign(f.v), x = f.x + Math.sin(t * Math.abs(f.v) * 0.35 + i) * 1.7, left = Math.cos(t * Math.abs(f.v) * 0.35 + i) < 0, flip = i === 1 || i === 4, k = sick
    const sx = -4.6 + i * 2.15, sy = flip ? -0.12 : -0.3 + Math.sin(t * 1.7 + i) * 0.03, yaw = left ? 0 : Math.PI; void dir
    c.position.set(lerp(x, sx, k), lerp(f.y + Math.sin(t * 0.8 + i * 2) * 0.12, sy, k), lerp(f.z, -0.7 - (i % 2) * 0.6, k))
    c.rotation.set(flip ? k * Math.PI * 0.94 : 0, lerp(yaw, 0.25 - (i % 3) * 0.3, k) + Math.sin(t * 5 + i) * 0.09 * (flip ? 1 - k : 1), flip ? 0 : -0.62 * k) }) })
  return geo && <group ref={g}>{FISH.map((f, i) => <group key={i} scale={f.s}><mesh geometry={geo}><meshPhysicalMaterial vertexColors roughness={0.35} clearcoat={0.5} envMapIntensity={0.8} /></mesh>{[-1, 1].map(s => <group key={s} position={[-0.39, 0.02, s * 0.062]}><mesh scale={[0.026, 0.026, 0.014]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#e8d070" /></mesh><mesh position-z={s * 0.008} scale={[0.015, 0.015, 0.01]}><sphereGeometry args={[1, 12, 8]} /><meshBasicMaterial color="#0c0c0a" /></mesh></group>)}</group>)}</group>
}
// ---------- 溶解氧 ----------
/** 水里表示溶解氧的小圈：每一层画的多少跟着算出来的溶解氧走 */
function Oxygen({ plan, k }: { plan: Plan; k: number }) {
  return <Dots n={120} size={0.06} speed={() => 0.12} color={() => '#c9f0ff'} order={8} path={(i, u, o) => { const row = i % 12, j = Math.floor(i / 12), d = (row + 0.5) / 12 * DEPTH, now = lerp(9 - 1.5 * d / DEPTH, oxygenAt(plan, d), k); o.set(-7.2 + j * 1.55 + ((row * 0.618) % 1) * 1.4 + Math.sin(u * 6.28 + i) * 0.05, -d * M + Math.cos(u * 6.28 + i * 2) * 0.05, -0.15); return clamp01(now / 12 * 10 - ((j * 7 + row * 3) % 10)) }} />
}
const BX = 4.05
/** 水质浮标：黄色的浮体、小桅杆，下面吊着探头。可以上下拖 */
function Buoy({ d, o2, onD }: { d: number; o2: number; onD: (d: number) => void }) {
  const g = useMemo(() => ({ hull: lathe([[0, -0.5], [0.4, -0.5], [0.62, -0.2], [0.78, -0.05], [0.8, 0.16], [0.7, 0.26], [0.3, 0.3], [0.24, 0.4], [0, 0.4]], { segs: 40 }), top: mergeParts([cyl(0, 0.36, 0, 0.05, 1.3, '#c9d0d2'), box(0, 1.5, 0, 0.66, 0.04, 0.5, '#1d2c48', [0.5, 0, 0]), box(0, 0.42, 0.26, 0.94, 0.5, 0.1, '#2c363b'), cyl(0, 1.66, 0, 0.07, 0.14, '#e0442e')]), probe: lathe([[0, -0.36], [0.06, -0.36], [0.09, -0.3], [0.09, 0.24], [0.05, 0.36], [0, 0.36]], { segs: 22 }) }), [])
  const b = useRef<THREE.Group>(null); useFrame(({ clock }) => { if (b.current) { b.current.rotation.z = Math.sin(clock.elapsedTime * 1.1) * 0.03; b.current.position.y = Math.sin(clock.elapsedTime * 1.4) * 0.03 } })
  const about = useMemo(() => new THREE.Vector3(OX.lake + BX, -2, -0.5), []), drag = useLiftDrag(d * M, DEPTH * M, v => onD(Math.round(v / M * 2) / 2), about), y = -Math.max(0.35, d * M - 0.05)
  return <group position={[BX, 0, -0.45]}>
    <group ref={b}><mesh geometry={g.hull} castShadow><meshPhysicalMaterial color="#f0b92a" roughness={0.4} clearcoat={0.5} /></mesh><mesh geometry={g.top} castShadow><Painted rough={0.4} metal={0.3} /></mesh><Led text={o2.toFixed(1)} w={0.8} h={0.38} position={[0, 0.67, 0.32]} /></group>
    <mesh position={[0, y / 2 - 0.2, 0.2]}><cylinderGeometry args={[0.022, 0.022, -y - 0.3, 8]} /><meshStandardMaterial color="#22282b" /></mesh>
    <group position={[0, y, 0.2]} {...drag}><mesh geometry={g.probe} renderOrder={9}><meshStandardMaterial color="#e9eeee" metalness={0.5} roughness={0.3} /></mesh><mesh position-y={-0.2}><cylinderGeometry args={[0.1, 0.1, 0.12, 20]} /><meshStandardMaterial color="#e0442e" emissive="#e0442e" emissiveIntensity={0.5} /></mesh><mesh visible={false}><sphereGeometry args={[0.6, 8, 6]} /></mesh></group>
  </group>
}
const deckTex = once(() => makeWood('#8d7450', '60,46,28', '180,154,112', 7, 19))
/** 木栈桥和桥头的水样瓶 */
function Pier({ a, test }: { a: number; test: boolean }) {
  const w = useMemo(() => { const t = deckTex().clone(); t.rotation = Math.PI / 2; t.repeat.set(3, 1); t.needsUpdate = true; return t }, []), p = useMemo(() => mergeParts([-0.6, -4, -8, -13].flatMap(z => [5.35, 7.55].map(x => cyl(x, BED, z, 0.14, -BED + 0.9, '#6d563a')))), [])
  const b = useMemo(() => ({ g: shell([[0.3, 0], [0.34, 0.04], [0.34, 0.8], [0.2, 1.02], [0.16, 1.06], [0.16, 1.24]], 0.025, { segs: 36 }), w: lathe([[0, 0.04], [0.31, 0.04], [0.31, 0.74], [0, 0.74]], { segs: 32 }), cap: lathe([[0, 0], [0.2, 0], [0.2, 0.18], [0, 0.18]], { segs: 24 }) }), []), col = new THREE.Color('#bfdfe2').lerp(new THREE.Color('#7fa52e'), a)
  return <><mesh position={[6.45, 0.62, -7.2]} castShadow receiveShadow><boxGeometry args={[2.5, 0.14, 14]} /><meshStandardMaterial map={w} roughness={0.85} /></mesh><mesh geometry={p} castShadow><Painted rough={0.9} metal={0} /></mesh>
    {test && <group position={[5.95, 0.69, -0.9]} scale={1.25}><mesh geometry={b.w} renderOrder={4}><meshPhysicalMaterial color={col} transparent opacity={0.85} roughness={0.1} depthWrite={false} /></mesh><mesh geometry={b.g} renderOrder={5}><meshPhysicalMaterial color="#4f7076" transparent opacity={0.18} clearcoat={1} roughness={0.05} depthWrite={false} /></mesh><mesh geometry={b.cap} position-y={1.18}><meshStandardMaterial color="#2f6fb3" roughness={0.5} /></mesh></group>}</>
}
// ---------- 淤泥里的分解者 ----------
function Decay({ a }: { a: number }) {
  const bg = useMemo(() => { const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, r = rng(17), q = g.createLinearGradient(0, 0, 0, S); q.addColorStop(0, '#3c5c52'); q.addColorStop(0.5, '#2c4038'); g.fillStyle = q; g.fillRect(0, 0, S, S); g.fillStyle = '#2a251b'; g.beginPath(); g.moveTo(0, 330); for (let x = 0; x <= S; x += 32) g.lineTo(x, 320 + Math.sin(x * 0.03) * 16); g.lineTo(S, S); g.lineTo(0, S); g.fill(); for (let i = 0; i < 500; i++) { const x = r() * S, y = 340 + r() * 170, R = 3 + r() * 12; g.fillStyle = r() < 0.5 ? 'rgba(10,9,6,0.35)' : 'rgba(120,104,74,0.25)'; g.beginPath(); g.ellipse(x, y, R * 1.5, R, r() * 3, 0, 7); g.fill() } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }, [])
  const cl = useMemo(() => { const r = rng(3); return Array.from({ length: 5 }, (_, i) => ({ x: -0.62 + i * 0.3, y: -0.08 + (i % 2) * 0.12, n: Array.from({ length: 12 }, () => [(r() - 0.5) * 0.2, (r() - 0.5) * 0.13, r() * 0.05, 0.03 + r() * 0.02]) })) }, [])
  const o = useRef<THREE.Group>(null); useFrame(({ clock }) => o.current?.children.forEach((c, i) => { const u = (clock.elapsedTime * 0.22 + i / 5) % 1, x = -0.6 + i * 0.3; c.position.set(x, 0.75 - u * 0.75, 0.12); c.scale.setScalar(u > 0.94 ? 0.001 : 1); c.visible = i < 1 + a * 4 }))
  return <><mesh position-z={-0.3}><circleGeometry args={[1, 64]} /><meshBasicMaterial map={bg} toneMapped={false} /></mesh>{cl.slice(0, Math.round(1 + a * 4)).map((c, i) => <group key={i} position={[c.x, c.y, 0]}>{c.n.map((q, j) => <mesh key={j} position={[q[0], q[1], q[2]]} scale={q[3]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color={j % 3 ? '#7f9a3a' : '#a89a4a'} roughness={0.7} /></mesh>)}</group>)}
    {([[-0.5, -0.3, 0.3], [-0.12, -0.2, -0.4], [0.24, -0.3, 0.6], [0.56, -0.16, -0.2], [-0.3, -0.52, 1.1], [0.1, -0.58, 0.1], [0.46, -0.56, 0.8]] as const).map((p, i) => <Germ key={i} at={[p[0], p[1], 0.1]} rot={p[2]} s={0.6} color={i % 2 ? '#c98aa8' : '#8fb7c9'} on={i < 2 + a * 5 ? 1 : 0.4} />)}<group ref={o}>{[0, 1, 2, 3, 4].map(i => <group key={i}><Mol kind="O2" s={0.6} tumble={1} rot={i} /></group>)}</group></>
}

export interface S6 { plan: Plan; k: number; d: number; test: boolean; look: number; onD: (d: number) => void }
const LL: V3 = [-3.4, -2.9, 2.2]
export default function Scene6({ plan, k, d, test, look, onD }: S6) {
  const a = ALGAE[plan] * seg(k, 0.15, 0.7), dead = plan === 'n300' ? seg(k, 0.45, 0.8) : 0, sick = plan === 'n300' ? seg(k, 0.78, 1) : 0, ox = seg(k, 0.6, 1), P = planOf(plan), load = plan === 'n300' ? 70 : plan === 'n150' ? 18 : 9
  const o2 = lerp(9 - 1.5 * d / DEPTH, oxygenAt(plan, d), ox), op = (v: boolean) => ({ opacity: v ? 1 : 0 }), cls = 'scene-tag -translate-y-1/2 transition-opacity'
  const labels: Label[] = [
    { id: 'in', at: [-5.2, 0.9, -2], ax: 0.5, className: cls, style: op(k > 0 && k < 0.5), children: plan === 'buffer' ? '缓冲带截掉一半，少多了' : '上游田里的硝酸根进湖' },
    { id: 'al', at: [-0.6, 1.0, -4], ax: 0.5, className: cls, style: op(plan === 'n300' && k > 0.5 && !look), children: '藻类疯长，盖住水面' },
    { id: 'w', at: [-5.2, BED + 0.9, 0.2], ax: 0.5, className: cls, style: op(plan === 'n300' && k > 0.7 && !look), children: '照不到光，水草死了' },
    { id: 't', at: [5.95, 2.75, -0.9], ax: 0.5, className: `${cls} key`, style: op(test), children: <><small>氮升高</small>{P.c.toFixed(2)} mg/L</> },
    { id: 'p', at: [BX + 0.35, -Math.max(0.35, d * M), 0], ax: 0, className: cls, children: <>{d.toFixed(1)} m，氧 {o2.toFixed(1)}</> },
    { id: 'l', at: [LL[0], LL[1] - 2.15, LL[2]], ax: 0.5, className: `${cls} key`, style: op(look > 0.5), children: a > 0.5 ? '细菌分解死藻，耗掉氧气' : '死藻少，耗氧也少' },
    { id: 'm', at: [0.8, BED - 0.8, 0.1], ax: 0.5, className: 'scene-name', name: true, children: '湖底的淤泥' },
  ]
  return <Spot at="lake" labels={labels}><At place="lake">
    <Body a={a} /><Shafts a={a} /><Weeds dead={dead} /><Fish sick={sick} /><Scum a={plan === 'n300' ? seg(a, 0.45, 0.95) : 0} />
    <Water w={60} d={25.5} y={0} color={new THREE.Color('#5a8f9a').lerp(new THREE.Color('#6f962c'), a)} opacity={0.93} tile={7} ripple={0.28} />
    <Oxygen plan={plan} k={ox} />
    <Dots n={70} size={0.075} speed={i => 0.16 + (i % 5) * 0.02} color={() => C.NO3} order={9} path={(i, u, o) => { const z = -1.1 - (i % 7) * 0.2; o.set(-11 + u * (9 + (i % 9) * 1.2), -0.2 - u * ((i * 0.618) % 1) * 2.6, z); return k > 0.02 && k < 0.62 && i < load ? Math.min(1, (1 - u) * 5) : 0.0001 }} />
    <Dots n={90} size={0.06} speed={i => 0.07 + (i % 5) * 0.012} color={i => (i % 3 ? '#7d8a34' : '#8f7a3a')} order={8} path={(i, u, o) => { o.set(-8 + ((i * 0.618) % 1) * 16 + Math.sin(u * 8 + i) * 0.16, -0.15 + u * (BED + 0.2), -0.2 - (i % 6) * 0.4); return i < 90 * seg(a, 0.2, 1) * seg(k, 0.5, 0.75) ? 1 : 0.0001 }} />
    <Pier a={a} test={test} /><Buoy d={d} o2={o2} onD={onD} />
    <Lens at={LL} r={1.95} from={[-1.0, BED + 0.02, 0.2]} k={look}><Decay a={a} /></Lens>
  </At></Spot>
}
