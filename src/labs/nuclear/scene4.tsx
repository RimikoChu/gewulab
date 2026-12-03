// 第 4 课的器材：剖开一块的中子源屏蔽罐；实验台上方悬着放大了的原子核（示意）：一个粒子飞过来打进靶核，变成新核，飞出未知的粒子；后墙的屏上只写反应方程。房间坐标，按米。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, bolts, lathe } from '@/lab-kit'
import { Screen, useRun } from './fx'
import { clamp01, revolve, type V3 } from './geo'
import { FONT, drawNuc, glowTex, makeTrefoil } from './mats'
import { Nucleon, Nucleus, pack } from './nucleus'
import { EMITS, REACTIONS, symOf, tryEmit, type EmitKey, type Nuc } from './physics'
import { Bench } from './rooms'

export const DRUM: V3 = [-1.62, 0.42, 1.35]
export const SCR = { x: 0.12, y: 2.45, z: 0.3, w: 2.5, h: 0.64 }
/** 靶核的位置（实验台正上方），和整段动画的时长 */
const TOP = 0.85
const C: V3 = [0.02, 1.45, 1.55]
export const FIRE_T = 3.6
/** 一个核子画多大：同一个反应里的粒子、核都按同一个比例 */
export const unit = (i: number) => REACTIONS[i].target.a > 60 ? 0.102 : 0.235
/** 入射粒子从哪来；生成的核停在哪、放出的粒子飞到哪（都相对靶核） */
export const FROM: V3 = [-1.0, 0, 0]
export const outAt = (i: number, j: number): V3 => REACTIONS[i].out.length > 1 ? (j ? [0.44, 0.08, -0.06] : [-0.32, -0.05, 0.08]) : [0.36, -0.06, 0]
export const emitAt = (i: number): V3 => REACTIONS[i].out.length > 1 ? [1.06, 0.02, 0.1] : [1.04, 0.26, 0.12]

/** 中子源屏蔽罐：钢外壳、厚厚的白色屏蔽层、正中一小支源芯。朝镜头切掉一块 */
function Drum() {
  const a0 = -20 * Math.PI / 180, a1 = 232 * Math.PI / 180
  const g = useMemo(() => {
    const steel = revolve([[0.425, 0], [0.45, 0.02], [0.45, 0.26], [0.462, 0.28], [0.462, 0.3], [0.45, 0.32], [0.45, 0.6], [0.462, 0.62], [0.462, 0.64], [0.45, 0.66], [0.45, 0.9], [0.43, 0.9], [0.43, 0.025], [0, 0.025], [0, 0]], a0, a1, 72)
    const white = revolve([[0, 0.026], [0.429, 0.026], [0.429, 0.88], [0.11, 0.88], [0.11, 0.36], [0, 0.36]], a0, a1, 72)
    const lid = revolve([[0.1, 0.885], [0.455, 0.885], [0.47, 0.9], [0.47, 0.935], [0.455, 0.95], [0.1, 0.95]], a0, a1, 72)
    const b = bolts(16, 0.425, 0.03, 0.018); b.translate(0, 0.95, 0)
    return { steel, white, lid, b }
  }, [a0, a1])
  const core = useMemo(() => lathe([[0, 0], [0.03, 0], [0.034, 0.004], [0.034, 0.1], [0.03, 0.106], [0.012, 0.106], [0.012, 0.118], [0, 0.118]]), []), tube = useMemo(() => lathe([[0.05, 0], [0.056, 0], [0.056, 0.62], [0.05, 0.62]], { closed: true }), [])
  const sign = useMemo(() => makeTrefoil(), []), gl = useMemo(glowTex, [])
  return <group position={DRUM}>
    <RoundedBox args={[1.12, 0.5, 1.06]} radius={0.02} position-y={-0.25} castShadow receiveShadow><meshPhysicalMaterial color="#505b60" roughness={0.5} clearcoat={0.3} /></RoundedBox>
    <mesh geometry={g.steel.body} castShadow receiveShadow><meshPhysicalMaterial color="#d9a21f" roughness={0.4} clearcoat={0.5} /></mesh><mesh geometry={g.steel.caps}><Metal kind="steel" /></mesh>
    <mesh geometry={g.white.body} receiveShadow><meshStandardMaterial color="#e9e6dc" roughness={0.75} /></mesh><mesh geometry={g.white.caps} receiveShadow><meshStandardMaterial color="#f1eee4" roughness={0.8} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={g.lid.body} castShadow><Metal kind="stainless" grain="brushed" /></mesh><mesh geometry={g.lid.caps}><Metal kind="steel" /></mesh>
    <mesh geometry={g.b}><Metal kind="steel" /></mesh>
    <mesh geometry={tube} position-y={0.36}><meshPhysicalMaterial color="#c9d6da" transparent opacity={0.3} roughness={0.1} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    <mesh geometry={core} position-y={0.4} castShadow><Metal kind="brass" grain="turned" /></mesh>
    <mesh position-y={0.62}><cylinderGeometry args={[0.005, 0.005, 0.36, 10]} /><Metal kind="stainless" /></mesh>
    <mesh position={[0.05, 0.45, 0.1]}><planeGeometry args={[0.5, 0.5]} /><meshBasicMaterial map={gl} color="#9fe0ff" transparent opacity={0.4} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
    <mesh position={[-0.335, 0.46, 0.308]} rotation-y={-0.825}><planeGeometry args={[0.2, 0.242]} /><meshStandardMaterial map={sign} transparent alphaTest={0.4} /></mesh>
  </group>
}

