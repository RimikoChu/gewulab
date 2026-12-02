// 减压舱室的器材：一台卧式减压舱（白色圆筒，两端是封头，右端一扇带锁紧手柄的圆形舱门），朝镜头的一半剖开，看得见舱里的地板和长凳；
// 舱外的控制台上有压强表和温度显示；舱右边立着一面“分子屏”：把舱壁旁边一小块空间放大，分子画成小球，撞上舱壁的地方亮一下。
// 分子的运动是示意：小球之间弹性碰撞，速率按麦克斯韦分布抽样、按比例缩小。读数和直方图在面板里，由计算核心算。
import { useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Led, Metal, disc } from '@/lab-kit'
import { BAY, COL } from './layout'
import { Bolts, Dial, Hose, glass, once, paint, plastic, rubber } from './gear'
import { signTex } from './mats'
import type { V3 } from './layout'

/** 舱体：中心、半径、长度（沿 x）；分子屏的中心和大小 */
export const CH = { x: BAY.chamber.x - 1.2, y: 1.3, z: -8.7, r: 1.05, len: 3.4 }
export const SCREEN = { x: BAY.chamber.x + 2.3, y: 1.5, z: -8.0, w: 2.1, h: 1.6, d: 0.3 }
/** 屏上 1 m/s 的分子速率画成多快（m/s） */
const VS = 0.0011
const MAXN = 150, RAD = 0.03

const G = once(() => {
  const R = CH.r, L = CH.len, t = 0.04
  const half = (r: number) => { const g = new THREE.CylinderGeometry(r, r, L, 72, 1, true, Math.PI / 2, Math.PI); g.rotateZ(Math.PI / 2); return g }
  const head = new THREE.SphereGeometry(R, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2); head.scale(0.42, 1, 1); head.rotateZ(Math.PI / 2)
  const door = disc(0.5, 0.06, { chamfer: 0.012 }), frame = disc(R + 0.04, 0.08, { hole: 0.56, chamfer: 0.01 })
  return { outer: half(R), inner: half(R - t), head, door, frame, t }
})

