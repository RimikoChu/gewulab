// 激素调节和稳态实验室的大场景：一家医院内分泌科的一层楼，沿走廊从西到东连着检验室、科学史展台、糖耐量检查室、甲状腺诊室、
// 体温观察舱、饮水台、护士站和候诊区。朝镜头一侧的墙去掉。1 个单位 = 10 cm。整个实验室只有这一个世界，换课时镜头飞过去。
// 各课自己的器材（模型、受检者、仪器）由各课画；这里画房间、家具和远处的陈设。
import { useMemo, type ReactNode } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { LabStage, Metal, Painted, lathe, mergeParts, type Label, type Part, type RY } from '@/lab-kit'
import type { V3 } from './kit'
import { cityView, plate, vinyl, wall, wood } from './mats'

// ---------- 布局 ----------
/** 各处的中心（x） */
export const X = { one: 0, two: 38, three: 78, four: 120, five: 160, six: 200, seven: 242, xa: 282, xb: 312, xc: 342 }
/** 台面高度 */
export const TOP = 8.6
const spot = (p: V3, w: number, h: number, view: [number, number], o: { env?: number; sun?: number; fog?: [number, number]; bloom?: number } = {}) => ({ target: new THREE.Vector3(...p), span: [w, h] as [number, number], view, ...o })
export const SPOT = {
  one: spot([X.one - 0.2, TOP + 3.0, 0], 14.2, 7.0, [-0.12, 0.3]),
  two: spot([X.two + 0.1, TOP + 2.45, 0], 9.1, 5.9, [0.02, 0.12]),
  three: spot([X.three - 1, TOP + 3.7, 0.4], 13, 7.6, [0.3, 0.24]),
  threeB: spot([X.three + 15.5, 13.3, -1], 9.4, 10.6, [-0.16, 0.06]),
  four: spot([X.four + 0.1, 7.9, 0.5], 15.6, 13.2, [-0.2, 0.1]),
  five: spot([X.five + 0.2, 11.9, 0], 12.6, 9.9, [0.05, 0.04]),
  six: spot([X.six + 0.9, 10.7, 0], 22.6, 19.8, [0.08, 0.06]),
  seven: spot([X.seven + 0.2, 8.15, 0], 16.6, 13.8, [0.14, 0.03]),
  duct: spot([X.seven + 3.6, 7.1, 0.5], 8.6, 6.8, [-0.12, 0.05]),
  xa: spot([X.xa, TOP + 3.2, 0], 9.2, 6.9, [-0.04, 0.12]),
  xb: spot([X.xb, 7.2, 0.5], 15, 11.8, [0.24, 0.1]),
  xc: spot([X.xc, TOP + 2.9, 0.3], 10.8, 6.0, [0.1, 0.17]),
  quiz: spot([X.six + 0.8, 10.9, 0], 24.5, 22, [-0.16, 0.05]),
}
export type SpotKey = keyof typeof SPOT
/** 每一课用它代替 LabStage：只要说在哪一处 */
export function Room({ at, labels, children = null }: { at: SpotKey; labels: Label[]; children?: ReactNode }) {
  const v: { target: THREE.Vector3; span: [number, number]; view: [number, number]; env?: number; sun?: number; fog?: [number, number]; bloom?: number } = SPOT[at]
  return <LabStage labels={labels} target={v.target} span={v.span} view={v.view} sky={false} studio env={v.env ?? 0.62} sun={v.sun ?? 2.5} backdrop="#1d2b33" fog={v.fog ?? [90, 420]} bloom={v.bloom ?? 0.32}>{children}</LabStage>
}

