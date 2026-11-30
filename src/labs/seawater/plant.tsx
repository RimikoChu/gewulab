// 工厂里的设备：通用的零件（剖开的容器、接管、人孔、平台梯子、焊缝、裙座、塔、泵和循环槽），
// 以及漂白液工段的碱液吸收塔、提溴工段的酸化氯化罐、吹出塔、吸收塔、蒸馏釜和冷凝器。提镁工段在 magnesium.tsx。单位 m。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal, Painted, bolts, disc, lathe, mergeParts, shell, type Part } from '@/lab-kit'
import { gratingTex, hatchTex, jacketTex, packingTex, paintTex, rep } from './mats'
import { backHalf, box, cyl, deckGeo, frontHalf, headPts, ladderParts, pipeGeo, platformParts, rng, type RY, type V3 } from './parts'
import { ABS, BLEACH, BLOW, BRT, BTANK, COND, RACK, RECV, STILL } from './layout'

// ---------- 材质 ----------
export type MatP = { color?: string; map?: THREE.Texture; metalness?: number; roughness?: number; envMapIntensity?: number; emissive?: THREE.Color | string }
/** 漆过的钢板：带焊缝和流痕的贴图，按米铺 */
export const usePaint = (color: string, seed = 3): MatP => useMemo(() => ({ map: rep(paintTex(color, seed), 0.45, 0.4), roughness: 0.55, metalness: 0.25 }), [color, seed])
export const useJacket = (): MatP => useMemo(() => ({ map: rep(jacketTex(), 0.5, 0.8), color: '#b9bec2', metalness: 0.6, roughness: 0.46, envMapIntensity: 0.7 }), [])
export const useHatch = (): MatP => useMemo(() => ({ map: rep(hatchTex(), 3, 3), roughness: 0.7, metalness: 0.2 }), [])
export const Paint = ({ color, rough = 0.5 }: { color: string; rough?: number }) => <meshPhysicalMaterial color={color} roughness={rough} metalness={0.2} clearcoat={0.35} clearcoatRoughness={0.4} />

