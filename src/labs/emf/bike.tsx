// 西头的举升架和架上的电动自行车（踏板式，后轮是轮毂电动机），后轮压在测功滚筒上；旁边一辆小推车上放着电压表、
// 保护开关，电动机出线上夹着电流钳表；车尾一块功率显示屏。第 6 课和拓展“起步时灯暗一下”都在这里。车头朝 −x。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, lathe } from '@/lab-kit'
import { Cable, Screen } from './fx'
import { PackBox, Post } from './gear'
import { LIFT } from './layout'
import { makeHazard, makeText, makeTread, rep } from './mats'
import type { V3 } from './physics'

/** 车上各处的位置（相对车的中心，车轮着地点所在的平面 y = 0） */
export const BIKE = { R: 0.21, front: -0.64, rear: 0.6, roll: 0.075, cart: [1.0, 0, -0.42] as V3 }
const paint = (c: string) => <meshPhysicalMaterial color={c} roughness={0.32} clearcoat={0.8} clearcoatRoughness={0.18} metalness={0.1} />
const rubber = <meshStandardMaterial color="#1a1b1d" roughness={0.85} />

/** 一只车轮：胎、轮辋、辐条；hub 为真时是粗大的轮毂电动机。see：电机外壳半透明，看得见里面的线圈；heat 0–1 */
function Wheel({ hub = false, see = false, heat = 0, spin }: { hub?: boolean; see?: boolean; heat?: number; spin?: React.RefObject<number> }) {
  const g = useRef<THREE.Group>(null)
  const tread = useMemo(() => rep(makeTread(), 1, 18), [])
  const rim = useMemo(() => lathe([[0.15, -0.032], [0.168, -0.034], [0.172, -0.026], [0.164, -0.02], [0.164, 0.02], [0.172, 0.026], [0.168, 0.034], [0.15, 0.032]], { segs: 64, closed: true }), [])
  const drum = useMemo(() => lathe([[0.04, -0.06], [0.1, -0.055], [0.118, -0.045], [0.12, -0.03], [0.12, 0.03], [0.118, 0.045], [0.1, 0.055], [0.04, 0.06]], { segs: 64, closed: true }), [])
  useFrame((_, dt) => { if (g.current && spin) g.current.rotation.y += (spin.current ?? 0) * Math.min(dt, 1 / 30) })
  const hot = new THREE.Color('#b87333').lerp(new THREE.Color('#ff4d1a'), heat)
  return <group rotation-x={Math.PI / 2}>
    <group ref={g}>
      {/* 轮胎 */}
      <mesh rotation-x={Math.PI / 2} castShadow><torusGeometry args={[BIKE.R - 0.032, 0.034, 20, 72]} /><meshStandardMaterial map={tread} color="#ffffff" roughness={0.88} /></mesh>
      <mesh geometry={rim} castShadow><Metal kind="aluminum" grain="turned" /></mesh>
      {hub ? <>
        <mesh geometry={drum} castShadow renderOrder={see ? 7 : 0}>{see ? <meshPhysicalMaterial color="#9aa2a8" metalness={0.6} roughness={0.3} transparent opacity={0.22} depthWrite={false} /> : <Metal kind="aluminum" grain="cast" />}</mesh>
        {/* 轮毂和轮辋之间的粗辐条 */}
        {Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 0.137, (i % 2 ? 1 : -1) * 0.012, Math.sin(a) * 0.137]} rotation-y={-a} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.0022, 0.0022, 0.04, 6]} /><Metal kind="stainless" /></mesh> })}
        {/* 端盖上的一圈螺栓 */}
        {[-1, 1].map(s => Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return <mesh key={`${s}${i}`} position={[Math.cos(a) * 0.085, s * 0.057, Math.sin(a) * 0.085]}><cylinderGeometry args={[0.005, 0.005, 0.006, 6]} /><Metal kind="stainless" /></mesh> }))}
        {see && <>
          {/* 定子：一圈绕着漆包线的铁芯齿 */}
          {Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 0.085, 0, Math.sin(a) * 0.085]} rotation-y={-a}><boxGeometry args={[0.03, 0.06, 0.012]} /><meshStandardMaterial color={hot} metalness={0.7} roughness={0.35} emissive="#ff3a10" emissiveIntensity={heat * 1.4} /></mesh> })}
          <mesh><cylinderGeometry args={[0.06, 0.06, 0.05, 32]} /><meshStandardMaterial color="#5d6468" metalness={0.6} roughness={0.5} /></mesh>
        </>}
      </> : <>
        {/* 前轮：铝合金五辐轮 */}
        {Array.from({ length: 5 }, (_, i) => { const a = i / 5 * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09]} rotation-y={-a}><boxGeometry args={[0.13, 0.024, 0.02]} /><Metal kind="aluminum" grain="cast" /></mesh> })}
        <mesh><cylinderGeometry args={[0.035, 0.035, 0.06, 32]} /><Metal kind="aluminum" grain="turned" /></mesh>
      </>}
    </group>
    <mesh><cylinderGeometry args={[0.008, 0.008, 0.16, 12]} /><Metal kind="steel" /></mesh>
  </group>
}

