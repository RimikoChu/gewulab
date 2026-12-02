// 化验台上的器材：玻璃、液体、试管（带气泡和泡沫）、试管架、烧杯、三脚架和陶土网、酒精灯和火焰、滴瓶、卫生香和镊子、
// 电热恒温水浴锅、锥形瓶和双孔塞、乳胶管、气泵、带袖子的手套、贴在瓶上的标签。尺寸都按米写，乘 M 变成画面单位；原点多半在底面正中。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Led, Metal, disc, lathe, shell, type RY } from '@/lab-kit'
import { rng } from './kit'
import { M } from './layout'

export const m = (p: RY[]): RY[] => p.map(([r, y]) => [r * M, y * M])
const memo = <K, T>(f: (k: K) => T) => { const c = new Map<K, T>(); return (k: K) => { if (!c.has(k)) c.set(k, f(k)); return c.get(k)! } }

/** 玻璃：容器里还要画东西，用半透明、不写深度、双面的做法，反光调亮 */
export const GlassMat = ({ tint = '#a9c4c8', opacity = 0.16 }: { tint?: string; opacity?: number }) =>
  <meshPhysicalMaterial color={tint} transparent opacity={Math.min(0.5, opacity * 1.25)} roughness={0.03} metalness={0} clearcoat={1} clearcoatRoughness={0.03} envMapIntensity={3} specularIntensity={1} depthWrite={false} side={THREE.DoubleSide} />
/** 液体的材质：有颜色、半透明；cloudy 是浑浊的（不透光） */
export const LiquidMat = ({ color, opacity = 0.55, cloudy = 0, glow = 0 }: { color: string; opacity?: number; cloudy?: number; glow?: number }) =>
  <meshPhysicalMaterial color={color} transparent opacity={Math.min(0.97, opacity + cloudy * 0.4)} roughness={0.25 + cloudy * 0.5} clearcoat={0.4} envMapIntensity={0.5} emissive={color} emissiveIntensity={0.12 + glow} depthWrite={false} />

/** 画在贴图上的标签：白底黑字，第二行小字 */
const labelTex = memo((key: string) => {
  const [a, b = ''] = key.split('|'), c = document.createElement('canvas'); c.width = 256; c.height = 160
  const g = c.getContext('2d')!; g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, 256, 160); g.strokeStyle = '#b8342c'; g.lineWidth = 6; g.strokeRect(8, 8, 240, 144)
  g.fillStyle = '#1d2327'; g.textAlign = 'center'; const big = a.length > 3 ? 34 : 50; g.font = `700 ${big}px "PingFang SC", "Microsoft YaHei", sans-serif`; g.fillText(a, 128, b ? 74 : 96)
  if (b) { g.font = '600 30px "PingFang SC", "Microsoft YaHei", sans-serif'; g.fillText(b, 128, 126) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
})
/** 贴在圆柱面上的一张标签。r 是圆柱半径，w、h、y 都已乘 M */
export function WrapLabel({ text, r, w, h, y }: { text: string; r: number; w: number; h: number; y: number }) {
  const ang = w / r
  return <mesh position-y={y}><cylinderGeometry args={[r * 1.02, r * 1.02, h, 24, 1, true, -ang / 2, ang]} /><meshStandardMaterial map={labelTex(text)} roughness={0.7} /></mesh>
}