// ---------- 通用零件 ----------
/** 给外壁的截面线（从下往上）向里收 t，合成一个闭合的截面多边形 */
export function wallPoly(outer: RY[], t: number): RY[] {
  const n = outer.length, sn: RY[] = []
  for (let i = 0; i < n - 1; i++) { const dr = outer[i + 1][0] - outer[i][0], dy = outer[i + 1][1] - outer[i][1], l = Math.hypot(dr, dy) || 1; sn.push([dy / l, -dr / l]) }
  const inner: RY[] = outer.map(([r, y], i) => {
    const a = sn[Math.max(0, i - 1)], b = sn[Math.min(n - 2, i)], k = t / Math.max(0.25, 1 + a[0] * b[0] + a[1] * b[1])
    return [r < 1e-9 ? 0 : Math.max(0, r - (a[0] + b[0]) * k), y - (a[1] + b[1]) * k]
  })
  return [...outer, ...inner.reverse()]
}
/** 一层有厚度的壳，分前后两半：cut 时只留后半边，露出剖面。skin 是壳面的材质，section 是剖面的材质 */
export function Vessel({ outer, t, cut = false, skin, section, segs = 44 }: { outer: RY[]; t: number; cut?: boolean; skin: MatP; section: MatP; segs?: number }) {
  const g = useMemo(() => { const p = wallPoly(outer, t); return [backHalf(p, segs), frontHalf(p, segs)] }, [outer, t, segs])
  const mats = <><meshStandardMaterial attach="material-0" {...skin} /><meshStandardMaterial attach="material-1" side={THREE.DoubleSide} {...section} /></>
  return <>
    <mesh geometry={g[0]} castShadow receiveShadow>{mats}</mesh>
    {!cut && <mesh geometry={g[1]} castShadow receiveShadow>{mats}</mesh>}
  </>
}
/** 设备里面一层实心的东西（催化剂层、填料层、隔板）：只画后半边，剖面朝镜头。top 是顶面和侧面的材质，face 是剖面的材质 */
export function Layer({ r0 = 0, r1, ya, yb, top, face }: { r0?: number; r1: number; ya: number; yb: number; top: MatP; face: MatP }) {
  const g = useMemo(() => backHalf([[r0, ya], [r1, ya], [r1, yb], [r0, yb]], 36), [r0, r1, ya, yb])
  return <mesh geometry={g} receiveShadow castShadow><meshStandardMaterial attach="material-0" {...top} /><meshStandardMaterial attach="material-1" side={THREE.DoubleSide} {...face} /></mesh>
}
/** 一段带法兰的接管：从设备壁上的 at 点沿 dir 伸出 len，半径 r */
export function Stub({ at, dir, r, len = 0.7, color = '#8f9498' }: { at: V3; dir: V3; r: number; len?: number; color?: string }) {
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()), [dir])
  const g = useMemo(() => ({ fl: disc(r + 0.16, 0.12, { hole: r * 0.7 }), nb: bolts(Math.max(8, Math.round(r * 28)), r + 0.09, 0.07, 0.05) }), [r])
  return <group position={at} quaternion={q}>
    <mesh position-y={len / 2} castShadow><cylinderGeometry args={[r, r, len, 24]} /><Paint color={color} /></mesh>
    <mesh geometry={g.fl} position-y={len - 0.12} castShadow><Paint color={color} /></mesh>
    <mesh geometry={g.nb} position-y={len} castShadow><Metal kind="steel" grain="cast" /></mesh>
  </group>
}
/** 人孔：一段短接管加一块用螺栓压紧的盲板，朝 dir */
export function Manhole({ at, dir, r = 0.42 }: { at: V3; dir: V3; r?: number }) {
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()), [dir])
  const g = useMemo(() => ({ cover: disc(r + 0.14, 0.07), nb: bolts(16, r + 0.07, 0.06, 0.05) }), [r])
  return <group position={at} quaternion={q}>
    <mesh position-y={0.12} castShadow><cylinderGeometry args={[r, r, 0.3, 28]} /><Paint color="#7d8388" /></mesh>
    <mesh geometry={g.cover} position-y={0.27} castShadow><Paint color="#8b9095" /></mesh>
    <mesh geometry={g.nb} position-y={0.34} castShadow><Metal kind="steel" grain="cast" /></mesh>
    <mesh position={[r * 0.5, 0.39, 0]} castShadow><boxGeometry args={[0.05, 0.1, 0.3]} /><Metal kind="steel" grain="cast" /></mesh>
  </group>
}
/** 一组环形平台（只在后半圈和两侧，前面留给剖面）加护笼直梯。levels 是各层平台的高度，r 是该处设备的半径 */
export function Plats({ levels, ladder = 0.62, w = 1.0, a0 = -0.3, a1 = Math.PI + 0.3 }: { levels: { y: number; r: number }[]; ladder?: number; w?: number; a0?: number; a1?: number }) {
  const g = useMemo(() => {
    const P: Part[] = []
    levels.forEach((l, i) => { P.push(...platformParts(l.r, l.y, a0, a1, w)); P.push(...ladderParts(l.r, Math.PI * (ladder + (i % 2) * 0.06), i ? levels[i - 1].y : 0.3, l.y)) })
    return { parts: mergeParts(P), decks: levels.map(l => deckGeo(l.r, l.y, a0, a1, w)) }
  }, [levels, ladder, w, a0, a1])
  const grate = useMemo(() => rep(gratingTex(), 4, 1), [])
  return <>
    <mesh geometry={g.parts} castShadow><Painted rough={0.55} metal={0.2} /></mesh>
    {g.decks.map((d, i) => <mesh key={i} geometry={d} castShadow receiveShadow><meshStandardMaterial attach="material-0" map={grate} color="#c9c9c0" roughness={0.7} metalness={0.4} /><meshStandardMaterial attach="material-1" color="#6a6a62" /></mesh>)}
  </>
}
/** 环焊缝和加强圈：在各个高度套一道窄环（整圈；剖开时只留后半圈） */
export function Rings({ ys, r, cut, h = 0.1, out = 0.07, color = '#9aa0a4' }: { ys: number[]; r: number; cut: boolean; h?: number; out?: number; color?: string }) {
  const g = useMemo(() => ys.map(y => { const p: RY[] = [[r, y], [r + out, y], [r + out, y + h], [r, y + h]]; return [backHalf(p), frontHalf(p)] }), [ys, r, h, out])
  const m = <><meshStandardMaterial attach="material-0" color={color} metalness={0.5} roughness={0.5} /><meshStandardMaterial attach="material-1" color={color} /></>
  return <>{g.map((p, i) => <group key={i}><mesh geometry={p[0]} castShadow>{m}</mesh>{!cut && <mesh geometry={p[1]} castShadow>{m}</mesh>}</group>)}</>
}
/** 裙座：一圈薄钢板，下面一道基础环，开一个检修孔 */
export function Skirt({ r, y0, color = '#6e7478' }: { r: number; y0: number; color?: string }) {
  const g = useMemo(() => ({ sk: shell([[r * 0.97, 0.3], [r * 0.97, y0]], 0.04), base: disc(r + 0.5, 0.32, { chamfer: 0.05 }), ring: disc(r + 0.16, 0.08, { hole: r * 0.9 }), nb: bolts(Math.round(r * 10), r + 0.08, 0.09, 0.07) }), [r, y0])
  return <>
    <mesh geometry={g.base} receiveShadow castShadow><meshStandardMaterial color="#a8a59d" roughness={0.92} /></mesh>
    <mesh geometry={g.sk} castShadow receiveShadow><Paint color={color} /></mesh>
    <mesh geometry={g.ring} position-y={0.32} castShadow><Paint color={color} /></mesh>
    <mesh geometry={g.nb} position-y={0.4} castShadow><Metal kind="steel" grain="cast" /></mesh>
  </>
}
/** 塔的外形：下封头、筒体、上封头（椭圆封头）的截面线，从底部轴线走到顶部轴线 */
export const towerOuter = (r: number, y0: number, y1: number, k = 0.3): RY[] => [...headPts(r, y0, r * k, -1).reverse(), ...headPts(r, y1, r * k, 1)]

