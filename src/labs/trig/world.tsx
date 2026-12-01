// 三角函数实验室的大场景：一座海滨游乐场，北面是海（x 向东，z 向南，y 向上；海岸线在 z = −20）。
// 广场中央是大摩天轮，西边是小摩天轮，东边是高度记录屏；东边的栈桥伸进海里，尽头是潮位站；再往东北是航道和港口，远处两边是岬角，东边岬角上有灯塔。
// 整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。各课的机位写在 SPOT 里；轮子转到哪、潮水多深，由各课交上来的 WorldWant 决定。
import { memo, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Metal, makeGround, useRipple } from '@/lab-kit'
import { makePaving, makeSign, rng } from './mats'
import { axes, Panel, Screen } from './plot'
import { Buoy, DATUM, Ship, SHIP0, SHIP1, TideGauge, TideStatic } from './tide'
import { Wheel } from './wheel'
import { WHEELS } from './physics'

type V3 = [number, number, number]
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** 两只轮的轮毂中心 */
export const HUB: Record<'big' | 'small', V3> = { big: [0, WHEELS.big.hub, 0], small: [-215, WHEELS.small.hub, 0] }
/** 高度记录屏：屏面中线下方的地面点、宽、高、离地高度；屏上的内容画在 SCREEN_AT 这个点为左下角的屏面坐标里 */
export const SCREEN = { x: 142, z: 0, w: 150, h: 124, lift: 0 }
export const SCREEN_AT: V3 = [SCREEN.x - SCREEN.w / 2, SCREEN.lift, SCREEN.z + 0.05]

type Spot = { target: THREE.Vector3; span: [number, number]; view: [number, number] }
/** 各处的机位 */
export const SPOT: Record<string, Spot> = {
  front: { target: v(-10, 62, 0), span: [128, 124], view: [0, 0.05] },
  rimNear: { target: v(8, 72, 0), span: [104, 86], view: [0.0, 0.06] },
  wholeBig: { target: v(0, 62, 0), span: [130, 126], view: [0.1, 0.06] },
  sector: { target: v(18, 74, 0), span: [86, 66], view: [-0.06, 0.05] },
  rimSmall: { target: v(-215 + 15, 35 + 12, 0), span: [36, 27], view: [0.16, 0.1] },
  axisBig: { target: v(0, 60, 0), span: [124, 118], view: [0.26, 0.06] },
  axisSmall: { target: v(-215, 35, 0), span: [66, 62], view: [0.26, 0.06] },
  mirror: { target: v(-12, 60, 0), span: [140, 132], view: [-0.04, 0.06] },
  wheelScreen: { target: v(80, 62, 0), span: [282, 130], view: [0.03, 0.03] },
  screen: { target: v(SCREEN.x, 62, SCREEN.z), span: [160, 136], view: [0.04, 0.03] },
  row: { target: v(-12, 120, 0), span: [470, 128], view: [0.03, 0.04] },
  wheelScreen6: { target: v(80, 62, 0), span: [282, 130], view: [0.03, 0.03] },
  screen6: { target: v(SCREEN.x, 62, SCREEN.z), span: [160, 136], view: [-0.04, 0.03] },
  station: { target: v(196.4, 3.2, -135), span: [16.5, 13], view: [0.08, 0.1] },
  harbor: { target: v(222, 2, -150), span: [66, 28], view: [0.08, 0.1] },
  stationScreen: { target: v(197.8, 6.5, -140), span: [16, 9], view: [0.02, 0.05] },
  platform: { target: v(0, 56, 0), span: [140, 126], view: [-0.3, 0.06] },
  over: { target: v(60, 30, -40), span: [300, 150], view: [-0.32, 0.32] },
}

/** 每一课对世界的要求：轮子转到哪、哪只舱亮、能不能点、潮水多深、货轮开到哪 */
export interface WheelCtl { angle: number; glow?: Record<number, string>; onCabin?: (n: number) => void; onDrag?: (deg: number) => void; onDragEnd?: () => void }
/** screen：记录屏转过来正对南边（第 5、6 课和随堂检测的图象题）；平时它侧着，屏面朝东 */
export interface WorldWant { big?: WheelCtl; small?: WheelCtl; tide?: number; ship?: number; screen?: boolean }

