// 第 6 课的年龄牌：五块白底黑字的金属牌，先摆在河滩上，按一下飞到岩壁前，用细线指着取样的地方；选中一层时两侧的牌子亮起来，中间撑开一个括号。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, useSlide } from '@/lab-kit'
import { S, onWall, wallZ, type V3 } from './geo'
import { FONT, canvas, tex } from './mats'
import { MEASURED, yi, type MKey } from './physics'

export const MK = Object.keys(MEASURED) as MKey[]
export const MNAME: Record<MKey, string> = { base: '花岗岩基底', ashA: '火山灰甲', dyke: '岩脉', ashB: '火山灰乙', hearth: '洞里的炭屑' }
export const MAGE = (k: MKey) => (k === 'hearth' ? '11460 年' : `${yi(MEASURED[k])} 亿年`)
export const MCOL: Record<MKey, string> = { base: '#b5654a', ashA: '#8f949c', dyke: '#30363c', ashB: '#8f949c', hearth: '#2c2a2a' }
/** 取样的地方（m） */
export const POINT: Record<MKey, [number, number]> = { base: [-78, 66], ashA: [-70, 223], dyke: [26, 350], ashB: [-66, 483], hearth: [-40, 574] }
const W = 3.9, HH = 1.28, COLX = -214, AZ = 0.5
const hung = (k: MKey): V3 => { const y = { base: 62, ashA: 205, dyke: 335, ashB: 462, hearth: 560 }[k]; return [COLX * S, y * S, Math.max(...[-60, 0, 60].flatMap(dx => [-30, 0, 30].map(dy => wallZ(COLX + dx, y + dy)))) + 1.5] }
/** 没挂上以前，五块牌子摆在南岸的展架上，正对镜头：上面一排三块，下面一排两块。u 是沿展架往右的距离 */
const NARROW = typeof window !== 'undefined' && window.innerWidth < 1024, KK = NARROW ? 0.78 : 1   // 手机竖屏窄，展架小一点、抬高一点
const SX = 8.3, SZ = 11, ROW = NARROW ? [4.9, 3.75] : [4.5, 3.06], U = [-4.15, -0.4, 3.35, -2.3, 1.5].map(u => (u + 0.4) * KK - 0.4), SK = 0.92 * KK
const onStand = (u: number, y: number, out = 0): V3 => [SX + Math.cos(AZ) * u + Math.sin(AZ) * out, y, SZ - Math.sin(AZ) * u + Math.cos(AZ) * out]
const laid = (i: number): V3 => onStand(U[i], ROW[i < 3 ? 0 : 1], 0.1)
/** 展架：两根立柱、两道横梁。牌子都挂上岩壁以后收走 */
function Stand({ up }: { up: boolean }) {
  const t = useSlide(up ? 1 : 0, 2.2); if (t > 0.99) return null
  return <group position={[SX, -t * t * 7, SZ]} rotation-y={AZ}>
    {[U[3], U[4]].map(x => <mesh key={x} position={[x, 2.4, -0.24]} castShadow><boxGeometry args={[0.26, 5, 0.2]} /><meshStandardMaterial color="#7a5636" roughness={0.75} /></mesh>)}
    {ROW.map((y, i) => <mesh key={y} position={[-0.4, y, -0.16]} castShadow><boxGeometry args={[(i ? 7.7 : 11.2) * KK, 0.3, 0.14]} /><meshStandardMaterial color="#8c6440" roughness={0.75} /></mesh>)}
  </group>
}

