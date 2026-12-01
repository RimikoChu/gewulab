// 光伏：一块组件（玻璃面板下一格格电池片、铝边框、白色背板、接线盒），户外测试台（能转的支架、总辐射表、板背温度探头、
// 折叠小桌上的光伏测试仪），园区里成排的固定支架阵列（每张支架两行竖放的组件、钢立柱、斜梁），逆变器和箱式变压器，园区里的路，
// 以及第 4 课天上的太阳。阵列用实例化，几百张支架只画两次。
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Led, Metal, Painted, mergeParts, type Part } from '@/lab-kit'
import { BENCH, PARK } from './layout'
import { box, cyl, rng, type V3 } from './kit'
import { asphaltTex, cellTex, parkCellTex, rep } from './mats'
import { SEASON, LAT, solarNoon, LON, type Season } from './physics'

/** 场景里太阳的方向（和舞台的阳光、天空图里的太阳一致） */
export const SUN_DIR = new THREE.Vector3(0.812, 0.334, 0.478).normalize()
/** 太阳的方位角（从 +z 往 +x 量）和高度角 */
export const SUN_AZ = Math.atan2(SUN_DIR.x, SUN_DIR.z), SUN_EL = Math.asin(SUN_DIR.y)

// ---------- 一块组件 ----------
const MW = 1.0, MH = 2.0, FR = 0.035
/** 一块组件：局部坐标里长边沿 y、短边沿 x，正面朝 +z，中心在原点 */
export function Module({ glow = 0, dull = 0 }: { glow?: number; dull?: number }) {
  const map = useMemo(() => cellTex(), [])
  return <group>
    {/* 玻璃面板和下面的电池片：清漆层模拟钢化玻璃的反光 */}
    <mesh position-z={0.012} castShadow receiveShadow>
      <boxGeometry args={[MW - FR * 2 + 0.004, MH - FR * 2 + 0.004, 0.006]} />
      <meshPhysicalMaterial attach="material-4" map={map} color={new THREE.Color('#ffffff').lerp(new THREE.Color('#7a7f86'), dull)} roughness={0.32} metalness={0.25} clearcoat={0.5} clearcoatRoughness={0.12} envMapIntensity={0.55} />
      <meshStandardMaterial attach="material-0" color="#d8dadc" /><meshStandardMaterial attach="material-1" color="#d8dadc" /><meshStandardMaterial attach="material-2" color="#d8dadc" /><meshStandardMaterial attach="material-3" color="#d8dadc" />
      <meshStandardMaterial attach="material-5" color="#f2f2ee" roughness={0.6} />
    </mesh>
    {/* 阳光照在板面上的一层金光：光照越强越亮 */}
    {glow > 0.01 && <mesh position-z={0.017}><planeGeometry args={[MW - FR * 2, MH - FR * 2]} /><meshBasicMaterial color="#ffd98a" transparent opacity={0.13 * glow} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} /></mesh>}
    {/* 铝边框：四根带台阶的型材 */}
    {([[0, MH / 2 - FR / 2, MW, FR], [0, -MH / 2 + FR / 2, MW, FR], [MW / 2 - FR / 2, 0, FR, MH - FR * 2], [-MW / 2 + FR / 2, 0, FR, MH - FR * 2]] as const).map(([x, y, w, h], i) => (
      <group key={i}>
        <mesh position={[x, y, 0.005]} castShadow><boxGeometry args={[w, h, 0.03]} /><Metal kind="aluminum" grain="brushed" rough={0.42} /></mesh>
        <mesh position={[x, y, 0.022]}><boxGeometry args={[w - (w > h ? 0.01 : 0), h - (h > w ? 0.01 : 0), 0.006]} /><Metal kind="aluminum" rough={0.3} /></mesh>
      </group>
    ))}
    {/* 背面：白色背板、黑色接线盒和两根引线 */}
    <mesh position-z={-0.004} rotation-y={Math.PI}><planeGeometry args={[MW - FR * 2, MH - FR * 2]} /><meshStandardMaterial color="#f3f3ef" roughness={0.7} /></mesh>
    <mesh position={[0, MH / 2 - 0.22, -0.022]} castShadow><boxGeometry args={[0.16, 0.12, 0.03]} /><meshStandardMaterial color="#1b1c1e" roughness={0.5} /></mesh>
  </group>
}

