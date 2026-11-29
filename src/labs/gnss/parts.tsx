// 地面站的器材：三米高的手机（铝合金边框、玻璃屏、摄像头凸台，背壳能掀开露出主板、电池和晶振）、抛物面天线、
// 信标塔、观测墩和测量型天线、原子钟机柜。尺寸按米。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Led, Metal, bolts, disc, lathe, shell, type RY } from '@/lab-kit'
import { FONT, MONO, canvas, makeConcrete, makePcb, rep, tex } from './mats'

// ---------- 拼模型的小工具 ----------
export type P3 = [number, number, number]
/** 两点之间的一根圆杆（几何体） */
export function strut(a: P3, b: P3, r: number, radial = 8) {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), radial)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()))
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
  return g
}
/** 几个几何体合成一个（只留位置、法线、贴图坐标） */
export const fuse = (list: THREE.BufferGeometry[]) => mergeGeometries(list.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n }))
/** 圆角矩形的轮廓（中心在原点） */
export function roundRect<S extends THREE.Path = THREE.Shape>(w: number, h: number, r: number, shape: S = new THREE.Shape() as unknown as S): S {
  const x = -w / 2, y = -h / 2
  shape.moveTo(x + r, y); shape.lineTo(x + w - r, y); shape.quadraticCurveTo(x + w, y, x + w, y + r); shape.lineTo(x + w, y + h - r); shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  shape.lineTo(x + r, y + h); shape.quadraticCurveTo(x, y + h, x, y + h - r); shape.lineTo(x, y + r); shape.quadraticCurveTo(x, y, x + r, y)
  return shape
}

