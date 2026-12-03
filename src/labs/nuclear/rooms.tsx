// 计量楼里的房间：墙、地、顶和几样固定的陈设。器材在各课自己的文件里。全部按米写，外面统一放大。
import { useMemo, type ReactNode } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, Painted, mergeParts, type Part } from '@/lab-kit'
import { ROOMS, type RoomKey } from './layout'
import { makeFloor, makeSign, makeTrefoil, makeWood } from './mats'

/** 一只房间壳：后墙、左右墙、地面、顶。墙裙和上半截墙两种颜色，中间一道分缝；顶上两条灯带 */
const TONE: Record<RoomKey, { wall: string; low: string; floor: string; lamp: number; line?: string }> = {
  l1: { wall: '#346f85', low: '#174556', floor: '#8d7250', lamp: 1, line: '#f0b14a' }, l2: { wall: '#34485a', low: '#24384a', floor: '#8f8069', lamp: 0.7 },
  l3: { wall: '#345a7c', low: '#1b3b57', floor: '#8d7250', lamp: 1, line: '#f0b14a' }, x1: { wall: '#346f85', low: '#174556', floor: '#7d6548', lamp: 1, line: '#f0b14a' },
  l4: { wall: '#28696a', low: '#144344', floor: '#8d7250', lamp: 1, line: '#f0b14a' }, l5: { wall: '#3f5890', low: '#213662', floor: '#8d7250', lamp: 1, line: '#f0b14a' }, l7: { wall: '#23282d', low: '#1c2024', floor: '#3d4347', lamp: 0.4 },
}
function Shell({ k }: { k: RoomKey }) {
  const R = ROOMS[k], T = TONE[k], LOW = 1.25
  const floor = useMemo(() => { const t = makeFloor(T.floor, ['#ffffff', '#1b2226', '#9fb0b8']); t.repeat.set(R.w / 1.2, R.d / 1.2); return t }, [R, T])
  const geo = useMemo(() => {
    const p: Part[] = []
    // 后墙、侧墙：墙裙略突出一点，分缝是一条深色的窄线
    p.push({ p: [0, LOW / 2, -0.06], s: [R.w, LOW, 0.16], c: T.low }, { p: [0, (R.h + LOW) / 2, -0.08], s: [R.w, R.h - LOW, 0.16], c: T.wall })
    if (k !== 'l2') p.push({ p: [0, LOW + 0.012, 0.004], s: [R.w, 0.04, 0.05], c: T.line ?? '#aab4ba' })
    p.push({ p: [0, 0.06, 0.03], s: [R.w, 0.12, 0.03], c: '#14181b' })
    for (const s of [-1, 1]) {
      p.push({ p: [s * (R.w / 2 + 0.05), LOW / 2, R.d / 2], s: [0.14, LOW, R.d], c: T.low }, { p: [s * (R.w / 2 + 0.07), (R.h + LOW) / 2, R.d / 2], s: [0.14, R.h - LOW, R.d], c: T.wall })
      p.push({ p: [s * (R.w / 2 - 0.02), LOW + 0.012, R.d / 2], s: [0.05, 0.04, R.d], c: T.line ?? '#aab4ba' })
    }
    if (k !== 'l7') p.push({ p: [0, R.h + 0.05, R.d / 2], s: [R.w + 0.3, 0.1, R.d], c: '#2a3035' })
    // 后墙上的竖向板缝
    for (let x = -R.w / 2 + 1.2; x < R.w / 2; x += 1.2) p.push({ p: [x, (R.h + LOW) / 2, 0.0015], s: [0.012, R.h - LOW, 0.003], c: '#20282d' })
    return mergeParts(p)
  }, [R, T, k])
  return <group position={[R.x, R.y, 0]}>
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, R.d / 2]} receiveShadow><planeGeometry args={[R.w, R.d]} /><meshStandardMaterial map={floor} roughness={0.42} envMapIntensity={0.7} /></mesh>
    <mesh geometry={geo} receiveShadow><Painted rough={0.86} metal={0.02} /></mesh>
    {k !== 'l7' && [1.4, 3.6].map(z => <mesh key={z} position={[0, R.h - 0.02, z]} rotation-x={Math.PI / 2}><planeGeometry args={[R.w - 1.6, 0.16]} /><meshBasicMaterial color={new THREE.Color('#f3f7fa').multiplyScalar(T.lamp)} toneMapped={false} /></mesh>)}
  </group>
}