/** 地面、海、防波堤、远处的岬角和灯塔、广场上的东西：一次建好不再变 */
const Land = memo(function Land() {
  const paving = useMemo(() => { const t = makePaving().clone(); t.repeat.set(560 / 6, 150 / 6); t.needsUpdate = true; return t }, [])
  const grass = useMemo(() => { const t = makeGround('#6d8551', '92,120,70', '128,140,92', 3); t.repeat.set(160, 60); return t }, [])
  const hills = useMemo(() => {
    const make = (cx: number, cz: number, rx: number, rz: number, h: number, seed: number) => {
      const g = new THREE.SphereGeometry(1, 72, 24, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position, r = rng(seed), cols = new Float32Array(p.count * 3)
      const bumps = Array.from({ length: 9 }, () => [r() * 6.28, 1 + Math.floor(r() * 5), r() * 0.12])
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x)
        let k = 1; for (const [ph, f, amp] of bumps) k += amp * Math.sin(a * f + ph) * (0.4 + y)
        p.setXYZ(i, cx + x * rx * k, Math.max(0, y) * h * (0.85 + 0.15 * k), cz + z * rz * k)
        const rock = y < 0.22 ? 1 : Math.max(0, 0.5 - y)
        const c = new THREE.Color().setRGB(0.26 + rock * 0.2, 0.31 + rock * 0.08, 0.2 + rock * 0.14)
        cols.set([c.r, c.g, c.b], i * 3)
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals(); return g
    }
    return mergeGeometries([make(1050, -760, 620, 360, 150, 3), make(-1150, -620, 560, 320, 120, 8), make(150, -1800, 900, 220, 60, 12)])
  }, [])
  // 广场上的路灯、长椅、花坛：合成一个模型
  const props = useMemo(() => {
    const steel: THREE.BufferGeometry[] = [], stone: THREE.BufferGeometry[] = [], green: THREE.BufferGeometry[] = []
    const add = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, x: number, y: number, z: number) => { g.translate(x, y, z); list.push(g) }
    for (let x = -240; x <= 320; x += 22) { if (Math.abs(x - 170) < 10) continue; add(steel, new THREE.CylinderGeometry(0.12, 0.16, 7, 10), x, 3.5, -16); add(steel, new THREE.BoxGeometry(1.4, 0.2, 0.36), x + 0.4, 7, -16) }
    for (const [x, z] of [[-40, 34], [40, 34], [-140, 30], [-55, 60], [55, 60], [80, 34], [140, 34], [-170, 46]] as const) {
      add(stone, new THREE.CylinderGeometry(4.2, 4.4, 0.8, 32), x, 0.4, z); add(green, new THREE.CylinderGeometry(3.9, 3.9, 0.3, 32), x, 0.9, z)
    }
    for (let x = -230; x <= 320; x += 2.4) { if (Math.abs(x - 170) < 4) continue; add(steel, new THREE.BoxGeometry(0.08, 1.1, 0.08), x, 0.55, -19.6) }
    for (const y of [1.08, 0.6]) { add(steel, new THREE.BoxGeometry(395, 0.07, 0.07), -32.5, y, -19.6); add(steel, new THREE.BoxGeometry(147, 0.07, 0.07), 247, y, -19.6) }
    return { steel: mergeGeometries(steel), stone: mergeGeometries(stone), green: mergeGeometries(green) }
  }, [])
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[30, 0.01, 55]} receiveShadow><planeGeometry args={[560, 150]} /><meshStandardMaterial map={paving} color="#d9d6ce" roughness={0.85} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.03, 700]} receiveShadow><planeGeometry args={[6000, 1440]} /><meshStandardMaterial map={grass} roughness={0.95} /></mesh>
      {/* 防波堤：广场北沿的混凝土岸壁 */}
      <mesh position={[0, -7, -20.6]} receiveShadow><boxGeometry args={[6000, 14.2, 1.4]} /><meshStandardMaterial color="#9b978d" roughness={0.95} /></mesh>
      <mesh position={[0, 0.15, -20.2]} receiveShadow castShadow><boxGeometry args={[6000, 0.3, 1.2]} /><meshStandardMaterial color="#c4c0b6" roughness={0.9} /></mesh>
      <mesh geometry={hills} receiveShadow><meshStandardMaterial vertexColors roughness={0.95} /></mesh>
      {/* 东边岬角上的灯塔 */}
      <group position={[560, 0, -470]}>
        <mesh position={[0, 4, 0]}><cylinderGeometry args={[18, 26, 14, 18]} /><meshStandardMaterial color="#6e6a5e" roughness={0.95} /></mesh>
        <mesh position={[0, 26, 0]} castShadow><cylinderGeometry args={[3.2, 4.4, 34, 28]} /><meshStandardMaterial color="#f2f0ea" roughness={0.6} /></mesh>
        <mesh position={[0, 30, 0]}><cylinderGeometry args={[3.55, 3.75, 6, 28]} /><meshStandardMaterial color="#c43328" roughness={0.6} /></mesh>
        <mesh position={[0, 46, 0]}><cylinderGeometry args={[2.6, 2.6, 4, 20]} /><meshStandardMaterial color="#fff3c4" emissive="#fff0b0" emissiveIntensity={0.6} roughness={0.2} /></mesh>
        <mesh position={[0, 49.6, 0]}><coneGeometry args={[3.4, 3.6, 20]} /><meshStandardMaterial color="#3a3f44" roughness={0.5} /></mesh>
      </group>
      <mesh geometry={props.steel} castShadow><meshStandardMaterial color="#39414a" roughness={0.5} metalness={0.6} /></mesh>
      <mesh geometry={props.stone} receiveShadow castShadow><meshStandardMaterial color="#b9b4a8" roughness={0.9} /></mesh>
      <mesh geometry={props.green}><meshStandardMaterial color="#557a3c" roughness={0.95} /></mesh>
      <Boarding />
      <Booth />
      <Reel at={[16, 0, 14]} />
      <Reel at={[-215 + 9, 0, 12]} s={0.8} />
    </group>
  )
})

