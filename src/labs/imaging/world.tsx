// 医学影像实验室的大场景：一家医院的影像中心，沿走廊从西到东连着 X 光摄片室、CT 室、超声室、流动体模间、核医学科、探测环间、剂量墙、铅门口、磁共振室和读片室。
// 朝镜头一侧的墙去掉。1 个单位 = 10 cm。整个实验室只有这一个世界，换课时镜头飞过去。各课自己的仪器由各课画；这里画房间和陈设。
import { useMemo, type ReactNode } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { LabStage, Metal, Painted, mergeParts, type Label, type Part } from '@/lab-kit'
import type { V3 } from './kit'
import { glassMat, plate, trefoil, vinyl, wall, wood } from './mats'

// ---------- 布局 ----------
/** 各处的中心（x） */
export const X = { one: 0, two: 44, three: 92, four: 140, five: 182, six: 226, xb: 272, seven: 318, door: 367, xc: 410, quiz: 456, bar: 510 }
export const TOP = 8.6, BACK = -13, H = 27
export interface Spot { target: THREE.Vector3; span: [number, number]; view: [number, number]; env?: number; sun?: number; fog?: [number, number]; bloom?: number; key?: number; rim?: number }
const spot = (p: V3, w: number, h: number, view: [number, number], o: Partial<Spot> = {}): Spot => ({ target: new THREE.Vector3(...p), span: [w, h], view, ...o })
export const SPOT = {
  one: spot([X.one - 0.7, 10.75, 0], 10.5, 8.0, [-0.2, 0.17]),
  two: spot([X.two + 1.9, 11.75, 1.2], 10.4, 7.8, [-0.93, 0.1]),
  bar: spot([X.bar + 1.25, 11.6, 2.2], 9.3, 7.6, [-1.02, 0.14]),
  three: spot([X.three + 0.2, 9.9, 0], 16, 11.8, [-0.16, 0.06]),
  threeB: spot([X.three + 3.2, 10.5, 1], 15.6, 9.4, [-0.04, 0.04]),
  four: spot([X.four - 0.35, 11.75, 0], 14.9, 9.2, [0.06, 0.12]),
  five: spot([X.five - 0.35, 12.0, 0], 12.5, 7.4, [-0.12, 0.2], { sun: 3.2, env: 0.85 }),
  six: spot([X.six + 0.6, 9.0, 0], 17.6, 11.2, [-0.42, 0.42], { sun: 3.2, env: 0.85 }),
  seven: spot([X.seven - 0.8, 11.0, BACK + 4], 23.6, 15, [-0.36, 0.2]),
  door: spot([X.door + 0.2, 8.4, 0], 19.6, 13.4, [0.34, 0.16], { sun: 3.3, env: 0.85 }),
  door4: spot([X.door + 1.2, 8.6, 0], 22, 14.5, [0.3, 0.16], { sun: 3.3, env: 0.85 }),
  xb: spot([X.xb, 10.0, 0], 14.5, 12.6, [0.16, 0.05]),
  xc: spot([X.xc + 0.6, 8.6, 0], 18.6, 13, [0.4, 0.12]),
  quiz: spot([X.quiz - 0.35, 13.0, -6], 12.2, 10.6, [0.1, 0.06]),
}
/** 每一课用它代替 LabStage：只要说在哪一处 */
export function Room({ at, labels, children = null }: { at: keyof typeof SPOT; labels: Label[]; children?: ReactNode }) {
  const v = SPOT[at]
  // 主灯从镜头左上方打过来（暖），轮廓灯从主体右后上方勾边（冷），都跟着这一处的主体走
  const L = useMemo(() => {
    const t = v.target, az = v.view[0], d = Math.max(v.span[0], v.span[1]), at = (a: number, h: number, k: number): V3 => [t.x + Math.sin(a) * d * k, t.y + d * h, t.z + Math.cos(a) * d * k]
    const aim = new THREE.Object3D(); aim.position.copy(t); aim.updateMatrixWorld()
    return { aim, key: at(az - 0.7, 0.75, 1.15), rim: at(az + 2.45, 0.7, 0.75) }
  }, [v])
  return <LabStage labels={labels} target={v.target} span={v.span} view={v.view} sky={false} studio env={v.env ?? 0.86} sun={v.sun ?? 3.2} backdrop="#16232b" fog={v.fog ?? [90, 420]} bloom={v.bloom ?? 0.42}>
    <primitive object={L.aim} />
    <directionalLight target={L.aim} position={L.key} intensity={v.key ?? 1.5} color="#fff1de" />
    <directionalLight target={L.aim} position={L.rim} intensity={v.rim ?? 2.4} color="#cfe4ff" />
    {children}
  </LabStage>
}