// ---------- 试管 ----------
export const TUBE = { r: 0.0078, h: 0.15, wall: 0.0007 }
const tubeGeo = () => {
  const { r, h } = TUBE, p: RY[] = [[0, 0]]
  for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push([r * Math.sin(a), r - r * Math.cos(a)]) }
  p.push([r, h - 0.002], [r + 0.0012, h - 0.0004], [r + 0.0014, h])
  return shell(m(p), TUBE.wall * M, { segs: 32, crease: 50 })
}
/** 试管里的液体：圆底加一段圆柱，h 是液面高（m） */
const tubeLiquid = memo((h: number) => {
  const r = TUBE.r - TUBE.wall - 0.0002, p: RY[] = [[0, TUBE.wall]]
  for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push([r * Math.sin(a), TUBE.wall + r - r * Math.cos(a)]) }
  p.push([r, h], [0, h])
  return lathe(m(p), { segs: 28 })
})
/** 一串往上冒的气泡：rate 0–3（几乎没有、少量、较多、很多）；从液体底部冒到液面 */
export function Bubbles({ rate, r, h, n = 60, size = 0.0011, color = '#ffffff' }: { rate: number; r: number; h: number; n?: number; size?: number; color?: string }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const seed = useMemo(() => { const q = rng(Math.round(r * 1e5 + h * 1e3)); return Array.from({ length: n }, () => ({ a: q() * Math.PI * 2, d: Math.sqrt(q()), ph: q(), s: 0.6 + q() * 0.8, w: q() * 6 })) }, [r, h, n])
  const o = useMemo(() => new THREE.Object3D(), [])
  const cur = useRef(rate)
  useFrame((st, dt) => {
    const im = mesh.current; if (!im) return
    cur.current += (rate - cur.current) * (1 - Math.exp(-Math.min(dt, 1 / 30) / 0.6))
    const t = st.clock.elapsedTime, k = cur.current, show = Math.round(n * [0, 0.12, 0.45, 1][Math.min(3, Math.floor(k + 0.5))] * Math.min(1, k * 2))
    for (let i = 0; i < n; i++) {
      const b = seed[i], speed = 0.35 + k * 0.25, y = ((t * speed * b.s + b.ph) % 1)
      o.position.set(Math.cos(b.a + y * b.w) * b.d * r * M * 0.8, (0.004 + y * (h - 0.006)) * M, Math.sin(b.a + y * b.w) * b.d * r * M * 0.8)
      o.scale.setScalar(i < show ? size * M * b.s * (0.6 + y * 0.6) : 0.0001); o.updateMatrix(); im.setMatrixAt(i, o.matrix)
    }
    im.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, n]} renderOrder={9}><sphereGeometry args={[1, 8, 6]} /><meshPhysicalMaterial color={color} transparent opacity={0.75} roughness={0.05} clearcoat={1} envMapIntensity={2.5} depthWrite={false} /></instancedMesh>
}
/** 一支试管：fill 液面高（m）、color 液体颜色；bubbles 冒泡档；foam 泡沫涌上来的高度（m）；cloudy 浑浊；glow 发光；no 管上的编号 */
export function TestTube({ fill = 0.045, color = '#dfeef2', opacity = 0.45, bubbles = 0, foam = 0, cloudy = 0, glow = 0, no, children }: { fill?: number; color?: string; opacity?: number; bubbles?: number; foam?: number; cloudy?: number; glow?: number; no?: string; children?: ReactNode }) {
  const g = useMemo(tubeGeo, [])
  return <group>
    <mesh geometry={g} renderOrder={8} castShadow><GlassMat opacity={0.2} /></mesh>
    {fill > 0.003 && <mesh geometry={tubeLiquid(fill)} renderOrder={6}><LiquidMat color={color} opacity={opacity} cloudy={cloudy} glow={glow} /></mesh>}
    {fill > 0.003 && bubbles > 0.05 && <Bubbles rate={bubbles} r={TUBE.r - 0.0015} h={fill + foam} />}
    {foam > 0.002 && <mesh position-y={(fill + foam / 2) * M} renderOrder={7}><cylinderGeometry args={[(TUBE.r - TUBE.wall - 0.0003) * M, (TUBE.r - TUBE.wall - 0.0003) * M, foam * M, 24]} /><meshStandardMaterial color="#f7f3ea" transparent opacity={0.82} roughness={0.9} depthWrite={false} /></mesh>}
    {no && <mesh position={[0, 0.115 * M, (TUBE.r + 0.0003) * M]}><planeGeometry args={[0.011 * M, 0.011 * M]} /><meshStandardMaterial map={labelTex(no)} roughness={0.7} /></mesh>}
    {children}
  </group>
}
/** 不锈钢丝试管架：上下两层带孔的板、四条腿。n 个孔，孔距 pitch（m）；原点在架底正中 */
export function TubeRack({ n, pitch = 0.032, children }: { n: number; pitch?: number; children?: ReactNode }) {
  const w = n * pitch + 0.02, d = 0.05
  const holes = useMemo(() => { const s = new THREE.Shape(); s.moveTo(-w / 2 * M, -d / 2 * M); s.lineTo(w / 2 * M, -d / 2 * M); s.lineTo(w / 2 * M, d / 2 * M); s.lineTo(-w / 2 * M, d / 2 * M); s.closePath()
    for (let i = 0; i < n; i++) { const h = new THREE.Path(); h.absarc((i - (n - 1) / 2) * pitch * M, 0, (TUBE.r + 0.0022) * M, 0, Math.PI * 2, true); s.holes.push(h) }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.0015 * M, bevelEnabled: true, bevelThickness: 0.0005 * M, bevelSize: 0.0006 * M, bevelSegments: 1, curveSegments: 20 }); g.rotateX(-Math.PI / 2); return g }, [n, pitch, w])
  return <group>
    <mesh geometry={holes} position-y={0.075 * M} castShadow><Metal kind="stainless" grain="brushed" /></mesh>
    <mesh position-y={0.002 * M} receiveShadow castShadow><boxGeometry args={[w * M, 0.003 * M, d * M]} /><Metal kind="stainless" grain="brushed" /></mesh>
    {[-1, 1].map(sx => [-1, 1].map(sz => <mesh key={`${sx}${sz}`} position={[sx * (w / 2 - 0.003) * M, 0.04 * M, sz * (d / 2 - 0.003) * M]} castShadow><cylinderGeometry args={[0.0018 * M, 0.0018 * M, 0.078 * M, 8]} /><Metal kind="stainless" grain="turned" /></mesh>))}
    {children}
  </group>
}
/** 试管架上第 i 个孔的位置（试管底离架底 3 mm） */
export const slot = (i: number, n: number, pitch = 0.032): [number, number, number] => [(i - (n - 1) / 2) * pitch * M, 0.004 * M, 0]

