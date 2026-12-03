// 激素调节和稳态 · 第 6 课的场景：体温观察舱。铝合金框的玻璃舱里站着半透明的受检者，舱外一块放大的皮肤剖面、一块读数屏（产热量、散热量两根柱子）。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Led, Metal, Painted, mergeParts, type Label, type Part } from '@/lab-kit'
import { STAND_Y, Standing, standGen } from './body'
import { Flow, swelling } from './flow'
import { useJob } from './job'
import { rng, type V3 } from './kit'
import { canvasTex, clearGlass, wet } from './mats'
import { BODY_T, type Env } from './physics'
import { curveOf } from './sdf'
import { Skin } from './skin'
import { Beam } from './scene4'
import { Room, X } from './world'

const CX = X.six - 4.6, W = 9.4, HH = 19.4, D = 7.4, FL = 0.7
const SK: V3 = [X.six + 6.4, 10.4, 0], SCR: V3 = [X.six + 6.4, 4.5, 0.4]
const b = (p: V3, s: V3, c: string): Part => ({ p, s, c })

function Chamber({ env }: { env: Env }) {
  const g = useMemo(() => {
    const A = '#c9d0d1', K = '#5f6b70', f: Part[] = []
    for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) f.push(b([x, HH / 2, z], [0.42, HH, 0.42], A))
    for (const y of [0.35, HH - 1.2]) { for (const z of [-D / 2, D / 2]) f.push(b([0, y, z], [W, 0.5, 0.42], A)); for (const x of [-W / 2, W / 2]) f.push(b([x, y, 0], [0.42, 0.5, D], A)) }
    f.push(b([0, HH - 0.2, 0], [W + 0.6, 1.5, D + 0.6], '#dfe4e3'), b([0, 0.3, 0], [W, 0.5, D], '#8d989b'))
    // 后壁的保温板、出风口格栅、加热管的反光罩
    f.push(b([0, HH / 2, -D / 2 - 0.1], [W - 0.4, HH - 1, 0.3], '#33444f')); for (let i = 0; i < 12; i++) f.push(b([0, 13.6 + i * 0.28, -D / 2 + 0.12], [5.2, 0.1, 0.16], K))
    f.push(b([0, 15.2, -D / 2 + 0.06], [5.7, 3.9, 0.1], '#1b262d'))
    // 门框、合页、把手
    for (const x of [-3.3, 3.3]) f.push(b([x, 9.3, D / 2 + 0.16], [0.26, 16.6, 0.2], '#2a3439')); for (const y of [1.1, 17.5]) f.push(b([0, y, D / 2 + 0.16], [6.8, 0.26, 0.2], '#2a3439'))
    for (const y of [3.2, 15.4]) f.push(b([-3.5, y, D / 2 + 0.3], [0.5, 1.1, 0.26], '#8d989b'))
    return mergeParts(f)
  }, [])
  const frost = useMemo(() => canvasTex(512, 1024, c => {
    const r = rng(4); c.clearRect(0, 0, 512, 1024)
    const dot = (x: number, y: number, R: number, a: number) => { const q = c.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(235,246,255,${a})`); q.addColorStop(1, 'rgba(235,246,255,0)'); c.fillStyle = q; c.fillRect(x - R, y - R, R * 2, R * 2) }
    for (let i = 0; i < 620; i++) { const e = r(), d = Math.pow(r(), 2.4) * 120; const [x, y] = e < 0.3 ? [d, r() * 1024] : e < 0.6 ? [512 - d, r() * 1024] : e < 0.85 ? [r() * 512, 1024 - d * 1.3] : [r() * 512, d]; dot(x, y, 14 + r() * 34, 0.2) }
    c.strokeStyle = 'rgba(245,252,255,0.5)'; c.lineWidth = 1.2; for (let i = 0; i < 150; i++) { const x = r() < 0.5 ? r() * 70 : 512 - r() * 70, y = r() * 1024; for (let k = 0; k < 5; k++) { const a = k * 1.256 + r(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 18 * r(), y + Math.sin(a) * 18 * r()); c.stroke() } }
  }), [])
  const m = useMemo(() => ({ glass: clearGlass(0.035, 0.35), frost: new THREE.MeshBasicMaterial({ map: frost, transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide }), bar: new THREE.MeshBasicMaterial({ color: '#39434a', toneMapped: false }), wash: new THREE.MeshBasicMaterial({ color: '#5fb4ff', transparent: true, opacity: 0, depthWrite: false }) }), [frost])
  const L = useRef<THREE.PointLight>(null), k = useRef({ c: 0, h: 0 })
  useFrame((_, dt) => {
    const a = 1 - Math.exp(-Math.min(dt, 0.05) / 0.8), q = k.current; q.c += ((env === 5 ? 1 : 0) - q.c) * a; q.h += ((env === 38 ? 1 : 0) - q.h) * a
    m.frost.opacity = 0.95 * q.c; m.bar.color.set('#39434a').lerp(HOT, q.h); m.wash.color.set(q.h > q.c ? '#ff9a52' : '#63b6ff'); m.wash.opacity = 0.13 * Math.max(q.c, q.h)
    if (L.current) { L.current.color.set('#fff2dc').lerp(COLD, q.c).lerp(HOTL, q.h); L.current.intensity = 70 + 40 * q.h + 30 * q.c }
  })
  return <group position={[CX, 0, 0]}>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.45} metal={0.3} /></mesh>
    {[10.6, 11.4, 12.2].map(y => <mesh key={y} position={[0, y, -D / 2 + 0.35]} rotation-z={Math.PI / 2} material={m.bar}><cylinderGeometry args={[0.11, 0.11, 5.6, 14]} /></mesh>)}
    <mesh position={[0, 9.3, -D / 2 + 0.4]} material={m.wash}><planeGeometry args={[W - 0.5, 17]} /></mesh>
    <pointLight ref={L} position={[0, 15.5, 3.2]} intensity={70} distance={26} decay={1.7} />
    <mesh position={[0, 17.55, 0]} rotation-x={Math.PI / 2}><planeGeometry args={[5, 1.2]} /><meshBasicMaterial color="#fff6e4" side={THREE.DoubleSide} /></mesh>
    {/* 出风口吹出来的冷雾 */}
    <Flow path={[[-1.8, 14.8, -2.6], [-2.6, 12.5, -0.5], [-3.4, 7, 1], [-3, 2, 1.4]]} n={34} density={env === 5 ? 1 : 0} speed={0.16} size={0.1} color="#e6f4ff" spread={0.9} seed={21} glow={1} />
    <Flow path={[[1.8, 14.8, -2.6], [2.6, 12.5, -0.5], [3.4, 7, 1], [3, 2, 1.4]]} n={34} density={env === 5 ? 1 : 0} speed={0.16} size={0.1} color="#e6f4ff" spread={0.9} seed={22} glow={1} />
    {/* 玻璃：前门、两侧 */}
    <mesh position={[0, 9.3, D / 2 + 0.1]} material={m.glass} renderOrder={12}><boxGeometry args={[W - 0.4, 16.9, 0.12]} /></mesh>
    {[-W / 2, W / 2].map(x => <mesh key={x} position={[x, 9.3, 0]} rotation-y={Math.PI / 2} material={m.glass} renderOrder={12}><boxGeometry args={[D - 0.4, 16.9, 0.12]} /></mesh>)}
    <mesh position={[0, 9.3, D / 2 + 0.2]} material={m.frost} renderOrder={13}><planeGeometry args={[W - 0.5, 16.8]} /></mesh>
    <mesh position={[3.0, 9, D / 2 + 0.62]} castShadow><capsuleGeometry args={[0.13, 2.6, 8, 16]} /><Metal kind="chrome" /></mesh>
    {[7.8, 10.2].map(y => <mesh key={y} position={[3.0, y, D / 2 + 0.4]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.1, 0.1, 0.5, 12]} /><Metal kind="chrome" /></mesh>)}
    {/* 舱顶的环境温度屏 */}
    <RoundedBox args={[4.4, 1.25, 0.3]} radius={0.1} position={[0, HH - 0.2, D / 2 + 0.42]}><meshPhysicalMaterial color="#0d1316" roughness={0.25} clearcoat={1} /></RoundedBox>
    <Led text={`${env}℃`} w={3} h={1.1} position={[0, HH - 0.2, D / 2 + 0.58]} />
  </group>
}
const HOT = new THREE.Color('#ff6a2a').multiplyScalar(1.6), COLD = new THREE.Color('#9fd0ff'), HOTL = new THREE.Color('#ffb070')

/** 身上的皮肤血管：沿四肢和躯干，跟着变粗变细 */
function SkinVessels({ swell }: { swell: number }) {
  const g = useMemo(() => {
    const P: V3[][] = []
    for (const s of [-1, 1]) P.push([[s * 1.9, 4.4, 0.45], [s * 2.35, 3.0, 0.5], [s * 2.55, 1.4, 0.22], [s * 2.7, 0.2, 0.3], [s * 2.75, -0.8, 0.5]], [[s * 2.3, 3.4, 0.5], [s * 2.7, 2.2, 0.25], [s * 2.82, 1.0, 0.1], [s * 2.85, -0.4, 0.35]], [[s * 0.6, 0.2, 1.0], [s * 0.85, -1.2, 0.82], [s * 0.7, -3.0, 0.62], [s * 0.85, -4.6, 0.62], [s * 0.75, -6.5, 0.35], [s * 0.95, -8.3, 0.22]], [[s * 1.1, -1.0, 0.75], [s * 1.35, -2.8, 0.4], [s * 1.2, -4.6, 0.5], [s * 1.2, -6.4, 0.22], [s * 1.05, -8.0, 0.2]], [[s * 0.35, 4.6, 0.6], [s * 0.9, 3.9, 1.15], [s * 1.2, 2.8, 1.05], [s * 0.9, 1.5, 0.98], [s * 0.6, 0.4, 1.0]], [[s * 0.3, 5.4, 0.42], [s * 0.52, 6.4, 0.6], [s * 0.6, 7.2, 0.6], [s * 0.4, 7.8, 0.5]])
    return mergeGeometries(P.map(p => new THREE.TubeGeometry(curveOf(p), 50, 0.05, 8)))
  }, [])
  const m = useMemo(() => swelling(wet('#e8383c', { emissive: new THREE.Color('#c4161c'), emissiveIntensity: 0.4 })), []), k = useRef(0)
  useFrame((_, dt) => { k.current += (swell - k.current) * (1 - Math.exp(-Math.min(dt, 0.05) / 0.55)); m.u.uSwell.value = k.current * (k.current > 0 ? 0.055 : 0.032); m.mat.emissiveIntensity = 0.4 + 0.5 * k.current })
  return <mesh geometry={g} material={m.mat} />
}
/** 身上的汗珠：撒在身体表面朝前的地方 */
function Sweat({ k }: { k: number }) {
  const geo = useJob('stand', standGen), ref = useRef<THREE.InstancedMesh>(null), N = 170, cur = useRef(0)
  const at = useMemo(() => { if (!geo) return null; const p = geo.attributes.position, n = geo.attributes.normal, r = rng(6), o: { p: V3; s: number; d: number }[] = []; let guard = 0; while (o.length < N && guard++ < 20000) { const i = Math.floor(r() * p.count); if (n.getZ(i) < 0.15 || p.getY(i) < -7.5) continue; o.push({ p: [p.getX(i), p.getY(i), p.getZ(i)], s: 0.045 + r() * 0.05, d: r() }) } return o }, [geo])
  useFrame(({ clock }, dt) => { cur.current += (k - cur.current) * (1 - Math.exp(-Math.min(dt, 0.05) / 0.9)); const m = ref.current; if (!m || !at) return; const M = new THREE.Matrix4(), t = clock.elapsedTime; at.forEach((e, i) => { const u = (t * 0.1 + e.d) % 1, s = e.s * cur.current * Math.min(1, u * 3) + 1e-5; M.makeScale(s, s * 1.2, s); M.setPosition(e.p[0], e.p[1] - Math.max(0, u - 0.6) * 1.3, e.p[2]); m.setMatrixAt(i, M) }); m.instanceMatrix.needsUpdate = true })
  return <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false} renderOrder={10}><sphereGeometry args={[1, 10, 8]} /><meshPhysicalMaterial color="#d8f2ff" emissive="#8fd2ff" emissiveIntensity={0.5} roughness={0.05} clearcoat={1} /></instancedMesh>
}
/** 读数屏：两根并排的柱子 */
function Screen({ make, lose }: { make: number; lose: number }) {
  const { c, t } = useMemo(() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, t } }, [])
  const a = Math.round(make), l = Math.round(lose)
  useEffect(() => {
    const g = c.getContext('2d')!; g.fillStyle = '#0c171d'; g.fillRect(0, 0, 1024, 512); const F = '"PingFang SC", "Microsoft YaHei", sans-serif', X0 = 250, SC = 3.5
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3; g.setLineDash([12, 10]); g.beginPath(); g.moveTo(X0 + 100 * SC, 40); g.lineTo(X0 + 100 * SC, 430); g.stroke(); g.setLineDash([])
    g.textBaseline = 'middle'
    ;([['产热量', a, '#ff9a4a', 80], ['散热量', l, '#58b7ff', 260]] as const).forEach(([n, v, col, y]) => { g.fillStyle = '#e8f0f2'; g.font = `600 56px ${F}`; g.textAlign = 'left'; g.fillText(n, 40, y + 60); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(X0, y, 170 * SC, 120); g.fillStyle = col; g.fillRect(X0, y, v * SC, 120); g.fillStyle = '#ffffff'; g.font = `700 76px ${F}`; g.textAlign = 'right'; g.fillText(String(v), X0 + v * SC - 18, y + 64) })
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.font = `500 38px ${F}`; g.textAlign = 'center'; g.fillText('100', X0 + 100 * SC, 462); g.textAlign = 'left'; g.fillText('相对值', 40, 462); t.needsUpdate = true
  }, [a, l, c, t])
  return <group position={SCR}>
    <RoundedBox args={[10.2, 5.5, 0.5]} radius={0.2} smoothness={4} castShadow><meshPhysicalMaterial color="#2a343a" roughness={0.4} clearcoat={0.4} /></RoundedBox>
    <mesh position-z={0.27}><planeGeometry args={[9.7, 4.95]} /><meshBasicMaterial map={t} toneMapped={false} /></mesh>
    {[-3.2, 3.2].map(x => <mesh key={x} position={[x, -3.4, -0.2]} castShadow><cylinderGeometry args={[0.16, 0.16, 2.2, 16]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
    <RoundedBox args={[9, 0.3, 2.6]} radius={0.12} position={[0, -4.35, 0]} castShadow><meshStandardMaterial color="#39454b" roughness={0.5} /></RoundedBox>
  </group>
}
export interface Props6 { env: Env; make: number; lose: number; swell: number; sweat: number; shiver: boolean; nerve: boolean; hormone: boolean }
export function Exhibit6(q: Props6) {
  const cold = q.env === 5 && q.nerve
  const hot = q.env === 38 && q.nerve
  const from = useMemo<V3>(() => [CX + 2.7, FL + STAND_Y + 0.4, 0.4], []), to = useMemo<V3>(() => [SK[0] - 2, SK[1] + 1.8, SK[2]], [])
  return <>
    <Chamber env={q.env} />
    <Standing position={[CX, FL + STAND_Y, 0]} look={{ show: ['brain', 'hypo', 'heart', 'thy', 'adr', 'kidney', 'liver', 'stomach'], dim: 0.5, hi: { hypo: q.env !== 25 ? 1 : 0.3, thy: q.hormone && q.env === 5 ? 1 : 0, adr: q.hormone && q.env === 5 ? 1 : 0 }, tint: hot ? '#ff8f7a' : '#cfe4ff', tintK: hot ? 0.55 : cold ? 0.5 : 0, shiver: q.shiver, beat: q.env === 25 ? 1.1 : 1.5 }}>
      <SkinVessels swell={q.swell} /><Sweat k={q.sweat} />
    </Standing>
    <Beam from={from} to={to} r={3.4} />
    <group position={SK}><Skin swell={q.swell} sweat={q.sweat} cold={cold} shiver={q.shiver} /></group>
    <Screen make={q.make} lose={q.lose} />
  </>
}
export default function Scene6(q: Props6) {
  const cold = q.env === 5 && q.nerve
  const up = (p: V3): V3 => [SK[0] + p[0], SK[1] + p[1], SK[2] + p[2]]
  const labels: Label[] = [
    { id: 'v', at: up([-5.3, 2.4, 1.5]), ax: 1, className: `scene-tag -translate-y-1/2 ${q.nerve && q.env !== 25 ? 'key' : ''}`, children: <><small>皮肤血管</small>{q.swell < -0.1 ? '收缩' : q.swell > 0.1 ? '舒张' : '平常'}</> },
    { id: 's', at: up([3.0, 6.2, 1.5]), ax: 0.5, className: `scene-tag -translate-y-1/2 ${q.sweat > 0.1 ? 'key' : ''}`, children: <><small>汗腺</small>{q.sweat > 0.1 ? '分泌增加' : cold ? '分泌减少' : '平常'}</> },
    { id: 'm', at: up([-0.5, -0.75, 1.8]), ax: 0.5, className: `scene-tag -translate-y-1/2 ${q.shiver ? 'key' : ''}`, children: <><small>骨骼肌</small>{q.shiver ? '战栗' : '平常'}</> },
    { id: 'g', at: [CX - 2.6, 14.9, 2], ax: 0.9, className: 'scene-tag key -translate-y-1/2', style: { opacity: q.hormone && q.env === 5 ? 1 : 0 }, children: '甲状腺激素增加' },
    { id: 'a', at: [CX - 2.6, 11.6, 2], ax: 0.9, className: 'scene-tag key -translate-y-1/2', style: { opacity: q.hormone && q.env === 5 ? 1 : 0 }, children: '肾上腺素增加' },
    { id: 't', at: [CX + 0.2, FL + 0.9, 4], ax: 0.5, className: 'scene-tag -translate-y-1/2', children: <><small>体温</small>{BODY_T.toFixed(1)} ℃</> },
    { id: 'n', at: up([-3.6, 5.9, 1]), ax: 0.5, name: true, className: 'scene-name', children: '前臂皮肤的剖面（放大）' },
  ]
  return <Room at="six" labels={labels}><Exhibit6 {...q} /></Room>
}
