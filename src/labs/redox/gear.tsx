// 化验台上的器材：烧杯、锥形瓶、试管和试管架、滴瓶和胶头滴管、酸式滴定管、铁架台和蝴蝶夹、白瓷板、电子天平、
// 药匙、称量纸、镊子、铁钉、铜片、表面皿和玻璃罩、手套。尺寸都按米写，乘 M 变成画面单位；原点多半在底面正中。
import { useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Led, Metal, disc, lathe, makeGrain, shell, type RY } from '@/lab-kit'
import { bottleLabel, canvas, tex } from './mats'
import { M, m, u } from './units'

const memo = <K, T>(f: (k: K) => T) => { const c = new Map<K, T>(); return (k: K) => { if (!c.has(k)) c.set(k, f(k)); return c.get(k)! } }

/** 玻璃：容器里还要画东西，用便宜的做法（半透明、不写深度、双面），反光调亮 */
export const Glass = ({ tint = '#9fbcc1', opacity = 0.15 }: { tint?: string; opacity?: number }) =>
  <meshPhysicalMaterial color={tint} transparent opacity={Math.min(0.5, opacity * 1.25)} roughness={0.02} metalness={0} clearcoat={1} clearcoatRoughness={0.02} envMapIntensity={3.2} specularIntensity={1} depthWrite={false} side={THREE.DoubleSide} />
/** 液体：带颜色的溶液饱和一些、带一点自发光，颜色才看得出；无色的淡淡透明 */
export interface Look { color: string; opacity: number; vivid?: boolean }
export function LiquidMat({ color, opacity, vivid = true }: Look) {
  return vivid
    ? <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.32} roughness={0.25} transparent opacity={opacity} depthWrite={false} />
    : <meshStandardMaterial color={color} transparent opacity={opacity} roughness={0.45} envMapIntensity={0.35} depthWrite={false} />
}
export const CLEAR: Look = { color: '#d4e6ea', opacity: 0.26, vivid: false }
/** 一段圆柱形的液体，带一层亮的液面和一圈凹液面。原点在液体底面正中 */
export function LiquidBody({ r, h, look, r2 }: { r: number; h: number; look: Look; r2?: number }) {
  if (h < 0.002) return null
  const top = r2 ?? r
  return <>
    <mesh position={[0, h / 2, 0]} renderOrder={5}><cylinderGeometry args={[top, r, h, 40]} /><LiquidMat {...look} /></mesh>
    <mesh position={[0, h + 0.001, 0]} rotation-x={-Math.PI / 2} renderOrder={5}><circleGeometry args={[top, 40]} /><meshPhysicalMaterial color={look.color} transparent opacity={Math.min(0.92, look.opacity + 0.14)} roughness={0.05} clearcoat={0.7} envMapIntensity={1} depthWrite={false} /></mesh>
    <mesh position={[0, h - 0.006, 0]} renderOrder={5}><cylinderGeometry args={[top * 1.002, top * 1.002, 0.012, 40, 1, true]} /><meshBasicMaterial color="#eef8fb" transparent opacity={0.28} depthWrite={false} side={THREE.DoubleSide} /></mesh>
  </>
}

// ---------- 烧杯 ----------
export const BEAKER = { 100: { r: 0.026, h: 0.07 }, 250: { r: 0.035, h: 0.095 } } as const
export type Vol = keyof typeof BEAKER
const beakerGeo = memo((vol: Vol) => {
  const { r, h } = BEAKER[vol]
  return shell(m([[0, 0], [r - 0.004, 0], [r, 0.004], [r, h - 0.004], [r + 0.0018, h - 0.0008], [r + 0.0024, h]]), 0.0018 * M, { segs: 56 })
})
/** 烧杯外壁的白色刻度线和容量字 */
const beakerMarks = memo((vol: Vol) => {
  const { c, g } = canvas(512, 256)
  g.clearRect(0, 0, 512, 256); g.fillStyle = '#ffffff'; g.font = `700 30px Menlo, monospace`
  for (let i = 0; i < 5; i++) { const y = 220 - i * 40; g.fillRect(8, y, i % 2 ? 40 : 70, 5); if (i % 2 === 0 && i) g.fillText(String(vol === 250 ? i * 50 : i * 20), 84, y + 10) }
  g.font = `700 26px Menlo, monospace`; g.fillText(`${vol} mL`, 250, 60)
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  return t
})
/** 一只烧杯，原点在杯底正中。level 液面高度（m，从杯底内面算）；children 放在杯底内面上 */
export function Beaker({ vol, level = 0, look = CLEAR, children }: { vol: Vol; level?: number; look?: Look; children?: ReactNode }) {
  const { r, h } = BEAKER[vol], R = r * M, H = h * M, wall = 0.0018 * M
  return <group>
    <mesh geometry={beakerGeo(vol)} renderOrder={6}><Glass /></mesh>
    <mesh position-y={H * 0.45} rotation-y={0.4} renderOrder={7}><cylinderGeometry args={[R + 0.004, R + 0.004, H * 0.6, 32, 1, true, -0.5, 1.0]} /><meshBasicMaterial map={beakerMarks(vol)} transparent opacity={0.85} depthWrite={false} side={THREE.FrontSide} /></mesh>
    <group position-y={wall}>
      {level > 0.001 && <LiquidBody r={R - wall - 0.002} h={level * M} look={look} />}
      {children}
    </group>
  </group>
}

