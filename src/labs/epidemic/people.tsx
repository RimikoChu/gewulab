// 城里的人：简化但比例正常的人形（头、头发、脖子、躯干、胳膊、手、腿、鞋分开），身高约 1.7 m。
// 站着的路人按几种穿着各做一个模型，用 InstancedMesh 摆很多个；那位感染者单独做，走路时胳膊和腿前后摆。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Kit, type V3 } from './parts'

const SKIN = ['#e9c4a2', '#d9a982', '#c48d68']
/** 几种穿着：上衣、裤子、头发 */
const OUTFITS: [string, string, string][] = [
  ['#3f6f9e', '#2d3036', '#1d1a18'], ['#c9563f', '#3b4250', '#2b2320'], ['#e7e2d6', '#4b5a6b', '#1d1a18'], ['#4f7f52', '#2e2b28', '#3a2a20'],
  ['#d9a531', '#3a3f48', '#1d1a18'], ['#7a4f86', '#2d3036', '#4a3626'], ['#30343a', '#5f6670', '#1d1a18'], ['#b9473f', '#e0dacd', '#2b2320'],
]
export const KINDS = OUTFITS.length

/** 躯干、头、脖子（原点在两脚之间的地面上，脸朝 +z） */
function upper(K: Kit, shirt: string, hair: string, skin: string, pants: string) {
  K.box(0.34, 0.2, 0.21, 0, 0.8, 0, pants)                                                     // 胯
  const torso = new THREE.CylinderGeometry(0.2, 0.165, 0.56, 14); torso.scale(1, 1, 0.62); K.geo(torso, shirt, [0, 1.24, 0])
  const sh = new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); sh.scale(1, 0.38, 0.62); K.geo(sh, shirt, [0, 1.52, 0])
  K.cyl(0.05, 0.09, 0, 1.53, 0, skin, 10)
  const head = new THREE.SphereGeometry(0.105, 18, 14); head.scale(0.92, 1.12, 1); K.geo(head, skin, [0, 1.68, 0.005])
  const cap = new THREE.SphereGeometry(0.112, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55); cap.scale(0.95, 1.1, 1.04); K.geo(cap, hair, [0, 1.69, -0.012], [-0.25, 0, 0])
  const nose = new THREE.SphereGeometry(0.018, 8, 6); K.geo(nose, skin, [0, 1.67, 0.105])
}
function leg(K: Kit, pants: string, x: number, shoe = '#24262a') {
  K.cyl(0.072, 0.78, x, 0.06, 0, pants, 12, 0.085)
  K.box(0.11, 0.075, 0.25, x, 0, 0.035, shoe)
}
function arm(K: Kit, shirt: string, skin: string, x: number) {
  const a = new THREE.CylinderGeometry(0.055, 0.047, 0.6, 10); K.geo(a, shirt, [x, 1.16, 0], [0, 0, x > 0 ? 0.08 : -0.08])
  const h = new THREE.SphereGeometry(0.048, 10, 8); h.scale(0.8, 1.2, 0.9); K.geo(h, skin, [x * 1.1, 0.83, 0])
}
/** 一个站着的人的模型（合成一个网格） */
export function personGeo(k: number) {
  const [shirt, pants, hair] = OUTFITS[k % KINDS], skin = SKIN[k % 3], K = new Kit()
  upper(K, shirt, hair, skin, pants); leg(K, pants, -0.1); leg(K, pants, 0.1); arm(K, shirt, skin, -0.235); arm(K, shirt, skin, 0.235)
  return K.build()
}
const geoCache = new Map<number, THREE.BufferGeometry>()
const getGeo = (k: number) => { let g = geoCache.get(k); if (!g) { g = personGeo(k); geoCache.set(k, g) } return g }

