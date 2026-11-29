// 电动汽车实验室的大场景：一座电动汽车工厂。钢结构的电池车间里从西到东四个工位；车间东墙外是带雨棚的充电场；
// 车间南面是东西向的测试跑道，跑道北侧另有一条 10% 的长坡道。整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。
// 车在跑道上开的时候，镜头看向的点不动，世界朝反方向平移（layout.ts 的 DRIVE），等价于镜头跟着车走。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LabStage, Painted, makeGround, mergeParts, useConcrete, type Label, type Part } from '@/lab-kit'
import { DRIVE, HALL, PERIOD, RAMP, SPOT, START, YARD, ZS, type SpotKey } from './layout'
import { makeAsphalt, makeCladding, makeFloor, makeHazard, makeText, makeWindows, rep } from './mats'
import { SLOPE, type V3 } from './physics'
import { IDLE } from './idle'

/** 每一课交给世界的要求：现在是哪一课（那一处的器材由这一课自己画）、工作灯照哪、是不是冬天 */
export interface Want { cur: SpotKey; light: V3; aim: V3; indoor: boolean; snow: boolean }
export function Place({ at, labels, snow = false, children = null }: { at: SpotKey; labels: Label[]; snow?: boolean; children?: ReactNode }) {
  const v = SPOT[at]
  const w = useMemo<Want>(() => ({ cur: at, light: v.light, aim: v.target.toArray() as V3, indoor: v.indoor, snow }), [at, v, snow])
  return v.indoor
    ? <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} sky={false} backdrop="#0b0e12" studio env={0.62} sun={0.25} fog={v.fog} bloom={0.55} world={w}>{children}</LabStage>
    : <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} sun={3.1} env={1.0} fog={v.fog} bloom={0.3} world={w}>{children}</LabStage>
}

const box = (x: number, y0: number, z: number, w: number, h: number, d: number, c: string, r?: V3): Part => ({ p: [x, y0 + h / 2, z], s: [w, h, d], c, r })
const cyl = (x: number, y0: number, z: number, r: number, h: number, c: string, rot?: V3): Part => ({ p: [x, y0 + h / 2, z], s: [r, h, 0], c, cyl: true, r: rot })