// ---------- 锥形瓶 ----------
export const FLASK = { r: 0.04, h: 0.13, neck: 0.013, body: 0.085 }
const flaskGeo = memo((_: number) => shell(m([[0, 0], [FLASK.r - 0.006, 0], [FLASK.r, 0.006], [FLASK.neck + 0.002, FLASK.body], [FLASK.neck, FLASK.body + 0.008], [FLASK.neck, FLASK.h - 0.003], [FLASK.neck + 0.0025, FLASK.h]]), 0.0018 * M, { segs: 56, crease: 40 }))
/** 液面到 level（m）时，锥形瓶里液体的上半径 */
export const flaskR = (level: number) => FLASK.r - 0.004 - (FLASK.r - FLASK.neck - 0.004) * Math.min(1, level / FLASK.body)
/** 250 mL 锥形瓶：原点在瓶底正中；level 液面高（m） */
export function ConicalFlask({ level = 0, look = CLEAR, children }: { level?: number; look?: Look; children?: ReactNode }) {
  const wall = 0.0018 * M
  return <group>
    <mesh geometry={flaskGeo(0)} renderOrder={6}><Glass /></mesh>
    <group position-y={wall}>
      {level > 0.001 && <LiquidBody r={u(FLASK.r - 0.004)} r2={u(flaskR(level))} h={u(level)} look={look} />}
      {children}
    </group>
  </group>
}

