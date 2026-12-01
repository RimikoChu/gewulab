// 实验台上的器材：玻璃材质、液体、烧杯、长颈漏斗、铁架台和夹子、钢直尺、细口瓶、滴瓶、显微镜、载玻片、吸水纸、手套、洋葱、
// 梯度盘和小培养皿、铺展水槽、盆栽绿萝。尺寸都按米写，乘 M 变成画面单位；每件器材的原点多半在底面正中。
import { useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { mergeGeometries as mergeG } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBox } from '@react-three/drei'
import { Metal, disc, lathe, shell, type RY } from '@/lab-kit'
import { rng, type V3 } from './kit'
import { M } from './world'

export const m = (p: RY[]): RY[] => p.map(([r, y]) => [r * M, y * M])
const memo = <K, T>(f: (k: K) => T) => { const c = new Map<K, T>(); return (k: K) => { if (!c.has(k)) c.set(k, f(k)); return c.get(k)! } }

/** 玻璃：容器里还要画东西，用半透明、不写深度、双面的做法，反光调亮 */
export const Glass = ({ tint = '#a9c4c8', opacity = 0.16 }: { tint?: string; opacity?: number }) =>
  <meshPhysicalMaterial color={tint} transparent opacity={Math.min(0.4, opacity * 1.25)} roughness={0.02} metalness={0} clearcoat={1} clearcoatRoughness={0.02} envMapIntensity={3.2} specularIntensity={1} depthWrite={false} side={THREE.DoubleSide} />
/** 一段液体：圆柱形的液体加一层亮的液面。原点在液体底面正中 */
export function LiquidBody({ r, h, color, opacity = 0.42, r1 }: { r: number; h: number; color: string; opacity?: number; r1?: number }) {
  if (h < 0.002) return null
  return <>
    <mesh position={[0, h / 2, 0]} renderOrder={5}><cylinderGeometry args={[r1 ?? r, r, h, 40]} /><meshStandardMaterial color={color} transparent opacity={opacity} roughness={0.4} envMapIntensity={0.3} depthWrite={false} /></mesh>
    <mesh position={[0, h + 0.001, 0]} rotation-x={-Math.PI / 2} renderOrder={5}><circleGeometry args={[r1 ?? r, 40]} /><meshPhysicalMaterial color={color} transparent opacity={Math.min(0.9, opacity + 0.15)} roughness={0.05} clearcoat={0.6} envMapIntensity={0.9} depthWrite={false} /></mesh>
  </>
}

/** 画在贴图上的标签：白底黑字，第二行小字 */
const labelTex = memo((key: string) => {
  const [a, b = ''] = key.split('|'), c = document.createElement('canvas'); c.width = 256; c.height = 160
  const g = c.getContext('2d')!; g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, 256, 160); g.strokeStyle = '#b8342c'; g.lineWidth = 6; g.strokeRect(8, 8, 240, 144)
  g.fillStyle = '#1d2327'; g.textAlign = 'center'; g.font = '700 46px "PingFang SC", "Microsoft YaHei", sans-serif'; g.fillText(a, 128, 72)
  g.font = '600 34px ui-monospace, Menlo, monospace'; g.fillText(b, 128, 124)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
})
/** 贴在圆柱面上的一张标签。r 是圆柱半径，w、h 是标签大小（都已乘 M） */
export function WrapLabel({ text, r, w, h, y }: { text: string; r: number; w: number; h: number; y: number }) {
  const ang = w / r
  return <mesh position-y={y}><cylinderGeometry args={[r * 1.01, r * 1.01, h, 32, 1, true, -ang / 2, ang]} /><meshStandardMaterial map={labelTex(text)} roughness={0.7} /></mesh>
}