// ---------- 烧杯、三脚架、陶土网、酒精灯 ----------
const beakerGeo = memo((k: string) => { const [r, h] = k.split(',').map(Number); return shell(m([[0, 0], [r - 0.004, 0], [r, 0.004], [r, h - 0.003], [r + 0.0018, h - 0.0006], [r + 0.0024, h]]), 0.0018 * M, { segs: 56 }) })
/** 烧杯：r、h（m），原点在杯底；fill 盛到几分之几 */
export function Beaker({ r = 0.04, h = 0.11, fill = 0, color = '#d7eaf0', opacity = 0.3, children }: { r?: number; h?: number; fill?: number; color?: string; opacity?: number; children?: ReactNode }) {
  const R = r * M, H = h * M, wall = 0.0018 * M
  return <group>
    <mesh geometry={beakerGeo(`${r},${h}`)} renderOrder={8}><GlassMat /></mesh>
    <mesh position={[-R - 0.003 * M, H - 0.002 * M, 0]} rotation-z={-0.5}><torusGeometry args={[0.007 * M, 0.0014 * M, 6, 14, Math.PI]} /><GlassMat opacity={0.24} /></mesh>
    {[0.3, 0.45, 0.6, 0.75].map((q, i) => <mesh key={q} position={[0, H * q, 0]} rotation-y={Math.PI / 2 - 0.25}><cylinderGeometry args={[R + 0.001 * M, R + 0.001 * M, 0.0015 * M, 24, 1, true, 0, i % 2 ? 0.2 : 0.36]} /><meshBasicMaterial color="#f4f7f8" transparent opacity={0.8} side={THREE.DoubleSide} depthWrite={false} /></mesh>)}
    {fill > 0.005 && <mesh position-y={wall + (H * fill - wall) / 2} renderOrder={5}><cylinderGeometry args={[R - wall - 0.0008 * M, R - wall - 0.0008 * M, H * fill - wall, 40]} /><LiquidMat color={color} opacity={opacity} /></mesh>}
    {children}
  </group>
}
/** 铁三脚架加陶土网：高 h（m），原点在脚底中心 */
export function Tripod({ h = 0.2, r = 0.06 }: { h?: number; r?: number }) {
  return <group>
    <mesh position-y={h * M} rotation-x={Math.PI / 2}><torusGeometry args={[r * M, 0.0035 * M, 8, 40]} /><meshStandardMaterial color="#2c2f31" metalness={0.6} roughness={0.55} /></mesh>
    {[0, 1, 2].map(k => { const a = k * Math.PI * 2 / 3 + 0.3, x = Math.cos(a) * r * M, z = Math.sin(a) * r * M
      return <mesh key={k} position={[x * 1.15, h * M / 2, z * 1.15]} rotation={[Math.sin(a) * 0.08, 0, -Math.cos(a) * 0.08]} castShadow><cylinderGeometry args={[0.0032 * M, 0.0032 * M, h * M, 8]} /><meshStandardMaterial color="#2c2f31" metalness={0.6} roughness={0.55} /></mesh> })}
    {/* 陶土网：一张铁丝网，中间一圈白色的陶土 */}
    <mesh position-y={(h + 0.004) * M} castShadow receiveShadow><boxGeometry args={[0.125 * M, 0.0015 * M, 0.125 * M]} /><meshStandardMaterial color="#5f6466" metalness={0.5} roughness={0.6} /></mesh>
    <mesh position-y={(h + 0.0055) * M} rotation-x={-Math.PI / 2}><circleGeometry args={[0.04 * M, 32]} /><meshStandardMaterial color="#ece8de" roughness={0.95} /></mesh>
  </group>
}
/** 酒精灯：玻璃灯身装着酒精、瓷灯芯管、灯芯；lit 点着时一朵小火焰在跳 */
export function AlcoholLamp({ lit }: { lit: boolean }) {
  const body = useMemo(() => shell(m([[0, 0], [0.034, 0], [0.036, 0.004], [0.036, 0.03], [0.026, 0.05], [0.011, 0.058], [0.011, 0.064]]), 0.0016 * M, { segs: 48 }), [])
  const flame = useRef<THREE.Group>(null)
  useFrame(st => { const f = flame.current; if (!f) return; const t = st.clock.elapsedTime; f.scale.set(1 + Math.sin(t * 13) * 0.05, 1 + Math.sin(t * 9.3) * 0.12 + Math.sin(t * 21) * 0.05, 1 + Math.cos(t * 11) * 0.05) })
  return <group>
    <mesh geometry={body} renderOrder={8} castShadow><GlassMat opacity={0.22} /></mesh>
    <mesh position-y={0.012 * M} renderOrder={5}><cylinderGeometry args={[0.033 * M, 0.033 * M, 0.02 * M, 32]} /><LiquidMat color="#e6eef0" opacity={0.25} /></mesh>
    <mesh position-y={0.068 * M}><cylinderGeometry args={[0.009 * M, 0.011 * M, 0.01 * M, 20]} /><meshStandardMaterial color="#efece4" roughness={0.6} /></mesh>
    <mesh position-y={0.078 * M}><cylinderGeometry args={[0.0028 * M, 0.0028 * M, 0.012 * M, 10]} /><meshStandardMaterial color={lit ? '#2b241e' : '#f1ece0'} roughness={0.95} /></mesh>
    {lit && <group ref={flame} position-y={0.083 * M}>
      <mesh position-y={0.012 * M} scale={[0.008 * M, 0.024 * M, 0.008 * M]}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color="#ffb347" transparent opacity={0.75} toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      <mesh position-y={0.006 * M} scale={[0.004 * M, 0.011 * M, 0.004 * M]}><sphereGeometry args={[1, 12, 10]} /><meshBasicMaterial color="#6fa4ff" transparent opacity={0.8} toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      <pointLight position-y={0.02 * M} intensity={0.6} distance={1.6} decay={2} color="#ffb060" />
    </group>}
  </group>
}

