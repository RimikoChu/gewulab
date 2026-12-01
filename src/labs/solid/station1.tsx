// 第 1 课的器材：展开台上的四只白卡纸模型（圆柱、圆锥、圆台、正四棱锥），一把钢尺，一把美工刀。
// 台面坐标按分米：x 向右，y 向上，z 朝镜头，台面顶在 y = 0。整组放在 DESK.one 处，缩放 0.1 换成米。
// 每只模型有两个进度：slide（从桌边的位置挪到台子中间）和 u（展开：0 立着，0–0.15 下刀，之后摊平）。
import { useLayoutEffect, useMemo, type ReactNode } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, useSlide } from '@/lab-kit'
import { Glove } from './gear'
import { Arc, C, Dash, Seg } from './marks'
import { makeCard, makeRuler } from './mats'
import { MODELS, slant, type ModelKey, type V3 } from './physics'
import { DESK } from './spots'

const cl = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
/** 各模型在桌边的位置、摊开时在台子中间的位置（dm） */
export const HOME: Record<ModelKey, [number, number]> = { cyl: [-12.8, -4.5], cone: [-12.8, 4.5], frus: [12.8, -4.5], pyr: [12.8, 4.5] }
export const CENTER: Record<ModelKey, [number, number]> = { cyl: [0, 4], cone: [0, 3], frus: [0, 3], pyr: [0, 0] }
/** 下刀、卷开、放倒三个阶段在 u 上的分界 */
const CUT = 0.15

/** 一块按参数生成的纸面：f(i/nu, j/nv) 给出顶点。每次重画时原地改顶点，不新建模型 */
function Sheet({ nu, nv, f, deps }: { nu: number; nv: number; f: (a: number, b: number) => V3; deps: unknown[] }) {
  const card = useMemo(() => makeCard(), [])
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry(), idx: number[] = []
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1) }
    g.setIndex(idx)
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((nu + 1) * (nv + 1) * 3), 3))
    const uv = new Float32Array((nu + 1) * (nv + 1) * 2)
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) uv.set([i / nu * 3, j / nv], (i * (nv + 1) + j) * 2)
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    return g
  }, [nu, nv])
  useLayoutEffect(() => {
    const p = geo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) p.setXYZ(i * (nv + 1) + j, ...f(i / nu, j / nv))
    p.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere()
  }, deps)   // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial map={card} color="#f4f2ec" roughness={0.86} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-1} /></mesh>
}
/** 一张圆形的卡纸（底面），中心在原点，平躺 */
function Disc({ r }: { r: number }) {
  const card = useMemo(() => makeCard(), [])
  return <mesh position={[0, 0.02, 0]} castShadow receiveShadow><cylinderGeometry args={[r, r, 0.04, 64]} /><meshStandardMaterial map={card} color="#f1efe8" roughness={0.86} /></mesh>
}

/** 美工刀和握着它的手：刀尖在原点，刀身朝 dir 方向倾斜 */
function Knife({ at, show }: { at: V3; show: boolean }) {
  if (!show) return null
  return <group position={at} rotation={[0.5, 0.4, 0.15]}>
    <mesh position={[0, 0.25, 0]}><boxGeometry args={[0.05, 0.5, 0.18]} /><Metal kind="chrome" /></mesh>
    <RoundedBox args={[0.3, 1.5, 0.26]} radius={0.08} position={[0, 1.2, 0]} castShadow><meshStandardMaterial color="#f2c21b" roughness={0.45} /></RoundedBox>
    <mesh position={[0, 1.6, 0.14]}><boxGeometry args={[0.16, 0.3, 0.04]} /><meshStandardMaterial color="#2a2d30" roughness={0.5} /></mesh>
    <group position={[0, 1.25, 0]} scale={10} rotation-y={Math.PI}><Glove /></group>
  </group>
}