// ---------- 烧杯、漏斗、铁架台、尺子 ----------
const beakerGeo = memo((k: string) => { const [r, h] = k.split(',').map(Number); return shell(m([[0, 0], [r - 0.005, 0], [r, 0.005], [r, h - 0.004], [r + 0.002, h - 0.0008], [r + 0.0028, h]]), 0.002 * M, { segs: 64 }) })
/** 烧杯：r、h 是半径和高（m），原点在杯底正中；fill 盛到几分之几；液体颜色 color；正面一排白色刻度 */
export function Beaker({ r = 0.042, h = 0.12, fill = 0, color = '#cfe6ee', opacity = 0.32, children }: { r?: number; h?: number; fill?: number; color?: string; opacity?: number; children?: ReactNode }) {
  const R = r * M, H = h * M, wall = 0.002 * M
  return <group>
    <mesh geometry={beakerGeo(`${r},${h}`)} renderOrder={6}><Glass /></mesh>
    {/* 倾倒口：杯沿上一小段往外翻 */}
    <mesh position={[-R - 0.004 * M, H - 0.002 * M, 0]} rotation-z={-0.5}><torusGeometry args={[0.008 * M, 0.0016 * M, 6, 14, Math.PI]} /><Glass opacity={0.24} /></mesh>
    {[0.25, 0.42, 0.59, 0.76].map((q, i) => <mesh key={q} position={[0, H * q, 0]} rotation-y={Math.PI / 2 - 0.3}><cylinderGeometry args={[R + 0.0012 * M, R + 0.0012 * M, 0.0018 * M, 24, 1, true, 0, i % 2 ? 0.22 : 0.38]} /><meshBasicMaterial color="#f4f7f8" transparent opacity={0.85} side={THREE.DoubleSide} depthWrite={false} /></mesh>)}
    {fill > 0.005 && <group position-y={wall}><LiquidBody r={R - wall - 0.001} h={H * fill - wall} color={color} opacity={opacity} /></group>}
    {children}
  </group>
}
/** 长颈漏斗（倒过来用）：下面是球形的斗，上面一根长颈。原点在斗口（最下沿）正中。neck 颈长（m） */
export const FUNNEL = { r: 0.03, bulb: 0.05, neck: 0.3, tube: 0.0058 }
const funnelGeo = () => {
  const { r, bulb, neck, tube } = FUNNEL, pts: RY[] = [[r + 0.0015, 0], [r, 0.003]]
  for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI / 2; pts.push([r - (r - tube) * Math.sin(a) ** 1.4, bulb * (1 - Math.cos(a)) * 1.0]) }
  pts.push([tube, bulb + 0.01], [tube, bulb + neck])
  return shell(m(pts), 0.0012 * M, { segs: 56, crease: 60 })
}
export function Funnel({ level, color }: { level?: number; color: string }) {
  const g = useMemo(funnelGeo, []), { r, bulb, tube } = FUNNEL
  // 斗里装满溶液；颈里的液柱高 level（m，从斗顶算起）
  const fillG = useMemo(() => { const pts: RY[] = [[0, 0.001], [r - 0.0014, 0.001]]; for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI / 2; pts.push([Math.max(tube - 0.0012, r - 0.0014 - (r - tube) * Math.sin(a) ** 1.4), bulb * (1 - Math.cos(a))]) } pts.push([0, bulb]); return lathe(m(pts), { segs: 40 }) }, [r, bulb, tube])
  return <group>
    <mesh geometry={g} renderOrder={7}><Glass opacity={0.14} tint="#c8dde0" /></mesh>
    <mesh geometry={fillG} renderOrder={8}><meshStandardMaterial color={color} transparent opacity={0.6} roughness={0.3} emissive={color} emissiveIntensity={0.3} depthWrite={false} /></mesh>
    {level !== undefined && <><mesh position-y={(bulb + 0.005 + level / 2) * M} renderOrder={5}><cylinderGeometry args={[(tube - 0.0013) * M, (tube - 0.0013) * M, Math.max(0.001, level + 0.01) * M, 16]} /><meshStandardMaterial color={color} transparent opacity={0.8} roughness={0.3} emissive={color} emissiveIntensity={0.2} depthWrite={false} /></mesh>
    {/* 颈里的液面：一道亮线，好找 */}
    <mesh position-y={(bulb + 0.01 + level) * M}><cylinderGeometry args={[(tube + 0.0006) * M, (tube + 0.0006) * M, 0.0016 * M, 16, 1, true]} /><meshBasicMaterial color="#ffe9a8" toneMapped={false} side={THREE.DoubleSide} /></mesh></>}
  </group>
}
/** 蒙在斗口上的膜：半透膜（玻璃纸）是透亮的薄片，纱布是一格格的白布；外面一圈棉线扎紧，线头垂下来 */
export function FunnelFilm({ kind }: { kind: 'semi' | 'gauze' }) {
  const R = (FUNNEL.r + 0.006) * M
  const gauze = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!; g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(250,248,240,0.95)'; g.lineWidth = 3; for (let i = 0; i < 64; i += 8) { g.beginPath(); g.moveTo(i + 1, 0); g.lineTo(i + 1, 64); g.stroke(); g.beginPath(); g.moveTo(0, i + 1); g.lineTo(64, i + 1); g.stroke() } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); return t }, [])
  return <group>
    <mesh rotation-x={Math.PI / 2} position-y={-0.0006 * M}><circleGeometry args={[R, 40]} />
      {kind === 'semi' ? <meshPhysicalMaterial color="#e8eef0" transparent opacity={0.45} roughness={0.15} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} /> : <meshStandardMaterial map={gauze} transparent alphaTest={0.2} color="#ffffff" roughness={0.9} side={THREE.DoubleSide} />}
    </mesh>
    {/* 翻上来包住斗沿的一圈 */}
    <mesh position-y={0.004 * M}><cylinderGeometry args={[(FUNNEL.r + 0.0022) * M, (FUNNEL.r + 0.0028) * M, 0.012 * M, 40, 1, true]} /><meshStandardMaterial color={kind === 'semi' ? '#dfe8ea' : '#f4f2ea'} transparent opacity={kind === 'semi' ? 0.55 : 0.9} roughness={0.5} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    <mesh position-y={0.006 * M} rotation-x={Math.PI / 2}><torusGeometry args={[(FUNNEL.r + 0.0028) * M, 0.0012 * M, 6, 48]} /><meshStandardMaterial color="#efe9d8" roughness={0.9} /></mesh>
    <mesh position={[(FUNNEL.r + 0.004) * M, 0.0, 0.004 * M]} rotation-z={0.3}><cylinderGeometry args={[0.0009 * M, 0.0009 * M, 0.02 * M, 5]} /><meshStandardMaterial color="#efe9d8" roughness={0.9} /></mesh>
  </group>
}
/** 铁架台：铸铁底座、镀铬立杆；h 处一只十字夹伸出一根夹持杆，杆头一只烧瓶夹（两片带软垫的夹爪）。原点在底座底面正中，夹爪中心在 (reach, h, 0) */
export function Stand({ h, reach = 0.12, rodH = 0.55 }: { h: number; reach?: number; rodH?: number }) {
  const base = useMemo(() => { const s = new THREE.Shape(); s.moveTo(-0.07 * M, -0.1 * M); s.lineTo(0.07 * M, -0.1 * M); s.lineTo(0.07 * M, 0.06 * M); s.lineTo(-0.07 * M, 0.06 * M); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.012 * M, bevelEnabled: true, bevelThickness: 0.003 * M, bevelSize: 0.004 * M, bevelSegments: 2 }); g.rotateX(-Math.PI / 2); return g }, [])
  const z0 = -0.05 * M
  return <group>
    <mesh geometry={base} position-y={0.003 * M} castShadow receiveShadow><meshPhysicalMaterial color="#2b3135" roughness={0.45} metalness={0.3} clearcoat={0.5} /></mesh>
    <mesh position={[0, rodH * M / 2, z0]} castShadow><cylinderGeometry args={[0.0055 * M, 0.0055 * M, rodH * M, 18]} /><Metal kind="chrome" /></mesh>
    {/* 十字夹：一块铸锌的方块，两只翼形螺钉 */}
    <RoundedBox args={[0.026 * M, 0.03 * M, 0.026 * M]} radius={0.012} position={[0, h * M, z0]} castShadow><Metal kind="zinc" grain="cast" /></RoundedBox>
    <mesh position={[-0.02 * M, h * M, z0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.003 * M, 0.003 * M, 0.02 * M, 10]} /><Metal kind="steel" grain="turned" /></mesh>
    <mesh position={[-0.031 * M, h * M, z0]}><boxGeometry args={[0.004 * M, 0.018 * M, 0.008 * M]} /><Metal kind="steel" /></mesh>
    {/* 夹持杆从十字夹伸向前方的漏斗 */}
    <mesh position={[reach * M / 2, h * M, z0 / 2]} rotation-z={Math.PI / 2} rotation-y={Math.atan2(-z0, reach * M)} castShadow><cylinderGeometry args={[0.004 * M, 0.004 * M, Math.hypot(reach * M, z0), 12]} /><Metal kind="stainless" grain="turned" /></mesh>
    {/* 夹爪：两片弯的钢片，里面衬软木 */}
    {[-1, 1].map(s => <group key={s} position={[reach * M, h * M, s * 0.009 * M]}>
      <mesh castShadow><boxGeometry args={[0.03 * M, 0.012 * M, 0.003 * M]} /><Metal kind="stainless" grain="brushed" /></mesh>
      <mesh position-z={-s * 0.002 * M}><boxGeometry args={[0.022 * M, 0.01 * M, 0.002 * M]} /><meshStandardMaterial color="#b88a58" roughness={0.9} /></mesh>
    </group>)}
    <mesh position={[(reach - 0.02) * M, h * M, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.0025 * M, 0.0025 * M, 0.032 * M, 10]} /><Metal kind="steel" grain="turned" /></mesh>
  </group>
}
/** 30 cm 钢直尺：每毫米一道，每厘米一个数，0 在下面。原点在 0 刻度，尺面朝 +z */
export function Ruler({ len = 0.3 }: { len?: number }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas'), W = 96, H = 1024; c.width = W; c.height = H
    const g = c.getContext('2d')!; g.fillStyle = '#c9ccce'; g.fillRect(0, 0, W, H)
    g.fillStyle = '#1b1f22'; g.font = '700 26px ui-monospace, Menlo, monospace'; g.textAlign = 'right'
    const per = H / (len * 100)
    for (let mm = 0; mm <= len * 1000; mm++) { const y = H - mm * per / 10, w = mm % 10 === 0 ? 40 : mm % 5 === 0 ? 28 : 16; g.fillRect(0, y - 1.2, w, 2.4); if (mm % 10 === 0 && mm > 0 && mm < len * 1000) g.fillText(String(mm / 10), W - 6, y + 9) }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
  }, [len])
  return <group position-y={len * M / 2}>
    <mesh castShadow><boxGeometry args={[0.025 * M, len * M, 0.0012 * M]} /><Metal kind="stainless" grain="brushed" /></mesh>
    <mesh position-z={0.0007 * M}><planeGeometry args={[0.025 * M, len * M]} /><meshStandardMaterial map={tex} metalness={0.6} roughness={0.35} /></mesh>
  </group>
}
/** 细口瓶（250 mL）：瓶身、瓶肩、瓶塞；贴一张标签。原点在瓶底 */
const bottleGeo = () => shell(m([[0, 0], [0.032, 0], [0.034, 0.003], [0.034, 0.1], [0.026, 0.122], [0.012, 0.13], [0.012, 0.145], [0.0135, 0.148]]), 0.0016 * M, { segs: 48 })
export function Bottle({ label, liquid = '#e8eef0', amber = false, fill = 0.7 }: { label: string; liquid?: string; amber?: boolean; fill?: number }) {
  const g = useMemo(bottleGeo, [])
  return <group>
    <mesh geometry={g} renderOrder={7} castShadow><Glass tint={amber ? '#6a3a12' : '#b9d0d2'} opacity={amber ? 0.5 : 0.2} /></mesh>
    <group position-y={0.002 * M}><LiquidBody r={0.031 * M} h={0.1 * fill * M} color={liquid} opacity={0.35} /></group>
    <mesh position-y={0.152 * M} castShadow><cylinderGeometry args={[0.0105 * M, 0.0095 * M, 0.02 * M, 20]} /><Glass opacity={0.35} /></mesh>
    <mesh position-y={0.166 * M}><cylinderGeometry args={[0.014 * M, 0.012 * M, 0.008 * M, 20]} /><Glass opacity={0.35} /></mesh>
    <WrapLabel text={label} r={0.034 * M} w={0.05 * M} h={0.032 * M} y={0.055 * M} />
  </group>
}
/** 滴瓶（30 mL，棕色）：瓶身、橡胶头的滴管。原点在瓶底 */
export function DropBottle({ label }: { label: string }) {
  const g = useMemo(() => shell(m([[0, 0], [0.016, 0], [0.017, 0.002], [0.017, 0.045], [0.011, 0.056], [0.008, 0.058], [0.008, 0.066]]), 0.0012 * M, { segs: 40 }), [])
  return <group>
    <mesh geometry={g} renderOrder={7} castShadow><Glass tint="#5a2f10" opacity={0.55} /></mesh>
    <mesh position-y={0.07 * M}><cylinderGeometry args={[0.0085 * M, 0.0085 * M, 0.01 * M, 16]} /><Glass opacity={0.35} /></mesh>
    <mesh position-y={0.088 * M} castShadow><capsuleGeometry args={[0.007 * M, 0.018 * M, 6, 16]} /><meshStandardMaterial color="#c43b2c" roughness={0.5} /></mesh>
    <WrapLabel text={label} r={0.017 * M} w={0.026 * M} h={0.018 * M} y={0.024 * M} />
  </group>
}

