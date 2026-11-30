// 化学反应与热能实验室的大场景：山谷里的一座液氢液氧火箭发动机试车站。
// 自西向东：燃料化验室（一层平房，朝镜头剖开；北墙一条长化验台，东墙一块大屏）、推进剂贮罐区、试车台和导流槽；
// 测控间在试车台正南、站内道路对面。整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBox } from '@react-three/drei'
import { LabStage, Metal, Painted, mergeParts, useConcrete, type Label, type Part } from '@/lab-kit'
import { BENCH, BUNKER, BZ, HALL, ROAD_Z, SAMPLE, SCREEN3, ST, STAND, TOP } from './layout'
import { benchTex, buildingTex, hillTex, makeBoard, makeSign, rep, rng, tileTex, wallTileTex, woodTex } from './mats'
import { Site, slab } from './site'

export { ST } from './layout'

const spot = (x: number, y: number, z: number, w: number, h: number, view: [number, number], kind: Kind, fog: [number, number] = [260, 1800], bloom = 0.45) => ({ target: new THREE.Vector3(x, y, z), span: [w, h] as [number, number], view, kind, fog, bloom })
type Kind = 'lab' | 'out' | 'bunker'
/** 各课的机位：每一处的远近和角度都不一样 */
export const SPOT = {
  l1: spot(ST.l1 + 0.1, TOP + 0.82, BZ + 0.7, 2.1, 1.35, [-0.1, 0.14], 'lab'),
  l2: spot(STAND.x + 7, STAND.exit + 9.6, STAND.z + 8, 27, 15, [-0.06, -0.05], 'out'),
  l3: spot(SCREEN3.x, SCREEN3.y + 4.4, SCREEN3.z, 23, 15.5, [0.0, -0.08], 'bunker'),
  l4: spot(ST.l4 + 0.05, TOP + 0.74, BZ + 0.4, 1.9, 1.62, [0.2, 0.1], 'lab'),
  l5: spot(ST.screen.x - 0.5, ST.screen.y - 2.4, ST.screen.z, 22, 16, [-1.25, 0.04], 'lab'),
  l6: spot(SAMPLE.x - 0.4, TOP + 1.45, SAMPLE.z + 0.2, 6.6, 3.6, [0.32, 0.2], 'out'),
  l6far: spot(8, 34, -52, 210, 92, [0.12, 0.16], 'out'),
  l7: spot(326, 52, -58, 150, 84, [0.5, 0.1], 'out', [500, 2600], 1.1),
  x1: spot(14, 36, -60, 190, 84, [-0.22, 0.1], 'out'),
  x2: spot(ST.nook.x, TOP * 0.88 + 0.75, ST.nook.z + 0.2, 2.6, 1.6, [0.28, 0.22], 'lab'),
  q: spot(110, 26, -30, 460, 160, [0.3, 0.24], 'out', [1100, 3600]),
}
export type SpotKey = keyof typeof SPOT

/** 每一课交给世界的要求：室内工作灯跟到哪、在哪一类地方 */
export interface Want { x: number; kind: Kind }

/** 这一课的舞台：选一处机位。化验室和测控间是室内，换成摄影棚式的环境光；室外是傍晚的斜阳 */
export function Place({ at, labels, children = null }: { at: SpotKey; labels: Label[]; children?: ReactNode }) {
  const v = SPOT[at]
  const want = useMemo<Want>(() => ({ x: v.target.x, kind: v.kind }), [v])
  const indoor = v.kind !== 'out'
  return <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} sun={indoor ? 1.0 : 2.4} env={indoor ? 0.6 : 0.85} studio={indoor} fog={v.fog} bloom={v.bloom} world={want}>{children}</LabStage>
}