/** 工作台：木台面、铝护边，下面一排彩色门的柜子。top 是台面高度 */
export function Bench({ x = 0, z = 1, w, d, top = 0.85, color = '#c08a50', door = '#1f7f88' }: { x?: number; z?: number; w: number; d: number; top?: number; color?: string; door?: string }) {
  const n = Math.max(3, Math.round(w / 0.55)), H = top - 0.16, cw = (w - 0.1) / n
  const wood = useMemo(() => makeWood(color), [color])
  return <group position={[x, 0, z]}>
    <RoundedBox args={[w - 0.06, H, d - 0.1]} radius={0.012} position={[0, 0.1 + H / 2, 0]} castShadow receiveShadow><meshPhysicalMaterial color="#e6e3d8" roughness={0.5} clearcoat={0.3} /></RoundedBox>
    <mesh position={[0, 0.05, -0.04]}><boxGeometry args={[w - 0.16, 0.1, d - 0.2]} /><meshStandardMaterial color="#22282c" roughness={0.8} /></mesh>
    {Array.from({ length: n }, (_, i) => <group key={i} position={[-w / 2 + 0.05 + (i + 0.5) * cw, 0.1 + H / 2, d / 2 - 0.045]}>
      <RoundedBox args={[cw - 0.02, H - 0.04, 0.02]} radius={0.006} castShadow receiveShadow><meshPhysicalMaterial color={door} roughness={0.42} clearcoat={0.5} /></RoundedBox>
      <mesh position={[0, H / 2 - 0.09, 0.022]}><boxGeometry args={[0.15, 0.014, 0.022]} /><Metal kind="stainless" /></mesh>
    </group>)}
    <RoundedBox args={[w, 0.055, d]} radius={0.014} smoothness={3} position-y={top - 0.0275} castShadow receiveShadow><meshPhysicalMaterial map={wood} roughness={0.42} clearcoat={0.35} clearcoatRoughness={0.4} /></RoundedBox>
    <mesh position={[0, top - 0.0275, d / 2 + 0.003]}><boxGeometry args={[w - 0.02, 0.03, 0.008]} /><meshStandardMaterial color="#59646b" roughness={0.6} metalness={0.3} /></mesh>
  </group>
}