/** 舱体：剖开的圆筒、左端的封头、右端的法兰和舱门、底下的鞍座 */
function Vessel({ cut = true }: { cut?: boolean }) {
  const g = G(), R = CH.r, L = CH.len
  const white = paint('#eef0ec', 0.35)
  return <group position={[CH.x, CH.y, CH.z]}>
    <mesh geometry={g.outer} castShadow receiveShadow>{white}</mesh>
    <mesh geometry={g.inner} receiveShadow><meshStandardMaterial color="#dfe3e2" roughness={0.6} side={THREE.BackSide} /></mesh>
    {!cut && <mesh rotation-y={Math.PI} geometry={g.outer} castShadow>{white}</mesh>}
    {/* 剖开的断面：上下两条钢板的厚度 */}
    {[1, -1].map(s => <mesh key={s} position={[0, s * (R - g.t / 2), 0]}><boxGeometry args={[L, g.t, 0.004]} /><meshStandardMaterial color="#9aa4ab" roughness={0.5} metalness={0.5} /></mesh>)}
    {/* 每隔 1.1 m 一道加强环 */}
    {[-1.25, -0.42, 0.42, 1.25].map(x => <mesh key={x} position-x={x} rotation={[0, Math.PI / 2, -Math.PI / 2]}><torusGeometry args={[R + 0.012, 0.022, 8, 72, Math.PI]} />{white}</mesh>)}
    {/* 左端封头（完整的），右端法兰和圆形舱门 */}
    <mesh geometry={g.head} position-x={-L / 2} rotation-y={Math.PI} castShadow>{white}</mesh>
    <group position-x={L / 2} rotation-z={-Math.PI / 2}>
      <mesh geometry={g.frame} castShadow><Metal kind="stainless" grain="turned" /></mesh>
      <group position-y={0.08}><Bolts n={24} R={R - 0.02} size={0.03} h={0.02} /></group>
      <mesh position-y={0.02}><cylinderGeometry args={[0.58, 0.58, 0.02, 64]} />{white}</mesh>
      <mesh geometry={g.door} position-y={0.08} castShadow>{paint('#e8eae6', 0.3)}</mesh>
      <mesh position-y={0.145} rotation-x={Math.PI / 2}><torusGeometry args={[0.18, 0.012, 8, 32]} /><Metal kind="chrome" /></mesh>
      <mesh position-y={0.145}><cylinderGeometry args={[0.13, 0.13, 0.008, 32]} /><meshPhysicalMaterial color="#1a2a33" roughness={0.05} clearcoat={1} /></mesh>
      {Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 0.62, 0.11, Math.sin(a) * 0.62]} rotation-y={-a}><boxGeometry args={[0.14, 0.04, 0.03]} /><Metal kind="chrome" /></mesh> })}
    </group>
    {/* 舱里：地板、两排长凳、灯带、舱壁上的观察窗（从里面看） */}
    <mesh position={[0, -R * 0.62, -0.15]} receiveShadow><boxGeometry args={[L - 0.1, 0.04, 1.3]} /><Metal kind="aluminum" grain="brushed" rough={0.5} /></mesh>
    <mesh position={[0, -R * 0.62 + 0.24, -0.62]} castShadow><boxGeometry args={[L - 0.6, 0.06, 0.34]} />{paint('#3b6d95', 0.6)}</mesh>
    {[-1.2, 0, 1.2].map(x => <mesh key={x} position={[x, -R * 0.62 + 0.11, -0.62]}><boxGeometry args={[0.05, 0.2, 0.3]} /><Metal kind="stainless" /></mesh>)}
    <mesh position={[0, R * 0.78, -0.45]} rotation-x={0.6}><boxGeometry args={[L - 0.6, 0.03, 0.08]} /><meshBasicMaterial color="#fff6e6" toneMapped={false} /></mesh>
    {[-0.9, 0.9].map(x => <group key={x} position={[x, 0.15, -R + 0.05]}>
      <mesh rotation-x={Math.PI / 2}><torusGeometry args={[0.16, 0.03, 10, 32]} /><Metal kind="stainless" grain="turned" /></mesh>
      <mesh position-z={-0.01}><circleGeometry args={[0.16, 32]} /><meshPhysicalMaterial color="#29404d" roughness={0.04} clearcoat={1} /></mesh>
    </group>)}
    {/* 鞍座和舱顶的管路 */}
    {[-1.05, 1.05].map(x => <group key={x} position={[x, -R - 0.05, 0]}>
      <mesh position-y={-0.16}><boxGeometry args={[0.24, 0.46, 1.6]} />{paint('#4b5560', 0.5)}</mesh>
      <mesh position-y={-0.38}><boxGeometry args={[0.4, 0.04, 1.8]} /><Metal kind="steel" grain="brushed" /></mesh>
    </group>)}
    <mesh position={[0.3, R + 0.12, -0.3]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.035, 0.035, L - 0.6, 16]} /><Metal kind="stainless" grain="brushed" /></mesh>
    {[-1.2, 0.3, 1.4].map(x => <mesh key={x} position={[x, R + 0.06, -0.3]}><cylinderGeometry args={[0.035, 0.035, 0.12, 16]} /><Metal kind="stainless" /></mesh>)}
  </group>
}

/** 舱外的控制台：一块压强表、一块温度显示、几只阀门 */
function Console({ p, T }: { p: number; T: number }) {
  return <group position={[CH.x + CH.len / 2 + 0.45, 0, CH.z + 1.6]} rotation-y={-0.25}>
    <mesh position-y={0.48} castShadow receiveShadow><boxGeometry args={[0.9, 0.96, 0.5]} />{paint('#d9dcd8', 0.5)}</mesh>
    <group position={[0, 1.08, -0.05]} rotation-x={-0.5}>
      <RoundedBox args={[0.9, 0.36, 0.06]} radius={0.01} smoothness={2} castShadow>{paint('#2c3a46', 0.5)}</RoundedBox>
      <group position={[-0.22, 0, 0.035]}><Dial value={p} max={3} major={0.5} unit="×10⁵ Pa" r={0.13} stem={false} label="舱压" /></group>
      <Led text={`${T.toFixed(0)} K`} w={0.26} h={0.1} position={[0.2, 0.05, 0.032]} />
      {[0.12, 0.2, 0.28].map(x => <mesh key={x} position={[x, -0.1, 0.04]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.022, 0.022, 0.02, 20]} />{rubber(x === 0.12 ? '#c8372d' : '#2b5f93')}</mesh>)}
    </group>
  </group>
}