// ---------- 房间 ----------
/** 每个房间一种颜色：墙、墙裙、地面各一种，换课时一眼看得出换了地方 */
interface Bay { x0: number; x1: number; wall: string; wain: string; floor: string; wood?: boolean; name: string }
const BAYS: Bay[] = [
  { x0: -26, x1: 22, wall: '#b3a079', wain: '#7d6a4b', floor: '#b9a88c', name: 'X 光摄片室' }, { x0: 22, x1: 68, wall: '#a67f6c', wain: '#6f4d42', floor: '#b5a598', name: '胸片室' }, { x0: 68, x1: 117, wall: '#5a9cc9', wain: '#e2e8ea', floor: '#8fb0c4', name: 'CT 室' }, { x0: 117, x1: 162, wall: '#7fae86', wain: '#4d7a5e', floor: '#a9bda2', name: '超声室' },
  { x0: 162, x1: 203, wall: '#9583bd', wain: '#5f4f86', floor: '#aba3bd', name: '血流测量间' }, { x0: 203, x1: 250, wall: '#bb9f55', wain: '#7d6733', floor: '#b7ab8e', name: '核医学科' }, { x0: 250, x1: 294, wall: '#4f5fa8', wain: '#333f78', floor: '#8f97b8', name: '探测环间' }, { x0: 294, x1: 345, wall: '#b0726a', wain: '#74464a', floor: '#b48a5e', wood: true, name: '走廊' },
  { x0: 345, x1: 389, wall: '#58a39a', wain: '#35706a', floor: '#9db5ac', name: '铅门口' }, { x0: 389, x1: 434, wall: '#4fa3bf', wain: '#2f6f87', floor: '#93b3bb', name: '磁共振室' }, { x0: 434, x1: 486, wall: '#54405f', wain: '#3a2a44', floor: '#8a6242', wood: true, name: '读片室' }, { x0: 486, x1: 536, wall: '#bd8e9c', wain: '#805667', floor: '#bfa7a8', name: '胃肠造影室' },
]
/** 一间的地面：贴图按世界坐标铺，各间的砖缝大小一样 */
function floorGeo(x0: number, x1: number, tile: number) { const g = new THREE.PlaneGeometry(x1 - x0, 160), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / tile, p.getY(i) / tile); return g }
const box = (p: V3, s: V3, c: string): Part => ({ p, s, c })
/** 靠墙的地柜加台面 */
export function Counter({ x, w, z = -9.9, d = 5, top = TOP }: { x: number; w: number; z?: number; d?: number; top?: number }) {
  const g = useMemo(() => {
    const n = Math.max(1, Math.round(w / 6)), u = w / n, a: Part[] = [box([0, top / 2 - 0.2, -0.15], [w, top - 1.4, d - 0.5], '#c9d1cf'), box([0, 0.45, -0.4], [w, 0.9, d - 1.2], '#39454b')]
    for (let i = 0; i < n; i++) { const c = -w / 2 + u * (i + 0.5); a.push(box([c, top / 2 - 0.2, d / 2 - 0.36], [u - 0.14, top - 1.75, 0.12], '#d9dfdc'), box([c, top - 2.1, d / 2 - 0.22], [1.6, 0.14, 0.16], '#7d8a8f')) }
    return mergeParts(a)
  }, [w, d, top])
  return <group position={[x, 0, z]}>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.5} metal={0.05} /></mesh>
    <RoundedBox args={[w + 0.3, 0.42, d + 0.2]} radius={0.12} smoothness={3} position={[0, top - 0.21, 0]} castShadow receiveShadow><meshStandardMaterial color="#4b585d" roughness={0.42} /></RoundedBox>
  </group>
}
/** 台子：浅灰台面，开放的钢脚 */
export function Table({ x, w, d, z = 0, top = TOP, color = '#8f9da1' }: { x: number; w: number; d: number; z?: number; top?: number; color?: string }) {
  const legs = useMemo(() => mergeParts([-1, 1].flatMap(a => [-1, 1].map(b => box([a * (w / 2 - 0.7), (top - 0.5) / 2, b * (d / 2 - 0.6)], [0.42, top - 0.5, 0.42], '#5b676d'))).concat([box([0, top - 0.8, d / 2 - 0.6], [w - 1.4, 0.5, 0.2], '#5b676d'), box([0, top - 0.8, -d / 2 + 0.6], [w - 1.4, 0.5, 0.2], '#5b676d'), box([0, 2, 0], [w - 1.4, 0.2, d - 1.4], '#6c797f')])), [w, d, top])
  return <group position={[x, 0, z]}>
    <RoundedBox args={[w, 0.45, d]} radius={0.12} smoothness={3} position={[0, top - 0.22, 0]} castShadow receiveShadow><meshStandardMaterial color={color} roughness={0.5} /></RoundedBox>
    <mesh geometry={legs} castShadow receiveShadow><Painted rough={0.4} metal={0.5} /></mesh>
  </group>
}
/** 操作间的铅玻璃观察窗：厚窗框，里面看得见操作台的屏幕光 */
export function LeadWindow({ x, y = 14, w = 12, h = 6.5 }: { x: number; y?: number; w?: number; h?: number }) {
  const g = useMemo(() => mergeParts([box([0, h / 2 + 0.35, 0], [w + 1.4, 0.7, 0.9], '#b9c3c5'), box([0, -h / 2 - 0.35, 0], [w + 1.4, 0.7, 1.2], '#b9c3c5'), box([-w / 2 - 0.35, 0, 0], [0.7, h, 0.9], '#b9c3c5'), box([w / 2 + 0.35, 0, 0], [0.7, h, 0.9], '#b9c3c5'),
    box([0, 0, -0.35], [w, h, 0.1], '#20333c'), box([-w * 0.25, -h * 0.22, -0.2], [3, 1.9, 0.1], '#4d8ea0'), box([w * 0.1, -h * 0.22, -0.2], [3, 1.9, 0.1], '#3f7688'), box([0, -h / 2 + 0.3, -0.18], [w, 0.6, 0.1], '#36474f'), box([w * 0.36, 0, -0.22], [1.6, h, 0.1], '#2b434d')]), [w, h])
  const m = useMemo(() => glassMat(0.22, '#e2c98a'), [])
  return <group position={[x, y, BACK + 0.45]}><mesh geometry={g} castShadow><Painted rough={0.45} metal={0.2} /></mesh><mesh material={m} position-z={0.2} renderOrder={4}><planeGeometry args={[w, h]} /></mesh></group>
}
export function Sign({ x, text, y = 22.4 }: { x: number; text: string; y?: number }) {
  const t = useMemo(() => plate(text, '', { w: 640, h: 150, bg: '#17616e', fg: '#ffffff', size: 78 }), [text])
  return <group position={[x, y, BACK + 0.5]}><RoundedBox args={[8.6, 2.1, 0.4]} radius={0.12} castShadow><meshStandardMaterial color="#17616e" roughness={0.5} /></RoundedBox><mesh position-z={0.22}><planeGeometry args={[8.3, 1.95]} /><meshStandardMaterial map={t} roughness={0.6} /></mesh></group>
}
export function RadSign({ position, s = 1, text }: { position: V3; s?: number; text?: string }) {
  const t = useMemo(() => trefoil(text), [text])
  return <group position={position} scale={s}><mesh castShadow><boxGeometry args={[2.1, 2.46, 0.08]} /><meshStandardMaterial color="#caa32a" /></mesh><mesh position-z={0.045}><planeGeometry args={[2.05, 2.4]} /><meshStandardMaterial map={t} roughness={0.6} /></mesh></group>
}
/** 挂在墙上的铅衣架 */
function Aprons({ x }: { x: number }) {
  const g = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(-1.5, 0); s.quadraticCurveTo(0, -0.3, 1.5, 0); s.lineTo(1.35, 6.2); s.lineTo(0.75, 7.2); s.quadraticCurveTo(0, 6.3, -0.75, 7.2); s.lineTo(-1.35, 6.2); s.closePath()
    return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 3 })
  }, [])
  return <group position={[x, 8.4, BACK + 0.6]}>
    <mesh position={[0, 7.7, 0.3]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.1, 0.1, 8, 12]} /><Metal kind="stainless" /></mesh>
    {['#2f5f8a', '#5b3f74', '#2f7a68'].map((c, i) => <mesh key={c} geometry={g} position={[-2.5 + i * 2.5, 0.2, i * 0.12]} rotation-y={0.12 * (i - 1)} scale={0.78} castShadow><meshStandardMaterial color={c} roughness={0.7} /></mesh>)}
  </group>
}

