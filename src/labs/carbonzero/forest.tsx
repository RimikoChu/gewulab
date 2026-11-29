// 西边山坡上的人工林：三块杉木林，由西往东是幼龄林、中龄林、成熟林，成行成列；中龄林里一座通量观测塔，林下有土壤呼吸箱。
// 林缘朝镜头挖开一条沟，北壁上露出前排树的根和土层。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Painted, mergeParts, type Part } from '@/lab-kit'
import { FLUX, FOREST, SOIL } from './layout'
import { box, rng, type V3 } from './kit'
import { latticeParts } from './park'
import { pvTex } from './mats'
import { Grove, firTree, tube, type Spot } from './trees'

type Block = keyof Pick<typeof FOREST, 'young' | 'mid' | 'old'>
/** 一块林里每棵树的位置：成行成列，带一点偏差 */
export function blockSpots(k: Block, seed: number): Spot[] {
  const B = FOREST[k], r = rng(seed), out: Spot[] = []
  for (let z = FOREST.z1 - B.gap * 0.4; z > FOREST.z0; z -= B.gap) for (let x = B.x0 + B.gap / 2; x < B.x1; x += B.gap) {
    if (k === 'mid' && Math.hypot(x - FLUX.x, z - FLUX.z) < 2.5) continue
    out.push([x + (r() - 0.5) * B.gap * 0.25, z + (r() - 0.5) * B.gap * 0.2, r() * 6.28, 0.88 + r() * 0.22])
  }
  return out
}
/** 前排在土壤沟上方的那几棵（中龄林） */
export const frontRow = () => blockSpots('mid', 2).filter(s => s[1] > FOREST.z1 - FOREST.mid.gap && s[0] > SOIL.x0 + 0.5 && s[0] < SOIL.x1 - 0.5)

const MAKE: Record<Block, (k: number) => ReturnType<typeof firTree>> = {
  young: k => firTree(101 + k * 17, FOREST.young.h, 0.08, 520),
  mid: k => firTree(203 + k * 19, FOREST.mid.h, 0.28, 1300),
  old: k => firTree(307 + k * 23, FOREST.old.h, 0.42, 1700),
}

/** 前排树的根：贴在土壤剖面上，从树干往下、往两边分叉 */
function Roots() {
  const geo = useMemo(() => {
    const list: THREE.BufferGeometry[] = [], r = rng(77), zf = SOIL.z0 + 0.04
    for (const [x, , , s] of frontRow()) {
      const n = 6 + Math.floor(r() * 3), top = -0.05
      list.push(tube([[x, 0.15, zf - 0.15], [x, top, zf], [x + (r() - 0.5) * 0.2, -1.4 * s, zf], [x + (r() - 0.5) * 0.3, -2.3 * s, zf]], 0.2 * s, 0.03, '#5b412c', '#7a5a3e', 7, 10))
      for (let k = 0; k < n; k++) {
        const side = k % 2 ? 1 : -1, y0 = -0.1 - r() * 1.0, L = 0.9 + r() * 1.6
        const a: V3 = [x, y0, zf], b: V3 = [x + side * L * 0.5, y0 - L * 0.25 - r() * 0.2, zf], c: V3 = [x + side * L, y0 - L * 0.55 - r() * 0.5, zf]
        list.push(tube([a, b, c], 0.07 * s, 0.012, '#5b412c', '#8a6a4a', 5, 8))
        for (let j = 0; j < 3; j++) { const t = 0.4 + r() * 0.5, p: V3 = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, zf]; list.push(tube([p, [p[0] + side * (0.2 + r() * 0.3), p[1] - 0.2 - r() * 0.3, zf], [p[0] + side * (0.3 + r() * 0.4), p[1] - 0.5 - r() * 0.4, zf]], 0.025, 0.006, '#6b4c34', '#9a7a5a', 4, 5)) }
      }
    }
    // 合成一个
    const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = []
    for (const g of list) { const o = pos.length / 3; pos.push(...(g.attributes.position.array as Float32Array)); nor.push(...(g.attributes.normal.array as Float32Array)); col.push(...(g.attributes.color.array as Float32Array)); const ix = g.index!.array; for (let i = 0; i < ix.length; i++) idx.push(o + ix[i]) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx)
    return g
  }, [])
  return <mesh geometry={geo} castShadow><meshStandardMaterial vertexColors roughness={0.9} /></mesh>
}