// ---------- 试管、试管架 ----------
export const TUBE = { r: 0.0095, h: 0.15 }
const tubeGeo = memo((_: number) => {
  const r = TUBE.r, h = TUBE.h, pts: RY[] = []
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push([Math.sin(a) * r, r - Math.cos(a) * r]) }
  pts.push([r, h - 0.001], [r + 0.0012, h])
  return shell(m(pts), 0.0009 * M, { segs: 32, crease: 50 })
})
/** 试管：直径 19 mm、长 15 cm，圆底。原点在管底，沿 y 朝上。fill 盛了多少（0–1） */
export function TestTube({ fill = 0.3, look = CLEAR, children }: { fill?: number; look?: Look; children?: ReactNode }) {
  const r = (TUBE.r - 0.0009) * M, h = TUBE.h * fill * M
  return <group>
    <mesh geometry={tubeGeo(0)} renderOrder={7}><Glass opacity={0.2} /></mesh>
    {fill > 0 && <>
      <mesh position-y={r} renderOrder={5}><sphereGeometry args={[r * 0.98, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><LiquidMat {...look} /></mesh>
      <mesh position-y={r + (h - r) / 2} renderOrder={5}><cylinderGeometry args={[r * 0.98, r * 0.98, h - r, 20]} /><LiquidMat {...look} /></mesh>
      <mesh position-y={h} rotation-x={-Math.PI / 2} renderOrder={5}><circleGeometry args={[r * 0.98, 20]} /><meshPhysicalMaterial color={look.color} transparent opacity={Math.min(0.9, look.opacity + 0.15)} roughness={0.05} clearcoat={1} depthWrite={false} /></mesh>
    </>}
    {children}
  </group>
}
/** 一块带倒角的木板：w × d、厚 t（m），holes 是板上的圆孔 [x, z, 半径]。原点在板的底面正中 */
export function board(w: number, d: number, t: number, holes: [number, number, number][] = []) {
  const W = w * M, D = d * M, s = new THREE.Shape()
  s.moveTo(-W / 2, -D / 2); s.lineTo(W / 2, -D / 2); s.lineTo(W / 2, D / 2); s.lineTo(-W / 2, D / 2); s.closePath()
  for (const [x, z, r] of holes) { const h = new THREE.Path(); h.absarc(x * M, -z * M, r * M, 0, Math.PI * 2, true); s.holes.push(h) }
  const e = Math.min(0.0012, t * 0.2) * M, g = new THREE.ExtrudeGeometry(s, { depth: t * M - 2 * e, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelSegments: 2, curveSegments: 20 })
  g.rotateX(-Math.PI / 2); g.translate(0, e, 0)
  return g
}
/** 木纹：浅色的榉木 */
const woodTex = memo((_: number) => {
  const { c, g } = canvas(256, 64); g.fillStyle = '#c99a62'; g.fillRect(0, 0, 256, 64)
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 70; i++) { const y = r() * 64; g.strokeStyle = `rgba(${r() < 0.5 ? '120,78,40' : '230,196,150'},${0.12 + r() * 0.2})`; g.lineWidth = 0.5 + r() * 1.6; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 2); g.stroke() }
  const t = tex(c); t.repeat.set(0.25, 0.25); return t
})
export const Wood = () => <meshStandardMaterial map={woodTex(0)} roughness={0.62} />
/** 试管架：底板、两头立板、中层板和顶板各一排孔。原点在底板底面正中，n 个孔沿 x 排开，孔距 gap（m） */
export function TubeRack({ n = 5, gap = 0.04 }: { n?: number; gap?: number }) {
  const L = n * gap + 0.024, D = 0.042
  const geo = useMemo(() => {
    const xs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * gap)
    return { base: board(L, D + 0.012, 0.012), top: board(L, D, 0.01, xs.map(x => [x, 0, TUBE.r + 0.0018] as [number, number, number])), mid: board(L - 0.02, D - 0.004, 0.008, xs.map(x => [x, 0, TUBE.r * 0.7] as [number, number, number])), end: board(0.012, D, 0.1) }
  }, [n, gap, L])
  return <group>
    <mesh geometry={geo.base} castShadow receiveShadow><Wood /></mesh>
    {[-1, 1].map(s => <mesh key={s} geometry={geo.end} position={[s * u(L / 2 - 0.006), u(0.012), 0]} castShadow><Wood /></mesh>)}
    <mesh geometry={geo.mid} position-y={u(0.035)} castShadow receiveShadow><Wood /></mesh>
    <mesh geometry={geo.top} position-y={u(0.09)} castShadow receiveShadow><Wood /></mesh>
  </group>
}
/** 试管在架子里的位置（相对架子原点）：第 i 支，管底落在中层板上 */
export const rackSlot = (i: number, n = 5, gap = 0.04) => [u((i - (n - 1) / 2) * gap), u(0.036), 0] as [number, number, number]