// ---------- 塔 ----------
/** 一座立式的塔：裙座、筒体和封头、焊缝、平台和梯子。children 是塔里的内件，只在剖开时画 */
export function Tower({ at, r, y0, y1, t = 0.08, skin, cut = false, plats, ladder = 0.62, rings, children, extra }: { at: V3; r: number; y0: number; y1: number; t?: number; skin: MatP; cut?: boolean; plats: number[]; ladder?: number; rings?: number[]; children?: ReactNode; extra?: ReactNode }) {
  const hatch = useHatch()
  const outer = useMemo(() => towerOuter(r, y0, y1), [r, y0, y1])
  const levels = useMemo(() => plats.map(y => ({ y, r })), [plats, r])
  const ys = useMemo(() => rings ?? Array.from({ length: Math.floor((y1 - y0) / 2.4) }, (_, i) => y0 + 1.2 + i * 2.4), [rings, y0, y1])
  return <group position={[at[0], 0, at[2]]}>
    <Skirt r={r} y0={y0 + 0.1} />
    <Vessel outer={outer} t={t} cut={cut} skin={skin} section={hatch} />
    <Rings ys={ys} r={r} cut={cut} h={0.06} out={0.025} color="#a4a9ac" />
    <Plats levels={levels} ladder={ladder} />
    {extra}
    {cut && children}
  </group>
}
/** 塔脚的循环槽和泵：一只卧式的小槽、一台离心泵和电机，一根细管沿塔往上 */
export function PumpTank({ at, color }: { at: V3; color: string }) {
  const g = useMemo(() => ({ tank: lathe([[0, -1.3], ...headPts(0.7, -1.0, 0.3, -1).reverse().slice(1), ...headPts(0.7, 1.0, 0.3, 1)]), pump: lathe([[0, -0.16], [0.34, -0.16], [0.38, -0.1], [0.38, 0.1], [0.34, 0.16], [0, 0.16]]), motor: lathe([[0, 0], [0.24, 0], [0.26, 0.03], [0.26, 0.62], [0.2, 0.7], [0, 0.7]]) }), [])
  return <group position={at}>
    <mesh position={[0, 0.2, 0]} receiveShadow castShadow><boxGeometry args={[4.2, 0.4, 1.9]} /><meshStandardMaterial color="#aaa69d" roughness={0.9} /></mesh>
    {[-0.6, 0.6].map(x => <mesh key={x} position={[-0.9 + x, 0.65, 0]} castShadow><boxGeometry args={[0.2, 0.5, 1.3]} /><Paint color="#7c8388" /></mesh>)}
    <mesh geometry={g.tank} position={[-0.9, 1.45, 0]} rotation-z={Math.PI / 2} castShadow receiveShadow><Paint color="#d6d3c6" rough={0.45} /></mesh>
    <mesh position={[-0.9, 2.25, 0]} castShadow><cylinderGeometry args={[0.16, 0.16, 0.4, 16]} /><Paint color={color} /></mesh>
    <mesh geometry={g.pump} position={[1.0, 0.78, 0]} rotation-x={Math.PI / 2} castShadow><Paint color={color} rough={0.4} /></mesh>
    <mesh geometry={g.motor} position={[1.0, 0.78, -0.2]} rotation-x={-Math.PI / 2} castShadow><Paint color="#3e5f7c" rough={0.45} /></mesh>
    <mesh position={[1.0, 1.3, 0]} castShadow><cylinderGeometry args={[0.09, 0.09, 0.7, 14]} /><Paint color={color} /></mesh>
    <mesh position={[0.2, 0.78, 0.0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.1, 0.1, 1.1, 14]} /><Paint color={color} /></mesh>
  </group>
}