function Board({ k, i, up, lit, onTap }: { k: MKey; i: number; up: boolean; lit: boolean; onTap: () => void }) {
  const g = useRef<THREE.Group>(null), t = useRef(up ? 1 : 0), wait = useRef(0), glow = useSlide(lit ? 1 : 0, 0.3), a = useMemo(() => new THREE.Vector3(...laid(i)), [i]), b = useMemo(() => new THREE.Vector3(...hung(k)), [k]), line = useRef<THREE.Mesh>(null)
  const map = useMemo(() => { const [c, x] = canvas(760, 250); x.fillStyle = '#f7f5ee'; x.fillRect(0, 0, 760, 250); x.fillStyle = MCOL[k]; x.fillRect(0, 0, 34, 250); x.textBaseline = 'middle'; x.fillStyle = '#3c4246'; x.font = `600 76px ${FONT}`; x.fillText(MNAME[k], 64, 66); x.fillStyle = '#14181a'; x.font = `800 124px ${FONT}`; x.fillText(MAGE(k), 64, 170); return tex(c) }, [k])
  const rod = useMemo(() => { const p = new THREE.Vector3(...onWall(POINT[k][0], POINT[k][1], 0.05)), q = b.clone().add(new THREE.Vector3(Math.cos(AZ) * W / 2, 0, -Math.sin(AZ) * W / 2)), d = p.clone().sub(q), l = d.length(), o = new THREE.CylinderGeometry(0.028, 0.028, l, 10); o.translate(0, l / 2, 0); o.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); o.translate(q.x, q.y, q.z); return { o, p } }, [k, b])
  useFrame((_, dt) => {
    const d = Math.min(dt, 1 / 20); wait.current = up ? wait.current + d : 0; const go = up && wait.current > i * 0.28; t.current = Math.max(0, Math.min(1, t.current + (go ? d : up ? 0 : -d * 3) / 0.9)); const e = t.current * t.current * (3 - 2 * t.current)
    g.current?.position.lerpVectors(a, b, e); if (g.current) { g.current.position.y += Math.sin(e * Math.PI) * 1.6; g.current.position.z += Math.sin(e * Math.PI) * 2; g.current.scale.setScalar(SK + (1 - SK) * e + glow * 0.07); g.current.rotation.set((1 - e) * -0.05, AZ, 0) }
    if (line.current) line.current.visible = e > 0.98
  })
  return <>
    <group ref={g} onClick={ev => { ev.stopPropagation(); onTap() }}>
      <RoundedBox args={[W + 0.16, HH + 0.16, 0.12]} radius={0.05} position-z={-0.07} castShadow><Metal kind="aluminum" grain="brushed" /></RoundedBox>
      <mesh><planeGeometry args={[W, HH]} /><meshBasicMaterial map={map} color={new THREE.Color().setScalar(0.86 + glow * 0.14)} toneMapped={false} /></mesh>
      {glow > 0.02 && <mesh position-z={-0.14}><planeGeometry args={[W + 0.42, HH + 0.42]} /><meshBasicMaterial color="#ffd95a" transparent opacity={glow} toneMapped={false} /></mesh>}
    </group>
    <group ref={line} visible={false}><mesh geometry={rod.o}><meshBasicMaterial color={lit ? '#ffd95a' : '#fdfcf6'} toneMapped={false} /></mesh><mesh position={rod.p}><sphereGeometry args={[0.13, 20, 14]} /><meshBasicMaterial color={lit ? '#ffd95a' : '#fdfcf6'} toneMapped={false} /></mesh></group>
  </>
}
export const BX = 78
/** 括号：在岩壁前从 y0 撑到 y1（m） */
function Bracket({ y0, y1 }: { y0: number; y1: number }) {
  const k = useRef(0), g = useRef<THREE.Group>(null), z = wallZ(BX, 300) + 1.5, mid = (y0 + y1) / 2 * S, h = (y1 - y0) * S
  useFrame((_, dt) => { k.current += (1 - k.current) * (1 - Math.exp(-Math.min(dt, 0.05) / 0.2)); if (g.current) g.current.scale.y = k.current })
  const m = <meshBasicMaterial color="#4fe0c8" toneMapped={false} />
  return <group position={[BX * S, mid, z]} rotation-y={AZ}><group ref={g} scale={[1, 0, 1]}><mesh><boxGeometry args={[0.11, h, 0.11]} />{m}</mesh>{[-1, 1].map(s => <mesh key={s} position={[-0.3, s * (h / 2 - 0.055), 0]}><boxGeometry args={[0.7, 0.11, 0.11]} />{m}</mesh>)}<mesh position={[0.22, 0, 0]}><boxGeometry args={[0.44, 0.11, 0.11]} />{m}</mesh></group></group>
}
export default function Scene6({ up, lit, br, onTap }: { up: boolean; lit: MKey[]; br: [number, number] | null; onTap: (k: MKey) => void }) {
  return <group><Stand up={up} />{MK.map((k, i) => <Board key={k} k={k} i={i} up={up} lit={lit.includes(k)} onTap={() => onTap(k)} />)}{br && <Bracket key={br.join()} y0={br[0]} y1={br[1]} />}</group>
}