/** 墙上的矮柜、门、标牌：给后墙一点层次 */
function Door({ x, label }: { x: number; label: string }) {
  const t = useMemo(() => makeSign([label], '#e9edef', '#23303a', 512, 120), [label])
  return <group position={[x, 0, 0.03]}>
    <mesh position-y={1.08}><boxGeometry args={[1.06, 2.16, 0.06]} /><meshStandardMaterial color="#2b343a" roughness={0.6} /></mesh>
    <RoundedBox args={[0.94, 2.06, 0.05]} radius={0.01} position={[0, 1.05, 0.02]}><meshPhysicalMaterial color="#8b979d" roughness={0.45} clearcoat={0.3} /></RoundedBox>
    <mesh position={[0.12, 1.55, 0.047]}><planeGeometry args={[0.3, 0.5]} /><meshPhysicalMaterial color="#13202a" roughness={0.08} clearcoat={1} /></mesh>
    <mesh position={[0.38, 1.0, 0.08]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.01, 0.01, 0.13, 12]} /><Metal kind="stainless" /></mesh>
    <mesh position={[0, 2.3, 0.02]}><planeGeometry args={[0.7, 0.164]} /><meshStandardMaterial map={t} roughness={0.6} /></mesh>
  </group>
}
function Cabinet({ x, w = 1.2, h = 2.0, color = '#d9ddd8' }: { x: number; w?: number; h?: number; color?: string }) {
  return <group position={[x, 0, 0.26]}>
    <RoundedBox args={[w, h, 0.46]} radius={0.015} position-y={h / 2 + 0.05} castShadow receiveShadow><meshPhysicalMaterial color={color} roughness={0.5} clearcoat={0.25} /></RoundedBox>
    <mesh position={[0, h / 2 + 0.05, 0.232]}><planeGeometry args={[0.008, h - 0.06]} /><meshBasicMaterial color="#20272b" /></mesh>
    {[-1, 1].map(s => <group key={s}>
      <mesh position={[s * 0.06, h / 2, 0.25]}><boxGeometry args={[0.014, 0.16, 0.03]} /><Metal kind="stainless" /></mesh>
      {Array.from({ length: 5 }, (_, i) => <mesh key={i} position={[s * w / 4, 0.3 + i * 0.035, 0.232]}><planeGeometry args={[w * 0.3, 0.012]} /><meshBasicMaterial color="#39444a" /></mesh>)}
    </group>)}
  </group>
}
/** 墙上一张标志牌 */
function Plaque({ x, y, w = 0.42 }: { x: number; y: number; w?: number }) {
  const t = useMemo(() => makeTrefoil(), [])
  return <mesh position={[x, y, 0.012]}><planeGeometry args={[w, w * 620 / 512]} /><meshStandardMaterial map={t} transparent alphaTest={0.4} roughness={0.55} /></mesh>
}
/** 长导轨四周地上贴的黄色警戒线 */
function FloorTape() {
  const g = useMemo(() => { const p: Part[] = [], c = '#d9a520'; for (const z of [1.35, 3.1]) p.push({ p: [0, 0.003, z], s: [6.6, 0.004, 0.08], c }); for (const x of [-3.3, 3.3]) p.push({ p: [x, 0.003, 2.225], s: [0.08, 0.004, 1.83], c }); return mergeParts(p) }, [])
  return <mesh geometry={g} receiveShadow><Painted rough={0.7} metal={0} /></mesh>
}
/** 沿后墙走的一道电缆桥架 */
function Tray({ w, y }: { w: number; y: number }) {
  const geo = useMemo(() => {
    const p: Part[] = [{ p: [0, y, 0.14], s: [w, 0.015, 0.22], c: '#8e989e' }, { p: [0, y + 0.04, 0.25], s: [w, 0.09, 0.012], c: '#9ba5ab' }]
    for (let x = -w / 2 + 0.4; x < w / 2; x += 1.2) p.push({ p: [x, y - 0.06, 0.12], s: [0.03, 0.1, 0.22], c: '#5c666c' })
    for (let i = 0; i < 4; i++) p.push({ p: [0, y + 0.03, 0.06 + i * 0.045], s: [0.014, w, 0.014], c: ['#1b1e20', '#8a3a2a', '#1b1e20', '#2c5878'][i], cyl: true, r: [0, 0, Math.PI / 2] })
    return mergeParts(p)
  }, [w, y])
  return <mesh geometry={geo} castShadow><Painted rough={0.45} metal={0.35} /></mesh>
}
const In = ({ k, children }: { k: RoomKey; children: ReactNode }) => <group position={[ROOMS[k].x, ROOMS[k].y, 0]}>{children}</group>

/** 计量楼的全部房间 */
export function Building() {
  return <group>
    {(Object.keys(ROOMS) as RoomKey[]).map(k => <Shell key={k} k={k} />)}
    <In k="l1"><Door x={-3.3} label="射线检定室" /><Plaque x={-1.2} y={2.2} /><Cabinet x={1.6} w={1.5} color="#2b6b80" /><Cabinet x={3.2} w={1.4} color="#e0a640" /><Tray w={8.4} y={3.1} /></In>
    <In k="x1"><Plaque x={2.7} y={2.4} /><Cabinet x={-3.5} w={1.2} /><Cabinet x={-2.2} w={1.2} color="#e0a640" /><FloorTape /><Tray w={11.8} y={3.1} /></In>
    <In k="l3"><Cabinet x={-3.4} w={1.4} /><Tray w={8.4} y={3.3} /></In>
    <In k="l4"><Tray w={8.4} y={3.5} /></In>
    <In k="l5"><Tray w={8.4} y={3.7} /><Cabinet x={-3.5} w={1.3} color="#e0a640" /></In>
  </group>
}