/** 通量观测塔：格构塔，塔顶三臂超声风速仪和进气管，塔腰数据箱和太阳能板。blink：塔顶仪器的指示灯闪不闪 */
function FluxTower({ blink }: { blink: boolean }) {
  const g = useMemo(() => {
    const P: Part[] = [...latticeParts(FLUX.x, FLUX.z, FLUX.h, 0.6, 1.0, '#c2c7c9')]
    const top = FLUX.h + 0.2
    P.push(box(FLUX.x + 1.0, top, FLUX.z, 2.2, 0.08, 0.08, '#d4d7d8'))
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; P.push({ p: [FLUX.x + 2.1 + Math.cos(a) * 0.12, top + 0.25, FLUX.z + Math.sin(a) * 0.12], s: [0.015, 0.5, 0.015], c: '#2b2f33', cyl: true, r: [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4] }) }
    P.push({ p: [FLUX.x + 2.1, top + 0.08, FLUX.z], s: [0.05, 0.16, 0.05], c: '#2b2f33', cyl: true }, { p: [FLUX.x + 2.1, top + 0.5, FLUX.z], s: [0.07, 0.04, 0.07], c: '#2b2f33', cyl: true })
    P.push(box(FLUX.x + 1.6, top - 0.4, FLUX.z + 0.25, 0.3, 0.3, 0.2, '#e8e8e2'))
    P.push({ p: [FLUX.x + 0.4, FLUX.h / 2, FLUX.z + 0.25], s: [0.02, FLUX.h, 0.02], c: '#1f2326', cyl: true })
    P.push(box(FLUX.x + 0.7, 2.0, FLUX.z, 0.6, 0.8, 0.4, '#e8e8e2'), box(FLUX.x, 0, FLUX.z, 1.4, 0.3, 1.4, '#a8a59d'))
    return mergeParts(P)
  }, [])
  const pv = useMemo(() => pvTex(), [])
  const lamp = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => { if (lamp.current) lamp.current.color.set(blink && Math.sin(clock.elapsedTime * 6) > 0.2 ? '#7dffb0' : '#24402e') })
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.4} metal={0.5} /></mesh>
    <mesh position={[FLUX.x + 0.8, 4.2, FLUX.z + 0.4]} rotation-x={-0.7} castShadow><boxGeometry args={[1.0, 0.7, 0.04]} /><meshStandardMaterial map={pv} roughness={0.25} /></mesh>
    <mesh position={[FLUX.x + 1.6, FLUX.h - 0.05, FLUX.z + 0.36]}><sphereGeometry args={[0.07, 12, 8]} /><meshBasicMaterial ref={lamp} color="#24402e" toneMapped={false} /></mesh>
  </group>
}
/** 土壤呼吸箱：插在土里的一圈白色塑料环，上面扣一只罩子，一根细管接到分析仪 */
export const CHAMBER: V3 = [-229, 0, 15.6]
function Chamber() {
  const g = useMemo(() => mergeParts([
    { p: [CHAMBER[0], 0.06, CHAMBER[2]], s: [0.22, 0.12, 0.22], c: '#ecebe6', cyl: true }, { p: [CHAMBER[0], 0.2, CHAMBER[2]], s: [0.24, 0.18, 0.24], c: '#d8dadb', cyl: true },
    { p: [CHAMBER[0], 0.32, CHAMBER[2]], s: [0.08, 0.08, 0.08], c: '#3b4146', cyl: true }, box(CHAMBER[0] + 1.3, 0, CHAMBER[2] - 0.4, 0.5, 0.4, 0.35, '#3d6e95'),
  ]), [])
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.4} metal={0.1} /></mesh>
    <mesh position={[CHAMBER[0] + 0.65, 0.18, CHAMBER[2] - 0.2]} rotation={[Math.PI / 2, 0, 0.3]}><torusGeometry args={[0.65, 0.012, 6, 24, Math.PI]} /><meshStandardMaterial color="#1f2326" /></mesh>
  </group>
}

/** 整片林。grow：中龄林过一年后长高、长粗多少（放大了画）；blink：通量塔上的仪器在不在记录 */
export function Forest({ grow = 1, blink = false }: { grow?: number; blink?: boolean }) {
  const spots = useMemo(() => ({ young: blockSpots('young', 1), mid: blockSpots('mid', 2), old: blockSpots('old', 3) }), [])
  return <group>
    <Grove make={MAKE.young} kinds={2} spots={spots.young} />
    <Grove make={MAKE.mid} kinds={3} spots={spots.mid} grow={grow} />
    <Grove make={MAKE.old} kinds={2} spots={spots.old} />
    <Roots />
    <FluxTower blink={blink} />
    <Chamber />
  </group>
}