/** 分子屏里的模拟：位置、速度（屏上的 m/s）、撞击亮点 */
interface Sim { pos: Float32Array; vel: Float32Array; n: number; hits: { y: number; z: number; t: number; s: number }[]; hk: number; scale: number; track: number }
/** 按温度 T 抽一个三维速度（屏上的 m/s）：三个分量各是正态分布，合起来就是麦克斯韦分布 */
function sampleV(T: number, out: Float32Array, i: number) {
  const sd = Math.sqrt(T * 8.31 / 0.028) * VS
  for (let k = 0; k < 3; k++) { const u = 1 - Math.random(), v = Math.random(); out[i * 3 + k] = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * sd }
}

/**
 * 分子屏。n：现在屏里有几个分子；T：温度（K）；track：盯住的那个分子的序号（−1 没盯）；
 * out：每一帧把被盯住的分子的位置（世界坐标）和真实速率（m/s）写进去，给标签用；onPick：点了一个小球
 */
export function MoleculeScreen({ n, T, track, out, onPick }: { n: number; T: number; track: number; out?: { at: V3; v: number }; onPick?: (i: number) => void }) {
  const S = SCREEN, W = S.w - 0.08, H = S.h - 0.08, D = S.d - 0.06
  const balls = useRef<THREE.InstancedMesh>(null), flashes = useRef<THREE.InstancedMesh>(null)
  const sim = useMemo<Sim>(() => {
    const pos = new Float32Array(MAXN * 3), vel = new Float32Array(MAXN * 3)
    for (let i = 0; i < MAXN; i++) { pos[i * 3] = (Math.random() - 0.5) * (W - 0.1); pos[i * 3 + 1] = (Math.random() - 0.5) * (H - 0.1); pos[i * 3 + 2] = (Math.random() - 0.5) * (D - 0.06); sampleV(300, vel, i) }
    return { pos, vel, n: 0, hits: Array.from({ length: 48 }, () => ({ y: 0, z: 0, t: 9, s: 1 })), hk: 0, scale: 1, track: -1 }
  }, [W, H, D])
  const m = useMemo(() => new THREE.Matrix4(), []), v3 = useMemo(() => new THREE.Vector3(), []), q = useMemo(() => new THREE.Quaternion(), []), sc = useMemo(() => new THREE.Vector3(), [])
  const col = useMemo(() => ({ base: new THREE.Color('#9fd2ff'), hot: new THREE.Color(COL.hot), track: new THREE.Color('#ffd24a'), tmp: new THREE.Color() }), [])
  const live = useRef({ n, T, track }); live.current = { n, T, track }
  useFrame((_, d) => {
    const dt = Math.min(d, 1 / 30), L = live.current, B = balls.current, F = flashes.current; if (!B || !F) return
    // 分子数：加压时新的分子从右边进来；温度：所有分子的速度按 √T 慢慢放大
    if (sim.n < L.n) { const add = Math.min(L.n - sim.n, Math.max(1, Math.round(dt * 60))); for (let k = 0; k < add; k++) { const i = sim.n++; sim.pos[i * 3] = W / 2 - 0.05; sim.pos[i * 3 + 1] = (Math.random() - 0.5) * (H - 0.1); sampleV(L.T, sim.vel, i); sim.vel[i * 3] = -Math.abs(sim.vel[i * 3]) } }
    if (sim.n > L.n) sim.n = L.n
    const want = Math.sqrt(L.T / 300), f = want / sim.scale
    if (Math.abs(f - 1) > 1e-4) { const step = Math.pow(f, Math.min(1, dt * 1.2)); for (let i = 0; i < sim.n * 3; i++) sim.vel[i] *= step; sim.scale *= step }
    const { pos, vel } = sim, hw = W / 2 - RAD, hh = H / 2 - RAD, hd = D / 2 - RAD
    for (let i = 0; i < sim.n; i++) {
      const a = i * 3
      pos[a] += vel[a] * dt; pos[a + 1] += vel[a + 1] * dt; pos[a + 2] += vel[a + 2] * dt
      if (pos[a] < -hw) { pos[a] = -hw; vel[a] = Math.abs(vel[a]); const h = sim.hits[sim.hk++ % sim.hits.length]; h.y = pos[a + 1]; h.z = pos[a + 2]; h.t = 0; h.s = Math.min(1.8, Math.hypot(vel[a], vel[a + 1], vel[a + 2]) / (0.55 * want)) }
      if (pos[a] > hw) { pos[a] = hw; vel[a] = -Math.abs(vel[a]) }
      if (pos[a + 1] < -hh) { pos[a + 1] = -hh; vel[a + 1] = Math.abs(vel[a + 1]) } else if (pos[a + 1] > hh) { pos[a + 1] = hh; vel[a + 1] = -Math.abs(vel[a + 1]) }
      if (pos[a + 2] < -hd) { pos[a + 2] = -hd; vel[a + 2] = Math.abs(vel[a + 2]) } else if (pos[a + 2] > hd) { pos[a + 2] = hd; vel[a + 2] = -Math.abs(vel[a + 2]) }
    }
    // 小球之间的弹性碰撞：质量相同，沿连心线交换速度分量
    const r2 = (2 * RAD) ** 2
    for (let i = 0; i < sim.n; i++) for (let j = i + 1; j < sim.n; j++) {
      const a = i * 3, b = j * 3, dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2], dd = dx * dx + dy * dy + dz * dz
      if (dd > r2 || dd < 1e-10) continue
      const l = Math.sqrt(dd), nx = dx / l, ny = dy / l, nz = dz / l, rel = (vel[a] - vel[b]) * nx + (vel[a + 1] - vel[b + 1]) * ny + (vel[a + 2] - vel[b + 2]) * nz
      if (rel <= 0) continue
      vel[a] -= rel * nx; vel[a + 1] -= rel * ny; vel[a + 2] -= rel * nz; vel[b] += rel * nx; vel[b + 1] += rel * ny; vel[b + 2] += rel * nz
    }
    for (let i = 0; i < MAXN; i++) {
      if (i >= sim.n) { m.makeScale(0, 0, 0); B.setMatrixAt(i, m); continue }
      const a = i * 3, sp = Math.hypot(vel[a], vel[a + 1], vel[a + 2])
      v3.set(pos[a], pos[a + 1], pos[a + 2]); const s = i === L.track ? RAD * 1.35 : RAD; sc.set(s, s, s); m.compose(v3, q, sc); B.setMatrixAt(i, m)
      B.setColorAt(i, i === L.track ? col.track : col.tmp.copy(col.base).lerp(col.hot, Math.min(1, Math.max(0, sp / (0.75 * want) - 0.6))))
    }
    B.instanceMatrix.needsUpdate = true; if (B.instanceColor) B.instanceColor.needsUpdate = true
    // 撞击亮点：在左边的舱壁上，亮一下就暗
    sim.hits.forEach((h, k) => {
      h.t += dt; const life = 0.28, s = h.t < life ? (0.02 + 0.03 * h.s) * (1 - h.t / life) : 0
      v3.set(-W / 2 + 0.004, h.y, h.z); sc.set(s, s, s); m.compose(v3, q, sc); F.setMatrixAt(k, m)
    })
    F.instanceMatrix.needsUpdate = true
    if (out && L.track >= 0 && L.track < sim.n) { const a = L.track * 3; out.at[0] = S.x + pos[a]; out.at[1] = S.y + pos[a + 1]; out.at[2] = S.z + pos[a + 2]; out.v = Math.hypot(vel[a], vel[a + 1], vel[a + 2]) / VS }
  })
  const pick = onPick ? { onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.instanceId != null) onPick(e.instanceId) } } : {}
  return <group position={[S.x, S.y, S.z]}>
    {/* 屏的外框：深色边框、底座和立柱；里面是黑底 */}
    <RoundedBox args={[S.w + 0.12, S.h + 0.12, 0.06]} radius={0.02} smoothness={2} position-z={-S.d / 2 - 0.03} castShadow>{plastic('#1d242a', 0.5)}</RoundedBox>
    <mesh position-z={-S.d / 2 + 0.002}><planeGeometry args={[S.w, S.h]} /><meshStandardMaterial color="#0c1318" roughness={0.9} /></mesh>
    {[[-1, 0], [1, 0]].map(([s]) => <mesh key={s} position={[s * (S.w / 2 + 0.03), 0, 0]}><boxGeometry args={[0.06, S.h + 0.12, S.d]} />{plastic('#1d242a', 0.5)}</mesh>)}
    {[[0, 1], [0, -1]].map(([, s]) => <mesh key={s} position={[0, s * (S.h / 2 + 0.03), 0]}><boxGeometry args={[S.w + 0.12, 0.06, S.d]} />{plastic('#1d242a', 0.5)}</mesh>)}
    <mesh position-z={S.d / 2} renderOrder={6}><planeGeometry args={[S.w, S.h]} />{glass(0.06, '#dff2ff')}</mesh>
    <mesh position={[0, -S.h / 2 - 0.5, -0.05]}><boxGeometry args={[0.08, 0.9, 0.08]} /><Metal kind="steel" grain="brushed" /></mesh>
    <mesh position={[0, -S.y + 0.02, -0.05]}><boxGeometry args={[0.7, 0.04, 0.5]} /><Metal kind="steel" grain="brushed" /></mesh>
    {/* 左边是放大了的舱壁：刷白漆的钢板 */}
    <mesh position={[-W / 2 - 0.02, 0, 0]}><boxGeometry args={[0.04, H + 0.04, D + 0.04]} /><meshStandardMaterial color="#cfd6d8" roughness={0.5} metalness={0.3} /></mesh>
    <mesh position={[0, S.h / 2 + 0.11, 0]}><planeGeometry args={[0.62, 0.1]} /><meshStandardMaterial map={signTex(['分子屏 · 示意'], '#1d242a', '#cfe3ee', 512, 80)} roughness={0.6} /></mesh>
    <instancedMesh ref={balls} args={[undefined, undefined, MAXN]} frustumCulled={false} {...pick}>
      <sphereGeometry args={[1, 16, 12]} />
      <meshStandardMaterial roughness={0.3} metalness={0.1} emissive="#18303f" />
    </instancedMesh>
    <instancedMesh ref={flashes} args={[undefined, undefined, 48]} frustumCulled={false}>
      <sphereGeometry args={[1, 12, 8]} />
      <meshBasicMaterial color="#ffe9a8" toneMapped={false} transparent opacity={0.9} />
    </instancedMesh>
  </group>
}

