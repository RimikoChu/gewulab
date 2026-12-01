// 水电：峡谷里的混凝土拱坝（坝顶公路、门机、几孔泄洪闸墩），坝下的厂房（南墙和下部混凝土朝镜头剖开：三根压力钢管从坝面引下来，
// 接进螺旋形的蜗壳，蜗壳中间是水轮机的转轮，主轴往上接发电机，转轮下面是弯出去的尾水管；厂房里一台桥式起重机），
// 以及抽水蓄能的上水库（山顶堆石坝围成的湖、沿山坡下去的输水管道、坡脚的出线洞口和开关站）。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal, Painted, mergeParts, useConcrete, type Part } from '@/lab-kit'
import { DAM, PH, UPPER, groundY } from './layout'
import { ARCH, archPt } from './terrain'
import { box, cyl, pipeGeo, type V3 } from './kit'
import { damTex, hatchTex, rep } from './mats'

/** 坝的横截面（r 相对坝轴线，往上游为正；y 是高程）：上游面竖直，下游面往下越来越厚 */
const SECTION: [number, number][] = [[6, -72], [6, DAM.crest + 2], [-6, DAM.crest + 2], [-6, 58], [-12, 36], [-22, 6], [-31, -30], [-40, -72]]
/** 坝体：把截面沿拱的圆弧扫过去，两头埋进岩壁 */
export function Dam() {
  const [, n, r] = useConcrete(1, 1)
  const dam = useMemo(() => damTex(), [])
  const geo = useMemo(() => {
    const N = 60, th0 = -0.62, th1 = 0.62, pos: number[] = [], uv: number[] = [], idx: number[] = []
    const m = SECTION.length
    for (let i = 0; i <= N; i++) {
      const th = th0 + (th1 - th0) * i / N
      for (let j = 0; j < m; j++) { const [dr, y] = SECTION[j], [x, z] = archPt(ARCH.R + dr, th); pos.push(x, y, z); uv.push(ARCH.R * th / 14, (y + dr * 0.3) / 14) }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, e = c + 1; idx.push(a, b, c, b, e, c) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
    const ng = g.toNonIndexed(); ng.computeVertexNormals(); return ng
  }, [])
  // 坝顶：防浪墙、栏杆柱、几孔泄洪闸墩、门机
  const top = useMemo(() => {
    const P: Part[] = [], y = DAM.crest + 2
    for (let i = 0; i <= 60; i++) { const th = -0.5 + i / 60; const [x, z] = archPt(ARCH.R + 5.5, th), [x2, z2] = archPt(ARCH.R - 5.6, th); P.push(box(x, y, z, 0.5, 1.2, 0.5, '#c9c6bd', [0, -th, 0]), box(x2, y, z2, 0.2, 1.1, 0.2, '#9a9a94')) }
    for (let i = 0; i < 5; i++) { const th = -0.11 + i * 0.055, [x, z] = archPt(ARCH.R - 2, th); P.push(box(x, y, z, 3.2, 7, 14, '#c3c0b6', [0, -th, 0])) }
    // 门机：四条腿、横梁、机房
    const [gx, gz] = archPt(ARCH.R, 0.2)
    for (const [dx, dz] of [[-6, -4], [6, -4], [-6, 4], [6, 4]]) P.push(box(gx + dx, y, gz + dz, 0.8, 16, 0.8, '#d18a2a'))
    P.push(box(gx, y + 16, gz, 14, 1.4, 10, '#d18a2a'), box(gx + 2, y + 17.4, gz, 6, 3.2, 5, '#e0e0da'))
    return mergeParts(P)
  }, [])
  return <group>
    <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial map={dam} normalMap={n} roughnessMap={r} color="#a9a59c" roughness={0.9} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={top} castShadow receiveShadow><Painted rough={0.7} metal={0.1} /></mesh>
  </group>
}

/** 三台机组的位置：x、蜗壳中心高、剖面所在的 z（机组轴线） */
export const UNIT = { y: -52, z: (PH.z0 + PH.z1) / 2, gen: PH.floor }
/** 压力钢管：从坝的下游面伸出来，顺着坝面斜下，进厂房接蜗壳 */
export function penstockPath(ux: number): V3[] {
  const th = (ux - ARCH.cx) / ARCH.R
  const [x0, z0] = archPt(ARCH.R - 21, th), [x1, z1] = archPt(ARCH.R - 33, th)
  return [[x0, 12, z0 + 2], [x1, -30, z1 + 3], [ux, UNIT.y, PH.z0 - 2], [ux, UNIT.y, UNIT.z - 7.5]]
}
/** 蜗壳里的水路（俯看绕一圈）：从进口沿蜗壳转到转轮 */
export function spiralPath(ux: number): V3[] {
  const pts: V3[] = []
  for (let i = 0; i <= 16; i++) { const a = Math.PI / 2 + i / 16 * Math.PI * 1.6, r = 7 - i * 0.22; pts.push([ux + Math.cos(a) * r, UNIT.y, UNIT.z - Math.sin(a) * r]) }
  pts.push([ux, UNIT.y - 3, UNIT.z])
  return pts
}
/** 尾水管：从转轮往下，再往南弯出去，到下游河里 */
export const draftPath = (ux: number): V3[] => [[ux, UNIT.y - 2, UNIT.z], [ux, UNIT.y - 12, UNIT.z + 2], [ux, UNIT.y - 13, PH.z1 + 6], [ux, DAM.down - 4, PH.z1 + 26]]

/** 坝下的厂房。units：开着的机组（位掩码，1、2、4 分别是西、中、东）；cut：南墙和下部混凝土剖开 */
export function Powerhouse({ units = 2, cut = false, spin = 1 }: { units?: number; cut?: boolean; spin?: number }) {
  const [cd, cn, cr] = useConcrete(3, 2)
  const hatch = useMemo(() => rep(hatchTex(), 10, 4), [])
  const { x0, x1, z0, z1, floor, roof } = PH, W = x1 - x0, cz = UNIT.z
  const hall = useMemo(() => {
    const P: Part[] = [], t = 1.2
    P.push(box((x0 + x1) / 2, floor, z0 + t / 2, W, roof - floor, t, '#d9d6ce'))   // 北墙（靠坝）
    for (const x of [x0 + t / 2, x1 - t / 2]) P.push(box(x, floor, (z0 + z1) / 2, t, roof - floor, z1 - z0, '#d9d6ce'))
    // 屋面：剖开时只留北边三分之一
    P.push(box((x0 + x1) / 2, roof, cut ? z0 + 6 : (z0 + z1) / 2, W + 1.2, 1.4, cut ? 12 : z1 - z0 + 1.2, '#b8b5ad'))
    // 南边一排柱子：剖开时留着柱子，看得出墙在哪
    for (let x = x0 + 8; x < x1; x += 16) P.push(box(x, floor, z1 - 0.8, 1.2, roof - floor, 1.2, '#cfccc4'))
    if (!cut) P.push(box((x0 + x1) / 2, floor, z1 - 0.4, W, roof - floor, 0.6, '#dedbd3'))
    // 起重机的轨道梁和桥机
    for (const z of [z0 + 2, z1 - 2]) P.push(box((x0 + x1) / 2, roof - 5, z, W - 2, 0.8, 0.8, '#8a8f93'))
    P.push(box(-1040, roof - 4.2, (z0 + z1) / 2, 3, 2, z1 - z0 - 4, '#e0b02c'), box(-1040, roof - 2.2, (z0 + z1) / 2, 4, 1.6, 4, '#e0b02c'))
    return mergeParts(P)
  }, [cut, W, x0, x1, z0, z1, floor, roof])
  // 下部混凝土：剖开时剖到蜗壳后面，蜗壳、转轮、尾水管露在剖面前面
  const lowZ1 = cut ? cz - 9.6 : z1 + 4
  return <group>
    <mesh geometry={hall} castShadow receiveShadow><meshStandardMaterial map={cd} normalMap={cn} color="#ffffff" roughness={0.85} vertexColors /></mesh>
    {/* 厂房的地板（发电机层） */}
    <mesh position={[(x0 + x1) / 2, floor - 0.3, cut ? (z0 + cz) / 2 - 1 : (z0 + z1) / 2]} receiveShadow><boxGeometry args={[W, 0.6, cut ? cz - z0 - 2 : z1 - z0]} /><meshStandardMaterial color="#a9a69d" roughness={0.8} /></mesh>
    <mesh position={[(x0 + x1) / 2, (DAM.base - 12 + floor - 0.6) / 2, (z0 + lowZ1) / 2]} receiveShadow castShadow>
      <boxGeometry args={[W + 2, floor - 0.6 - (DAM.base - 12), lowZ1 - z0]} />
      <meshStandardMaterial attach="material-0" map={cd} normalMap={cn} roughnessMap={cr} color="#c9c5ba" /><meshStandardMaterial attach="material-1" map={cd} normalMap={cn} roughnessMap={cr} color="#c9c5ba" />
      <meshStandardMaterial attach="material-2" map={cd} color="#c9c5ba" /><meshStandardMaterial attach="material-3" map={cd} color="#c9c5ba" />
      <meshStandardMaterial attach="material-4" map={cut ? hatch : cd} color={cut ? '#a39d90' : '#c9c5ba'} roughness={0.95} /><meshStandardMaterial attach="material-5" map={cd} color="#c9c5ba" />
    </mesh>
    {PH.units.map((ux, i) => <Unit key={ux} x={ux} on={!!(units & (1 << i))} cut={cut} spin={spin} />)}
  </group>
}

/** 一台机组：压力钢管、蜗壳、转轮、主轴、发电机、尾水管 */
function Unit({ x, on, cut, spin }: { x: number; on: boolean; cut: boolean; spin: number }) {
  const pen = useMemo(() => pipeGeo(penstockPath(x), 3.6, 14, 24), [x])
  const core = useMemo(() => pipeGeo(penstockPath(x), 2.6, 14, 16), [x])
  const draft = useMemo(() => pipeGeo(draftPath(x), 3.0, 6, 20), [x])
  const runner = useRef<THREE.Group>(null), top = useRef<THREE.Group>(null)
  const w = useRef(on ? 1 : 0)
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05); w.current += ((on ? 1 : 0) - w.current) * Math.min(1, d * 0.8)
    const a = d * w.current * 2.6 * spin
    if (runner.current) runner.current.rotation.y += a
    if (top.current) top.current.rotation.y += a
  })
  const y = UNIT.y, z = UNIT.z
  return <group>
    {/* 压力钢管：钢的，外面一道道加劲环 */}
    <mesh geometry={pen} castShadow={!cut} receiveShadow><meshStandardMaterial color="#4f5a63" metalness={0.5} roughness={0.6} transparent={cut} opacity={cut ? 0.35 : 1} depthWrite={!cut} /></mesh>
    {/* 剖开时，钢管里的水：开机时亮起一条蓝色的光带 */}
    {cut && <mesh geometry={core}><meshStandardMaterial color={on ? '#3d8bff' : '#28465e'} emissive="#2a6fe0" emissiveIntensity={on ? 0.7 : 0} roughness={0.3} transparent opacity={on ? 0.85 : 0.5} /></mesh>}
    {/* 蜗壳：剖开时只画北边半圈，剖面上看得见管壁和里面的水 */}
    <mesh position={[x, y, z]} rotation-x={-Math.PI / 2}><torusGeometry args={[6.4, 2.6, 18, 40, cut ? Math.PI : Math.PI * 2]} /><meshStandardMaterial color="#b0583c" metalness={0.3} roughness={0.55} side={THREE.DoubleSide} /></mesh>
    {cut && <mesh position={[x, y, z]} rotation-x={-Math.PI / 2}><torusGeometry args={[6.4, 2.2, 18, 40, Math.PI]} /><meshStandardMaterial color={on ? '#3d8bff' : '#24445e'} emissive={on ? '#2a6fe0' : '#000'} emissiveIntensity={on ? 0.6 : 0} roughness={0.2} side={THREE.BackSide} /></mesh>}
    {/* 转轮：上冠、下环和一圈弯叶片 */}
    <group ref={runner} position={[x, y, z]}>
      <mesh position-y={1.2}><cylinderGeometry args={[3.0, 3.3, 0.8, 32]} /><Metal kind="stainless" grain="turned" /></mesh>
      <mesh position-y={-1.4}><cylinderGeometry args={[2.6, 2.4, 0.6, 32, 1, true]} /><meshStandardMaterial color="#b9bcbd" metalness={1} roughness={0.25} side={THREE.DoubleSide} /></mesh>
      {Array.from({ length: 13 }, (_, i) => <mesh key={i} rotation-y={i / 13 * Math.PI * 2} position-y={-0.1}><mesh position-x={2.0} rotation={[0.5, 0, 0.35]}><boxGeometry args={[1.8, 2.4, 0.12]} /><Metal kind="stainless" /></mesh></mesh>)}
      <mesh position-y={6}><cylinderGeometry args={[0.8, 0.8, 11, 24]} /><Metal kind="steel" grain="turned" /></mesh>
    </group>
    {/* 发电机：机墩、定子外壳、顶上的盖板；转动时盖板上的一圈标记跟着转 */}
    <mesh position={[x, UNIT.gen - 6, z]} receiveShadow castShadow><cylinderGeometry args={[7.8, 8.2, 6, 40, 1, false, cut ? Math.PI / 2 : 0, cut ? Math.PI : Math.PI * 2]} /><meshStandardMaterial color="#bfbbb1" roughness={0.85} side={THREE.DoubleSide} /></mesh>
    <mesh position={[x, UNIT.gen + 2.2, z]} castShadow><cylinderGeometry args={[7.0, 7.0, 4.4, 48]} /><meshStandardMaterial color="#7f97a6" roughness={0.45} metalness={0.35} /></mesh>
    <group ref={top} position={[x, UNIT.gen + 4.5, z]}>
      <mesh castShadow><cylinderGeometry args={[5.2, 6.4, 1.0, 48]} /><meshStandardMaterial color="#3b6e9e" roughness={0.45} metalness={0.3} /></mesh>
      {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[Math.cos(i * 0.785) * 4.6, 0.52, Math.sin(i * 0.785) * 4.6]}><boxGeometry args={[0.9, 0.06, 0.4]} /><meshStandardMaterial color="#f2c230" /></mesh>)}
      <mesh position-y={0.8}><cylinderGeometry args={[1.6, 1.8, 0.8, 32]} /><meshStandardMaterial color="#e0e3e5" roughness={0.4} /></mesh>
    </group>
    {/* 尾水管：剖开时看得见里面 */}
    <mesh geometry={draft}><meshStandardMaterial color="#7b8086" roughness={0.6} metalness={0.4} side={THREE.DoubleSide} transparent={cut} opacity={cut ? 0.55 : 1} /></mesh>
  </group>
}

