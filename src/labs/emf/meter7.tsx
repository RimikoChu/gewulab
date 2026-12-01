// 第 7 课的指针式多用电表（黄黑两色外壳、上半表盘、下半大旋钮、右边欧姆调零旋钮、底下两个插孔），
// 红黑表笔和握着表笔的两只工作手套。表盘的刻度由计算核心的 ohmScale 画出：右端 0、左端 ∞、正中 15。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, lathe } from '@/lab-kit'
import { FONT, canvas, makeText, tex } from './mats'
import { OHMMETER, V_FULL, type Range7, type V3 } from './physics'

/** 表的尺寸和各处的位置（表自己的坐标，正面朝 +z，底面中心为原点；整只表向后仰 TILT） */
export const MM = { w: 0.17, h: 0.25, d: 0.055, pivot: 0.122, needle: 0.1, swing: 0.74, TILT: 0.2, jackR: [0.045, 0.022] as [number, number], jackB: [-0.045, 0.022] as [number, number] }
/** 指针偏转比例 → 转角（弧度，向右为负） */
export const needleAngle = (frac: number) => (0.5 - frac) * MM.swing

// ---------- 表盘 ----------
const PX = 4000, CW = 600, CH = 440, PIV: [number, number] = [CW / 2, CH + 18]
function drawFace(g: CanvasRenderingContext2D, range: Range7) {
  g.fillStyle = '#efeadb'; g.fillRect(0, 0, CW, CH)
  const at = (r: number, frac: number): [number, number] => { const a = (frac - 0.5) * MM.swing; return [PIV[0] + r * Math.sin(a), PIV[1] - r * Math.cos(a)] }
  const arc = (r: number, w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(PIV[0], PIV[1], r, -Math.PI / 2 - MM.swing / 2, -Math.PI / 2 + MM.swing / 2); g.stroke() }
  const tick = (r: number, frac: number, len: number, c: string, w = 2) => { const [x0, y0] = at(r, frac), [x1, y1] = at(r + len, frac); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke() }
  const text = (r: number, frac: number, s: string, c: string, size: number) => { const [x, y] = at(r, frac); g.fillStyle = c; g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y) }
  const ohmOn = range !== 'v50', vOn = range === 'v50'
  const oc = ohmOn ? '#1b6b3a' : '#8fb39b', vc = vOn ? '#1a1a1a' : '#9a9a96'
  // 欧姆刻度：最上面一条，右端 0、左端 ∞
  arc(392, ohmOn ? 3.5 : 2, oc)
  const R1 = OHMMETER.Rin.x1
  for (const s of [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 70, 100, 150, 200, 300, 500, 1000]) tick(392, R1 / (R1 + s), [0, 1, 2, 5, 10, 15, 20, 30, 50, 100, 200, 500].includes(s) ? 16 : 9, oc, 2)
  for (const s of [0, 1, 2, 5, 10, 15, 20, 30, 50, 100, 200, 500]) text(425, R1 / (R1 + s), String(s), oc, s === 15 ? 30 : 24)
  text(425, 0.012, '∞', oc, 30)
  text(360, 0.04, 'Ω', oc, 30)
  // 镜面带
  g.strokeStyle = '#c9cdd0'; g.lineWidth = 14; g.beginPath(); g.arc(PIV[0], PIV[1], 345, -Math.PI / 2 - MM.swing / 2 + 0.03, -Math.PI / 2 + MM.swing / 2 - 0.03); g.stroke()
  // 直流电压刻度：0–50，均匀
  arc(318, vOn ? 3.5 : 2, vc)
  for (let v = 0; v <= V_FULL; v++) tick(318, v / V_FULL, v % 10 === 0 ? 16 : v % 5 === 0 ? 11 : 6, vc, v % 10 === 0 ? 2.5 : 1.5)
  for (let v = 0; v <= V_FULL; v += 10) text(296, v / V_FULL, String(v), vc, 24)
  text(270, 0.06, 'DCV', vc, 22)
  g.fillStyle = '#5b5b57'; g.font = `600 22px ${FONT}`; g.textAlign = 'center'; g.fillText('MF-47', CW / 2, CH - 60)
}

