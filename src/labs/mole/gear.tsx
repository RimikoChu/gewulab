// 化验台上的器材：烧杯、量筒、100 mL 容量瓶、移液管和洗耳球、胶头滴管、玻璃棒、洗瓶、细口试剂瓶、称量瓶、电子天平、
// 浓度检测仪、500 mL 输液瓶、带袖子的手套、读数屏。尺寸都按米写（整个世界在一个放大 M 倍的组里），原点多半在底面正中。
import { useEffect, useMemo, type ReactNode } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, disc, lathe, shell, type RY } from '@/lab-kit'
import { FONT, ivLabel, label as bottleLabel, scaleTex } from './mats'

const memo = <T,>(f: (k: string) => T) => { const c = new Map<string, T>(); return (k: string) => { if (!c.has(k)) c.set(k, f(k)); return c.get(k)! } }

/** 玻璃：容器里还要画东西，用便宜的做法（半透明、不写深度、双面），反光调亮 */
export const GlassMat = ({ tint = '#a9c4c9', opacity = 0.16 }: { tint?: string; opacity?: number }) =>
  <meshPhysicalMaterial color={tint} transparent opacity={Math.min(0.5, opacity * 1.25)} roughness={0.03} metalness={0} clearcoat={1} clearcoatRoughness={0.03} envMapIntensity={3} depthWrite={false} side={THREE.DoubleSide} />
/** 几种液体的样子 */
export const LOOK = {
  water: { color: '#9ccfe6', opacity: 0.46 },
  salt: { color: '#93c9e2', opacity: 0.48 },        // 氯化钠溶液：无色，画得略带一点蓝才看得见
  glucose: { color: '#e9e2c2', opacity: 0.36 },
  acid: { color: '#e6dfc6', opacity: 0.5 },
  film: { color: '#5fb6e0', opacity: 0.55 },        // 烧杯壁上残留的溶液（示意色）
} as const
export type Look = { color: string; opacity: number }
export const LiquidMat = ({ look }: { look: Look }) => <meshPhysicalMaterial color={look.color} transparent opacity={look.opacity} roughness={0.08} clearcoat={0.6} envMapIntensity={0.9} depthWrite={false} side={THREE.DoubleSide} />

// ---------- 液体：按容器内壁的截面生成，液面做成凹的（凹液面） ----------
/** 截面在高度 y 处的内半径 */
function rAt(p: RY[], y: number) {
  for (let i = 1; i < p.length; i++) if (p[i][1] >= y) { const [r0, y0] = p[i - 1], [r1, y1] = p[i]; return y1 === y0 ? r1 : r0 + (r1 - r0) * (y - y0) / (y1 - y0) }
  return p[p.length - 1][0]
}
/** 从底到高度 h 的容积（m³），数值积分 */
function volTo(p: RY[], h: number) { let v = 0; const n = 120, y0 = p[0][1]; for (let i = 0; i < n; i++) { const y = y0 + (h - y0) * (i + 0.5) / n, r = rAt(p, y); v += Math.PI * r * r * (h - y0) / n } return v }
/** 要装到刻度 hMark 处的 frac 倍（0–1.2）时，液面有多高 */
export function levelFor(p: RY[], hMark: number, frac: number) {
  const want = volTo(p, hMark) * frac; let lo = p[0][1], hi = p[p.length - 1][1]
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (volTo(p, m) < want) lo = m; else hi = m }
  return (lo + hi) / 2
}
const liquidGeo = memo(k => {
  const [id, hs, ds] = k.split('|'), p = PROFILES[id], h = Number(hs), dip = Number(ds)
  const pts: RY[] = [[0, p[0][1]]]
  for (const q of p) { if (q[1] >= h) break; if (q[0] > 1e-6 || q[1] > p[0][1]) pts.push([q[0] * 0.985, q[1]]) }
  const rh = rAt(p, h) * 0.985
  pts.push([rh, h])
  for (let i = 1; i <= 6; i++) { const a = i / 6, x = rh * (1 - a); pts.push([x, h - dip * (1 - Math.pow(1 - a, 0.35))]) }
  return lathe(pts, { segs: 40, crease: 50 })
})
/** 容器里的一段液体：id 是容器内壁截面，h 液面高（m），dip 凹液面的深度 */
export function Liquid({ id, h, look, dip = 0.0012 }: { id: string; h: number; look: Look; dip?: number }) {
  const p = PROFILES[id]
  if (h <= p[0][1] + 0.0008) return null
  const q = Math.round(h / 0.0003) * 0.0003
  return <mesh geometry={liquidGeo(`${id}|${q.toFixed(5)}|${Math.min(dip, (q - p[0][1]) * 0.5).toFixed(5)}`)} renderOrder={5}><LiquidMat look={look} /></mesh>
}