/** 一只模型：kind 哪一只；slide 0 在桌边、1 在中间；u 展开进度；mark 量一量时的橙色描线和虚线 */
export function Model({ kind, slide, u, mark = false, stand = false, cutting = true }: { kind: ModelKey; slide: number; u: number; mark?: boolean; stand?: boolean; cutting?: boolean }) {
  const s = ease(slide), [hx, hz] = HOME[kind], [cx, cz] = CENTER[kind]
  const pos: V3 = [hx + (cx - hx) * s, 0, hz + (cz - hz) * s]
  const uc = cl(u / CUT), knife = cutting && u > 0.001 && u < CUT + 0.02
  let body: ReactNode = null, tip: V3 = [0, 0, 0]
  if (kind === 'cyl') {
    const { r, h } = MODELS.cyl, L = 2 * Math.PI * r, ur = ease(cl((u - CUT) / 0.55)), ul = ease(cl((u - 0.7) / 0.3))
    const k = (1 - ur) / r, phi = ul * Math.PI / 2
    const f = (a: number, b: number): V3 => { const sx = (a - 0.5) * L; return k < 1e-6 ? [sx, b * h, 0] : [Math.sin(k * sx) / k, b * h, (1 - Math.cos(k * sx)) / k] }
    tip = [0, h * (1 - uc), r]
    body = <>
      <Disc r={r} />
      <group position={[0, 0, -r]} rotation-x={-phi}>
        <Sheet nu={96} nv={4} f={f} deps={[k]} />
        <group position={[0, h, 0]} rotation-x={-ul * Math.PI / 2}><group position={[0, 0, r]}><Disc r={r} /></group></group>
        {mark && ur > 0.99 && <>
          <Seg a={[-L / 2, 0.05, 0]} b={[L / 2, 0.05, 0]} r={0.07} color={C.line} />
          <Seg a={[L / 2, 0.05, 0]} b={[L / 2, h, 0]} r={0.05} color={C.face} />
        </>}
      </group>
      {mark && <Arc o={[0, 0.08, 0]} u={[1, 0, 0]} v={[0, 0, 1]} r={r} a1={Math.PI * 2} w={0.12} color={C.line} />}
    </>
  } else if (kind === 'cone' || kind === 'frus') {
    const R = MODELS.cone.r, l = slant(R, MODELS.cone.h), Phi = 2 * Math.PI * R / l, ur = ease(cl((u - CUT) / (1 - CUT)))
    const rp = R + (l - R) * ur, hp = Math.sqrt(Math.max(0, l * l - rp * rp)), psi = 2 * Math.PI * rp / l
    const r0 = kind === 'frus' ? l / 2 : 0
    const at = (rho: number, th: number): V3 => { const al = th * 2 * Math.PI / psi, d = rho * rp / l; return [d * Math.sin(al), hp * (1 - rho / l), -d * Math.cos(al)] }
    const f = (a: number, b: number): V3 => at(r0 + (l - r0) * b, (a - 0.5) * Phi)
    tip = at(r0 + (l - r0) * uc, Phi / 2)
    const slideOut = ease(cl((ur - 0.55) / 0.45))
    const topR = MODELS.frus.r2
    body = <>
      <group position={[0, 0, -(l + R) * slideOut]}><Disc r={R} /></group>
      {kind === 'frus' && <group position={[0, Math.max(0.02, hp / 2), -(r0 - topR) * ur]}><Disc r={topR} /></group>}
      <Sheet nu={96} nv={kind === 'frus' ? 6 : 12} f={f} deps={[ur]} />
      {mark && ur > 0.99 && <>
        <Seg a={[0, 0.06, 0]} b={at(l, 0)} r={0.07} color={C.line} />
        <Arc o={[0, 0.07, 0]} u={[1, 0, 0]} v={[0, 0, -1]} r={l} a0={-Phi / 2 + Math.PI / 2} a1={Phi / 2 + Math.PI / 2} w={0.12} color={C.line} />
        <Arc o={[0, 0.07, 0]} u={[1, 0, 0]} v={[0, 0, -1]} r={1.1} a0={-Phi / 2 + Math.PI / 2} a1={Phi / 2 + Math.PI / 2} w={0.07} color={C.aux} fill={0.18} />
        <group position={[0, 0, -(l + R)]}><Arc o={[0, 0.08, 0]} u={[1, 0, 0]} v={[0, 0, 1]} r={R} a1={Math.PI * 2} w={0.12} color={C.line} /></group>
        {kind === 'frus' && <>
          <Arc o={[0, 0.07, 0]} u={[1, 0, 0]} v={[0, 0, -1]} r={l / 2} a0={-Phi / 2 + Math.PI / 2} a1={Phi / 2 + Math.PI / 2} w={0.08} color={C.face} />
          <Dash a={[0, 0.07, 0]} b={at(l / 2, -Phi / 2)} r={0.04} gap={0.4} />
          <Dash a={[0, 0.07, 0]} b={at(l / 2, Phi / 2)} r={0.04} gap={0.4} />
        </>}
      </>}
      {stand && u < 0.01 && <>
        <Seg a={[0, hp, 0]} b={at(l, 0)} r={0.06} color={C.line} />
        {kind === 'cone' && <Dash a={[0, hp, 0]} b={[0, 0.05, 0]} r={0.04} gap={0.35} />}
      </>}
    </>
  } else {
    const { a, h } = MODELS.pyr, hs = slant(a / 2, h), g0 = Math.PI - Math.atan2(h, a / 2), ur = ease(cl((u - CUT) / (1 - CUT))), g = g0 * (1 - ur)
    tip = [a / 2 * uc, h * (1 - uc), a / 2 * uc]
    const card = <meshStandardMaterial map={makeCard()} color="#f4f2ec" roughness={0.86} side={THREE.DoubleSide} />
    const tri = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-a / 2, 0, 0), new THREE.Vector3(a / 2, 0, 0), new THREE.Vector3(0, hs, 0)])
    tri.computeVertexNormals()
    body = <>
      <mesh position={[0, 0.02, 0]} castShadow receiveShadow><boxGeometry args={[a, 0.04, a]} />{card}</mesh>
      {[0, 1, 2, 3].map(i => <group key={i} rotation-y={i * Math.PI / 2}>
        <group position={[0, 0.03, a / 2]} rotation-x={Math.PI / 2 - g}>
          <mesh geometry={tri} castShadow receiveShadow>{card}</mesh>
          {i === 0 && mark && ur > 0.99 && <>
            <Seg a={[0, 0.05, 0]} b={[0, hs, 0.05]} r={0.07} color={C.line} />
            <Seg a={[-a / 2, 0.05, 0.05]} b={[a / 2, 0.05, 0.05]} r={0.05} color={C.face} />
          </>}
        </group>
      </group>)}
      {stand && u < 0.01 && <Dash a={[0, h, 0]} b={[0, 0.05, 0]} r={0.04} gap={0.35} />}
    </>
  }
  return <group position={pos}>
    {body}
    <Knife at={tip} show={knife} />
  </group>
}

