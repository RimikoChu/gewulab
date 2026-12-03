// 同位素实验室的两间屋子：墙、地、工作台、大屏。器材在各课自己的文件里。全部按米写，外面统一放大。
import { useLayoutEffect, useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, Painted, mergeParts, type Part } from '@/lab-kit'
import { ROOMS, type RoomKey } from './layout'
import { canvas, makeFloor, makeWood, tex } from './mats'

const TONE: Record<RoomKey, { wall: string; low: string; floor: string; line: string }> = { l3: { wall: '#4a6f7c', low: '#24424e', floor: '#b7a384', line: '#e0a34a' }, l5: { wall: '#5b6b88', low: '#2c3a58', floor: '#b0a088', line: '#8fb8c8' } }
function Shell({ k }: { k: RoomKey }) {
  const R = ROOMS[k], T = TONE[k], LOW = 1.2
  const floor = useMemo(() => { const t = makeFloor(T.floor, ['#ffffff', '#1b2226', '#9fb0b8']); t.repeat.set(R.w / 1.2, R.d / 1.2); return t }, [R, T])
  const geo = useMemo(() => {
    const p: Part[] = [{ p: [0, LOW / 2, -0.06], s: [R.w, LOW, 0.16], c: T.low }, { p: [0, (R.h + LOW) / 2, -0.08], s: [R.w, R.h - LOW, 0.16], c: T.wall }, { p: [0, LOW + 0.012, 0.004], s: [R.w, 0.035, 0.05], c: T.line }, { p: [0, 0.06, 0.03], s: [R.w, 0.12, 0.03], c: '#14181b' }, { p: [0, R.h + 0.05, R.d / 2], s: [R.w + 0.3, 0.1, R.d], c: '#2a3035' }]
    for (const s of [-1, 1]) p.push({ p: [s * (R.w / 2 + 0.05), LOW / 2, R.d / 2], s: [0.14, LOW, R.d], c: T.low }, { p: [s * (R.w / 2 + 0.07), (R.h + LOW) / 2, R.d / 2], s: [0.14, R.h - LOW, R.d], c: T.wall })
    for (let x = -R.w / 2 + 1.5; x < R.w / 2; x += 1.5) p.push({ p: [x, (R.h + LOW) / 2, 0.0015], s: [0.01, R.h - LOW, 0.003], c: '#20282d' })
    for (const y of [2.6, 3.5]) p.push({ p: [0, y, 0.0015], s: [R.w, 0.008, 0.003], c: '#20282d' })
    return mergeParts(p)
  }, [R, T])
  return <group position={[R.x, 0, 0]}>
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, R.d / 2]} receiveShadow><planeGeometry args={[R.w, R.d]} /><meshStandardMaterial map={floor} roughness={0.42} envMapIntensity={0.7} /></mesh>
    <mesh geometry={geo} receiveShadow><Painted rough={0.86} metal={0.02} /></mesh>
    {[1.4, 3.6].map(z => <mesh key={z} position={[0, R.h - 0.02, z]} rotation-x={Math.PI / 2}><planeGeometry args={[R.w - 1.6, 0.16]} /><meshBasicMaterial color="#f3f7fa" toneMapped={false} /></mesh>)}
  </group>
}
/** 工作台：木台面、铝护边，下面一排柜门 */
export function Bench({ x = 0, z = 1, w, d, top = 0.85, color = '#b98a58', door = '#37606c' }: { x?: number; z?: number; w: number; d: number; top?: number; color?: string; door?: string }) {
  const n = Math.max(3, Math.round(w / 0.55)), h = top - 0.16, cw = (w - 0.1) / n, wood = useMemo(() => makeWood(color), [color])
  return <group position={[x, 0, z]}>
    <RoundedBox args={[w - 0.06, h, d - 0.1]} radius={0.012} position={[0, 0.1 + h / 2, 0]} castShadow receiveShadow><meshPhysicalMaterial color="#d9d6cb" roughness={0.5} clearcoat={0.3} /></RoundedBox>
    {Array.from({ length: n }, (_, i) => <group key={i} position={[-w / 2 + 0.05 + (i + 0.5) * cw, 0.1 + h / 2, d / 2 - 0.045]}>
      <RoundedBox args={[cw - 0.02, h - 0.04, 0.02]} radius={0.006} castShadow receiveShadow><meshPhysicalMaterial color={door} roughness={0.42} clearcoat={0.5} /></RoundedBox>
      <mesh position={[0, h / 2 - 0.09, 0.022]}><boxGeometry args={[0.15, 0.014, 0.022]} /><Metal kind="stainless" /></mesh>
    </group>)}
    <RoundedBox args={[w, 0.055, d]} radius={0.014} smoothness={3} position-y={top - 0.0275} castShadow receiveShadow><meshPhysicalMaterial map={wood} roughness={0.5} clearcoat={0.25} clearcoatRoughness={0.5} envMapIntensity={0.7} /></RoundedBox>
    <mesh position={[0, top - 0.0275, d / 2 + 0.003]}><boxGeometry args={[w - 0.02, 0.03, 0.008]} /><Metal kind="aluminum" grain="brushed" /></mesh>
  </group>
}
/** 大屏：黑边框，里面一张每次重画的画布 */
export function Screen({ w, h, px = 512, draw, deps, frame = '#1a2024', glow = 1, onTap }: { w: number; h: number; px?: number; draw: (g: CanvasRenderingContext2D, W: number, H: number) => void; deps: unknown[]; frame?: string; glow?: number; onTap?: (u: number, v: number) => void }) {
  const W = Math.round(w * px), HH = Math.round(h * px), { t, g } = useMemo(() => { const [c, g] = canvas(W, HH); return { t: tex(c), g } }, [W, HH])
  useLayoutEffect(() => { g.save(); g.clearRect(0, 0, W, HH); draw(g, W, HH); g.restore(); t.needsUpdate = true }, [...deps, t])   // eslint-disable-line react-hooks/exhaustive-deps
  const b = Math.min(0.035, w * 0.05)
  return <group>
    <RoundedBox args={[w + b * 2, h + b * 2, 0.05]} radius={Math.min(0.014, b * 0.4)} smoothness={3} position-z={-0.028} castShadow><meshPhysicalMaterial color={frame} roughness={0.35} clearcoat={0.5} metalness={0.3} /></RoundedBox>
    <mesh position-z={0.001} onClick={onTap && (e => { if (e.delta > 6 || !e.uv) return; e.stopPropagation(); onTap(e.uv.x, 1 - e.uv.y) })}><planeGeometry args={[w, h]} /><meshBasicMaterial map={t} toneMapped={false} color={new THREE.Color(glow, glow, glow)} /></mesh>
  </group>
}
export const Rooms = () => <group>{(Object.keys(ROOMS) as RoomKey[]).map(k => <Shell key={k} k={k} />)}</group>