export interface Who { p: V3; ry: number; k: number; s?: number }
/** 一群站着的人：按穿着分组，每组一个 InstancedMesh */
export function Crowd({ people }: { people: Who[] }) {
  const groups = useMemo(() => { const g: Who[][] = Array.from({ length: KINDS }, () => []); people.forEach(w => g[w.k % KINDS].push(w)); return g }, [people])
  return <>{groups.map((list, k) => list.length ? <CrowdKind key={k} k={k} list={list} /> : null)}</>
}
function CrowdKind({ k, list }: { k: number; list: Who[] }) {
  const ref = useRef<THREE.InstancedMesh>(null), geo = getGeo(k)
  useEffect(() => {
    const m = ref.current; if (!m) return; const o = new THREE.Object3D()
    list.forEach((w, i) => { o.position.set(...w.p); o.rotation.set(0, w.ry, 0); o.scale.setScalar(w.s ?? 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix) })
    m.count = list.length; m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere()
  }, [list])
  return <instancedMesh ref={ref} args={[geo, undefined, Math.max(1, list.length)]} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.75} /></instancedMesh>
}

/** 那位感染者：走路时胳膊和腿前后摆；mask 时脸上有一块浅蓝色的口罩 */
export function Walker({ pos, ry, walk, mask, k = 0, onClick }: { pos: V3; ry: number; walk: boolean; mask: boolean; k?: number; onClick?: () => void }) {
  const parts = useMemo(() => {
    const [shirt, pants, hair] = OUTFITS[k], skin = SKIN[0]
    const U = new Kit(); upper(U, shirt, hair, skin, pants)
    const mk = (f: (K: Kit) => void, pivot: number) => { const K = new Kit(); f(K); const g = K.build(); g.translate(0, -pivot, 0); return g }
    return {
      body: U.build(),
      legL: mk(K => leg(K, pants, -0.1), 0.86), legR: mk(K => leg(K, pants, 0.1), 0.86),
      armL: mk(K => arm(K, shirt, skin, -0.235), 1.46), armR: mk(K => arm(K, shirt, skin, 0.235), 1.46),
    }
  }, [k])
  const L = useRef<THREE.Group>(null), R = useRef<THREE.Group>(null), AL = useRef<THREE.Group>(null), AR = useRef<THREE.Group>(null), B = useRef<THREE.Group>(null)
  const ph = useRef(0)
  useFrame((_, dt) => {
    const sw = walk ? 1 : 0; ph.current += Math.min(0.05, dt) * 9 * sw
    const a = Math.sin(ph.current) * 0.55 * sw
    if (L.current) L.current.rotation.x = a; if (R.current) R.current.rotation.x = -a
    if (AL.current) AL.current.rotation.x = -a * 0.8; if (AR.current) AR.current.rotation.x = a * 0.8
    if (B.current) B.current.position.y = Math.abs(Math.cos(ph.current)) * 0.03 * sw
  })
  const mat = <meshStandardMaterial vertexColors roughness={0.72} />
  return (
    <group position={pos} rotation-y={ry} onClick={onClick ? e => { e.stopPropagation(); onClick() } : undefined} onPointerOver={onClick ? () => { document.body.style.cursor = 'pointer' } : undefined} onPointerOut={() => { document.body.style.cursor = '' }}>
      <group ref={B}>
        <mesh geometry={parts.body} castShadow>{mat}</mesh>
        <group ref={L} position={[0, 0.86, 0]}><mesh geometry={parts.legL} castShadow>{mat}</mesh></group>
        <group ref={R} position={[0, 0.86, 0]}><mesh geometry={parts.legR} castShadow>{mat}</mesh></group>
        <group ref={AL} position={[0, 1.46, 0]}><mesh geometry={parts.armL} castShadow>{mat}</mesh></group>
        <group ref={AR} position={[0, 1.46, 0]}><mesh geometry={parts.armR} castShadow>{mat}</mesh></group>
        {mask && <mesh position={[0, 1.635, 0.088]} scale={[1, 0.72, 0.55]}><sphereGeometry args={[0.085, 16, 10, 0, Math.PI]} /><meshStandardMaterial color="#9fd0ea" roughness={0.8} side={THREE.DoubleSide} /></mesh>}
      </group>
    </group>
  )
}