// ---------- 滴瓶、胶头滴管 ----------
/** 胶头滴管：细玻璃管，上面一只红色橡胶头。原点在管尖，沿 y 朝上，全长约 0.12 m */
export function Dropper({ fill = 0, look = CLEAR }: { fill?: number; look?: Look }) {
  const g = useMemo(() => ({
    tube: shell(m([[0.0012, 0], [0.0016, 0.002], [0.0035, 0.025], [0.0035, 0.09]]), 0.0007 * M, { segs: 20 }),
    bulb: lathe(m([[0, 0.122], [0.004, 0.121], [0.0068, 0.115], [0.0072, 0.104], [0.0058, 0.094], [0.0048, 0.086], [0.0052, 0.084], [0.0052, 0.08], [0, 0.08]]), { segs: 28, crease: 70 }),
  }), [])
  return <group>
    <mesh geometry={g.tube} renderOrder={7}><Glass opacity={0.3} /></mesh>
    {fill > 0.02 && <mesh position-y={(0.012 + fill * 0.025) * M} renderOrder={6}><cylinderGeometry args={[0.0024 * M, 0.0018 * M, fill * 0.05 * M, 12]} /><LiquidMat {...look} /></mesh>}
    <mesh geometry={g.bulb} castShadow><meshPhysicalMaterial color="#b3262a" roughness={0.45} clearcoat={0.4} /></mesh>
  </group>
}
/** 滴瓶（60 mL）：棕色或无色的小瓶，瓶口插着胶头滴管。原点在瓶底；dropper 为假时滴管已拿走 */
export function DropBottle({ label, band, look, brown = false, dropper = true }: { label: string; band?: string; look: Look; brown?: boolean; dropper?: boolean }) {
  const g = useMemo(() => shell(m([[0, 0], [0.018, 0], [0.021, 0.003], [0.021, 0.05], [0.011, 0.062], [0.0085, 0.064], [0.0085, 0.072]]), 0.0016 * M, { segs: 40 }), [])
  return <group>
    <mesh geometry={g} renderOrder={6}><Glass tint={brown ? '#5a3010' : undefined} opacity={brown ? 0.55 : 0.2} /></mesh>
    <mesh position-y={0.022 * M} renderOrder={5}><cylinderGeometry args={[0.019 * M, 0.019 * M, 0.04 * M, 28]} /><LiquidMat {...look} /></mesh>
    <mesh position={[0, 0.028 * M, 0]} rotation-y={0.2}><cylinderGeometry args={[0.0215 * M, 0.0215 * M, 0.022 * M, 28, 1, true, -0.9, 1.8]} /><meshStandardMaterial map={bottleLabel(label, band)} roughness={0.7} side={THREE.DoubleSide} /></mesh>
    {dropper && <group position-y={0.03 * M}><Dropper fill={0.4} look={look} /></group>}
  </group>
}
/** 细口瓶（250 mL），磨口塞。原点在瓶底 */
export function NarrowBottle({ label, band, sub, look = CLEAR, brown = false, level = 0.06 }: { label: string; band?: string; sub?: string; look?: Look; brown?: boolean; level?: number }) {
  const g = useMemo(() => shell(m([[0, 0], [0.026, 0], [0.03, 0.004], [0.03, 0.075], [0.011, 0.095], [0.009, 0.099], [0.009, 0.112]]), 0.002 * M, { segs: 40 }), [])
  return <group>
    <mesh geometry={g} renderOrder={6}><Glass tint={brown ? '#5a3010' : undefined} opacity={brown ? 0.6 : 0.2} /></mesh>
    <mesh position-y={(0.003 + level / 2) * M} renderOrder={5}><cylinderGeometry args={[0.0275 * M, 0.0275 * M, level * M, 32]} /><LiquidMat {...look} /></mesh>
    <mesh position={[0, 0.042 * M, 0]} rotation-y={0.25}><cylinderGeometry args={[0.0305 * M, 0.0305 * M, 0.032 * M, 32, 1, true, -0.9, 1.8]} /><meshStandardMaterial map={bottleLabel(label, band, sub)} roughness={0.7} side={THREE.DoubleSide} /></mesh>
    <mesh position-y={0.116 * M}><cylinderGeometry args={[0.008 * M, 0.007 * M, 0.012 * M, 24]} /><Glass opacity={0.45} /></mesh>
    <mesh position-y={0.125 * M} scale={[1, 0.45, 1]}><sphereGeometry args={[0.012 * M, 24, 12]} /><Glass opacity={0.45} /></mesh>
  </group>
}

