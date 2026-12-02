// 质检车间的厂房：H 型钢柱、屋架、檩条、行车梁和桥式行车，压型钢板墙，北墙一排高窗，环氧地坪和黄色通道线，成排的工矿灯；
// 西头两扇卷帘门，东头成品库的门。南墙朝镜头敞开，只留柱子和一道矮墙裙。墙和屋面只画朝里的一面。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Painted, mergeParts, shell, useConcrete, type Part } from '@/lab-kit'
import { makeBoard, makeCladding, makeEpoxy, makeSign, prng } from './mats'
import { HALL, POS } from './spots'

const COLS = [-30, -24, -18, -12, -6, 0, 6, 12, 18, 24, 30]
const RISE = 1.4

/** 钢结构：柱、屋架、檩条、行车梁、柱间支撑。合成一个模型 */
function frameParts() {
  const P: Part[] = [], H = HALL, steel = '#56636c', gray = '#87929a'
  for (const x of COLS) for (const z of [H.z0 + 0.2, H.z1 - 0.2]) {
    // H 型钢柱：两块翼缘一块腹板
    P.push({ p: [x, H.h / 2, z - 0.15], s: [0.32, H.h, 0.022], c: steel }, { p: [x, H.h / 2, z + 0.15], s: [0.32, H.h, 0.022], c: steel }, { p: [x, H.h / 2, z], s: [0.02, H.h, 0.3], c: steel })
    P.push({ p: [x, 0.2, z], s: [0.55, 0.4, 0.55], c: '#9b9a94' })
    P.push({ p: [x, 6.0, z + Math.sign(-z) * 0.36], s: [0.32, 0.45, 0.42], c: steel })   // 牛腿
  }
  const span = H.z1 - H.z0, mid = (H.z0 + H.z1) / 2
  for (const x of COLS) {
    P.push({ p: [x, H.h, mid], s: [0.16, 0.16, span], c: gray })
    for (const sg of [-1, 1]) { const len = Math.hypot(span / 2, RISE); P.push({ p: [x, H.h + RISE / 2, mid + sg * span / 4], s: [0.16, 0.16, len], c: gray, r: [sg * Math.atan2(RISE, span / 2), 0, 0] }) }
    for (let k = 1; k < 10; k++) { const t = k / 10, z = H.z0 + t * span, h = RISE * (1 - Math.abs(2 * t - 1)); P.push({ p: [x, H.h + h / 2, z], s: [0.07, h, 0.07], c: gray }) }
  }
  for (let k = 0; k <= 12; k++) { const t = k / 12, z = H.z0 + t * span, y = H.h + RISE * (1 - Math.abs(2 * t - 1)) + 0.13; P.push({ p: [0, y, z], s: [H.x1 - H.x0, 0.12, 0.08], c: gray }) }
  // 行车梁：沿两面长墙，黄色
  for (const z of [H.z0 + 0.6, H.z1 - 0.6]) P.push({ p: [0, 6.45, z], s: [H.x1 - H.x0, 0.5, 0.3], c: '#c9a23a' }, { p: [0, 6.74, z], s: [H.x1 - H.x0, 0.06, 0.12], c: '#4a4f54' })
  // 北墙的柱间支撑（交叉的圆钢）
  for (const [xa, xb] of [[-12, -6], [12, 18]]) for (const sg of [-1, 1]) { const len = Math.hypot(6, 5.6); P.push({ p: [(xa + xb) / 2, 3.1, H.z0 + 0.25], s: [len, 0.05, 0.05], c: steel, r: [0, 0, sg * Math.atan2(5.6, 6)] }) }
  return P
}

/** 桥式行车：横跨车间的大梁、端梁、小车和吊钩。停在车间东头 */
function craneParts() {
  const P: Part[] = [], H = HALL, x = 27.5, span = H.z1 - H.z0 - 1.2
  for (const dx of [-0.35, 0.35]) P.push({ p: [x + dx, 7.0, 0], s: [0.3, 0.6, span], c: '#d8a51e' })
  for (const z of [H.z0 + 0.6, H.z1 - 0.6]) P.push({ p: [x, 6.9, z], s: [1.6, 0.4, 0.4], c: '#c4941a' })
  P.push({ p: [x, 7.45, -2], s: [1.2, 0.5, 1.4], c: '#3b4248' }, { p: [x, 6.2, -2], s: [0.02, 1.6, 0], c: '#2a2e31', cyl: true }, { p: [x, 5.3, -2], s: [0.18, 0.28, 0.12], c: '#d8a51e' })
  return P
}

