// 教学体模的画法：透明树脂外壳（躯干体模、整具体模），里面是象牙白的骨架、淡蓝色海绵质感的肺、肝和装液体的囊。
import { useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { GEN, ORGANS, TORSO_CUT, type Organ } from './anat'
import { useJob } from './job'
import type { V3 } from './kit'
import { ghostMat, wet } from './mats'

const shellMat = () => ghostMat('#f4d8b6', 0.1, 0.72, 1.7)
export const useBoneMat = () => useMemo(() => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4, sheen: 0.3, sheenColor: new THREE.Color('#fff0d8') }), [])
export const ribMat = new THREE.MeshPhysicalMaterial({ color: '#e2d6bb', roughness: 0.55, clearcoat: 0.25 })

/** glow：哪些器官亮（0–1）；boneGlow：骨架亮多少；ribs：肋骨画多实（默认不透明）；dim：别的压暗多少 */
export interface Look { organs?: Organ[]; glow?: Partial<Record<Organ, number>>; boneGlow?: number; lungs?: boolean; ribs?: number; dim?: number }
const GLOW = new THREE.Color('#ffd75a')
export function Inside({ look, limbs }: { look: Look; limbs?: boolean }) {
  const bones = useJob('bones', GEN.bones), ribs = useJob('ribs', GEN.ribs), lungs = useJob('lungs', GEN.lungs), org = useJob('organs', GEN.organs)
  const bm = useBoneMat(), rib0 = look.ribs !== undefined, rm = useMemo(() => { const m = ribMat.clone(); if (look.ribs !== undefined) { m.transparent = true; m.opacity = look.ribs; m.depthWrite = false } return m }, [look.ribs])
  const lm = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, transparent: true, opacity: 0.94 }), [])
  const om = useMemo(() => Object.fromEntries((Object.keys(ORGANS) as Organ[]).map(k => [k, wet(null, { emissive: GLOW.clone(), emissiveIntensity: 0 })])) as Record<Organ, THREE.MeshPhysicalMaterial>, [])
  useMemo(() => { bm.emissive.copy(GLOW); rm.emissive.copy(GLOW); bm.emissiveIntensity = rm.emissiveIntensity = 0 }, [bm, rm])
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 1 / 30) / 0.35), d = 1 - 0.6 * (look.dim ?? 0)
    bm.emissiveIntensity += ((look.boneGlow ?? 0) - bm.emissiveIntensity) * k; rm.emissiveIntensity = bm.emissiveIntensity
    const bd = (look.boneGlow ?? 0) > 0 ? 1 : d; bm.color.r += (bd - bm.color.r) * k; bm.color.g = bm.color.b = bm.color.r
    for (const o of Object.keys(om) as Organ[]) { const g = look.glow?.[o] ?? 0; om[o].emissiveIntensity += (g - om[o].emissiveIntensity) * k; const c = g > 0 ? 1 : d; om[o].color.r += (c - om[o].color.r) * k; om[o].color.g = om[o].color.b = om[o].color.r }
    lm.color.r += (d - lm.color.r) * k; lm.color.g = lm.color.b = lm.color.r
  })
  const limb = useJob(limbs ? 'limbs' : 'ribs', limbs ? GEN.limbs : GEN.ribs)
  return <>
    {bones && <mesh geometry={bones} material={bm} castShadow />}
    {ribs && <mesh geometry={ribs} material={rm} castShadow={!rib0} renderOrder={rib0 ? 6 : 0} />}
    {limbs && limb && <mesh geometry={limb} material={bm} />}
    {look.lungs !== false && lungs && <mesh geometry={lungs} material={lm} />}
    {org && (look.organs ?? ['heart', 'liver', 'cyst', 'kidney']).map(k => <mesh key={k} geometry={org[k]} material={om[k]} />)}
  </>
}
/** 躯干体模：立在一只金属底座上 */
export function Torso({ position, yaw = 0, look = {}, children }: { position: V3; yaw?: number; look?: Look; children?: ReactNode }) {
  const g = useJob('torso', GEN.torso), m = useMemo(shellMat, [])
  return <group position={position} rotation-y={yaw}>
    <Inside look={look} />{children}
    {g && <mesh geometry={g} material={m} renderOrder={8} />}
    <mesh position-y={TORSO_CUT - 0.1} scale={[1, 1, 0.66]} castShadow receiveShadow><cylinderGeometry args={[1.72, 1.8, 0.2, 48]} /><meshStandardMaterial color="#3b454b" roughness={0.5} metalness={0.3} /></mesh>
  </group>
}
/** 整具体模：仰卧，头在画面左边。原点在髋部中间 */
const LIE = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)))
export function Lying({ position, look = {}, children }: { position: V3; look?: Look; children?: ReactNode }) {
  const g = useJob('whole', GEN.whole), m = useMemo(shellMat, [])
  return <group position={position} quaternion={LIE}>
    <Inside look={look} limbs />{children}
    {g && <mesh geometry={g} material={m} renderOrder={8} />}
  </group>
}
/** 体模里的点放平以后在哪里 */
export const lie = (p: V3, at: V3): V3 => [at[0] - p[1], at[1] + p[2], at[2] - p[0]]
