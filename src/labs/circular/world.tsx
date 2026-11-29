// 圆周运动实验室的大场景：一座赛车场。一条逆时针的闭合赛道：南边是主直道，北侧挨着维修区，南侧是主看台；东头是倾斜弯道，
// 弯道内场立着竖直环道；北直道上两座拱桥夹一段凹形路，桥下分别是铁路和进场道路；西头是两个水平弯道；内场西侧是圆形试车场。
// 整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。1 个单位 = 1 m，+x 朝东，+z 朝南。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LabStage, Painted, useConcrete, type Label } from '@/lab-kit'
import { Car } from './car'
import { BAL, BENCH_H, Balancer, Bench, ConeRig, ForceDemo, KartAxle } from './gear'
import { fuse, makeArmco, makeAsphalt, makeBallast, makeBlotch, makeChecker, makeFence, makeGlazing, makeGrass, makeGravel, makeKerb, makePanels, makeSign, rep, rng, type V3 } from './mats'
import { HUMP_AT, PAD, trainTilt } from './physics'
import { PIT, RAIL, RING, Stand, clampRails, makeTires, padParts, pitParts, railParts, ringGeo, trackGeo } from './site'
import { S, ribbon, trackAt } from './track'
import { TrainCar } from './train'
import { Trees } from './trees'

/** 各处器材的位置 */
export const P = {
  wheel: [-36, 0, -17] as V3, kart: [-27, BENCH_H, -17] as V3, demo: [0, BENCH_H, -17] as V3, cone: [27, BENCH_H, -17] as V3,
  pad: [-70, 0, -110] as V3, train: [RAIL.x, 0, RAIL.tiltZ] as V3, station: [RAIL.x, 0, -356] as V3,
}
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const at = (s: number, dy = 0.7) => { const p = trackAt(s); return v(p.x, p.y + dy, p.z) }
/** 赛道上几处起点（沿路长度）：水平弯道前 20 m、倾斜弯道前 30 m、第一座桥的半坡上、第一座桥顶 */
export const START = { flat: S.C1 - 20, bank: S.B0 - 30, hump: S.hump0 + HUMP_AT.crest1 / 2, dip: S.hump0 + HUMP_AT.crest1 }
/** 各课的机位：看向哪、要装进画面的宽和高、方位角和仰角；wide：用大范围的阳光阴影；lamp：器材上方的射灯照哪 */
export const SPOT = {
  wheel: { target: v(P.wheel[0] + 0.05, BAL.axle + 0.05, P.wheel[2]), span: [1.9, 1.5], view: [-0.5, 0.16], wide: false, lamp: [P.wheel[0], 0.9, P.wheel[2]] as V3 },
  kart: { target: v(P.kart[0] - 0.2, BENCH_H + 0.36, P.kart[2] + 0.1), span: [1.25, 0.8], view: [-0.42, 0.2], wide: false, lamp: P.kart },
  padIn: { target: v(P.pad[0] + PAD.inner - 1, 0.6, P.pad[2]), span: [10, 5.4], view: [2.3, 0.36], wide: false, lamp: null },
  padOut: { target: v(P.pad[0] + PAD.outer - 1, 0.6, P.pad[2]), span: [10, 5.4], view: [2.3, 0.36], wide: false, lamp: null },
  demo: { target: v(P.demo[0], BENCH_H + 0.22, P.demo[2]), span: [0.74, 0.44], view: [-0.36, 0.2], wide: false, lamp: P.demo },
  flat: { target: at(START.flat), span: [10.5, 5.6], view: [0.85, 0.36], wide: false, lamp: null },
  bank: { target: at(START.bank), span: [10.5, 5.8], view: [-2.05, 0.26], wide: false, lamp: null },
  hump: { target: at(START.hump, 1.6), span: [13, 7.2], view: [-0.3, 0.14], wide: false, lamp: null },
  dip: { target: at(START.dip, 1.6), span: [13, 7.2], view: [-0.3, 0.14], wide: false, lamp: null },
  ring: { target: v(RING.x - 1, RING.R + 1.2, RING.z), span: [38, 26], view: [-0.32, 0.12], wide: true, lamp: null },
  ringTop: { target: v(RING.x, 2 * RING.R - 2.6, RING.z), span: [15, 8.4], view: [-0.32, 0.12], wide: true, lamp: null },
  cone: { target: v(P.cone[0], BENCH_H + 0.53, P.cone[2]), span: [1.0, 0.6], view: [-0.4, 0.2], wide: false, lamp: P.cone },
  train: { target: v(RAIL.x, 2.0, RAIL.tiltZ + 14), span: [9.5, 6.2], view: [0.2, 0.12], wide: true, lamp: null },
  over: { target: v(138, 12, -104), span: [60, 27], view: [0.5, 0.2], wide: true, lamp: null },
} as const
export type SpotKey = keyof typeof SPOT
/** 哪些器材由这一课自己画（世界里就不再摆闲置的那一份） */
export type Rig = 'wheel' | 'kart' | 'demo' | 'cone' | 'train'
export type Road = 'dry' | 'wet' | 'ice'
/** disp：车从这一课的起点走出去多远（每帧更新）。镜头不动，整个世界朝反方向挪，车就留在画面中间 */
export interface Want { cur: Rig[]; wide: [number, number] | null; lamp: V3 | null; disp: THREE.Vector3 | null; road: Road; clamp: boolean }