// ---------- 滴瓶 ----------
/** 滴瓶（60 mL）：瓶身装着溶液、磨口滴管、黑色橡胶头；amber 棕色瓶；label 标签。原点在瓶底 */
export function DropBottle({ label, liquid, amber = false, fill = 0.65, out = 0 }: { label: string; liquid: string; amber?: boolean; fill?: number; out?: number }) {
  const g = useMemo(() => shell(m([[0, 0], [0.019, 0], [0.02, 0.002], [0.02, 0.055], [0.013, 0.067], [0.0095, 0.069], [0.0095, 0.078]]), 0.0012 * M, { segs: 40 }), [])
  return <group>
    <mesh geometry={g} renderOrder={8} castShadow><GlassMat tint={amber ? '#7a4416' : '#b9d0d2'} opacity={amber ? 0.48 : 0.2} /></mesh>
    <mesh position-y={(0.002 + 0.053 * fill / 2) * M} renderOrder={5}><cylinderGeometry args={[0.0178 * M, 0.0178 * M, 0.053 * fill * M, 32]} /><LiquidMat color={liquid} opacity={0.6} /></mesh>
    <WrapLabel text={label} r={0.02 * M} w={0.03 * M} h={0.022 * M} y={0.03 * M} />
    {/* 滴管：out 是提起来多高（m） */}
    <group position-y={out * M}>
      <mesh position-y={0.07 * M}><cylinderGeometry args={[0.0105 * M, 0.0095 * M, 0.012 * M, 24]} /><GlassMat opacity={0.3} /></mesh>
      <mesh position-y={0.05 * M}><cylinderGeometry args={[0.0028 * M, 0.0016 * M, 0.06 * M, 12]} /><GlassMat opacity={0.3} /></mesh>
      <mesh position-y={0.088 * M} castShadow><capsuleGeometry args={[0.0075 * M, 0.014 * M, 6, 16]} /><meshPhysicalMaterial color="#1f2224" roughness={0.45} clearcoat={0.4} /></mesh>
    </group>
  </group>
}

