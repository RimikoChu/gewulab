// 滑槽（第 5 课）：不锈钢 U 形槽从夹层边斜下来（高 3.0 m、底 4.0 m、斜长 5.0 m），接一段水平的缓冲台；槽底一条可以抽换的衬板。
// 槽的下端和缓冲台都架在 0.6 m 高的钢支架上（槽顶在夹层地面上方 0.6 m，正好接夹层上的上包皮带）。
// 坐标：ChuteRig 的原点在斜槽的下端（槽底面上），斜槽向 +x 上升，缓冲台向 -x 伸出去。
import { useMemo } from 'react'
import * as THREE from 'three'
import { Metal } from '@/lab-kit'
import { Plate } from './gear'
import { linerTex, rep } from './mats'
import { CHUTE, type LinerKey } from './physics'

export const CH_Y = 0.6
/** 缓冲台长度 */
export const RUN_L = 9.4
export const THETA = Math.atan2(CHUTE.sin, CHUTE.cos)
const W = 0.72, WALL = 0.16, T = 0.006
const steel = <Metal kind="stainless" grain="brushed" rough={0.45} env={0.8} />
const frame = <meshPhysicalMaterial color="#3d4650" roughness={0.45} clearcoat={0.4} clearcoatRoughness={0.3} />

/** U 形槽的一段（沿 +x 长 len）：底板、两侧挡边、挡边上沿卷边 */
function Trough({ len }: { len: number }) {
  return <group>
    <mesh position={[len / 2, -T / 2, 0]} castShadow receiveShadow><boxGeometry args={[len, T, W]} />{steel}</mesh>
    {[-1, 1].map(s => <group key={s}>
      <mesh position={[len / 2, WALL / 2, s * (W / 2 + T / 2)]} castShadow receiveShadow><boxGeometry args={[len, WALL + T, T]} />{steel}</mesh>
      <mesh position={[len / 2, WALL + 0.008, s * (W / 2 + 0.012)]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.012, 0.012, len, 10]} />{steel}</mesh>
    </group>)}
    {/* 槽底下的加强筋 */}
    {Array.from({ length: Math.floor(len / 0.8) }, (_, i) => <mesh key={i} position={[0.4 + i * 0.8, -0.04, 0]}><boxGeometry args={[0.04, 0.07, W]} />{frame}</mesh>)}
  </group>
}

function Liner({ len, kind }: { len: number; kind: LinerKey }) {
  const t = linerTex()
  const mat = useMemo(() => kind === 'steel' ? null : rep(kind === 'rubber' ? t.rubber : t.felt, len / 0.5, 1.4), [kind, len, t])
  return <mesh position={[len / 2, 0.006, 0]} receiveShadow castShadow>
    <boxGeometry args={[len, 0.012, W - 0.02]} />
    {kind === 'steel' ? <Metal kind="stainless" grain="brushed" rough={0.25} /> : <meshStandardMaterial map={mat} roughness={kind === 'rubber' ? 0.7 : 1} />}
  </mesh>
}

/** 斜槽 + 缓冲台 + 支架 + 底端光电门。lit：光电门正被挡着 */
export function ChuteRig({ liner, lit = false }: { liner: LinerKey; lit?: boolean }) {
  const legsSlope = [0.3, 1.9, 3.5]
  return <group>
    {/* 斜槽 */}
    <group rotation-z={THETA}><Trough len={CHUTE.L} /><Liner len={CHUTE.L} kind={liner} />
      {/* 底端光电门：两根立柱夹着槽口，一束光横穿过去 */}
      <group position-x={0.22}>
        {[-1, 1].map(s => <group key={s} position-z={s * (W / 2 + 0.06)}>
          <mesh position-y={0.12} castShadow><boxGeometry args={[0.05, 0.36, 0.05]} /><meshStandardMaterial color="#17191b" roughness={0.5} /></mesh>
          <mesh position={[0, 0.1, -s * 0.026]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.012, 0.012, 0.004, 12]} /><meshBasicMaterial color={lit ? '#ff4040' : '#5a1a1a'} toneMapped={false} /></mesh>
        </group>)}
        <mesh position-y={0.1} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.002, 0.002, W + 0.1, 6]} /><meshBasicMaterial color="#ff5050" transparent opacity={lit ? 0.9 : 0.3} toneMapped={false} /></mesh>
        <mesh position-y={0.31}><boxGeometry args={[0.05, 0.04, W + 0.17]} /><meshStandardMaterial color="#17191b" roughness={0.5} /></mesh>
      </group>
    </group>
    {/* 缓冲台 */}
    <group position-x={-RUN_L}><Trough len={RUN_L} /><Liner len={RUN_L} kind={liner} /></group>
    {/* 缓冲台尽头的挡板 */}
    <mesh position={[-RUN_L - 0.02, 0.12, 0]} castShadow><boxGeometry args={[0.04, 0.26, W + 0.04]} /><meshStandardMaterial color="#1c1f22" roughness={0.8} /></mesh>
    {/* 支架：缓冲台每 1.6 m 一对腿，斜槽下面三对越来越高的腿 */}
    {Array.from({ length: 7 }, (_, i) => -0.3 - i * 1.5).concat(legsSlope).map(x => {
      const top = x > 0 ? x * Math.tan(THETA) - 0.05 : -0.05
      const h = CH_Y + top
      return [-1, 1].map(s => <group key={`${x}${s}`} position={[x, -CH_Y, s * (W / 2 - 0.04)]}>
        <mesh position-y={h / 2} castShadow><boxGeometry args={[0.05, h, 0.05]} />{frame}</mesh>
        <mesh position-y={0.01}><boxGeometry args={[0.12, 0.02, 0.12]} />{frame}</mesh>
      </group>)
    })}
    <Plate lines={['滑槽']} w={0.6} h={0.16} position={[2.0 * Math.cos(THETA), 2.0 * Math.sin(THETA) - 0.12, W / 2 + 0.01]} rotation-z={THETA} />
  </group>
}

/** 衬板架：一只 A 字形钢架上靠着三块备用衬板 */
export function LinerRack() {
  const t = linerTex()
  const mats = useMemo(() => ({ rub: rep(t.rubber, 4, 1), felt: rep(t.felt, 4, 1) }), [t])
  return <group>
    {[-1, 1].map(s => <mesh key={s} position={[s * 1.0, 0.8, 0]} rotation-x={0.2} castShadow><boxGeometry args={[0.05, 1.65, 0.05]} />{frame}</mesh>)}
    {[-1, 1].map(s => <mesh key={s} position={[s * 1.0, 0.8, -0.34]} rotation-x={-0.2} castShadow><boxGeometry args={[0.05, 1.65, 0.05]} />{frame}</mesh>)}
    <mesh position={[0, 0.1, -0.17]}><boxGeometry args={[2.1, 0.05, 0.5]} />{frame}</mesh>
    {[0, 1, 2].map(i => <mesh key={i} position={[0, 0.85, 0.12 + i * 0.03]} rotation-x={0.2} castShadow>
      <boxGeometry args={[1.9, 1.4, 0.012]} />
      {i === 0 ? <Metal kind="stainless" grain="brushed" /> : <meshStandardMaterial map={i === 1 ? mats.rub : mats.felt} roughness={0.9} />}
    </mesh>)}
  </group>
}

/** 包裹的力在斜面坐标里怎样摆：沿斜面向下的方向、垂直斜面向外的方向 */
export const DOWN = new THREE.Vector3(-CHUTE.cos, -CHUTE.sin, 0), OUT = new THREE.Vector3(-CHUTE.sin, CHUTE.cos, 0)