// ---------- 各容器：外壁截面、内壁截面 ----------
const T = 0.0013   // 玻璃壁厚
const inner = (o: RY[], t = T): RY[] => o.map(([r, y], i) => [Math.max(0, r - (i === 0 ? 0 : t)), i === 0 ? y + t : y])
/** 100 mL 容量瓶外壁：平底、梨形的瓶身、细长的颈，颈口略外翻 */
const FLASK_O: RY[] = [[0, 0], [0.021, 0], [0.025, 0.002], [0.029, 0.012], [0.0315, 0.026], [0.031, 0.04], [0.027, 0.055], [0.019, 0.068], [0.0105, 0.078], [0.0072, 0.086], [0.0068, 0.094], [0.0068, 0.168], [0.0084, 0.172], [0.0086, 0.176]]
export const FLASK = { mark: 0.138, top: 0.176, neckR: 0.0068 }
const BEAKER_O: RY[] = [[0, 0], [0.0255, 0], [0.0275, 0.003], [0.0275, 0.072], [0.0292, 0.0745]]
const CYL = (r: number, h: number): RY[] => [[0, 0], [r, 0], [r, h - 0.002], [r + 0.0015, h]]
/** 各容器的内壁截面（液体用它生成） */
export const PROFILES: Record<string, RY[]> = {
  flask: inner(FLASK_O.slice(0, 13)),
  beaker: inner(BEAKER_O.slice(0, 4)),
  cyl100: inner(CYL(0.0145, 0.25).slice(0, 3)),
  cyl50: inner(CYL(0.011, 0.21).slice(0, 3)),
  cyl1000: inner(CYL(0.034, 0.45).slice(0, 3)),
  cup50: inner(CYL(0.0215, 0.072).slice(0, 3)),
}

