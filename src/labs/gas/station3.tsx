// 设备检验间的器材：检验台上一只透明水浴缸，缸里立着一只竖直的校验气缸（玻璃筒、金属底座和导向环），
// 活塞是带密封圈的金属盘，活塞杆顶上的托盘叠着四块铸铁配重；缸前立一把钢尺，右边一块压强表；水浴里有加热管和温度计。
// 墙上一块挂满待校验压力表的板子。只画样子：活塞高度、水温、要不要画力的箭头，都由这一课传进来。
import { RoundedBox } from '@react-three/drei'
import type { ThreeEvent } from '@react-three/fiber'
import { ForceArrow, Metal, disc, shell } from '@/lab-kit'
import { BAY, COL, HALL, TOP } from './layout'
import { L3 } from './physics'
import { Bolts, Dial, Hose, glass, once, paint, plastic, rubber } from './gear'
import { benchTex, rulerTex } from './mats'

/** 气缸在场景里的位置：底板上表面（活塞高度从这里量起）、内半径、筒高 */
export const BENCH = { x: BAY.bench.x, z: -8.2, base: TOP + 0.03, r: Math.sqrt(L3.S / Math.PI), tall: 0.46 }
/** 水浴缸的大小和水面 */
const BATH = { w: 0.4, d: 0.3, h: 0.52, water: 0.44 }
/** 力的箭头每 1 N 画多长 */
export const KF = 0.00024

const G = once(() => ({
  tube: shell([[BENCH.r + 0.005, 0], [BENCH.r + 0.005, BENCH.tall]], 0.005, { segs: 64 }),
  base: disc(0.09, 0.03, { chamfer: 0.004 }), ring: disc(0.078, 0.02, { hole: BENCH.r + 0.006, chamfer: 0.003 }),
  piston: disc(BENCH.r - 0.0008, 0.022, { chamfer: 0.003 }), tray: disc(0.06, 0.012, { chamfer: 0.002 }),
  weight: disc(0.09, 0.026, { hole: 0.008, chamfer: 0.004 }),
}))

/** 检验台：环氧树脂台面、钢架、右边一组抽屉 */
export function LabTable({ w = 1.6, d = 0.8, drawers = true }: { w?: number; d?: number; drawers?: boolean }) {
  return <group>
    <RoundedBox args={[w, 0.03, d]} radius={0.008} smoothness={2} position-y={TOP - 0.015} castShadow receiveShadow><meshPhysicalMaterial map={benchTex()} map-repeat={[w * 3, d * 3]} roughness={0.5} clearcoat={0.3} /></RoundedBox>
    {[-1, 1].flatMap(a => [-1, 1].map(b => <mesh key={`${a}${b}`} position={[a * (w / 2 - 0.05), (TOP - 0.03) / 2, b * (d / 2 - 0.05)]} castShadow><boxGeometry args={[0.04, TOP - 0.03, 0.04]} /><Metal kind="steel" grain="brushed" rough={0.45} /></mesh>))}
    {[-1, 1].map(b => <mesh key={b} position={[0, 0.12, b * (d / 2 - 0.05)]}><boxGeometry args={[w - 0.1, 0.03, 0.03]} /><Metal kind="steel" grain="brushed" rough={0.45} /></mesh>)}
    {drawers && <group position={[w / 2 - 0.3, TOP - 0.3, 0.02]}>
      <mesh castShadow receiveShadow><boxGeometry args={[0.5, 0.52, d - 0.12]} />{paint('#d9dcd8', 0.5)}</mesh>
      {[0.16, 0, -0.16].map(y => <group key={y} position={[0, y, (d - 0.12) / 2 + 0.002]}><mesh><planeGeometry args={[0.46, 0.14]} />{paint('#e7e9e6', 0.45)}</mesh><mesh position={[0, 0.03, 0.008]}><boxGeometry args={[0.12, 0.014, 0.014]} /><Metal kind="aluminum" grain="brushed" /></mesh></group>)}
    </group>}
  </group>
}

/** 一块挂满压力表的校验板 */
function GaugeBoard() {
  return <group>
    <mesh castShadow><boxGeometry args={[1.5, 0.8, 0.03]} />{paint('#2b3d4e', 0.6)}</mesh>
    {[0, 1, 2, 3, 4, 5, 6, 7].map(i => <group key={i} position={[-0.54 + (i % 4) * 0.36, i < 4 ? 0.17 : -0.19, 0.03]}><Dial value={[1.2, 0, 3.1, 0.6, 2.4, 1.8, 0, 4.2][i]} max={i % 2 ? 6 : 4} major={1} unit="MPa" r={0.11} stem={false} /></group>)}
  </group>
}

