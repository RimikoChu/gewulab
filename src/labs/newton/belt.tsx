// 主分拣线的水平皮带机（第 7 课）、爬坡皮带（拓展 3）、跌落试验机（拓展 2）、调试间小实验台上的槽码和小车（拓展 1）。
// 尺寸按实物，单位是米。各自的原点写在说明里。
import { useMemo, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Led, Metal, disc } from '@/lab-kit'
import { Plate } from './gear'
import { beltTex, once, rep, ribTex } from './mats'
import { BELT, RAMP } from './physics'

const frame = <meshPhysicalMaterial color="#3d4650" roughness={0.45} clearcoat={0.4} clearcoatRoughness={0.3} />
const alu = <Metal kind="aluminum" grain="brushed" rough={0.42} />
export const BW = 0.8

/** 皮带面：贴图沿皮带方向滚动，off 是皮带已经走过的距离（m） */
function BeltSurface({ len, off, tex, per = 0.5, width = BW }: { len: number; off: RefObject<number>; tex: THREE.Texture; per?: number; width?: number }) {
  const t = useMemo(() => { const c = rep(tex, 1, len / per); c.rotation = Math.PI / 2; c.center.set(0.5, 0.5); return c }, [tex, len, per])
  useFrame(() => { t.offset.x = -(off.current ?? 0) / per })
  return <mesh position={[len / 2, 0, 0]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[len, width]} /><meshStandardMaterial map={t} roughness={0.75} /></mesh>
}

