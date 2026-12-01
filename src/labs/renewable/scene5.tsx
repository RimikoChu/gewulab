// 第 5 课的器材：基地上空的四块候选地。建光伏时地上铺开一片金黄的板阵，建风电时竖起一排风机；能建的地旁边长出一根柱子，
// 高度是 1 GW 一年发的电。不能建的地：板阵铺到一半变红退回，湿地上几只水鸟飞起来。每块地到换流站拉一条虚线。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeParts, Painted, type Part } from '@/lab-kit'
import { CONV, SITE_POS, groundY } from './layout'
import { box, rng } from './kit'
import { Turbine } from './wind'
import type { Kind, SiteKey } from './physics'

export const SY = (k: SiteKey) => groundY(SITE_POS[k].x, SITE_POS[k].z)

/** 一块地上的光伏板阵：k 是铺开了多少（0–1），red 是变红退回 */
function PvPatch({ k, red }: { k: number; red: boolean }) {
  const geo = useMemo(() => {
    const P: Part[] = []
    for (let i = 0; i < 14; i++) for (let j = 0; j < 7; j++) P.push(box((i - 6.5) * 15, 0.5, (j - 3) * 24, 13, 1.4, 6, '#20304a', [0.5, 0, 0]))
    return mergeParts(P)
  }, [])
  if (k < 0.01) return null
  return <mesh geometry={geo} scale={[1, 1, Math.max(0.01, k)]} castShadow><meshStandardMaterial vertexColors color={red ? '#ff5a3c' : '#ffffff'} emissive={red ? '#ff3b1f' : '#f2b631'} emissiveIntensity={red ? 0.6 : 0.15} roughness={0.4} metalness={0.2} /></mesh>
}

/** 一块地上竖起的一排风机：k 是升起了多少 */
function WindRow({ k, x, z, red }: { k: number; x: number; z: number; red: boolean }) {
  if (k < 0.01) return null
  return <group position-y={(k - 1) * 160}>
    {[-1.5, -0.5, 0.5, 1.5].map((d, i) => <group key={i}><Turbine x={x + d * 150} z={z + (i % 2) * 60 - 30} spin={red ? 0 : 1.0} phase={i} /></group>)}
    {red && <mesh position={[x, groundY(x, z) + 60, z]}><boxGeometry args={[620, 120, 140]} /><meshBasicMaterial color="#ff3b1f" transparent opacity={0.18} depthWrite={false} /></mesh>}
  </group>
}

/** 柱子：1 GW 一年发的电，每亿度高 13 m */
function Column({ yi, kind, at }: { yi: number; kind: Kind; at: [number, number, number] }) {
  const h = Math.max(0.5, yi * 13)
  return <mesh position={[at[0], at[1] + h / 2, at[2]]} castShadow><boxGeometry args={[40, h, 40]} /><meshStandardMaterial color={kind === 'pv' ? '#f2b631' : '#3fd0e0'} emissive={kind === 'pv' ? '#f2b631' : '#3fd0e0'} emissiveIntensity={0.35} roughness={0.5} /></mesh>
}

/** 水鸟：从湿地上飞起来 */
function Birds({ on, x, z }: { on: boolean; x: number; z: number }) {
  const ref = useRef<THREE.Group>(null), t = useRef(0)
  const seeds = useMemo(() => { const r = rng(8); return Array.from({ length: 14 }, () => ({ a: r() * Math.PI * 2, r: 20 + r() * 60, s: 0.6 + r() * 0.6 })) }, [])
  useFrame((_, dt) => {
    const g = ref.current; if (!g) return
    t.current = on ? Math.min(12, t.current + dt) : 0
    g.children.forEach((b, i) => { const d = seeds[i], k = t.current * d.s; b.position.set(x + Math.cos(d.a + k * 0.3) * (d.r + k * 12), 2 + k * 9, z + Math.sin(d.a + k * 0.3) * (d.r + k * 12)); b.rotation.y = -(d.a + k * 0.3); b.scale.setScalar(on ? 1 : 0); (b.children[0] as THREE.Mesh).rotation.x = Math.sin(t.current * 9 + i) * 0.6; (b.children[1] as THREE.Mesh).rotation.x = -Math.sin(t.current * 9 + i) * 0.6 })
  })
  return <group ref={ref}>{seeds.map((_, i) => <group key={i}>
    <mesh position-z={1.6}><boxGeometry args={[0.6, 0.12, 3.2]} /><meshStandardMaterial color="#f4f4f0" /></mesh>
    <mesh position-z={-1.6}><boxGeometry args={[0.6, 0.12, 3.2]} /><meshStandardMaterial color="#f4f4f0" /></mesh>
  </group>)}</group>
}

/** 一条从候选地到换流站的虚线 */
function GridLine({ k }: { k: SiteKey }) {
  const geo = useMemo(() => {
    const a = new THREE.Vector3(SITE_POS[k].x, 0, SITE_POS[k].z), b = new THREE.Vector3(CONV.x0, 0, 0), P: Part[] = [], n = Math.floor(a.distanceTo(b) / 40)
    for (let i = 0; i < n; i++) { const p = a.clone().lerp(b, (i + 0.25) / n), q = a.clone().lerp(b, (i + 0.75) / n), m = p.clone().add(q).multiplyScalar(0.5), d = q.clone().sub(p); P.push({ p: [m.x, Math.max(groundY(m.x, m.z), -50) + 6, m.z], s: [5, 2, d.length()], c: '#ffffff', r: [0, Math.atan2(d.x, d.z), 0] }) }
    return mergeParts(P)
  }, [k])
  return <mesh geometry={geo}><Painted rough={1} metal={0} /></mesh>
}

export interface Build { pv: number; wind: number; red: Kind | null }
/** 四块地：sel 选中的那一块；builds 每块地上建了什么、铺开了多少 */
export function Sites5({ builds, cols, sel, onPick }: { builds: Record<SiteKey, Build>; cols: { k: SiteKey; kind: Kind; yi: number }[]; sel: SiteKey | null; onPick: (k: SiteKey) => void }) {
  return <group>
    {(Object.keys(SITE_POS) as SiteKey[]).map(k => {
      const { x, z } = SITE_POS[k], y = SY(k), b = builds[k]
      return <group key={k}>
        {/* 点这块地：一块看不见的大板接点击 */}
        <mesh position={[x, y + 4, z]} rotation-x={-Math.PI / 2} onClick={e => { e.stopPropagation(); onPick(k) }}><planeGeometry args={[300, 300]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        {/* 选中的那块地：地上一圈亮框 */}
        <mesh position={[x, y + 3, z]} rotation-x={-Math.PI / 2}><ringGeometry args={[150, sel === k ? 160 : 154, 64]} /><meshBasicMaterial color={sel === k ? '#ffe9a8' : '#ffffff'} transparent opacity={sel === k ? 0.95 : 0.45} toneMapped={false} depthWrite={false} /></mesh>
        <group position={[x, y, z]}><PvPatch k={b.pv} red={b.red === 'pv'} /></group>
        <WindRow k={b.wind} x={x} z={z} red={b.red === 'wind'} />
        {sel === k && <GridLine k={k} />}
      </group>
    })}
    {cols.map((c, i) => <Column key={c.k + c.kind} yi={c.yi} kind={c.kind} at={[SITE_POS[c.k].x + 165 + (c.kind === 'wind' ? 52 : 0), SY(c.k), SITE_POS[c.k].z - 140 + i * 0]} />)}
    <Birds on={builds.D.red === 'wind' || builds.D.red === 'pv'} x={SITE_POS.D.x} z={SITE_POS.D.z} />
  </group>
}