// ---------- 卫生香和镊子 ----------
/** 一根卫生香，镊子夹着香尾；lit 0–1 是香头那点火有多旺，flare 是复燃时的火苗。原点在香头 */
export function Incense({ lit = 0.3, flare = 0 }: { lit?: number; flare?: number }) {
  const fl = useRef<THREE.Mesh>(null)
  useFrame(st => { if (fl.current) { const t = st.clock.elapsedTime; fl.current.scale.set(0.006 * M * flare, (0.028 * M) * flare * (1 + Math.sin(t * 14) * 0.15), 0.006 * M * flare) } })
  return <group>
    {/* 香身：细长的褐色线香，香头一截烧黑 */}
    <mesh position-y={0.07 * M}><cylinderGeometry args={[0.0016 * M, 0.0016 * M, 0.14 * M, 8]} /><meshStandardMaterial color="#7a4e2c" roughness={0.9} /></mesh>
    <mesh position-y={0.004 * M}><cylinderGeometry args={[0.0017 * M, 0.0014 * M, 0.008 * M, 8]} /><meshStandardMaterial color="#2a2522" roughness={0.9} /></mesh>
    <mesh><sphereGeometry args={[0.0022 * M, 10, 8]} /><meshBasicMaterial color={new THREE.Color('#ff5a1a').multiplyScalar(0.6 + lit * 2.4)} toneMapped={false} /></mesh>
    <mesh ref={fl} position-y={-0.002 * M} scale={0.0001}><sphereGeometry args={[1, 14, 10]} /><meshBasicMaterial color="#ffb347" transparent opacity={0.85} toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    {lit > 0.05 && <pointLight intensity={0.15 + lit * 0.5 + flare * 1.6} distance={1.2} decay={2} color="#ff8a3c" />}
    {/* 镊子：两片不锈钢，夹在香尾 */}
    {[-1, 1].map(s => <mesh key={s} position={[s * 0.0022 * M, 0.17 * M, 0]} rotation-z={s * 0.035} castShadow><boxGeometry args={[0.0016 * M, 0.11 * M, 0.006 * M]} /><Metal kind="stainless" grain="brushed" /></mesh>)}
  </group>
}

// ---------- 电热恒温水浴锅 ----------
/** 电热恒温水浴锅：白色烤漆外壳、不锈钢内胆和带孔的盖板、前面板上的温度显示屏和旋钮。holes 是盖板上的孔数；temp 显示的温度。
 *  w、d、h 是外形（m），原点在底面正中；盖板顶面高 h */
