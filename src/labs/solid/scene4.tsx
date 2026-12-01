// 立体几何 · 第 4 课的三维场景：汽车吊把一根 C 形钢檩条吊到西坡第二道檩托上（x = 6，离楼板 1.5 m）。
// 量距离：檩条南端、中点、北端各垂下一条紫色激光到楼板。一头高时，檩条的延长线和楼板所在的平面在南边远处交于一点。
// 两榀屋架、两坡屋面两种情形，把相应的平面和杆件亮出来。
import { useMemo } from 'react'
import type { Label } from '@/lab-kit'
import At from './at'
import { cPurlin } from './gear'
import { C, Dash, Dot, ParMark, Poly, Seg } from './marks'
import { Hook } from './site'
import { BAY, fx, purlinGaps, type CaseKey, type V3 } from './physics'
import { SLAB as S } from './spots'

const X = 6               // 檩条所在的那一道（世界 x）
const ZS = 6, ZN = -6      // 南端、北端（世界 z）

/** 吊着的檩条：s、n 是南端、北端离楼板的高度（m） */
function Purlin({ s, n, glow }: { s: number; n: number; glow: boolean }) {
  const geo = useMemo(() => cPurlin(12.2), [])
  const a = Math.atan2(n - s, ZS - ZN)
  return <group position={[X, S + (s + n) / 2, 0]} rotation-x={a}>
    <mesh geometry={geo} position={[0, 0.1, 0]} rotation-z={Math.atan(0.75)} castShadow receiveShadow><meshStandardMaterial color={glow ? '#d7dde2' : '#c3c9ce'} metalness={0.7} roughness={0.38} /></mesh>
  </group>
}

export interface S4 { kase: CaseKey; s: number; n: number; placed: boolean; measured: boolean; cross: boolean }