/** 车间的钢结构：两排 H 型钢柱、屋架梁、檩条、墙上的电缆桥架 */
function frameParts() {
  const P: Part[] = [], H = HALL, steel = '#59646d'
  for (let x = H.x0 + 0.5; x <= H.x1 - 0.4; x += 7.8) {
    for (const z of [H.z0 + 0.45, H.z1 - 0.45]) P.push(box(x, 0, z, 0.3, H.h - 0.5, 0.03, steel), box(x, 0, z - 0.14, 0.3, H.h - 0.5, 0.02, steel), box(x, 0, z + 0.14, 0.3, H.h - 0.5, 0.02, steel))
    P.push(box(x, H.h - 1.0, (H.z0 + H.z1) / 2, 0.22, 0.5, H.z1 - H.z0 - 0.6, steel))
  }
  for (let k = 0; k <= 8; k++) P.push(box((H.x0 + H.x1) / 2, H.h - 0.5, H.z0 + 0.6 + k * (H.z1 - H.z0 - 1.2) / 8, H.x1 - H.x0 - 0.6, 0.14, 0.1, '#6a747c'))
  P.push(box((H.x0 + H.x1) / 2, 6.2, H.z0 + 0.5, H.x1 - H.x0 - 1, 0.1, 0.4, '#9aa2a7'))
  // 屋顶上：一条条采光带、几只通风器、一排空调外机
  for (let x = H.x0 + 4; x < H.x1 - 2; x += 7.8) P.push(box(x, H.h + 0.24, (H.z0 + H.z1) / 2, 1.4, 0.05, H.z1 - H.z0 - 4, '#b9d2de'))
  for (let x = H.x0 + 8; x < H.x1 - 2; x += 7.8) P.push(cyl(x, H.h + 0.24, -4, 0.45, 0.7, '#c9cdd0'), cyl(x, H.h + 0.94, -4, 0.6, 0.12, '#aeb4b8'))
  for (let k = 0; k < 4; k++) P.push(box(H.x0 + 3, H.h + 0.24, 2 + k * 2, 1.6, 1.1, 1.3, '#d5d9db'), box(H.x0 + 3, H.h + 1.34, 2 + k * 2, 1.1, 0.06, 1.1, '#5b6368'))
  return P
}
/** 车间里靠北墙的东西：货架上一箱箱电芯、配电柜、物料车；南边地上的黄色通道线由地面那一组画 */
function propParts() {
  const P: Part[] = [], z = HALL.z0 + 1.3
  for (let x = HALL.x0 + 3; x < HALL.x1 - 5; x += 5.2) {
    const k = Math.round((x - HALL.x0) / 5.2) % 3
    if (k < 2) {   // 货架：蓝色立柱、橙色横梁、三层周转箱
      for (const dx of [-1.4, 1.4]) for (const dz of [-0.45, 0.45]) P.push(box(x + dx, 0, z + dz, 0.08, 4.2, 0.08, '#2f5fa6'))
      for (let l = 0; l < 3; l++) {
        const y = 0.25 + l * 1.4
        P.push(box(x, y, z - 0.45, 2.8, 0.1, 0.05, '#e07b22'), box(x, y, z + 0.45, 2.8, 0.1, 0.05, '#e07b22'), box(x, y + 0.1, z, 2.7, 0.03, 0.9, '#8b8f93'))
        for (let j = 0; j < 3; j++) if ((l + j + k) % 4) P.push(box(x - 0.9 + j * 0.9, y + 0.13, z, 0.76, 0.62 + ((l * 3 + j) % 3) * 0.12, 0.8, (l + j) % 2 ? '#3b6ea8' : '#4b5560'))
      }
    } else {       // 两台配电柜
      for (const dx of [-0.45, 0.45]) { P.push(box(x + dx, 0, z, 0.8, 2.1, 0.6, '#c9cdd0'), box(x + dx, 0.08, z + 0.301, 0.74, 1.94, 0.004, '#d8dcde'), box(x + dx + 0.3, 1.0, z + 0.31, 0.02, 0.3, 0.012, '#555c62'), box(x + dx - 0.15, 1.72, z + 0.306, 0.26, 0.14, 0.006, '#1c2a24')) }
    }
  }
  // 工位之间的辊道：两条边梁和一根根辊子
  for (let x = -24.4; x < HALL.x1 - 1.2; x += 0.16) if (Math.abs(((x + 27 + 400) % 8) - 0) > 2.4 && Math.abs(((x + 27 + 400) % 8) - 8) > 2.4) P.push(cyl(x, 0.62, ZS - 2.3, 0.035, 0.9, '#aeb4b8', [Math.PI / 2, 0, 0]))
  for (const dz of [-0.47, 0.47]) P.push(box(-9.5, 0.56, ZS - 2.3 + dz, 30, 0.12, 0.04, '#3f4a52'))
  for (let x = -24; x < HALL.x1 - 1.4; x += 2.4) for (const dz of [-0.44, 0.44]) P.push(box(x, 0, ZS - 2.3 + dz, 0.06, 0.56, 0.06, '#3f4a52'))
  return P
}
/** 厂区里的东西：充电场的雨棚、起点的龙门架、跑道边的护栏和灯杆（一个周期的量，随车平移重复出现） */
function yardParts() {
  const P: Part[] = [], [x, , z] = YARD
  for (const dx of [-5, 0, 5]) P.push(cyl(x + dx, 0, z - 3.6, 0.11, 3.7, '#e8ecee'), box(x + dx, 3.5, z - 1.4, 0.16, 0.2, 4.6, '#e8ecee'))
  P.push(box(x, 3.7, z - 0.6, 12.4, 0.16, 7.2, '#eef1f2'), box(x, 3.62, z + 3.0, 12.4, 0.34, 0.06, '#0b8277'), box(x, 3.62, z - 4.2, 12.4, 0.34, 0.06, '#0b8277'))
  for (const dx of [-6.2, 6.2]) P.push(box(x + dx, 3.62, z - 0.6, 0.06, 0.34, 7.2, '#0b8277'))
  // 车位：绿色地面、白线、车挡
  P.push(box(x, 0.012, z, 5.4, 0.004, 2.7, '#2f7d5c'), box(x, 0.014, z - 1.4, 5.6, 0.004, 0.1, '#f2f2ee'), box(x, 0.014, z + 1.4, 5.6, 0.004, 0.1, '#f2f2ee'), box(x - 2.75, 0.014, z, 0.1, 0.004, 2.9, '#f2f2ee'))
  for (const dz of [-3, 3]) for (const side of [-1, 1]) P.push(box(x, 0.014, z + dz + side * 1.4, 5.6, 0.004, 0.1, '#f2f2ee'))
  for (const dz of [-0.6, 0.6]) P.push(cyl(x - 3.0, 0, z + dz, 0.06, 0.9, '#f0c020'))
  // 起点的龙门架
  const gx = START[0] - 11
  for (const gz of [START[2] - 5.3, START[2] + 5.3]) P.push(box(gx, 0, gz, 0.3, 6, 0.3, '#d9dde0'), box(gx, 0, gz, 0.6, 0.3, 0.6, '#8e969b'))
  P.push(box(gx, 5.6, START[2], 0.3, 0.12, 10.9, '#d9dde0'), box(gx, 6.3, START[2], 0.3, 0.12, 10.9, '#d9dde0'))
  for (let k = 0; k < 11; k++) P.push(box(gx, 5.72, START[2] - 5 + k, 0.08, 0.58, 0.08, '#d9dde0', [k % 2 ? 0.7 : -0.7, 0, 0]))
  return P
}
function roadsideParts() {
  const P: Part[] = [], z = START[2] - 5.1
  for (let x = -PERIOD * 6; x < PERIOD * 6; x += 4) P.push(box(x, 0, z, 0.1, 0.72, 0.12, '#8d9499'))
  P.push(box(0, 0.44, z + 0.08, PERIOD * 12, 0.3, 0.03, '#c3c9cd'), box(0, 0.5, z + 0.11, PERIOD * 12, 0.06, 0.04, '#d8dde0'), box(0, 0.62, z + 0.11, PERIOD * 12, 0.06, 0.04, '#d8dde0'))
  for (let x = -PERIOD * 6; x < PERIOD * 6; x += 50) P.push(cyl(x + 10, 0, z - 0.5, 0.09, 8.5, '#aab1b6'), box(x + 10, 8.4, z + 0.6, 0.14, 0.1, 2.4, '#aab1b6'), box(x + 10, 8.34, z + 1.6, 0.3, 0.07, 0.7, '#e9edf0'))
  for (let x = -PERIOD * 6; x < PERIOD * 6; x += 25) P.push(box(x, 0, START[2] + 5.0, 0.12, 0.9, 0.04, '#f3f3ef'), box(x, 0.62, START[2] + 5.0, 0.13, 0.16, 0.045, '#d7332a'))
  return P
}
/** 坡道：一条沿斜面铺的路，南面是直立的混凝土挡墙，北面是草坡 */
function rampGeo() {
  const L = RAMP.len, c = Math.sqrt(1 - SLOPE * SLOPE), x1 = RAMP.x0 + L * c, y1 = L * SLOPE, zs = RAMP.z + 3.2, zn = RAMP.z - 3.2
  const v = (p: number[]) => p, pos = [
    ...v([RAMP.x0, 0, zs, x1, 0, zs, x1, y1, zs]),                               // 南面挡墙
    ...v([RAMP.x0, 0, zn, x1, y1, zn, x1, 0, zn - y1 * 1.6]), ...v([RAMP.x0, 0, zn, x1, 0, zn - y1 * 1.6, RAMP.x0, 0, zn - 0.01]),   // 北面草坡
    ...v([x1, 0, zs, x1, 0, zn - y1 * 1.6, x1, y1, zn]), ...v([x1, 0, zs, x1, y1, zn, x1, y1, zs]),   // 坡顶的端面
  ]
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals()
  return g
}