// ---------- 显微镜 ----------
const Enamel = ({ c = '#ece8de' }: { c?: string }) => <meshPhysicalMaterial color={c} roughness={0.32} clearcoat={0.7} clearcoatRoughness={0.2} />
const Black = () => <meshPhysicalMaterial color="#17191c" roughness={0.35} metalness={0.2} clearcoat={0.6} />
/** 学生用的单目光学显微镜：镜座、镜臂、载物台和压片夹、底灯、转换器上三只物镜、镜筒和目镜、粗细准焦螺旋。原点在镜座底面正中，镜筒在 x = 0、载物台中心在 (0, STAGE_Y, 0)，镜臂在 −z 一侧 */
export const STAGE_Y = 0.135
export function Microscope() {
  const base = useMemo(() => { const s = new THREE.Shape(), w = 0.075, d = 0.11; s.moveTo(-w * M, -d * M * 0.2); s.quadraticCurveTo(-w * M, -d * M, -w * 0.4 * M, -d * M); s.lineTo(w * 0.4 * M, -d * M); s.quadraticCurveTo(w * M, -d * M, w * M, -d * M * 0.2); s.quadraticCurveTo(w * 1.05 * M, d * 0.75 * M, 0, d * 0.85 * M); s.quadraticCurveTo(-w * 1.05 * M, d * 0.75 * M, -w * M, -d * M * 0.2); const g = new THREE.ExtrudeGeometry(s, { depth: 0.026 * M, bevelEnabled: true, bevelThickness: 0.004 * M, bevelSize: 0.005 * M, bevelSegments: 3, curveSegments: 20 }); g.rotateX(-Math.PI / 2); return g }, [])
  const arm = useMemo(() => {
    const s = new THREE.Shape(), k = M
    s.moveTo(-0.02 * k, 0.03 * k); s.lineTo(0.016 * k, 0.03 * k); s.quadraticCurveTo(0.04 * k, 0.16 * k, 0.012 * k, 0.26 * k); s.lineTo(0.06 * k, 0.33 * k); s.lineTo(0.05 * k, 0.36 * k); s.lineTo(-0.012 * k, 0.29 * k); s.quadraticCurveTo(0.0, 0.16 * k, -0.02 * k, 0.03 * k)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.032 * k, bevelEnabled: true, bevelThickness: 0.004 * k, bevelSize: 0.004 * k, bevelSegments: 3, curveSegments: 16 })
    g.translate(0, 0, -0.016 * k); g.rotateY(-Math.PI / 2); return g
  }, [])
  const obj = useMemo(() => lathe(m([[0, 0], [0.004, 0], [0.005, 0.002], [0.006, 0.012], [0.0085, 0.022], [0.0085, 0.032], [0.009, 0.034], [0, 0.034]]), { segs: 28 }), [])
  const knob = (r: number, w: number) => <mesh rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[r * M, r * M, w * M, 30]} /><Black /></mesh>
  const Y = STAGE_Y * M, armZ = -0.075 * M
  return <group>
    <mesh geometry={base} castShadow receiveShadow><Enamel /></mesh>
    <group position={[0, 0, armZ]}><mesh geometry={arm} castShadow><Enamel /></mesh></group>
    {/* 底灯：镜座上的一只圆灯罩，灯面微微发亮 */}
    <mesh position-y={0.034 * M} castShadow><cylinderGeometry args={[0.018 * M, 0.022 * M, 0.014 * M, 32]} /><Black /></mesh>
    <mesh position-y={0.0415 * M} rotation-x={-Math.PI / 2}><circleGeometry args={[0.014 * M, 32]} /><meshBasicMaterial color="#fff6dc" toneMapped={false} /></mesh>
    {/* 聚光器和载物台：方的黑台面，中间通光孔，两只镀铬压片夹 */}
    <mesh position-y={Y - 0.018 * M}><cylinderGeometry args={[0.012 * M, 0.014 * M, 0.02 * M, 24]} /><Black /></mesh>
    <RoundedBox args={[0.12 * M, 0.008 * M, 0.11 * M]} radius={0.01} position={[0, Y - 0.004 * M, -0.008 * M]} castShadow receiveShadow><Black /></RoundedBox>
    <mesh position={[0, Y + 0.0002 * M, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.007 * M, 24]} /><meshBasicMaterial color="#fff2c8" toneMapped={false} /></mesh>
    {[-1, 1].map(s => <group key={s} position={[s * 0.038 * M, Y + 0.002 * M, -0.03 * M]}>
      <mesh rotation-x={-0.08} castShadow><boxGeometry args={[0.006 * M, 0.0012 * M, 0.04 * M]} /><Metal kind="chrome" /></mesh>
      <mesh position={[0, 0.002 * M, -0.02 * M]}><cylinderGeometry args={[0.003 * M, 0.003 * M, 0.006 * M, 12]} /><Metal kind="chrome" /></mesh>
    </group>)}
    {/* 准焦螺旋：粗的在里，细的在外，镜臂两侧各一对 */}
    {[-1, 1].map(s => <group key={s} position={[s * 0.03 * M, 0.11 * M, armZ]}>
      <group position-x={s * 0.008 * M}>{knob(0.022, 0.012)}</group>
      <group position-x={s * 0.02 * M}>{knob(0.011, 0.012)}</group>
    </group>)}
    {/* 镜筒、目镜、转换器、三只物镜 */}
    <group position={[0, 0.33 * M, 0]}>
      <mesh position-y={-0.04 * M} castShadow><cylinderGeometry args={[0.016 * M, 0.016 * M, 0.11 * M, 32]} /><Enamel /></mesh>
      <mesh position-y={0.03 * M} castShadow><cylinderGeometry args={[0.012 * M, 0.013 * M, 0.04 * M, 28]} /><Black /></mesh>
      <mesh position-y={0.052 * M}><cylinderGeometry args={[0.014 * M, 0.012 * M, 0.006 * M, 28]} /><meshStandardMaterial color="#0d0e10" roughness={0.8} /></mesh>
      <mesh position-y={-0.1 * M} castShadow><cylinderGeometry args={[0.03 * M, 0.026 * M, 0.012 * M, 40]} /><Metal kind="chrome" /></mesh>
      {[0, 1, 2].map(i => <group key={i} rotation-y={i * Math.PI * 2 / 3 - 0.3} position-y={-0.106 * M}><group position-x={0.014 * M} rotation-z={-0.32 * (i ? 1 : 0)}><mesh geometry={obj} rotation-x={Math.PI} castShadow><Metal kind="chrome" /></mesh><mesh position-y={-0.02 * M}><cylinderGeometry args={[0.0088 * M, 0.0088 * M, 0.0025 * M, 24]} /><meshStandardMaterial color={['#d8343a', '#e8c22c', '#2c6fd8'][i]} roughness={0.4} /></mesh></group></group>)}
    </group>
  </group>
}
/** 临时装片：载玻片 76 × 26 mm，中间一张 18 × 18 mm 的盖玻片，盖玻片下面一小片紫色的洋葱表皮；liquid 是盖玻片下液体的颜色。原点在载玻片底面正中 */
export function Slide({ liquid = '#cfe6ee' }: { liquid?: string }) {
  return <group>
    <RoundedBox args={[0.076 * M, 0.0012 * M, 0.026 * M]} radius={0.0004 * M} position-y={0.0006 * M} renderOrder={7}><Glass opacity={0.28} /></RoundedBox>
    <mesh position-y={0.0013 * M} rotation-x={-Math.PI / 2}><planeGeometry args={[0.02 * M, 0.02 * M]} /><meshStandardMaterial color={liquid} transparent opacity={0.45} roughness={0.2} depthWrite={false} /></mesh>
    <mesh position-y={0.0014 * M} rotation-x={-Math.PI / 2}><planeGeometry args={[0.012 * M, 0.01 * M]} /><meshStandardMaterial color="#9c3e86" transparent opacity={0.75} roughness={0.5} /></mesh>
    <mesh position-y={0.0018 * M}><boxGeometry args={[0.018 * M, 0.0003 * M, 0.018 * M]} /><Glass opacity={0.25} /></mesh>
  </group>
}
/** 一小叠裁成条的吸水纸 */
export function PaperStack() {
  return <group>{[0, 1, 2, 3, 4].map(i => <mesh key={i} position={[i * 0.001 * M, i * 0.0006 * M + 0.0003 * M, i * 0.002 * M]} rotation-y={i * 0.06} receiveShadow castShadow><boxGeometry args={[0.06 * M, 0.0005 * M, 0.012 * M]} /><meshStandardMaterial color="#f5f3ec" roughness={0.95} /></mesh>)}</group>
}