export function WaterBath({ temp, w = 0.3, d = 0.2, h = 0.16, holes = 2, ice = false, boil = false, children }: { temp: string; w?: number; d?: number; h?: number; holes?: number; ice?: boolean; boil?: boolean; children?: ReactNode }) {
  const lid = useMemo(() => {
    const s = new THREE.Shape(), W = (w - 0.03) * M, D = (d - 0.03) * M; s.moveTo(-W / 2, -D / 2); s.lineTo(W / 2, -D / 2); s.lineTo(W / 2, D / 2); s.lineTo(-W / 2, D / 2); s.closePath()
    for (let i = 0; i < holes; i++) { const p = new THREE.Path(); p.absarc((i - (holes - 1) / 2) * (W / holes), -0.01 * M, 0.026 * M, 0, Math.PI * 2, true); s.holes.push(p) }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.003 * M, bevelEnabled: true, bevelThickness: 0.001 * M, bevelSize: 0.0015 * M, bevelSegments: 1, curveSegments: 24 }); g.rotateX(-Math.PI / 2); return g
  }, [w, d, holes])
  const water = boil ? '#e8f2f4' : ice ? '#dcecf4' : '#cfe4ea'
  return <group>
    <RoundedBox args={[w * M, (h - 0.004) * M, d * M]} radius={0.012 * M} smoothness={3} position-y={(h - 0.004) * M / 2} castShadow receiveShadow><meshPhysicalMaterial color="#eef0ee" roughness={0.32} clearcoat={0.6} clearcoatRoughness={0.25} /></RoundedBox>
    {/* 前面板：深灰的控制区 */}
    <RoundedBox args={[w * 0.82 * M, h * 0.42 * M, 0.006 * M]} radius={0.004 * M} position={[0, h * 0.36 * M, d / 2 * M]}><meshStandardMaterial color="#2c3236" roughness={0.45} /></RoundedBox>
    <Led text={temp} w={0.07 * M} h={0.026 * M} position={[-w * 0.16 * M, h * 0.38 * M, (d / 2 + 0.0035) * M]} />
    {[0.12, 0.27].map(x => <group key={x} position={[x * w * M, h * 0.36 * M, (d / 2 + 0.004) * M]} rotation-x={Math.PI / 2}>
      <mesh><cylinderGeometry args={[0.009 * M, 0.01 * M, 0.008 * M, 24]} /><Metal kind="aluminum" grain="turned" /></mesh>
    </group>)}
    {/* 盖板（不锈钢，带孔）；孔里能看见水 */}
    <mesh geometry={lid} position-y={(h - 0.004) * M} castShadow receiveShadow><Metal kind="stainless" grain="brushed" /></mesh>
    <mesh position-y={(h - 0.012) * M} rotation-x={-Math.PI / 2}><planeGeometry args={[(w - 0.04) * M, (d - 0.04) * M]} /><meshPhysicalMaterial color={water} roughness={0.08} clearcoat={1} transparent opacity={0.92} /></mesh>
    {ice && Array.from({ length: holes }, (_, i) => [0, 1, 2].map(k => <mesh key={`${i}${k}`} position={[((i - (holes - 1) / 2) * ((w - 0.03) / holes) + (k - 1) * 0.014) * M, (h - 0.009) * M, (-0.01 + (k % 2 ? 0.012 : -0.008)) * M]} rotation={[0.3 * k, k, 0.2]}><boxGeometry args={[0.011 * M, 0.008 * M, 0.011 * M]} /><meshPhysicalMaterial color="#f4fbff" transparent opacity={0.7} roughness={0.1} clearcoat={1} /></mesh>))}
    {boil && <group position-y={(h - 0.012) * M}>{Array.from({ length: holes }, (_, i) => <group key={i} position={[(i - (holes - 1) / 2) * ((w - 0.03) / holes) * M, 0, -0.01 * M]}><Bubbles rate={3} r={0.022} h={0.005} n={18} size={0.0022} /></group>)}</group>}
    {children}
  </group>
}

