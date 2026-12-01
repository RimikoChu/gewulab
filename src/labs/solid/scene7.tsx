// 立体几何 · 第 7 课的三维场景：楼板西南角架起全站仪，课内坐标的原点 A 在楼板西南角（x 东、y 北、z 上）。
// 红色激光打到被测的点上，点上一只小棱镜和坐标标签；屋面上长出紫色的法向量；算出的角画成弧，距离画成垂线段。
import { RoundedBox } from '@react-three/drei'
import type { Label } from '@/lab-kit'
import At from './at'
import { Arc, Arrow, C, Dash, Dot, Poly, RightMark, Seg } from './marks'
import { add, degText, footOnEast, footOnWest, fx, itemResult, len, mul, RNAME, ROOF, roofNormal, sub, vecText, type ItemKey, type V3 } from './physics'
import { roofW, SLAB as S } from './spots'

/** 课内方向 → 世界方向 */
const dW = (v: V3): V3 => [v[0], v[2], -v[1]]
const nrm = (v: V3) => mul(v, 1 / (len(v) || 1))
/** 全站仪的位置（世界）：楼板西南角往里一点 */
const TS: V3 = [4.7, S, 5.3]
const HEAD: V3 = [TS[0], TS[1] + 1.55, TS[2]]
/** 两个方向张成的弧：从 a 转到 b（都是世界方向），返回 Arc 要的 u、v 和角 */
function span(a: V3, b: V3) {
  const u = nrm(a), bb = nrm(b), d = u[0] * bb[0] + u[1] * bb[1] + u[2] * bb[2], w = nrm(sub(bb, mul(u, d)))
  return { u, v: w, ang: Math.acos(Math.max(-1, Math.min(1, d))) }
}

/** 全站仪：木三脚架、黄色机身、望远镜朝 aim 的方向 */
function Station({ aim }: { aim: V3 | null }) {
  const d = aim ? sub(aim, HEAD) : [-1, 0, -1] as V3
  const yaw = Math.atan2(d[0], d[2]), pitch = Math.atan2(d[1], Math.hypot(d[0], d[2]))
  return <group>
    {[0, 1, 2].map(i => { const a = i / 3 * Math.PI * 2 + 0.4; return <mesh key={i} position={[TS[0] + Math.cos(a) * 0.28, TS[1] + 0.68, TS[2] + Math.sin(a) * 0.28]} rotation={[Math.sin(a) * 0.38, 0, -Math.cos(a) * 0.38]} castShadow><cylinderGeometry args={[0.025, 0.018, 1.45, 8]} /><meshStandardMaterial color="#a07a4a" roughness={0.7} /></mesh> })}
    <mesh position={[TS[0], TS[1] + 1.38, TS[2]]} castShadow><cylinderGeometry args={[0.12, 0.12, 0.05, 20]} /><Metal /></mesh>
    <group position={HEAD} rotation-y={yaw}>
      <RoundedBox args={[0.22, 0.3, 0.16]} radius={0.03} position={[0, -0.03, 0]} castShadow><meshStandardMaterial color="#e8c21e" roughness={0.45} /></RoundedBox>
      <mesh position={[0, -0.05, -0.085]}><planeGeometry args={[0.13, 0.08]} /><meshBasicMaterial color={aim ? '#9fe3c8' : '#2a3036'} toneMapped={false} /></mesh>
      <group rotation-x={-pitch}><mesh rotation-x={Math.PI / 2} position={[0, 0.05, 0.05]} castShadow><cylinderGeometry args={[0.045, 0.055, 0.26, 20]} /><meshStandardMaterial color="#2b3036" roughness={0.4} /></mesh></group>
    </group>
  </group>
}
function Metal() { return <meshStandardMaterial color="#8d9399" metalness={0.8} roughness={0.35} /> }

export interface S7 { item: ItemKey; seen: string[]; aim: string | null; normal: boolean; calc: boolean; onPick: (k: string) => void }