/** 车间里的杂物：西头的托盘和空周转箱，北墙边的工具柜，东头的成品托盘和缠绕膜纸箱 */
function propParts() {
  const P: Part[] = [], r = prng(17)
  // 西北角：一叠托盘
  for (let k = 0; k < 6; k++) P.push({ p: [-28.6, 0.07 + k * 0.15, -10], s: [1.2, 0.14, 1.0], c: k % 2 ? '#9c7a4e' : '#a58256' })
  // 北墙边：工具柜两只
  for (const x of [-15.6, -14.4]) P.push({ p: [x, 0.95, HALL.z0 + 0.5], s: [1.0, 1.9, 0.55], c: '#3d6d8c' }, { p: [x, 1.55, HALL.z0 + 0.78], s: [0.9, 0.02, 0.01], c: '#20262a' })
  // 东头成品区：托盘上码着纸箱
  for (const [px, pz] of [[28, 8], [28, 9.6], [26.4, 9.6], [28, -9.6]]) {
    P.push({ p: [px, 0.07, pz], s: [1.2, 0.14, 1.0], c: '#a58256' })
    const n = 2 + Math.floor(r() * 2)
    for (let k = 0; k < n; k++) for (const [dx, dz] of [[-0.3, -0.25], [0.3, -0.25], [-0.3, 0.25], [0.3, 0.25]]) P.push({ p: [px + dx, 0.34 + k * 0.4, pz + dz], s: [0.58, 0.39, 0.48], c: r() < 0.5 ? '#b58f62' : '#ad8858' })
  }
  // 中部北墙：两台配电柜
  for (const x of [6.6, 7.4]) P.push({ p: [x, 1.0, HALL.z0 + 0.4], s: [0.78, 2.0, 0.5], c: '#c9ccc8' }, { p: [x, 1.4, HALL.z0 + 0.66], s: [0.3, 0.4, 0.01], c: '#20262a' })
  return P
}

/** 工矿灯：高处一排排，发光的灯口 */
function Lamps() {
  const pos = useMemo(() => { const out: [number, number, number][] = []; for (let x = -27; x <= 27; x += 6) for (const z of [-7, -1, 5]) out.push([x, 7.2, z]); return out }, [])
  const body = useMemo(() => shell([[0.3, 0], [0.26, 0.12], [0.1, 0.3], [0.06, 0.42]], 0.01), [])
  return <group>
    {pos.map((p, i) => <group key={i} position={p}>
      <mesh geometry={body} rotation-x={Math.PI} position={[0, 0.42, 0]}><meshStandardMaterial color="#3d4246" roughness={0.5} metalness={0.4} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.01, 0]} rotation-x={Math.PI / 2}><circleGeometry args={[0.26, 24]} /><meshBasicMaterial color="#fff6e6" toneMapped={false} /></mesh>
      <mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.006, 0.006, 0.8, 4]} /><meshStandardMaterial color="#222" /></mesh>
    </group>)}
  </group>
}

/** 工作灯：跟着当前这一课，从前上方打下来；换课时慢慢挪过去 */
function Key({ aim }: { aim: [number, number, number] }) {
  const light = useRef<THREE.SpotLight>(null), fill = useRef<THREE.PointLight>(null), cur = useRef(new THREE.Vector3(...aim))
  const tgt = useMemo(() => new THREE.Object3D(), [])
  const goal = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, d) => {
    const l = light.current; if (!l) return
    goal.set(...aim)
    cur.current.lerp(goal, 1 - Math.exp(-Math.min(d, 1 / 30) / 0.45))
    const c = cur.current
    l.position.set(c.x - 1.6, 5.6, c.z + 3.2); tgt.position.copy(c); tgt.updateMatrixWorld()
    fill.current?.position.set(c.x + 2.2, 2.6, c.z + 3.4)
  })
  return <>
    <primitive object={tgt} />
    <spotLight ref={light} target={tgt} angle={0.55} penumbra={0.85} intensity={34} distance={16} decay={1.3} color="#fff3e2" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.008} />
    <pointLight ref={fill} intensity={5} distance={9} decay={1.4} color="#dfe8f2" />
  </>
}