/** 大轮最低点下方的上客平台：钢平台、楼梯、闸机、排队栏杆 */
const Boarding = memo(function Boarding() {
  const g = useMemo(() => {
    const L: THREE.BufferGeometry[] = [], deckY = 5.0
    const b = (w: number, h: number, d: number, x: number, y: number, z: number) => { const q = new THREE.BoxGeometry(w, h, d); q.translate(x, y, z); L.push(q) }
    b(22, 0.5, 9, 0, deckY - 0.25, 0)
    for (const x of [-10, -3.5, 3.5, 10]) for (const z of [-4, 4]) b(0.5, deckY - 0.5, 0.5, x, (deckY - 0.5) / 2, z)
    for (let i = 0; i < 14; i++) b(5, 0.25, 0.9, 0, deckY - 0.36 * (i + 1) + 0.12, 4.9 + i * 0.75)              // 楼梯
    for (const x of [-10.8, 10.8]) for (let z = -4; z <= 4; z += 1.6) b(0.08, 1.1, 0.08, x, deckY + 0.55, z)
    for (const x of [-10.8, 10.8]) b(0.08, 0.08, 8.2, x, deckY + 1.1, 0)
    for (const x of [-6, -3, 3, 6]) b(0.5, 1.0, 1.2, x, deckY + 0.5, 3.6)                                          // 闸机
    for (let k = 0; k < 4; k++) b(16, 0.06, 0.06, -2, 1.0, 22 + k * 1.6)                                           // 排队栏杆
    for (let k = 0; k < 4; k++) for (let x = -10; x <= 6; x += 4) b(0.08, 1.0, 0.08, x, 0.5, 22 + k * 1.6)
    return mergeGeometries(L)
  }, [])
  return <mesh geometry={g} castShadow receiveShadow><meshStandardMaterial color="#5d6670" roughness={0.55} metalness={0.5} /></mesh>
})