// ---------- 房间 ----------
const BACK = -13, H = 27
interface Bay { x0: number; x1: number; wall: string; name: string }
const BAYS: Bay[] = [
  { x0: -24, x1: 57, wall: '#4d7f92', name: '检验室' }, { x0: 57, x1: 100, wall: '#5a7296', name: '科学史展台' }, { x0: 100, x1: 139, wall: '#437a90', name: '糖耐量检查室' },
  { x0: 139, x1: 180, wall: '#566f9c', name: '甲状腺诊室' }, { x0: 180, x1: 221, wall: '#5b6f82', name: '体温观察舱' }, { x0: 221, x1: 263, wall: '#3f7a8c', name: '饮水台' }, { x0: 263, x1: 366, wall: '#587a94', name: '护士站' },
]
const box = (p: V3, s: V3, c: string): Part => ({ p, s, c })
/** 靠墙的地柜加台面 */
export function Counter({ x, w, z = -9.6, d = 5.6, top = TOP }: { x: number; w: number; z?: number; d?: number; top?: number }) {
  const g = useMemo(() => {
    const n = Math.max(1, Math.round(w / 6)), u = w / n, a: Part[] = [box([0, top / 2 - 0.2, -0.15], [w, top - 1.4, d - 0.5], '#dfe3df'), box([0, 0.45, -0.4], [w, 0.9, d - 1.2], '#39454b')]
    for (let i = 0; i < n; i++) { const c = -w / 2 + u * (i + 0.5); a.push(box([c, top / 2 - 0.2, d / 2 - 0.36], [u - 0.14, top - 1.75, 0.12], '#eceeea'), box([c, top - 2.1, d / 2 - 0.22], [1.6, 0.14, 0.16], '#8d989c')) }
    return mergeParts(a)
  }, [w, d, top])
  return <group position={[x, 0, z]}>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.5} metal={0.05} /></mesh>
    <RoundedBox args={[w + 0.3, 0.42, d + 0.2]} radius={0.12} smoothness={3} position={[0, top - 0.21, 0]} castShadow receiveShadow><meshStandardMaterial color="#4b585d" roughness={0.42} /></RoundedBox>
  </group>
}
/** 展台、诊桌：木面，白色台脚 */
export function Table({ x, w, d, z = 0, top = TOP, color = '#c79a6a' }: { x: number; w: number; d: number; z?: number; top?: number; color?: string }) {
  const t = useMemo(() => wood([w / 12, d / 5], color), [w, d, color])
  return <group position={[x, 0, z]}>
    <RoundedBox args={[w, 0.5, d]} radius={0.14} smoothness={3} position={[0, top - 0.25, 0]} castShadow receiveShadow><meshStandardMaterial map={t} roughness={0.5} /></RoundedBox>
    <RoundedBox args={[w - 1.6, top - 0.9, d - 1.4]} radius={0.2} smoothness={3} position={[0, (top - 0.5) / 2, 0]} castShadow receiveShadow><meshStandardMaterial color="#dcdfda" roughness={0.6} /></RoundedBox>
    <mesh position={[0, 0.3, 0]}><boxGeometry args={[w - 2, 0.6, d - 1.8]} /><meshStandardMaterial color="#39454b" roughness={0.7} /></mesh>
  </group>
}
/** 墙上的柜子：玻璃门，里面一排排试剂瓶、盒子 */
function WallCabinet({ x, y, w }: { x: number; y: number; w: number }) {
  const g = useMemo(() => {
    let s = 9 + w; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
    const a: Part[] = [box([0, 2.5, -0.9], [w, 5.2, 0.2], '#8b999c'), box([0, -0.05, 0], [w, 0.2, 2], '#e6e9e5'), box([0, 5.05, 0], [w, 0.2, 2], '#e6e9e5'), box([0, 2.5, 0], [w - 0.2, 0.1, 1.8], '#cfd6d4'), box([-w / 2, 2.5, 0], [0.2, 5.3, 2], '#e6e9e5'), box([w / 2, 2.5, 0], [0.2, 5.3, 2], '#e6e9e5')]
    for (const yy of [0.05, 2.55]) for (let q = -w / 2 + 0.7; q < w / 2 - 0.4; q += 0.62 + r() * 0.5) { const h = 0.8 + r() * 1.1, c = ['#e9e4d6', '#5c3c22', '#bcd3d8', '#d7dfe0', '#8a5a33', '#7fa6b6'][Math.floor(r() * 6)]; a.push(r() > 0.4 ? { p: [q, yy + h / 2, 0], s: [0.24, h, 0.24], c, cyl: true } : box([q, yy + h / 2, 0], [0.5, h, 0.8], c)) }
    return mergeParts(a)
  }, [w])
  return <group position={[x, y, BACK + 1.1]}>
    <mesh geometry={g} castShadow><Painted rough={0.5} metal={0.05} /></mesh>
    <mesh position={[0, 2.5, 1.02]} renderOrder={5}><boxGeometry args={[w, 5, 0.06]} /><meshPhysicalMaterial color="#cfe3e8" transparent opacity={0.16} roughness={0.04} clearcoat={1} envMapIntensity={1.6} depthWrite={false} /></mesh>
    <mesh position={[0, 2.5, 1.07]}><boxGeometry args={[0.12, 5, 0.1]} /><Metal kind="aluminum" grain="brushed" /></mesh>
  </group>
}
/** 窗：铝合金框，外面是傍晚的城市 */
function Window({ x, w = 12, h = 9, y = 11 }: { x: number; w?: number; h?: number; y?: number }) {
  const t = useMemo(cityView, [])
  const f = useMemo(() => mergeParts([box([0, h / 2, 0], [w + 0.6, 0.4, 0.7], '#d7dcdc'), box([0, -h / 2, 0.2], [w + 1.2, 0.4, 1.3], '#e4e8e6'), box([-w / 2, 0, 0], [0.4, h, 0.7], '#d7dcdc'), box([w / 2, 0, 0], [0.4, h, 0.7], '#d7dcdc'), box([0, 0, 0], [0.28, h, 0.5], '#d7dcdc'), box([0, h * 0.2, 0], [w, 0.2, 0.4], '#d7dcdc')]), [w, h])
  return <group position={[x, y + h / 2, BACK + 0.3]}>
    <mesh position-z={-0.1}><planeGeometry args={[w, h]} /><meshBasicMaterial map={t} color="#b9b9b9" /></mesh>
    <mesh geometry={f} castShadow><Painted rough={0.45} metal={0.2} /></mesh>
  </group>
}
/** 盆栽：白瓷盆，十几片弯下来的长叶 */
export function Plant({ at, s = 1 }: { at: V3; s?: number }) {
  const g = useMemo(() => {
    const leaves: THREE.BufferGeometry[] = []; let sd = 17; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, len = 3.2 + r() * 2.6, lean = 0.5 + r() * 1.2, N = 9, pos: number[] = [], idx: number[] = []
      for (let k = 0; k <= N; k++) { const t = k / N, out = lean * len * 0.55 * t * t + 0.1, y = len * (t - 0.42 * lean * t * t), w = 0.32 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) ** 0.8, c = Math.cos(a), q = Math.sin(a); for (const e of [-1, 0, 1]) pos.push(c * out - q * w * e, y - Math.abs(e) * 0.06 + 0, q * out + c * w * e) }
      for (let k = 0; k < N; k++) for (const e of [0, 1]) { const b = k * 3 + e; idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4) }
      const l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); l.setIndex(idx); l.computeVertexNormals(); leaves.push(l)
    }
    return { leaf: mergeGeometries(leaves), pot: lathe([[0, 0], [1.0, 0], [1.15, 0.1], [1.4, 2.2], [1.45, 2.4], [1.3, 2.4], [1.25, 2.15], [0, 2.15]] as RY[]) }
  }, [])
  return <group position={at} scale={s}>
    <mesh geometry={g.pot} castShadow receiveShadow><meshStandardMaterial color="#e8e8e2" roughness={0.35} /></mesh>
    <mesh position-y={2.16} rotation-x={-Math.PI / 2}><circleGeometry args={[1.26, 28]} /><meshStandardMaterial color="#4a3728" roughness={1} /></mesh>
    <mesh geometry={g.leaf} position-y={2.1} castShadow><meshStandardMaterial color="#4f8a52" roughness={0.55} side={THREE.DoubleSide} /></mesh>
  </group>
}
/** 墙上的人体图挂画 */
function Poster({ x, y, title, color }: { x: number; y: number; title: string; color: string }) {
  const t = useMemo(() => plate(title, '内分泌科', { w: 384, h: 512, bg: color, fg: '#f5f3ea', size: 44 }), [title, color])
  return <group position={[x, y, BACK + 0.16]}>
    <mesh castShadow><boxGeometry args={[4.3, 5.7, 0.14]} /><meshStandardMaterial color="#e9ebe6" roughness={0.6} /></mesh>
    <mesh position-z={0.08}><planeGeometry args={[4.0, 5.4]} /><meshStandardMaterial map={t} roughness={0.8} /></mesh>
  </group>
}
function Sign({ x, text }: { x: number; text: string }) {
  const t = useMemo(() => plate(text, '', { w: 640, h: 150, bg: '#1f7f78', fg: '#ffffff', size: 78 }), [text])
  return <group position={[x, 22.6, BACK + 0.5]}><RoundedBox args={[8.6, 2.1, 0.4]} radius={0.12} castShadow><meshStandardMaterial color="#1f7f78" roughness={0.5} /></RoundedBox><mesh position-z={0.22}><planeGeometry args={[8.3, 1.95]} /><meshStandardMaterial map={t} roughness={0.6} /></mesh></group>
}