// ---------- 手机 ----------
/** 手机屏幕上显示的内容：标题、几行“名称 + 数值”、底部一句话。hi 为真的那一行亮黄 */
export interface Screen { title: string; rows?: { k: string; v: string; hi?: boolean; red?: boolean }[]; big?: string; bigNote?: string; foot?: string; flash?: number }
function drawScreen(g: CanvasRenderingContext2D, W: number, H: number, s: Screen) {
  const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#0d1b2a'); q.addColorStop(1, '#0a1119'); g.fillStyle = q; g.fillRect(0, 0, W, H)
  // 收到信号时屏幕亮一下
  if (s.flash) { g.fillStyle = `rgba(255,233,168,${0.28 * s.flash})`; g.fillRect(0, 0, W, H) }
  g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = `600 30px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('12:00', 54, 58)
  g.textAlign = 'right'; g.fillText('北斗  5G', W - 54, 58)
  g.textAlign = 'left'; g.fillStyle = '#7fe3d4'; g.font = `700 46px ${FONT}`; g.fillText(s.title, 54, 150)
  let y = 240
  if (s.big) {
    g.fillStyle = '#ffffff'; g.font = `700 112px Geist, ${MONO}`; g.fillText(s.big, 50, y + 40); y += 120
    if (s.bigNote) { g.fillStyle = 'rgba(255,255,255,0.6)'; g.font = `500 32px ${FONT}`; g.fillText(s.bigNote, 54, y); y += 70 }
  }
  for (const r of s.rows ?? []) {
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(40, y - 8, W - 80, 104)
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.font = `500 30px ${FONT}`; g.fillText(r.k, 60, y + 20)
    g.fillStyle = r.hi ? '#ffe9a8' : r.red ? '#ff8a7a' : '#ffffff'; g.font = `700 48px Geist, ${MONO}`; g.fillText(r.v, 60, y + 66)
    y += 122
  }
  if (s.foot) { g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = `500 30px ${FONT}`; const words = s.foot; let line = '', yy = H - 150; for (const ch of words) { if (g.measureText(line + ch).width > W - 110) { g.fillText(line, 54, yy); line = ''; yy += 42 } line += ch } g.fillText(line, 54, yy) }
  g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(W / 2 - 90, H - 40, 180, 8)
}

/** 三米高的手机：宽 1.42 m、高 3.0 m、厚 0.16 m（照一部 7.1 cm × 15 cm 的手机放大 20 倍）。原点在底边中点，屏幕朝 +z。
 *  open：背壳掀开的角度（0–1）；crystal：晶振加亮；screen：屏幕内容 */
export function Phone({ screen, open = 0, crystal = false }: { screen: Screen; open?: number; crystal?: boolean }) {
  const W = 1.42, H = 3.0, D = 0.16
  const geo = useMemo(() => {
    const outer = roundRect(W, H, 0.2), inner = roundRect(W - 0.09, H - 0.09, 0.16, new THREE.Path())
    outer.holes.push(inner)
    const frame = new THREE.ExtrudeGeometry(outer, { depth: D - 0.02, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 3, curveSegments: 24 }).translate(0, 0, -(D - 0.02) / 2)
    const plate = new THREE.ExtrudeGeometry(roundRect(W - 0.1, H - 0.1, 0.16), { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 24 })
    const back = new THREE.ExtrudeGeometry(roundRect(W - 0.03, H - 0.03, 0.19), { depth: 0.01, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 24 })
    const bump = new THREE.ExtrudeGeometry(roundRect(0.56, 0.56, 0.13), { depth: 0.02, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 3, curveSegments: 16 })
    const lens = lathe([[0, 0], [0.1, 0], [0.105, 0.03], [0.085, 0.05], [0.06, 0.052], [0, 0.052]], { segs: 32 })
    return { frame, plate, back, bump, lens }
  }, [])
  const { tex: scr, g } = useMemo(() => { const { c, g } = canvas(720, 1520); return { tex: tex(c), g } }, [])
  const key = JSON.stringify(screen)
  useEffect(() => { drawScreen(g, 720, 1520, screen); scr.needsUpdate = true }, [key])   // eslint-disable-line react-hooks/exhaustive-deps
  const pcb = useMemo(() => rep(makePcb(), 1, 1), [])
  // 背壳绕左边的铰链转开
  const hinge = useRef<THREE.Group>(null)
  const ang = useRef(0)
  useFrame((_, dt) => { const goal = open * 1.9; ang.current += (goal - ang.current) * Math.min(1, dt * 3); if (hinge.current) hinge.current.rotation.y = ang.current })
  const glass = <meshPhysicalMaterial color="#0b0d10" roughness={0.06} metalness={0.1} clearcoat={1} clearcoatRoughness={0.04} />
  return (
    <group position-y={H / 2}>
      {/* 铝合金边框，上下各两道天线断点 */}
      <mesh geometry={geo.frame} castShadow receiveShadow><Metal kind="aluminum" grain="brushed" rough={0.3} /></mesh>
      {[-1, 1].flatMap(sy => [-1, 1].map(sx => <mesh key={`${sx}${sy}`} position={[sx * (W / 2 + 0.004), sy * (H / 2 - 0.32), 0]}><boxGeometry args={[0.02, 0.025, D - 0.01]} /><meshStandardMaterial color="#2a2d31" roughness={0.6} /></mesh>))}
      {/* 侧键：音量两颗、电源一颗 */}
      {[[-1, 0.75, 0.22], [-1, 0.45, 0.22], [1, 0.6, 0.36]].map(([s, y, l], i) => <RoundedBox key={i} args={[0.03, l, 0.06]} radius={0.012} position={[s * (W / 2 + 0.012), y, 0]}><Metal kind="aluminum" grain="brushed" /></RoundedBox>)}
      {/* 正面：玻璃盖板和屏幕 */}
      <mesh geometry={geo.plate} position-z={D / 2 - 0.012}>{glass}</mesh>
      <mesh position-z={D / 2 + 0.0065}><planeGeometry args={[W - 0.16, H - 0.16]} /><meshBasicMaterial map={scr} toneMapped={false} /></mesh>
      <RoundedBox args={[0.3, 0.085, 0.004]} radius={0.04} position={[0, H / 2 - 0.16, D / 2 + 0.008]}><meshStandardMaterial color="#020203" roughness={0.2} /></RoundedBox>
      {/* 中框：主板、屏蔽罩、电池都装在它背后 */}
      <mesh position-z={-0.006}><boxGeometry args={[W - 0.1, H - 0.1, 0.012]} /><meshStandardMaterial color="#3a3e44" roughness={0.5} metalness={0.6} /></mesh>
      <group position-z={-0.012}>
        {/* 主板：上部一块，L 形 */}
        <mesh position={[0.08, 0.95, -0.012]}><boxGeometry args={[1.1, 0.95, 0.02]} /><meshStandardMaterial map={pcb} roughness={0.5} metalness={0.2} /></mesh>
        {/* 屏蔽罩：冲压的金属罩，上面有一排排小孔的样子 */}
        {[[0.32, 1.18, 0.42, 0.34], [-0.2, 1.12, 0.36, 0.3], [0.3, 0.74, 0.36, 0.3]].map(([x, y, w, h], i) => <RoundedBox key={i} args={[w, h, 0.03]} radius={0.006} position={[x, y, -0.035]}><Metal kind="stainless" grain="brushed" rough={0.35} /></RoundedBox>)}
        {/* 晶振：带金属壳的小方块，放大后约拳头大 */}
        <RoundedBox args={[0.13, 0.09, 0.04]} radius={0.01} position={[-0.25, 0.72, -0.04]}><meshStandardMaterial color={crystal ? '#e9e2c6' : '#c9ccd0'} metalness={1} roughness={0.22} emissive={crystal ? '#5a4a10' : '#000000'} /></RoundedBox>
        {crystal && <mesh position={[-0.25, 0.72, -0.07]}><ringGeometry args={[0.1, 0.12, 40]} /><meshBasicMaterial color="#ffe9a8" toneMapped={false} side={THREE.DoubleSide} /></mesh>}
        {/* 主控芯片 */}
        <mesh position={[-0.2, 0.9, -0.028]}><boxGeometry args={[0.16, 0.16, 0.012]} /><meshStandardMaterial color="#1b1c1f" roughness={0.4} /></mesh>
        {/* 电池：大块软包，贴着标签 */}
        <RoundedBox args={[1.05, 1.5, 0.05]} radius={0.02} position={[0, -0.45, -0.03]}><meshStandardMaterial color="#2b2e33" roughness={0.65} /></RoundedBox>
        <mesh position={[0, -0.45, -0.056]}><planeGeometry args={[0.8, 0.5]} /><meshStandardMaterial color="#d9d6cc" roughness={0.7} side={THREE.BackSide} /></mesh>
        {/* 排线、扬声器、摄像头模组 */}
        <mesh position={[0.48, 0.05, -0.022]}><boxGeometry args={[0.07, 0.5, 0.008]} /><meshStandardMaterial color="#b9761e" roughness={0.5} /></mesh>
        <RoundedBox args={[0.55, 0.16, 0.04]} radius={0.01} position={[0, -1.32, -0.03]}><meshStandardMaterial color="#2a2c30" roughness={0.6} /></RoundedBox>
        {[[-0.42, 1.24], [-0.42, 1.0], [-0.2, 1.24]].map(([x, y], i) => <mesh key={i} position={[x, y, -0.04]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.07, 0.07, 0.05, 24]} /><meshStandardMaterial color="#26282c" roughness={0.3} metalness={0.7} /></mesh>)}
      </group>
      {/* 背壳：磨砂玻璃加摄像头凸台，绕左边转开 */}
      <group position={[-W / 2 + 0.02, 0, -D / 2 + 0.006]} ref={hinge}>
        <group position={[W / 2 - 0.02, 0, 0]} rotation-y={Math.PI}>
          <mesh geometry={geo.back} castShadow><meshPhysicalMaterial color="#0f2347" roughness={0.8} metalness={0} clearcoat={0.35} clearcoatRoughness={0.65} envMapIntensity={0.25} side={THREE.DoubleSide} /></mesh>
          <mesh geometry={geo.bump} position={[0.36, H / 2 - 0.42, 0.012]}><meshPhysicalMaterial color="#14284a" roughness={0.45} metalness={0} clearcoat={0.5} clearcoatRoughness={0.4} envMapIntensity={0.3} /></mesh>
          {[[0.25, H / 2 - 0.31], [0.25, H / 2 - 0.53], [0.47, H / 2 - 0.42]].map(([x, y], i) => (
            <group key={i} position={[x, y, 0.035]} rotation-x={Math.PI / 2}>
              <mesh geometry={geo.lens}><Metal kind="aluminum" grain="turned" /></mesh>
              <mesh position-y={0.053}><circleGeometry args={[0.06, 32]} /><meshPhysicalMaterial color="#05070c" roughness={0.02} clearcoat={1} side={THREE.DoubleSide} /></mesh>
            </group>
          ))}
          <mesh position={[0.48, H / 2 - 0.25, 0.036]}><circleGeometry args={[0.03, 20]} /><meshStandardMaterial color="#f4efe0" emissive="#3b3420" /></mesh>
        </group>
      </group>
    </group>
  )
}

/** 手机的展台：一块低的水泥台座，两只不锈钢托架夹住手机下沿 */
export function Plinth() {
  const conc = useMemo(() => rep(makeConcrete([182, 180, 174], 5), 1, 0.4), [])
  return (
    <group>
      <RoundedBox args={[2.0, 0.24, 0.9]} radius={0.04} position-y={0.12} castShadow receiveShadow><meshStandardMaterial map={conc} roughness={0.85} /></RoundedBox>
      {[-0.5, 0.5].map(x => (
        <group key={x} position={[x, 0.24, 0]}>
          <mesh position={[0, 0.12, 0.13]} castShadow><boxGeometry args={[0.12, 0.24, 0.05]} /><Metal kind="stainless" grain="brushed" /></mesh>
          <mesh position={[0, 0.12, -0.13]} castShadow><boxGeometry args={[0.12, 0.24, 0.05]} /><Metal kind="stainless" grain="brushed" /></mesh>
          <mesh position={[0, 0.01, 0]}><boxGeometry args={[0.14, 0.02, 0.32]} /><Metal kind="stainless" /></mesh>
        </group>
      ))}
      {/* 背后一根斜撑 */}
      <mesh position={[0, 1.05, -0.42]} rotation-x={-0.28} castShadow><boxGeometry args={[0.1, 1.7, 0.06]} /><Metal kind="stainless" grain="brushed" /></mesh>
    </group>
  )
}

// ---------- 抛物面天线 ----------
/** 抛物面天线：d 口径（m），elev 指向的仰角（°，90 是天顶），az 方位（弧度）。
 *  白色反射面（分块的面板）、背面的径向桁架、四根馈源支杆和馈源、能转方位和俯仰的座架、水泥基座和一圈地脚螺栓 */
export function Dish({ d, elev = 90, az = 0 }: { d: number; elev?: number; az?: number }) {
  const R = d / 2, f = d * 0.38, depth = R * R / (4 * f)
  const geo = useMemo(() => {
    const prof: RY[] = []; for (let i = 0; i <= 18; i++) { const r = R * i / 18; prof.push([r, r * r / (4 * f)]) }
    const refl = shell(prof, 0.06, { segs: 72 })
    // 背架：12 榀径向桁架 + 两圈环梁
    const N = 12, bars: THREE.BufferGeometry[] = []
    for (let k = 0; k < N; k++) {
      const a = k / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), at = (r: number, y: number): P3 => [r * c, y, -r * s]
      const ys = (r: number) => r * r / (4 * f) - 0.07
      bars.push(strut(at(R * 0.2, ys(R * 0.2)), at(R * 0.98, ys(R * 0.98)), 0.035 * d / 6, 6))
      bars.push(strut(at(R * 0.2, -0.35 * d / 6), at(R * 0.98, ys(R * 0.98)), 0.03 * d / 6, 6))
      bars.push(strut(at(R * 0.55, ys(R * 0.55)), at(R * 0.42, -0.2 * d / 6), 0.022 * d / 6, 6))
    }
    for (const rr of [0.6, 0.98]) bars.push(new THREE.TorusGeometry(R * rr, 0.03 * d / 6, 6, 48).rotateX(Math.PI / 2).translate(0, (R * rr) ** 2 / (4 * f) - 0.08, 0))
    // 四根馈源支杆：从反射面边上伸到焦点
    const legs: THREE.BufferGeometry[] = []
    for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2; legs.push(strut([R * 0.92 * Math.cos(a), depth * 0.85, -R * 0.92 * Math.sin(a)], [0.12 * d / 6 * Math.cos(a), f - 0.1, -0.12 * d / 6 * Math.sin(a)], 0.04 * d / 6, 8)) }
    const horn = lathe([[0.06, 0], [0.22, 0.32], [0.24, 0.34], [0.24, 0.62], [0.2, 0.66], [0, 0.66]].map(([r, y]) => [r * d / 6, y * d / 6] as RY), { segs: 32 })
    return { refl, back: fuse(bars), legs: fuse(legs), horn }
  }, [d, R, f, depth])
  const conc = useMemo(() => rep(makeConcrete([170, 168, 162], 7), 2, 0.5), [])
  const tilt = (90 - elev) * Math.PI / 180
  const H = R + 1.2                     // 俯仰轴离地的高度
  const white = <meshStandardMaterial color="#e6e8e6" roughness={0.45} metalness={0.1} />
  return (
    <group rotation-y={az}>
      {/* 水泥基座、地脚螺栓、方位转台 */}
      <mesh geometry={useMemo(() => disc(R * 0.55, 0.5, { chamfer: 0.05, segs: 48 }), [R])} castShadow receiveShadow><meshStandardMaterial map={conc} roughness={0.9} /></mesh>
      <mesh geometry={useMemo(() => bolts(16, R * 0.47, 0.09), [R])} position-y={0.5}><Metal kind="iron" /></mesh>
      <mesh geometry={useMemo(() => disc(R * 0.42, 0.22, { segs: 48 }), [R])} position-y={0.5} castShadow><Metal kind="steel" grain="turned" rough={0.45} /></mesh>
      {/* 座架：方形的立柱和两侧的叉臂 */}
      <RoundedBox args={[R * 0.5, H - 1.1, R * 0.5]} radius={0.06} position-y={0.72 + (H - 1.1) / 2} castShadow>{white}</RoundedBox>
      {[-1, 1].map(s => <RoundedBox key={s} args={[0.22, 1.2, 0.7]} radius={0.04} position={[s * R * 0.32, H - 0.25, 0]} castShadow>{white}</RoundedBox>)}
      <mesh position={[0, H, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.12, 0.12, R * 0.78, 20]} /><Metal kind="steel" grain="turned" /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * R * 0.42, H, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.24, 0.24, 0.16, 24]} /><Metal kind="iron" grain="cast" /></mesh>)}
      {/* 绕俯仰轴转：反射面、背架、馈源一起 */}
      <group position-y={H} rotation-x={tilt}>
        <group position-y={0.45}>
          <mesh geometry={geo.refl} castShadow receiveShadow><meshStandardMaterial color="#eef0ee" roughness={0.42} metalness={0.12} side={THREE.DoubleSide} /></mesh>
          {/* 面板之间的缝：一圈圈细的深色环 */}
          {[0.35, 0.62, 0.86].map(k => <mesh key={k} position-y={(R * k) ** 2 / (4 * f) + 0.004} rotation-x={-Math.PI / 2}><ringGeometry args={[R * k - 0.012, R * k + 0.012, 72]} /><meshBasicMaterial color="#8d9497" transparent opacity={0.6} /></mesh>)}
          <mesh geometry={geo.back} castShadow>{white}</mesh>
          <mesh geometry={geo.legs} castShadow>{white}</mesh>
          <mesh geometry={geo.horn} position-y={f - 0.66 * d / 6} castShadow><meshStandardMaterial color="#d7d9d7" roughness={0.4} metalness={0.3} /></mesh>
          <mesh position-y={f - 0.66 * d / 6 - 0.02} rotation-x={Math.PI / 2}><circleGeometry args={[0.06 * d / 6, 20]} /><meshStandardMaterial color="#c8a64a" metalness={1} roughness={0.3} side={THREE.DoubleSide} /></mesh>
          {/* 中心筒和背后的配重 */}
          <mesh position-y={-0.25}><cylinderGeometry args={[R * 0.2, R * 0.22, 0.55, 32]} />{white}</mesh>
          <mesh position={[0, -0.7, -R * 0.35]} castShadow><boxGeometry args={[R * 0.4, 0.45, 0.5]} /><Metal kind="iron" grain="cast" /></mesh>
        </group>
      </group>
    </group>
  )
}

// ---------- 信标塔 ----------
/** 信标塔：三米高的钢管塔，顶上白色的蘑菇头天线和一盏闪灯，底座压着配重块。flash：闪灯亮度（0–1） */
export function Beacon({ flash = 0, color = '#ffffff' }: { flash?: number; color?: string }) {
  const g = useMemo(() => ({
    mush: lathe([[0, 0], [0.16, 0], [0.18, 0.03], [0.2, 0.09], [0.17, 0.17], [0.1, 0.22], [0, 0.235]], { segs: 32 }),
    base: disc(0.32, 0.08, { segs: 32 }),
  }), [])
  const conc = useMemo(() => rep(makeConcrete([168, 166, 160], 21), 0.5, 0.5), [])
  return (
    <group>
      {/* 底座：钢板加四块配重 */}
      <mesh position-y={0.04} castShadow receiveShadow><boxGeometry args={[1.1, 0.08, 1.1]} /><Metal kind="steel" grain="cast" rough={0.55} /></mesh>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], i) => <RoundedBox key={i} args={[0.34, 0.24, 0.34]} radius={0.03} position={[x * 0.36, 0.2, z * 0.36]} castShadow><meshStandardMaterial map={conc} roughness={0.9} /></RoundedBox>)}
      <mesh geometry={g.base} position-y={0.08}><Metal kind="steel" grain="turned" /></mesh>
      <mesh geometry={useMemo(() => bolts(6, 0.25, 0.05), [])} position-y={0.16}><Metal kind="stainless" /></mesh>
      {/* 立管和中间的法兰 */}
      <mesh position-y={1.55} castShadow><cylinderGeometry args={[0.07, 0.08, 2.9, 20]} /><Metal kind="zinc" grain="brushed" /></mesh>
      <mesh geometry={useMemo(() => disc(0.13, 0.04, { segs: 24 }), [])} position-y={1.5}><Metal kind="zinc" /></mesh>
      {/* 设备箱 */}
      <RoundedBox args={[0.36, 0.48, 0.2]} radius={0.02} position={[0, 1.15, 0.15]} castShadow><meshStandardMaterial color="#d9dbd6" roughness={0.5} /></RoundedBox>
      <mesh position={[0.1, 1.28, 0.252]}><circleGeometry args={[0.02, 12]} /><meshBasicMaterial color="#5fe39a" toneMapped={false} /></mesh>
      {/* 顶上的蘑菇头天线和闪灯 */}
      <mesh geometry={g.mush} position-y={3.0} castShadow><meshStandardMaterial color="#f2f1ec" roughness={0.45} /></mesh>
      <mesh position-y={3.27}><cylinderGeometry args={[0.06, 0.06, 0.1, 16]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3 + flash * 3} toneMapped={false} transparent opacity={0.9} /></mesh>
      {flash > 0.02 && <pointLight position={[0, 3.35, 0]} intensity={flash * 6} distance={6} color={color} />}
    </group>
  )
}

// ---------- 观测墩和测量型天线 ----------
/** 测量型天线：扁圆的天线罩，下面一圈扼流圈（几道同心的金属环），中间一根安装螺杆 */
export function SurveyAntenna() {
  const g = useMemo(() => ({
    dome: lathe([[0, 0.1], [0.17, 0.1], [0.175, 0.12], [0.15, 0.16], [0.08, 0.185], [0, 0.19]], { segs: 48 }),
    choke: fuse([0.08, 0.14, 0.2, 0.26].map(r => shell([[r, 0], [r, 0.07]], 0.008, { segs: 48 })).concat([disc(0.27, 0.012, { segs: 48 })])),
  }), [])
  return (
    <group>
      <mesh geometry={g.choke} castShadow><Metal kind="aluminum" grain="turned" /></mesh>
      <mesh position-y={0.075}><cylinderGeometry args={[0.18, 0.18, 0.03, 40]} /><meshStandardMaterial color="#e9e7e0" roughness={0.5} /></mesh>
      <mesh geometry={g.dome} castShadow><meshStandardMaterial color="#efede6" roughness={0.45} /></mesh>
      <mesh position-y={-0.06}><cylinderGeometry args={[0.025, 0.025, 0.12, 12]} /><Metal kind="stainless" grain="turned" /></mesh>
    </group>
  )
}
/** 观测墩：齐胸高的方形水泥墩（1.3 m），顶面嵌一块不锈钢的强制对中盘，上面装测量型天线，一根电缆引下来 */
export function Pier() {
  const conc = useMemo(() => rep(makeConcrete([186, 184, 178], 31, 2), 0.6, 1.5), [])
  return (
    <group>
      <RoundedBox args={[0.9, 0.2, 0.9]} radius={0.03} position-y={0.1} castShadow receiveShadow><meshStandardMaterial map={conc} roughness={0.9} /></RoundedBox>
      <RoundedBox args={[0.42, 1.1, 0.42]} radius={0.025} position-y={0.75} castShadow receiveShadow><meshStandardMaterial map={conc} roughness={0.88} /></RoundedBox>
      <mesh geometry={useMemo(() => disc(0.15, 0.025, { segs: 40 }), [])} position-y={1.3}><Metal kind="stainless" grain="turned" /></mesh>
      <mesh position={[0, 1.18, 0.212]}><planeGeometry args={[0.24, 0.1]} /><meshStandardMaterial color="#b8bcbe" metalness={0.8} roughness={0.3} /></mesh>
      <group position-y={1.45}><SurveyAntenna /></group>
      {/* 电缆：从天线下面绕到墩子侧面再落地 */}
      <mesh geometry={useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.05, 1.38, 0), new THREE.Vector3(0.2, 1.3, 0.05), new THREE.Vector3(0.23, 0.9, 0.08), new THREE.Vector3(0.24, 0.3, 0.1), new THREE.Vector3(0.45, 0.04, 0.3), new THREE.Vector3(1.2, 0.03, 0.6)]), 40, 0.012, 6), [])} castShadow><meshStandardMaterial color="#1c1d20" roughness={0.6} /></mesh>
    </group>
  )
}

// ---------- 原子钟机柜 ----------
/** 原子钟：一台 19 英寸机柜（0.6 × 2.0 × 1.0 m），里面几只带把手的抽屉式机箱，面板上有频率显示和指示灯。text：主显示屏上的字 */
export function ClockRack({ text = '10.000000 MHz', label = '' }: { text?: string; label?: string }) {
  const units = [[1.62, 0.18, 'disp'], [1.38, 0.24, 'clock'], [1.08, 0.3, 'clock'], [0.78, 0.22, 'plain'], [0.5, 0.26, 'plain']] as const
  return (
    <group>
      {/* 柜体：深灰钢板，四角的立柱，顶上的风扇罩 */}
      <RoundedBox args={[0.62, 2.0, 1.0]} radius={0.02} position-y={1.0} castShadow receiveShadow><meshStandardMaterial color="#2a2e33" roughness={0.45} metalness={0.55} /></RoundedBox>
      <mesh position={[0, 1.0, 0.503]}><planeGeometry args={[0.5, 1.86]} /><meshStandardMaterial color="#101215" roughness={0.6} /></mesh>
      {[-0.27, 0.27].map(x => <mesh key={x} position={[x, 1.0, 0.508]}><boxGeometry args={[0.03, 1.88, 0.01]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
      {units.map(([y, h, kind], i) => (
        <group key={i} position={[0, y, 0.51]}>
          <RoundedBox args={[0.5, h - 0.012, 0.02]} radius={0.004}><meshStandardMaterial color={kind === 'disp' ? '#c9ccd0' : '#9aa0a6'} metalness={0.7} roughness={0.35} /></RoundedBox>
          {/* 两侧的把手 */}
          {[-0.215, 0.215].map(x => <mesh key={x} position={[x, 0, 0.03]}><boxGeometry args={[0.018, h * 0.6, 0.03]} /><Metal kind="chrome" /></mesh>)}
          {kind === 'disp' && <Led text={text} w={0.36} h={0.12} position={[0, 0, 0.012]} />}
          {kind === 'clock' && <>
            <mesh position={[-0.08, 0, 0.012]}><planeGeometry args={[0.2, 0.07]} /><meshBasicMaterial color="#0d1a14" /></mesh>
            {[0.06, 0.1, 0.14].map((x, k) => <mesh key={k} position={[x, 0.03, 0.012]}><circleGeometry args={[0.009, 12]} /><meshBasicMaterial color={k === 2 ? '#ffb14a' : '#5fe39a'} toneMapped={false} /></mesh>)}
            <mesh position={[0.1, -0.04, 0.02]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.018, 0.018, 0.02, 16]} /><Metal kind="aluminum" grain="turned" /></mesh>
          </>}
          {kind === 'plain' && Array.from({ length: 8 }, (_, k) => <mesh key={k} position={[-0.16 + k * 0.045, 0, 0.012]}><planeGeometry args={[0.03, h * 0.5]} /><meshStandardMaterial color="#3a3f45" /></mesh>)}
        </group>
      ))}
      <mesh position={[0, 2.005, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.5, 0.8]} /><meshStandardMaterial color="#1b1e22" /></mesh>
      {label && <mesh position={[0, 1.9, 0.512]}><planeGeometry args={[0.4, 0.05]} /><meshBasicMaterial color="#c9ccd0" /></mesh>}
    </group>
  )
}