/** 灯带卷盘：钢架上一只卷筒，绕着橙色灯带，侧面一个摇把 */
function Reel({ at, s = 1 }: { at: V3; s?: number }) {
  return (
    <group position={at} scale={s}>
      {[-0.75, 0.75].map(z => <mesh key={z} position={[0, 1.5, z]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[1.3, 1.3, 0.08, 40]} /><meshStandardMaterial color="#3d4a55" metalness={0.6} roughness={0.4} /></mesh>)}
      <mesh position={[0, 1.5, 0]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[1.05, 1.05, 1.4, 40]} /><meshStandardMaterial color="#ff8a1f" emissive="#ff6a00" emissiveIntensity={0.25} roughness={0.5} /></mesh>
      {[-0.9, 0.9].map(z => [-0.9, 0.9].map(x => <mesh key={`${x}${z}`} position={[x * 0.55, 0.75, z]} rotation-z={x > 0 ? -0.5 : 0.5} castShadow><boxGeometry args={[0.12, 1.7, 0.12]} /><meshStandardMaterial color="#59626b" metalness={0.6} roughness={0.45} /></mesh>))}
      <mesh position={[0, 0.06, 0]} receiveShadow><boxGeometry args={[2.4, 0.12, 2.2]} /><meshStandardMaterial color="#59626b" metalness={0.5} roughness={0.5} /></mesh>
      <mesh position={[0, 1.5, 1.05]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.06, 0.06, 0.5, 10]} /><meshStandardMaterial color="#c9ccce" metalness={0.8} roughness={0.3} /></mesh>
      <mesh position={[0.35, 1.5, 1.3]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.05, 0.05, 0.7, 10]} /><meshStandardMaterial color="#c9ccce" metalness={0.8} roughness={0.3} /></mesh>
    </group>
  )
}

/** 售票亭 */
const Booth = memo(function Booth() {
  const sign = makeSign('摩天轮 售票', 512, 128, '#1f5f7a')
  return (
    <group position={[-26, 0, 30]}>
      <RoundedBox args={[8, 3.4, 4.6]} radius={0.12} position={[0, 1.7, 0]} castShadow receiveShadow><meshStandardMaterial color="#ecebe5" roughness={0.7} /></RoundedBox>
      <mesh position={[0, 3.6, 0.4]} castShadow><boxGeometry args={[9.2, 0.3, 6]} /><meshStandardMaterial color="#2d6f8c" roughness={0.6} /></mesh>
      <mesh position={[0, 1.8, 2.31]}><boxGeometry args={[6, 1.3, 0.04]} /><meshStandardMaterial color="#1e2c36" roughness={0.1} metalness={0.5} /></mesh>
      <mesh position={[0, 4.2, 2.8]}><planeGeometry args={[4.4, 1.1]} /><meshStandardMaterial map={sign} roughness={0.6} /></mesh>
    </group>
  )
})

/** 海：一大片带波纹的水面，水深随潮位变（y = 基准面 + 水深） */
function Sea({ y }: { y: number }) {
  const ripple = useRipple([220, 140], 0.012)
  return <mesh rotation-x={-Math.PI / 2} position={[0, y, -2000 - 21]} receiveShadow><planeGeometry args={[7000, 4000]} /><meshStandardMaterial color="#13707a" roughness={0.12} metalness={0.05} normalMap={ripple} normalScale={new THREE.Vector2(0.55, 0.55)} transparent opacity={0.94} envMapIntensity={0.7} /></mesh>
}

