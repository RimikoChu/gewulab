// 拓展课的器材：工作室东北角的木工作台。台面坐标按分米（x 向右，y 向上，z 朝镜头）。
// 左边一只 4 × 3 × 2 dm 的瓦楞纸盒和一卷红线；中间一只直径 6 dm 的泡沫球放在环形托座上；右边一块斜放的图板、一把丁字尺和一块 4 dm 见方的木板。
import { useMemo, type ReactNode } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal } from '@/lab-kit'
import { C, Dash, Dot, FadePlane, Poly, Seg } from './marks'
import { makeCardboard, makeCutFace, makeEps, makeGridPaper } from './mats'
import { BALL, BOX, boxRoute, type V3 } from './physics'
import { DESK } from './spots'

const cl = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
/** 纸盒的前左下角 S 在台面上的位置；盒子的 x 向右、y 向上、z 向后 */
export const BOX_AT: V3 = [-10.2, 0, 2.2]
export const bx = (p: V3): V3 => [BOX_AT[0] + p[0], BOX_AT[1] + p[1] + 0.02, BOX_AT[2] - p[2]]
/** 球心、图板 */
export const BALL_AT: V3 = [0.5, 3.6, 0.5]
export const BOARD = { o: [7.4, 0.02, -0.5] as V3, tilt: 0.42 }
/** 图板上的一点（u 向右、v 沿板面往上，dm）→ 台面坐标 */
export const onBoard = (u: number, v: number): V3 => [BOARD.o[0] + u, BOARD.o[1] + 1.3 + v * Math.sin(BOARD.tilt) + 0.05 * Math.cos(BOARD.tilt), BOARD.o[2] - v * Math.cos(BOARD.tilt) + 0.05 * Math.sin(BOARD.tilt)]

function Panel({ w, h, tex }: { w: number; h: number; tex: THREE.Texture }) {
  return <mesh position={[w / 2, h / 2, 0]} castShadow receiveShadow><boxGeometry args={[w, h, 0.05]} /><meshStandardMaterial map={tex} roughness={0.9} /></mesh>
}

/**
 * 纸盒：way 是哪一种摊法，k 是摊开的进度，line 是红线拉到几成。
 * 0：前面绕前上棱往外翻平，和顶面在同一个水平面里；1：左面绕左上棱往外翻平，和顶面在一起；2：右面绕前右棱往前翻，和前面在同一个竖直面里。
 * 翻出去的那一面和它上面的那段红线放在同一个转动的组里，跟着一起转。
 */