// ---------- 户外测试台 ----------
/** 测试台各处的位置（相对台子中心，y 从地面量起） */
export const TB = { pivot: 1.05, tilt: Math.PI / 2 - SUN_EL, table: [1.15, 0, 0.55] as V3, meter: [1.15, 0.79, 0.55] as V3 }
/** 组件中心在世界里的位置（随支架转动） */
export function moduleCenter(yaw: number): THREE.Vector3 {
  const o = new THREE.Object3D(); o.position.set(BENCH.x, TB.pivot, BENCH.z); o.rotation.y = yaw; o.updateMatrixWorld()
  return new THREE.Vector3(0, 0.08, 0).applyMatrix4(o.matrixWorld)
}
/** 组件的法线（朝外）在世界里的方向 */
export function moduleNormal(yaw: number) { return new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(TB.tilt - Math.PI / 2, 0, 0)).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw) }

/** 户外测试台：yaw 是支架绕竖轴转到的角度（0 朝南）。光照、温度等读数由这一课另外画 */
export function TestBench({ yaw, glow = 0, dull = 0, onPanel }: { yaw: number; glow?: number; dull?: number; onPanel?: (e: { stopPropagation: () => void }) => void }) {
  const base = useMemo(() => {
    const P: Part[] = []
    // 十字底座和调平脚
    P.push(box(0, 0.06, 0, 1.3, 0.06, 0.08, '#9aa0a5'), box(0, 0.06, 0, 0.08, 0.06, 1.3, '#9aa0a5'))
    for (const [x, z] of [[0.62, 0], [-0.62, 0], [0, 0.62], [0, -0.62]]) P.push(cyl(x, 0, z, 0.04, 0.06, '#2b2d30'), cyl(x, 0.035, z, 0.012, 0.06, '#8a9095'))
    // 回转支承下的立柱
    P.push(cyl(0, 0.12, 0, 0.06, 0.72, '#aeb3b7'), cyl(0, 0.84, 0, 0.11, 0.05, '#7b8187'))
    return mergeParts(P)
  }, [])
  const table = useMemo(() => {
    const P: Part[] = [], [x, , z] = TB.table
    P.push(box(x, 0.72, z, 0.62, 0.03, 0.44, '#c8ccd0'))
    for (const [dx, dz] of [[0.27, 0.18], [-0.27, 0.18], [0.27, -0.18], [-0.27, -0.18]]) P.push(cyl(x + dx, 0, z + dz, 0.014, 0.72, '#9ea4a9'))
    P.push(box(x, 0.2, z, 0.56, 0.02, 0.02, '#9ea4a9'))
    return mergeParts(P)
  }, [])
  return <group position={[BENCH.x, 0, BENCH.z]}>
    <mesh geometry={base} castShadow receiveShadow><Painted rough={0.45} metal={0.6} /></mesh>
    <mesh geometry={table} castShadow receiveShadow><Painted rough={0.5} metal={0.5} /></mesh>
    {/* 会转的上半截：转台、两只耳板、托着组件的斜框 */}
    <group position-y={TB.pivot} rotation-y={yaw}>
      <mesh position-y={-0.15} castShadow><cylinderGeometry args={[0.13, 0.13, 0.06, 32]} /><Metal kind="aluminum" grain="turned" /></mesh>
      {[-0.38, 0.38].map(x => <mesh key={x} position={[x, -0.06, 0]} castShadow><boxGeometry args={[0.02, 0.2, 0.12]} /><Metal kind="steel" grain="brushed" /></mesh>)}
      <mesh position-y={-0.12}><boxGeometry args={[0.8, 0.04, 0.06]} /><Metal kind="steel" grain="brushed" /></mesh>
      <group rotation-x={TB.tilt - Math.PI / 2} position-y={0.08}>
        <group onClick={onPanel}><Module glow={glow} dull={dull} /></group>
        {/* 背后的两根斜撑梁 */}
        {[-0.3, 0.3].map(x => <mesh key={x} position={[x, 0, -0.05]} castShadow><boxGeometry args={[0.04, 1.6, 0.05]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
        {/* 总辐射表：伸在组件上沿的小臂上，和板面同一平面 */}
        <group position={[0.36, MH / 2 + 0.11, 0]}>
          <mesh position={[0, -0.06, -0.01]}><boxGeometry args={[0.03, 0.12, 0.02]} /><Metal kind="aluminum" /></mesh>
          <group rotation-x={Math.PI / 2}>
            <mesh castShadow><cylinderGeometry args={[0.075, 0.08, 0.05, 40]} /><meshStandardMaterial color="#f0f0ec" roughness={0.35} /></mesh>
            <mesh position-y={0.026}><cylinderGeometry args={[0.1, 0.1, 0.004, 40]} /><meshStandardMaterial color="#e6e6e2" roughness={0.3} /></mesh>
            <mesh position-y={0.03}><cylinderGeometry args={[0.022, 0.022, 0.003, 24]} /><meshStandardMaterial color="#0b0b0c" roughness={0.9} /></mesh>
            <mesh position-y={0.028}><sphereGeometry args={[0.032, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color="#ffffff" transmission={1} thickness={0.004} roughness={0.02} ior={1.5} transparent opacity={0.5} envMapIntensity={1.6} /></mesh>
          </group>
        </group>
      </group>
    </group>
  </group>
}

/** 光伏测试仪：橙色的手提箱，盖子掀开，里面一块屏显示电压、电流、功率 */
export function Tester({ u, i, p }: { u: string; i: string; p: string }) {
  const [x, y, z] = TB.meter
  return <group position={[BENCH.x + x, y, BENCH.z + z]} rotation-y={-0.5}>
    <mesh position-y={0.05} castShadow><boxGeometry args={[0.36, 0.1, 0.26]} /><meshStandardMaterial color="#e2781e" roughness={0.45} /></mesh>
    <mesh position={[0, 0.101, 0]}><boxGeometry args={[0.33, 0.004, 0.23]} /><meshStandardMaterial color="#1f2124" roughness={0.6} /></mesh>
    <group position={[0, 0.1, -0.13]} rotation-x={-0.35}>
      <mesh position={[0, 0.12, 0]} castShadow><boxGeometry args={[0.36, 0.24, 0.03]} /><meshStandardMaterial color="#e2781e" roughness={0.45} /></mesh>
      <Led text={u} w={0.15} h={0.056} position={[-0.075, 0.18, 0.017]} />
      <Led text={i} w={0.15} h={0.056} position={[0.085, 0.18, 0.017]} />
      <Led text={p} w={0.31} h={0.08} position={[0, 0.08, 0.017]} />
    </group>
    {[-0.12, 0.12].map(k => <mesh key={k} position={[k, 0.12, 0.13]} rotation-z={Math.PI / 2}><torusGeometry args={[0.02, 0.006, 8, 16, Math.PI]} /><meshStandardMaterial color="#222" /></mesh>)}
  </group>
}

// ---------- 园区的阵列 ----------
/** 一张支架：两行竖放的组件，长 L，朝南倾斜 tilt。局部原点在支架中心的地面上 */
const TL = 24, TD = 4.0, TILT = 0.63, LOW = 0.6
const PITCH = 9.5
/** 支架在园区里的位置：按行排，每行一段段，留出检修道和逆变器的空位 */
function tablePositions() {
  const out: { x: number; z: number; block: number }[] = []
  for (let z = PARK.z0 + 6, row = 0; z < PARK.z1 - 4; z += PITCH, row++) {
    for (let x = PARK.x0 + 14, k = 0; x + TL / 2 < PARK.x1 - 6; x += TL + 2, k++) {
      if (k % 6 === 5) continue          // 每六张留一个口子：南北向的检修道
      out.push({ x, z, block: Math.floor(k / 6) + Math.floor(row / 8) * 10 })
    }
  }
  return out
}
export const TABLES = tablePositions()

/** 园区：hour ≥ 0 时按那一刻的光照让板面泛金光；curtail 是变灰（弃光）的比例 */
export function SolarPark({ curtail = 0, hour = -1, season = 'summer', cloud = 0, dim = 0 }: { curtail?: number; hour?: number; season?: Season; cloud?: number; dim?: number }) {
  const panels = useRef<THREE.InstancedMesh>(null), frames = useRef<THREE.InstancedMesh>(null)
  const n = TABLES.length
  const panelGeo = useMemo(() => { const g = new THREE.PlaneGeometry(TL, TD); g.rotateX(-Math.PI / 2 + TILT); g.translate(0, LOW + Math.sin(TILT) * TD / 2 + 0.06, 0); return g }, [])
  const frameGeo = useMemo(() => {
    const P: Part[] = [], hz = Math.cos(TILT) * TD / 2
    for (let x = -TL / 2 + 1; x <= TL / 2 - 1; x += 3.6) {
      P.push(box(x, 0, hz - 0.3, 0.1, LOW, 0.1, '#9aa1a6'), box(x, 0, -hz + 0.3, 0.1, LOW + Math.sin(TILT) * TD - 0.5, 0.1, '#9aa1a6'))
      P.push({ p: [x, LOW + Math.sin(TILT) * TD / 2, 0], s: [0.08, 0.12, TD + 0.1], c: '#8f969b', r: [TILT, 0, 0] })
    }
    for (const k of [-0.32, 0.32]) P.push({ p: [0, LOW + Math.sin(TILT) * TD * (0.5 + k) - 0.08, -k * Math.cos(TILT) * TD], s: [TL, 0.08, 0.06], c: '#8f969b' })
    return mergeParts(P)
  }, [])
  const map = useMemo(() => rep(parkCellTex(), TL, 2), [])
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), c = new THREE.Color()
    const r = rng(5)
    TABLES.forEach((t, i) => {
      m.makeTranslation(t.x, 0, t.z); panels.current?.setMatrixAt(i, m); frames.current?.setMatrixAt(i, m)
      const grey = r() < curtail
      panels.current?.setColorAt(i, grey ? c.set('#8a8d90') : c.set('#ffffff'))
    })
    for (const im of [panels.current, frames.current]) if (im) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere() }
  }, [curtail])
  const glow = hour < 0 ? 0 : sunGlow(hour, season) * (1 - 0.8 * dim)
  const roads = useMemo(() => rep(asphaltTex(), 1, 1), [])
  const equip = useMemo(() => {
    const P: Part[] = []
    for (let x = PARK.x0 + 14 + 5 * (TL + 2) + TL / 2 - 10, k = 0; x < PARK.x1; x += 6 * (TL + 2), k++) for (let z = PARK.z0 + 40; z < PARK.z1; z += PITCH * 8) {
      P.push(box(x + 13, 0, z, 2.6, 2.3, 2.2, '#4f7d5a'), box(x + 13, 2.3, z, 2.8, 0.15, 2.4, '#3f6a4a'), box(x + 13, 0, z + 2.4, 1.0, 0.9, 0.5, '#9aa0a4'))
    }
    return mergeParts(P)
  }, [])
  return <group>
    <instancedMesh ref={panels} args={[panelGeo, undefined, n]} castShadow receiveShadow>
      <meshStandardMaterial map={map} roughness={0.55} metalness={0.1} envMapIntensity={0.4} emissive="#ffc640" emissiveIntensity={glow * 0.12} />
    </instancedMesh>
    <instancedMesh ref={frames} args={[frameGeo, undefined, n]} castShadow><Painted rough={0.45} metal={0.6} /></instancedMesh>
    <mesh geometry={equip} castShadow receiveShadow><Painted rough={0.55} metal={0.3} /></mesh>
    {/* 园区外围的路：南边一条（测试台在路旁），东边一条通往集控中心 */}
    <mesh rotation-x={-Math.PI / 2} position={[(PARK.x0 + 300) / 2, 0.04, BENCH.z - 8]} receiveShadow><planeGeometry args={[PARK.x1 - PARK.x0 + 460, 7]} /><meshStandardMaterial map={roads} color="#8a8986" roughness={0.9} polygonOffset polygonOffsetFactor={-2} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[PARK.x1 + 20, 0.04, 150]} receiveShadow><planeGeometry args={[7, 330]} /><meshStandardMaterial map={roads} color="#8a8986" roughness={0.9} polygonOffset polygonOffsetFactor={-2} /></mesh>
    {cloud > 0.01 && <CloudShadows k={cloud} />}
  </group>
}
/** 那一刻园区板面亮不亮（0–1），按光照的钟形曲线 */
export function sunGlow(hour: number, season: Season) {
  const L = SEASON[season].L, r = solarNoon(LON) - L / 2
  if (hour <= r || hour >= r + L) return 0
  return SEASON[season].peak / 1000 * Math.sin(Math.PI * (hour - r) / L) ** 2
}