// ---------- 燃料化验室 ----------
const PILLARS = [-256, -226, -196, -166]
function hallParts() {
  const P: Part[] = [], H = HALL, B = BENCH
  for (const x of PILLARS) P.push({ p: [x, H.h / 2, H.z0 + 0.7], s: [1.4, H.h, 1.4], c: '#e4e4df' }, { p: [x, 0.5, H.z0 + 0.7], s: [1.5, 1, 1.5], c: '#5b6063' })
  P.push({ p: [(H.x0 + H.x1) / 2, H.h - 1.6, H.z1 - 0.8], s: [H.x1 - H.x0, 3.2, 1.6], c: '#d9d8d1' })
  for (const x of [H.x0 + 0.8, H.x1 - 0.8]) P.push({ p: [x, H.h / 2, H.z1 - 0.8], s: [1.6, H.h, 1.6], c: '#e4e4df' })
  // 化验台：一条长柜体，一扇扇柜门、拉手；踢脚；台面后的挡板和设备带
  for (let x = B.x0; x < B.x1 - 1; x += 4.5) { P.push({ p: [x + 2.25, (TOP - 0.4) / 2 + 0.3, B.z1 - 0.12], s: [4.3, TOP - 0.9, 0.2], c: '#d7dad8' }); P.push({ p: [x + 2.25, TOP - 1.2, B.z1 + 0.04], s: [1.3, 0.16, 0.16], c: '#7b8085' }) }
  P.push({ p: [(B.x0 + B.x1) / 2, 0.15, (B.z0 + B.z1) / 2], s: [B.x1 - B.x0, 0.3, B.z1 - B.z0 - 0.4], c: '#3d4146' })
  P.push({ p: [(B.x0 + B.x1) / 2, TOP + 0.12, B.z0 + 0.12], s: [B.x1 - B.x0, 0.24, 0.24], c: '#c9ccca' })
  for (const x of [ST.l1, ST.l4, -226]) for (const s of [-1, 1]) P.push({ p: [x + s * 6.6, TOP + 1.1, B.z0 + 0.3], s: [0.9, 0.6, 0.12], c: '#e8e6df' })
  // 墙上的试剂架：两层搁板，两根托架
  for (const x of [ST.l1 + 9, ST.l4 + 9, -186]) { for (const y of [TOP + 5.4, TOP + 8.2]) P.push({ p: [x, y, H.z0 + 0.9], s: [11, 0.25, 1.6], c: '#b48a5a' }); for (const s of [-1, 1]) P.push({ p: [x + s * 5, TOP + 6.8, H.z0 + 0.3], s: [0.2, 3.6, 0.5], c: '#8a8f92' }) }
  // 两格之间的水槽和鹅颈龙头
  for (const x of [ST.l1 + 15, ST.l4 + 17]) { P.push({ p: [x, TOP + 0.01, (B.z0 + B.z1) / 2 - 0.8], s: [2.2, 0.06, 1.6], c: '#9aa0a4' }) }
  // 东北角的小桌：四条腿、一块桌面板
  const N = ST.nook, tw = 3.6, td = 2.6, th = TOP * 0.88
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push({ p: [N.x + sx * (tw / 2 - 0.2), th / 2, N.z + sz * (td / 2 - 0.2)], s: [0.22, th, 0.22], c: '#7b8085' })
  P.push({ p: [N.x, th * 0.25, N.z], s: [tw - 0.4, 0.12, td - 0.4], c: '#9aa0a4' })
  return P
}
/** 墙上试剂架上的瓶子：棕色的、透明的 */
function bottles() {
  const gs: THREE.BufferGeometry[] = [], r = rng(17)
  for (const x0 of [ST.l1 + 9, ST.l4 + 9, -186]) for (const y of [TOP + 5.53, TOP + 8.33]) for (let i = 0; i < 10; i++) {
    if (r() < 0.16) continue
    const rad = 0.24 + r() * 0.14, h = 0.9 + r() * 0.7, x = x0 - 4.8 + i * 1.05, z = HALL.z0 + 0.9 + (r() - 0.5) * 0.5
    const body = new THREE.CylinderGeometry(rad, rad, h, 14); body.translate(x, y + h / 2, z)
    const neck = new THREE.CylinderGeometry(rad * 0.45, rad * 0.55, h * 0.22, 12); neck.translate(x, y + h + h * 0.11, z)
    const cap = new THREE.CylinderGeometry(rad * 0.5, rad * 0.5, h * 0.12, 12); cap.translate(x, y + h * 1.28, z)
    const col = new THREE.Color(r() < 0.55 ? '#5a3214' : '#c7d6d8'), capC = new THREE.Color(r() < 0.5 ? '#1f2124' : '#d6d4cc')
    for (const [g, c] of [[body, col], [neck, col], [cap, capC]] as [THREE.BufferGeometry, THREE.Color][]) { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let k = 0; k < n; k++) { a[k * 3] = c.r; a[k * 3 + 1] = c.g; a[k * 3 + 2] = c.b } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); gs.push(g.toNonIndexed()) }
  }
  return mergeGeometries(gs)
}
/** 化验室的窗：北墙上一排铝合金窗，看得见外面的山 */
function Windows() {
  const xs = [-241, -211, -181]
  return <group>
    {xs.map(x => <group key={x} position={[x, TOP + 12.4, HALL.z0 + 0.02]}>
      <mesh renderOrder={8}><planeGeometry args={[9, 5]} /><meshPhysicalMaterial color="#b9cfd6" transparent opacity={0.16} roughness={0.03} clearcoat={1} depthWrite={false} /></mesh>
      {[-4.5, 0, 4.5].map(dx => <mesh key={dx} position-x={dx}><boxGeometry args={[0.3, 5.2, 0.3]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
      {[-2.5, 2.5].map(dy => <mesh key={dy} position-y={dy}><boxGeometry args={[9.3, 0.3, 0.3]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
      <mesh position={[0, -2.7, 0.4]}><boxGeometry args={[9.6, 0.25, 0.9]} /><meshStandardMaterial color="#d8d6ce" roughness={0.6} /></mesh>
    </group>)}
  </group>
}
/** 化验室的外观：一层平房，外墙一排窗，屋面一圈女儿墙，屋顶几台空调外机；门脸上写着“燃料化验室” */
function LabHouse() {
  const H = HALL, x0 = H.x0 - 0.6, x1 = H.x1 + 0.6, z0 = H.z0 - 0.6, z1 = H.z1
  const tex = useMemo(() => ({ side: rep(buildingTex(), (z1 - z0) / 18, H.h / 15), name: makeSign(['燃料化验室'], '#2a6f9e', '#ffffff', 768, 128) }), [z0, z1, H.h])
  const geo = useMemo(() => {
    const P: Part[] = []
    P.push({ p: [(x0 + x1) / 2, H.h + 1.5, z1 - 0.3], s: [x1 - x0, 1.8, 0.6], c: '#d8d2c6' }, { p: [(x0 + x1) / 2, H.h + 1.5, z0 + 0.3], s: [x1 - x0, 1.8, 0.6], c: '#d8d2c6' })
    for (const x of [x0 + 0.3, x1 - 0.3]) P.push({ p: [x, H.h + 1.5, (z0 + z1) / 2], s: [0.6, 1.8, z1 - z0], c: '#d8d2c6' })
    for (let i = 0; i < 5; i++) P.push({ p: [x0 + 16 + i * 22, H.h + 1.8, z0 + 6], s: [5, 2.4, 3], c: '#e9e9e4' })
    P.push({ p: [x0 + 10, H.h + 2.4, z0 + 14], s: [3.2, 3.2, 3.2], c: '#b9bec2' })
    return mergeParts(P)
  }, [x0, x1, z0, z1, H.h])
  return <group>
    {[x0 - 0.02, x1 + 0.02].map((x, i) => <mesh key={i} position={[x, H.h / 2, (z0 + z1) / 2]} rotation-y={i ? Math.PI / 2 : -Math.PI / 2}><planeGeometry args={[z1 - z0, H.h]} /><meshStandardMaterial map={tex.side} roughness={0.8} /></mesh>)}
    <mesh position={[(x0 + x1) / 2, H.h + 0.3, (z0 + z1) / 2]}><boxGeometry args={[x1 - x0, 0.6, z1 - z0]} /><meshStandardMaterial color="#cfccc4" roughness={0.9} /></mesh>
    <mesh position={[(x0 + x1) / 2, H.h - 1.6, H.z1 + 0.02]}><planeGeometry args={[22, 2.4]} /><meshStandardMaterial map={tex.name} roughness={0.6} /></mesh>
    <mesh geometry={geo} castShadow receiveShadow><Painted rough={0.7} metal={0.1} /></mesh>
  </group>
}

/** 室内的工作灯：跟着当前这一课从前上方打下来，只在化验室的课亮 */
function Key({ x, kind }: { x: number; kind: Kind }) {
  const light = useRef<THREE.SpotLight>(null), cur = useRef(x)
  const aim = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, d) => {
    const l = light.current; if (!l) return
    const dt = Math.min(d, 1 / 30), tx = Math.min(x, HALL.x1 - 12)
    cur.current += (tx - cur.current) * (1 - Math.exp(-dt / 0.45))
    l.position.set(cur.current - 4, HALL.h - 2, BZ + 14); aim.position.set(cur.current, TOP + 1, BZ); aim.updateMatrixWorld()
    l.intensity += ((kind === 'lab' ? 170 : 0) - l.intensity) * (1 - Math.exp(-dt / 0.3))
  })
  return <>
    <primitive object={aim} />
    <spotLight ref={light} target={aim} angle={0.55} penumbra={0.9} intensity={0} distance={70} decay={1.6} color="#fff4e4" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} />
  </>
}

export function World({ x = ST.l1, kind = 'lab' }: Partial<Want>) {
  const [cd, cn, cr] = useConcrete(60, 30)
  const tex = useMemo(() => ({
    grass: rep(hillTex(), 90, 90), tile: rep(tileTex(), 1, 1), bench: benchTex(),
    splash: rep(wallTileTex(), (BENCH.x1 - BENCH.x0) / 0.6 / 4, 4.2 / 0.6 / 4),
    rules: makeBoard('化验室规则', ['进入化验室穿好实验服', '取用试剂戴好手套', '有刺激性气味的实验开窗通风', '用完的温度计冲洗擦干', '废液倒进指定的废液桶']),
    wood: woodTex(),
  }), [])
  const geo = useMemo(() => {
    const H = HALL
    return {
      hall: mergeParts(hallParts()), splash: new THREE.PlaneGeometry(BENCH.x1 - BENCH.x0, 4.2),
      floor: slab(H.x0, H.x1, 0, 0.12, H.z0, H.z1, 3.6), back: slab(H.x0, H.x1, 0, H.h, H.z0 - 0.6, H.z0, 12),
      ends: mergeGeometries([slab(H.x0 - 0.6, H.x0, 0, H.h, H.z0, H.z1, 12), slab(H.x1, H.x1 + 0.6, 0, H.h, H.z0, H.z1, 12)]), ceil: slab(H.x0, H.x1, H.h, H.h + 0.6, H.z0, H.z1, 12),
      top: slab(BENCH.x0, BENCH.x1, TOP - 0.3, TOP, BENCH.z0, BENCH.z1, 3), bottles: bottles(),
    }
  }, [])
  const N = ST.nook
  return (
    <group>
      <hemisphereLight args={['#dfe7f0', '#7d7466', kind === 'out' ? 0.3 : 0.45]} />
      <Key x={x} kind={kind} />
      {/* 地面：山谷里的草地，一大片混凝土场地，一条深色的站内道路 */}
      <mesh rotation-x={-Math.PI / 2} position={[60, -0.05, -300]} receiveShadow><planeGeometry args={[2400, 2400]} /><meshStandardMaterial map={tex.grass} color="#b7b9a0" roughness={1} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[100, 0.01, -40]} receiveShadow><planeGeometry args={[760, 220]} /><meshStandardMaterial map={cd} normalMap={cn} roughnessMap={cr} color="#b8b6ad" /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[100, 0.03, ROAD_Z]} receiveShadow><planeGeometry args={[760, 12]} /><meshStandardMaterial color="#4a4d50" roughness={0.9} /></mesh>
      {[0, 1].map(i => <mesh key={i} rotation-x={-Math.PI / 2} position={[100, 0.04, ROAD_Z - 5.6 + i * 11.2]}><planeGeometry args={[760, 0.5]} /><meshStandardMaterial color="#e9e6dc" roughness={0.8} /></mesh>)}
      <mesh rotation-x={-Math.PI / 2} position={[(BUNKER.x0 + BUNKER.x1) / 2, 0.02, (ROAD_Z + BUNKER.z0) / 2 + 3]} receiveShadow><planeGeometry args={[16, BUNKER.z0 - ROAD_Z]} /><meshStandardMaterial color="#55585a" roughness={0.9} /></mesh>
      <Site />
      {/* 化验室 */}
      <mesh geometry={geo.floor} receiveShadow><meshStandardMaterial map={tex.tile} roughness={0.35} /></mesh>
      <mesh geometry={geo.back} receiveShadow><meshStandardMaterial color="#eceeeb" roughness={0.9} /></mesh>
      <mesh position={[(HALL.x0 + HALL.x1) / 2, 3.2, HALL.z0 + 0.02]}><planeGeometry args={[HALL.x1 - HALL.x0, 6.4]} /><meshStandardMaterial color="#bccacd" roughness={0.7} /></mesh>
      <mesh geometry={geo.ends} receiveShadow><meshStandardMaterial color="#e6e6e1" roughness={0.9} /></mesh>
      <mesh geometry={geo.ceil}><meshStandardMaterial color="#dadad5" roughness={0.9} /></mesh>
      {[-250, -220, -190, -160].flatMap(cx => [-12, -4].map(cz => <mesh key={`${cx}${cz}`} position={[cx, HALL.h - 0.05, cz]} rotation-x={Math.PI / 2}><planeGeometry args={[7, 3.6]} /><meshBasicMaterial color="#fff8ea" toneMapped={false} /></mesh>))}
      <mesh geometry={geo.hall} castShadow receiveShadow><Painted rough={0.6} metal={0.1} /></mesh>
      <mesh geometry={geo.top} castShadow receiveShadow><meshPhysicalMaterial map={tex.bench} roughness={0.48} clearcoat={0.3} clearcoatRoughness={0.45} /></mesh>
      <mesh position={[(BENCH.x0 + BENCH.x1) / 2, TOP - 0.15, BENCH.z1]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.15, 0.15, BENCH.x1 - BENCH.x0, 16]} /><meshPhysicalMaterial color="#606a6e" roughness={0.4} clearcoat={0.4} /></mesh>
      <mesh geometry={geo.bottles} castShadow><meshPhysicalMaterial vertexColors roughness={0.15} clearcoat={1} transparent opacity={0.88} /></mesh>
      <mesh geometry={geo.splash} position={[(BENCH.x0 + BENCH.x1) / 2, TOP + 2.1, BENCH.z0 + 0.02]} receiveShadow><meshStandardMaterial map={tex.splash} roughness={0.25} /></mesh>
      <mesh position={[ST.l4 - 12, TOP + 7.2, HALL.z0 + 0.05]}><planeGeometry args={[4.2, 5.6]} /><meshStandardMaterial map={tex.rules} roughness={0.8} /></mesh>
      {[ST.l1 + 15, ST.l4 + 17].map(x => <group key={x}>
        <mesh position={[x, TOP + 1.3, BENCH.z0 + 0.4]}><cylinderGeometry args={[0.07, 0.07, 2.6, 10]} /><Metal kind="chrome" rough={0.15} /></mesh>
        <mesh position={[x, TOP + 2.6, BENCH.z0 + 0.7]} rotation-x={Math.PI / 2}><torusGeometry args={[0.3, 0.07, 8, 16, Math.PI]} /><Metal kind="chrome" rough={0.15} /></mesh>
      </group>)}
      <Windows />
      {/* 东墙的大屏：深色的边框，屏面由第 5 课画 */}
      <RoundedBox args={[0.5, ST.screen.h + 1.2, ST.screen.w + 1.2]} radius={0.2} position={[ST.screen.x + 0.2, ST.screen.y, ST.screen.z]} castShadow><meshPhysicalMaterial color="#1b1e21" roughness={0.35} clearcoat={0.6} /></RoundedBox>
      {/* 东北角的小桌面：木纹 */}
      <RoundedBox args={[3.6, 0.18, 2.6]} radius={0.05} position={[N.x, TOP * 0.88, N.z]} castShadow receiveShadow><meshStandardMaterial map={tex.wood} roughness={0.6} /></RoundedBox>
      <LabHouse />
    </group>
  )
}