/** 未知的粒子：核对之前是一团白光，核对对了才露出是什么 */
function Unknown({ shown, d }: { shown: EmitKey | null; d: number }) {
  const gl = useMemo(glowTex, [])
  if (!shown) return <><mesh><sphereGeometry args={[0.06, 24, 18]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh><mesh><planeGeometry args={[0.5, 0.5]} /><meshBasicMaterial map={gl} color="#fff3cf" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh></>
  const E = EMITS[shown], at: V3[] = E.n === 1 ? [[0, 0, 0]] : [[-0.02, 0.22, -0.1], [0.1, 0, 0.08], [-0.04, -0.22, 0]]
  return <>{at.map((p, i) => <group key={i} position={p}><Nucleon p={E.p.z === 1} d={d} /><mesh position-z={-0.05}><planeGeometry args={[d * 2.8, d * 2.8]} /><meshBasicMaterial map={gl} color={E.p.z === 1 ? '#ff7a55' : '#a9d4ff'} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh></group>)}</>
}
/** 拖在后面的一道光：尖的一头在后，长 1，沿 −x */
const tail = (() => { let g: THREE.BufferGeometry | null = null; return () => { if (g) return g; g = new THREE.CylinderGeometry(1, 0.08, 1, 20, 8, true); g.rotateZ(-Math.PI / 2); g.translate(-0.5, 0, 0); const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = (1 + p.getX(i)) ** 2; c.set([k, k, k], i * 3) } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g } })()
const X1 = new THREE.Vector3(1, 0, 0)
function Stage3({ i, run, shown, onDone }: { i: number; run: number; shown: EmitKey | null; onDone: () => void }) {
  const R = REACTIONS[i], d = unit(i), shot = useRef<THREE.Group>(null), tgt = useRef<THREE.Group>(null), out = useRef<(THREE.Group | null)[]>([]), x = useRef<THREE.Group>(null), fl = useRef<THREE.Mesh>(null), ring = useRef<THREE.Mesh>(null), t1 = useRef<THREE.Mesh>(null), t2 = useRef<THREE.Mesh>(null), gl = useMemo(glowTex, [])
  const t = useRun(run, FIRE_T, undefined, onDone), E = useMemo(() => new THREE.Vector3(...emitAt(i)), [i]), q2 = useMemo(() => new THREE.Quaternion().setFromUnitVectors(X1, E.clone().normalize()), [E])
  const stop = FROM[0] + radiusOf(R.target, d) * 0.35
  useFrame(s => {
    const u = t.current, HIT = 1.15, go = u >= 0, w = s.clock.elapsedTime
    if (shot.current) { const k = go ? clamp01(u / HIT) : 0, e = k * k; shot.current.visible = !go || u < HIT + 0.3; shot.current.position.set(FROM[0] - e * stop, go ? 0 : 0.02 * Math.sin(w * 2), 0); shot.current.rotation.set(0, w * 0.5, 0.2)
      if (t1.current) { const sp = go && u < HIT + 0.1 ? Math.sin(k * Math.PI * 0.5) : 0; t1.current.visible = sp > 0.02; t1.current.position.copy(shot.current.position); t1.current.scale.set(0.75 * sp, d * 0.8, d * 0.8) } }
    if (tgt.current) { const q = go && u > HIT ? u - HIT : -1; tgt.current.visible = q < 0.5; const wob = q > 0 ? 0.13 * Math.sin(q * 42) : 0; tgt.current.scale.set(1 + wob, 1 - wob, 1 + wob * 0.4); tgt.current.position.x = q > 0 ? 0.05 * clamp01(q * 6) : 0; tgt.current.position.y = go ? 0 : 0.015 * Math.sin(w * 1.3 + 1); tgt.current.rotation.y = w * 0.22 }
    const k = go ? clamp01((u - HIT - 0.46) / 1.7) : 0, e = 1 - (1 - k) ** 3
    out.current.forEach((o, j) => { if (!o) return; const p = outAt(i, j); o.visible = k > 0; o.position.set(p[0] * e, p[1] * e, p[2] * e); o.rotation.set(0.2 * j, w * 0.22 + (1 - e) * 5, 0) })
    if (x.current) { x.current.visible = k > 0; x.current.position.copy(E).multiplyScalar(e) }
    if (t2.current) { const l = k > 0 ? 0.6 * (1 - k) : 0; t2.current.visible = l > 0.01; t2.current.position.copy(E).multiplyScalar(e); t2.current.scale.set(l, d * 0.45, d * 0.45) }
    const q = go ? u - HIT - 0.4 : -1
    if (fl.current) { fl.current.visible = q > 0 && q < 0.7; (fl.current.material as THREE.MeshBasicMaterial).opacity = Math.exp(-q * 6); fl.current.scale.setScalar(0.8 + q * 3) }
    if (ring.current) { ring.current.visible = q > 0 && q < 0.8; (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - clamp01(q / 0.8)); ring.current.scale.setScalar(0.25 + q * 1.3) }
  })
  return <group position={C}>
    <group ref={shot}>{R.shot.a === 4 ? <Nucleus z={2} a={4} d={d} /> : <><Nucleon d={d * 1.15} /><mesh><planeGeometry args={[0.36, 0.36]} /><meshBasicMaterial map={gl} color="#a9d4ff" transparent opacity={0.45} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh></>}</group>
    <group ref={tgt}><Nucleus z={R.target.z} a={R.target.a} d={d} /></group>
    {R.out.map((n, j) => <group key={`${i}${j}`} ref={o => { out.current[j] = o }} visible={false}><Nucleus z={n.z} a={n.a} d={d} /></group>)}
    <group ref={x} visible={false}><Unknown shown={shown} d={d * 1.1} /></group>
    {[t1, t2].map((r, j) => <mesh key={j} ref={r} geometry={tail()} quaternion={j ? q2 : undefined} visible={false} renderOrder={5}><meshBasicMaterial vertexColors color={j ? '#fff0c0' : R.shot.a === 4 ? '#ffb04a' : '#9fd0ff'} transparent opacity={0.6} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} /></mesh>)}
    <mesh ref={fl} visible={false} position-z={0.3}><planeGeometry args={[1.1, 1.1]} /><meshBasicMaterial map={gl} color="#fff2c9" transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
    <mesh ref={ring} visible={false} rotation-x={-Math.PI / 2}><torusGeometry args={[1, 0.018, 10, 80]} /><meshBasicMaterial color="#ffe6a6" transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
  </group>
}
export const radiusOf = (n: Nuc, d: number) => pack(n.a).R * d
export const STAGE_AT = C

