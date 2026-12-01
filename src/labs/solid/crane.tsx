// 汽车吊：一台小型三轴汽车吊。车头在 +z，原点在车身中线、地面上。
// 车身：深灰底盘大梁、黄色车身分成驾驶室、工具箱、尾部平台几段，每个轮子有轮胎、钢轮毂和轮毂螺栓；驾驶室有挡风玻璃、侧窗、后视镜、大灯。
// 上车：转台、操作室、配重；四节伸缩吊臂（每节端头一圈套箍），臂头两只滑轮，变幅油缸。钢丝绳和吊钩在 site.tsx 的 Hook 里画。
import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { bolts, lathe, Metal } from '@/lab-kit'
import { Tube } from './gear'
import type { V3 } from './physics'

const YEL = '#e8b51e', GREY = '#2c3135'
const paint = (c = YEL) => <meshPhysicalMaterial color={c} roughness={0.34} metalness={0.15} clearcoat={0.6} clearcoatRoughness={0.25} />
const glass = <meshStandardMaterial color="#1c2a33" roughness={0.05} metalness={0.6} envMapIntensity={1.4} />

const TIRE = lathe([[0.3, -0.19], [0.47, -0.19], [0.53, -0.14], [0.55, 0], [0.53, 0.14], [0.47, 0.19], [0.3, 0.19]], { segs: 40, closed: true })
const RIM = lathe([[0, 0.2], [0.3, 0.2], [0.31, 0.16], [0.24, 0.1], [0.12, 0.12], [0.1, 0.17], [0, 0.17]], { segs: 32 })
const NUTS = bolts(8, 0.17, 0.04, 0.04)

/** 一个轮子：轴沿 x；side 为 1 时轮毂朝 +x */
function Wheel({ at, side }: { at: V3; side: 1 | -1 }) {
  return <group position={at} rotation-z={-side * Math.PI / 2}>
    <mesh geometry={TIRE} castShadow><meshStandardMaterial color="#1b1d1f" roughness={0.9} /></mesh>
    <mesh geometry={RIM}><Metal kind="steel" rough={0.45} /></mesh>
    <mesh geometry={NUTS} position={[0, 0.2, 0]}><Metal kind="zinc" /></mesh>
  </group>
}

/** 驾驶室：侧面轮廓拉伸出来，前面一块斜的挡风玻璃 */
function Cab() {
  const geo = useMemo(() => {
    const s = new THREE.Shape()
    ;([[0, 0], [1.9, 0], [1.95, 0.85], [1.62, 1.62], [0.12, 1.66], [0, 1.58]] as [number, number][]).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 2.3, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 })
    g.translate(0, 0, -1.15)
    return g
  }, [])
  const tilt = Math.atan2(1.62 - 0.85, 1.62 - 1.95)
  return <group rotation-y={-Math.PI / 2}>
    <mesh geometry={geo} castShadow receiveShadow>{paint()}</mesh>
    {/* 挡风玻璃 */}
    <mesh position={[1.8, 1.25, 0]} rotation-z={tilt - Math.PI / 2}><planeGeometry args={[0.8, 2.1]} />{glass}</mesh>
    {/* 两侧车窗 */}
    {[-1, 1].map(s => <mesh key={s} position={[0.95, 1.2, s * 1.2]} rotation-y={s > 0 ? 0 : Math.PI}><planeGeometry args={[1.1, 0.62]} />{glass}</mesh>)}
    {/* 门缝、门把手 */}
    {[-1, 1].map(s => <group key={s}>
      <mesh position={[0.15, 0.75, s * 1.2]}><boxGeometry args={[0.02, 1.3, 0.02]} /><meshStandardMaterial color="#6b5a20" /></mesh>
      <mesh position={[0.4, 0.82, s * 1.21]}><boxGeometry args={[0.18, 0.04, 0.03]} /><Metal kind="chrome" /></mesh>
      {/* 后视镜：支杆 + 镜壳 */}
      <Tube a={[1.7, 1.3, s * 1.2]} b={[1.85, 1.3, s * 1.55]} s={0.03} color="#202326" />
      <RoundedBox args={[0.08, 0.36, 0.2]} radius={0.03} position={[1.85, 1.2, s * 1.6]} castShadow><meshStandardMaterial color="#202326" roughness={0.5} /></RoundedBox>
    </group>)}
    {/* 前脸：保险杠、格栅、大灯 */}
    <mesh position={[2.0, 0.22, 0]} castShadow><boxGeometry args={[0.18, 0.32, 2.4]} /><meshStandardMaterial color={GREY} roughness={0.6} /></mesh>
    <mesh position={[1.97, 0.6, 0]}><boxGeometry args={[0.04, 0.32, 1.1]} /><meshStandardMaterial color="#1b1e20" roughness={0.5} /></mesh>
    {[-0.85, 0.85].map(z => <mesh key={z} position={[1.98, 0.62, z]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.11, 0.11, 0.05, 20]} /><meshStandardMaterial color="#fff8e0" emissive="#fff3c8" emissiveIntensity={0.4} /></mesh>)}
  </group>
}