function Box({ way, k, line }: { way: 0 | 1 | 2; k: number; line: number }) {
  const tex = useMemo(() => makeCardboard(), [])
  const { a, b, c } = BOX, e = ease(k), r = boxRoute(way)
  const S: V3 = [0, 0, 0], E: V3 = [a, c, b], q = r.q
  const t1 = cl(line * 2), t2 = cl(line * 2 - 1)
  const part = (p: V3, w: V3, t: number): V3 => [p[0] + (w[0] - p[0]) * t, p[1] + (w[1] - p[1]) * t, p[2] + (w[2] - p[2]) * t]
  const red = (p: V3, w: V3) => <Seg a={p} b={w} r={0.06} color="#e8322a" top={false} />
  /** 盒子坐标 → 转动组里的坐标（相对于转轴上的一点 o，按没翻开时的样子） */
  const rel = (p: V3, o: V3): V3 => [p[0] - o[0], p[1] - o[1], -(p[2] - o[2])]
  const P = {
    top: <group key="top" position={bx([0, c, 0])} rotation-x={-Math.PI / 2}><Panel w={a} h={b} tex={tex} /></group>,
    bottom: <group key="bottom" position={bx([0, 0, 0])} rotation-x={-Math.PI / 2}><Panel w={a} h={b} tex={tex} /></group>,
    back: <group key="back" position={bx([0, 0, b])}><Panel w={a} h={c} tex={tex} /></group>,
    front: <group key="front" position={bx([0, 0, 0])}><Panel w={a} h={c} tex={tex} /></group>,
    left: <group key="left" position={bx([0, 0, 0])} rotation-y={Math.PI / 2}><Panel w={b} h={c} tex={tex} /></group>,
    right: <group key="right" position={bx([a, 0, 0])} rotation-y={Math.PI / 2}><Panel w={b} h={c} tex={tex} /></group>,
  }
  let fixed: ReactNode[] = [], mov: ReactNode = null
  if (way === 0) {
    const o: V3 = [0, c, 0]
    fixed = [P.top, P.bottom, P.back, P.left, P.right]
    mov = <group position={bx(o)} rotation-x={-e * Math.PI / 2}>
      <group position={[0, -c, 0]}><Panel w={a} h={c} tex={tex} /></group>
      {line > 0 && red(rel(S, o), rel(part(S, q, t1), o))}
      <Dot p={rel(S, o)} r={0.18} color={C.line} />
    </group>
    if (t2 > 0) fixed.push(<group key="r2">{red(bx(q), bx(part(q, E, t2)))}</group>)
  } else if (way === 1) {
    const o: V3 = [0, c, 0]
    fixed = [P.top, P.bottom, P.back, P.front, P.right]
    mov = <group position={bx(o)} rotation-z={-e * Math.PI / 2}>
      <group position={[0, -c, 0]} rotation-y={Math.PI / 2}><Panel w={b} h={c} tex={tex} /></group>
      {line > 0 && red(rel(S, o), rel(part(S, q, t1), o))}
      <Dot p={rel(S, o)} r={0.18} color={C.line} />
    </group>
    if (t2 > 0) fixed.push(<group key="r2">{red(bx(q), bx(part(q, E, t2)))}</group>)
  } else {
    const o: V3 = [a, 0, 0]
    fixed = [P.top, P.bottom, P.back, P.front, P.left, <Dot key="s" p={bx(S)} r={0.18} color={C.line} />]
    if (line > 0) fixed.push(<group key="r1">{red(bx(S), bx(part(S, q, t1)))}</group>)
    mov = <group position={bx(o)} rotation-y={-e * Math.PI / 2}>
      <group rotation-y={Math.PI / 2}><Panel w={b} h={c} tex={tex} /></group>
      {t2 > 0 && red(rel(q, o), rel(part(q, E, t2), o))}
      <Dot p={rel(E, o)} r={0.18} color={C.line} />
    </group>
  }
  return <group>
    {fixed}{mov}
    {way !== 2 && <Dot p={bx(E)} r={0.18} color={C.line} />}
    {/* 一卷红线 */}
    <mesh position={[BOX_AT[0] + 1.2, 0.45, BOX_AT[2] + 2.2]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.5, 0.5, 0.6, 24]} /><meshStandardMaterial color="#c8302a" roughness={0.8} /></mesh>
  </group>
}