/** 跟着这一课走的工作灯：车间里的课才亮，从器材左前上方照下来 */
function Key({ at, aim, on }: { at: V3; aim: V3; on: boolean }) {
  const light = useRef<THREE.SpotLight>(null), target = useMemo(() => new THREE.Object3D(), [])
  const cur = useRef(new THREE.Vector3(...at)), look = useRef(new THREE.Vector3(...aim))
  useFrame((_, d) => {
    const l = light.current; if (!l) return
    const k = 1 - Math.exp(-Math.min(d, 1 / 30) / 0.5)
    cur.current.lerp(new THREE.Vector3(...at), k); look.current.lerp(new THREE.Vector3(...aim), k)
    l.position.copy(cur.current); target.position.copy(look.current); target.updateMatrixWorld()
    l.intensity += ((on ? 32 : 0) - l.intensity) * k
  })
  return <><primitive object={target} /><spotLight ref={light} target={target} angle={0.6} penumbra={0.85} intensity={0} distance={16} decay={1.4} color="#fff2e0" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.01} /></>
}

export function World({ cur = 'l1', light = [0, 4, 0], aim = [0, 1, 0], indoor = true, snow = false }: Partial<Want>) {
  const [cd, cn, cr] = useConcrete(22, 12)
  const H = HALL, hw = H.x1 - H.x0, hd = H.z1 - H.z0, hx = (H.x0 + H.x1) / 2, hz = (H.z0 + H.z1) / 2
  const tex = useMemo(() => ({
    floor: rep(makeFloor(), hw / 5, hd / 5), asphalt: rep(makeAsphalt(), PERIOD * 12 / 2.4, 4), asphalt2: rep(makeAsphalt(), 100, 1), apron: rep(makeAsphalt(), 3, 5),
    grass: rep(makeGround('#62753f', '86,112,54', '112,120,66', 3), 300, 300), snow: rep(makeGround('#c9d0d6', '232,238,243', '176,186,196', 5), 300, 300),
    clad: rep(makeCladding(), hw / 2, 1), cladS: rep(makeCladding(), hd / 2, 1), cladIn: rep(makeCladding('#7d878e'), hw / 2, 1), cladInS: rep(makeCladding('#7d878e'), hd / 2, 1),
    win: rep(makeWindows(), hw / 4, 1), haz: rep(makeHazard(), 8, 1),
    sign: makeText(['动力电池车间'], { w: 1024, h: 192, bg: '#0b8277', fg: '#ffffff', size: 110 }),
    start: makeText(['测试跑道 · 起点'], { w: 1024, h: 160, bg: '#1d4f7a', fg: '#ffffff', size: 92 }),
    charge: makeText(['充电场'], { w: 512, h: 128, bg: '#0b8277', fg: '#ffffff', size: 84 }),
    dash: (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const g = c.getContext('2d')!; g.fillStyle = '#ecece6'; g.fillRect(0, 0, 26, 8); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(PERIOD * 12 / 10, 1); t.colorSpace = THREE.SRGBColorSpace; return t })(),
  }), [hw, hd])
  const hills = useMemo(() => [0, 1].map(k => { const s = new THREE.Shape(); s.moveTo(-PERIOD * 9, 0); for (let x = -PERIOD * 9; x <= PERIOD * 9; x += 5) { const u = x / PERIOD * Math.PI * 2; s.lineTo(x, (k ? 34 : 16) + (k ? 12 : 6) * Math.sin(u + k * 2) + (k ? 7 : 4) * Math.sin(u * 2 + 1 + k) + 2 * Math.sin(u * 5 + k)) } s.lineTo(PERIOD * 9, 0); return new THREE.ShapeGeometry(s) }), [])
  const geo = useMemo(() => ({ frame: mergeParts(frameParts()), props: mergeParts(propParts()), yard: mergeParts(yardParts()), side: mergeParts(roadsideParts()), ramp: rampGeo() }), [])
  // 世界跟着车反方向平移；跑道和路边的东西每隔一个周期重复，所以只按周期的整数倍跳
  const root = useRef<THREE.Group>(null), tread = useRef<THREE.Group>(null), shown = useRef(new THREE.Vector3())
  useFrame((_, dt) => {
    const d = shown.current.distanceTo(DRIVE.p)
    if (d > 4) shown.current.lerp(DRIVE.p, 1 - Math.exp(-Math.min(dt, 1 / 30) / 0.22)); else shown.current.copy(DRIVE.p)
    root.current?.position.copy(shown.current).multiplyScalar(-1)
    if (tread.current) tread.current.position.x = Math.round(shown.current.x / PERIOD) * PERIOD
  })
  const th = Math.asin(SLOPE)
  const wall = (map: THREE.Texture, c = '#ffffff') => <meshStandardMaterial map={map} color={c} roughness={0.6} metalness={0.3} />
  const doorZ: [number, number] = [-1, 6], doorH = 4.6
  return (
    <group ref={root}>
      <hemisphereLight args={['#dfe7f0', '#3a3833', indoor ? 0.26 : 0.12]} />
      <Key at={light} aim={aim} on={indoor} />
      {/* 随车重复的部分：草地、跑道、标线、护栏、灯杆 */}
      <group ref={tread}>
        <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 0]} receiveShadow><planeGeometry args={[3000, 3000]} /><meshStandardMaterial map={snow ? tex.snow : tex.grass} roughness={snow ? 0.85 : 0.95} color={snow ? '#b8c0c7' : '#ffffff'} /></mesh>
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.005, START[2]]} receiveShadow><planeGeometry args={[PERIOD * 12, 9.6]} /><meshStandardMaterial map={tex.asphalt} color={snow ? '#9da3a7' : '#ffffff'} roughness={0.9} /></mesh>
        {[-4.3, 4.3].map(dz => <mesh key={dz} rotation-x={-Math.PI / 2} position={[0, 0.012, START[2] + dz]}><planeGeometry args={[PERIOD * 12, 0.15]} /><meshStandardMaterial color="#ecece6" roughness={0.7} /></mesh>)}
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, START[2]]}><planeGeometry args={[PERIOD * 12, 0.15]} /><meshStandardMaterial map={tex.dash} transparent alphaTest={0.5} roughness={0.7} /></mesh>
        <mesh geometry={geo.side} castShadow receiveShadow><Painted rough={0.5} metal={0.4} /></mesh>
        {/* 远处两层山的剪影 */}
        <mesh geometry={hills[0]} position={[0, -1, -260]}><meshBasicMaterial color={snow ? '#b9c4cc' : '#5d7450'} /></mesh>
        <mesh geometry={hills[1]} position={[0, -1, -380]}><meshBasicMaterial color={snow ? '#c9d2d9' : '#6f8478'} /></mesh>
      </group>
      {/* 起点线和龙门架上的牌子 */}
      <mesh rotation-x={-Math.PI / 2} position={[START[0] - 2.6, 0.013, START[2]]}><planeGeometry args={[0.5, 8.4]} /><meshStandardMaterial color="#f2f2ee" roughness={0.7} /></mesh>
      <mesh position={[START[0] - 10.84, 5.95, START[2]]} rotation-y={Math.PI / 2}><planeGeometry args={[4.6, 0.72]} /><meshStandardMaterial map={tex.start} roughness={0.6} /></mesh>
      {/* 坡道 */}
      <mesh geometry={geo.ramp} receiveShadow><meshStandardMaterial map={cd} color="#b4b2a8" roughness={0.9} side={THREE.DoubleSide} /></mesh>
      <group position={[RAMP.x0, 0, RAMP.z]} rotation-z={th}>
        <mesh rotation-x={-Math.PI / 2} position={[RAMP.len / 2, 0.01, 0]} receiveShadow><planeGeometry args={[RAMP.len, 6.4]} /><meshStandardMaterial map={tex.asphalt2} roughness={0.9} /></mesh>
        {[-2.9, 2.9].map(dz => <mesh key={dz} rotation-x={-Math.PI / 2} position={[RAMP.len / 2, 0.016, dz]}><planeGeometry args={[RAMP.len, 0.14]} /><meshStandardMaterial color="#ecece6" roughness={0.7} /></mesh>)}
        <mesh position={[RAMP.len / 2, 0.55, 3.12]}><boxGeometry args={[RAMP.len, 0.26, 0.05]} /><meshStandardMaterial color="#c3c9cd" metalness={0.6} roughness={0.45} /></mesh>
        <mesh position={[RAMP.len / 2, 0.2, 3.12]}><boxGeometry args={[RAMP.len, 0.4, 0.16]} /><meshStandardMaterial color="#a9a79e" roughness={0.9} /></mesh>
      </group>
      <mesh rotation-x={-Math.PI / 2} position={[RAMP.x0 - 14, 0.006, RAMP.z]} receiveShadow><planeGeometry args={[28, 6.4]} /><meshStandardMaterial map={tex.apron} roughness={0.9} /></mesh>
      {/* 厂区的混凝土地面，和通到跑道的一段路 */}
      <mesh rotation-x={-Math.PI / 2} position={[-8, 0.003, 3]} receiveShadow><planeGeometry args={[88, 44]} /><meshStandardMaterial map={cd} normalMap={cn} roughnessMap={cr} color="#b9b7ad" /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[30, 0.008, 15]} receiveShadow><planeGeometry args={[8, 22]} /><meshStandardMaterial map={tex.apron} roughness={0.9} /></mesh>
      {/* 电池车间：地坪、四面墙（东墙留一个大门）、屋顶、钢结构、窗、招牌 */}
      <mesh rotation-x={-Math.PI / 2} position={[hx, 0.012, hz]} receiveShadow><planeGeometry args={[hw, hd]} /><meshPhysicalMaterial map={tex.floor} color="#aeb6b2" roughness={0.42} clearcoat={0.35} clearcoatRoughness={0.4} /></mesh>
      {[ZS + 3.2, ZS + 5.0].map(z => <mesh key={z} rotation-x={-Math.PI / 2} position={[hx, 0.015, z]}><planeGeometry args={[hw - 2, 0.1]} /><meshStandardMaterial color="#e0b21c" roughness={0.6} /></mesh>)}
      <mesh position={[hx, H.h / 2, H.z0]} castShadow><boxGeometry args={[hw, H.h, 0.24]} />{wall(tex.cladIn)}</mesh>
      <mesh position={[hx, H.h / 2, H.z1]} castShadow><boxGeometry args={[hw, H.h, 0.24]} />{wall(tex.clad)}</mesh>
      <mesh position={[H.x0, H.h / 2, hz]} castShadow><boxGeometry args={[0.24, H.h, hd]} />{wall(tex.cladInS)}</mesh>
      {[[H.z0, doorZ[0], 0, H.h], [doorZ[1], H.z1, 0, H.h], [doorZ[0], doorZ[1], doorH, H.h]].map(([a, b, y0, y1], i) => <mesh key={i} position={[H.x1, (y0 + y1) / 2, (a + b) / 2]} castShadow><boxGeometry args={[0.24, y1 - y0, b - a]} />{wall(tex.cladS)}</mesh>)}
      <mesh position={[H.x1 + 0.13, doorH + 0.12, (doorZ[0] + doorZ[1]) / 2]} rotation-y={Math.PI / 2}><planeGeometry args={[doorZ[1] - doorZ[0], 0.24]} /><meshStandardMaterial map={tex.haz} roughness={0.6} /></mesh>
      <mesh position={[hx, H.h + 0.12, hz]} castShadow><boxGeometry args={[hw + 1.2, 0.24, hd + 1.2]} /><meshStandardMaterial color="#8d969c" roughness={0.7} metalness={0.3} /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[hx, 5.4, s > 0 ? H.z1 + 0.13 : H.z1 - 0.13]} rotation-y={s > 0 ? 0 : Math.PI}><planeGeometry args={[hw - 4, 2.0]} /><meshStandardMaterial map={tex.win} roughness={0.25} metalness={0.4} emissive="#9fc4d8" emissiveIntensity={s > 0 ? 0.05 : 0.25} emissiveMap={tex.win} /></mesh>)}
      <mesh position={[hx - 6, 8.2, H.z1 + 0.14]}><planeGeometry args={[9, 1.69]} /><meshStandardMaterial map={tex.sign} roughness={0.6} /></mesh>
      <mesh position={[H.x1 + 0.14, 8.2, 3]} rotation-y={Math.PI / 2}><planeGeometry args={[9, 1.69]} /><meshStandardMaterial map={tex.sign} roughness={0.6} /></mesh>
      <mesh geometry={geo.frame} castShadow receiveShadow><Painted rough={0.55} metal={0.35} /></mesh>
      <mesh geometry={geo.props} castShadow receiveShadow><Painted rough={0.55} metal={0.3} /></mesh>
      {/* 车间的灯：屋架下一排排条形灯 */}
      {[-28, -20, -12, -4].map(x => <pointLight key={x} position={[x, 7.6, 2]} intensity={indoor ? 15 : 8} distance={24} decay={1.3} color="#f4f7ff" />)}
      {[-30, -22, -14, -6, 2].flatMap(x => [-3, 4.5].map(z => <mesh key={`${x}${z}`} position={[x, H.h - 1.32, z]} rotation-x={Math.PI / 2}><planeGeometry args={[0.3, 3.2]} /><meshBasicMaterial color="#f2f6ff" toneMapped={false} side={THREE.DoubleSide} /></mesh>))}
      {/* 充电场的雨棚、车位，雨棚下的一条灯带 */}
      <mesh geometry={geo.yard} castShadow receiveShadow><Painted rough={0.5} metal={0.25} /></mesh>
      <mesh position={[YARD[0], 3.69, YARD[2] - 0.6]} rotation-x={Math.PI / 2}><planeGeometry args={[11, 0.18]} /><meshBasicMaterial color="#f4f8ff" toneMapped={false} /></mesh>
      <mesh position={[YARD[0], 3.62, YARD[2] + 3.04]}><planeGeometry args={[2.4, 0.3]} /><meshStandardMaterial map={tex.charge} roughness={0.6} /></mesh>
      {/* 远处另外两座厂房，让厂区不空 */}
      {[[-70, -46, 60, 12, 26], [16, -52, 44, 9, 22]].map(([x, z, w, h, d], i) => <group key={i} position={[x, 0, z]}>
        <mesh position={[0, h / 2, 0]} castShadow><boxGeometry args={[w, h, d]} /><meshStandardMaterial map={tex.clad} color={i ? '#dfe3e5' : '#c9d2d8'} roughness={0.6} metalness={0.3} /></mesh>
        <mesh position={[0, h + 0.15, 0]}><boxGeometry args={[w + 1, 0.3, d + 1]} /><meshStandardMaterial color="#7d868c" roughness={0.7} /></mesh>
        <mesh position={[0, h * 0.55, d / 2 + 0.02]}><planeGeometry args={[w - 6, 1.8]} /><meshStandardMaterial map={tex.win} roughness={0.25} metalness={0.4} /></mesh>
      </group>)}
      {/* 各课的器材：当前这一课自己画，别的按静止的样子画 */}
      {(Object.keys(IDLE) as (keyof typeof IDLE)[]).filter(k => !IDLE[k]!.hide.includes(cur)).map(k => <group key={k}>{IDLE[k]!.draw()}</group>)}
    </group>
  )
}