export default function Scene7({ st }: { st: S7 }) {
  const { item, seen, aim, normal, calc, onPick } = st
  const W = (k: string) => roofW(ROOF[k])
  const labels: Label[] = [{ id: 'ts', at: [TS[0] + 0.25, TS[1] + 1.2, TS[2] + 0.2], ax: 0, name: true, className: 'scene-name', children: '全站仪' }]
  seen.forEach(k => labels.push({ id: `p${k}`, at: add(W(k), [0.12, 0.18, 0]), ax: 0, className: 'scene-tag -translate-y-full !text-[15px]', children: <><small>{RNAME[k]}</small>{vecText(ROOF[k])}</> }))
  const axes: [V3, string, string][] = [[[1, 0, 0], C.x, 'x'], [[0, 1, 0], C.y, 'y'], [[0, 0, 1], C.z, 'z']]
  axes.forEach(([v, , n]) => labels.push({ id: `ax${n}`, at: add(roofW(mul(v, 2.3)), [0, 0.05, 0]), ax: 0.5, className: 'force-tag', style: { color: axes.find(a => a[2] === n)![1] }, children: n }))
  const n1 = roofNormal('west'), n2 = roofNormal('east')
  const west: V3[] = [W('A'), W('D'), roofW(ROOF.R2), W('R1')]
  const res = itemResult(item)
  const east: V3[] = [W('B'), W('C'), roofW(ROOF.R2), W('R1')]
  let extra: React.ReactNode = null, spot: 'survey' | 'surveyWest' | 'surveyS' | 'surveySE' = 'survey'
  if (item === 'roof') {
    spot = normal ? 'surveyWest' : 'survey'
    const base = roofW([2, 6, 1.5])
    extra = <>
      {normal && <>
        <Poly pts={west} color={C.plane} opacity={0.2} />
        <Arrow a={W('A')} b={W('D')} r={0.035} color={C.line} head={0.3} />
        <Arrow a={W('A')} b={W('R1')} r={0.035} color={C.line} head={0.3} />
        <Arrow a={base} b={add(base, dW(mul(n1, 0.4)))} r={0.04} color={C.normal} head={0.3} />
        <RightMark o={base} u={nrm(dW(n1))} v={[0, 0, -1]} s={0.25} />
        <RightMark o={base} u={nrm(dW(n1))} v={nrm(dW(ROOF.R1))} s={0.25} />
      </>}
      {calc && (() => { const o = roofW([0, 3, 0]), sp = span([1, 0, 0], dW(ROOF.R1)); return <Arc o={o} u={sp.u} v={sp.v} r={0.9} a1={sp.ang} w={0.04} color={C.line} fill={0.2} /> })()}
    </>
    if (normal) labels.push({ id: 'n1', at: add(base, dW(mul(n1, 0.42))), ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>n₁</small>{vecText(n1)}</> })
    if (calc) labels.push({ id: 'r', at: add(roofW([0, 3, 0]), [0.9, 0.55, 0]), ax: 0, className: 'scene-tag key -translate-y-1/2', children: degText(res.value) })
  } else if (item === 'ridge') {
    spot = 'surveyS'
    const top = roofW([4, 1.5, 3.6]), r1 = roofW([4, 1.5, 3])
    const sp1 = span(dW(n1), dW(n2)), sp2 = span(dW([-4, 0, -3]), dW([4, 0, -3]))
    extra = <>
      {normal && <>
        <Poly pts={west} color={C.plane} opacity={0.16} /><Poly pts={east} color="#ffd36b" opacity={0.14} />
        <Arrow a={top} b={add(top, dW(mul(n1, 0.3)))} r={0.04} color={C.normal} head={0.28} />
        <Arrow a={top} b={add(top, dW(mul(n2, 0.3)))} r={0.04} color={C.normal} head={0.28} />
      </>}
      {calc && <>
        <Arc o={top} u={sp1.u} v={sp1.v} r={0.7} a1={sp1.ang} w={0.035} color={C.normal} fill={0.2} />
        <Arc o={r1} u={sp2.u} v={sp2.v} r={0.8} a1={sp2.ang} w={0.04} color={C.line} fill={0.2} />
      </>}
    </>
    if (normal) { labels.push({ id: 'n1', at: add(top, dW(mul(n1, 0.32))), ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>n₁</small>{vecText(n1)}</> }); labels.push({ id: 'n2', at: add(top, dW(mul(n2, 0.32))), ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>n₂</small>{vecText(n2)}</> }) }
    if (calc) { labels.push({ id: 'a1', at: add(top, [0, 0.95, 0]), ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>法向量夹角</small>{degText(res.normals ?? 0)}</> }); labels.push({ id: 'a2', at: add(r1, [0, -1.0, 0]), ax: 0.5, className: 'scene-tag key', children: <><small>二面角</small>{degText(res.value)}</> }) }
  } else if (item === 'brace') {
    spot = 'surveySE'
    const fA = roofW(footOnEast(ROOF.A)), E = W('E'), A = W('A')
    const s1 = span(sub(fA, E), sub(A, E)), s2 = span(sub(A, E), dW(mul(n2, -1)))
    extra = <>
      <Seg a={A} b={E} r={0.045} color={C.line} top={false} order={5} />
      {normal && <>
        <Poly pts={east} color={C.plane} opacity={0.18} />
        <Arrow a={E} b={add(E, dW(mul(n2, 0.3)))} r={0.04} color={C.normal} head={0.28} />
        <Dash a={E} b={add(E, dW(mul(n2, -0.4)))} r={0.02} color={C.normal} gap={0.15} />
      </>}
      {calc && <>
        <Dash a={E} b={fA} r={0.025} gap={0.25} />
        <Arc o={E} u={s1.u} v={s1.v} r={1.2} a1={s1.ang} w={0.04} color={C.line} fill={0.18} />
        <Arc o={E} u={s2.u} v={s2.v} r={1.0} a1={s2.ang} w={0.035} color={C.normal} fill={0.15} />
      </>}
    </>
    labels.push({ id: 'ae', at: add(roofW([2, 3, 1.5]), [0, 0.1, 0]), ax: 1, className: 'scene-tag -translate-y-1/2', children: '斜撑 AE' })
    if (calc) labels.push({ id: 'b', at: add(E, [-0.6, -1.1, 0.4]), ax: 1, className: 'scene-tag key', children: <><small>线面角</small>{degText(res.value)}</> })
    if (calc) labels.push({ id: 'c', at: add(E, [0.4, -1.0, 0.6]), ax: 0, className: 'scene-tag', children: <><small>和法向量</small>{degText(90 - res.value)} · 互余</> })
  } else {
    spot = 'surveyS'
    const P = W('P'), F = roofW(footOnWest()), E = W('E')
    extra = <>
      <mesh position={[P[0] - 0.25, P[1] + 0.2, P[2] + 0.3]} castShadow><cylinderGeometry args={[0.08, 0.12, 0.4, 16]} /><meshStandardMaterial color="#ffe9a8" emissive="#ffcf5c" emissiveIntensity={0.8} /></mesh>
      {normal && <><Poly pts={west} color={C.plane} opacity={0.2} /><Arrow a={F} b={add(F, dW(mul(n1, 0.3)))} r={0.04} color={C.normal} head={0.28} /></>}
      {calc && <>
        <Seg a={P} b={F} r={0.045} color={C.normal} />
        <RightMark o={F} u={nrm(sub(P, F))} v={[0, 0, -1]} s={0.25} />
        <Dash a={P} b={E} r={0.025} gap={0.2} />
        <Dot p={F} r={0.08} color={C.normal} />
      </>}
    </>
    if (calc) { labels.push({ id: 'd', at: add(mul(add(P, F), 0.5), [0.2, 0, 0]), ax: 0, className: 'scene-tag key -translate-y-1/2', children: `${fx(res.value)} m` }); labels.push({ id: 'h', at: add(mul(add(P, E), 0.5), [0.15, 0, 0]), ax: 0, className: 'scene-tag -translate-y-1/2', children: `${fx(ROOF.E[2])} m` }) }
  }
  const aimW = aim ? W(aim) : null
  return (
    <At at={spot} labels={labels}>
      <Station aim={aimW} />
      {/* 坐标轴：原点 A，x 红、y 绿、z 蓝，每米一个刻度点 */}
      {axes.map(([v, c]) => <group key={c}><Arrow a={roofW([0, 0, 0])} b={roofW(mul(v, 2.1))} r={0.03} color={c} head={0.22} />{[1, 2].map(k => <Dot key={k} p={roofW(mul(v, k))} r={0.04} color={c} />)}</group>)}
      {aimW && <Seg a={HEAD} b={aimW} r={0.012} color="#ff3b30" />}
      {/* 屋架上能点的节点 */}
      {Object.keys(ROOF).map(k => <group key={k}>
        <Dot p={W(k)} r={seen.includes(k) ? 0.08 : 0.05} color={seen.includes(k) ? '#ffffff' : '#ffd9a6'} />
        <mesh position={W(k)} onClick={e => { e.stopPropagation(); onPick(k) }} onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}><sphereGeometry args={[0.3, 10, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      </group>)}
      {extra}
    </At>
  )
}
