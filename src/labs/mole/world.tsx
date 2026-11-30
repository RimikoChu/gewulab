// 物质的量和溶液配制实验室的大场景：一座大输液药厂的配液车间（洁净区）。
// 所有房间沿一条线自西向东排开，朝镜头一侧的隔断全部拿掉：称量间（第 2 课）→ 气体站（第 3 课）→ 车间化验室（第 4、5、6 课和第 7 课前半）
// → 配液间（第 7 课后半）→ 灌装包装间（第 1 课、拓展）。随堂检测看车间全景。
// 场景里一律按米建模，整个世界放在一个放大 M 倍的组里；标签、机位的坐标用 W() 换成画面单位。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { LabStage, Metal, Painted, mergeParts, type Label, type Part } from '@/lab-kit'
import { ceilTex, epoxyTex, makeSign, panelTex } from './mats'
import { GasStation, LabBench, PackLine, TankRoom, WeighRoom, type PackState, type TankState } from './plant'

export { M, W, TOP, HALL, ROOMS, ST, BENCH_Z, type V3 } from './layout'
import { M, W, TOP, HALL, ROOMS, ST, BENCH_Z, type V3 } from './layout'

type Spot = { target: THREE.Vector3; span: [number, number]; view: [number, number] }
const spot = (x: number, y: number, z: number, w: number, h: number, view: [number, number]): Spot => ({ target: new THREE.Vector3(...W(x, y, z)), span: [w * M, h * M], view })
/** 各课的机位：每一处远近和角度都不一样，主角放在画面中间 */
export const SPOT = {
  l1: spot(ST.packer.x - 0.95, 1.05, ST.packer.z, 2.5, 1.25, [-0.42, 0.2]),
  l1z: spot(ST.table.x + 0.07, TOP + 0.085, ST.table.z, 0.52, 0.26, [0.1, 0.26]),
  l2: spot(ST.weigh.x + 0.08, TOP + 0.08, ST.weigh.z + 0.02, 0.6, 0.26, [-0.06, 0.12]),
  l3: spot(ST.gas.x + 0.06, TOP + 0.36, ST.gas.z, 1.2, 1.12, [-0.1, 0.14]),
  l3low: spot(ST.gas.x + 0.18, TOP + 0.11, ST.gas.z + 0.3, 0.62, 0.36, [-0.05, 0.3]),
  l4: spot(ST.rack.x + 0.04, TOP + 0.22, BENCH_Z, 0.9, 0.52, [0.05, 0.26]),
  l5: spot(ST.prep.x - 0.02, TOP + 0.1, BENCH_Z + 0.02, 0.62, 0.32, [-0.18, 0.3]),
  l5neck: spot(ST.prep.x + 0.13, TOP + 0.138, BENCH_Z, 0.12, 0.075, [0.0, 0.0]),
  l6: spot(ST.test.x - 0.03, TOP + 0.11, BENCH_Z, 0.55, 0.27, [0.0, 0.12]),
  l7: spot(ST.prep.x + 1.15, TOP + 0.12, BENCH_Z, 0.54, 0.3, [0.2, 0.34]),
  l7tank: spot((ST.conc.x + ST.dil.x) / 2 + 0.2, 1.2, -1.7, 5.0, 2.6, [0.08, 0.16]),
  x: spot(ST.table.x - 0.03, TOP + 0.11, ST.table.z, 0.6, 0.3, [-0.16, 0.16]),
  q: spot(36.0, 1.5, -1.9, 8, 2.8, [-0.5, 0.06]),
}
export type SpotKey = keyof typeof SPOT

/** 每一课交给世界的要求：工作灯跟到哪；配液间的罐液位、装箱机的进度等由各课自己画 */
export interface Want { at: V3; wide: boolean; tank?: TankState; pack?: PackState }

/** 这一课的舞台：选一处机位。场景是室内，用摄影棚式的环境光，工作灯跟着这一课 */
export function Place({ at, labels, tank, pack, children = null }: { at: SpotKey; labels: Label[]; tank?: TankState; pack?: PackState; children?: ReactNode }) {
  const v = SPOT[at]
  const want: Want = { at: v.target.toArray() as V3, wide: v.span[0] > 3 * M, tank, pack }
  return <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} sun={1.5} env={0.42} studio sky={false} backdrop="#1b2024" fog={[260, 900]} bloom={0.35} world={want}>
    <group scale={M}>{children}</group>
  </LabStage>
}