/** 记录屏平时显示的画面：坐标网格、刻度和标题（各课自己的画面盖在它前面） */
const IDLE = axes({
  w: SCREEN.w, h: SCREEN.h, x: [0, 24], y: [8, 112], font: 4.2, title: '摩天轮高度记录屏', fix: { oy: 0, sy: 1 },
  xt: Array.from({ length: 7 }, (_, k) => ({ v: k * 4, t: String(k * 4) })), yt: [10, 35, 60, 85, 110].map(v => ({ v, t: String(v) })),
  xName: 't / 分', yName: 'h / m（离地）', xGrid: 1, yGrid: 5, zeroY: 60,
})
/** 记录屏装在轨道上：要用时沿轨道开到大轮旁边，平时停在东边 OFF 米外，不挡大轮正面的视线 */
const OFF = 160
/** 记录屏现在离停靠位置还差多少（m）：各课画在屏上的东西用 OnScreen 跟着走 */
export const screenShift = { x: 0 }
function BigScreen({ on }: { on: boolean }) {
  const g = useRef<THREE.Group>(null)
  useFrame((_, dt) => { const r = g.current; if (!r) return; const goal = SCREEN.x + (on ? 0 : OFF); r.position.x += (goal - r.position.x) * Math.min(1, dt * 1.8); screenShift.x = r.position.x - SCREEN.x })
  const rails = useMemo(() => {
    const L = OFF + SCREEN.w + 30, cx = SCREEN.x + OFF / 2
    return { L, cx }
  }, [])
  return <group>
    {/* 轨道：混凝土轨道梁上两条钢轨 */}
    <mesh position={[rails.cx, 0.15, -2.4]} receiveShadow><boxGeometry args={[rails.L, 0.3, 5]} /><meshStandardMaterial color="#9d9a92" roughness={0.9} /></mesh>
    {[-3.9, -0.9].map(z => <mesh key={z} position={[rails.cx, 0.42, z]} castShadow><boxGeometry args={[rails.L, 0.24, 0.3]} /><Metal kind="steel" grain="brushed" /></mesh>)}
    <group ref={g} position={[SCREEN.x + (on ? 0 : OFF), 0, SCREEN.z]}>
      <Screen w={SCREEN.w} h={SCREEN.h} lift={SCREEN.lift} legs={5} />
      <group position={[-SCREEN.w / 2, SCREEN.lift, 0.01]}><Panel A={IDLE} /></group>
    </group>
  </group>
}

export function World({ want }: { want?: WorldWant }) {
  const big = want?.big ?? { angle: 0 }, small = want?.small ?? { angle: 0 }, h = want?.tide ?? 4, sy = DATUM + h, s = want?.ship ?? 0
  return (
    <group>
      <Land />
      <Sea y={sy} />
      <group position={HUB.big}><Wheel R={WHEELS.big.r} hub={WHEELS.big.hub} accent="#d6362c" center={HUB.big} {...big} /></group>
      <group position={HUB.small}><Wheel R={WHEELS.small.r} hub={WHEELS.small.hub} accent="#2f6fd0" center={HUB.small} {...small} /></group>
      <BigScreen on={!!want?.screen} />
      <TideStatic />
      <TideGauge h={h} />
      <group position={[SHIP0[0] + (SHIP1[0] - SHIP0[0]) * s, sy, SHIP0[1] + (SHIP1[1] - SHIP0[1]) * s]} rotation-y={-0.24}><Ship /></group>
      <Buoy at={[262, -232]} color="#c8352b" y={sy} /><Buoy at={[262, -272]} color="#2f8a4a" y={sy} /><Buoy at={[322, -222]} color="#c8352b" y={sy} /><Buoy at={[322, -262]} color="#2f8a4a" y={sy} />
    </group>
  )
}

/** 画在记录屏上的东西：跟着屏沿轨道走（屏开过来的路上也贴在屏面上） */
export function OnScreen({ children }: { children: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => { if (g.current) g.current.position.x = SCREEN_AT[0] + screenShift.x })
  return <group ref={g} position={[SCREEN_AT[0] + screenShift.x, SCREEN_AT[1], SCREEN_AT[2]]}>{children}</group>
}