/** 水平皮带机：原点在上包点的皮带面上，皮带向 +x 走，出口在 x = 5。off：皮带走过的距离；speed：调速面板上的读数 */
export function BeltLine({ off, speed }: { off: RefObject<number>; speed: string }) {
  const L = BELT.L, H = 0.8
  return <group>
    <BeltSurface len={L + 0.3} off={off} tex={beltTex()} />
    <group position-x={-0.15}>
      {/* 两侧的铝型材机架、两端的滚筒、下面回程的皮带 */}
      {[-1, 1].map(s => <mesh key={s} position={[(L + 0.6) / 2 - 0.15, -0.07, s * (BW / 2 + 0.03)]} castShadow receiveShadow><boxGeometry args={[L + 0.6, 0.16, 0.05]} />{alu}</mesh>)}
      {[-0.05, L + 0.35].map(x => <mesh key={x} position={[x, -0.06, 0]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.06, 0.06, BW, 28]} /><Metal kind="steel" grain="turned" /></mesh>)}
      <mesh position={[L / 2 + 0.15, -0.13, 0]}><boxGeometry args={[L + 0.4, 0.01, BW - 0.02]} /><meshStandardMaterial color="#202326" roughness={0.8} /></mesh>
      {/* 支腿 */}
      {[0.2, L / 2, L + 0.1].map(x => [-1, 1].map(s => <group key={`${x}${s}`} position={[x, 0, s * (BW / 2 + 0.03)]}>
        <mesh position-y={-H / 2 - 0.07} castShadow><boxGeometry args={[0.05, H - 0.14, 0.05]} />{alu}</mesh>
        <mesh position-y={-H + 0.01}><cylinderGeometry args={[0.04, 0.045, 0.02, 16]} /><meshStandardMaterial color="#1b1d1f" roughness={0.8} /></mesh>
      </group>))}
      {[0.2, L / 2, L + 0.1].map(x => <mesh key={x} position={[x, -0.5, 0]}><boxGeometry args={[0.04, 0.04, BW + 0.06]} />{alu}</mesh>)}
      {/* 北侧的挡边（南侧敞开，镜头这一侧） */}
      <mesh position={[(L + 0.6) / 2 - 0.15, 0.1, -BW / 2 - 0.04]} castShadow><boxGeometry args={[L + 0.6, 0.18, 0.02]} /><Metal kind="stainless" grain="brushed" /></mesh>
      {/* 调速面板：装在出口一端的支腿上 */}
      <group position={[L + 0.1, -0.25, BW / 2 + 0.12]}>
        <RoundedBox args={[0.3, 0.34, 0.12]} radius={0.015} smoothness={2} castShadow><meshPhysicalMaterial color="#e9e7e1" roughness={0.45} clearcoat={0.3} /></RoundedBox>
        <Led text={speed} w={0.22} h={0.08} position={[0, 0.07, 0.061]} />
        <Plate lines={['带速 m/s']} w={0.16} h={0.035} position={[0, 0.0, 0.061]} />
        <mesh position={[-0.06, -0.09, 0.07]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.025, 0.025, 0.03, 20]} /><meshStandardMaterial color="#c43a31" roughness={0.4} /></mesh>
        <mesh position={[0.06, -0.09, 0.07]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.02, 0.02, 0.03, 20]} /><meshStandardMaterial color="#2f8f5a" roughness={0.4} /></mesh>
      </group>
    </group>
    {/* 入口一段无动力滚筒台 */}
    <group position-x={-1.75}>
      {Array.from({ length: 16 }, (_, i) => <mesh key={i} position={[0.05 + i * 0.1, -0.035, 0]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.024, 0.024, BW - 0.04, 16]} /><Metal kind="zinc" grain="turned" /></mesh>)}
      {[-1, 1].map(s => <mesh key={s} position={[0.8, -0.05, s * (BW / 2 + 0.01)]} castShadow><boxGeometry args={[1.65, 0.12, 0.03]} />{frame}</mesh>)}
      {[0.1, 1.5].map(x => [-1, 1].map(s => <mesh key={`${x}${s}`} position={[x, -0.45, s * (BW / 2 + 0.01)]} castShadow><boxGeometry args={[0.04, 0.72, 0.04]} />{frame}</mesh>))}
    </group>
    {/* 出口：一段斜溜板通到格口下的笼车 */}
    <group position={[L + 0.35, -0.08, 0]}>
      <mesh position={[0.45, -0.18, 0]} rotation-z={-0.42} castShadow receiveShadow><boxGeometry args={[1.0, 0.02, BW]} /><Metal kind="stainless" grain="brushed" /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[0.45, -0.1, s * (BW / 2)]} rotation-z={-0.42}><boxGeometry args={[1.0, 0.18, 0.02]} /><Metal kind="stainless" grain="brushed" /></mesh>)}
      <group position={[1.35, -H + 0.08, 0]}>
        {[-1, 1].flatMap(a => [-1, 1].map(b => <mesh key={`${a}${b}`} position={[a * 0.38, 0.4, b * 0.34]}><boxGeometry args={[0.03, 0.8, 0.03]} /><Metal kind="zinc" /></mesh>))}
        {[0.03, 0.4, 0.78].map(y => [-1, 1].map(b => <mesh key={`${y}${b}`} position={[0, y, b * 0.34]}><boxGeometry args={[0.78, 0.014, 0.014]} /><Metal kind="zinc" /></mesh>))}
        <mesh position-y={0.04}><boxGeometry args={[0.76, 0.03, 0.68]} /><Metal kind="zinc" /></mesh>
      </group>
    </group>
  </group>
}