// ---------- 手套 ----------
const FINGER = (() => { const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0, -1.3, 1.1], [0, -2.5, 0.6], [0, -2.8, -0.9], [0, -2.1, -1.9]].map(p => new THREE.Vector3(p[0], p[1], p[2]))); return new THREE.TubeGeometry(c, 20, 0.9, 10) })()
/** 一只捏着东西的手：蓝色丁腈手套、卷边的袖口、一截白大褂的袖子往手腕方向伸出去。拳心在原点；手腕朝 +y，手背朝 −z */
export function Glove({ s = 0.0068 * M }: { s?: number }) {
  const glove = <meshStandardMaterial color="#4f7fc8" roughness={0.55} />, L = 10
  return <group scale={s}><group position={[0, -0.2, -0.9]}>
    <RoundedBox args={[8.4, 7.4, 6.2]} radius={2.4} smoothness={3} position={[0, 4.6, -0.8]} castShadow>{glove}</RoundedBox>
    {[-2.9, -0.95, 0.95, 2.9].map((x, i) => <mesh key={x} geometry={FINGER} position={[x, 1.6, 1.4]} scale={[1, 0.95 - Math.abs(i - 1.5) * 0.06, 1]} castShadow>{glove}</mesh>)}
    <mesh position={[4.2, 1.8, 1.6]} rotation={[0.5, 0, 0.9]} castShadow><capsuleGeometry args={[1.05, 3.2, 6, 12]} />{glove}</mesh>
    <mesh position={[0, 9.0, -0.8]} castShadow><cylinderGeometry args={[4.4, 4.1, 3.2, 24]} />{glove}</mesh>
    <mesh position={[0, 10.8, -0.8]} castShadow rotation-x={Math.PI / 2}><torusGeometry args={[4.55, 0.55, 8, 28]} />{glove}</mesh>
    <mesh position={[0, 11.4 + L / 2, -0.8]} castShadow><cylinderGeometry args={[5.4, 4.8, L, 24, 1, true]} /><meshStandardMaterial color="#ebebe6" roughness={0.85} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 11.6, -0.8]} rotation-x={Math.PI / 2}><torusGeometry args={[4.9, 0.4, 8, 28]} /><meshStandardMaterial color="#dededa" roughness={0.9} /></mesh>
    <mesh position={[0, 11.4 + L + 4, -0.8]}><cylinderGeometry args={[5.6, 5.4, 8, 24, 1, true]} /><meshStandardMaterial color="#ebebe6" roughness={0.85} transparent opacity={0.35} depthWrite={false} side={THREE.DoubleSide} /></mesh>
  </group></group>
}

