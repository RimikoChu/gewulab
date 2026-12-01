// 立体几何 · 第 6 课的三维场景：西檐口（屋面和楼板的交线）上的大量角器。
// 量角器的盘面竖着：一条边贴楼板，指针臂贴屋面。指针臂和檐口垂直时，量到的是二面角的平面角；斜过去时，量到的是这条线和楼板所成的角。
// 到屋脊时，量角器倒挂在屋脊下面，两条边各贴一坡。
import { useMemo } from 'react'
import * as THREE from 'three'
import { Led, Metal, type Label } from '@/lab-kit'
import At from './at'
import { Arc, C, Dash, RightMark, Seg } from './marks'
import { makeDial } from './mats'
import { degText, fx, PITCH, rulerAngle, type V3 } from './physics'
import { SLAB as S } from './spots'

const R = 0.8
const p = PITCH * Math.PI / 180

/** 一只量角器：o 是圆心，X 是 0° 的方向，Y 是 90° 的方向；arm 是指针臂和 X 的夹角（度） */
function Protractor({ o, X, Y, arm, text }: { o: V3; X: V3; Y: V3; arm: number; text: string }) {
  const dial = useMemo(() => makeDial(), [])
  const q = useMemo(() => { const x = new THREE.Vector3(...X), y = new THREE.Vector3(...Y), z = x.clone().cross(y); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)) }, [X.join(), Y.join()])   // eslint-disable-line react-hooks/exhaustive-deps
  return <group position={o} quaternion={q}>
    <mesh position={[0, R / 2, 0]} castShadow><planeGeometry args={[2 * R, R]} /><meshStandardMaterial map={dial} transparent alphaTest={0.3} metalness={0.5} roughness={0.45} side={THREE.DoubleSide} /></mesh>
    {/* 底边：一根铝尺 */}
    <mesh position={[0, -0.015, 0]} castShadow><boxGeometry args={[2 * R + 0.1, 0.03, 0.025]} /><Metal kind="aluminum" grain="brushed" /></mesh>
    {/* 指针臂 */}
    <group rotation-z={arm * Math.PI / 180}><mesh position={[0.55, 0, 0.02]} castShadow><boxGeometry args={[1.1, 0.04, 0.02]} /><Metal kind="aluminum" grain="brushed" /></mesh></group>
    <mesh rotation-x={Math.PI / 2} position={[0, 0, 0.03]}><cylinderGeometry args={[0.04, 0.04, 0.04, 20]} /><Metal kind="steel" grain="turned" /></mesh>
    <group position={[0, 0.16, 0.02]}><Led text={text} w={0.3} h={0.1} /></group>
  </group>
}

export interface S6 { skew: number; zP: number; slide: number; ridge: boolean; measured: boolean; far?: boolean }

export default function Scene6({ st }: { st: S6 }) {
  const { skew, zP, ridge, measured, far } = st
  const labels: Label[] = []
  let body: React.ReactNode
  if (!ridge) {
    const o: V3 = [4, S + 0.02, zP], e: V3 = [0, 0, -1], u: V3 = [Math.cos(p), Math.sin(p), 0], sk = skew * Math.PI / 180
    const r: V3 = [Math.cos(sk) * e[0] + Math.sin(sk) * u[0], Math.cos(sk) * e[1] + Math.sin(sk) * u[1], Math.cos(sk) * e[2] + Math.sin(sk) * u[2]]
    const hl = Math.hypot(r[0], r[2]), X: V3 = [r[0] / hl, 0, r[2] / hl], a = rulerAngle(PITCH, skew)
    body = <>
      <Seg a={[4, S + 0.03, 6.1]} b={[4, S + 0.03, -6.1]} r={0.05} color={C.line} />
      <Protractor o={o} X={X} Y={[0, 1, 0]} arm={a} text={measured ? fx(a) : '--.--'} />
      {measured && <>
        <Arc o={o} u={X} v={[0, 1, 0]} r={0.42} a1={a * Math.PI / 180} w={0.025} color={C.line} fill={0.2} />
        <Seg a={o} b={[o[0] + r[0] * 1.5, o[1] + r[1] * 1.5, o[2] + r[2] * 1.5]} r={0.02} color={C.line} />
        <Dash a={o} b={[o[0] + X[0] * 1.6, o[1], o[2] + X[2] * 1.6]} r={0.014} gap={0.1} />
        {skew > 89.9 ? <>
          <RightMark o={o} u={X} v={[0, 0, -1]} s={0.13} />
          <RightMark o={o} u={u} v={[0, 0, -1]} s={0.13} />
        </> : <Arc o={o} u={e} v={u} r={0.3} a1={sk} w={0.02} color={C.aux} opacity={0.8} />}
      </>}
    </>
    if (measured) labels.push({ id: 'a', at: [o[0] + X[0] * 0.5 + 0.1, o[1] + 0.25, o[2] + X[2] * 0.5], ax: 0, className: 'scene-tag key -translate-y-1/2', children: degText(a) })
    if (measured && skew < 89.9) labels.push({ id: 's', at: [o[0] - 0.1, o[1] + 0.15, o[2] - 0.35], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>和檐口成</small>{degText(skew)}</> })
    labels.push({ id: 'eave', at: [3.85, S - 0.1, zP], ax: 1, className: 'scene-tag', children: '檐口 = 棱' })
  } else {
    const o: V3 = [8, S + 3.0, zP], a0 = PITCH, a1 = 180 - PITCH
    body = <>
      <Seg a={[8, S + 3.02, 6.1]} b={[8, S + 3.02, -6.1]} r={0.06} color={C.line} />
      <Protractor o={o} X={[1, 0, 0]} Y={[0, -1, 0]} arm={a1} text={measured ? fx(a1 - a0) : '--.--'} />
      <group>{/* 另一条边贴东坡 */}<Seg a={o} b={[o[0] + Math.cos(p) * 1.1, o[1] - Math.sin(p) * 1.1, o[2]]} r={0.022} color="#c9ccce" top={false} /></group>
      {measured && <Arc o={o} u={[1, 0, 0]} v={[0, -1, 0]} r={0.45} a0={a0 * Math.PI / 180} a1={a1 * Math.PI / 180} w={0.025} color={C.line} fill={0.2} />}
    </>
    if (measured) labels.push({ id: 'a', at: [o[0], o[1] - 0.6, o[2]], ax: 0.5, className: 'scene-tag key', children: degText(a1 - a0) })
    labels.push({ id: 'ridge', at: [8, S + 3.15, -4], ax: 0.5, className: 'scene-tag -translate-y-full', children: '屋脊 = 棱' })
  }
  return (
    <At at={ridge ? 'ridgeS' : skew < 89.9 || far ? 'eaveSW' : 'eaveS'} labels={labels}>
      {body}
    </At>
  )
}