/** 爬坡皮带：原点在下端的皮带面上，皮带沿 -x 向上爬（每走 24 m 升高 7 m）。ribbed：花纹皮带；off：皮带走过的距离 */
export const RAMP_A = Math.asin(RAMP.sin)
/** 爬坡皮带下端离地多高 */
export const RAMP_Y0 = 0.9
export function RampLine({ ribbed, off }: { ribbed: boolean; off: RefObject<number> }) {
  const L = 25.4
  return <group rotation-y={Math.PI}><group rotation-z={RAMP_A}>
    <BeltSurface len={L} off={off} tex={ribbed ? ribTex() : beltTex()} per={ribbed ? 0.25 : 0.5} width={0.7} />
    {[-1, 1].map(s => <mesh key={s} position={[L / 2, 0.02, s * 0.39]} castShadow><boxGeometry args={[L, 0.22, 0.04]} />{alu}</mesh>)}
    {[-1, 1].map(s => <mesh key={s} position={[L / 2, 0.45, s * 0.41]}><boxGeometry args={[L, 0.04, 0.04]} /><meshStandardMaterial color="#e2b52b" roughness={0.4} /></mesh>)}
    {Array.from({ length: 13 }, (_, i) => 0.6 + i * 2).map(x => [-1, 1].map(s => <mesh key={`${x}${s}`} position={[x, 0.25, s * 0.41]}><boxGeometry args={[0.03, 0.42, 0.03]} /><meshStandardMaterial color="#e2b52b" roughness={0.4} /></mesh>))}
    <mesh position={[0, -0.04, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.07, 0.07, 0.72, 24]} /><Metal kind="steel" grain="turned" /></mesh>
  </group>
    {/* 立柱：竖直地撑在地面上 */}
    {Array.from({ length: 6 }, (_, i) => 1.5 + i * 4.2).map(d => {
      const x = d * Math.cos(RAMP_A), y = d * Math.sin(RAMP_A)
      return [-1, 1].map(s => <mesh key={`${d}${s}`} position={[x, (y - 0.15 - RAMP_Y0) / 2, s * 0.36]} castShadow><boxGeometry args={[0.08, y - 0.15 + RAMP_Y0, 0.08]} />{frame}</mesh>)
    })}
  </group>
}

/** 跌落试验机：钢底板、立柱、沿导轨升降的托臂；托臂上是一台小平台秤和包裹。drop：托臂下落了多少（m）。原点在底板中心 */
const PAD = once(() => disc(0.3, 0.06, { chamfer: 0.01 }))
export function DropTester({ drop, reading, h = 0.8 }: { drop: number; reading: string; h?: number }) {
  const y = 0.32 + h - drop
  return <group>
    <mesh position-y={0.04} castShadow receiveShadow><boxGeometry args={[1.1, 0.08, 0.9]} /><Metal kind="steel" grain="cast" rough={0.5} /></mesh>
    <mesh geometry={PAD()} position={[0, 0.08, 0.05]}><meshStandardMaterial color="#2a5d9a" roughness={0.9} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * 0.32, 1.1, -0.32]} castShadow><boxGeometry args={[0.1, 2.1, 0.1]} />{frame}</mesh>)}
    <mesh position={[0, 2.15, -0.32]} castShadow><boxGeometry args={[0.9, 0.14, 0.14]} />{frame}</mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * 0.32, 1.1, -0.26]}><boxGeometry args={[0.03, 2.0, 0.02]} /><Metal kind="chrome" /></mesh>)}
    {/* 托臂和秤 */}
    <group position-y={y}>
      {[-1, 1].map(s => <mesh key={s} position={[s * 0.32, 0, -0.2]} castShadow><boxGeometry args={[0.14, 0.12, 0.14]} /><meshPhysicalMaterial color="#c43a31" roughness={0.35} clearcoat={0.5} /></mesh>)}
      <mesh position={[0, -0.03, 0.0]} castShadow receiveShadow><boxGeometry args={[0.74, 0.04, 0.5]} /><meshPhysicalMaterial color="#c43a31" roughness={0.35} clearcoat={0.5} /></mesh>
      <RoundedBox args={[0.4, 0.05, 0.36]} radius={0.01} smoothness={2} position={[0, 0.015, 0.05]} castShadow><Metal kind="stainless" grain="brushed" /></RoundedBox>
      <group position={[0.27, 0.06, 0.2]}>
        <RoundedBox args={[0.18, 0.1, 0.03]} radius={0.01} smoothness={2} castShadow><meshStandardMaterial color="#e9e7e1" roughness={0.5} /></RoundedBox>
        <Led text={reading} w={0.15} h={0.055} position={[0, 0, 0.016]} />
      </group>
    </group>
    <Plate lines={['跌落试验机']} w={0.5} h={0.1} position={[0, 0.04, 0.452]} />
  </group>
}
export const dropTop = (h = 0.8) => 0.32 + h + 0.04