// ---------- 洋葱 ----------
/** 切开的半个紫色洋葱：一层层鳞片叶，外表皮紫红，剖面朝 +z。原点在底面 */
export function Onion() {
  const shells = useMemo(() => [1, 0.84, 0.68, 0.52, 0.36].map(k => new THREE.SphereGeometry(0.045 * M * k, 40, 24, 0, Math.PI)), [])
  return <group position-y={0.04 * M} rotation-y={Math.PI} scale={[1, 0.92, 1]}>
    {shells.map((g, i) => <mesh key={i} geometry={g} castShadow><meshPhysicalMaterial color={i === 0 ? '#8e2a62' : i % 2 ? '#f1e6ee' : '#e8d4e2'} roughness={0.4} sheen={0.6} clearcoat={0.3} side={THREE.DoubleSide} /></mesh>)}
    <mesh rotation-y={Math.PI}><circleGeometry args={[0.045 * M, 40]} /><meshStandardMaterial color="#f3ebf0" roughness={0.6} /></mesh>
  </group>
}

// ---------- 梯度盘 ----------
/** 白瓷托盘：长方的盘子，九个浅圆凹位 */
export const TRAY = { w: 0.27, d: 0.29, pitch: 0.082 }
export const DISH_R = 0.03
const dishGeo = () => shell(m([[0, 0], [DISH_R - 0.001, 0], [DISH_R, 0.001], [DISH_R, 0.012], [DISH_R + 0.0004, 0.0125]]), 0.0007 * M, { segs: 40 })
export function Tray({ children }: { children?: ReactNode }) {
  return <group>
    <RoundedBox args={[TRAY.w * M, 0.012 * M, TRAY.d * M]} radius={0.004 * M} position-y={0.006 * M} castShadow receiveShadow><meshPhysicalMaterial color="#f2f1ec" roughness={0.25} clearcoat={0.8} /></RoundedBox>
    {children}
  </group>
}
/** 一只小培养皿（直径 35 mm）：pane 里一小片紫色表皮；fill 是不是盛了溶液；color 液体颜色；label 皿边的小标签。原点在皿底 */
export function Dish({ fill = true, color = '#e9f0f2', skin = '#9c3e86', label, lid = false }: { fill?: boolean; color?: string; skin?: string; label?: string; lid?: boolean }) {
  const g = useMemo(dishGeo, [])
  return <group>
    <mesh geometry={g} renderOrder={7} castShadow><Glass opacity={0.24} /></mesh>
    {fill && <><group position-y={0.0007 * M}><LiquidBody r={(DISH_R - 0.0008) * M} h={0.006 * M} color={color} opacity={0.5} /></group>
      <mesh position-y={0.0072 * M} rotation-x={-Math.PI / 2} rotation-z={0.4} renderOrder={6}><planeGeometry args={[0.024 * M, 0.017 * M]} /><meshStandardMaterial color={skin} roughness={0.5} transparent opacity={0.92} side={THREE.DoubleSide} emissive={skin} emissiveIntensity={0.2} /></mesh></>}
    {lid && <mesh position-y={0.0125 * M}><cylinderGeometry args={[(DISH_R + 0.0015) * M, (DISH_R + 0.0015) * M, 0.0012 * M, 40]} /><Glass opacity={0.2} /></mesh>}
    {label && <mesh position={[0, 0.0004 * M, (DISH_R + 0.011) * M]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.036 * M, 0.0225 * M]} /><meshStandardMaterial map={labelTex(label)} roughness={0.7} /></mesh>}
  </group>
}