export function World() {
  const m = useMemo(() => {
    const trim: Part[] = [], rail: Part[] = []
    for (const b of BAYS) { const c = (b.x0 + b.x1) / 2, w = b.x1 - b.x0; trim.push(box([c, 0.5, BACK + 0.2], [w, 1, 0.3], '#39454b'), box([c, 7.9, BACK + 0.3], [w, 0.24, 0.5], '#e2e5e0')); rail.push(box([c, 7.0, BACK + 0.75], [w, 0.7, 0.3], '#c79a6a')) }
    for (const b of BAYS.slice(1)) trim.push(box([b.x0, H / 2, BACK + 3.2], [0.8, H, 6.4], '#cdd2ce'), box([b.x0, H / 2, BACK + 6.5], [1.0, H, 0.3], '#9aa4a5'))
    return { floor: vinyl([35, 11]), wain: wood([5, 1], '#b08a62'), walls: BAYS.map(b => wall(b.wall)), trim: mergeParts(trim), rail: mergeParts(rail) }
  }, [])
  return <group>
    <mesh rotation-x={-Math.PI / 2} position={[170, 0, 60]} receiveShadow><planeGeometry args={[620, 160]} /><meshStandardMaterial map={m.floor} color="#c3cac6" roughness={0.42} envMapIntensity={0.6} /></mesh>
    {BAYS.map((b, i) => { const c = (b.x0 + b.x1) / 2, w = b.x1 - b.x0; return <group key={b.name}>
      <mesh position={[c, H / 2, BACK]} receiveShadow><planeGeometry args={[w, H]} /><meshStandardMaterial map={m.walls[i]} roughness={0.88} /></mesh>
      <mesh position={[c, 4.4, BACK + 0.1]} receiveShadow><boxGeometry args={[w, 6.8, 0.2]} /><meshStandardMaterial map={m.wain} roughness={0.6} /></mesh>
      <mesh position={[c, 8.12, BACK + 0.42]}><boxGeometry args={[w - 1, 0.1, 0.12]} /><meshBasicMaterial color="#fff0d2" /></mesh>
      <mesh position={[c, H - 0.2, BACK + 1.6]}><boxGeometry args={[w - 1, 0.2, 2.4]} /><meshBasicMaterial color="#eef4f0" /></mesh>
    </group> })}
    <mesh geometry={m.trim} castShadow receiveShadow><Painted rough={0.6} metal={0.05} /></mesh>
    <mesh geometry={m.rail} castShadow><meshStandardMaterial vertexColors roughness={0.5} /></mesh>

    {/* 检验室：靠墙一长条地柜，墙上的玻璃柜 */}
    <Counter x={-2} w={40} /><Counter x={39} w={30} />
    <WallCabinet x={-11} y={14.5} w={12} /><WallCabinet x={12} y={14.5} w={10} /><WallCabinet x={30} y={15} w={9} /><WallCabinet x={48} y={15} w={9} />
    <Table x={X.one} w={27} d={13} z={0.5} /><Table x={X.two} w={24} d={14} z={2} color="#aeb7b5" />
    {/* 科学史展台 */}
    <Table x={X.three} w={20} d={11} z={0.5} /><Sign x={X.three + 1} text="科学史展台" /><Poster x={X.three - 15} y={15.5} title="激素" color="#6a4a78" />
    {/* 糖耐量检查室 */}
    <Plant at={[X.four + 8.5, 0, -10]} s={1.15} /><Poster x={X.four + 13.6} y={15} title="血糖" color="#2c6f78" /><Sign x={X.four - 12} text="糖耐量检查室" />
    {/* 甲状腺诊室 */}
    <Plant at={[X.five + 13, 0, -9]} s={1.25} /><Sign x={X.five} text="甲状腺诊室" />
    {/* 观察舱、饮水台 */}
    <Sign x={X.six} text="体温观察室" /><Plant at={[X.seven + 16, 0, -8.4]} s={1.3} /><Sign x={X.seven - 12} text="饮水台" />
    {/* 护士站、候诊区 */}
    <Table x={X.xa} w={24} d={13} z={1.5} /><Counter x={X.xa} w={30} /><WallCabinet x={X.xa - 8} y={14.5} w={10} /><WallCabinet x={X.xa + 8} y={14.5} w={10} />
    <Sign x={X.xa} text="护士站" /><Window x={X.xb + 3} w={15} /><Plant at={[X.xb - 11, 0, -8]} s={1.25} />
    <Table x={X.xc} w={21} d={12} z={1.5} /><Poster x={X.xc + 7} y={15.5} title="碘和健康" color="#2b5f7a" /><Counter x={X.xc} w={24} />
  </group>
}