/** 舱壁上被放大的那一小块：一个亮框，两条细线连到分子屏的左边 */
function Callout() {
  const at: V3 = [CH.x + 1.0, CH.y + 0.2, CH.z - CH.r + 0.06]
  const s = SCREEN, a = new THREE.Vector3(...at), corners = [new THREE.Vector3(s.x - s.w / 2, s.y + s.h / 2, s.z), new THREE.Vector3(s.x - s.w / 2, s.y - s.h / 2, s.z)]
  const lines = useMemo(() => corners.map(c => { const g = new THREE.BufferGeometry().setFromPoints([a.clone().add(new THREE.Vector3(0.09, c.y > a.y ? 0.09 : -0.09, 0)), c]); return g }), [])   // eslint-disable-line react-hooks/exhaustive-deps
  return <group>
    <mesh position={at}><planeGeometry args={[0.18, 0.18]} /><meshBasicMaterial color="#ffe9a8" transparent opacity={0.18} toneMapped={false} /></mesh>
    <lineSegments position={at}><edgesGeometry args={[new THREE.PlaneGeometry(0.18, 0.18)]} /><lineBasicMaterial color="#ffe9a8" /></lineSegments>
    {lines.map((g, i) => <line key={i}><primitive object={g} attach="geometry" /><lineBasicMaterial color="#ffe9a8" transparent opacity={0.55} /></line>)}
  </group>
}

