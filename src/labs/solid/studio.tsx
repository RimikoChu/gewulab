// 建筑模型工作室：x −22 ~ −4，z −8 ~ 8，层高 4.5 m 的平屋顶房子。水泥地面，北墙一排图板和模型柜，南墙一排高窗，
// 东墙一道开着的三扇玻璃折叠门，门外就是工地。四张台子的台架也在这里（台上的器材由各课画）。
// 室内自己打光：顶上几排灯带和四盏对着台子的射灯。墙和屋顶不投影子，免得把阳光全挡掉。
import { memo, useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Metal, useConcrete } from '@/lab-kit'
import { makeGridPaper, makeMat, makePlaster, rng } from './mats'
import { DESK, toW } from './spots'

const X0 = -22, X1 = -4, Z0 = -8, Z1 = 8, H = 4.5, T = 0.25

/** 一张桌子的台架：四条腿、横撑、台面厚板。w、d 是台面的宽和深（m），台面顶在 y = 0 */
function Legs({ w, d, kind = 'steel', top = '#d8d4c8' }: { w: number; d: number; kind?: 'steel' | 'wood'; top?: string }) {
  const legs = useMemo(() => {
    const L: THREE.BufferGeometry[] = []
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const g = new THREE.BoxGeometry(0.05, 0.86, 0.05); g.translate(sx * (w / 2 - 0.08), -0.47, sz * (d / 2 - 0.08)); L.push(g) }
    for (const sz of [-1, 1]) { const g = new THREE.BoxGeometry(w - 0.16, 0.04, 0.03); g.translate(0, -0.78, sz * (d / 2 - 0.08)); L.push(g) }
    for (const sx of [-1, 1]) { const g = new THREE.BoxGeometry(0.03, 0.04, d - 0.16); g.translate(sx * (w / 2 - 0.08), -0.78, 0); L.push(g) }
    return mergeGeometries(L)
  }, [w, d])
  return <group>
    <mesh geometry={legs} castShadow receiveShadow>{kind === 'steel' ? <Metal kind="steel" grain="brushed" rough={0.5} /> : <meshStandardMaterial color="#6b5440" roughness={0.8} />}</mesh>
    <RoundedBox args={[w, 0.04, d]} radius={0.01} smoothness={2} position={[0, -0.02, 0]} castShadow receiveShadow><meshStandardMaterial color={top} roughness={0.7} /></RoundedBox>
  </group>
}

/** 展开台：大桌，铺着绿色切割垫 */
function UnfoldDesk() {
  const mat = useMemo(() => { const t = makeMat().clone(); t.repeat.set(3.2 / 0.3, 1.8 / 0.3); t.needsUpdate = true; return t }, [])
  return <group position={DESK.one.o} rotation-y={DESK.one.f}>
    <Legs w={3.4} d={2.0} kind="wood" top="#8a6f52" />
    <mesh position={[0, 0.002, 0]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[3.2, 1.8]} /><meshStandardMaterial map={mat} roughness={0.85} /></mesh>
  </group>
}
/** 沙台：带挡边的不锈钢台 */
function SandDesk() {
  return <group position={DESK.two.o} rotation-y={DESK.two.f}>
    <Legs w={2.9} d={1.35} top="#a8aaad" />
    <mesh position={[0, 0.001, 0]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[2.86, 1.31]} /><Metal kind="stainless" grain="brushed" rough={0.35} /></mesh>
    {[[0, -0.665, 2.9, 0.02], [0, 0.665, 2.9, 0.02], [-1.44, 0, 0.02, 1.35], [1.44, 0, 0.02, 1.35]].map(([x, z, w, d], i) => <mesh key={i} position={[x, 0.03, z]} castShadow><boxGeometry args={[w, 0.06, d]} /><Metal kind="stainless" grain="brushed" rough={0.35} /></mesh>)}
  </group>
}
/** 切割台的台架：钢台面（台面本身和切割机由第 3 课画） */
function CutDesk() {
  return <group position={DESK.three.o} rotation-y={DESK.three.f}>
    <Legs w={1.5} d={1.1} top="#4a5057" />
  </group>
}
/** 东北角的工作台：木台面 */
function Bench() {
  return <group position={DESK.x.o} rotation-y={DESK.x.f}>
    <Legs w={2.2} d={1.2} kind="wood" top="#b08d62" />
  </group>
}

