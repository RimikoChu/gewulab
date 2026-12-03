// 几处田野：雷雨云下剖开的大豆田（第 1 课）、接雨水的田边（第 2 课）、剖开的麦田土壤（第 1、3、4 课）。
import { useMemo } from 'react'
import * as THREE from 'three'
import { Country, Scatter, SoilFace, Tilth, Turf, type Band } from './land'
import { SOY, TUFTS, fibrousRoot, soyGeo, tapRoot, wheatGeo, Crop, WHEAT, rows } from './crops'
import { rng, type V3 } from './kit'
import { useLazy } from './job'
import { FarWorks } from './factory'

// ---------- 大豆田：1 个单位 = 10 cm ----------
export const SOY_D = 4.8
/** 正中那株大豆的位置 */
export const HERO: V3 = [-2.6, 0, 0]
const SOY_SOIL: Band[] = [{ to: 0.4, c: '#54402c', a: '34,23,14', b: '140,108,72', stones: 0.4 }, { to: 0.52, c: '#6d5236', a: '52,38,24', b: '150,118,82', stones: 0.3 }, { to: 1.3, c: '#94703f', a: '104,74,40', b: '190,152,98', stones: 0.9 }]
export const heroRoot = (() => { let v: ReturnType<typeof tapRoot> | undefined; return () => (v ??= tapRoot(12, SOY_D)) })()
export function Nodules({ list, skip }: { list: { p: V3; s: number }[]; skip?: number }) {
  const g = useMemo(() => new THREE.IcosahedronGeometry(1, 3), [])
  return <>{list.map((n, i) => i === skip ? null : <mesh key={i} geometry={g} position={n.p} scale={[n.s, n.s * 0.92, n.s]} castShadow><meshStandardMaterial color={i % 3 ? '#c9966a' : '#d6a67c'} roughness={0.75} /></mesh>)}</>
}
const memo = <T,>(f: (s: number) => T) => { const m = new Map<number, T>(); return (s: number) => { let v = m.get(s); if (v === undefined) m.set(s, v = f(s)); return v } }
const sidePlant = memo(s => soyGeo(s, 9)), sideRoot = memo(s => tapRoot(s, SOY_D * (0.8 + (s % 3) * 0.1)))
export function SoyGround() {
  const back = useMemo(() => rows(-46, 46, -4.2, -34, 4.6, 1.9, 6, 9, 3), [])
  const spots = useMemo(() => back.map(([x, z, s, y]) => [x, 0, z, s * 0.95, y] as [number, number, number, number, number]), [back])
  const geos = useLazy('soy', () => SOY(), 3), side = useLazy('soyside', () => [[-31.4, 26], [-26.6, 24], [-21.8, 25], [-17, 23], [-12.2, 21], [-7.4, 22], [2.2, 23], [7.0, 24], [11.8, 25], [16.6, 22], [21.4, 21], [26.2, 23], [31, 25]].map(([x, s]) => ({ x, plant: sidePlant(s), root: sideRoot(s) })), 4)
  const hero = useLazy('soyhero', () => soyGeo(12, 11, true), 1), root = useLazy('soyroot', () => heroRoot(), 1)
  const groups = useMemo(() => [0, 1, 2].map(k => spots.filter((_, i) => i % 3 === k)), [spots])
  return <>
    <SoilFace id="soy" bands={SOY_SOIL} w={120} d={14} />
    <Tilth w={160} d={60} tile={9} />
    <Country s={2.2} seed={2} z0={-50} trees={0.9} />
    <FarWorks at={[26, 0, -108]} s={0.62} />
    {geos && groups.map((s, k) => <Scatter key={k} geo={geos[k]} spots={s} />)}
    {hero && <mesh geometry={hero} position={[HERO[0], 0, 0.02]} scale={6.2} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.62} side={THREE.DoubleSide} envMapIntensity={0.7} /></mesh>}
    {root && <group position={[HERO[0], 0, 0]}><mesh geometry={root.geo} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.75} /></mesh><Nodules list={root.nod} /></group>}
    {side?.map(q => <group key={q.x} position-x={q.x}><mesh geometry={q.plant} position-z={0.02} scale={5.6} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.66} side={THREE.DoubleSide} envMapIntensity={0.6} /></mesh><mesh geometry={q.root.geo} castShadow><meshStandardMaterial vertexColors roughness={0.75} /></mesh><Nodules list={q.root.nod} /></group>)}
  </>
}

// ---------- 接雨水的田边：1 个单位 = 10 cm ----------
export function RainGround() {
  const geos = useLazy('tufts', () => TUFTS(), 3)
  const spots = useMemo(() => { const r = rng(8), o: [number, number, number, number, number][] = []; for (let i = 0; i < 900; i++) { const x = (r() - 0.5) * 70, z = 8 - r() * 46; if (Math.abs(x) < 3.4 && z > -2.4 && z < 12) continue; o.push([x, -2, z, 0.9 + r() * 1.3, r() * 6]) } return o }, [])
  const groups = useMemo(() => [0, 1, 2].map(k => spots.filter((_, i) => i % 3 === k)), [spots])
  return <>
    <Turf w={160} d={70} z={20} y={-2} tile={6} />
    <Country s={2.2} seed={3} z0={-48} y={-2.1} trees={0.9} />
    {geos && groups.map((s, k) => <Scatter key={k} geo={geos[k]} spots={s} shadow={false} />)}
  </>
}

// ---------- 剖开的麦田：1 个单位 = 15 cm ----------
export const WS = 5.7
export function SoilGround() {
  const geos = useLazy('wheat', () => WHEAT(), 2), spots = useMemo(() => [...rows(-30, 30, -0.2, -16, 1.35, 0.85, WS, 41)], []), look = useMemo(() => ({ h: 1, ripe: 0, ear: 1 }), [])
  const roots = useLazy('wroots', () => Array.from({ length: 13 }, (_, i) => ({ x: -10.2 + i * 1.7, g: fibrousRoot(60 + i, 4.2 + (i % 3) * 0.5) })), 2)
  return <>
    <SoilFace id="wheat" w={70} d={15} /><Tilth w={90} d={40} tile={8} /><Country s={2.4} seed={5} z0={-38} trees={0.8} />
    {geos && <Crop geos={geos} spots={spots} look={look} />}
    {roots?.map((r, i) => <mesh key={i} geometry={r.g} position={[r.x, 0, 0]} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.8} /></mesh>)}
  </>
}
/** 缺氮的小麦：下部的老叶发黄，整株发淡 */
export function paleWheat(seed: number) {
  const g = wheatGeo(seed, 3, true), c = g.attributes.color, p = g.attributes.position, y = new THREE.Color('#d8b84e'), q = new THREE.Color()
  for (let i = 0; i < c.count; i++) { const h = p.getY(i); q.setRGB(c.getX(i), c.getY(i), c.getZ(i)).lerp(y, h < 0.45 ? 0.9 - h * 1.1 : 0.3); c.setXYZ(i, q.r, q.g, q.b) }
  return g
}