// ---------- 看得见的物流 ----------
/** 塔里一段有颜色的气（示意）：从 y0 往上升到 k（0–1）那么高；fade 是从多高开始淡、到多高没了（0–1） */
export function GasColumn({ r, y0, y1, k, color, opacity = 0.32, fade = [1, 1] as [number, number] }: { r: number; y0: number; y1: number; k: number; color: string; opacity?: number; fade?: [number, number] }) {
  const N = 16, ref = useRef<THREE.Group>(null)
  const mats = useMemo(() => Array.from({ length: N }, () => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })), [color])
  useFrame(({ clock }) => {
    mats.forEach((m, i) => {
      const h = (i + 0.5) / N, f = h > fade[1] ? 0 : h < fade[0] ? 1 : 1 - (h - fade[0]) / (fade[1] - fade[0])
      const front = Math.max(0, Math.min(1, (k - h) * N))
      m.opacity = opacity * f * front * (0.85 + 0.15 * Math.sin(clock.elapsedTime * 2.2 + i * 1.7))
    })
  })
  const dh = (y1 - y0) / N
  return <group ref={ref}>{mats.map((m, i) => <mesh key={i} position-y={y0 + dh * (i + 0.5)} material={m} renderOrder={4}><cylinderGeometry args={[r * (0.92 + 0.06 * Math.sin(i * 2.1)), r * (0.92 + 0.06 * Math.sin(i * 2.1 + 2.1)), dh * 1.02, 28, 1, false, Math.PI * 0.02, Math.PI * 0.96]} /></mesh>)}</group>
}
/** 沿管道走的一串光点：表示管里的物料往哪流。pts 是走向，on 是否在流 */
export function FlowDots({ pts, on, color, n = 18, r = 0.14, speed = 3 }: { pts: V3[]; on: boolean; color: string; n?: number; r?: number; speed?: number }) {
  const curve = useMemo(() => { const c = new THREE.CurvePath<THREE.Vector3>(); for (let i = 1; i < pts.length; i++) c.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i - 1]), new THREE.Vector3(...pts[i]))); return c }, [pts])
  const len = useMemo(() => curve.getLength(), [curve])
  const mesh = useRef<THREE.InstancedMesh>(null), st = useRef({ t: 0, k: 0 }), o = useMemo(() => new THREE.Object3D(), []), v = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, d) => {
    const m = mesh.current; if (!m) return
    const dt = Math.min(d, 1 / 30), s = st.current
    s.t += dt * speed; s.k += ((on ? 1 : 0) - s.k) * (1 - Math.exp(-dt / 0.3))
    m.visible = s.k > 0.02; if (!m.visible) return
    for (let i = 0; i < n; i++) {
      const u = ((s.t / len + i / n) % 1 + 1) % 1
      curve.getPointAt(u, v); o.position.copy(v); o.scale.setScalar(r * s.k * Math.min(1, u * 12, (1 - u) * 12)); o.updateMatrix(); m.setMatrixAt(i, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, n]} frustumCulled={false} renderOrder={12}><sphereGeometry args={[1, 12, 10]} /><meshBasicMaterial color={color} toneMapped={false} depthTest={false} transparent opacity={0.95} /></instancedMesh>
}
/** 塔里从喷淋头淋下来的液滴（只在后半边）：从 top 落到 bot；on 是否在淋 */
export function Rain({ at, r, top, bot, on, color = '#cfe3ea', n = 110 }: { at: V3; r: number; top: number; bot: number; on: boolean; color?: string; n?: number }) {
  const seeds = useMemo(() => { const f = rng(23); return Array.from({ length: n }, () => { const a = Math.PI + f() * Math.PI, q = Math.sqrt(f()) * r; return { x: Math.cos(a) * q, z: -Math.abs(Math.sin(a) * q) - 0.08, u: f(), v: 2.2 + f() * 1.4 } }) }, [r, n])
  const mesh = useRef<THREE.InstancedMesh>(null), k = useRef(0), o = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, d) => {
    const m = mesh.current; if (!m) return
    const dt = Math.min(d, 1 / 30)
    k.current += ((on ? 1 : 0) - k.current) * (1 - Math.exp(-dt / 0.5))
    m.visible = k.current > 0.02; if (!m.visible) return
    seeds.forEach((p, i) => { p.u = (p.u + dt * p.v / (top - bot)) % 1; o.position.set(at[0] + p.x, top - (top - bot) * p.u, at[2] + p.z); o.scale.set(0.022 * k.current, 0.09 * k.current, 0.022 * k.current); o.updateMatrix(); m.setMatrixAt(i, o.matrix) })
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, n]} frustumCulled={false} renderOrder={5}><sphereGeometry args={[1, 8, 8]} /><meshBasicMaterial color={color} toneMapped={false} transparent opacity={0.85} depthWrite={false} /></instancedMesh>
}
/** 剖开的容器里的一层液体（后半边，剖面朝镜头）：半径 r，从 ya 到 yb */
export function LiquidLayer({ r, ya, yb, color, opacity = 0.82, glow = 0 }: { r: number; ya: number; yb: number; color: string; opacity?: number; glow?: number }) {
  const g = useMemo(() => backHalf([[0, ya], [r, ya], [r, yb], [0, yb]], 40), [r, ya, yb])
  const m = <><meshStandardMaterial attach="material-0" color={color} emissive={color} emissiveIntensity={glow} roughness={0.12} transparent opacity={opacity} envMapIntensity={0.8} /><meshStandardMaterial attach="material-1" color={color} emissive={color} emissiveIntensity={glow * 0.6} roughness={0.35} transparent opacity={opacity} side={THREE.DoubleSide} /></>
  return <mesh geometry={g} renderOrder={3}>{m}</mesh>
}
/** 一根管子：沿折线走，拐角是弯头；两头各一片法兰 */
export function Pipe({ pts, r, color = '#9aa0a4' }: { pts: V3[]; r: number; color?: string }) {
  const g = useMemo(() => {
    const flange = (p: V3, q: V3) => { const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), f = disc(r * 1.6, Math.max(0.04, r * 0.3)); f.translate(0, -0.02, 0); f.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); f.translate(...p); return f }
    return { body: pipeGeo(pts, r), ends: [flange(pts[0], pts[1]), flange(pts[pts.length - 1], pts[pts.length - 2])] }
  }, [pts, r])
  return <>
    <mesh geometry={g.body} castShadow receiveShadow><meshStandardMaterial color={color} roughness={0.45} metalness={0.4} /></mesh>
    {g.ends.map((e, i) => <mesh key={i} geometry={e} castShadow><meshStandardMaterial color={color} roughness={0.5} metalness={0.4} /></mesh>)}
  </>
}
/** 一个立式储罐：平底、锥顶，罐身漆白，一道道环焊缝，侧面一架爬梯。cut 时朝镜头剖开；children 是罐里的东西 */
export function Tank({ at, r, h, y0 = 0.4, cut = false, color = '#d9d6cc', children }: { at: V3; r: number; h: number; y0?: number; cut?: boolean; color?: string; children?: ReactNode }) {
  const skin = usePaint(color, 41), hatch = useHatch()
  const outer = useMemo<RY[]>(() => [[0, y0], [r, y0], [r, y0 + h], [r * 0.25, y0 + h + r * 0.28], [0, y0 + h + r * 0.3]], [r, h, y0])
  const g = useMemo(() => ({ base: disc(r + 0.3, y0, { chamfer: 0.04 }), lad: mergeParts(ladderParts(r, Math.PI * 0.12, y0, y0 + h)), rail: mergeParts(platformParts(r * 0.6, y0 + h + r * 0.18, 0, Math.PI, 0.5)) }), [r, h, y0])
  const ys = useMemo(() => Array.from({ length: Math.floor(h / 1.6) }, (_, i) => y0 + 1.6 * (i + 1)), [h, y0])
  return <group position={at}>
    <mesh geometry={g.base} receiveShadow castShadow><meshStandardMaterial color="#a8a59d" roughness={0.92} /></mesh>
    <Vessel outer={outer} t={0.05} cut={cut} skin={skin} section={hatch} />
    <Rings ys={ys} r={r} cut={cut} h={0.05} out={0.02} color="#b9b6ad" />
    <mesh geometry={g.lad} castShadow><Painted rough={0.55} metal={0.2} /></mesh>
    {cut && children}
  </group>
}

