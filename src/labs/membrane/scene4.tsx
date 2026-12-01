// 物质进出细胞 · 第 4 课的器材：实验台上的铺展水槽（水面上铺开红细胞的脂质单分子层，旁边一小瓶脂质提取液和一支微量注射器）；
// 放大的世界里一只人鼠融合的细胞，膜上红、绿两种荧光点慢慢混在一起。
import { useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal } from '@/lab-kit'
import { Bottle, TROUGH, Trough } from './gear'
import { rng } from './kit'
import { FUSE_R } from './mem'
import { M } from './world'

/** 红细胞表面积对应的那一段（占槽长的比例）；单分子层最后铺开的长度是它的 LIPID_RATIO 倍 */
export const REF_LEN = 0.38
export function TroughRig({ film, ratio }: { film: number; ratio: number }) {
  const { w, d, h } = TROUGH, len = (w - 0.024), x0 = -w / 2 + 0.012, y = (0.008 + h * 0.7 + 0.001) * M
  // 参照框：一格的长度 = 红细胞表面积对应的长度
  const frame = (i: number) => {
    const a = (x0 + len * REF_LEN * i) * M, b = (x0 + len * REF_LEN * (i + 1)) * M, z = (d / 2 - 0.006) * M, pts = [new THREE.Vector3(a, y, -z), new THREE.Vector3(b, y, -z), new THREE.Vector3(b, y, z), new THREE.Vector3(a, y, z), new THREE.Vector3(a, y, -z)]
    return new THREE.BufferGeometry().setFromPoints(pts)
  }
  const frames = useMemo(() => [0, 1].map(i => { const l = new THREE.Line(frame(i), new THREE.LineDashedMaterial({ color: i === 0 ? '#ffe9a8' : '#7fe3d4', dashSize: 0.04, gapSize: 0.03, toneMapped: false })); l.computeLineDistances(); return l }), [])   // eslint-disable-line react-hooks/exhaustive-deps
  return <group>
    <Trough film={film * REF_LEN * ratio} bar={Math.min(0.98, film * REF_LEN * ratio + 0.01)} />
    {frames.map((l, i) => <primitive key={i} object={l} />)}
    {/* 脂质提取液和微量注射器 */}
    <group position={[0.2 * M, 0, -0.07 * M]} scale={0.6}><Bottle label="红细胞脂质|丙酮提取" liquid="#f2dca0" /></group>
    <group position={[-0.215 * M, 0, -0.05 * M]}><TubeRack /></group>
    <group position={[0.1 * M, 0.006 * M, 0.085 * M]} rotation={[0, 0.4, Math.PI / 2]}>
      <mesh castShadow><cylinderGeometry args={[0.004 * M, 0.004 * M, 0.07 * M, 16]} /><meshPhysicalMaterial color="#dfe9ec" transparent opacity={0.5} roughness={0.05} clearcoat={1} /></mesh>
      <mesh position-y={0.045 * M}><cylinderGeometry args={[0.0006 * M, 0.0006 * M, 0.03 * M, 6]} /><Metal kind="stainless" /></mesh>
      <mesh position-y={-0.04 * M}><cylinderGeometry args={[0.0025 * M, 0.0025 * M, 0.02 * M, 10]} /><Metal kind="stainless" grain="turned" /></mesh>
    </group>
  </group>
}

/** 融合细胞膜上的荧光点：人的一半红、鼠的一半绿；mix 0–1 是混匀的程度（每帧读） */
export function FuseDots({ mix }: { mix: MutableRefObject<number> }) {
  const N = 150
  const { mesh, p0, p1 } = useMemo(() => {
    const r = rng(12), p0: THREE.Vector3[] = [], p1: THREE.Vector3[] = []
    for (let i = 0; i < N; i++) {
      const red = i % 2 === 0
      let v: THREE.Vector3
      do { v = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1) } while (v.lengthSq() > 1 || v.lengthSq() < 0.05 || (red ? v.x > -0.05 : v.x < 0.05))
      p0.push(v.normalize())
      do { v = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1) } while (v.lengthSq() > 1 || v.lengthSq() < 0.05)
      p1.push(v.normalize())
    }
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), N)
    const c = new THREE.Color(); for (let i = 0; i < N; i++) m.setColorAt(i, c.set(i % 2 === 0 ? '#ff5a4a' : '#5aff7a'))
    return { mesh: m, p0, p1 }
  }, [])
  const v = useMemo(() => new THREE.Vector3(), []), M4 = useMemo(() => new THREE.Matrix4(), []), last = useRef(-1)
  useFrame(() => {
    const k = mix.current; if (Math.abs(k - last.current) < 1e-4) return
    last.current = k
    for (let i = 0; i < N; i++) { v.copy(p0[i]).lerp(p1[i], k).normalize().multiplyScalar(FUSE_R * 1.01); mesh.setMatrixAt(i, M4.makeTranslation(v.x, v.y, v.z)) }
    mesh.instanceMatrix.needsUpdate = true
  })
  return <primitive object={mesh} />
}

/** 一排离心管：里面是洗过的红细胞（下面深红的一层沉淀，上面淡黄的上清） */
function TubeRack() {
  return <group>
    <mesh position-y={0.035 * M} castShadow receiveShadow><boxGeometry args={[0.03 * M, 0.006 * M, 0.11 * M]} /><meshStandardMaterial color="#e8e6de" roughness={0.6} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[0, 0.0175 * M, s * 0.05 * M]}><boxGeometry args={[0.03 * M, 0.035 * M, 0.004 * M]} /><meshStandardMaterial color="#e8e6de" roughness={0.6} /></mesh>)}
    {[-0.033, 0, 0.033].map(z => <group key={z} position={[0, 0.004 * M, z * M]}>
      <mesh position-y={0.04 * M}><cylinderGeometry args={[0.0062 * M, 0.0062 * M, 0.08 * M, 20, 1, true]} /><meshPhysicalMaterial color="#e6eef0" transparent opacity={0.35} roughness={0.05} clearcoat={1} side={2} depthWrite={false} /></mesh>
      <mesh position-y={0.014 * M}><cylinderGeometry args={[0.0058 * M, 0.004 * M, 0.024 * M, 20]} /><meshStandardMaterial color="#8a1410" roughness={0.4} /></mesh>
      <mesh position-y={0.035 * M}><cylinderGeometry args={[0.0058 * M, 0.0058 * M, 0.018 * M, 20]} /><meshStandardMaterial color="#f0d890" transparent opacity={0.6} roughness={0.3} /></mesh>
      <mesh position-y={0.083 * M}><cylinderGeometry args={[0.0072 * M, 0.0072 * M, 0.008 * M, 20]} /><meshStandardMaterial color="#d8dde0" roughness={0.5} /></mesh>
    </group>)}
  </group>
}