/** 卷帘门：一道道横向的板条 */
function makeShutter() {
  const W = 128, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!
  for (let y = 0; y < H; y++) { const k = (y % 16) / 16, v = k < 0.15 ? 120 : k < 0.5 ? 196 : 176; g.fillStyle = `rgb(${v},${v + 3},${v + 6})`; g.fillRect(0, y, W, 1) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 8); return t
}

export function Hall({ aim }: { aim: [number, number, number] }) {
  const [cd, cn, cr] = useConcrete(60, 60)
  const tex = useMemo(() => {
    const clad = makeCladding(), wall = clad.map.clone(), wallB = clad.bump.clone(); wall.repeat.set(16, 1); wallB.repeat.set(16, 1); wall.needsUpdate = wallB.needsUpdate = true
    const ep = makeEpoxy().clone(); ep.repeat.set(14, 6); ep.needsUpdate = true
    return { wall, wallB, ep, shutter: makeShutter(),
      name: makeSign(['精密零件  质检车间'], '#24292d', '#ffd45c', 1400, 200),
      rule: makeBoard('质量方针', ['按批抽样，不挑不拣', '量具每天校零', '超差件挂红牌隔离', '记录真实，数据可查'], '#2a6f9e'),
      safe: makeBoard('安全生产', ['走黄线内通道', '设备运转不伸手', '戴好手套', '行车下面不站人'], '#c0392b') }
  }, [])
  const geo = useMemo(() => ({ frame: mergeParts(frameParts()), crane: mergeParts(craneParts()), props: mergeParts(propParts()) }), [])
  const H = HALL
  const wallMat = <meshStandardMaterial map={tex.wall} bumpMap={tex.wallB} bumpScale={2} roughness={0.55} metalness={0.15} color="#c9cdce" />
  const lines: [number, number, number, number][] = [[0, 9.4, 56, 0.1], [0, 10.6, 56, 0.1], [0, -10.2, 56, 0.1], [-29.0, 0, 0.1, 19], [29.0, 0, 0.1, 19]]
  return (
    <group>
      <hemisphereLight args={['#e8eef2', '#5d5c56', 0.5]} />
      <Key aim={aim} />
      {/* 厂区地面和车间的环氧地坪 */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 0]} receiveShadow><planeGeometry args={[400, 400]} /><meshStandardMaterial map={cd} normalMap={cn} roughnessMap={cr} color="#a7a59c" /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.002, 0]} receiveShadow><planeGeometry args={[H.x1 - H.x0, H.z1 - H.z0]} /><meshStandardMaterial map={tex.ep} roughness={0.34} metalness={0.05} /></mesh>
      {lines.map(([cx, cz, w, d], i) => <mesh key={i} rotation-x={-Math.PI / 2} position={[cx, 0.004, cz]}><planeGeometry args={[w, d]} /><meshStandardMaterial color="#e2b62a" roughness={0.5} /></mesh>)}
      {/* 各处器材脚下一块浅黄的作业区 */}
      {[POS.gauge, POS.check, POS.sorter, POS.board].map((p, i) => <mesh key={i} rotation-x={-Math.PI / 2} position={[p.x, 0.003, p.z]}><planeGeometry args={[3.6, 2.6]} /><meshStandardMaterial color="#e2b62a" roughness={0.5} transparent opacity={0.12} /></mesh>)}
      {/* 北、西、东三面墙；墙根一道 1.2 m 高的混凝土墙裙 */}
      <mesh position={[0, H.h / 2, H.z0]}><planeGeometry args={[H.x1 - H.x0, H.h]} />{wallMat}</mesh>
      <mesh position={[H.x0, H.h / 2, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[H.z1 - H.z0, H.h]} />{wallMat}</mesh>
      <mesh position={[H.x1, H.h / 2, 0]} rotation-y={-Math.PI / 2}><planeGeometry args={[H.z1 - H.z0, H.h]} />{wallMat}</mesh>
      <mesh position={[0, 0.6, H.z0 + 0.06]} receiveShadow><boxGeometry args={[H.x1 - H.x0, 1.2, 0.12]} /><meshStandardMaterial color="#9d9c95" roughness={0.9} /></mesh>
      <mesh position={[H.x0 + 0.06, 0.6, 0]} receiveShadow><boxGeometry args={[0.12, 1.2, H.z1 - H.z0]} /><meshStandardMaterial color="#9d9c95" roughness={0.9} /></mesh>
      <mesh position={[H.x1 - 0.06, 0.6, 0]} receiveShadow><boxGeometry args={[0.12, 1.2, H.z1 - H.z0]} /><meshStandardMaterial color="#9d9c95" roughness={0.9} /></mesh>
      {/* 南面敞开：只留一道矮的防撞墙裙 */}
      <mesh position={[0, 0.3, H.z1 - 0.06]} receiveShadow castShadow><boxGeometry args={[H.x1 - H.x0, 0.6, 0.12]} /><meshStandardMaterial color="#c9b13a" roughness={0.7} /></mesh>
      {/* 北墙高处一条采光窗，窗框 */}
      <mesh position={[0, 4.7, H.z0 + 0.02]}><planeGeometry args={[H.x1 - H.x0 - 2, 1.4]} /><meshBasicMaterial color="#dde8ef" toneMapped={false} /></mesh>
      {Array.from({ length: 30 }, (_, i) => <mesh key={i} position={[-29 + i * 2, 4.7, H.z0 + 0.05]}><boxGeometry args={[0.08, 1.46, 0.06]} /><meshStandardMaterial color="#56636c" /></mesh>)}
      <mesh position={[0, 4.7 - 0.73, H.z0 + 0.06]}><boxGeometry args={[H.x1 - H.x0 - 2, 0.08, 0.1]} /><meshStandardMaterial color="#56636c" /></mesh>
      {/* 西头两扇卷帘门，东头成品库的门 */}
      {[-6.5, 2.5].map(z => <group key={z}>
        <mesh position={[H.x0 + 0.05, 2.2, z]} rotation-y={Math.PI / 2}><planeGeometry args={[4, 4.4]} /><meshStandardMaterial map={tex.shutter} roughness={0.5} metalness={0.4} /></mesh>
        <mesh position={[H.x0 + 0.15, 4.55, z]}><boxGeometry args={[0.3, 0.5, 4.3]} /><meshStandardMaterial color="#8e979c" metalness={0.5} roughness={0.4} /></mesh>
      </group>)}
      <mesh position={[H.x1 - 0.05, 2.0, -3]} rotation-y={-Math.PI / 2}><planeGeometry args={[3.6, 4]} /><meshStandardMaterial map={tex.shutter} color="#d9dde0" roughness={0.5} metalness={0.4} /></mesh>
      {/* 屋面：只从里面看得见 */}
      {[-1, 1].map(sg => { const span = H.z1 - H.z0, len = Math.hypot(span / 2, RISE), a = Math.atan2(RISE, span / 2); return <mesh key={sg} position={[0, H.h + RISE / 2 + 0.25, sg * span / 4]} rotation-x={-Math.PI / 2 + sg * a}><planeGeometry args={[H.x1 - H.x0, len]} /><meshStandardMaterial map={tex.wall} color="#b9bdbe" roughness={0.6} side={THREE.BackSide} /></mesh> })}
      <mesh geometry={geo.frame} castShadow receiveShadow><Painted rough={0.5} metal={0.35} /></mesh>
      <mesh geometry={geo.crane} castShadow><Painted rough={0.45} metal={0.3} /></mesh>
      <mesh geometry={geo.props} castShadow receiveShadow><Painted rough={0.7} metal={0.1} /></mesh>
      <Lamps />
      <mesh position={[0, 7.45, H.z0 + 0.1]}><planeGeometry args={[8.4, 1.2]} /><meshStandardMaterial map={tex.name} roughness={0.6} /></mesh>
      <mesh position={[-20.5, 1.85, H.z0 + 0.13]}><planeGeometry args={[0.7, 0.98]} /><meshStandardMaterial map={tex.rule} roughness={0.8} /></mesh>
      <mesh position={[-19.6, 1.85, H.z0 + 0.13]}><planeGeometry args={[0.7, 0.98]} /><meshStandardMaterial map={tex.safe} roughness={0.8} /></mesh>
    </group>
  )
}