/** 这一课的舞台：选一处机位；cur 是这一课自己画的器材 */
export function Place({ at: key, cur, labels, disp = null, road = 'dry', clamp = false, children = null }: { at: SpotKey; cur: Rig[]; labels: Label[]; disp?: THREE.Vector3 | null; road?: Road; clamp?: boolean; children?: ReactNode }) {
  const s = SPOT[key], k = cur.join()
  const want = useMemo<Want>(() => ({ cur, wide: s.wide ? [s.target.x, s.target.z] : null, lamp: s.lamp as V3 | null, disp, road, clamp }), [s, k, disp, road, clamp])   // eslint-disable-line react-hooks/exhaustive-deps
  return <LabStage<Want> labels={labels} target={s.target} span={s.span as unknown as [number, number]} view={s.view as unknown as [number, number]} sun={s.wide ? 0 : s.lamp ? 0.9 : 3.2} env={s.lamp ? 0.55 : 1.05} fog={key === 'over' ? [700, 3000] : [260, 1300]} world={want}>{children}</LabStage>
}

// ---------- 远景 ----------
function treeList() {
  const r = rng(77), out: [number, number, number][] = [], pts: [number, number][] = []
  for (let s = 0; s < S.total; s += 8) { const p = trackAt(s); pts.push([p.x, p.z]) }
  const free = (x: number, z: number) => {
    if (pts.some(([a, b]) => (x - a) ** 2 + (z - b) ** 2 < 24 * 24)) return false
    if (Math.hypot(x - P.pad[0], z - P.pad[2]) < 62) return false
    if (x > -78 && x < 92 && z > -44 && z < 36) return false                      // 维修区、主看台
    if (Math.abs(x - RAIL.x) < 24 && z < -180) return false                         // 铁路
    if (Math.abs(x + 25) < 8 && z < -150) return false                             // 进场道路
    if (Math.abs(x - RING.x) < 66 && Math.abs(z - RING.z) < 46) return false       // 环道
        if (Math.hypot(x + 120, z + 150) < 104 && x < -120 && z < -150) return false   // 水平弯道外的缓冲区和看台
    if (Math.hypot(x + 120, z + 50) < 92 && x < -120 && z > -50) return false
    return true
  }
  for (let i = 0; i < 5200 && out.length < 560; i++) {
    const x = -420 + r() * 900, z = -520 + r() * 640, h = 7 + r() * 5
    const inside = x > -160 && x < 210 && z > -190 && z < -8
    if (free(x, z) && (!inside || r() < 0.35)) out.push([x, z, h])
  }
  return out
}
/** 远山：几道起伏平缓的山脊，近的深、远的淡 */
function makeHills() {
  const gs: THREE.BufferGeometry[] = []
  const ridge = (from: [number, number], to: [number, number], H: number, depth: [number, number], ph: number, low: string, high: string) => {
    const N = 90, pos: number[] = [], col: number[] = [], idx: number[] = [], c0 = new THREE.Color(low), c1 = new THREE.Color(high)
    for (let i = 0; i <= N; i++) {
      const k = i / N, x = from[0] + (to[0] - from[0]) * k, z = from[1] + (to[1] - from[1]) * k
      const h = H * Math.max(0.2, 0.5 + 0.28 * Math.sin(i * 0.11 + ph) + 0.14 * Math.sin(i * 0.29 + ph * 2.3) + 0.08 * Math.sin(i * 0.67 + ph * 5.1))
      pos.push(x + depth[0], -4, z + depth[1], x, h, z, x - depth[0] * 0.5, -4, z - depth[1] * 0.5); col.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b, c0.r, c0.g, c0.b)
      if (i < N) for (let j = 0; j < 2; j++) { const a = i * 3 + j, b = a + 3; idx.push(a, b, a + 1, a + 1, b, b + 1) }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); gs.push(g.toNonIndexed())
  }
  ridge([-900, -760], [1000, -760], 80, [0, 170], 0.4, '#5d7a5a', '#7f9a78')
  ridge([-1000, -980], [1100, -980], 150, [0, 190], 2.1, '#7f97a0', '#a9bcc4')
  ridge([820, -900], [820, 620], 90, [-170, 0], 1.3, '#6b8672', '#8fa890')
  ridge([-780, -900], [-780, 620], 90, [170, 0], 3.3, '#6b8672', '#8fa890')
  ridge([-900, 560], [1000, 560], 80, [0, -170], 4.4, '#5d7a5a', '#7f9a78')
  return fuse(gs)
}