/** 一圈细线（刻度线、标线）：套在半径 r 的玻璃外面 */
function Ring({ r, y, arc = Math.PI * 2, color = '#1a2a44', w = 0.0007 }: { r: number; y: number; arc?: number; color?: string; w?: number }) {
  return <mesh position-y={y} rotation-y={-arc / 2}><cylinderGeometry args={[r + 0.0003, r + 0.0003, w, 48, 1, true, 0, arc]} /><meshBasicMaterial color={color} side={THREE.DoubleSide} toneMapped={false} /></mesh>
}
/** 印在玻璃上的字（贴在曲面外面的一小片） */
export function Print({ text, r, y, w = 0.03, h = 0.012, color = '#1a2a44', rot = 0 }: { text: string; r: number; y: number; w?: number; h?: number; color?: string; rot?: number }) {
  const t = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w)
    const g = c.getContext('2d')!; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(c.height * 0.62)}px ${FONT}`; g.fillText(text, 128, c.height / 2, 248)
    const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x
  }, [text, w, h, color])
  useEffect(() => () => t.dispose(), [t])
  const arc = w / r
  return <mesh position-y={y} rotation-y={rot - arc / 2}><cylinderGeometry args={[r + 0.0004, r + 0.0004, h, 24, 1, true, 0, arc]} /><meshBasicMaterial map={t} transparent side={THREE.FrontSide} depthWrite={false} toneMapped={false} /></mesh>
}

// ---------- 容量瓶 ----------
const flaskGeo = memo(() => shell(FLASK_O, T, { segs: 64, crease: 40 }))
/** 100 mL 容量瓶，原点在瓶底正中。level 液面高（m）；stopper 塞子塞上没有；label 贴在瓶身的标签 */
export function VolFlask({ level = 0, look = LOOK.salt, stopper = false, tag, children }: { level?: number; look?: Look; stopper?: boolean; tag?: string; children?: ReactNode }) {
  return <group>
    <mesh geometry={flaskGeo('')} renderOrder={6} castShadow><GlassMat /></mesh>
    <Liquid id="flask" h={level} look={look} dip={0.0024} />
    <Ring r={FLASK.neckR} y={FLASK.mark} w={0.0009} />
    <Print text="100 mL  20 ℃" r={0.031} y={0.033} w={0.034} h={0.008} />
    <Print text="A" r={0.031} y={0.024} w={0.006} h={0.006} />
    {tag && <mesh position-y={0.042} rotation-y={-0.5}><cylinderGeometry args={[0.0318, 0.0318, 0.018, 32, 1, true, 0, 1]} /><meshStandardMaterial map={bottleLabel(tag, '#0b8277')} roughness={0.7} side={THREE.DoubleSide} /></mesh>}
    {/* 磨口塞：塞上时插在颈口，不塞时用细绳挂在颈边 */}
    {stopper ? <group position-y={FLASK.top - 0.012}><Stopper /></group> : <group position={[0.05, 0.0105, 0.03]} rotation={[0, 0.4, Math.PI / 2]}><Stopper /></group>}
    {children}
  </group>
}
/** 磨口玻璃塞（塑料头），原点在塞柄下端 */
export function Stopper() {
  return <group>
    <mesh position-y={0.007}><cylinderGeometry args={[0.0074, 0.0062, 0.014, 20]} /><GlassMat opacity={0.4} /></mesh>
    <mesh position-y={0.0165} geometry={useMemo(() => lathe([[0, 0], [0.0095, 0], [0.0105, 0.002], [0.0105, 0.006], [0.0085, 0.008], [0, 0.0085]], { segs: 24 }), [])}><meshPhysicalMaterial color="#e8eef2" roughness={0.35} clearcoat={0.5} /></mesh>
  </group>
}

// ---------- 烧杯 ----------
const beakerGeo = memo(() => shell(BEAKER_O, T, { segs: 56 }))
/** 100 mL 烧杯：原点在杯底正中。level 液面高（m）；film 内壁残留溶液的浓淡（0–1）；tilt 绕 z 倾倒的角度（弧度） */
export function Beaker({ level = 0, look = LOOK.salt, film = 0, children }: { level?: number; look?: Look; film?: number; children?: ReactNode }) {
  return <group>
    <mesh geometry={beakerGeo('')} renderOrder={6} castShadow><GlassMat /></mesh>
    {[0.25, 0.42, 0.59, 0.76].map((q, i) => <Ring key={q} r={0.0275} y={0.072 * q} arc={i % 2 ? 0.35 : 0.55} color="#f2f6f7" w={0.0008} />)}
    <Print text="100 mL" r={0.0275} y={0.062} w={0.02} h={0.006} color="#f2f6f7" rot={0.9} />
    <Liquid id="beaker" h={level} look={look} />
    {film > 0.01 && <mesh position-y={0.036} renderOrder={4}><cylinderGeometry args={[0.0257, 0.0257, 0.068, 40, 1, true]} /><meshBasicMaterial color={LOOK.film.color} transparent opacity={0.32 * film} depthWrite={false} side={THREE.DoubleSide} /></mesh>}
    {children}
  </group>
}

// ---------- 量筒 ----------
const CYL_SPEC = { 100: { r: 0.0145, h: 0.25, base: 0.04, cap: 100, scale: '100|1|5|10|mL' }, 50: { r: 0.011, h: 0.21, base: 0.034, cap: 50, scale: '50|1|5|10|mL' }, 1000: { r: 0.034, h: 0.45, base: 0.09, cap: 1000, scale: '1000|10|50|100|mL' } } as const
export type CylSize = keyof typeof CYL_SPEC
const cylGeo = memo(k => { const s = CYL_SPEC[Number(k) as CylSize]; return shell(CYL(s.r, s.h), T, { segs: 48 }) })
/** 量筒刻度的 0 和满量程在筒上的高度（m） */
export const cylAt = (size: CylSize, mL: number) => { const s = CYL_SPEC[size], y0 = 0.012, y1 = s.h - 0.03; return y0 + (y1 - y0) * mL / s.cap }
/** 量筒：六角形的底座、带嘴的筒身、一条刻度。原点在底座底面。mL 筒里溶液的体积 */
export function MeasCyl({ size, mL = 0, look = LOOK.salt, children }: { size: CylSize; mL?: number; look?: Look; children?: ReactNode }) {
  const s = CYL_SPEC[size], y0 = cylAt(size, 0), y1 = cylAt(size, s.cap)
  const foot = useMemo(() => { const g = new THREE.CylinderGeometry(s.base * 0.62, s.base * 0.66, 0.008, 6); g.translate(0, 0.004, 0); return g }, [s.base])
  const scale = scaleTex(s.scale)
  return <group>
    <mesh geometry={foot} castShadow renderOrder={6}><GlassMat opacity={0.3} /></mesh>
    <group position-y={0.006}>
      <mesh geometry={cylGeo(String(size))} renderOrder={6}><GlassMat /></mesh>
      {/* 刻度带：贴在朝镜头的一面；贴图底边对 0，上沿对满量程 */}
      <mesh position-y={(y0 + y1) / 2} renderOrder={7}>
        <cylinderGeometry args={[s.r + 0.0004, s.r + 0.0004, (y1 - y0) * 2048 / (2048 - 60), 24, 1, true, -0.25, 0.5]} />
        <meshBasicMaterial map={scale} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {mL > 0 && <Liquid id={size === 100 ? 'cyl100' : size === 50 ? 'cyl50' : 'cyl1000'} h={y0 + (y1 - y0) * mL / s.cap} look={look} dip={0.0015} />}
      {children}
    </group>
  </group>
}

// ---------- 小量杯（第 1 课） ----------
const cupGeo = memo(() => shell(CYL(0.0215, 0.072), T, { segs: 48 }))
/** 50 mL 玻璃量杯：mL 杯里水的体积 */
export function Cup({ mL = 0, look = LOOK.water }: { mL?: number; look?: Look }) {
  const hAt = (v: number) => 0.0015 + 0.062 * v / 50
  return <group>
    <mesh geometry={cupGeo('')} renderOrder={6} castShadow><GlassMat /></mesh>
    {[10, 20, 30, 40, 50].map(v => <Ring key={v} r={0.0215} y={hAt(v)} arc={0.5} color="#f2f6f7" w={0.0008} />)}
    <Liquid id="cup50" h={hAt(mL)} look={look} />
  </group>
}

// ---------- 移液管、洗耳球、胶头滴管、玻璃棒、洗瓶 ----------
/** 10 mL 移液管：上下两段细管，中间一个鼓肚，上端一圈标线。原点在管尖，沿 y 朝上，全长 0.42 m。fill 吸了多少（0–1，1 是到标线） */
export function Pipette({ fill = 0, look = LOOK.salt }: { fill?: number; look?: Look }) {
  const g = useMemo(() => shell([[0.0012, 0], [0.0028, 0.01], [0.0032, 0.12], [0.0075, 0.15], [0.0078, 0.2], [0.0032, 0.23], [0.0032, 0.42]], 0.0007, { segs: 24 }), [])
  // 液体从管尖往上灌：下细管 0–0.12，鼓肚 0.12–0.23，上细管到标线 0.33
  const top = fill * 0.33
  return <group>
    <mesh geometry={g} renderOrder={7}><GlassMat opacity={0.25} /></mesh>
    <Ring r={0.0032} y={0.33} w={0.0008} />
    {top > 0.002 && <>
      <mesh position-y={Math.min(top, 0.12) / 2} renderOrder={5}><cylinderGeometry args={[0.0024, 0.0016, Math.min(top, 0.12), 12]} /><LiquidMat look={look} /></mesh>
      {top > 0.12 && <mesh position-y={0.12 + Math.min(top - 0.12, 0.11) / 2} renderOrder={5}><cylinderGeometry args={[0.0068, 0.0068, Math.min(top - 0.12, 0.11), 20]} /><LiquidMat look={look} /></mesh>}
      {top > 0.23 && <mesh position-y={0.23 + (top - 0.23) / 2} renderOrder={5}><cylinderGeometry args={[0.0024, 0.0024, top - 0.23, 12]} /><LiquidMat look={look} /></mesh>}
    </>}
  </group>
}
/** 红色橡胶洗耳球，原点在嘴尖，球朝上 */
export function SuctionBulb({ squeeze = 0 }: { squeeze?: number }) {
  const g = useMemo(() => lathe([[0, 0], [0.003, 0], [0.004, 0.012], [0.008, 0.02], [0.022, 0.04], [0.026, 0.06], [0.022, 0.08], [0.012, 0.092], [0, 0.095]], { segs: 32, crease: 60 }), [])
  return <mesh geometry={g} scale={[1 - squeeze * 0.25, 1, 1 - squeeze * 0.25]} castShadow><meshPhysicalMaterial color="#b4242a" roughness={0.5} clearcoat={0.3} /></mesh>
}
/** 胶头滴管：原点在管尖，沿 y 朝上 */
export function Dropper({ fill = 0, look = LOOK.water }: { fill?: number; look?: Look }) {
  const g = useMemo(() => ({
    tube: shell([[0.0012, 0], [0.0016, 0.002], [0.0035, 0.025], [0.0035, 0.09]], 0.0007, { segs: 20 }),
    bulb: lathe([[0, 0.122], [0.004, 0.121], [0.0068, 0.115], [0.0072, 0.104], [0.0058, 0.094], [0.0048, 0.086], [0.0052, 0.084], [0.0052, 0.08], [0, 0.08]], { segs: 28, crease: 70 }),
  }), [])
  return <group>
    <mesh geometry={g.tube} renderOrder={7}><GlassMat opacity={0.3} /></mesh>
    {fill > 0.02 && <mesh position-y={0.012 + fill * 0.0125} renderOrder={6}><cylinderGeometry args={[0.0024, 0.0018, fill * 0.025, 12]} /><LiquidMat look={look} /></mesh>}
    <mesh geometry={g.bulb} castShadow><meshPhysicalMaterial color="#b3262a" roughness={0.45} clearcoat={0.4} /></mesh>
  </group>
}
/** 玻璃棒：原点在下端，长 0.2 m */
export function GlassRod({ len = 0.2 }: { len?: number }) {
  return <mesh position-y={len / 2} renderOrder={7}><capsuleGeometry args={[0.0028, len - 0.0056, 4, 12]} /><GlassMat opacity={0.4} /></mesh>
}
/** 洗瓶：软塑料瓶，瓶盖上一根弯管。原点在瓶底 */
export function WashBottle() {
  const body = useMemo(() => lathe([[0, 0], [0.03, 0], [0.034, 0.006], [0.034, 0.1], [0.028, 0.118], [0.012, 0.128], [0.012, 0.138], [0, 0.138]], { segs: 40 }), [])
  const tube = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.13, 0), new THREE.Vector3(0, 0.19, 0), new THREE.Vector3(0.02, 0.215, 0), new THREE.Vector3(0.06, 0.2, 0), new THREE.Vector3(0.075, 0.185, 0)]), 30, 0.0022, 8), [])
  return <group>
    <mesh geometry={body} castShadow><meshPhysicalMaterial color="#eef1ef" roughness={0.35} transmission={0} transparent opacity={0.82} clearcoat={0.3} /></mesh>
    <mesh position-y={0.04}><cylinderGeometry args={[0.0345, 0.0345, 0.045, 32, 1, true, -0.8, 1.6]} /><meshStandardMaterial map={bottleLabel('蒸馏水', '#2f6fb3')} roughness={0.7} side={THREE.DoubleSide} /></mesh>
    <mesh position-y={0.136}><cylinderGeometry args={[0.0135, 0.0135, 0.014, 20]} /><meshStandardMaterial color="#2c64a8" roughness={0.5} /></mesh>
    <mesh geometry={tube}><meshPhysicalMaterial color="#f2f4f2" roughness={0.3} transparent opacity={0.85} /></mesh>
  </group>
}

// ---------- 试剂瓶、称量瓶 ----------
/** 500 mL 细口试剂瓶：原点在瓶底。level 瓶里溶液的高度（m） */
export function ReagentBottle({ text, sub, band = '#2f6fb3', level = 0.09, look = LOOK.salt, plug = true }: { text: string; sub?: string; band?: string; level?: number; look?: Look; plug?: boolean }) {
  const o: RY[] = [[0, 0], [0.036, 0], [0.04, 0.004], [0.04, 0.12], [0.018, 0.145], [0.0125, 0.15], [0.0125, 0.168], [0.0138, 0.172]]
  const g = useMemo(() => shell(o, 0.0022, { segs: 48 }), [])   // eslint-disable-line react-hooks/exhaustive-deps
  return <group>
    <mesh geometry={g} renderOrder={6} castShadow><GlassMat opacity={0.22} /></mesh>
    {level > 0 && <mesh position-y={0.003 + level / 2} renderOrder={5}><cylinderGeometry args={[0.0372, 0.0372, level, 40]} /><LiquidMat look={look} /></mesh>}
    {text && <mesh position-y={0.066} rotation-y={-0.6}><cylinderGeometry args={[0.0405, 0.0405, 0.05, 40, 1, true, 0, 1.2]} /><meshStandardMaterial map={bottleLabel(text, band, sub)} roughness={0.7} side={THREE.DoubleSide} /></mesh>}
    {plug && <group position-y={0.158}><Stopper /></group>}
  </group>
}
/** 称量瓶：矮胖的玻璃瓶带磨口盖，盖子斜靠在瓶边。原点在瓶底。content 里面装的东西 */
export function WeighBottle({ r = 0.03, h = 0.05, children, lid = true }: { r?: number; h?: number; children?: ReactNode; lid?: boolean }) {
  const g = useMemo(() => shell([[0, 0], [r - 0.003, 0], [r, 0.003], [r, h]], 0.0018, { segs: 40 }), [r, h])
  const cap = useMemo(() => lathe([[0, 0.012], [r * 0.4, 0.011], [r + 0.0015, 0.004], [r + 0.0015, 0], [r - 0.002, 0], [r - 0.002, -0.008], [r - 0.004, -0.008], [r - 0.004, 0.002], [0, 0.008]], { segs: 40, closed: false }), [r])
  return <group>
    <mesh geometry={g} renderOrder={6} castShadow><GlassMat opacity={0.2} /></mesh>
    {children}
    {lid && <mesh geometry={cap} position={[r + 0.01, h * 0.55, 0]} rotation-z={1.25} renderOrder={6}><GlassMat opacity={0.3} /></mesh>}
  </group>
}
/** 一堆白色的晶体粉末（圆锥形的小堆），原点在堆底中心；r 半径 */
export function Pile({ r, color = '#f4f4ef' }: { r: number; color?: string }) {
  const g = useMemo(() => lathe([[0, 0], [r, 0], [r * 0.85, r * 0.12], [r * 0.45, r * 0.42], [r * 0.15, r * 0.56], [0, r * 0.58]], { segs: 32, crease: 80 }), [r])
  if (r < 0.0008) return null
  return <mesh geometry={g} castShadow receiveShadow><meshStandardMaterial color={color} roughness={0.95} /></mesh>
}
/** 一把铝粒：几十粒不规则的小块 */
export function Granules({ n, spread, size = 0.0035, color = '#c9ccd0', metal = true }: { n: number; spread: number; size?: number; color?: string; metal?: boolean }) {
  const pts = useMemo(() => { let s = 17; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: n }, (_, i) => { const a = r() * 6.283, d = Math.sqrt(r()) * spread, layer = Math.floor(i / 40); return [Math.cos(a) * d, size * 0.5 + layer * size * 0.8 + r() * size * 0.3, Math.sin(a) * d, r() * 3, r() * 3] as const }) }, [n, spread, size])
  return <group>{pts.map(([x, y, z, a, b], i) => <mesh key={i} position={[x, y, z]} rotation={[a, b, 0]} castShadow><dodecahedronGeometry args={[size * 0.55, 0]} />{metal ? <Metal kind="aluminum" rough={0.42} env={0.6} /> : <meshStandardMaterial color={color} roughness={0.8} />}</mesh>)}</group>
}

// ---------- 电子天平 ----------
/** 读数屏：深色底、亮字，几行。text 每行一句，最后一行是大字读数 */
export function Screen({ lines, w, h, color = '#7dffb0' }: { lines: string[]; w: number; h: number; color?: string }) {
  const key = lines.join('\n')
  const { tex, c } = useMemo(() => { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { tex: t, c } }, [w, h])
  useEffect(() => {
    const g = c.getContext('2d')!, W = c.width, H = c.height, n = lines.length
    g.fillStyle = '#0b1411'; g.fillRect(0, 0, W, H); g.fillStyle = color; g.textBaseline = 'middle'; g.textAlign = 'center'
    lines.forEach((s, i) => {
      const last = i === n - 1, size = last ? H * (n === 1 ? 0.62 : 0.42) : H * 0.18
      g.font = `${last ? 700 : 500} ${Math.round(size)}px ${last ? 'ui-monospace, Menlo, monospace' : FONT}`
      g.fillText(s, W / 2, n === 1 ? H / 2 : last ? H * 0.68 : H * (0.18 + i * 0.2), W - 20)
    })
    tex.needsUpdate = true
  }, [key, c, tex, color])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => tex.dispose(), [tex])
  return <mesh><planeGeometry args={[w, h]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
}
/** 电子天平（0.01 g）：白色机身、前面斜面上的液晶屏和按键、方形不锈钢秤盘；shield 带玻璃防风罩。原点在机身底面正中，秤盘面在 PAN_Y */
export const PAN_Y = 0.088
export function Balance({ reading, shield = false, children }: { reading: string; shield?: boolean; children?: ReactNode }) {
  return <group>
    <RoundedBox args={[0.21, 0.07, 0.3]} radius={0.012} smoothness={3} position={[0, 0.035, 0]} castShadow receiveShadow><meshPhysicalMaterial color="#eceeec" roughness={0.38} clearcoat={0.4} /></RoundedBox>
    {/* 前面的斜面操作板 */}
    <mesh position={[0, 0.05, 0.155]} rotation-x={-0.55}><boxGeometry args={[0.2, 0.05, 0.012]} /><meshPhysicalMaterial color="#2a2e33" roughness={0.4} clearcoat={0.5} /></mesh>
    <group position={[-0.035, 0.052, 0.162]} rotation-x={-0.55}><Screen lines={[reading]} w={0.095} h={0.03} /></group>
    {['去皮', '开关'].map((s, i) => <mesh key={s} position={[0.055 + i * 0.03, 0.05, 0.163]} rotation-x={-0.55 + Math.PI / 2}><cylinderGeometry args={[0.009, 0.009, 0.004, 20]} /><meshStandardMaterial color={i ? '#c4c8cc' : '#3d8f86'} roughness={0.5} /></mesh>)}
    {[-1, 1].flatMap(a => [-1, 1].map(b => <mesh key={`${a}${b}`} position={[a * 0.09, 0.004, b * 0.13]}><cylinderGeometry args={[0.009, 0.011, 0.008, 16]} /><meshStandardMaterial color="#222" roughness={0.7} /></mesh>))}
    {/* 秤盘：支柱上一块方盘 */}
    <mesh position={[0, 0.078, -0.03]}><cylinderGeometry args={[0.008, 0.012, 0.016, 16]} /><Metal kind="stainless" /></mesh>
    <RoundedBox args={[0.13, 0.004, 0.13]} radius={0.0018} smoothness={2} position={[0, PAN_Y - 0.002, -0.03]} castShadow receiveShadow><Metal kind="stainless" rough={0.38} env={0.8} /></RoundedBox>
    {shield && <group position={[0, 0.07, -0.03]}>
      {[[0, 0.09, -0.08, 0.2, 0.18, 0.003], [-0.1, 0.09, 0, 0.003, 0.18, 0.16], [0.1, 0.09, 0, 0.003, 0.18, 0.16], [0, 0.18, 0, 0.2, 0.003, 0.16]].map(([x, y, z, a, b, c], i) =>
        <mesh key={i} position={[x, y, z]} renderOrder={8}><boxGeometry args={[a, b, c]} /><GlassMat opacity={0.12} /></mesh>)}
      {[[-0.1, 0.09, -0.08], [0.1, 0.09, -0.08], [-0.1, 0.09, 0.08], [0.1, 0.09, 0.08]].map((p, i) => <mesh key={i} position={p as [number, number, number]}><boxGeometry args={[0.006, 0.18, 0.006]} /><meshStandardMaterial color="#d9dcda" roughness={0.4} /></mesh>)}
    </group>}
    <group position={[0, PAN_Y, -0.03]}>{children}</group>
  </group>
}

// ---------- 浓度检测仪 ----------
/** 台式浓度检测仪：深灰机身、斜面屏、一支探头插在架上。原点在机身底面正中。probe 探头位置的偏移（插在仪器旁 / 伸进瓶里） */
export function Meter({ lines }: { lines: string[] }) {
  return <group>
    <RoundedBox args={[0.2, 0.08, 0.16]} radius={0.01} smoothness={3} position={[0, 0.04, 0]} castShadow receiveShadow><meshPhysicalMaterial color="#3a4147" roughness={0.45} clearcoat={0.4} /></RoundedBox>
    <mesh position={[0, 0.1, -0.02]} rotation-x={-0.35}><boxGeometry args={[0.18, 0.08, 0.02]} /><meshPhysicalMaterial color="#e5e8e6" roughness={0.4} clearcoat={0.4} /></mesh>
    <group position={[0, 0.102, -0.008]} rotation-x={-0.35}><Screen lines={lines} w={0.15} h={0.06} /></group>
    {/* 电极架和探头 */}
    <mesh position={[0.13, 0.11, 0]} castShadow><cylinderGeometry args={[0.004, 0.004, 0.22, 12]} /><Metal kind="chrome" /></mesh>
    <mesh position={[0.13, 0.004, 0]} castShadow><cylinderGeometry args={[0.03, 0.032, 0.008, 24]} /><meshStandardMaterial color="#2a2e33" roughness={0.6} /></mesh>
  </group>
}
/** 检测仪的探头：黑色细杆，下端一截白色的测量头。原点在下端 */
export function Probe() {
  return <group>
    <mesh position-y={0.012}><cylinderGeometry args={[0.0045, 0.0045, 0.024, 16]} /><meshStandardMaterial color="#e7e7e2" roughness={0.5} /></mesh>
    <mesh position-y={0.09}><cylinderGeometry args={[0.0045, 0.0045, 0.13, 16]} /><meshStandardMaterial color="#1d1f22" roughness={0.5} /></mesh>
  </group>
}

// ---------- 500 mL 输液瓶 ----------
const ivGeo = memo(() => shell([[0, 0], [0.034, 0], [0.037, 0.004], [0.037, 0.13], [0.03, 0.15], [0.016, 0.165], [0.015, 0.18], [0.0165, 0.184]], 0.0025, { segs: 40 }))
/** 500 mL 玻璃输液瓶：瓶签、铝塑组合盖。原点在瓶底。full 装满没有 */
export function IVBottle({ full = true, lowPoly = false, name, pct }: { full?: boolean; lowPoly?: boolean; name?: string; pct?: string }) {
  return <group>
    <mesh geometry={ivGeo('')} renderOrder={6} castShadow={!lowPoly}><GlassMat opacity={0.22} /></mesh>
    {full && <mesh position-y={0.065} renderOrder={5}><cylinderGeometry args={[0.0342, 0.0342, 0.122, lowPoly ? 16 : 32]} /><LiquidMat look={LOOK.water} /></mesh>}
    <mesh position-y={0.07}><cylinderGeometry args={[0.0373, 0.0373, 0.07, lowPoly ? 16 : 32, 1, true, -0.9, 1.8]} /><meshStandardMaterial map={ivLabel(name, pct)} roughness={0.7} side={THREE.DoubleSide} /></mesh>
    <mesh position-y={0.188} geometry={useMemo(() => disc(0.018, 0.012), [])}><Metal kind="aluminum" grain="turned" /></mesh>
    <mesh position-y={0.2}><cylinderGeometry args={[0.012, 0.014, 0.004, 20]} /><meshStandardMaterial color="#2b6cb3" roughness={0.5} /></mesh>
  </group>
}

// ---------- 带袖子的手套 ----------
const FINGER = new THREE.CapsuleGeometry(0.0075, 0.03, 4, 10)
/**
 * 一只戴丁腈手套的手，袖口外面是白色的洁净服袖子。原点在手掌心；手指朝 -y，手背朝 +z。
 * grip 0–1：手指弯曲握住东西的程度
 */
export function Glove({ grip = 0.6, sleeve = 0.16 }: { grip?: number; sleeve?: number }) {
  const glove = <meshPhysicalMaterial color="#5c86c7" roughness={0.5} clearcoat={0.25} clearcoatRoughness={0.6} />
  const cloth = <meshStandardMaterial color="#eef0f1" roughness={0.92} />
  return <group scale={0.85}>
    <RoundedBox args={[0.072, 0.07, 0.03]} radius={0.013} smoothness={3} position={[0, 0.01, 0]} castShadow>{glove}</RoundedBox>
    {[-0.025, -0.0085, 0.0085, 0.025].map((x, i) => <group key={x} position={[x, -0.022, 0.002]} rotation-x={-grip * 1.2}>
      <mesh geometry={FINGER} position-y={-0.019 * (1 - Math.abs(i - 1.5) * 0.08)} scale={[1, 1 - Math.abs(i - 1.5) * 0.1, 1]} castShadow>{glove}</mesh>
    </group>)}
    <group position={[0.04, 0.0, -0.008]} rotation={[-grip * 0.6, 0, 0.9]}><mesh geometry={FINGER} position-y={-0.016} castShadow>{glove}</mesh></group>
    {/* 手腕和手套的长袖口 */}
    <mesh position-y={0.06} castShadow><cylinderGeometry args={[0.03, 0.028, 0.04, 24]} />{glove}</mesh>
    <mesh position-y={0.083}><torusGeometry args={[0.031, 0.003, 8, 24]} />{glove}</mesh>
    {/* 洁净服的袖子：一截布筒，袖口收紧 */}
    <mesh position-y={0.08 + sleeve / 2} castShadow><cylinderGeometry args={[0.044, 0.034, sleeve, 24]} />{cloth}</mesh>
    <mesh position-y={0.082}><torusGeometry args={[0.034, 0.005, 8, 24]} />{cloth}</mesh>
  </group>
}
