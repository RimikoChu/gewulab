// 第 2 课的器材：沙台上的一组透明亚克力容器、一箱细沙、一只铲子、一道水平光幕架。台面坐标按分米（x 向右，y 向上，z 朝镜头）。
// 前排从左到右：圆柱筒（r 3，高 4，外壁三道刻线）、圆台杯（下 3 上 1.5，高 2）、半球碗（R 3，在环形底座上）、等高圆柱筒（R 3，高 3，筒里立着一只尖朝上的磨砂圆锥）。
// 后排：沙箱、插在支架里的圆锥杯（r 3，高 4，尖朝下）。右边是光幕架：立柱上一只能升降的线激光器，打出一片水平的青光。
// 半球碗和等高圆柱筒都垫高 0.3 dm，两个口沿在同一高度，光幕离口沿往下 d，两边一起切。
import { useMemo, type ReactNode } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, lathe, shell, type RY } from '@/lab-kit'
import { Glove } from './gear'
import { Arc, C, Dash, Seg } from './marks'
import { makeSand, makeScale } from './mats'
import { DESK } from './spots'
import type { V3 } from './physics'

const cl = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
/** 各件的位置（dm） */
export const P2 = { tube: [-9, 0, 2.5] as V3, frus: [-2.5, 0, 2.5] as V3, bowl: [3.6, 0, 2.5] as V3, ring: [9.9, 0, 2.5] as V3, cup: [-4.5, 0, -3] as V3, box: [2.8, 0, -4.2] as V3, pole: [13.3, 0, -0.5] as V3 }
/** 半球碗和等高圆柱筒的口沿高度 */
export const RIM = 3.3
const T = 0.06            // 亚克力壁厚（dm），看得见的厚度
const CUP_Y = 1.0         // 圆锥杯在支架里时，杯尖离台面的高度

function Acrylic({ geo, frost = false }: { geo: THREE.BufferGeometry; frost?: boolean }) {
  return <mesh geometry={geo} renderOrder={6}><meshStandardMaterial color={frost ? '#e8ecee' : '#e4f4f8'} roughness={frost ? 0.55 : 0.04} metalness={0} transparent opacity={frost ? 0.85 : 0.2} depthWrite={false} envMapIntensity={1.6} side={THREE.DoubleSide} /></mesh>
}
function useSandMat() {
  const map = useMemo(() => { const t = makeSand().clone(); t.repeat.set(2, 2); t.needsUpdate = true; return t }, [])
  return <meshStandardMaterial map={map} color="#e2c892" roughness={1} />
}
/** 一块沙：按截面线车出来的实体 */
function Sand({ prof, y = 0 }: { prof: RY[]; y?: number }) {
  const m = useSandMat()
  const geo = useMemo(() => (prof.length > 2 ? lathe(prof, { segs: 48, closed: false, crease: 50 }) : null), [JSON.stringify(prof)])   // eslint-disable-line react-hooks/exhaustive-deps
  return geo ? <mesh geometry={geo} position={[0, y, 0]} castShadow receiveShadow>{m}</mesh> : null
}

// ---------- 容器 ----------
const TUBE = shell([[0, 0], [3, 0], [3, 4]], T)
const RING = shell([[0, 0], [3, 0], [3, 3]], T)
const CUPG = shell([[0, 0], [3, 4], [3.06, 4.06]], T)
const BOWL = (() => { const p: RY[] = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI / 2; p.push([3 * Math.sin(a), 3 - 3 * Math.cos(a)]) } return shell(p, T) })()
const FRUS = shell([[0, 0], [3, 0], [1.5, 2]], T)
const CONE_IN = lathe([[0, 3], [3 - T, 0], [0, 0]], { segs: 64, closed: true })

/** 圆柱筒外壁上的刻线：三等分 */
function Marks() {
  return <group>{[4 / 3, 8 / 3].map(h => <mesh key={h} position={[0, h, 0]}><cylinderGeometry args={[3.012, 3.012, 0.04, 64, 1, true]} /><meshBasicMaterial color="#20303a" side={THREE.DoubleSide} /></mesh>)}</group>
}