/** 工作灯：跟着当前这一课从前上方打下来，主体亮、背景暗 */
function Key({ at, wide }: Want) {
  const light = useRef<THREE.SpotLight>(null), cur = useRef(new THREE.Vector3(...at))
  const aim = useMemo(() => new THREE.Object3D(), []), goal = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, d) => {
    const l = light.current; if (!l) return
    const dt = Math.min(d, 1 / 30)
    cur.current.lerp(goal.set(...at), 1 - Math.exp(-dt / 0.45))
    const c = cur.current
    l.position.set(c.x - 1.2 * M, HALL.h * M - 0.3 * M, c.z + 3.2 * M); aim.position.copy(c); aim.updateMatrixWorld()
    const want = wide ? 300 : 190
    l.intensity += (want - l.intensity) * (1 - Math.exp(-dt / 0.3))
    l.angle = wide ? 0.8 : 0.42
  })
  return <>
    <primitive object={aim} />
    <spotLight ref={light} target={aim} angle={0.42} penumbra={0.85} intensity={0} distance={90} decay={1.5} color="#fff6ea" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.02} />
  </>
}

/** 一块板，贴图按它在世界里的位置铺（k 是贴图一格多少米） */
export function slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k = 1) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) / k : p.getX(i) / k, Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) / k : p.getY(i) / k)
  return g
}