// ---------- 漂白液工段 ----------
/** 碱液吸收塔：塔底进氯气，塔顶淋氢氧化钠溶液，中间是瓷环填料。k 0–1 氯气通到哪；剖开时看得见氯气走到一半就没了颜色 */
export function BleachTower({ cut = false, k = 0 }: { cut?: boolean; k?: number }) {
  const B = BLEACH, skin = usePaint('#9fb6a2', 51), ri = B.r - 0.08
  const pack = useMemo(() => ({ map: rep(packingTex(), 0.32, 0.32), color: '#c9c2b4', roughness: 0.85 }), [])
  const plats = useMemo(() => [5.2, 9.6], [])
  return <>
    <Tower at={[B.x, 0, B.z]} r={B.r} y0={B.y0} y1={B.y1} skin={skin} cut={cut} plats={plats} ladder={0.3}
      extra={<>
        <Stub at={[-B.r + 0.04, 2.4, 0]} dir={[-1, 0, 0]} r={0.26} len={0.5} color="#b9b06a" />
        <Stub at={[0, B.y1 + B.r * 0.3 - 0.05, 0]} dir={[0, 1, 0]} r={0.2} len={0.4} color="#8fa892" />
        <Stub at={[B.r - 0.04, 9.0, 0]} dir={[1, 0, 0]} r={0.12} len={0.5} color="#5f86b8" />
        {!cut && <Manhole at={[0, 3.6, B.r - 0.03]} dir={[0, 0, 1]} r={0.32} />}
      </>}>
      <Layer r1={ri} ya={3.4} yb={8.2} top={pack} face={pack} />
      <LiquidLayer r={ri} ya={B.y0 + 0.05} yb={B.y0 + 0.9} color="#d6e4c8" opacity={0.75} />
      <Rain at={[0, 0, 0]} r={ri - 0.2} top={8.9} bot={8.25} on={k > 0} color="#dfe9f2" n={40} />
      <Rain at={[0, 0, 0]} r={ri - 0.2} top={3.3} bot={B.y0 + 0.95} on={k > 0} color="#dfe9f2" n={40} />
      <GasColumn r={ri - 0.05} y0={B.y0 + 0.95} y1={B.y1 - 0.3} k={k} color="#c4d33a" opacity={0.5} fade={[0.22, 0.5]} />
    </Tower>
    <Tank at={[BTANK.x, 0, BTANK.z]} r={BTANK.r} h={BTANK.h} color="#d7dde0" />
    <Pipe pts={[[B.x + B.r + 0.4, 1.0, B.z], [BTANK.x - BTANK.r - 0.1, 1.0, B.z], [BTANK.x - BTANK.r - 0.1, 1.0, BTANK.z]]} r={0.1} color="#5f86b8" />
    <Pipe pts={[[B.x - B.r - 0.46, 2.4, B.z], [B.x - 2.6, 2.4, B.z], [B.x - 2.6, RACK.y[0] + 0.3, B.z], [B.x - 2.6, RACK.y[0] + 0.3, RACK.z + 1.0]]} r={0.2} color="#b9b06a" />
  </>
}