// ---------- 酸式滴定管 ----------
/** 25 mL 酸式滴定管：原点在管尖，沿 y 朝上。0 刻度在 zero，25 刻度在 full */
export const BUR = { cap: 25, ri: 0.0045, ro: 0.0062, cock: 0.05, full: 0.095, zero: 0.488, top: 0.53 }
export const burY = (v: number) => BUR.zero - v / BUR.cap * (BUR.zero - BUR.full)
const buretteTex = memo((_: number) => {
  const W = 128, H = 4096, CAP = 25, { c, g } = canvas(W, H)
  const per = H / (CAP + 2), y0 = per
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#16233f'; g.textBaseline = 'middle'; g.font = `700 44px ui-monospace, Menlo, monospace`
  for (let i = 0; i <= CAP * 10; i++) {
    const y = y0 + i / 10 * per, big = i % 10 === 0, mid = i % 5 === 0
    g.fillRect(0, y - (big ? 3 : 1.5), big ? 64 : mid ? 46 : 28, big ? 6 : 3)
    if (big) g.fillText(String(i / 10), 70, y)
  }
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  return t
})
/** level：液面在几毫升的刻度；open：活塞开着（0–1） */
export function Burette({ level, open = 0, look = CLEAR }: { level: number; open?: number; look?: Look }) {
  const g = useMemo(() => ({
    body: shell(m([[BUR.ro * 0.75, BUR.cock + 0.012], [BUR.ro, BUR.cock + 0.03], [BUR.ro, BUR.top - 0.002], [BUR.ro + 0.0008, BUR.top]]), 0.0012 * M, { segs: 32 }),
    tip: shell(m([[0.0014, 0], [0.0018, 0.003], [0.0034, 0.03], [0.004, BUR.cock - 0.008]]), 0.0008 * M, { segs: 20 }),
    knob: lathe(m([[0, 0], [0.009, 0], [0.0105, 0.002], [0.0105, 0.005], [0.006, 0.008], [0.003, 0.012], [0, 0.012]]), { segs: 24 }),
  }), [])
  const yL = burY(Math.max(0, Math.min(BUR.cap, level)))
  const bandH = (BUR.cap + 2) / BUR.cap * (BUR.zero - BUR.full), bandTop = burY(-1)
  return <group>
    <mesh geometry={g.body} renderOrder={7}><Glass opacity={0.3} /></mesh>
    <mesh geometry={g.tip} renderOrder={7}><Glass opacity={0.34} /></mesh>
    <mesh position-y={u(BUR.cock)} renderOrder={7}><cylinderGeometry args={[u(0.0058), u(0.0058), u(0.028), 24]} /><Glass opacity={0.35} /></mesh>
    <group position-y={u(BUR.cock)} rotation-z={Math.PI / 2}>
      <group position-y={u(0.012)} rotation-y={open * Math.PI / 2}>
        <mesh geometry={g.knob} castShadow><meshPhysicalMaterial color="#eef3f3" transparent opacity={0.8} roughness={0.25} clearcoat={0.8} /></mesh>
        <RoundedBox args={[u(0.028), u(0.006), u(0.008)]} radius={u(0.002)} position-y={u(0.012)} castShadow><meshPhysicalMaterial color="#eef3f3" transparent opacity={0.8} roughness={0.25} clearcoat={0.8} /></RoundedBox>
      </group>
    </group>
    <mesh position-y={u((BUR.cock + 0.016 + yL) / 2)} renderOrder={5}><cylinderGeometry args={[u(BUR.ri - 0.0003), u(BUR.ri - 0.0003), u(Math.max(0.001, yL - BUR.cock - 0.016)), 20]} /><LiquidMat {...look} opacity={Math.min(0.95, look.opacity + 0.1)} /></mesh>
    <mesh position-y={u(yL)} rotation-x={Math.PI} renderOrder={6}><sphereGeometry args={[u(BUR.ri - 0.0003), 20, 6, 0, Math.PI * 2, 0, 0.9]} /><meshPhysicalMaterial color="#ffffff" transparent opacity={0.4} roughness={0.05} clearcoat={1} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    <mesh position-y={u(0.026)} renderOrder={5}><cylinderGeometry args={[u(0.0022), u(0.001), u(0.044), 10]} /><LiquidMat {...look} /></mesh>
    <mesh position-y={u(bandTop - bandH / 2)} rotation-y={-0.15} renderOrder={8}><cylinderGeometry args={[u(BUR.ro + 0.0003), u(BUR.ro + 0.0003), u(bandH), 24, 1, true, -0.55, 1.1]} /><meshBasicMaterial map={buretteTex(0)} transparent depthWrite={false} /></mesh>
    <mesh position-y={u(BUR.top)} rotation-x={Math.PI / 2}><torusGeometry args={[u(BUR.ro), u(0.0009), 8, 24]} /><Glass opacity={0.4} /></mesh>
  </group>
}