// ---------- 锥形瓶、导管、乳胶管、气泵 ----------
/** 500 mL 锥形瓶：瓶身、细颈、双孔橡皮塞（两根玻璃导管，一长一短）。原点在瓶底；long 长管插到液面下 */
export const FLASK = { r: 0.052, h: 0.175, neck: 0.017, stopY: 0.18 }
const flaskGeo = () => shell(m([[0, 0], [FLASK.r - 0.004, 0], [FLASK.r, 0.004], [FLASK.r - 0.002, 0.03], [FLASK.neck + 0.002, 0.13], [FLASK.neck, 0.142], [FLASK.neck, FLASK.h - 0.002], [FLASK.neck + 0.002, FLASK.h]]), 0.0018 * M, { segs: 56, crease: 40 })
const flaskLiquid = memo((f: number) => { const y = f * 0.12, rAt = (yy: number) => yy < 0.03 ? FLASK.r - 0.004 : FLASK.r - 0.004 - (FLASK.r - FLASK.neck - 0.004) * (yy - 0.03) / 0.1; return lathe(m([[0, 0.0018], [FLASK.r - 0.006, 0.0018], [rAt(0.03) - 0.002, 0.03], [rAt(y) - 0.002, y], [0, y]]), { segs: 40 }) })
export function Flask({ fill = 0.5, color = '#efe9d8', cloudy = 0, long = true, short = true, bubbles = 0, label, opacity = 0.5 }: { fill?: number; color?: string; cloudy?: number; long?: boolean; short?: boolean; bubbles?: number; label?: string; opacity?: number }) {
  const g = useMemo(flaskGeo, [])
  return <group>
    <mesh geometry={g} renderOrder={8} castShadow><GlassMat opacity={0.18} /></mesh>
    {fill > 0 && <mesh geometry={flaskLiquid(fill)} renderOrder={5}><LiquidMat color={color} opacity={opacity} cloudy={cloudy} /></mesh>}
    {bubbles > 0 && long && <group position={[-0.012 * M, 0, 0]}><Bubbles rate={bubbles} r={0.008} h={fill * 0.12} n={40} size={0.0026} /></group>}
    {/* 橡皮塞：暗红色的锥台 */}
    <mesh position-y={(FLASK.stopY - 0.004) * M} castShadow><cylinderGeometry args={[(FLASK.neck + 0.003) * M, (FLASK.neck - 0.002) * M, 0.026 * M, 28]} /><meshStandardMaterial color="#7c2e22" roughness={0.75} /></mesh>
    {long && <mesh position={[-0.012 * M, 0.11 * M, 0]}><cylinderGeometry args={[0.003 * M, 0.003 * M, 0.2 * M, 12]} /><GlassMat opacity={0.4} /></mesh>}
    {short && <mesh position={[0.008 * M, 0.2 * M, 0]}><cylinderGeometry args={[0.003 * M, 0.003 * M, 0.06 * M, 12]} /><GlassMat opacity={0.4} /></mesh>}
    {label && <mesh position={[0, 0.05 * M, (FLASK.r - 0.0035) * M]} rotation-x={-0.08}><planeGeometry args={[0.04 * M, 0.026 * M]} /><meshStandardMaterial map={labelTex(label)} roughness={0.7} /></mesh>}
  </group>
}
/** 一段乳胶管：沿着几个点走的软管（m） */
export function Hose({ pts, r = 0.0045, color = '#c98a4d' }: { pts: [number, number, number][]; r?: number; color?: string }) {
  const g = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0] * M, p[1] * M, p[2] * M)), false, 'catmullrom', 0.4), 48, r * M, 10), [pts, r])
  return <mesh geometry={g} castShadow><meshPhysicalMaterial color={color} roughness={0.4} transmission={0} clearcoat={0.5} transparent opacity={0.9} /></mesh>
}
/** 小型隔膜气泵：灰白外壳、出气嘴、开关、电源线；on 时机身轻轻抖 */
export function Pump({ on }: { on: boolean }) {
  const g = useRef<THREE.Group>(null)
  useFrame(st => { if (g.current) g.current.position.x = on ? Math.sin(st.clock.elapsedTime * 90) * 0.0006 * M : 0 })
  return <group ref={g}>
    <RoundedBox args={[0.13 * M, 0.07 * M, 0.09 * M]} radius={0.015 * M} smoothness={3} position-y={0.037 * M} castShadow receiveShadow><meshPhysicalMaterial color="#dfe3e2" roughness={0.35} clearcoat={0.4} /></RoundedBox>
    <mesh position={[0, 0.0045 * M, 0]}><boxGeometry args={[0.12 * M, 0.009 * M, 0.08 * M]} /><meshStandardMaterial color="#3a3f42" roughness={0.8} /></mesh>
    <mesh position={[0.07 * M, 0.05 * M, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.004 * M, 0.005 * M, 0.02 * M, 12]} /><meshStandardMaterial color="#596066" roughness={0.5} /></mesh>
    <RoundedBox args={[0.022 * M, 0.012 * M, 0.004 * M]} radius={0.002 * M} position={[-0.03 * M, 0.04 * M, 0.046 * M]}><meshStandardMaterial color={on ? '#35c7b3' : '#4b5257'} emissive={on ? '#35c7b3' : '#000000'} emissiveIntensity={on ? 0.8 : 0} roughness={0.4} /></RoundedBox>
    {/* 格栅 */}
    {[0, 1, 2, 3].map(k => <mesh key={k} position={[0.02 * M + k * 0.008 * M, 0.04 * M, 0.0455 * M]}><boxGeometry args={[0.003 * M, 0.03 * M, 0.002 * M]} /><meshStandardMaterial color="#9aa1a3" roughness={0.6} /></mesh>)}
  </group>
}