/** 云影：几片柔边的暗斑在园区上慢慢飘 */
function CloudShadows({ k }: { k: number }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!
    const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(0.55, 'rgba(0,0,0,0.75)'); q.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = q; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); return t
  }, [])
  const ref = useRef<THREE.Group>(null)
  const blobs = useMemo(() => { const r = rng(17); return Array.from({ length: 9 }, () => ({ x: PARK.x0 + r() * 700, z: PARK.z0 - 60 + r() * 420, s: 90 + r() * 120, e: 0.6 + r() * 0.5 })) }, [])
  useFrame((_, dt) => { const g = ref.current; if (!g) return; g.children.forEach((m, i) => { m.position.x += Math.min(dt, 0.05) * (14 + i * 1.5); if (m.position.x > PARK.x1 + 160) m.position.x = PARK.x0 - 160 }) })
  return <group ref={ref}>{blobs.map((b, i) => <mesh key={i} rotation-x={-Math.PI / 2} position={[b.x, 4.5, b.z]} scale={[b.s, b.s * b.e, 1]} renderOrder={3}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} color="#000000" transparent opacity={0.42 * k} depthWrite={false} /></mesh>)}</group>
}

/** 第 4 课天上的太阳：按北京时间、季节算出高度角和方位角，放在园区上方一个缩小的天球上（高度角压低一些，示意） */
export function sunPos(hour: number, season: Season): THREE.Vector3 {
  const dec = (season === 'summer' ? 23.44 : -23.44) * Math.PI / 180, lat = LAT * Math.PI / 180
  const H = (hour - solarNoon(LON)) * 15 * Math.PI / 180
  const alt = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H))
  // 方位角从正南量，往西为正
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat))
  const a = alt * 0.38, R = 440
  return new THREE.Vector3((PARK.x0 + PARK.x1) / 2 - R * Math.cos(a) * Math.sin(az) * 1.0, R * Math.sin(a) + 40, (PARK.z0 + PARK.z1) / 2 - 120 + 0.35 * R * Math.cos(a) * Math.cos(az))
}
export function SunDisc({ hour, season }: { hour: number; season: Season }) {
  const p = sunPos(hour, season)
  if (p.y < 20) return null
  return <group position={p}>
    <mesh><sphereGeometry args={[16, 24, 16]} /><meshBasicMaterial color="#fff2c4" toneMapped={false} /></mesh>
    <mesh><sphereGeometry args={[30, 24, 16]} /><meshBasicMaterial color="#ffd27a" transparent opacity={0.25} toneMapped={false} depthWrite={false} /></mesh>
  </group>
}