/** 车间的壳：地坪、后墙（彩钢板，带观察窗，窗后是亮着的走廊）、吊顶和灯盘、房间之间的隔断（只到前沿，前面敞开） */
function Shell() {
  const H = HALL
  const tex = useMemo(() => {
    const floor = epoxyTex().clone(); floor.repeat.set(1, 1); floor.needsUpdate = true
    return { floor, panel: panelTex(), ceil: ceilTex(), signs: ROOMS.map(r => makeSign([r.name], '#1d5c56', '#ffffff', 512, 128)) }
  }, [])
  const geo = useMemo(() => {
    const parts: Part[] = []
    // 隔断：彩钢板墙，中间一扇观察窗，靠前一道门洞；墙脚圆弧踢脚用一条浅灰的条
    for (const r of ROOMS.slice(1)) {
      const x = r.x0
      parts.push({ p: [x, H.h / 2, H.back + 0.9], s: [0.1, H.h, 1.8], c: '#eef0ef' })            // 靠后墙的一段
      parts.push({ p: [x, 0.45, H.back + 2.6], s: [0.1, 0.9, 1.6], c: '#eef0ef' })               // 窗下墙
      parts.push({ p: [x, H.h - 0.55, H.back + 2.6], s: [0.1, 1.1, 1.6], c: '#eef0ef' })         // 窗上墙
      parts.push({ p: [x, H.h - 0.35, H.back + 3.75], s: [0.1, 0.7, 0.7], c: '#eef0ef' })        // 门头
      parts.push({ p: [x, H.h / 2, H.back + 4.15], s: [0.1, H.h, 0.1], c: '#c9cdce' })           // 门边立柱（截断处）
      for (const z of [H.back + 1.8, H.back + 3.4]) parts.push({ p: [x, 1.4, z], s: [0.14, 1.0, 0.05], c: '#c9cdce' })
      for (const y of [0.9, 1.9]) parts.push({ p: [x, y, H.back + 2.6], s: [0.14, 0.05, 1.6], c: '#c9cdce' })
    }
    // 后墙上的窗框、踢脚、墙角铝条；吊顶下的风口
    parts.push({ p: [(H.x0 + H.x1) / 2, 0.06, H.back + 0.04], s: [H.x1 - H.x0, 0.12, 0.08], c: '#c4c8c9' })
    parts.push({ p: [(H.x0 + H.x1) / 2, H.h - 0.03, H.back + 0.04], s: [H.x1 - H.x0, 0.06, 0.08], c: '#c4c8c9' })
    for (const x of WINDOWS) { parts.push({ p: [x, 1.25, H.back + 0.04], s: [1.7, 0.06, 0.1], c: '#c4c8c9' }, { p: [x, 2.35, H.back + 0.04], s: [1.7, 0.06, 0.1], c: '#c4c8c9' }); for (const s of [-1, 1]) parts.push({ p: [x + s * 0.83, 1.8, H.back + 0.04], s: [0.06, 1.16, 0.1], c: '#c4c8c9' }) }
    return {
      parts: mergeParts(parts),
      back: slab(H.x0, H.x1, 0, H.h, H.back - 0.1, H.back, 1.2),
      ends: mergeGeometries([slab(H.x0 - 0.1, H.x0, 0, H.h, H.back, H.front + 2, 1.2), slab(H.x1, H.x1 + 0.1, 0, H.h, H.back, H.front + 2, 1.2)]),
      floor: slab(H.x0 - 20, H.x1 + 20, -0.05, 0, H.back, H.front + 30, 4),
      ceil: slab(H.x0, H.x1, H.h, H.h + 0.08, H.back, H.front + 0.6, 0.6),
    }
  }, [H])
  // 吊顶上的灯盘：每间两排
  const lamps = useMemo(() => { const out: V3[] = []; for (let x = 1.5; x < H.x1; x += 3) for (const z of [-2.2, -0.4]) out.push([x, H.h - 0.005, z]); return out }, [H])
  return <group>
    <mesh geometry={geo.floor} receiveShadow><meshPhysicalMaterial map={tex.floor} roughness={0.32} clearcoat={0.5} clearcoatRoughness={0.25} color="#b9bebe" /></mesh>
    {/* 地面上的黄色通道线 */}
    {[0.25, 0.95].map(z => <mesh key={z} rotation-x={-Math.PI / 2} position={[(H.x0 + H.x1) / 2, 0.002, z]}><planeGeometry args={[H.x1 - H.x0, 0.06]} /><meshStandardMaterial color="#d9b42a" roughness={0.6} /></mesh>)}
    <mesh geometry={geo.back} receiveShadow><meshStandardMaterial map={tex.panel} color="#a9adae" roughness={0.6} /></mesh>
    <mesh geometry={geo.ends} receiveShadow><meshStandardMaterial map={tex.panel} color="#a9adae" roughness={0.6} /></mesh>
    <mesh geometry={geo.ceil}><meshStandardMaterial map={tex.ceil} color="#8f9393" roughness={0.8} /></mesh>
    {lamps.map((p, i) => <mesh key={i} position={p} rotation-x={Math.PI / 2}><planeGeometry args={[1.2, 0.3]} /><meshBasicMaterial color="#fffaf0" toneMapped={false} /></mesh>)}
    <mesh geometry={geo.parts} castShadow receiveShadow><Painted rough={0.5} metal={0.05} /></mesh>
    {/* 隔断上的观察窗玻璃 */}
    {ROOMS.slice(1).map(r => <mesh key={r.x0} position={[r.x0, 1.4, H.back + 2.6]} rotation-y={Math.PI / 2} renderOrder={8}><planeGeometry args={[1.6, 1.0]} /><meshPhysicalMaterial color="#b9d0d6" transparent opacity={0.16} roughness={0.05} envMapIntensity={2} depthWrite={false} side={THREE.DoubleSide} /></mesh>)}
    {/* 后墙的观察窗：玻璃后面是亮着的洁净走廊 */}
    {WINDOWS.map(x => <group key={x}>
      <mesh position={[x, 1.8, H.back - 0.6]}><planeGeometry args={[1.7, 1.2]} /><meshBasicMaterial color="#c9d6d8" toneMapped={false} /></mesh>
      <mesh position={[x, 1.8, H.back + 0.02]} renderOrder={8}><planeGeometry args={[1.6, 1.1]} /><meshPhysicalMaterial color="#9fb8be" transparent opacity={0.28} roughness={0.04} envMapIntensity={2.4} depthWrite={false} /></mesh>
    </group>)}
    {/* 房间名牌：挂在后墙高处 */}
    {ROOMS.map((r, i) => <mesh key={r.name} position={[(r.x0 + r.x1) / 2, H.h - 0.38, H.back + 0.03]}><planeGeometry args={[1.2, 0.3]} /><meshStandardMaterial map={tex.signs[i]} roughness={0.6} /></mesh>)}
    {/* 回风口：墙脚一排百叶 */}
    {ROOMS.map(r => <mesh key={r.x0} position={[r.x1 - 0.7, 0.35, H.back + 0.02]}><planeGeometry args={[0.5, 0.3]} /><meshStandardMaterial color="#cfd3d4" roughness={0.5} metalness={0.3} /></mesh>)}
    {/* 前沿：车间外的走廊地面和一道不锈钢护栏的立柱，提示这里是剖开的 */}
    <mesh position={[(H.x0 + H.x1) / 2, 0.06, H.front + 0.02]}><boxGeometry args={[H.x1 - H.x0, 0.12, 0.04]} /><Metal kind="stainless" grain="brushed" /></mesh>
  </group>
}
/** 后墙观察窗的位置（x）：避开各课主体的正后方 */
const WINDOWS = [1.2, 8.0, 17.6, 21.6, 34.6, 38.2]

export function World({ at = SPOT.l1.target.toArray() as V3, wide = false, tank, pack }: Partial<Want>) {
  return (
    <group>
      <hemisphereLight args={['#eef2f4', '#6a6a66', 0.26]} />
      <Key at={at} wide={wide} />
      <group scale={M}>
        <Shell />
        <WeighRoom />
        <GasStation />
        <LabBench />
        <TankRoom s={tank} />
        <PackLine s={pack} />
      </group>
    </group>
  )
}