/** 泡沫球：d 是切的位置离球心多远（dm，null 没切），cut 切的进度，lift 搬开的进度 */
function Ball({ d, cut, lift }: { d: number | null; cut: number; lift: number }) {
  const foam = useMemo(() => { const t = makeEps().clone(); t.repeat.set(3, 1.5); t.needsUpdate = true; return t }, [])
  const amber = useMemo(() => makeCutFace(), [])
  const R = BALL, mat = <meshStandardMaterial map={foam} bumpMap={foam} bumpScale={0.6} color="#ffffff" roughness={0.95} side={THREE.DoubleSide} />
  const th = d === null || d >= R ? 0 : Math.acos(d / R), r = d === null ? 0 : Math.sqrt(Math.max(0, R * R - d * d))
  const split = d !== null && d < R && cut >= 1
  const e = ease(lift)
  return <group>
    {/* 托座 */}
    <mesh position={[BALL_AT[0], 0.3, BALL_AT[2]]} castShadow receiveShadow><cylinderGeometry args={[1.6, 1.8, 0.6, 40]} /><Metal kind="aluminum" grain="turned" /></mesh>
    {!split ? <mesh position={BALL_AT} castShadow receiveShadow><sphereGeometry args={[R, 64, 40]} />{mat}</mesh> : <>
      <mesh position={BALL_AT} castShadow receiveShadow><sphereGeometry args={[R, 64, 40, 0, Math.PI * 2, th, Math.PI - th]} />{mat}</mesh>
      <mesh position={[BALL_AT[0], BALL_AT[1] + d! + 0.01, BALL_AT[2]]} rotation-x={-Math.PI / 2}><circleGeometry args={[r, 64]} /><meshStandardMaterial map={amber} roughness={0.9} /></mesh>
      {/* 上面那一块：抬起来、翻过来，切面朝上放到左前方 */}
      <group position={[BALL_AT[0] - 3.2 * e, (BALL_AT[1] + d!) * (1 - e) + (R - d! + 0.02) * e + 2.5 * Math.sin(e * Math.PI), BALL_AT[2] + 4.6 * e]} rotation-z={e * Math.PI}>
        <group position={[0, -d!, 0]}>
          <mesh castShadow><sphereGeometry args={[R, 64, 20, 0, Math.PI * 2, 0, th]} />{mat}</mesh>
          <mesh position={[0, d! - 0.01, 0]} rotation-x={Math.PI / 2}><circleGeometry args={[r, 64]} /><meshStandardMaterial map={amber} roughness={0.9} /></mesh>
        </group>
      </group>
    </>}
    {d !== null && cut > 0 && cut < 1 && <>
      <FadePlane o={[BALL_AT[0], BALL_AT[1] + d, BALL_AT[2]]} u={[1, 0, 0]} v={[0, 0, 1]} su={4.4} sv={4.4} opacity={0.3} />
      <Seg a={[BALL_AT[0] - 4.2, BALL_AT[1] + d, BALL_AT[2] + 4.5 - 9 * cut]} b={[BALL_AT[0] + 4.2, BALL_AT[1] + d, BALL_AT[2] + 4.5 - 9 * cut]} r={0.05} color="#ff5a1f" />
    </>}
    {d !== null && d >= R && cut >= 1 && <><Dot p={[BALL_AT[0], BALL_AT[1] + R, BALL_AT[2]]} r={0.18} color={C.line} /><FadePlane o={[BALL_AT[0], BALL_AT[1] + d, BALL_AT[2]]} u={[1, 0, 0]} v={[0, 0, 1]} su={3.5} sv={3.5} opacity={0.22} /></>}
    {split && lift > 0.99 && <>
      <Seg a={[BALL_AT[0], BALL_AT[1] + d! + 0.05, BALL_AT[2]]} b={[BALL_AT[0] + r, BALL_AT[1] + d! + 0.05, BALL_AT[2]]} r={0.06} color={C.line} />
      {d! > 0 && <><Dash a={[BALL_AT[0], BALL_AT[1], BALL_AT[2]]} b={[BALL_AT[0], BALL_AT[1] + d! + 0.05, BALL_AT[2]]} r={0.04} gap={0.3} /><Seg a={[BALL_AT[0], BALL_AT[1], BALL_AT[2]]} b={[BALL_AT[0] + r, BALL_AT[1] + d! + 0.05, BALL_AT[2]]} r={0.04} color={C.normal} /></>}
      <Dot p={[BALL_AT[0], BALL_AT[1], BALL_AT[2]]} r={0.12} color={C.aux} />
    </>}
  </group>
}