/**
 * 整个举升架：剪叉式举升台、台面上的车、后轮下的测功滚筒、车尾的功率显示屏、车旁的小推车。
 * speed：后轮每秒转多少弧度；see、heat：电机的透视和发热；screen：功率屏上的字；cart：小推车上电压表的读数；
 * trip：保护开关跳开了；lamp：车灯亮度 0–1；clamp：电流钳表上的读数
 */
export function BikeRig({ speed = 0, see = false, heat = 0, screen = [['— W', '#536059']], volts = '0.00', amps = '0.00', trip = false, lamp = 0, on = false, onMotor }: { speed?: number; see?: boolean; heat?: number; screen?: [string, string?][]; volts?: string; amps?: string; trip?: boolean; lamp?: number; on?: boolean; onMotor?: () => void }) {
  const spin = useRef(speed); spin.current = speed
  const shown = useRef(0)
  useFrame((_, dt) => { shown.current += (spin.current - shown.current) * (1 - Math.exp(-Math.min(dt, 1 / 30) / 0.6)) })
  const rolls = useRef<THREE.Group[]>([])
  useFrame((_, dt) => { for (const r of rolls.current) if (r) r.rotation.z += shown.current * BIKE.R / BIKE.roll * Math.min(dt, 1 / 30) })
  const hz = useMemo(() => rep(makeHazard(), 10, 1), [])
  const D = LIFT.deck, [cx, , cz] = BIKE.cart
  const wheelSpin = useMemo(() => ({ get current() { return shown.current } }), []) as React.RefObject<number>
  return <group position={[LIFT.x, 0, LIFT.z]}>
    {/* 剪叉式举升台：底架、两组剪叉臂、带花纹钢板的台面、黄黑边、引桥 */}
    <mesh position={[0, 0.03, 0]} castShadow receiveShadow><boxGeometry args={[2.0, 0.06, 0.62]} /><meshStandardMaterial color="#2f4a66" roughness={0.5} metalness={0.4} /></mesh>
    {[-0.24, 0.24].map(z => [-0.45, 0.45].map(x => <mesh key={`${x}${z}`} position={[x, D / 2, z]} rotation-z={x > 0 ? 0.36 : -0.36} castShadow><boxGeometry args={[1.0, 0.05, 0.03]} /><meshStandardMaterial color="#2f4a66" roughness={0.5} metalness={0.4} /></mesh>))}
    <mesh position={[0, D / 2, 0]}><cylinderGeometry args={[0.05, 0.05, 0.3, 20]} /><Metal kind="chrome" /></mesh>
    <RoundedBox args={[2.1, 0.05, 0.72]} radius={0.01} position={[0, D - 0.025, 0]} castShadow receiveShadow><meshStandardMaterial color="#8c9398" roughness={0.42} metalness={0.75} /></RoundedBox>
    <mesh position={[0, D - 0.025, 0.361]}><planeGeometry args={[2.1, 0.05]} /><meshStandardMaterial map={hz} roughness={0.6} /></mesh>
    <mesh position={[1.32, D / 2 - 0.02, 0]} rotation-z={0.42} castShadow receiveShadow><boxGeometry args={[0.62, 0.03, 0.6]} /><meshStandardMaterial color="#8c9398" roughness={0.45} metalness={0.7} /></mesh>
    {/* 前轮的夹轮器 */}
    <group position={[BIKE.front, D, 0]}>
      {[-1, 1].map(s => <mesh key={s} position={[s * 0.13, 0.08, 0]} rotation-z={s * 0.5} castShadow><boxGeometry args={[0.05, 0.2, 0.16]} /><meshStandardMaterial color="#c9302a" roughness={0.45} metalness={0.3} /></mesh>)}
    </group>
    {/* 测功滚筒：台面后部开口里两根钢滚筒，侧面一只制动器 */}
    <group position={[BIKE.rear, D, 0]}>
      <mesh position={[0, -0.03, 0]}><boxGeometry args={[0.42, 0.06, 0.36]} /><meshStandardMaterial color="#1d2124" roughness={0.7} /></mesh>
      {[-1, 1].map(s => <group key={s} position={[s * 0.1, BIKE.roll - 0.065, 0]} ref={(e: THREE.Group | null) => { if (e) rolls.current[(s + 1) / 2] = e }}>
        <mesh rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[BIKE.roll, BIKE.roll, 0.32, 40]} /><Metal kind="steel" grain="turned" /></mesh>
        <mesh position={[0, BIKE.roll * 0.6, 0]}><boxGeometry args={[0.006, 0.01, 0.322]} /><meshStandardMaterial color="#5a5f63" metalness={0.8} roughness={0.4} /></mesh>
      </group>)}
      <RoundedBox args={[0.26, 0.16, 0.12]} radius={0.01} position={[0, 0.02, -0.26]} castShadow><meshStandardMaterial color="#2f4a66" roughness={0.45} metalness={0.4} /></RoundedBox>
      <mesh position={[0, 0.06, -0.199]}><planeGeometry args={[0.18, 0.03]} /><meshBasicMaterial map={makeText(['测功滚筒'], { w: 256, h: 44, bg: '#2f4a66', fg: '#ffffff', size: 30, weight: 700 })} /></mesh>
    </group>
    {/* 车 */}
    <group position={[0, D, 0]}>
      <Scooter lamp={lamp} see={see} heat={heat} spin={wheelSpin} onMotor={onMotor} />
    </group>
    {/* 车尾的功率显示屏：立柱加一块屏 */}
    <group position={[1.3, 0, -0.62]} rotation-y={-0.45}>
      <mesh position={[0, 0.55, 0]} castShadow><cylinderGeometry args={[0.025, 0.025, 1.1, 16]} /><Metal kind="steel" grain="brushed" /></mesh>
      <mesh position={[0, 0.01, 0]}><cylinderGeometry args={[0.16, 0.18, 0.02, 32]} /><meshStandardMaterial color="#2a2e32" metalness={0.5} roughness={0.5} /></mesh>
      <RoundedBox args={[0.42, 0.26, 0.04]} radius={0.008} position={[0, 1.18, 0]} castShadow><meshStandardMaterial color="#1a1c1f" roughness={0.4} metalness={0.3} /></RoundedBox>
      <Screen lines={screen} w={0.38} h={0.22} size={46} bg="#06121a" position={[0, 1.18, 0.0205]} />
    </group>
    {/* 立柱上的仪表盒：电动机两端的电压表和保护开关 */}
    <group position={[cx, 0, cz]} rotation-y={-0.3}>
      <RoundedBox args={[0.3, 0.2, 0.12]} radius={0.01} position={[0, 0.95, 0.04]} castShadow><meshPhysicalMaterial color="#d6d9d8" roughness={0.45} clearcoat={0.3} /></RoundedBox>
      <Screen lines={[[volts, on ? '#7dffb0' : '#536059']]} w={0.15} h={0.05} size={104} position={[-0.055, 0.99, 0.101]} />
      <mesh position={[-0.055, 0.935, 0.101]}><planeGeometry args={[0.15, 0.022]} /><meshBasicMaterial map={makeText(['电动机两端 V'], { w: 384, h: 56, bg: '#d6d9d8', fg: '#2f3438', size: 36, weight: 700 })} /></mesh>
      {/* 保护开关：小空气开关，跳开时手柄落下 */}
      <mesh position={[0.09, 0.96, 0.101]}><boxGeometry args={[0.05, 0.11, 0.006]} /><meshStandardMaterial color="#f7f7f5" roughness={0.4} /></mesh>
      <mesh position={[0.09, 0.97 + (trip ? -0.016 : 0.016), 0.11]} castShadow><boxGeometry args={[0.022, 0.024, 0.016]} /><meshStandardMaterial color="#2a5d2a" roughness={0.4} /></mesh>
      <mesh position={[0.09, 1.02, 0.105]}><circleGeometry args={[0.006, 16]} /><meshBasicMaterial color={trip ? '#3a3a3a' : on ? '#ff3a2a' : '#5a2020'} toneMapped={false} /></mesh>
      <mesh position={[0.09, 0.892, 0.102]}><planeGeometry args={[0.07, 0.018]} /><meshBasicMaterial map={makeText([trip ? '跳开' : on ? '接通' : '断开'], { w: 192, h: 48, bg: '#d6d9d8', fg: trip ? '#c62828' : '#2f3438', size: 34, weight: 800 })} /></mesh>
      <mesh position={[0, 0.5, -0.02]} castShadow><cylinderGeometry args={[0.022, 0.022, 1.0, 16]} /><Metal kind="steel" grain="brushed" /></mesh>
      <mesh position={[0, 0.01, -0.02]}><cylinderGeometry args={[0.14, 0.16, 0.02, 32]} /><meshStandardMaterial color="#2a2e32" metalness={0.5} roughness={0.5} /></mesh>
    </group>
    {/* 仪表盒到电机的两根线 */}
    <Cable pts={[[cx - 0.06, 0.86, cz + 0.06], [cx - 0.12, 0.72, cz + 0.2], [BIKE.rear + 0.05, D + 0.12, -0.12], [BIKE.rear, D + BIKE.R - 0.02, -0.07]]} r={0.004} color="#c8302a" />
    <Cable pts={[[cx - 0.02, 0.86, cz + 0.06], [cx - 0.06, 0.72, cz + 0.22], [BIKE.rear + 0.09, D + 0.12, -0.1], [BIKE.rear + 0.03, D + BIKE.R - 0.02, -0.07]]} r={0.004} color="#1d1f22" />
    {/* 电机出线上夹着的电流钳表 */}
    <group position={[BIKE.rear - 0.1, D + BIKE.R + 0.07, 0.1]} rotation-z={0.3}>
      <RoundedBox args={[0.05, 0.12, 0.024]} radius={0.006} position={[0, 0.05, 0]} castShadow><meshStandardMaterial color="#e0b21c" roughness={0.45} /></RoundedBox>
      <mesh position={[0, 0.125, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[0.024, 0.008, 12, 32]} /><meshStandardMaterial color="#d32f2f" roughness={0.45} /></mesh>
      <Screen lines={[[amps, on ? '#7dffb0' : '#536059']]} w={0.038} h={0.02} size={110} position={[0, 0.055, 0.0125]} />
    </group>
  </group>
}