/** 台面上的钢尺：30 cm 和 1 m 两把 */
function Rulers() {
  const t1 = makeRuler(100), t2 = makeRuler(30)
  return <group>
    <group position={[-2, 0.03, 8.0]}><mesh rotation-x={-Math.PI / 2}><planeGeometry args={[10, 0.32]} /><meshStandardMaterial map={t1} metalness={0.7} roughness={0.35} /></mesh></group>
    <group position={[9.5, 0.03, 7.4]} rotation-y={0.3}><mesh rotation-x={-Math.PI / 2}><planeGeometry args={[3, 0.3]} /><meshStandardMaterial map={t2} metalness={0.7} roughness={0.35} /></mesh></group>
  </group>
}

/** 整张展开台上的东西。live：正在摊开哪一只（其余在桌边立着） */
export function UnfoldSet({ active, u = 0, mark = false, stand = false }: { active?: ModelKey | null; u?: number; mark?: boolean; stand?: boolean }) {
  return <group position={DESK.one.o} rotation-y={DESK.one.f} scale={0.1}>
    {(Object.keys(MODELS) as ModelKey[]).map(k => <Slid key={k} kind={k} on={active === k} u={active === k ? u : 0} mark={mark && active === k} stand={stand && active === k} />)}
    <Rulers />
  </group>
}
/** 换模型时，上一只先卷回去、挪回桌边，这一只挪到中间 */
function Slid({ kind, on, u, mark, stand }: { kind: ModelKey; on: boolean; u: number; mark: boolean; stand: boolean }) {
  const slide = useSlide(on ? 1 : 0, 0.9)
  const back = useSlide(on ? u : 0, on ? 50 : 0.9)
  return <Model kind={kind} slide={slide} u={on ? u : back} mark={mark} stand={stand} cutting={on} />
}