/** 台面上的圆形底座：黑色车削件、一圈亮环，悬着的核在它正上方 */
export function Pad({ at, r, color }: { at: V3; r: number; color: string }) {
  const g = useMemo(() => lathe([[0, 0], [r, 0], [r + 0.012, 0.008], [r + 0.012, 0.03], [r, 0.042], [r * 0.86, 0.046], [r * 0.82, 0.038], [0, 0.038]]), [r]), gl = useMemo(glowTex, [])
  return <group position={at}>
    <mesh geometry={g} castShadow receiveShadow><meshPhysicalMaterial color="#1c262d" roughness={0.3} metalness={0.4} clearcoat={0.6} /></mesh>
    <mesh position-y={0.046} rotation-x={-Math.PI / 2}><torusGeometry args={[r * 0.92, 0.0075, 10, 80]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
    <mesh position-y={0.05} rotation-x={-Math.PI / 2}><planeGeometry args={[r * 2.2, r * 2.2]} /><meshBasicMaterial map={gl} color={color} transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
  </group>
}

export interface Board4 { i: number; fired: boolean; pick: EmitKey | null; checked: 'ok' | 'bad' | null }
function EqScreen({ b }: { b: Board4 }) {
  const R = REACTIONS[b.i]
  return <group position={[SCR.x, SCR.y, SCR.z]}><Screen w={SCR.w} h={SCR.h} px={640} deps={[b.i, b.fired, b.pick, b.checked]} draw={(g, W, H) => {
    const q = g.createRadialGradient(W * 0.5, H * 0.4, 20, W * 0.5, H * 0.4, W * 0.6); q.addColorStop(0, '#1b2b38'); q.addColorStop(1, '#0a1117'); g.fillStyle = q; g.fillRect(0, 0, W, H)
    // 反应方程
    const s = 128, y = H * 0.47, gap = 34; let x = 0
    const items: (Nuc | '+' | '→' | '?')[] = [R.target, '+', R.shot, '→', ...R.out.flatMap(n => [n, '+'] as const), '?']
    const paint = (dry: boolean, x0: number) => { x = x0; for (const it of items) {
      if (it === '+' || it === '→') { g.font = `500 ${s * 0.72}px Georgia, serif`; g.textAlign = 'left'; g.fillStyle = dry ? 'rgba(0,0,0,0)' : '#9fb4c0'; g.fillText(it, x, y); x += g.measureText(it).width + gap }
      else if (it === '?') { const E = b.pick && EMITS[b.pick]
        if (!E) { if (!dry) { g.fillStyle = '#ffe27a'; g.font = `700 ${s}px ${FONT}`; g.fillText('？', x, y) } x += s }
        else { const col = dry ? 'rgba(0,0,0,0)' : b.checked === 'ok' ? '#6ff0c8' : b.checked === 'bad' ? '#ff8f7a' : '#ffe27a'; if (E.n > 1) { g.font = `600 ${s}px Georgia, serif`; g.textAlign = 'left'; g.fillStyle = col; g.fillText(String(E.n), x, y); x += g.measureText(String(E.n)).width + 6 } x = drawNuc(g, x, y, E.p, symOf(E.p.z), s, col) + gap } }
      else x = drawNuc(g, x, y, it, symOf(it.z), s, dry ? 'rgba(0,0,0,0)' : '#f2f7f9') + gap
    } return x }
    const w = paint(true, 0) - gap, k = Math.min(1, (W - 90) / w); g.save(); g.translate(W / 2, y); g.scale(k, k); g.translate(-w / 2, -y); paint(false, 0); g.restore()
    // 两条账：质量数、电荷数，一左一右
    const T = b.pick && tryEmit(b.i, b.pick), E = b.pick && EMITS[b.pick]; g.textAlign = 'center'; g.font = `600 46px ${FONT}`
    for (const [k, name, x] of [['a', '质量数', W * 0.27], ['z', '电荷数', W * 0.75]] as const) {
      const ok = T && (k === 'a' ? T.okA : T.okZ), q = E ? (E.n > 1 ? `${E.n}×${E.p[k]}` : String(E.p[k])) : '？'
      g.fillStyle = b.checked && T ? ok ? '#6ff0c8' : '#ff8f7a' : '#b9cad3'
      g.fillText(`${name}  ${R.target[k]}+${R.shot[k]} ${b.checked && T ? ok ? '=' : '≠' : '→'} ${R.out.map(n => n[k]).join('+')}+${q}`, x, H * 0.86)
    }
  }} /></group>
}

export default function Scene4({ b, run, onDone }: { b: Board4; run: number; onDone: () => void }) {
  return <group>
    <Drum /><EqScreen b={b} />
    <mesh position={[SCR.x, SCR.y, SCR.z / 2 - 0.02]}><boxGeometry args={[0.3, 0.2, SCR.z - 0.04]} /><Metal kind="aluminum" grain="brushed" /></mesh>
    <Bench x={0.12} z={C[2]} w={2.7} d={0.95} top={TOP} door="#c8702a" />
    <Pad at={[C[0] + FROM[0], TOP, C[2]]} r={0.2} color={REACTIONS[b.i].shot.a === 4 ? '#ffb84d' : '#8fc8ff'} /><Pad at={[C[0], TOP, C[2]]} r={0.34} color="#5ff0d4" /><Pad at={[C[0] + 1.04, TOP, C[2]]} r={0.2} color="#fff0c0" />
    <Stage3 key={b.i} i={b.i} run={run} shown={b.checked === 'ok' ? b.pick : null} onDone={onDone} />
  </group>
}