export default function Scene4({ st }: { st: S4 }) {
  const { kase, s, n, placed, measured, cross } = st
  const g = purlinGaps(s, n)
  const at = (z: number, h: number): V3 => [X, S + h, z]
  const hS = at(ZS, s), hN = at(ZN, n), hM = at(0, (s + n) / 2)
  const labels: Label[] = [
    { id: 'crane', at: [0.5, 4.2, 6.6], ax: 0.5, name: true, className: 'scene-name', children: '汽车吊' },
  ]
  const purlinCase = kase === 'para' || kase === 'tilt'
  if (purlinCase) labels.push({ id: 'p', at: [X - 0.2, S + n + 0.5, ZN + 1.2], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '檩条' })
  if (purlinCase && placed) labels.push({ id: 'e', at: [4, S + 0.1, -3], ax: 1, className: 'scene-tag -translate-y-1/2', children: '边梁' })
  if (purlinCase && measured) {
    ;([[hS, g.south, 's'], [hM, g.mid, 'm'], [hN, g.north, 'n']] as [V3, number, string][]).forEach(([p, v, id]) => labels.push({ id, at: [p[0] + 0.3, S + v / 2, p[2]], ax: 0, className: 'scene-tag key -translate-y-1/2', children: `${fx(v)} m` }))
    if (!g.parallel && g.hit !== null) labels.push({ id: 'hit', at: [X, S + 0.6, ZS + g.hit], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>南端以南</small>{fx(g.hit)} m</> })
  }
  if (kase === 'para' && cross) labels.push({ id: 'eave', at: [4, S, 4.5], ax: 1, className: 'scene-tag -translate-y-1/2', children: '檐口线 ∥ 檩条' })
  if (kase === 'truss' && measured) ([[4, S, 4.5], [12, S, 4.5], [8, S + 3, 4.5]] as V3[]).forEach((p, i) => labels.push({ id: `b${i}`, at: [p[0], p[1] + 0.25, p[2]], ax: 0.5, className: 'scene-tag key -translate-y-full', children: `${fx(BAY)} m` }))
  if (kase === 'truss' && placed) { labels.push({ id: 't1', at: [10.6, S + 1.9, 6], ax: 0, className: 'scene-tag -translate-y-1/2', children: '第一榀' }); labels.push({ id: 't2', at: [10.6, S + 1.9, 3], ax: 0, className: 'scene-tag -translate-y-1/2', children: '第二榀' }) }
  if (kase === 'slope' && cross) labels.push({ id: 'ridge', at: [8, S + 3.3, 4], ax: 0.5, className: 'scene-tag key -translate-y-full', children: '两坡交于屋脊' })
  if (kase === 'slope' && placed) { labels.push({ id: 'w', at: [5.5, S + 1.6, 6.3], ax: 1, className: 'scene-tag', children: '西坡' }); labels.push({ id: 'ea', at: [10.6, S + 1.6, 6.3], ax: 0, className: 'scene-tag', children: '东坡' }) }

  const spot = kase === 'tilt' && measured ? 'roofFar' : kase === 'truss' ? 'roofSE' : kase === 'slope' ? 'roofS' : 'roofSW'
  const slab: V3[] = [[4, S + 0.07, 6], [12, S + 0.07, 6], [12, S + 0.07, -6], [4, S + 0.07, -6]]
  const west: V3[] = [[4, S + 0.05, 6], [8, S + 3.05, 6], [8, S + 3.05, -6], [4, S + 0.05, -6]]
  const east: V3[] = [[12, S + 0.05, 6], [8, S + 3.05, 6], [8, S + 3.05, -6], [12, S + 0.05, -6]]
  const tri = (z: number): V3[] => [[4, S + 0.05, z], [12, S + 0.05, z], [8, S + 3.05, z]]
  return (
    <At at={spot} labels={labels} want={{ live: '4' }}>
      <Purlin s={purlinCase ? s : 1.5} n={purlinCase ? n : 1.5} glow={placed} />
      <Hook a={[X, S + (purlinCase ? s : 1.5) + 0.18 + (purlinCase ? (n - s) / 4 : 0), 3]} b={[X, S + (purlinCase ? n : 1.5) + 0.18 - (purlinCase ? (n - s) / 4 : 0), -3]} />
      {purlinCase && placed && <>
        <Poly pts={slab} color={C.plane} opacity={0.18} />
        <Seg a={[X, S + s + 0.02, ZS]} b={[X, S + n + 0.02, ZN]} r={0.05} color={C.line} />
        <Seg a={[4, S + 0.1, ZS]} b={[4, S + 0.1, ZN]} r={0.05} color={C.line} />
        {g.parallel && <><ParMark a={[X, S + s, 0]} b={[X, S + n, -2]} side={[1, 0, 0]} s={0.4} r={0.03} /><ParMark a={[4, S + 0.1, 0]} b={[4, S + 0.1, -2]} side={[1, 0, 0]} s={0.4} r={0.03} /></>}
      </>}
      {purlinCase && measured && <>
        {[hS, hM, hN].map((p, i) => <group key={i}><Seg a={p} b={[p[0], S + 0.06, p[2]]} r={0.03} color={C.normal} /><Dot p={[p[0], S + 0.06, p[2]]} r={0.08} color={C.normal} /></group>)}
        {!g.parallel && g.hit !== null && <>
          <Dash a={hS} b={[X, S, ZS + g.hit]} r={0.04} gap={0.6} color={C.line} />
          <Poly pts={[[4, S + 0.03, 6], [12, S + 0.03, 6], [12, S + 0.03, ZS + g.hit + 3], [4, S + 0.03, ZS + g.hit + 3]]} color={C.plane} opacity={0.1} />
          <Dot p={[X, S, ZS + g.hit]} r={0.25} color={C.line} />
        </>}
      </>}
      {kase === 'para' && cross && <>
        <Poly pts={west} color="#ffd36b" opacity={0.2} />
        <Seg a={[4, S + 0.1, ZS]} b={[4, S + 0.1, ZN]} r={0.09} color={C.line} />
      </>}
      {kase === 'truss' && placed && <>
        <Poly pts={tri(6)} color={C.plane} opacity={0.2} />
        <Poly pts={tri(3)} color={C.plane} opacity={0.2} />
        <Seg a={[4, S + 0.05, 6]} b={[12, S + 0.05, 6]} r={0.05} color={C.line} />
        <Seg a={[4, S + 0.05, 6]} b={[8, S + 3.05, 6]} r={0.05} color={C.line} />
        <Dash a={[4, S + 0.05, 3]} b={[12, S + 0.05, 3]} r={0.05} gap={0.5} color={C.line} />
        <Dash a={[4, S + 0.05, 3]} b={[8, S + 3.05, 3]} r={0.05} gap={0.5} color={C.line} />
      </>}
      {kase === 'truss' && measured && ([[4, S + 0.05], [12, S + 0.05], [8, S + 3.05]] as [number, number][]).map(([x, y], i) => <group key={i}><Seg a={[x, y, 6]} b={[x, y, 3]} r={0.035} color={C.normal} /><Dot p={[x, y, 6]} r={0.07} color={C.normal} /><Dot p={[x, y, 3]} r={0.07} color={C.normal} /></group>)}
      {kase === 'slope' && placed && <>
        <Poly pts={west} color={C.plane} opacity={0.2} />
        <Poly pts={east} color="#ffd36b" opacity={0.18} />
        <Seg a={[X, S + 1.52, ZS]} b={[X, S + 1.52, ZN]} r={0.05} color={C.line} />
      </>}
      {kase === 'slope' && cross && <Seg a={[8, S + 3.1, 6.2]} b={[8, S + 3.1, -6.2]} r={0.09} color={C.line} />}
    </At>
  )
}