// ---------- 手套 ----------
const FINGER = (() => { const g = new THREE.CapsuleGeometry(0.85, 4.2, 6, 12); g.translate(0, -2.1, 0); return g })()
/** 一只戴着蓝色丁腈手套的手，捏着东西：卷边的袖口，一截白大褂的袖子往手腕方向伸出去。拳心在原点；手腕朝 +y，手背朝 −z */
export function Glove({ s = 0.0062 * M }: { s?: number }) {
  const glove = <meshStandardMaterial color="#4f7fc8" roughness={0.55} />
  return <group scale={s}><group position={[0, -0.2, -0.9]}>
    <RoundedBox args={[8.4, 7.4, 6.2]} radius={2.4} smoothness={3} position={[0, 4.6, -0.8]} castShadow>{glove}</RoundedBox>
    {[-2.9, -0.95, 0.95, 2.9].map((x, i) => <mesh key={x} geometry={FINGER} position={[x, 1.6, 1.4]} rotation-x={0.5} scale={[1, 0.95 - Math.abs(i - 1.5) * 0.06, 1]} castShadow>{glove}</mesh>)}
    <mesh position={[4.2, 1.8, 1.6]} rotation={[0.5, 0, 0.9]} castShadow><capsuleGeometry args={[1.05, 3.2, 6, 12]} />{glove}</mesh>
    <mesh position={[0, 9.0, -0.8]} castShadow><cylinderGeometry args={[4.4, 4.1, 3.2, 24]} />{glove}</mesh>
    <mesh position={[0, 10.8, -0.8]} castShadow rotation-x={Math.PI / 2}><torusGeometry args={[4.55, 0.55, 8, 28]} />{glove}</mesh>
    <mesh position={[0, 16.4, -0.8]} castShadow><cylinderGeometry args={[5.4, 4.8, 10, 24]} /><meshStandardMaterial color="#ebebe6" roughness={0.85} /></mesh>
    <mesh position={[0, 11.6, -0.8]} rotation-x={Math.PI / 2}><torusGeometry args={[4.9, 0.4, 8, 28]} /><meshStandardMaterial color="#dededa" roughness={0.9} /></mesh>
    <mesh position={[0, 25.5, -0.8]}><cylinderGeometry args={[5.6, 5.4, 8.4, 24]} /><meshStandardMaterial color="#ebebe6" roughness={0.85} /></mesh>
  </group></group>
}

// ---------- 底座下的一点阴影 ----------
/** 器材底下一小片软阴影，器材看起来是放在台面上的 */
export function Contact({ w, d, y = 0.0005 }: { w: number; d: number; y?: number }) {
  const tex = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,0.55)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) }, [])
  return <mesh position-y={y * M} rotation-x={-Math.PI / 2}><planeGeometry args={[w * M, d * M]} /><meshBasicMaterial map={tex} transparent depthWrite={false} /></mesh>
}
export { disc }