// ---------- 提溴工段 ----------
/** br 是提溴开车进到哪：0–1 第一次通氯气，1–2 吹出并吸收，2–3 再氧化并蒸馏 */
const k1 = (br: number) => Math.max(0, Math.min(1, br)), k2 = (br: number) => Math.max(0, Math.min(1, br - 1)), k3 = (br: number) => Math.max(0, Math.min(1, br - 2))
const mix = (a: string, b: string, k: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, k))).getHexString()}`
export const BR_COL = { sea: '#6f9eac', ox: '#cbbf6a', abs: '#d6e0e2', deep: '#b8470e', br2: '#4c1206' }
/** 提溴工段的管道走向：气、液从哪到哪 */
export const BR_PIPE = {
  feed: [[BRT.x - 6, 0.8, 4], [BRT.x - BRT.r - 1.2, 0.8, 4], [BRT.x - BRT.r - 1.2, 0.8, 0], [BRT.x - BRT.r - 0.1, 0.8, 0]] as V3[],
  cl1: [[BRT.x - 1.2, RACK.y[1] + 0.3, RACK.z + 1], [BRT.x - 1.2, RACK.y[1] + 0.3, -1.2], [BRT.x - 1.2, BRT.y0 + BRT.h + 0.8, -1.2]] as V3[],
  t2b: [[BRT.x + BRT.r + 0.1, BRT.y0 + 4.2, 0], [BLOW.x - 2.6, BRT.y0 + 4.2, 0], [BLOW.x - 2.6, 13.6, 0], [BLOW.x - BLOW.r - 0.1, 13.6, 0]] as V3[],
  air: [[BLOW.x - 4.6, 2.4, 2.6], [BLOW.x - 2.2, 2.4, 2.6], [BLOW.x - 2.2, 2.4, 0], [BLOW.x - BLOW.r - 0.1, 2.4, 0]] as V3[],
  b2a: [[BLOW.x, BLOW.y1 + BLOW.r * 0.3 + 0.4, 0], [BLOW.x, BLOW.y1 + 1.6, 0], [ABS.x - 2.3, BLOW.y1 + 1.6, 0], [ABS.x - 2.3, 2.6, 0], [ABS.x - ABS.r - 0.1, 2.6, 0]] as V3[],
  so2: [[ABS.x + 3.0, 1.2, -2.6], [ABS.x + 2.2, 1.2, -2.6], [ABS.x + 2.2, 13.2, -2.6], [ABS.x + 2.2, 13.2, 0], [ABS.x + ABS.r + 0.1, 13.2, 0]] as V3[],
  a2s: [[ABS.x + ABS.r + 0.1, 2.2, 0], [STILL.x - STILL.r - 1.0, 2.2, 0], [STILL.x - STILL.r - 1.0, STILL.y0 + STILL.h + 0.9, 0], [STILL.x - 0.6, STILL.y0 + STILL.h + 0.9, 0], [STILL.x - 0.6, STILL.y0 + STILL.h + 0.3, 0]] as V3[],
  cl2: [[STILL.x + 0.6, RACK.y[1] + 0.3, RACK.z + 1], [STILL.x + 0.6, RACK.y[1] + 0.3, -0.6], [STILL.x + 0.6, STILL.y0 + STILL.h + 0.5, -0.6]] as V3[],
  vap: [[STILL.x, STILL.y0 + STILL.h + 0.6, 0], [STILL.x, COND.y, 0], [COND.x0, COND.y, 0]] as V3[],
  down: [[COND.x1, COND.y, 0], [COND.x1 + 0.6, COND.y, 0], [COND.x1 + 0.6, 2.4, 0], [RECV.x, 2.4, RECV.z], [RECV.x, 1.75, RECV.z]] as V3[],
}
/** 提溴工段：酸化氯化罐、吹出塔（底下鼓热空气）、吸收塔（淋二氧化硫的水溶液）、蒸馏釜和冷凝器、深色玻璃的液溴接收瓶 */
export function BromineLine({ cut = false, br = 0 }: { cut?: boolean; br?: number }) {
  const a = k1(br), b = k2(br), c = k3(br)
  const blowSkin = usePaint('#c9b79a', 61), absSkin = usePaint('#9bb0bd', 63), hatch = useHatch()
  const pack = useMemo(() => ({ map: rep(packingTex(), 0.32, 0.32), color: '#c9c2b4', roughness: 0.85 }), [])
  const plB = useMemo(() => [6.5, 12.5, 16.6], []), plA = useMemo(() => [6.5, 12.0], [])
  const tankCol = br < 1 ? mix(BR_COL.sea, BR_COL.ox, a) : BR_COL.ox
  const absCol = br < 2 ? BR_COL.abs : mix(BR_COL.abs, BR_COL.deep, Math.min(1, c * 2.2))
  // 蒸馏釜：带夹套的釜，釜底一个出料阀，顶上一根上升管接卧式冷凝器
  const still = useMemo(() => {
    const S = STILL, out: RY[] = [...headPts(S.r, S.y0 + 0.4, 0.5, -1).reverse(), [S.r, S.y0 + S.h], ...headPts(S.r, S.y0 + S.h, 0.45, 1).slice(1)]
    const jacket: RY[] = [...headPts(S.r + 0.16, S.y0 + 0.4, 0.62, -1).reverse(), [S.r + 0.16, S.y0 + S.h * 0.75]]
    return { out, jacket, legs: mergeParts([0, 1, 2, 3].map(i => { const q = (i + 0.5) / 4 * Math.PI * 2; return box(Math.cos(q) * (S.r - 0.1), 0, Math.sin(q) * (S.r - 0.1), 0.16, S.y0 + 0.6, 0.16, '#6f777c') })), motor: lathe([[0, 0], [0.22, 0], [0.24, 0.03], [0.24, 0.55], [0.18, 0.62], [0, 0.62]]) }
  }, [])
  const skinS = usePaint('#b9c4ca', 65), jackS = usePaint('#8d989e', 67)
  const condG = useMemo(() => ({ shellG: lathe([[0, -0.1], ...headPts(COND.r, 0, 0.2, -1).reverse().slice(1), ...headPts(COND.r, COND.x1 - COND.x0, 0.2, 1)]), saddles: mergeParts([COND.x0 + 0.8, COND.x1 - 0.8].flatMap(x => [box(x, 0, COND.z, 0.3, COND.y - COND.r, 0.5, '#6f777c'), box(x, COND.y - COND.r - 0.3, COND.z, 0.4, 0.3, COND.r * 1.6, '#6f777c')])) }), [])
  const bottle = useMemo(() => shell([[0, 0], [0.32, 0], [0.38, 0.06], [0.38, 0.9], [0.16, 1.2], [0.14, 1.3], [0.14, 1.5]], 0.025, { segs: 40 }), [])
  const recvLevel = 0.06 + 0.7 * c
  return <group>
    {/* 酸化氯化罐 */}
    <Tank at={[BRT.x, 0, BRT.z]} r={BRT.r} h={BRT.h} y0={BRT.y0} cut={cut} color="#d3d0c6">
      <LiquidLayer r={BRT.r - 0.06} ya={0.05} yb={BRT.h * 0.82} color={tankCol} opacity={0.8} />
      <mesh position={[0, BRT.h * 0.55, -0.1]} castShadow><cylinderGeometry args={[0.06, 0.06, BRT.h * 1.0, 12]} /><Metal kind="stainless" grain="turned" /></mesh>
      {[0.25, 0.6].map(y => <mesh key={y} position={[0, BRT.h * y, -0.1]} rotation-y={0.6} castShadow><boxGeometry args={[1.6, 0.08, 0.3]} /><Metal kind="stainless" grain="brushed" /></mesh>)}
    </Tank>
    <mesh geometry={still.motor} position={[BRT.x, BRT.y0 + BRT.h + BRT.r * 0.3, -0.1]} castShadow><Paint color="#3e6b8c" rough={0.45} /></mesh>
    {/* 吹出塔：底下一台鼓风机和一只空气加热器 */}
    <Tower at={[BLOW.x, 0, BLOW.z]} r={BLOW.r} y0={BLOW.y0} y1={BLOW.y1} skin={blowSkin} cut={cut} plats={plB} ladder={0.3}
      extra={<>
        <Stub at={[0, BLOW.y1 + BLOW.r * 0.3 - 0.05, 0]} dir={[0, 1, 0]} r={0.36} len={0.5} color="#b3a48a" />
        {!cut && <><Manhole at={[0, 4.0, BLOW.r - 0.03]} dir={[0, 0, 1]} /><Manhole at={[0, 14.6, BLOW.r - 0.03]} dir={[0, 0, 1]} r={0.34} /></>}
      </>}>
      <Layer r1={BLOW.r - 0.08} ya={4.4} yb={12.6} top={pack} face={pack} />
      <LiquidLayer r={BLOW.r - 0.08} ya={BLOW.y0 + 0.05} yb={BLOW.y0 + 0.8} color={tankCol} opacity={0.8} />
      <Rain at={[0, 0, 0]} r={BLOW.r - 0.3} top={13.5} bot={12.7} on={b > 0 && b < 1} color="#d9e6ec" n={50} />
      <Rain at={[0, 0, 0]} r={BLOW.r - 0.3} top={4.3} bot={BLOW.y0 + 0.85} on={b > 0 && b < 1} color="#d9e6ec" n={50} />
      <GasColumn r={BLOW.r - 0.12} y0={BLOW.y0 + 0.9} y1={BLOW.y1} k={b > 0 && b < 1 ? Math.min(1, b * 2.2) : 0} color="#d9762a" opacity={0.3} />
    </Tower>
    <PumpTank at={[BLOW.x - 3.6, 0, 3.4]} color="#c86a2a" />
    {/* 吸收塔 */}
    <Tower at={[ABS.x, 0, ABS.z]} r={ABS.r} y0={ABS.y0} y1={ABS.y1} skin={absSkin} cut={cut} plats={plA} ladder={0.7}
      extra={<>
        <Stub at={[0, ABS.y1 + ABS.r * 0.3 - 0.05, 0]} dir={[0, 1, 0]} r={0.3} len={0.5} color="#8fa3b0" />
        {!cut && <Manhole at={[0, 4.0, ABS.r - 0.03]} dir={[0, 0, 1]} r={0.36} />}
      </>}>
      <Layer r1={ABS.r - 0.08} ya={4.2} yb={11.6} top={pack} face={pack} />
      <LiquidLayer r={ABS.r - 0.08} ya={ABS.y0 + 0.05} yb={ABS.y0 + 0.55} color={absCol} opacity={0.85} glow={c > 0 ? 0.25 : 0} />
      <Rain at={[0, 0, 0]} r={ABS.r - 0.3} top={12.6} bot={11.7} on={b > 0 && b < 1} color="#e4ecee" n={50} />
      <Rain at={[0, 0, 0]} r={ABS.r - 0.3} top={4.1} bot={ABS.y0 + 0.6} on={b > 0 && b < 1} color="#e4ecee" n={50} />
      <GasColumn r={ABS.r - 0.12} y0={ABS.y0 + 0.6} y1={ABS.y1} k={b > 0.35 && b < 1 ? Math.min(1, (b - 0.35) * 3) : 0} color="#d9762a" opacity={0.42} fade={[0.12, 0.3]} />
    </Tower>
    <Tank at={[ABS.x + 3.6, 0, -2.6]} r={0.7} h={1.8} color="#e3e0a0" />
    {/* 蒸馏釜、冷凝器、液溴接收瓶 */}
    <group position={[STILL.x, 0, STILL.z]}>
      <mesh geometry={still.legs} castShadow><Painted rough={0.6} metal={0.3} /></mesh>
      <Vessel outer={still.out} t={0.06} cut={cut} skin={skinS} section={hatch} />
      <Vessel outer={still.jacket} t={0.05} cut={cut} skin={jackS} section={hatch} />
      {cut && <LiquidLayer r={STILL.r - 0.08} ya={STILL.y0 + 0.05} yb={STILL.y0 + 1.5} color={br < 2 ? '#2b2f33' : mix(BR_COL.deep, BR_COL.abs, c * 0.5)} opacity={br < 2 ? 0 : 0.85} glow={0.2} />}
      <Stub at={[0, STILL.y0 - 0.1, 0]} dir={[0, -1, 0]} r={0.1} len={0.4} color="#8d989e" />
    </group>
    <group position={[COND.x0, COND.y, COND.z]}>
      <mesh geometry={condG.shellG} rotation-z={-Math.PI / 2} castShadow receiveShadow><meshStandardMaterial {...skinS} /></mesh>
      {[0.25, COND.x1 - COND.x0 - 0.25].map(x => <mesh key={x} position={[x, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[COND.r + 0.08, COND.r + 0.08, 0.1, 28]} /><Paint color="#9aa4aa" /></mesh>)}
    </group>
    <mesh geometry={condG.saddles} castShadow><Painted rough={0.6} metal={0.3} /></mesh>
    <group position={[RECV.x, 0, RECV.z]} scale={1.5}>
      <mesh position-y={0.25} castShadow receiveShadow><boxGeometry args={[1.1, 0.5, 1.1]} /><meshStandardMaterial color="#8f8b82" roughness={0.9} /></mesh>
      <group position-y={0.5}>
        <mesh position-y={0.03 + recvLevel / 2} renderOrder={5}><cylinderGeometry args={[0.35, 0.35, recvLevel, 32]} /><meshStandardMaterial color={BR_COL.br2} emissive="#3a0a02" emissiveIntensity={0.4} roughness={0.15} transparent opacity={0.92} /></mesh>
        <mesh geometry={bottle} renderOrder={7} castShadow><meshPhysicalMaterial color="#3a2414" transparent opacity={0.55} roughness={0.06} clearcoat={1} depthWrite={false} /></mesh>
      </group>
    </group>
    {/* 管道 */}
    <Pipe pts={BR_PIPE.feed} r={0.2} color="#6f9eac" />
    <Pipe pts={BR_PIPE.cl1} r={0.12} color="#b9b06a" />
    <Pipe pts={BR_PIPE.t2b} r={0.18} color="#9aa0a4" />
    <Pipe pts={BR_PIPE.air} r={0.32} color="#c9a46a" />
    <Pipe pts={BR_PIPE.b2a} r={0.34} color="#a9afb3" />
    <Pipe pts={BR_PIPE.so2} r={0.1} color="#e0c94a" />
    <Pipe pts={BR_PIPE.a2s} r={0.1} color="#9aa0a4" />
    <Pipe pts={BR_PIPE.cl2} r={0.1} color="#b9b06a" />
    <Pipe pts={BR_PIPE.vap} r={0.14} color="#b9c4ca" />
    <Pipe pts={BR_PIPE.down} r={0.06} color="#7d858a" />
    <Blower at={[BLOW.x - 5.4, 0, 2.6]} />
    <mesh position={[BLOW.x - 3.4, 2.4, 2.6]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.55, 0.55, 1.4, 24]} /><Paint color="#b04a2a" /></mesh>
  </group>
}
/** 鼓风机：底座、蜗壳、出风口、电机（朝 +x 出风） */
function Blower({ at }: { at: V3 }) {
  const g = useMemo(() => ({ scroll: lathe([[0, -0.35], [0.8, -0.35], [0.9, -0.28], [0.9, 0.28], [0.8, 0.35], [0, 0.35]], { segs: 40 }), motor: lathe([[0, 0], [0.32, 0], [0.36, 0.04], [0.36, 1.0], [0.28, 1.1], [0, 1.1]]) }), [])
  return <group position={at}>
    <mesh position-y={0.25} castShadow receiveShadow><boxGeometry args={[2.6, 0.5, 1.4]} /><meshStandardMaterial color="#aaa69d" roughness={0.9} /></mesh>
    <mesh geometry={g.scroll} position={[0.2, 1.4, 0]} rotation-x={Math.PI / 2} castShadow><Paint color="#4b7da4" rough={0.4} /></mesh>
    <mesh position={[0.9, 1.9, 0]} castShadow><boxGeometry args={[0.8, 0.6, 0.62]} /><Paint color="#4b7da4" rough={0.4} /></mesh>
    <mesh geometry={g.motor} position={[0.2, 1.4, -0.4]} rotation-x={-Math.PI / 2} castShadow><Paint color="#3e5f7c" rough={0.45} /></mesh>
  </group>
}
