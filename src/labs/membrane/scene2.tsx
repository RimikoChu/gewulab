// 物质进出细胞 · 第 2 课（和拓展 2）的器材：实验台上一台显微镜，载物台上一张洋葱表皮临时装片；左边两只滴瓶、一叠吸水纸、半个紫色洋葱；
// 一只戴手套的手捏着吸水纸条贴在盖玻片右边引流。显微镜上方悬着视野：一块圆玻片，里面是立体的表皮细胞。
import { type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { Beam, DropBottle, Glove, Lens, Microscope, Onion, PaperStack, STAGE_Y, Slide } from './gear'
import type { V3 } from './kit'
import { M } from './world'

/** 视野玻片相对实验台这一格（O）的位置、后仰的角度、半径；显微镜的位置 */
export const FIELD = { pos: [0.9, 3.25, 0.6] as V3, tilt: -0.3, R: 2.55 }
export const SCOPE: V3 = [-2.5, 0, 0.2]

/** wet：吸水纸湿了多少（0–1）；liquid：盖玻片下液体的颜色 */
export function Bench2({ wet, liquid, children }: { wet: number; liquid: string; children?: ReactNode }) {
  const paper = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(() => { paper.current?.color.set('#f4f2ea').lerp(new THREE.Color('#c9c2ae'), wet) })
  const eye: V3 = [SCOPE[0], 0.39 * M, SCOPE[2]]
  return <group>
    <group position={SCOPE} rotation-y={0.35}>
      <Microscope />
      <group position={[0, STAGE_Y * M + 0.0002 * M, 0]}><Slide liquid={liquid} /></group>
      {/* 吸水纸条贴着盖玻片右边，手捏着另一头 */}
      <group position={[0.034 * M, STAGE_Y * M + 0.003 * M, 0]} rotation-z={0.12}>
        <mesh position-x={0.02 * M}><boxGeometry args={[0.04 * M, 0.0006 * M, 0.01 * M]} /><meshStandardMaterial ref={paper} color="#f4f2ea" roughness={0.95} /></mesh>
        <group position={[0.045 * M, 0.012 * M, 0]} rotation={[0, 0, -1.1]}><Glove s={0.0055 * M} /></group>
      </group>
    </group>
    <group position={[-4.1, 0, 0.5]}><DropBottle label="蔗糖溶液|0.30 g/mL" /></group>
    <group position={[-3.75, 0, 0.75]}><DropBottle label="清水|" /></group>
    <group position={[-1.1, 0, 0.9]} rotation-y={0.3}><PaperStack /></group>
    <group position={[-4.5, 0, 1.0]} rotation-y={-2.2}><Onion /></group>
    {/* 目镜到视野的一束淡光 */}
    <Beam from={eye} to={[FIELD.pos[0], FIELD.pos[1] - 0.2, FIELD.pos[2] - 0.5]} r0={0.04} r1={FIELD.R * 0.85} opacity={0.045} />
    <group position={FIELD.pos} rotation-x={FIELD.tilt}><Lens r={FIELD.R} tint="#cfe3ea">{children}</Lens></group>
  </group>
}