/** 一节伸缩臂：宽 w、高 h，从 y0 到 y1（沿臂的方向），端头一圈套箍 */
function Section({ w, h, y0, y1, color = YEL }: { w: number; h: number; y0: number; y1: number; color?: string }) {
  return <group>
    <RoundedBox args={[w, y1 - y0, h]} radius={Math.min(w, h) * 0.12} smoothness={2} position={[0, (y0 + y1) / 2, 0]} castShadow>{paint(color)}</RoundedBox>
    <RoundedBox args={[w + 0.05, 0.12, h + 0.05]} radius={0.02} position={[0, y1 - 0.06, 0]} castShadow><meshStandardMaterial color={GREY} roughness={0.5} metalness={0.4} /></RoundedBox>
  </group>
}

export const PIVOT: V3 = [0.4, 3.1, 1.2]
/** tip：臂头滑轮的位置（世界坐标）；parked：开到场地西北角，臂收起 */
export function TruckCrane({ tip, parked = false }: { tip: V3; parked?: boolean }) {
  const off: V3 = parked ? [-1.6, 0, -9.5] : [0, 0, 0]
  const d = new THREE.Vector3(tip[0] - PIVOT[0], tip[1] - PIVOT[1], tip[2] - PIVOT[2]), l = d.length()
  const quat = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), [tip.join()])   // eslint-disable-line react-hooks/exhaustive-deps
  const yaw = Math.atan2(d.x, d.z)
  // 四节臂：第一节最粗，后面每节缩一圈；伸出的长度按臂长分
  const ends = [l * 0.34, l * 0.56, l * 0.78, l - 0.15]
  const secs = [0.62, 0.52, 0.43, 0.35].map((w, i) => ({ w, h: w * 1.15, y0: i === 0 ? -0.4 : ends[i - 1] - 0.7, y1: ends[i] }))
  return <group position={off}>
    <group position={[0, 0, 2]}>
      {/* 底盘大梁 */}
      {[-0.45, 0.45].map(x => <mesh key={x} position={[x, 0.78, -0.3]} castShadow><boxGeometry args={[0.18, 0.3, 8.6]} /><meshStandardMaterial color={GREY} roughness={0.6} metalness={0.3} /></mesh>)}
      {/* 驾驶室（车头朝 +z） */}
      <group position={[0, 0.95, 2.35]}><Cab /></group>
      {/* 车身：工具箱、上车平台、尾部，分段之间留缝 */}
      <RoundedBox args={[2.42, 0.62, 2.3]} radius={0.06} position={[0, 1.25, 0.95]} castShadow receiveShadow>{paint()}</RoundedBox>
      <RoundedBox args={[2.42, 0.62, 2.9]} radius={0.06} position={[0, 1.25, -1.7]} castShadow receiveShadow>{paint()}</RoundedBox>
      <RoundedBox args={[2.42, 0.5, 1.4]} radius={0.06} position={[0, 1.2, -3.9]} castShadow receiveShadow>{paint()}</RoundedBox>
      {[-1, 1].map(s => <group key={s}>
        {[0.95, -1.7].map(z => <mesh key={z} position={[s * 1.215, 1.22, z]}><boxGeometry args={[0.01, 0.4, 1.6]} /><meshStandardMaterial color="#c29a14" roughness={0.5} /></mesh>)}
        {/* 轮眉 */}
        {[1.9, -1.1, -2.5].map(z => <mesh key={z} position={[s * 1.15, 0.92, z]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.66, 0.66, 0.3, 24, 1, true, 0, Math.PI]} /><meshStandardMaterial color={GREY} roughness={0.7} side={THREE.DoubleSide} /></mesh>)}
      </group>)}
      {/* 三根轴、六个轮子 */}
      {[1.9, -1.1, -2.5].map(z => [-1, 1].map(s => <Wheel key={`${z}${s}`} at={[s * 1.05, 0.55, z]} side={s as 1 | -1} />))}
      {/* 支腿：伸出的箱形梁、油缸、垫盘 */}
      {[-2.9, 2.9 - 2.0].map(z => [-1, 1].map(s => <group key={`${s}${z}`}>
        <mesh position={[s * 1.9, 0.95, z]} castShadow><boxGeometry args={[1.4, 0.24, 0.3]} />{paint()}</mesh>
        <mesh position={[s * 2.6, 0.55, z]}><cylinderGeometry args={[0.09, 0.09, 0.8, 14]} /><Metal kind="chrome" /></mesh>
        <mesh position={[s * 2.6, 0.05, z]} castShadow receiveShadow><cylinderGeometry args={[0.32, 0.34, 0.1, 24]} /><meshStandardMaterial color={GREY} roughness={0.7} /></mesh>
      </group>))}
    </group>
    {/* 转台、操作室、配重 */}
    <group position={[PIVOT[0], 1.55, PIVOT[2]]} rotation-y={yaw}>
      <mesh position={[0, 0.1, 0]} castShadow><cylinderGeometry args={[1.0, 1.0, 0.2, 40]} /><meshStandardMaterial color={GREY} roughness={0.6} metalness={0.3} /></mesh>
      <RoundedBox args={[1.9, 0.7, 2.4]} radius={0.08} position={[0, 0.55, -0.5]} castShadow>{paint()}</RoundedBox>
      <RoundedBox args={[1.8, 0.7, 0.7]} radius={0.06} position={[0, 0.55, -1.95]} castShadow><meshStandardMaterial color="#3b4045" roughness={0.6} /></RoundedBox>
      <group position={[-1.2, 0.95, 0.1]}>
        <RoundedBox args={[0.75, 1.1, 1.2]} radius={0.08} castShadow>{paint()}</RoundedBox>
        <mesh position={[0, 0.15, 0.61]}><planeGeometry args={[0.6, 0.6]} />{glass}</mesh>
        <mesh position={[-0.38, 0.15, 0]} rotation-y={-Math.PI / 2}><planeGeometry args={[0.9, 0.55]} />{glass}</mesh>
      </group>
    </group>
    {/* 伸缩臂 */}
    <group position={PIVOT} quaternion={quat}>
      {secs.map((s, i) => <Section key={i} w={s.w} h={s.h} y0={s.y0} y1={s.y1} color={i === 3 ? '#efe6cf' : YEL} />)}
      {/* 臂头：两块侧板夹着两只滑轮 */}
      <group position={[0, l, 0]}>
        {[-0.2, 0.2].map(x => <mesh key={x} position={[x, 0, 0.05]} castShadow><boxGeometry args={[0.04, 0.6, 0.55]} />{paint()}</mesh>)}
        {[-0.08, 0.08].map(x => <mesh key={x} position={[x, 0.05, 0.12]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.2, 0.2, 0.08, 24]} /><Metal kind="steel" grain="turned" /></mesh>)}
      </group>
      {/* 钢丝绳沿臂面走到臂头 */}
      <mesh position={[0, l / 2 + 0.3, secs[3].h / 2 + 0.03]}><cylinderGeometry args={[0.012, 0.012, l - 0.4, 6]} /><meshStandardMaterial color="#2a2d30" metalness={0.6} roughness={0.5} /></mesh>
    </group>
    {/* 变幅油缸：缸筒加镀铬活塞杆 */}
    <Tube a={[PIVOT[0], 2.1, PIVOT[2] + 0.4 * Math.cos(yaw)]} b={[PIVOT[0] + d.x * 0.18, PIVOT[1] + d.y * 0.18 - 0.35, PIVOT[2] + d.z * 0.18]} s={0.28} color="#d9a91a" metal={0.2} rough={0.4} />
    <Tube a={[PIVOT[0] + d.x * 0.17, PIVOT[1] + d.y * 0.17 - 0.33, PIVOT[2] + d.z * 0.17]} b={[PIVOT[0] + d.x * 0.32, PIVOT[1] + d.y * 0.32 - 0.33, PIVOT[2] + d.z * 0.32]} s={0.16} color="#d6dade" metal={1} rough={0.12} />
  </group>
}