/**
 * 校验台和气缸。h：活塞底面的高度（m）；t：水温（℃）；heat：加热管在加热；arrows：画活塞上的三根力的箭头；p：压强（×10⁵ Pa，表盘读数）；
 * onPiston：点了活塞
 */
export function Bench({ h = L3.h27, t = 27, heat = false, arrows = false, p = 1.2, onPiston }: { h?: number; t?: number; heat?: boolean; arrows?: boolean; p?: number; onPiston?: () => void }) {
  const g = G(), b = BENCH, y0 = TOP + 0.012
  const W = L3.m * 10, F0 = 1e5 * L3.S, Fg = (1e5 + W / L3.S) * L3.S
  const click = onPiston ? { onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onPiston() }, onPointerOver: () => { document.body.style.cursor = 'pointer' }, onPointerOut: () => { document.body.style.cursor = '' } } : {}
  const topY = b.base + h + 0.022, trayY = topY + 0.16
  return <group>
    <group position={[b.x, 0, b.z]}><LabTable /></group>
    <group position={[b.x, 0, b.z]}>
      {/* 水浴缸：厚玻璃，四角是铝包角，水有颜色和水面 */}
      <mesh position={[0, y0 + BATH.h / 2, 0]} renderOrder={4}><boxGeometry args={[BATH.w, BATH.h, BATH.d]} />{glass(0.1)}</mesh>
      {[-1, 1].flatMap(a => [-1, 1].map(c => <mesh key={`${a}${c}`} position={[a * BATH.w / 2, y0 + BATH.h / 2, c * BATH.d / 2]}><boxGeometry args={[0.014, BATH.h, 0.014]} /><Metal kind="aluminum" grain="brushed" /></mesh>))}
      <mesh position={[0, y0 + 0.006, 0]} receiveShadow><boxGeometry args={[BATH.w, 0.012, BATH.d]} />{plastic('#1d2327', 0.6)}</mesh>
      <mesh position={[0, y0 + 0.012 + (BATH.water - 0.012) / 2, 0]} renderOrder={2}><boxGeometry args={[BATH.w - 0.01, BATH.water - 0.012, BATH.d - 0.01]} /><meshPhysicalMaterial color={heat ? '#7fbfd0' : '#6db6cc'} transparent opacity={0.24} roughness={0.1} depthWrite={false} /></mesh>
      <mesh position={[0, y0 + BATH.water, 0]} rotation-x={-Math.PI / 2} renderOrder={3}><planeGeometry args={[BATH.w - 0.01, BATH.d - 0.01]} /><meshPhysicalMaterial color="#4b9fb8" transparent opacity={0.4} roughness={0.08} clearcoat={1} depthWrite={false} /></mesh>
      {/* 加热管：盘在缸底后侧 */}
      {[-0.1, -0.11].map((z, i) => <mesh key={i} position={[0, y0 + 0.03 + i * 0.016, z]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.006, 0.006, BATH.w - 0.06, 12]} /><meshStandardMaterial color="#9a5a3a" metalness={0.8} roughness={0.35} emissive="#ff4a1a" emissiveIntensity={heat ? 1.4 : 0} /></mesh>)}
      {/* 温度计：玻璃管里一根红色液柱 */}
      <group position={[0.14, y0 + 0.08, -0.08]}>
        <mesh position-y={0.24}><cylinderGeometry args={[0.006, 0.006, 0.48, 12]} />{glass(0.3)}</mesh>
        <mesh position-y={0.005}><sphereGeometry args={[0.008, 12, 10]} /><meshStandardMaterial color="#d23a2f" roughness={0.3} /></mesh>
        <mesh position-y={0.01 + (0.08 + (t - 20) * 0.004) / 2}><cylinderGeometry args={[0.0025, 0.0025, 0.08 + (t - 20) * 0.004, 8]} /><meshStandardMaterial color="#d23a2f" roughness={0.3} /></mesh>
      </group>
    </group>
    <group position={[b.x, 0, b.z]}>
      {/* 气缸：金属底座、玻璃筒、上端的导向环和一圈螺栓 */}
      <mesh geometry={g.base} position-y={y0} castShadow><Metal kind="stainless" grain="turned" /></mesh>
      <group position-y={y0 + 0.03}><Bolts n={6} R={0.075} size={0.01} h={0.006} /></group>
      <mesh geometry={g.tube} position-y={b.base} renderOrder={5}>{glass(0.18)}</mesh>
      <mesh geometry={g.ring} position-y={b.base + b.tall} castShadow><Metal kind="stainless" grain="turned" /></mesh>
      {/* 筒里的气：从底板到活塞，略带白 */}
      <mesh position-y={b.base + h / 2} renderOrder={4}><cylinderGeometry args={[b.r - 0.001, b.r - 0.001, h, 40]} /><meshStandardMaterial color="#f4fbff" transparent opacity={0.18} emissive="#d6f0ff" emissiveIntensity={0.2} depthWrite={false} /></mesh>
      {/* 活塞、密封圈、活塞杆、托盘和配重 */}
      <group position-y={b.base + h} {...click}>
        <mesh geometry={g.piston} castShadow><Metal kind="aluminum" grain="turned" /></mesh>
        {[0.006, 0.016].map(o => <mesh key={o} position-y={o} rotation-x={Math.PI / 2}><torusGeometry args={[b.r - 0.002, 0.0028, 8, 48]} />{rubber()}</mesh>)}
        <mesh position-y={0.1}><cylinderGeometry args={[0.008, 0.008, 0.16, 16]} /><Metal kind="chrome" /></mesh>
        <mesh geometry={g.tray} position-y={0.16} castShadow><Metal kind="stainless" grain="turned" /></mesh>
        {[0, 1, 2, 3].map(i => <mesh key={i} geometry={g.weight} position-y={0.172 + i * 0.027} castShadow><meshStandardMaterial color="#2a2c2e" roughness={0.55} metalness={0.6} /></mesh>)}
        <mesh position-y={0.172 + 4 * 0.027 + 0.008}><cylinderGeometry args={[0.012, 0.012, 0.016, 6]} /><Metal kind="brass" grain="turned" /></mesh>
      </group>
      {/* 接压强表的细管：从底座引出，翻过缸沿 */}
      <Hose pts={[[0.07, y0 + 0.02, 0.02], [0.17, y0 + 0.03, 0.05], [0.19, y0 + BATH.h + 0.05, 0.06], [0.27, y0 + BATH.h + 0.06, 0.06], [0.3, y0 + 0.22, 0.04]]} r={0.0035} color="#c9ced2" />
      <group position={[0.3, y0, 0.04]}>
        <mesh position-y={0.11}><cylinderGeometry args={[0.008, 0.008, 0.22, 10]} /><Metal kind="steel" /></mesh>
        <mesh position-y={0.006}><cylinderGeometry args={[0.05, 0.055, 0.012, 24]} /><Metal kind="iron" grain="cast" /></mesh>
        <group position={[0, 0.27, 0.01]}><Dial value={p} max={2} major={0.5} unit="×10⁵ Pa" r={0.06} /></group>
      </group>
      {/* 立式钢尺：0 对准气缸底板，正对镜头 */}
      <group position={[-0.105, 0, BATH.d / 2 + 0.03]}>
        <mesh position-y={y0 + 0.006}><boxGeometry args={[0.06, 0.012, 0.05]} /><Metal kind="iron" grain="cast" /></mesh>
        <mesh position-y={b.base + 0.24}><boxGeometry args={[0.03, 0.54, 0.003]} /><Metal kind="stainless" grain="brushed" /></mesh>
        <mesh position={[0, b.base + 0.25, 0.0016]}><planeGeometry args={[0.028, 0.51]} /><meshStandardMaterial map={rulerTex(50)} roughness={0.4} metalness={0.3} /></mesh>
        {/* 读数的指针：一根细红线，从活塞的高度指到尺上 */}
        <mesh position={[0.045, b.base + h, -0.04]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.0012, 0.0012, 0.1, 6]} /><meshBasicMaterial color="#ff5a4a" toneMapped={false} /></mesh>
      </group>
      {/* 活塞上的三根力：向下的大气压力和重力，向上的气体压力 */}
      {arrows && <>
        <ForceArrow tip={[-0.03, b.base + h + 0.03, 0.06]} dir={[0, -1, 0]} len={F0 * KF} color={COL.p} thick={0.12} />
        <ForceArrow tip={[0.03, b.base + h + 0.03, 0.06]} dir={[0, -1, 0]} len={W * KF} color={COL.W} thick={0.12} />
        <ForceArrow tip={[0, b.base + h - 0.004, 0.06]} dir={[0, 1, 0]} len={Fg * KF} color={COL.V} thick={0.12} />
      </>}
    </group>
    <group position={[b.x + 1.3, 1.9, HALL.z0 + 0.03]}><GaugeBoard /></group>
  </group>
}