// ---------- 铁架台、蝴蝶夹 ----------
/** 铁架台：铸铁底座、镀铬立杆。原点在底座底面正中，立杆在 z = rodZ（m），高 rodH */
export function IronStand({ rodH = 0.75, rodZ = -0.06, w = 0.16, d = 0.24, children }: { rodH?: number; rodZ?: number; w?: number; d?: number; children?: ReactNode }) {
  const base = useMemo(() => board(w, d, 0.022), [w, d])
  const boss = useMemo(() => lathe(m([[0, 0], [0.02, 0], [0.02, 0.004], [0.016, 0.014], [0.012, 0.016], [0, 0.016]]), { segs: 32 }), [])
  const paint = <meshPhysicalMaterial color="#2c3135" roughness={0.55} metalness={0.35} clearcoat={0.35} clearcoatRoughness={0.5} roughnessMap={makeGrain('cast')} />
  return <group>
    <mesh geometry={base} position-y={u(0.003)} castShadow receiveShadow>{paint}</mesh>
    <mesh geometry={boss} position={[0, u(0.025), u(rodZ)]} castShadow>{paint}</mesh>
    <mesh position={[0, u(rodH / 2 + 0.03), u(rodZ)]} castShadow><cylinderGeometry args={[u(0.006), u(0.006), u(rodH), 24]} /><Metal kind="chrome" rough={0.1} /></mesh>
    <mesh position={[0, u(rodH + 0.032), u(rodZ)]}><sphereGeometry args={[u(0.0065), 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><Metal kind="chrome" rough={0.1} /></mesh>
    {children}
  </group>
}
/** 蝴蝶夹：铸铝夹座套在立杆上，一边伸出一条臂，臂端一对衬塑料的钢夹爪。原点在立杆中心，臂朝 +z，夹爪中心在 (gap, 0, reach) */
export function ButterflyClamp({ gap = 0.045, reach = 0.09 }: { gap?: number; reach?: number }) {
  const sleeve = useMemo(() => shell(m([[0.011, -0.016], [0.011, 0.016]]), u(0.004), { segs: 28 }), [])
  const alu = <Metal kind="aluminum" grain="cast" rough={0.45} />
  const ex = u(gap), ez = u(reach), sx = u(0.012), sz = u(0.024), len = Math.hypot(ex - sx, ez - sz - u(0.014)), ang = Math.atan2(ex - sx, ez - sz - u(0.014))
  return <group>
    <mesh geometry={sleeve} castShadow>{alu}</mesh>
    <mesh position={[0, 0, -u(0.027)]} rotation-x={Math.PI / 2}><cylinderGeometry args={[u(0.009), u(0.008), u(0.008), 16]} /><meshStandardMaterial color="#17191b" roughness={0.45} /></mesh>
    <RoundedBox args={[u(0.03), u(0.02), u(0.02)]} radius={u(0.004)} position={[0, 0, u(0.016)]} castShadow>{alu}</RoundedBox>
    <RoundedBox args={[u(0.008), u(0.012), len]} radius={u(0.003)} position={[(sx + ex) / 2, 0, (sz + ez - u(0.014)) / 2]} rotation-y={ang} castShadow>{alu}</RoundedBox>
    <group position={[ex, 0, ez]}>
      {[-1, 1].map(t => <group key={t} position={[t * u(0.0085), 0, 0]} rotation-y={t * 0.25}>
        <RoundedBox args={[u(0.0024), u(0.014), u(0.026)]} radius={u(0.001)} castShadow><Metal kind="stainless" grain="brushed" /></RoundedBox>
      </group>)}
    </group>
  </group>
}

// ---------- 小件 ----------
/** 一块带倒角的白瓷板（垫在锥形瓶下面）。原点在底面正中 */
export function Tile({ w = 0.15, d = 0.15 }: { w?: number; d?: number }) {
  return <RoundedBox args={[u(w), u(0.006), u(d)]} radius={u(0.0015)} smoothness={2} position-y={u(0.003)} receiveShadow castShadow><meshPhysicalMaterial color="#f3f2ed" roughness={0.2} clearcoat={0.8} /></RoundedBox>
}
/** 电子天平：白色机身，前面一块读数屏，上面一只不锈钢秤盘。原点在底面正中，秤盘面在 0.058 m */
export function Balance({ text }: { text: string }) {
  const pan = useMemo(() => disc(u(0.045), u(0.004), { chamfer: u(0.001) }), [])
  return <group>
    <RoundedBox args={[u(0.17), u(0.045), u(0.22)]} radius={u(0.008)} smoothness={3} position-y={u(0.0225)} castShadow receiveShadow><meshPhysicalMaterial color="#e9ebe9" roughness={0.42} clearcoat={0.35} /></RoundedBox>
    <group position={[0, u(0.03), u(0.11)]} rotation-x={-0.35}>
      <mesh><planeGeometry args={[u(0.15), u(0.03)]} /><meshStandardMaterial color="#2b3035" roughness={0.5} /></mesh>
      <Led text={text} w={u(0.07)} h={u(0.02)} position={[-u(0.03), 0, u(0.001)]} />
      {[0.03, 0.055].map(x => <mesh key={x} position={[u(x), 0, u(0.001)]}><circleGeometry args={[u(0.006), 16]} /><meshStandardMaterial color={x > 0.05 ? '#2f8f6b' : '#8a9094'} roughness={0.4} /></mesh>)}
    </group>
    <mesh position={[0, u(0.046), -u(0.02)]}><cylinderGeometry args={[u(0.01), u(0.012), u(0.008), 16]} /><Metal kind="stainless" /></mesh>
    <mesh geometry={pan} position={[0, u(0.05), -u(0.02)]} castShadow receiveShadow><Metal kind="stainless" grain="turned" /></mesh>
  </group>
}
/** 称量纸：一张白纸折成浅盒，原点在底面正中 */
export function WeighPaper({ s = 0.07 }: { s?: number }) {
  return <mesh position-y={u(0.0006)} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[u(s), u(s)]} /><meshStandardMaterial color="#f4f3ee" roughness={0.8} side={THREE.DoubleSide} /></mesh>
}
/** 不锈钢药匙：长柄，一头是小勺。原点在勺心，柄沿 +x */
export function Spatula({ full = false, powder = '#3a3c40' }: { full?: boolean; powder?: string }) {
  const bowl = useMemo(() => shell(m([[0, 0], [0.006, 0.0006], [0.009, 0.003], [0.01, 0.005]]), u(0.0006), { segs: 24, crease: 80 }), [])
  return <group>
    <mesh geometry={bowl} scale={[1.3, 1, 1]} castShadow><Metal kind="stainless" /></mesh>
    {full && <mesh position-y={u(0.004)} scale={[1.25, 0.5, 1]}><sphereGeometry args={[u(0.0085), 16, 10]} /><meshStandardMaterial color={powder} roughness={0.85} metalness={0.3} /></mesh>}
    <mesh position={[u(0.075), u(0.008), 0]} rotation-z={Math.PI / 2 - 0.08}><boxGeometry args={[u(0.003), u(0.13), u(0.0012)]} /><Metal kind="stainless" grain="brushed" /></mesh>
  </group>
}
/** 不锈钢镊子：两片弹簧钢，尖头夹着东西。原点在尖头，柄沿 +y */
export function Tweezers() {
  return <group>
    {[-1, 1].map(s => <mesh key={s} position={[s * u(0.003), u(0.06), 0]} rotation-z={-s * 0.05}><boxGeometry args={[u(0.0015), u(0.12), u(0.005)]} /><Metal kind="stainless" grain="brushed" /></mesh>)}
  </group>
}
/** 铁钉：钉帽、钉身、尖头。原点在钉尖，沿 +y；rust 表面长了多少红色的铜（0–1） */
export function Nail({ len = 0.06, copper = 0 }: { len?: number; copper?: number }) {
  const g = useMemo(() => lathe(m([[0, 0], [0.0016, 0.006], [0.0016, len - 0.002], [0.0042, len - 0.0015], [0.0042, len], [0, len]]), { segs: 20, crease: 40 }), [len])
  const col = new THREE.Color('#5c5f62').lerp(new THREE.Color('#a8462a'), copper)
  return <mesh geometry={g} castShadow><meshStandardMaterial color={col} metalness={1 - copper * 0.7} roughness={0.42 + copper * 0.4} /></mesh>
}
/** 铜片：一条薄的紫红色铜皮，thin 溶掉了多少（0–1，变薄变短）。原点在下端 */
export function CopperStrip({ w = 0.012, h = 0.05, thin = 0 }: { w?: number; h?: number; thin?: number }) {
  const k = 1 - thin * 0.55
  return <RoundedBox args={[u(w) * k, u(h) * (1 - thin * 0.3), u(0.0008)]} radius={u(0.0003)} position-y={u(h) * (1 - thin * 0.3) / 2} castShadow><Metal kind="copper" rough={0.3 + thin * 0.3} /></RoundedBox>
}
/** 表面皿：一只浅玻璃圆碟。原点在底面正中 */
export function WatchGlass({ r = 0.04, children }: { r?: number; children?: ReactNode }) {
  const g = useMemo(() => { const p: RY[] = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * 0.62; p.push([Math.sin(a) / Math.sin(0.62) * r, (1 - Math.cos(a)) / Math.sin(0.62) * r]) } return shell(m(p), 0.0015 * M, { segs: 48, crease: 80 }) }, [r])
  return <group><mesh geometry={g} renderOrder={7}><Glass opacity={0.25} /></mesh>{children}</group>
}
/** 玻璃罩：一只倒扣的钟形玻璃罩，顶上一个小提钮。原点在罩口正中 */
export function BellJar({ r = 0.07, h = 0.12 }: { r?: number; h?: number }) {
  const g = useMemo(() => {
    const p: RY[] = [[r, 0], [r, h * 0.45]]
    for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI / 2; p.push([Math.cos(a) * r, h * 0.45 + Math.sin(a) * h * 0.55]) }
    p[p.length - 1] = [0, h]
    return shell(m(p), 0.002 * M, { segs: 48, crease: 50 })
  }, [r, h])
  return <group>
    <mesh geometry={g} renderOrder={8}><Glass opacity={0.18} /></mesh>
    <mesh position-y={u(h + 0.008)} renderOrder={8}><sphereGeometry args={[u(0.01), 20, 12]} /><Glass opacity={0.4} /></mesh>
  </group>
}