/** 抽水蓄能的上水库：山顶的堆石坝围成一只湖，fill 是有多满；输水管道沿山坡下到水库边。pump：1 抽水、−1 放水 */
export const UP_PIPE = (() => {
  const a: V3 = [UPPER.x - 75, UPPER.y - 4, UPPER.z + 30], b: V3 = [-1118, 72, -760]
  const pts: V3[] = []
  for (let i = 0; i <= 14; i++) { const k = i / 14, x = a[0] + (b[0] - a[0]) * k, z = a[2] + (b[2] - a[2]) * k; pts.push([x, Math.max(groundY(x, z) + 2.5, b[1] + 2), z]) }
  pts[0] = [a[0], a[1], a[2]]
  return pts
})()
export function UpperReservoir({ fill = 0.5 }: { fill?: number; pump?: number }) {
  const ring = useMemo(() => {
    const pts = [new THREE.Vector2(UPPER.r - 2, -8), new THREE.Vector2(UPPER.r + 18, -8), new THREE.Vector2(UPPER.r + 8, 7), new THREE.Vector2(UPPER.r + 3, 7), new THREE.Vector2(UPPER.r - 6, -8)]
    return new THREE.LatheGeometry(pts, 72)
  }, [])
  const pipe = useMemo(() => pipeGeo(UP_PIPE, 2.4, 10, 16), [])
  const station = useMemo(() => {
    const P: Part[] = [], [x, y, z] = UP_PIPE[UP_PIPE.length - 1]
    P.push(box(x + 6, y - 2, z + 12, 18, 7, 12, '#d6d3cb'), box(x + 6, y + 5, z + 12, 19, 0.8, 13, '#9a9890'))
    for (let i = 0; i < 4; i++) P.push(box(x + 20 + i * 4, y - 2, z + 4, 0.4, 9, 0.4, '#8a9094'), cyl(x + 20 + i * 4, y + 7, z + 4, 0.5, 1.2, '#cfd5d8'))
    return mergeParts(P)
  }, [])
  const lv = UPPER.y - 6 + 11 * fill
  return <group>
    <mesh geometry={ring} position={[UPPER.x, UPPER.y, UPPER.z]} castShadow receiveShadow><meshStandardMaterial color="#8c867b" roughness={0.95} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[UPPER.x, lv, UPPER.z]}><circleGeometry args={[UPPER.r + 1 + 6 * fill, 64]} /><meshPhysicalMaterial color="#2f6475" roughness={0.1} metalness={0.05} transparent opacity={0.92} /></mesh>
    <mesh geometry={pipe} castShadow><meshStandardMaterial color="#6d7378" metalness={0.7} roughness={0.45} /></mesh>
    <mesh geometry={station} castShadow receiveShadow><Painted rough={0.7} metal={0.2} /></mesh>
  </group>
}