/** 图板、丁字尺、木板；h 横边画了几成，dpt 纵深边画了几成，area 量面积 */
function Board({ h, dpt, area }: { h: number; dpt: number; area: boolean }) {
  const paper = useMemo(() => makeGridPaper(), [])
  const L = 4, s45 = Math.SQRT1_2, x0 = -2.6, y0 = 1.6
  const A: [number, number] = [x0, y0], B: [number, number] = [x0 + L * h, y0]
  const dd = 2 * dpt
  const P = (u: number, v: number) => onBoard(u, v)
  return <group>
    <group position={[BOARD.o[0], BOARD.o[1] + 1.3, BOARD.o[2]]} rotation-x={-(Math.PI / 2 - BOARD.tilt)}>
      <RoundedBox args={[8, 6.5, 0.25]} radius={0.06} position={[0, 3.25, -0.13]} castShadow receiveShadow><meshStandardMaterial color="#b89a72" roughness={0.7} /></RoundedBox>
      <mesh position={[0, 3.25, 0.002]}><planeGeometry args={[7.5, 6]} /><meshStandardMaterial map={paper} roughness={0.9} /></mesh>
      {/* 丁字尺 */}
      <mesh position={[0, 0.9, 0.06]} castShadow><boxGeometry args={[7.7, 0.6, 0.06]} /><meshStandardMaterial color="#e9dcc0" roughness={0.6} /></mesh>
      <mesh position={[-4.1, 0.9, 0.06]} castShadow><boxGeometry args={[0.3, 1.6, 0.25]} /><meshStandardMaterial color="#e9dcc0" roughness={0.6} /></mesh>
    </group>
    {/* 支撑图板的木块 */}
    <mesh position={[BOARD.o[0], 0.65, BOARD.o[2] - 2.4]} castShadow><boxGeometry args={[7, 1.3, 0.8]} /><meshStandardMaterial color="#7a5c3e" roughness={0.8} /></mesh>
    {/* 摊在台面上的木板：4 dm 见方，横边橙色、纵深边青色 */}
    <group position={[BOARD.o[0] - 2, 0.02, 3.6]}>
      <mesh position={[2, 0.15, -2]} castShadow receiveShadow><boxGeometry args={[4, 0.3, 4]} /><meshStandardMaterial color="#c9a26e" roughness={0.7} /></mesh>
      <Seg a={[0, 0.32, 0]} b={[4, 0.32, 0]} r={0.06} color={C.line} top={false} />
      <Seg a={[0, 0.32, -4]} b={[4, 0.32, -4]} r={0.06} color={C.line} top={false} />
      <Seg a={[0, 0.32, 0]} b={[0, 0.32, -4]} r={0.06} color={C.plane} top={false} />
      <Seg a={[4, 0.32, 0]} b={[4, 0.32, -4]} r={0.06} color={C.plane} top={false} />
    </group>
    {/* 画在图板上的直观图 */}
    {h > 0 && <Seg a={P(...A)} b={P(...B)} r={0.06} color={C.line} />}
    {dpt > 0 && <>
      <Seg a={P(...A)} b={P(A[0] + dd * s45, A[1] + dd * s45)} r={0.06} color={C.plane} />
      <Seg a={P(x0 + L, y0)} b={P(x0 + L + dd * s45, y0 + dd * s45)} r={0.06} color={C.plane} />
      {dpt > 0.99 && <Seg a={P(x0 + 2 * s45, y0 + 2 * s45)} b={P(x0 + L + 2 * s45, y0 + 2 * s45)} r={0.06} color={C.line} />}
    </>}
    {area && <>
      <Poly pts={[P(x0, y0), P(x0 + L, y0), P(x0 + L + 2 * s45, y0 + 2 * s45), P(x0 + 2 * s45, y0 + 2 * s45)]} color={C.face} opacity={0.4} top />
      <Dash a={P(x0 + 2 * s45, y0 + 2 * s45)} b={P(x0 + 2 * s45, y0)} r={0.035} gap={0.25} />
    </>}
  </group>
}

export interface XState { topic: 'box' | 'ball' | 'draw'; way: 0 | 1 | 2; unfold: number; line: number; d: number | null; cut: number; lift: number; h: number; dpt: number; area: boolean }
export const X0: XState = { topic: 'box', way: 0, unfold: 0, line: 0, d: null, cut: 0, lift: 0, h: 0, dpt: 0, area: false }

export function BenchSet({ s = X0 }: { s?: XState }) {
  return <group position={DESK.x.o} rotation-y={DESK.x.f} scale={0.1}>
    <Box way={s.way} k={s.unfold} line={s.line} />
    {s.topic === 'ball' && <Ball d={s.d} cut={s.cut} lift={s.lift} />}
    <Board h={s.h} dpt={s.dpt} area={s.area} />
  </group>
}