// ---------- 手套 ----------
const FINGER = (() => { const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0, -1.3, 1.1], [0, -2.5, 0.6], [0, -2.8, -0.9], [0, -2.1, -1.9]].map(p => new THREE.Vector3(p[0], p[1], p[2]))); return new THREE.TubeGeometry(c, 20, 0.9, 10) })()
/**
 * 一只握着东西的手：蓝色丁腈手套、一圈卷边的袖口、一截白大褂的袖子往手腕方向伸出去，末端淡出。
 * 握着的东西从拳心穿过，拳心在原点；手腕朝 +y，手背朝 −z。s 是大小
 */
export function Glove({ s = 0.0068 * M }: { s?: number }) {
  const glove = <meshPhysicalMaterial color="#4a78c2" roughness={0.5} clearcoat={0.25} clearcoatRoughness={0.6} />
  const coat = <meshStandardMaterial color="#e8e8e3" roughness={0.88} side={THREE.DoubleSide} />
  return <group scale={s}><group position={[0, -0.2, -0.9]}>
    <RoundedBox args={[8.4, 7.4, 6.2]} radius={2.4} smoothness={3} position={[0, 4.6, -0.8]} castShadow>{glove}</RoundedBox>
    {[-2.9, -0.95, 0.95, 2.9].map((x, i) => <mesh key={x} geometry={FINGER} position={[x, 1.6, 1.4]} scale={[1, 0.95 - Math.abs(i - 1.5) * 0.06, 1]} castShadow>{glove}</mesh>)}
    <mesh position={[4.2, 1.8, 1.6]} rotation={[0.5, 0, 0.9]} castShadow><capsuleGeometry args={[1.05, 3.2, 6, 12]} />{glove}</mesh>
    <mesh position={[0, 9.4, -0.8]} castShadow><cylinderGeometry args={[4.5, 4.2, 4, 24]} />{glove}</mesh>
    <mesh position={[0, 11.5, -0.8]} rotation-x={Math.PI / 2}><torusGeometry args={[4.6, 0.55, 10, 28]} />{glove}</mesh>
    <mesh position={[0, 17.4, -0.8]} castShadow><cylinderGeometry args={[5.6, 4.9, 11, 24, 1, true]} />{coat}</mesh>
    <mesh position={[0, 12.2, -0.8]} rotation-x={Math.PI / 2}><torusGeometry args={[5.0, 0.5, 8, 28]} /><meshStandardMaterial color="#dcdcd6" roughness={0.9} /></mesh>
    <mesh position={[0, 26.5, -0.8]}><cylinderGeometry args={[5.9, 5.6, 7.5, 24, 1, true]} /><meshStandardMaterial color="#e8e8e3" roughness={0.88} transparent opacity={0.35} depthWrite={false} side={THREE.DoubleSide} /></mesh>
  </group></group>
}