/** 北墙上的一排图板和模型柜 */
function NorthWall() {
  const paper = useMemo(() => makeGridPaper(), [])
  const r = rng(5)
  const models = useMemo(() => {
    const L: THREE.BufferGeometry[] = []
    for (let i = 0; i < 4; i++) for (let s = 0; s < 3; s++) {
      const n = 2 + Math.floor(r() * 3)
      for (let k = 0; k < n; k++) { const w = 0.08 + r() * 0.12, h = 0.06 + r() * 0.2, g = new THREE.BoxGeometry(w, h, 0.12); g.translate(-0.4 + k * 0.28 + r() * 0.05, s * 0.55 + 0.04 + h / 2, 0); g.translate(-20.2 + i * 1.3, 0.9, Z0 + 0.4); L.push(g) }
    }
    return mergeGeometries(L)
  }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  return <group>
    {/* 模型柜：西半边四只 */}
    {Array.from({ length: 4 }, (_, i) => <group key={i} position={[-20.2 + i * 1.3, 0, Z0 + 0.4]}>
      <RoundedBox args={[1.2, 2.4, 0.5]} radius={0.02} position={[0, 1.2, 0]} castShadow receiveShadow><meshStandardMaterial color="#e8e6df" roughness={0.6} /></RoundedBox>
      {[0.9, 1.45, 2.0].map(y => <mesh key={y} position={[0, y - 0.02, 0.05]}><boxGeometry args={[1.1, 0.02, 0.4]} /><meshStandardMaterial color="#cfccc4" roughness={0.6} /></mesh>)}
      <mesh position={[0, 1.5, 0.255]}><boxGeometry args={[1.12, 1.6, 0.01]} /><meshStandardMaterial color="#cfe3e8" roughness={0.05} transparent opacity={0.18} /></mesh>
    </group>)}
    <mesh geometry={models} castShadow><meshStandardMaterial color="#f4f2ec" roughness={0.75} /></mesh>
    {/* 图板：东半边一排斜放的图板，上面钉着图纸 */}
    {Array.from({ length: 4 }, (_, i) => <group key={i} position={[-14 + i * 2.1, 1.65, Z0 + 0.22]} rotation-x={-0.08}>
      <RoundedBox args={[1.8, 1.25, 0.04]} radius={0.01} castShadow><meshStandardMaterial color="#b89a72" roughness={0.7} /></RoundedBox>
      <mesh position={[0, 0, 0.022]}><planeGeometry args={[1.6, 1.08]} /><meshStandardMaterial map={paper} roughness={0.9} /></mesh>
      <mesh position={[0.2 - i * 0.1, 0.05, 0.024]}><planeGeometry args={[0.6, 0.02]} /><meshBasicMaterial color="#2b3a48" /></mesh>
    </group>)}
  </group>
}

/** 一盏从顶上斜照台面的射灯 */
function SpotOn({ at }: { at: [number, number, number] }) {
  const target = useMemo(() => { const o = new THREE.Object3D(); o.position.set(...at); o.updateMatrixWorld(); return o }, [at[0], at[1], at[2]])   // eslint-disable-line react-hooks/exhaustive-deps
  return <><primitive object={target} /><spotLight position={[at[0] + 0.6, 4.1, at[2] + 0.8]} target={target} angle={0.62} penumbra={0.8} intensity={22} distance={9} decay={1.6} color="#fff1dc" /></>
}

export const Studio = memo(function Studio() {
  const [d, n, r] = useConcrete(9, 8)
  const plaster = useMemo(() => { const t = makePlaster().clone(); t.repeat.set(6, 2); t.needsUpdate = true; return t }, [])
  const wallMat = <meshStandardMaterial map={plaster} color="#e9e6de" roughness={0.9} />
  // 墙：西墙整片；北墙整片；南墙下半实、上面一排高窗；东墙中间开一道 5 m 宽的门洞
  const walls = useMemo(() => {
    const L: THREE.BufferGeometry[] = []
    const b = (w: number, h: number, dd: number, x: number, y: number, z: number) => { const g = new THREE.BoxGeometry(w, h, dd); g.translate(x, y, z); L.push(g) }
    b(T, H, Z1 - Z0 + T, X0, H / 2, 0)
    b(X1 - X0, H, T, (X0 + X1) / 2, H / 2, Z0)
    b(X1 - X0, 2.9, T, (X0 + X1) / 2, 1.45, Z1)
    b(X1 - X0, 0.35, T, (X0 + X1) / 2, H - 0.175, Z1)
    for (let x = X0 + 2; x < X1; x += 3) b(0.3, 1.25, T, x, 3.525, Z1)
    b(T, H, Z1 - 2.6, X1, H / 2, (Z1 + 2.6) / 2)
    b(T, H, -2.6 - Z0, X1, H / 2, (Z0 - 2.6) / 2)
    b(T, H - 3.3, 5.2, X1, (H + 3.3) / 2, 0)
    return mergeGeometries(L)
  }, [])
  return <group>
    {/* 水泥地面 */}
    <mesh rotation-x={-Math.PI / 2} position={[(X0 + X1) / 2, 0.012, 0]} receiveShadow><planeGeometry args={[X1 - X0, Z1 - Z0]} /><meshStandardMaterial map={d} normalMap={n} roughnessMap={r} color="#a9a69e" roughness={0.75} /></mesh>
    <mesh geometry={walls} receiveShadow>{wallMat}</mesh>
    {/* 踢脚线 */}
    <mesh position={[(X0 + X1) / 2, 0.06, Z0 + 0.13]}><boxGeometry args={[X1 - X0, 0.12, 0.02]} /><meshStandardMaterial color="#5a5e62" roughness={0.6} /></mesh>
    {/* 屋顶：外面看是一块平板，里面看是顶棚 */}
    <mesh position={[(X0 + X1) / 2, H + 0.15, 0]} receiveShadow><boxGeometry args={[X1 - X0 + 0.5, 0.3, Z1 - Z0 + 0.5]} /><meshStandardMaterial color="#c9c6bd" roughness={0.9} /></mesh>
    <mesh position={[(X0 + X1) / 2, H + 0.4, 0]}><boxGeometry args={[X1 - X0 + 0.7, 0.2, Z1 - Z0 + 0.7]} /><meshStandardMaterial color="#8d8a83" roughness={0.9} /></mesh>
    {/* 南墙高窗：外面的天光 */}
    {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[X0 + 3.5 + i * 3, 3.525, Z1 - 0.02]} rotation-y={Math.PI}><planeGeometry args={[2.7, 1.25]} /><meshBasicMaterial color="#cfe2f0" toneMapped={false} /></mesh>)}
    {/* 顶上的灯带 */}
    {[-19, -15, -11, -7].map(x => [-4.5, 0, 4.5].map(z => <group key={`${x}${z}`} position={[x, H - 0.25, z]}>
      <mesh><boxGeometry args={[0.16, 0.06, 2.4]} /><meshStandardMaterial color="#3a3f44" metalness={0.5} roughness={0.5} /></mesh>
      <mesh position={[0, -0.032, 0]} rotation-x={Math.PI / 2}><planeGeometry args={[0.12, 2.3]} /><meshBasicMaterial color="#fff6e6" toneMapped={false} /></mesh>
    </group>))}
    {/* 门洞两边折起来的玻璃门 */}
    {[-1, 1].map(s => <group key={s} position={[X1 + 0.2, 0, s * 2.45]}>
      {[0, 1, 2].map(k => <group key={k} position={[0.05 + k * 0.06, 1.6, s * (0.0 - k * 0.04)]} rotation-y={s * (0.9 + k * 0.05)}>
        <mesh position={[0.4, 0, 0]}><boxGeometry args={[0.8, 3.2, 0.04]} /><meshStandardMaterial color="#cfe3e8" roughness={0.05} metalness={0.1} transparent opacity={0.22} /></mesh>
        {[-1.59, 1.59].map(y => <mesh key={y} position={[0.4, y, 0]}><boxGeometry args={[0.84, 0.05, 0.05]} /><meshStandardMaterial color="#2e3338" metalness={0.6} roughness={0.4} /></mesh>)}
        {[0.0, 0.8].map(x => <mesh key={x} position={[x, 0, 0]}><boxGeometry args={[0.05, 3.24, 0.05]} /><meshStandardMaterial color="#2e3338" metalness={0.6} roughness={0.4} /></mesh>)}
      </group>)}
    </group>)}
    <mesh position={[X1, 3.3, 0]}><boxGeometry args={[0.3, 0.08, 5.2]} /><meshStandardMaterial color="#2e3338" metalness={0.6} roughness={0.4} /></mesh>
    <NorthWall />
    <UnfoldDesk />
    <SandDesk />
    <CutDesk />
    <Bench />
    {/* 对着四张台子的射灯 */}
    {[DESK.one, DESK.two, DESK.three, DESK.x].map((dk, i) => <SpotOn key={i} at={toW(dk, [0, 0, 0])} />)}
    <pointLight position={[-13, 3.6, 0]} intensity={18} distance={18} decay={1.3} color="#ffeedd" />
    <pointLight position={[-19, 3.6, 0]} intensity={10} distance={12} decay={1.3} color="#fff3e6" />
    <pointLight position={[-7, 3.6, -4]} intensity={10} distance={12} decay={1.3} color="#fff3e6" />
  </group>
})