export function World() {
  const m = useMemo(() => {
    const trim: Part[] = []
    for (const b of BAYS) { const c = (b.x0 + b.x1) / 2, w = b.x1 - b.x0; trim.push(box([c, 0.5, BACK + 0.2], [w, 1, 0.3], '#39454b'), box([c, 7.9, BACK + 0.3], [w, 0.2, 0.4], '#d6dcda')) }
    for (const b of BAYS.slice(1)) trim.push(box([b.x0, H / 2, BACK + 3.2], [0.8, H, 6.4], '#b5c0c2'), box([b.x0, H / 2, BACK + 6.5], [1.0, H, 0.3], '#7e8d93'))
    return { vinyl: vinyl([1, 1]), wood: wood([1, 1], '#c9a27a'), floors: BAYS.map((b, i) => floorGeo(i ? b.x0 : -150, i === BAYS.length - 1 ? 700 : b.x1, b.wood ? 7 : 12)), walls: BAYS.map(b => wall(b.wall)), trim: mergeParts(trim) }
  }, [])
  return <group>
    {BAYS.map((b, i) => <mesh key={b.x0} geometry={m.floors[i]} rotation-x={-Math.PI / 2} position={[((i ? b.x0 : -150) + (i === BAYS.length - 1 ? 700 : b.x1)) / 2, 0, 60]} receiveShadow><meshStandardMaterial map={b.wood ? m.wood : m.vinyl} color={b.floor} roughness={b.wood ? 0.5 : 0.4} envMapIntensity={0.7} /></mesh>)}
    {BAYS.map((b, i) => { const c = (b.x0 + b.x1) / 2, w = b.x1 - b.x0; return <group key={b.x0}>
      <mesh position={[c, H / 2, BACK]} receiveShadow><planeGeometry args={[w, H]} /><meshStandardMaterial map={m.walls[i]} roughness={0.88} /></mesh>
      <mesh position={[c, 4.4, BACK + 0.1]} receiveShadow><boxGeometry args={[w, 6.8, 0.2]} /><meshStandardMaterial color={b.wain} roughness={0.6} /></mesh>
      <mesh position={[c, H - 0.2, BACK + 1.6]}><boxGeometry args={[w - 1, 0.2, 2.4]} /><meshBasicMaterial color="#eef4f0" /></mesh>
    </group> })}
    {/* 斜着看过去的两间，右手边补一道深的隔墙 */}
    {[[68, 1], [536, 11]].map(([x, i]) => <group key={x}><mesh position={[x, H / 2, 4]} receiveShadow><boxGeometry args={[0.6, H, 34]} /><meshStandardMaterial color={BAYS[i].wall} roughness={0.88} /></mesh><mesh position={[x - 0.35, 4, 4]}><boxGeometry args={[0.2, 8, 34]} /><meshStandardMaterial color={BAYS[i].wain} roughness={0.6} /></mesh></group>)}
    <mesh geometry={m.trim} castShadow receiveShadow><Painted rough={0.6} metal={0.05} /></mesh>
    {/* X 光摄片室 */}
    <LeadWindow x={-9} w={10} /><Sign x={8} text="X 光摄片室" /><Aprons x={10.5} /><RadSign position={[-18, 14, BACK + 0.2]} s={1.1} />
    <Sign x={X.two - 3} text="胸片室" /><LeadWindow x={X.two - 8} w={9} /><RadSign position={[X.two + 14, 16, BACK + 0.2]} s={1.2} />
    {/* CT 室 */}
    <Sign x={X.three - 15} text="CT 室" />
    {/* 超声室、血流测量间 */}
    <Counter x={X.four - 4} w={30} /><Sign x={X.four - 10} text="超声室" /><Counter x={X.five} w={32} /><Sign x={X.five - 8} text="血流测量间" />
    {/* 核医学科 */}
    <Sign x={X.six - 14} text="核医学科" /><Sign x={X.xb + 14} text="探测环间" /><RadSign position={[X.xb - 12, 14, BACK + 0.2]} s={1.2} />
    <Sign x={X.xc - 14} text="磁共振室" />
  </group>
}