/** 侧面轮廓沿 z 挤出一块有厚度的曲面件，边上带圆角：pts 是侧面轮廓上的点（x, y），用平滑曲线连起来 */
function panel(pts: [number, number][], depth: number, bevel = 0.02) {
  const sh = new THREE.Shape(); sh.moveTo(...pts[0]); sh.splineThru(pts.slice(1).map(([x, y]) => new THREE.Vector2(x, y))); sh.closePath()
  const g = new THREE.ExtrudeGeometry(sh, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 4, curveSegments: 48 })
  g.translate(0, 0, -(depth - bevel * 2) / 2); g.computeVertexNormals(); return g
}
/** 一根弯管：过 pts 的平滑曲线 */
const pipe = (pts: V3[], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), 64, r, 16)

/** 踏板式电动自行车：弯管车架、曲面的前护板和车身、翻起的座垫露出座下的电池盒、带握把和刹车把的车把、大灯、两只车轮 */
function Scooter({ lamp, see, heat, spin, onMotor }: { lamp: number; see: boolean; heat: number; spin: React.RefObject<number>; onMotor?: () => void }) {
  const R = BIKE.R, F = BIKE.front
  const body = '#dfe5e8', trim = '#2b3136'
  const geo = useMemo(() => ({
    // 车架：车头管往下弯到踏板底下，再往后上翻到座下（两根并排）
    frame: pipe([[F + 0.16, 0.86, 0], [F + 0.22, 0.6, 0], [F + 0.3, 0.32, 0], [-0.1, 0.26, 0], [0.14, 0.28, 0], [0.3, 0.42, 0], [0.62, 0.5, 0]], 0.022),
    head: pipe([[F + 0.1, 0.72, 0], [F + 0.19, 1.0, 0]], 0.03),
    // 车把：中间略弯起
    bar: pipe([[F + 0.22, 1.0, -0.31], [F + 0.21, 1.02, -0.18], [F + 0.19, 1.04, 0], [F + 0.21, 1.02, 0.18], [F + 0.22, 1.0, 0.31]], 0.011),
    // 前护板：侧面看是一道弯弧，下接踏板，上接车头
    shield: panel([[F + 0.3, 0.3], [F + 0.25, 0.5], [F + 0.21, 0.72], [F + 0.18, 0.92], [F + 0.23, 0.93], [F + 0.29, 0.74], [F + 0.34, 0.52], [F + 0.4, 0.33]], 0.36, 0.022),
    cowl: panel([[F + 0.1, 0.84], [F + 0.08, 0.93], [F + 0.13, 1.0], [F + 0.22, 0.99], [F + 0.25, 0.9], [F + 0.2, 0.83]], 0.2, 0.03),
    floor: panel([[F + 0.32, 0.29], [0.12, 0.29], [0.16, 0.33], [F + 0.36, 0.34]], 0.3, 0.01),
    // 座下的车身：前面陡、后面圆圆地收成车尾
    rear: panel([[0.12, 0.3], [0.14, 0.48], [0.18, 0.64], [0.45, 0.67], [0.74, 0.65], [0.86, 0.56], [0.84, 0.44], [0.66, 0.36], [0.4, 0.31]], 0.3, 0.03),
    // 座垫：上面鼓起的软垫，底下一块底板
    seat: panel([[0, 0], [0.02, 0.05], [0.12, 0.08], [0.35, 0.085], [0.55, 0.07], [0.62, 0.03], [0.6, 0]], 0.27, 0.025),
    leverL: pipe([[0, 0, 0], [-0.03, -0.012, -0.04], [-0.045, -0.02, -0.1]], 0.0045), leverR: pipe([[0, 0, 0], [-0.03, -0.012, 0.04], [-0.045, -0.02, 0.1]], 0.0045),
    armL: pipe([[0.3, 0.36, -0.09], [0.45, 0.3, -0.1], [BIKE.rear, R, -0.085]], 0.016), armR: pipe([[0.3, 0.36, 0.09], [0.45, 0.3, 0.1], [BIKE.rear, R, 0.085]], 0.016),
    lens: lathe([[0, 0], [0.05, 0], [0.055, 0.008], [0.05, 0.02], [0, 0.026]], { segs: 40 }),
    bowl: lathe([[0, -0.05], [0.03, -0.045], [0.052, -0.02], [0.058, 0], [0.05, 0.002], [0, 0.002]], { segs: 40 }),
  }), [F, R])
  return <group>
    {/* 两只车轮 */}
    <group position={[F, R, 0]}><Wheel spin={{ current: 0 }} /></group>
    <group position={[BIKE.rear, R, 0]} onClick={onMotor ? e => { e.stopPropagation(); onMotor() } : undefined}><Wheel hub see={see} heat={heat} spin={spin} /></group>
    {/* 车架和车头管 */}
    {[-0.06, 0.06].map(z => <mesh key={z} geometry={geo.frame} position={[0, 0, z]} castShadow><meshStandardMaterial color="#3a3f44" roughness={0.45} metalness={0.6} /></mesh>)}
    <mesh geometry={geo.head} castShadow><meshStandardMaterial color="#3a3f44" roughness={0.45} metalness={0.6} /></mesh>
    {/* 前叉：两根镀铬管和上联板 */}
    {[-1, 1].map(s => <mesh key={s} position={[F + 0.05, R + 0.22, s * 0.055]} rotation-z={-0.28} castShadow><cylinderGeometry args={[0.016, 0.018, 0.5, 20]} /><Metal kind="chrome" /></mesh>)}
    <mesh position={[F + 0.12, 0.7, 0]} rotation-z={-0.28} castShadow><boxGeometry args={[0.04, 0.03, 0.15]} /><Metal kind="aluminum" grain="cast" /></mesh>
    <mesh position={[F, R, 0]} rotation-z={0.15} scale={[1, 1, 2.6]}><torusGeometry args={[R + 0.04, 0.022, 12, 40, Math.PI * 0.55]} />{paint(body)}</mesh>
    {/* 车把：弯管、两只带纹的握把、握把前的刹车把、中间的仪表 */}
    <mesh geometry={geo.bar} castShadow><Metal kind="steel" grain="brushed" /></mesh>
    {[-1, 1].map(s => <group key={s} position={[F + 0.222, 1.0, s * 0.27]} rotation-x={Math.PI / 2}>
      <mesh castShadow><cylinderGeometry args={[0.018, 0.018, 0.11, 20]} />{rubber}</mesh>
      {[-0.04, -0.02, 0, 0.02, 0.04].map(y => <mesh key={y} position={[0, y, 0]}><torusGeometry args={[0.018, 0.002, 6, 20]} />{rubber}</mesh>)}
      <mesh position={[0, s * 0.06, 0]}><cylinderGeometry args={[0.02, 0.02, 0.008, 20]} /><meshStandardMaterial color="#555b60" roughness={0.4} /></mesh>
    </group>)}
    {[-1, 1].map(s => <group key={s} position={[F + 0.2, 1.02, s * 0.2]}>
      <mesh castShadow><boxGeometry args={[0.03, 0.03, 0.04]} /><meshStandardMaterial color="#26292c" roughness={0.4} /></mesh>
      <mesh geometry={s < 0 ? geo.leverL : geo.leverR} castShadow><Metal kind="aluminum" grain="brushed" /></mesh>
    </group>)}
    <mesh geometry={geo.cowl} castShadow>{paint(trim)}</mesh>
    <mesh position={[F + 0.2, 1.0, 0]} rotation={[0, Math.PI / 2, -0.4]}><planeGeometry args={[0.12, 0.06]} /><meshStandardMaterial color="#0d1215" roughness={0.1} emissive="#1d4a5a" emissiveIntensity={0.4} /></mesh>
    {/* 大灯：灯碗和透镜，朝前 */}
    <group position={[F + 0.09, 0.9, 0]} rotation-z={Math.PI / 2 - 0.25}>
      <mesh geometry={geo.bowl} castShadow>{paint(body)}</mesh>
      <mesh geometry={geo.lens} position={[0, 0.001, 0]}><meshPhysicalMaterial color="#fff7e0" roughness={0.05} clearcoat={1} emissive="#fff1c4" emissiveIntensity={lamp * 3} toneMapped={lamp < 0.05} /></mesh>
    </group>
    {lamp > 0.02 && <spotLight position={[F + 0.04, 0.9, 0]} target-position={[F - 2, 0.2, 0]} angle={0.5} penumbra={0.6} intensity={lamp * 6} distance={4} color="#fff1c4" />}
    {/* 前护板、踏板 */}
    <mesh geometry={geo.shield} castShadow>{paint(body)}</mesh>
    <mesh geometry={geo.floor} castShadow receiveShadow>{paint(trim)}</mesh>
    <mesh position={[-0.13, 0.346, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.46, 0.24]} /><meshStandardMaterial color="#1b1d20" roughness={0.95} /></mesh>
    {/* 座下的车身，电池盒的顶露出来 */}
    <mesh geometry={geo.rear} castShadow>{paint(body)}</mesh>
    <mesh position={[0.45, 0.671, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.5, 0.22]} /><meshStandardMaterial color="#121417" roughness={0.9} /></mesh>
    <group position={[0.45, 0.5, 0]} scale={[0.8, 0.9, 0.75]}><PackBox /></group>
    {/* 翻起来的座垫：前端是铰链 */}
    <group position={[0.17, 0.68, 0]} rotation-z={0.55}>
      <mesh geometry={geo.seat} castShadow><meshStandardMaterial color="#1e2023" roughness={0.7} /></mesh>
      <mesh position={[0.3, -0.004, 0]}><boxGeometry args={[0.52, 0.008, 0.22]} /><meshStandardMaterial color="#45494e" roughness={0.6} /></mesh>
    </group>
    {/* 后平叉（铸铝弯臂）、后挡泥板、尾灯 */}
    {[-1, 1].map(s => <mesh key={s} geometry={s < 0 ? geo.armL : geo.armR} castShadow><Metal kind="aluminum" grain="cast" /></mesh>)}
    <mesh position={[BIKE.rear, R, 0]} rotation-z={0.5} scale={[1, 1, 2.4]}><torusGeometry args={[R + 0.035, 0.02, 10, 40, Math.PI * 0.5]} />{paint(trim)}</mesh>
    <mesh position={[0.855, 0.52, 0]} rotation-z={-0.5} castShadow><capsuleGeometry args={[0.02, 0.12, 6, 16]} /><meshStandardMaterial color="#b3261e" roughness={0.2} emissive="#ff2a1a" emissiveIntensity={lamp * 0.8} /></mesh>
    {/* 电机出线 */}
    <Cable pts={[[BIKE.rear, R, 0.06], [BIKE.rear - 0.05, R + 0.1, 0.1], [BIKE.rear - 0.12, R + 0.2, 0.1], [0.5, 0.4, 0.12]]} r={0.006} color="#1d1f22" />
    <group position={[BIKE.rear - 0.02, R + 0.03, 0.08]}><Post color="#c8302a" h={0.012} r={0.004} /></group>
  </group>
}