/** 器材上方的射灯：换到停车坪上的课时亮起来 */
function Key({ at: to }: { at: V3 | null }) {
  const light = useRef<THREE.SpotLight>(null), cur = useRef<V3>(to ? [...to] : [...P.demo])
  const aim = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, d) => {
    const l = light.current; if (!l) return
    const dt = Math.min(d, 1 / 30), k = 1 - Math.exp(-dt / 0.4)
    if (to) for (let i = 0; i < 3; i++) cur.current[i] += (to[i] - cur.current[i]) * k
    l.position.set(cur.current[0] - 1.2, cur.current[1] + 2.4, cur.current[2] + 2.2); aim.position.set(cur.current[0], cur.current[1], cur.current[2]); aim.updateMatrixWorld()
    l.intensity += ((to ? 24 : 0) - l.intensity) * (1 - Math.exp(-dt / 0.3))
  })
  return <>
    <primitive object={aim} />
    <spotLight ref={light} target={aim} angle={0.55} penumbra={0.85} intensity={0} distance={10} decay={1.5} color="#fff1dc" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.003}>
      <perspectiveCamera attach="shadow-camera" args={[62, 1, 0.8, 8]} />
    </spotLight>
  </>
}
/** 大范围的阳光：环道、铁路、全景这些大场面，舞台自带的阳光影子盖不全，换成这一盏 */
function BigSun({ at: c0 }: { at: [number, number] | null }) {
  const aim = useMemo(() => new THREE.Object3D(), [])
  const pos = useMemo<V3>(() => { const c = c0 ?? [0, 0]; aim.position.set(c[0], 0, c[1]); aim.updateMatrixWorld(); return [c[0] + 0.812 * 260, 0.334 * 260, c[1] + 0.478 * 260] }, [c0, aim])
  return <>
    <primitive object={aim} />
    <directionalLight castShadow={!!c0} target={aim} position={pos} intensity={c0 ? 3.2 : 0} color="#ffe0b8" shadow-mapSize={[4096, 4096]} shadow-bias={-0.0008} shadow-normalBias={0.08} shadow-radius={4}>
      <orthographicCamera attach="shadow-camera" args={[-240, 240, 190, -150, 1, 700]} />
    </directionalLight>
  </>
}