/** 圆柱筒里的沙：level 是沙面高度（dm） */
function TubeSand({ level }: { level: number }) {
  const r = 3 - T
  return level > 0.01 ? <Sand prof={[[0, 0.02], [r, 0.02], [r, level], [0, level]]} /> : null
}
/** 圆锥杯里的沙（杯尖朝下，原点在杯尖）：k 是还剩几成 */
function CupSand({ k }: { k: number }) {
  const h = 4 * Math.cbrt(Math.max(0, k)), r = 3 * h / 4 - T
  return k > 0.01 ? <Sand prof={[[0, T * 1.6], [Math.max(0.01, r), h], [0, h]]} /> : null
}
/** 半球碗里的沙（碗底在原点）：k 是还剩几成，沙面高度按体积反算 */
function BowlSand({ k }: { k: number }) {
  // 球冠体积 π h² (3R − h) / 3，R = 3：二分法求沙面高度
  const V = k * 18 * Math.PI
  let lo = 0, hi = 3; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (Math.PI * m * m * (9 - m) / 3 < V) lo = m; else hi = m }
  const h = lo, p: RY[] = []
  if (h < 0.02) return null
  for (let i = 0; i <= 16; i++) { const y = T + (h - T) * i / 16; p.push([Math.sqrt(Math.max(0, 9 - (3 - y) ** 2)) - T, y]) }
  p.unshift([0, T]); p.push([0, h])
  return <Sand prof={p} />
}
/** 等高圆柱筒里、圆锥外的沙：level 是沙面高度 */
function RingSand({ level }: { level: number }) {
  if (level < 0.02) return null
  const r = 3 - T, p: RY[] = [[r, 0.02], [r, level], [Math.max(0.02, 3 - level - T * 0.5), level]]
  return <Sand prof={p} />
}
/** 圆台杯里的沙 */
function FrusSand({ level }: { level: number }) {
  if (level < 0.02) return null
  const r = (y: number) => 3 - 0.75 * y - T
  return <Sand prof={[[0, 0.02], [r(0), 0.02], [r(level), level], [0, level]]} />
}

/** 光幕架：立柱带刻度，横臂端头一只线激光器；on 时打出一片水平的青光，y 是光幕高度 */
function Curtain({ y, on }: { y: number; on: boolean }) {
  const scale = makeScale(6)
  return <group position={P2.pole}>
    <mesh position={[0, 0.1, 0]} castShadow><cylinderGeometry args={[1.0, 1.1, 0.2, 32]} /><Metal kind="iron" grain="cast" /></mesh>
    <mesh position={[0, 3.2, 0]} castShadow><cylinderGeometry args={[0.18, 0.18, 6.2, 20]} /><Metal kind="aluminum" grain="brushed" /></mesh>
    <mesh position={[-0.19, 3.2, 0]} rotation-y={-Math.PI / 2}><planeGeometry args={[0.3, 6]} /><meshStandardMaterial map={scale} roughness={0.6} /></mesh>
    <group position={[0, y, 0]}>
      <RoundedBox args={[0.6, 0.5, 0.6]} radius={0.08} castShadow><meshStandardMaterial color="#2b3036" roughness={0.5} /></RoundedBox>
      <mesh position={[-0.65, 0, 0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.16, 0.16, 0.8, 20]} /><Metal kind="aluminum" grain="turned" /></mesh>
      <mesh position={[-1.08, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.1, 0.1, 0.06, 20]} /><meshBasicMaterial color={on ? '#9ff6ff' : '#2b3036'} toneMapped={false} /></mesh>
    </group>
    {on && <mesh position={[-7.2, y, 3.0]} rotation-x={-Math.PI / 2} renderOrder={9}><planeGeometry args={[12.4, 7.2]} /><meshBasicMaterial color={C.plane} transparent opacity={0.14} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>}
  </group>
}

/** 沙箱：木框箱子里一箱细沙，插着一只不锈钢铲 */
function SandBox({ scoop }: { scoop: boolean }) {
  const m = useSandMat()
  return <group position={P2.box}>
    {[[0, -2, 4.6, 0.2], [0, 2, 4.6, 0.2], [-2.2, 0, 0.2, 4.2], [2.2, 0, 0.2, 4.2]].map(([x, z, w, d], i) => <RoundedBox key={i} args={[w, 2.2, d]} radius={0.05} position={[x, 1.1, z]} castShadow receiveShadow><meshStandardMaterial color="#8a6a45" roughness={0.8} /></RoundedBox>)}
    <mesh position={[0, 1.8, 0]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[4.2, 3.8, 24, 24]} />{m}</mesh>
    <mesh position={[0.5, 1.95, 0.3]} scale={[1.6, 0.35, 1.2]}><sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />{m}</mesh>
    {scoop && <group position={[-1.0, 2.1, -0.6]} rotation={[0.35, 0.6, -0.5]}><Scoop /></group>}
  </group>
}
/** 不锈钢小铲：半圆的铲斗加一根柄 */
const SCOOP = lathe([[0, 0], [0.75, 0.05], [0.8, 0.55], [0.74, 0.55], [0.69, 0.1], [0, 0.06]], { segs: 32, closed: true })
function Scoop({ full = false }: { full?: boolean }) {
  return <group>
    <mesh geometry={SCOOP} rotation-z={Math.PI / 2} scale={[1, 1, 1]} castShadow><Metal kind="stainless" grain="brushed" /></mesh>
    {full && <mesh position={[-0.3, 0, 0]} scale={[0.3, 0.6, 0.6]}><sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#e2c892" roughness={1} /></mesh>}
    <mesh position={[1.4, 0, 0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.13, 0.15, 1.6, 12]} /><meshStandardMaterial color="#2b2f33" roughness={0.6} /></mesh>
  </group>
}

/** 圆锥杯的支架：三条腿的环形架 */
function CupHolder() {
  return <group position={P2.cup}>
    <mesh position={[0, CUP_Y + 2.6, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[1.98, 0.08, 10, 48]} /><Metal kind="stainless" /></mesh>
    {[0, 1, 2].map(i => { const a = i / 3 * Math.PI * 2 + 0.5; return <mesh key={i} position={[2.05 * Math.cos(a), (CUP_Y + 2.6) / 2, 2.05 * Math.sin(a)]}><cylinderGeometry args={[0.07, 0.07, CUP_Y + 2.6, 10]} /><Metal kind="stainless" /></mesh> })}
  </group>
}

/** 一道沙流：从 a 落到 b */
function Stream({ a, b }: { a: V3; b: V3 }) {
  const m = useSandMat()
  const l = Math.max(0.01, a[1] - b[1])
  return <mesh position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]}><cylinderGeometry args={[0.12, 0.2, l, 10]} />{m}</mesh>
}