/** 减压舱室：舱、控制台、分子屏、靠墙的一组储气瓶 */
export function Chamber({ n = 60, T = 300, p = 1, track = -1, out, onPick, screen = true }: { n?: number; T?: number; p?: number; track?: number; out?: { at: V3; v: number }; onPick?: (i: number) => void; screen?: boolean }) {
  return <group>
    <Vessel />
    <Console p={p} T={T} />
    {screen && <><MoleculeScreen n={n} T={T} track={track} out={out} onPick={onPick} /><Callout /></>}
    {!screen && <group position={[SCREEN.x, 0, SCREEN.z]}><mesh position-y={0.45}><boxGeometry args={[0.08, 0.9, 0.08]} /><Metal kind="steel" grain="brushed" /></mesh></group>}
    {/* 北墙边的一排储气瓶和总管 */}
    <group position={[CH.x - 1.6, 0, -11.55]}>
      {Array.from({ length: 6 }, (_, i) => <group key={i} position={[i * 0.3, 0, 0]}>
        <mesh position-y={0.8} castShadow><cylinderGeometry args={[0.12, 0.12, 1.5, 28]} />{paint('#2f6db2', 0.35)}</mesh>
        <mesh position-y={1.58}><sphereGeometry args={[0.12, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />{paint('#2f6db2', 0.35)}</mesh>
      </group>)}
      <Hose pts={[[0, 1.75, 0], [0.75, 1.82, 0.05], [1.5, 1.75, 0]]} r={0.015} color="#b9bfc4" />
    </group>
  </group>
}