// ---------- 铺展水槽 ----------
/** 铺展水槽：白色聚四氟乙烯的浅长槽，盛着水；一根可推动的挡杆；film 是水面上单分子层铺开的长度（0–1 占槽长的比例）。原点在槽底正中，槽沿 x */
export const TROUGH = { w: 0.34, d: 0.1, h: 0.022 }
export function Trough({ film, bar }: { film: number; bar: number }) {
  const { w, d, h } = TROUGH, k = M
  const filmTex = useMemo(() => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d')!, r = rng(3); g.fillStyle = 'rgba(255,214,140,0.55)'; g.fillRect(0, 0, 256, 64); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,236,190' : '214,150,80'},${0.25 + r() * 0.3})`; g.beginPath(); g.arc(r() * 256, r() * 64, 1.4 + r() * 1.6, 0, 7); g.fill() } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); return t }, [])
  const x0 = -w / 2 + 0.012, len = (w - 0.024) * film
  return <group>
    {/* 槽体：底板加四面墙 */}
    <RoundedBox args={[(w + 0.02) * k, 0.008 * k, (d + 0.02) * k]} radius={0.003 * k} position-y={0.004 * k} castShadow receiveShadow><meshPhysicalMaterial color="#f4f3ef" roughness={0.42} clearcoat={0.2} /></RoundedBox>
    {[[0, (d + 0.015) / 2, w + 0.02, 0.005], [0, -(d + 0.015) / 2, w + 0.02, 0.005]].map(([x, z, a, b], i) => <RoundedBox key={i} args={[a * k, h * k, b * k]} radius={0.0015 * k} position={[x * k, (0.008 + h / 2) * k, z * k]} castShadow receiveShadow><meshPhysicalMaterial color="#f4f3ef" roughness={0.42} /></RoundedBox>)}
    {[-1, 1].map(s => <RoundedBox key={s} args={[0.005 * k, h * k, (d + 0.02) * k]} radius={0.0015 * k} position={[s * (w + 0.015) / 2 * k, (0.008 + h / 2) * k, 0]} castShadow><meshPhysicalMaterial color="#f4f3ef" roughness={0.42} /></RoundedBox>)}
    {/* 水 */}
    <mesh position-y={(0.008 + h * 0.7) * k} rotation-x={-Math.PI / 2}><planeGeometry args={[w * k, d * k]} /><meshPhysicalMaterial color="#9fc6d0" transparent opacity={0.55} roughness={0.05} clearcoat={1} depthWrite={false} /></mesh>
    {/* 单分子层 */}
    {film > 0.01 && <mesh position={[(x0 + len / 2) * k, (0.008 + h * 0.7 + 0.0004) * k, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[len * k, (d - 0.004) * k]} /><meshStandardMaterial map={filmTex} transparent roughness={0.3} emissive="#ffb050" emissiveIntensity={0.15} depthWrite={false} /></mesh>}
    {/* 挡杆：一根横跨水面的不锈钢条，下沿贴着水面 */}
    <group position={[(x0 + (w - 0.024) * bar) * k, (0.008 + h * 0.7 + 0.004) * k, 0]}>
      <RoundedBox args={[0.006 * k, 0.008 * k, (d + 0.03) * k]} radius={0.001 * k} castShadow><Metal kind="stainless" grain="brushed" /></RoundedBox>
    </group>
  </group>
}

// ---------- 盆栽绿萝 ----------
/** 一片心形的叶子：平面细分后沿主脉弯一点、叶缘卷一点，叶基到叶尖由深到浅。叶尖朝 +x，叶面朝上，叶基在原点 */
const leafGeo = memo((tone: number) => {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.6, 0.15, 0.75, 0.75, 0, 1.25); s.bezierCurveTo(-0.75, 0.75, -0.6, 0.15, 0, 0)
  const g = new THREE.ShapeGeometry(s, 14), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), a = new THREE.Color('#2f6b2a'), b = new THREE.Color('#79b84c')
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -x * x * 0.45 + Math.sin(y * 2.4) * 0.06 - y * y * 0.08); c.copy(a).lerp(b, y / 1.25 * 0.7 + tone * 0.2 + (Math.abs(x) < 0.04 ? 0.25 : 0)); col.set([c.r, c.g, c.b], i * 3) }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.rotateZ(-Math.PI / 2); g.rotateX(-Math.PI / 2); g.computeVertexNormals(); return g
})
const LEAVES = Array.from({ length: 11 }, (_, i) => ({ a: i * 2.4, h: 0.07 + (i % 4) * 0.02, out: 0.045 + (i % 3) * 0.02, pitch: 0.25 + (i % 3) * 0.12, s: 0.062 + (i % 2) * 0.014 }))
/** 盆栽绿萝：花盆、盆土、十一片叶子，每片叶子一根弯的叶柄。droop 0–1：蔫的程度（叶柄垂下来、叶片挂下来、颜色发黄）。原点在盆底 */
export function Pothos({ droop }: { droop: number }) {
  const pot = useMemo(() => shell(m([[0, 0], [0.045, 0], [0.047, 0.003], [0.06, 0.09], [0.064, 0.09], [0.065, 0.1]]), 0.005 * M, { segs: 48 }), [])
  const d = Math.round(droop * 20) / 20
  const stems = useMemo(() => LEAVES.map(L => {
    const base = new THREE.Vector3(Math.cos(L.a) * 0.012 * M, 0.088 * M, Math.sin(L.a) * 0.012 * M)
    const out = L.out + 0.03 * d, h = L.h * (1 - 0.75 * d)
    const tip = new THREE.Vector3(Math.cos(L.a) * out * M, (0.088 + h) * M, Math.sin(L.a) * out * M)
    const mid = new THREE.Vector3(Math.cos(L.a) * out * 0.4 * M, (0.088 + Math.max(h, L.h * 0.7) * 1.1) * M, Math.sin(L.a) * out * 0.4 * M)
    return { tip, geo: new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(base, mid, tip), 10, 0.0018 * M, 6) }
  }), [d])
  const tint = new THREE.Color('#ffffff').lerp(new THREE.Color('#c9b878'), d * 0.8).getStyle()
  return <group>
    <mesh geometry={pot} castShadow receiveShadow><meshPhysicalMaterial color="#b4603c" roughness={0.75} clearcoat={0.1} /></mesh>
    <mesh position-y={0.085 * M}><cylinderGeometry args={[0.056 * M, 0.056 * M, 0.004 * M, 40]} /><meshStandardMaterial color="#3b2a1e" roughness={1} /></mesh>
    {LEAVES.map((L, i) => <group key={i}>
      <mesh geometry={stems[i].geo} castShadow><meshStandardMaterial color={d > 0.5 ? '#8a9a52' : '#5f9a3a'} roughness={0.6} /></mesh>
      <group position={stems[i].tip} rotation-y={-L.a}><group rotation-z={L.pitch - d * (L.pitch + 1.25)}>
        <mesh geometry={leafGeo(i % 3)} scale={L.s * M * (1 - d * 0.08)} castShadow><meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.45} color={tint} /></mesh>
      </group></group>
    </group>)}
  </group>
}

/** 一个放大圈：厚的圆玻片，金属边框，悬在器材上方；children 画在玻片里（玻片平面是 xy，朝 +z）。r 半径 */
export function Lens({ r, children, tint = '#0d1a20' }: { r: number; children?: ReactNode; tint?: string }) {
  const ring = useMemo(() => disc(r + 0.08, 0.16, { hole: r, chamfer: 0.03, segs: 96 }), [r])
  return <group>
    <mesh geometry={ring} rotation-x={Math.PI / 2} position-z={0.08} castShadow><Metal kind="aluminum" grain="turned" /></mesh>
    <mesh position-z={-0.32}><circleGeometry args={[r, 96]} /><meshStandardMaterial color={tint} roughness={0.6} /></mesh>
    <mesh position-z={0.02} renderOrder={9}><circleGeometry args={[r, 96]} /><meshPhysicalMaterial color="#cfe6ee" transparent opacity={0.06} roughness={0.02} clearcoat={1} envMapIntensity={2} depthWrite={false} /></mesh>
    {children}
  </group>
}
/** 从器材指向放大圈的一束淡光：两点之间的一个圆锥 */
export function Beam({ from, to, r0 = 0.05, r1 = 1.2, color = '#bfe8ff', opacity = 0.08 }: { from: V3; to: V3; r0?: number; r1?: number; color?: string; opacity?: number }) {
  const { pos, quat, len } = useMemo(() => { const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), d = b.clone().sub(a); return { pos: a.clone().add(b).multiplyScalar(0.5), len: d.length(), quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()) } }, [from[0], from[1], from[2], to[0], to[1], to[2]])   // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh position={pos} quaternion={quat} renderOrder={8}><cylinderGeometry args={[r1, r0, len, 32, 1, true]} /><meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
}