export type Group2 = 'cone' | 'hemi' | 'frus'
/**
 * 整张沙台。tube：圆柱筒里的沙面高度；pour：正在倒的那一次的进度（0–1）和倒的是哪件；
 * ring：等高圆柱筒里的沙面；bowl：碗里还剩几成；frus：圆台杯的沙面；cut：光幕离口沿多深（null 不开光幕）
 */
export interface SandState { tube: number; ring: number; bowl: number; frus: number; pour: number; src: 'cup' | 'bowl' | 'scoop' | null; cut: number | null; tubeFrom?: number; showWhy?: boolean; showSmall?: boolean }
export const SAND0: SandState = { tube: 0, ring: 0, bowl: 1, frus: 0, pour: 0, src: null, cut: null }

export function SandSet({ s = SAND0 }: { s?: SandState }) {
  const p = s.pour, move = ease(cl(p / 0.3)), flow = cl((p - 0.3) / 0.45), back = ease(cl((p - 0.75) / 0.25)), there = move * (1 - back), tilt = ease(cl((p - 0.25) / 0.2)) * (1 - back)
  // 圆锥杯：从支架挪到圆柱筒上方，侧过来倒
  const cupHome: V3 = [P2.cup[0], CUP_Y, P2.cup[2]], cupAt: V3 = [P2.tube[0] + 2.6, 5.2, P2.tube[2]]
  const cupPos = s.src === 'cup' ? cupHome.map((v, i) => v + (cupAt[i] - v) * there) as V3 : cupHome
  const cupLeft = s.src === 'cup' ? 1 - flow : 1
  // 半球碗：从底座挪到等高圆柱筒上方
  const bowlHome: V3 = [P2.bowl[0], 0.3, P2.bowl[2]], bowlAt: V3 = [P2.ring[0] - 2.4, 4.6, P2.ring[2]]
  const bowlPos = s.src === 'bowl' ? bowlHome.map((v, i) => v + (bowlAt[i] - v) * there) as V3 : bowlHome
  // 铲子：从沙箱到圆台杯上方
  const scoopHome: V3 = [P2.box[0] + 0.5, 3.2, P2.box[2] + 0.5], scoopAt: V3 = [P2.frus[0] + 1.6, 4.2, P2.frus[2]]
  const scoopPos = scoopHome.map((v, i) => v + (scoopAt[i] - v) * there) as V3
  const flowing = flow > 0.02 && flow < 0.98
  const d = s.cut, cy = d === null ? 0 : RIM - d
  let sections: ReactNode = null
  if (d !== null) {
    const rr = Math.sqrt(Math.max(0, 9 - d * d))
    sections = <>
      <group position={[P2.bowl[0], cy, P2.bowl[2]]}>
        <mesh rotation-x={-Math.PI / 2} renderOrder={30}><circleGeometry args={[rr, 64]} /><meshBasicMaterial color={C.face} transparent opacity={0.85} depthTest={false} toneMapped={false} side={THREE.DoubleSide} /></mesh>
        {s.showWhy && <>
          <Seg a={[0, RIM - cy, 0]} b={[0, 0.02, 0]} r={0.05} color={C.aux} />
          <Seg a={[0, 0.02, 0]} b={[rr, 0.02, 0]} r={0.06} color={C.line} />
          <Seg a={[0, RIM - cy, 0]} b={[rr, 0.02, 0]} r={0.05} color={C.normal} />
        </>}
      </group>
      <group position={[P2.ring[0], cy, P2.ring[2]]}>
        <mesh rotation-x={-Math.PI / 2} renderOrder={30}><ringGeometry args={[d, 3, 64]} /><meshBasicMaterial color={C.face} transparent opacity={0.85} depthTest={false} toneMapped={false} side={THREE.DoubleSide} /></mesh>
        {s.showWhy && <Seg a={[0, 0.02, 0]} b={[d, 0.02, 0]} r={0.06} color={C.normal} />}
      </group>
    </>
  }
  return <group position={DESK.two.o} rotation-y={DESK.two.f} scale={0.1}>
    {/* 圆柱筒 */}
    <group position={P2.tube}><Acrylic geo={TUBE} /><Marks /><TubeSand level={s.tube} /></group>
    {/* 圆锥杯和支架 */}
    <CupHolder />
    <group position={cupPos} rotation-z={s.src === 'cup' ? tilt * 1.9 : 0}><Acrylic geo={CUPG} /><CupSand k={cupLeft} />
      {s.src === 'cup' && there > 0.05 && <group position={[2.35, 2.9, 0]} rotation-z={-Math.PI / 2 - 0.65} scale={10}><Glove arm={0.22} /></group>}
    </group>
    {s.src === 'cup' && flowing && <Stream a={[P2.tube[0] + 0.3, 4.6, P2.tube[2]]} b={[P2.tube[0] + 0.3, Math.max(0.1, s.tube), P2.tube[2]]} />}
    {/* 圆台杯 */}
    <group position={P2.frus}><Acrylic geo={FRUS} /><FrusSand level={s.frus} />
      {s.showSmall && <>{[0, 1, 2, 3].map(i => { const a = i * Math.PI / 2 + 0.4; return <Dash key={i} a={[1.5 * Math.cos(a), 2, 1.5 * Math.sin(a)]} b={[0, 4, 0]} r={0.035} gap={0.3} /> })}<Arc o={[0, 2, 0]} u={[1, 0, 0]} v={[0, 0, 1]} r={1.5} a1={Math.PI * 2} w={0.05} color={C.aux} opacity={0.8} /></>}
    </group>
    {s.src === 'scoop' && flowing && <Stream a={[P2.frus[0] + 0.4, 3.9, P2.frus[2]]} b={[P2.frus[0] + 0.4, Math.max(0.1, s.frus), P2.frus[2]]} />}
    {/* 半球碗和环形底座 */}
    <group position={P2.bowl}><mesh position={[0, 0.15, 0]} castShadow><cylinderGeometry args={[1.6, 1.8, 0.3, 40, 1, true]} /><meshStandardMaterial color="#cfd6da" roughness={0.3} side={THREE.DoubleSide} /></mesh></group>
    <group position={bowlPos} rotation-z={s.src === 'bowl' ? tilt * 1.7 : 0}><Acrylic geo={BOWL} /><BowlSand k={s.bowl} />
      {s.src === 'bowl' && there > 0.05 && <group position={[3.25, 2.0, 0]} rotation-z={-Math.PI / 2 - 0.2} scale={10}><Glove arm={0.22} /></group>}
    </group>
    {s.src === 'bowl' && flowing && <Stream a={[P2.ring[0] - 0.4, 4.0, P2.ring[2]]} b={[P2.ring[0] - 0.4, 0.3 + Math.max(0.1, s.ring), P2.ring[2]]} />}
    {/* 等高圆柱筒、筒里的磨砂圆锥 */}
    <group position={P2.ring}>
      <mesh position={[0, 0.15, 0]} castShadow receiveShadow><cylinderGeometry args={[3.3, 3.3, 0.3, 48]} /><meshStandardMaterial color="#cfd6da" roughness={0.3} /></mesh>
      <group position={[0, 0.3, 0]}><Acrylic geo={RING} /><mesh geometry={CONE_IN} renderOrder={5}><meshStandardMaterial color="#e9edf0" roughness={0.6} transparent opacity={0.92} side={THREE.DoubleSide} /></mesh><RingSand level={s.ring} /></group>
    </group>
    {sections}
    <SandBox scoop={s.src !== 'scoop' || p <= 0.001 || p >= 0.999} />
    {s.src === 'scoop' && p > 0.001 && p < 0.999 && <group position={scoopPos} rotation-z={-tilt * 1.6}><Scoop full={flow < 0.5} /><group position={[1.7, 0, 0]} rotation={[0, 0, -Math.PI / 2]} scale={10}><Glove arm={0.2} /></group></group>}
    <Curtain y={d === null ? 4.5 : cy} on={d !== null} />
  </group>
}