/** 调试间小实验台上的一套：带滑轮的长木板、0.400 kg 的小车（车上一只拉力传感器）、细线、挂槽码的钩。原点在木板左端的台面上，木板沿 +x 长 1.2 m */
export const BOARD = { L: 1.2, h: 0.03, pulley: 1.22 }
export function HangerBoard({ x, drop, heavy, reading }: { x: number; drop: number; heavy: boolean; reading: string }) {
  const cartX = 0.12 + x, top = BOARD.h, py = top + 0.06
  const hookY = py - 0.12 - drop
  return <group>
    <mesh position={[BOARD.L / 2, top / 2, 0]} castShadow receiveShadow><boxGeometry args={[BOARD.L, top, 0.16]} /><meshStandardMaterial color="#c9a477" roughness={0.6} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[BOARD.L / 2, top + 0.006, s * 0.06]}><boxGeometry args={[BOARD.L, 0.012, 0.008]} /><Metal kind="aluminum" /></mesh>)}
    {/* 滑轮：夹在木板右端，伸出台边 */}
    <mesh position={[BOARD.L + 0.02, top / 2, 0]} castShadow><boxGeometry args={[0.04, 0.05, 0.08]} /><Metal kind="aluminum" grain="brushed" /></mesh>
    <mesh position={[BOARD.pulley, py, 0]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.03, 0.03, 0.012, 24]} /><meshStandardMaterial color="#2f2f33" roughness={0.4} /></mesh>
    <mesh position={[BOARD.pulley, py - 0.03, 0]} castShadow><boxGeometry args={[0.012, 0.07, 0.03]} /><Metal kind="aluminum" /></mesh>
    {/* 小车 */}
    <group position={[cartX, top + 0.012, 0]}>
      <RoundedBox args={[0.2, 0.035, 0.1]} radius={0.008} smoothness={2} position-y={0.025} castShadow><meshPhysicalMaterial color="#2f6fb8" roughness={0.35} clearcoat={0.5} /></RoundedBox>
      {[-1, 1].flatMap(a => [-1, 1].map(b => <mesh key={`${a}${b}`} position={[a * 0.07, 0.01, b * 0.055]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.014, 0.014, 0.008, 16]} /><meshStandardMaterial color="#111" /></mesh>))}
      <RoundedBox args={[0.06, 0.04, 0.05]} radius={0.006} smoothness={2} position={[0.07, 0.062, 0]} castShadow><meshStandardMaterial color="#e9e7e1" roughness={0.5} /></RoundedBox>
      <Led text={reading} w={0.05} h={0.022} position={[0.07, 0.064, 0.026]} />
    </group>
    {/* 细线：小车到滑轮顶，再竖直下来到钩 */}
    <mesh position={[(cartX + 0.1 + BOARD.pulley) / 2, py + 0.03, 0]} rotation-z={Math.PI / 2} scale-y={Math.max(0.01, BOARD.pulley - cartX - 0.1)}><cylinderGeometry args={[0.0012, 0.0012, 1, 4]} /><meshStandardMaterial color="#f4f1e6" /></mesh>
    <mesh position={[BOARD.pulley + 0.03, (py + hookY) / 2, 0]} scale-y={Math.max(0.01, py - hookY)}><cylinderGeometry args={[0.0012, 0.0012, 1, 4]} /><meshStandardMaterial color="#f4f1e6" /></mesh>
    {/* 槽码：一只钩和几片黄铜槽码 */}
    <group position={[BOARD.pulley + 0.03, hookY, 0]}>
      <mesh position-y={-0.01}><torusGeometry args={[0.008, 0.002, 6, 12]} /><Metal kind="steel" /></mesh>
      <mesh position-y={-0.05}><cylinderGeometry args={[0.003, 0.003, 0.07, 6]} /><Metal kind="steel" /></mesh>
      {Array.from({ length: heavy ? 5 : 1 }, (_, i) => <mesh key={i} position-y={-0.082 + i * 0.011} castShadow><cylinderGeometry args={[0.022, 0.022, 0.01, 24]} /><Metal kind="brass" grain="turned" /></mesh>)}
    </group>
  </group>
}