/** 表盘上的一圈挡位字：OFF、直流电压、欧姆各挡、交流电压 */
export const DIAL_POS: Record<Range7 | 'off', number> = { off: Math.PI * 0.5, v50: Math.PI * 0.82, x1: Math.PI * 0.18, x10: Math.PI * 0.04 }
const RING = [['OFF', 'off'], ['DCV 50', 'v50'], ['×1', 'x1'], ['×10', 'x10'], ['×100', 0.9 * -Math.PI * 0.1], ['ACV', Math.PI * 1.08], ['mA', Math.PI * 0.66], ['×1k', -Math.PI * 0.26]] as [string, string | number][]
function drawRing(g: CanvasRenderingContext2D, range: Range7) {
  const S = 512, c = S / 2
  g.clearRect(0, 0, S, S); g.fillStyle = '#16181b'; g.beginPath(); g.arc(c, c, S / 2, 0, 7); g.fill()
  for (const [s, k] of RING) {
    const a = typeof k === 'number' ? k : DIAL_POS[k as Range7], on = k === range
    const x = c + Math.cos(a) * 205, y = c - Math.sin(a) * 205
    g.fillStyle = on ? '#ffd34d' : k === 'v50' || k === 'x1' || k === 'x10' ? '#eceae2' : '#8e8e88'; g.font = `800 ${on ? 40 : 32}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y)
  }
}

/** 一支表笔：tip 是笔尖的位置，to 指向笔尾（单位向量）。颜色 red / black */
function Probe({ color, tip, dir }: { color: string; tip: THREE.Vector3; dir: THREE.Vector3 }) {
  const g = useRef<THREE.Group>(null)
  const geo = useMemo(() => lathe([[0, 0], [0.0012, 0.004], [0.0015, 0.022], [0.004, 0.024], [0.0052, 0.03], [0.0085, 0.032], [0.0085, 0.036], [0.0058, 0.04], [0.0062, 0.14], [0.0045, 0.155], [0, 0.155]], { segs: 24 }), [])
  useFrame(() => { if (!g.current) return; g.current.position.copy(tip); g.current.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir) })
  return <group ref={g}>
    <mesh geometry={geo} castShadow><meshPhysicalMaterial color={color} roughness={0.35} clearcoat={0.5} /></mesh>
    <mesh position={[0, 0.011, 0]}><cylinderGeometry args={[0.0013, 0.0009, 0.022, 10]} /><Metal kind="stainless" /></mesh>
  </group>
}

/** 一只握拳的工作手套（灰色针织、掌面浸胶），带一截工装袖子。拳心在原点、握着的笔沿 y 轴；袖子朝 +z 斜上方伸出去 */
function Glove() {
  const knit = <meshStandardMaterial color="#b9b6ae" roughness={0.95} />, dip = <meshStandardMaterial color="#3b4a5a" roughness={0.75} />
  return <group>
    <RoundedBox args={[0.072, 0.052, 0.06]} radius={0.02} smoothness={3} position={[0, 0.004, 0.012]} castShadow>{knit}</RoundedBox>
    {/* 四根弯过来的手指（掌面浸胶的深色） */}
    {[0.018, 0.006, -0.006, -0.018].map((y, i) => <mesh key={y} position={[0.006, y + 0.004, -0.019]} rotation-z={Math.PI / 2} castShadow><capsuleGeometry args={[0.0095, 0.05 - Math.abs(i - 1.5) * 0.006, 6, 12]} />{dip}</mesh>)}
    {/* 大拇指压在笔上 */}
    <mesh position={[-0.03, 0.026, -0.006]} rotation={[0.3, 0, -0.9]} castShadow><capsuleGeometry args={[0.01, 0.034, 6, 12]} />{dip}</mesh>
    {/* 罗纹袖口和袖子 */}
    <group position={[0, 0.028, 0.012]}>
      <mesh position={[0, 0.02, 0]} castShadow><cylinderGeometry args={[0.029, 0.027, 0.04, 24]} /><meshStandardMaterial color="#d4d1c9" roughness={0.95} /></mesh>
      <mesh position={[0, 0.042, 0]}><cylinderGeometry args={[0.03, 0.03, 0.006, 24]} /><meshStandardMaterial color="#c0392b" roughness={0.9} /></mesh>
      <mesh position={[0, 0.17, 0]} castShadow><cylinderGeometry args={[0.046, 0.036, 0.25, 24]} /><meshStandardMaterial color="#2d4256" roughness={0.9} /></mesh>
      {[0.1, 0.2].map(k => <mesh key={k} position={[0, k, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[0.038 + k * 0.03, 0.0018, 6, 24]} /><meshStandardMaterial color="#24384b" roughness={0.9} /></mesh>)}
      <mesh position={[0, 0.36, 0]}><cylinderGeometry args={[0.05, 0.046, 0.14, 24]} /><meshStandardMaterial color="#2d4256" roughness={0.9} transparent opacity={0.4} depthWrite={false} /></mesh>
    </group>
  </group>
}

/** 握着表笔的手：跟着笔走，握在笔杆中段 */
function Hand({ tip, dir, flip }: { tip: THREE.Vector3; dir: THREE.Vector3; flip: boolean }) {
  const g = useRef<THREE.Group>(null), up = useMemo(() => new THREE.Vector3(0, 1, 0), []), q = useMemo(() => new THREE.Quaternion(), []), q2 = useMemo(() => new THREE.Quaternion(), [])
  useFrame(() => {
    if (!g.current) return
    g.current.position.copy(tip).addScaledVector(dir, 0.12)
    q.setFromUnitVectors(up, dir); q2.setFromAxisAngle(up, flip ? 0.5 : -0.5); g.current.quaternion.copy(q).multiply(q2)
  })
  return <group ref={g}><Glove /></group>
}

/** 插孔在表所在格里的位置（算上表向后仰） */
function jackAt([x, y]: [number, number]) {
  const z = MM.d / 2 + 0.004, t = MM.TILT
  return new THREE.Vector3(x, y * Math.cos(t) + z * Math.sin(t), -y * Math.sin(t) + z * Math.cos(t) - 0.02)
}
export interface Leads { red: V3; black: V3; held: boolean }
/**
 * 多用电表和表笔。range：挡位；frac：指针偏转比例（0–1）；zero 0–1：调零旋钮转了多少；leads：两支笔尖的目标位置（表所在格的坐标）；
 * held：有人握着（测量、调零时），否则笔平放在台面上
 */
export function Multimeter({ range, frac, zero = 0, leads }: { range: Range7; frac: number; zero?: number; leads: Leads }) {
  const face = useMemo(() => { const { c } = canvas(CW, CH); return tex(c, true, false) }, [])
  const ring = useMemo(() => { const { c } = canvas(512, 512); return tex(c, true, false) }, [])
  useEffect(() => { drawFace((face.image as HTMLCanvasElement).getContext('2d')!, range); face.needsUpdate = true; drawRing((ring.image as HTMLCanvasElement).getContext('2d')!, range); ring.needsUpdate = true }, [range, face, ring])
  const needle = useRef<THREE.Group>(null), knob = useRef<THREE.Group>(null), zk = useRef<THREE.Group>(null), shown = useRef(frac)
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 1 / 30) / 0.18)
    shown.current += (frac - shown.current) * k
    if (needle.current) needle.current.rotation.z = needleAngle(shown.current)
    if (knob.current) knob.current.rotation.z += ((DIAL_POS[range] - Math.PI / 2) - knob.current.rotation.z) * k
    if (zk.current) zk.current.rotation.z = zero * 2.2
  })
  // 笔尖慢慢移到目标位置
  const tipR = useMemo(() => new THREE.Vector3(...leads.red), []), tipB = useMemo(() => new THREE.Vector3(...leads.black), [])   // eslint-disable-line react-hooks/exhaustive-deps
  const dirR = useMemo(() => new THREE.Vector3(0.3, 1, 0.5).normalize(), []), dirB = useMemo(() => new THREE.Vector3(-0.3, 1, 0.5).normalize(), [])
  const rest = useMemo(() => ({ r: new THREE.Vector3(0.6, 0.02, 0.7).normalize(), b: new THREE.Vector3(-0.6, 0.02, 0.7).normalize(), held: new THREE.Vector3(0.3, 0.8, 0.75).normalize(), heldB: new THREE.Vector3(-0.3, 0.8, 0.75).normalize() }), [])
  const goalR = useMemo(() => new THREE.Vector3(), []), goalB = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 1 / 30) / 0.22)
    tipR.lerp(goalR.set(...leads.red), k); tipB.lerp(goalB.set(...leads.black), k)
    dirR.lerp(leads.held ? rest.held : rest.r, k).normalize(); dirB.lerp(leads.held ? rest.heldB : rest.b, k).normalize()
  })
  const jackR = useMemo(() => jackAt(MM.jackR), []), jackB = useMemo(() => jackAt(MM.jackB), [])
  const { w, h, d } = MM
  return <group>
    <group rotation-x={-MM.TILT} position={[0, 0, -0.02]}>
      {/* 外壳：黄色护套包着黑色表体 */}
      <RoundedBox args={[w, h, d]} radius={0.012} smoothness={4} position={[0, h / 2, 0]} castShadow receiveShadow><meshPhysicalMaterial color="#e2b21b" roughness={0.55} clearcoat={0.15} /></RoundedBox>
      <RoundedBox args={[w - 0.016, h - 0.016, 0.01]} radius={0.006} smoothness={3} position={[0, h / 2, d / 2 - 0.002]} castShadow><meshStandardMaterial color="#1c1e21" roughness={0.5} /></RoundedBox>
      {/* 表盘窗口 */}
      <mesh position={[0, 0.183, d / 2 + 0.0035]}><planeGeometry args={[CW / PX, CH / PX]} /><meshBasicMaterial map={face} color="#d8d4c8" /></mesh>
      <mesh position={[0, 0.183, d / 2 + 0.0105]} renderOrder={6}><boxGeometry args={[CW / PX + 0.004, CH / PX + 0.004, 0.002]} /><meshPhysicalMaterial color="#ffffff" transparent opacity={0.08} roughness={0.02} clearcoat={1} depthWrite={false} /></mesh>
      {/* 指针 */}
      <group ref={needle} position={[0, MM.pivot, d / 2 + 0.006]}>
        <mesh position={[0, MM.needle / 2, 0]}><boxGeometry args={[0.0016, MM.needle, 0.0008]} /><meshStandardMaterial color="#111" roughness={0.4} /></mesh>
        <mesh position={[0, 0.003, 0]}><boxGeometry args={[0.0026, 0.02, 0.001]} /><meshStandardMaterial color="#111" /></mesh>
      </group>
      <mesh position={[0, MM.pivot, d / 2 + 0.007]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.006, 0.006, 0.004, 20]} /><meshStandardMaterial color="#2a2c2f" roughness={0.3} /></mesh>
      {/* 欧姆调零旋钮 */}
      <group ref={zk} position={[0.058, 0.115, d / 2 + 0.005]}>
        <mesh rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.011, 0.012, 0.012, 24]} /><meshStandardMaterial color="#1b1d20" roughness={0.4} /></mesh>
        <mesh position={[0, 0.006, 0.0065]}><boxGeometry args={[0.002, 0.01, 0.001]} /><meshBasicMaterial color="#e9e6dc" /></mesh>
      </group>
      <mesh position={[0.058, 0.096, d / 2 + 0.0026]}><planeGeometry args={[0.03, 0.008]} /><meshBasicMaterial map={makeText(['Ω 调零'], { w: 192, h: 52, bg: '#1c1e21', fg: '#d9d6cc', size: 34, weight: 700 })} /></mesh>
      {/* 挡位旋钮和一圈挡位字 */}
      <mesh position={[0, 0.07, d / 2 + 0.0028]}><circleGeometry args={[0.052, 48]} /><meshBasicMaterial map={ring} /></mesh>
      <group ref={knob} position={[0, 0.07, d / 2 + 0.003]}>
        <mesh rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.026, 0.028, 0.014, 40]} /><meshStandardMaterial color="#202226" roughness={0.45} /></mesh>
        <mesh position={[0, 0, 0.008]}><boxGeometry args={[0.008, 0.05, 0.006]} /><meshStandardMaterial color="#2c2f33" roughness={0.4} /></mesh>
        <mesh position={[0, 0.02, 0.0115]}><boxGeometry args={[0.003, 0.012, 0.001]} /><meshBasicMaterial color="#ffffff" /></mesh>
      </group>
      {/* 插孔 */}
      {([[MM.jackR, '#c8302a', '+'], [MM.jackB, '#1d1f22', 'COM']] as [[number, number], string, string][]).map(([[x, y], c, s]) => <group key={s}>
        <mesh position={[x, y, d / 2 + 0.003]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.0075, 0.0075, 0.004, 24]} /><meshStandardMaterial color={c} roughness={0.4} /></mesh>
        <mesh position={[x, y + 0.013, d / 2 + 0.0026]}><planeGeometry args={[0.024, 0.008]} /><meshBasicMaterial map={makeText([s], { w: 128, h: 42, bg: '#1c1e21', fg: '#d9d6cc', size: 32, weight: 700 })} /></mesh>
      </group>)}
      {/* 背后的支架 */}
      <mesh position={[0, 0.08, -d / 2 - 0.02]} rotation-x={0.45}><boxGeometry args={[0.1, 0.16, 0.006]} /><meshStandardMaterial color="#c99a12" roughness={0.6} /></mesh>
    </group>
    {/* 表笔、导线和握着它们的手 */}
    <Probe color="#c8302a" tip={tipR} dir={dirR} />
    <Probe color="#1d1f22" tip={tipB} dir={dirB} />
    <LeadWire from={jackR} tip={tipR} dir={dirR} color="#c8302a" />
    <LeadWire from={jackB} tip={tipB} dir={dirB} color="#1d1f22" />
    {leads.held && <><Hand tip={tipR} dir={dirR} flip={false} /><Hand tip={tipB} dir={dirB} flip /></>}
  </group>
}

/** 表笔线：从插孔垂下来，再接到笔尾；每帧跟着笔走（只在笔动的时候重建） */
function LeadWire({ from, tip, dir, color }: { from: THREE.Vector3; tip: THREE.Vector3; dir: THREE.Vector3; color: string }) {
  const mesh = useRef<THREE.Mesh>(null), last = useRef('')
  useFrame(() => {
    const m = mesh.current; if (!m) return
    const end = tip.clone().addScaledVector(dir, 0.155), key = `${end.x.toFixed(3)}${end.y.toFixed(3)}${end.z.toFixed(3)}`
    if (key === last.current) return
    last.current = key
    const a = from.clone().add(new THREE.Vector3(0, -0.005, 0.02)), mid = a.clone().lerp(end, 0.5); mid.y = Math.min(a.y, end.y) - 0.03; mid.z += 0.06
    const tail = end.clone().addScaledVector(dir, 0.03)
    m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, a.clone().add(new THREE.Vector3(0, -0.02, 0.03)), mid, tail, end].reverse(), false, 'centripetal'), 40, 0.0022, 8)
  })
  return <mesh ref={mesh} castShadow><bufferGeometry /><meshStandardMaterial color={color} roughness={0.45} /></mesh>
}

/** 第 7 课以外看到它时：表笔平放在表前 */
export function MeterIdle() {
  return <Multimeter range="v50" frac={0} leads={{ red: [0.09, 0.012, 0.12], black: [-0.09, 0.012, 0.12], held: false }} />
}