/** 路面状况：水平弯道洒了水、倾斜弯道结了冰，各盖一层反光的面，慢慢显出来 */
function Surface({ geo, on, color, rough }: { geo: THREE.BufferGeometry; on: boolean; color: string; rough: number }) {
  const m = useRef<THREE.MeshStandardMaterial>(null)
  useFrame((_, d) => { const k = m.current; if (!k) return; k.opacity += ((on ? 0.62 : 0) - k.opacity) * (1 - Math.exp(-Math.min(d, 1 / 30) / 0.35)); k.visible = k.opacity > 0.01 })
  return <mesh geometry={geo} receiveShadow><meshStandardMaterial ref={m} color={color} roughness={rough} metalness={0.2} transparent opacity={0} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} envMapIntensity={1.4} /></mesh>
}

const GARAGE_CARS: [number, string, string][] = [[1, '#2f6f9f', '12'], [4, '#e2b534', '31'], [7, '#3d8d6a', '5'], [10, '#f1efe6', '48']]

export function World({ cur = [], wide = null, lamp = null, disp = null, road = 'dry', clamp = false }: Partial<Want>) {
  const [, cn, cr] = useConcrete(30, 2), wallT = useConcrete(60, 1)
  const tex = useMemo(() => ({
    grass: rep(makeGrass(), 150, 150), shade: rep(makeBlotch(), 16, 16), asphalt: makeAsphalt(), pad: rep(makeAsphalt(true), 14, 14), kerb: makeKerb(), gravel: rep(makeGravel(), 5, 1), armco: makeArmco(), fence: makeFence(), tires: makeTires(), ballast: rep(makeBallast(), 2, 200),
    glazing: rep(makeGlazing(), 36, 1), panels: makePanels(), check: rep(makeChecker(), 1, 12), pit: makeSign(['维 修 区'], '#c8322b', '#fff4d6', 512, 96), ctrl: makeSign(['赛事控制'], '#27404f', '#eef3f6', 512, 128), road: rep(makeAsphalt(), 1, 14),
  }), [])
  const geo = useMemo(() => {
    const t = trackGeo()
    return { ...t, pit: pitParts(), ring: ringGeo(), rail: railParts(trainTilt()), pad: padParts(P.pad[0], P.pad[2]), hills: makeHills() }
  }, [])
  const over = useMemo(() => ({ wet: ribbonOver(S.C1 - 40, S.D1 + 30), ice: ribbonOver(S.B0 - 60, S.B0 + 130) }), [])
  const clampGeo = useMemo(() => clamp ? clampOnce() : null, [clamp])
  const trees = useMemo(treeList, [])
  const has = (k: Rig) => cur.includes(k)
  // 跟车：整个世界朝反方向挪。换课、重做时位置跳变，就缓一下再跟上
  const root = useRef<THREE.Group>(null), sh = useRef(new THREE.Vector3()), chase = useRef(false)
  useFrame((_, d) => {
    const g = root.current; if (!g) return
    const to = disp ?? ZERO, gap = sh.current.distanceTo(to)
    if (gap > 4) chase.current = true
    if (chase.current) { sh.current.lerp(to, 1 - Math.exp(-Math.min(d, 1 / 30) / 0.28)); if (gap < 0.05) chase.current = false } else sh.current.copy(to)
    g.position.set(-sh.current.x, -sh.current.y, -sh.current.z)
  })
  const pitCx = PIT.x0 + PIT.bay * PIT.bays / 2, tilt = trainTilt()
  return (
    <>
      <hemisphereLight args={['#dfe9f5', '#7f8c6a', lamp ? 0.5 : 0.32]} />
      <Key at={lamp} />
      <BigSun at={wide} />
      <group ref={root}>
        {/* 地面：草地 */}
        <mesh rotation-x={-Math.PI / 2} position={[20, -0.03, -100]} receiveShadow><planeGeometry args={[3000, 3000]} /><meshStandardMaterial map={tex.grass} roughness={1} /></mesh>
        <mesh rotation-x={-Math.PI / 2} position={[20, -0.02, -100]}><planeGeometry args={[3000, 3000]} /><meshBasicMaterial map={tex.shade} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-0.5} /></mesh>
        {/* 赛道：路面、边线、路肩、砂石区、轮胎墙、护栏 */}
        <mesh geometry={geo.asphalt} receiveShadow><meshStandardMaterial map={tex.asphalt} roughness={0.92} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-1} /></mesh>
        <mesh geometry={geo.lines}><meshStandardMaterial color="#ecebe4" roughness={0.7} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} /></mesh>
        <mesh geometry={geo.kerb} receiveShadow><meshStandardMaterial map={tex.kerb} roughness={0.75} side={THREE.DoubleSide} /></mesh>
        <mesh geometry={geo.gravel} receiveShadow><meshStandardMaterial map={tex.gravel} roughness={1} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-1} /></mesh>
        <mesh geometry={geo.tires} castShadow><meshStandardMaterial map={tex.tires} roughness={0.9} side={THREE.DoubleSide} /></mesh>
        <mesh geometry={geo.tireTop}><meshStandardMaterial color="#1c1d1f" roughness={0.9} side={THREE.DoubleSide} /></mesh>
        <mesh geometry={geo.armco} castShadow><meshStandardMaterial map={tex.armco} roughness={0.4} metalness={0.75} side={THREE.DoubleSide} /></mesh>
        <mesh geometry={geo.posts} castShadow><Painted rough={0.5} metal={0.6} /></mesh>
        <mesh geometry={geo.grid}><Painted rough={0.7} metal={0} /></mesh>
        <mesh rotation-x={-Math.PI / 2} position={[-12, 0.018, 0]}><planeGeometry args={[1, 12]} /><meshStandardMaterial map={tex.check} roughness={0.7} /></mesh>
        <Surface geo={over.wet} on={road === 'wet'} color="#1c2127" rough={0.12} />
        <Surface geo={over.ice} on={road === 'ice'} color="#dfeef5" rough={0.1} />
        {/* 倾斜弯道：护墙、防护网、内侧缓冲带 */}
        <mesh geometry={geo.wall} castShadow receiveShadow><meshStandardMaterial normalMap={wallT[1]} roughnessMap={wallT[2]} color="#cfccc2" side={THREE.DoubleSide} /></mesh>
        <mesh geometry={geo.fence}><meshStandardMaterial map={tex.fence} transparent alphaTest={0.3} side={THREE.DoubleSide} roughness={0.5} metalness={0.6} /></mesh>
        <mesh geometry={geo.fposts} castShadow><Painted rough={0.5} metal={0.6} /></mesh>
        <mesh geometry={geo.apron} receiveShadow><meshStandardMaterial color="#8d9093" roughness={0.9} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-1} /></mesh>
        {/* 立交：挡墙、桥台、拱肋 */}
        <mesh geometry={geo.bridge} castShadow receiveShadow><meshStandardMaterial map={tex.panels} normalMap={wallT[1]} roughnessMap={wallT[2]} color="#aaa79d" side={THREE.DoubleSide} /></mesh>
        <mesh geometry={geo.abut} castShadow receiveShadow><Painted rough={0.9} metal={0} /></mesh>
        {/* 维修区：维修通道、停车坪、大楼 */}
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, -10.6]} receiveShadow><planeGeometry args={[170, 5.6]} /><meshStandardMaterial map={tex.road} roughness={0.92} polygonOffset polygonOffsetFactor={-1} /></mesh>
        <mesh rotation-x={-Math.PI / 2} position={[pitCx, 0.012, -17.2]} receiveShadow><planeGeometry args={[150, 7.6]} /><meshStandardMaterial normalMap={cn} roughnessMap={cr} color="#8f8d86" polygonOffset polygonOffsetFactor={-1} /></mesh>
        <mesh geometry={geo.pit.B} castShadow receiveShadow><Painted rough={0.8} metal={0.05} /></mesh>
        <mesh geometry={geo.pit.M} castShadow><Painted rough={0.5} metal={0.5} /></mesh>
        <mesh geometry={geo.pit.lights}><meshStandardMaterial color="#fff6de" emissive="#fff1cf" emissiveIntensity={0.9} /></mesh>
        <mesh position={[pitCx, (PIT.h1 + PIT.h2) / 2 + 0.15, PIT.front + 0.45]}><planeGeometry args={[PIT.bay * PIT.bays, PIT.h2 - PIT.h1 - 0.3]} /><meshPhysicalMaterial map={tex.glazing} roughness={0.12} metalness={0.5} envMapIntensity={1.4} /></mesh>
        <mesh position={[pitCx, PIT.h2 + 1.3, PIT.front - 0.4]}><planeGeometry args={[9, 1.7]} /><meshStandardMaterial map={tex.pit} roughness={0.6} /></mesh>
        <mesh position={[PIT.x0 + PIT.bay * PIT.bays + 6.2, 14.6, PIT.front + 1.25]}><planeGeometry args={[12.6, 2.9]} /><meshPhysicalMaterial map={tex.glazing} map-repeat={[6, 1]} roughness={0.12} metalness={0.5} envMapIntensity={1.4} /></mesh>
        <mesh position={[PIT.x0 + PIT.bay * PIT.bays + 6.2, 11.9, PIT.front - 0.08]}><planeGeometry args={[6, 1.5]} /><meshStandardMaterial map={tex.ctrl} roughness={0.6} /></mesh>
        {[-1, 1].map(k => <pointLight key={k} position={[k * 30, 3.6, -27]} intensity={lamp ? 14 : 0} distance={60} decay={1.6} color="#fff1dc" />)}
        {GARAGE_CARS.map(([bay, color, no]) => <group key={bay} position={[PIT.x0 + (bay + 0.5) * PIT.bay - 1.2, 0, -26.5]} rotation-y={-Math.PI / 2}><Car color={color} no={no} /></group>)}
        {/* 发车格上的三辆车 */}
        {([[-18, -2.6, '#2f6f9f', '12'], [-26, 2.6, '#e2b534', '31'], [-34, -2.6, '#3d8d6a', '5']] as const).map(([x, z, c, n]) => <group key={x} position={[x - 2.4, 0, z]}><Car color={c} no={n} /></group>)}
        {/* 看台 */}
        <Stand len={150} rows={16} position={[0, 0, 28]} rotation={Math.PI} color="#2f6f9f" />
        <Stand len={54} rows={10} position={[-120 - 71, 0, -150 - 71]} rotation={Math.PI / 4} color="#e2b534" />
        {/* 圆形试车场 */}
        <mesh rotation-x={-Math.PI / 2} position={[P.pad[0], 0.01, P.pad[2]]} receiveShadow><circleGeometry args={[56, 96]} /><meshStandardMaterial map={tex.pad} roughness={0.93} polygonOffset polygonOffsetFactor={-1} /></mesh>
        {[PAD.inner - 2.2, PAD.inner + 2.2, PAD.outer - 2.2, PAD.outer + 2.2].map(r => <mesh key={r} rotation-x={-Math.PI / 2} position={[P.pad[0], 0.02, P.pad[2]]}><ringGeometry args={[r - 0.07, r + 0.07, 160]} /><meshStandardMaterial color="#ecebe4" roughness={0.7} polygonOffset polygonOffsetFactor={-2} /></mesh>)}
        <mesh geometry={geo.pad} castShadow><Painted rough={0.6} metal={0.2} /></mesh>
        {/* 竖直环道 */}
        <mesh geometry={geo.ring.plate} castShadow receiveShadow><meshStandardMaterial color="#5d6166" roughness={0.55} metalness={0.6} side={THREE.DoubleSide} /></mesh>
        <mesh geometry={geo.ring.frame} castShadow receiveShadow><Painted rough={0.45} metal={0.5} /></mesh>
        {clampGeo && <mesh geometry={clampGeo} castShadow><Painted rough={0.4} metal={0.5} /></mesh>}
        {/* 铁路：道砟、轨枕、钢轨（外轨垫高，整条线路向弯道内侧倾斜）、站台；进场道路 */}
        <group position={[RAIL.x, 0, 0]}>
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, (RAIL.z0 + RAIL.z1) / 2]} receiveShadow><planeGeometry args={[5.4, RAIL.z1 - RAIL.z0]} /><meshStandardMaterial map={tex.ballast} roughness={1} polygonOffset polygonOffsetFactor={-1} /></mesh>
          <group rotation-z={tilt}>
            <mesh position={[0, 0.19, (RAIL.z0 + RAIL.z1) / 2]} receiveShadow><boxGeometry args={[3.6, 0.36, RAIL.z1 - RAIL.z0]} /><meshStandardMaterial map={tex.ballast} roughness={1} /></mesh>
            <mesh geometry={geo.rail.sleepers} receiveShadow castShadow><Painted rough={0.9} metal={0} /></mesh>
            <mesh geometry={geo.rail.rails} castShadow><Painted rough={0.35} metal={0.9} /></mesh>
            {!has('train') && <group position={[0, 0.71, P.station[2]]}><TrainCar /></group>}
          </group>
          <mesh geometry={geo.rail.station} castShadow receiveShadow><Painted rough={0.8} metal={0.1} /></mesh>
        </group>
        <mesh rotation-x={-Math.PI / 2} position={[-25, 0.012, -255]} receiveShadow><planeGeometry args={[7, 170]} /><meshStandardMaterial map={tex.road} roughness={0.92} polygonOffset polygonOffsetFactor={-1} /></mesh>
        {/* 停车坪上闲置的器材：不在这一课里的，照样摆着 */}
        {!has('wheel') && <group position={P.wheel}><Balancer angle={0.6} spinning={false} screen="0.0" /></group>}
        <group position={[P.kart[0], 0, P.kart[2]]}><Bench w={1.6} />{!has('kart') && <group position={[0.2, BENCH_H, 0.3]}><KartAxle travel={0} /></group>}</group>
        <group position={[P.demo[0], 0, P.demo[2]]}><Bench w={1.5} />{!has('demo') && <group position={[0, BENCH_H, 0]}><ForceDemo tier={0} aL={0.5} aR={0.4} crank={0} gL={0} gR={0} leftFar={false} rightSteel={false} /></group>}</group>
        <group position={[P.cone[0], 0, P.cone[2]]}><Bench w={1.4} />{!has('cone') && <group position={[0, BENCH_H, 0]}><ConeRig theta={0} angle={0} /></group>}</group>
        {/* 远景：树、远山 */}
        <Trees list={trees} />
        <mesh geometry={geo.hills}><meshStandardMaterial vertexColors roughness={1} side={THREE.DoubleSide} /></mesh>
      </group>
    </>
  )
}
const ZERO = new THREE.Vector3()
/** 盖在一段路面上的薄层（湿、冰） */
function ribbonOver(s0: number, s1: number) { return ribbon(s0, s1, 6, -6, { lift: 0.02, step: 1.5 }) }
let clampCache: THREE.BufferGeometry | null = null
const clampOnce = () => (clampCache ??= clampRails())
