// 激素调节和稳态 · 拓展课的三处近景：护士站台面上的两个模型（消化道里的胰岛素、皮下注射的胰岛素），候诊区突然倒下的指示牌，诊台上的加碘盐和甲状腺模型。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, disc, lathe, shell, type Label, type RY } from '@/lab-kit'
import { SIT_Y, Seated } from './body'
import { Hand } from './gear'
import { clamp, rng, type Story, type V3 } from './kit'
import { clearGlass, plate, wet } from './mats'
import { scare } from './physics'
import { Intestine } from './scene3'
import { curveOf } from './sdf'
import { Skin } from './skin'
import { Thyroid } from './thyroid'
import { Room, TOP, X } from './world'

export type Topic = 'ins' | 'scare' | 'iodine'
const BEAD = new THREE.SphereGeometry(1, 14, 10)
/** 一串串胰岛素：两条链并在一起。f 给出第 i 串在哪、散开多少、多大 */
function Chains({ n, f }: { n: number; f: (i: number) => { p: V3; a: number; broken: number; s: number } }) {
  const ref = useRef<THREE.InstancedMesh>(null), K = 16, m = useMemo(() => wet('#ffd53d', { emissive: new THREE.Color('#ffab1a'), emissiveIntensity: 0.55 }), [])
  const sc = useMemo(() => { const r = rng(8); return Array.from({ length: n * K }, () => [r() - 0.5, r() - 0.5, r() - 0.5] as V3) }, [n])
  useFrame(() => { const im = ref.current; if (!im) return; const M = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const q = f(i), c = Math.cos(q.a), s = Math.sin(q.a); for (let k = 0; k < K; k++) { const row = k < 9 ? 0 : 1, j = row ? k - 9 + 1 : k, x = (j - 4) * 0.105, y = (row ? -0.1 : 0.08) + 0.06 * Math.sin(j * 1.3 + row), e = sc[i * K + k], b = q.broken * 1.5, z = q.s * 0.068 * (1 - 0.35 * q.broken); M.makeScale(z, z, z); M.setPosition(q.p[0] + (x * c - y * s) * q.s + e[0] * b, q.p[1] + (x * s + y * c) * q.s + e[1] * b * 0.75, q.p[2] + e[2] * b * 0.4); im.setMatrixAt(i * K + k, M) } } im.instanceMatrix.needsUpdate = true })
  return <instancedMesh ref={ref} args={[BEAD, m, n * K]} frustumCulled={false} renderOrder={4} />
}
// ---------- 胰岛素 ----------
const O1: V3 = [X.xa, TOP, 0], GUTX: V3[] = [[-4.3, 4.6, -1.3], [-3.2, 4.45, -1.3], [-2.0, 4.7, -1.3], [-0.8, 4.55, -1.3], [0.4, 4.75, -1.3]], gx = curveOf(GUTX)
const SKS = 0.5, SKO: V3 = [1.75, 0.95, 0.2]
/** 胰岛素笔：笔身、剂量窗、旋钮、针头。原点在针尖，朝 +y，单位 cm */
function Pen({ push }: { push: number }) {
  const g = useMemo(() => ({ body: lathe([[0, 2.4], [0.5, 2.4], [0.62, 3.2], [0.62, 6.5], [0.78, 6.6], [0.78, 14.2], [0.7, 14.4], [0, 14.4]] as RY[], { segs: 36 }), knob: lathe([[0, 0], [0.55, 0], [0.55, 0.9], [0.74, 0.95], [0.74, 1.9], [0.62, 2.05], [0, 2.1]] as RY[], { segs: 24 }), glass: shell([[0.64, 3.3], [0.64, 6.4]] as RY[], 0.05, { segs: 30 }) }), []), gl = useMemo(() => clearGlass(0.1, 0.5), [])
  return <group>
    <mesh position-y={1.2}><cylinderGeometry args={[0.045, 0.03, 2.4, 10]} /><Metal kind="chrome" /></mesh>
    <mesh geometry={g.body} castShadow><meshPhysicalMaterial color="#2c6fb5" roughness={0.35} clearcoat={0.6} /></mesh>
    <mesh position-y={4.85}><cylinderGeometry args={[0.635, 0.635, 3.0, 30]} /><meshPhysicalMaterial color="#eaf3f2" roughness={0.1} clearcoat={0.8} /></mesh><mesh geometry={g.glass} material={gl} renderOrder={7} />
    <mesh position={[0, 11.6, 0.72]}><boxGeometry args={[0.7, 1.4, 0.16]} /><meshStandardMaterial color="#0e1518" roughness={0.3} /></mesh>
    <mesh position-y={14.4 + 0.65 * (1 - push)}><cylinderGeometry args={[0.42, 0.42, 1.5, 20]} /><meshStandardMaterial color="#c9d2d6" roughness={0.4} /></mesh>
    <mesh geometry={g.knob} position-y={14.4 + 1.3 * (1 - push)} castShadow><meshStandardMaterial color="#e8762c" roughness={0.5} /></mesh>
  </group>
}
function Insulin({ how, story }: { how: 'oral' | 'inject' | null; story: Story }) {
  const t = story.now, pen = useRef<THREE.Group>(null)
  useFrame(() => { if (!pen.current) return; const u = how === 'inject' ? story.ref.current : 0, k = clamp(u / 0.14) * (1 - clamp((u - 0.5) / 0.14)); pen.current.position.y = 3.0 * (1 - k) ; pen.current.visible = how === 'inject' && u < 0.66 })
  const oral = (i: number) => { const u = how === 'oral' ? clamp(story.ref.current * 1.5 - i * 0.07) : 0.1 + i * 0.03, p = gx.getPointAt(clamp(0.05 + u * 0.9)); return { p: [p.x, p.y + 0.3 * Math.sin(i * 2.3), p.z + 0.15 + 0.3 * Math.cos(i * 1.7)] as V3, a: 0.4 * Math.sin(i + u * 6), broken: how === 'oral' ? clamp((u - 0.32) / 0.3) : 0, s: how === 'oral' ? 1 - clamp((u - 0.7) / 0.3) : how === null ? 1 : 0 } }
  const inj = (i: number) => { const u = how === 'inject' ? clamp((story.ref.current - 0.2) * 1.45 - i * 0.045) : 0, ent = clamp(u / 0.3), go = clamp((u - 0.3) / 0.7), x0 = 0.35 * Math.sin(i * 2.1), y0 = 3.15 + 0.3 * Math.cos(i * 1.9); return { p: [SKO[0] + SKS * (x0 + go * (4.9 - x0)), SKO[1] + SKS * (y0 + (2.1 - y0) * clamp((u - 0.3) / 0.12)), SKO[2] + 1.02] as V3, a: 0.3 * Math.sin(i * 3 + u * 5), broken: 0, s: 0.62 * ent * (1 - clamp((go - 0.92) / 0.08)) } }
  return <group position={O1}>
    <RoundedBox args={[9.6, 0.3, 5]} radius={0.14} smoothness={4} position={[0, 0.15, 0.2]} castShadow receiveShadow><meshStandardMaterial color="#e2e5df" roughness={0.5} /></RoundedBox>
    <Intestine curve={gx} r={1.12} win={[-0.1, 1.1]} villi={900} />
    {[-3.5, -0.4].map(x => <group key={x} position={[x, 0.3, -1.3]}><mesh position-y={1.6}><cylinderGeometry args={[0.1, 0.1, 3.2, 14]} /><Metal kind="chrome" /></mesh><mesh><cylinderGeometry args={[0.5, 0.55, 0.12, 32]} /><Metal kind="aluminum" grain="turned" /></mesh></group>)}
    <Chains n={7} f={oral} />
    <group position={SKO} scale={SKS}><Skin swell={0} sweat={0} cold={false} shiver={false} /></group>
    <RoundedBox args={[5.1, 0.12, 1.7]} radius={0.05} position={[SKO[0], 0.28, SKO[2]]}><meshStandardMaterial color="#8d989b" roughness={0.5} /></RoundedBox>
    <Chains n={9} f={inj} />
    <group position={[SKO[0] + 0.15, SKO[1] + SKS * 3.25, SKO[2] + 0.9]}><group ref={pen} visible={false}><group scale={0.22}><Pen push={clamp((t - 0.16) / 0.24)} /></group><group position-y={2.35} scale={0.2}><Hand /></group></group></group>
    {how !== 'inject' && <group position={[-4.5, 0.48, 1.5]} rotation={[0, 0.12, -Math.PI / 2]} scale={0.22}><Pen push={0} /></group>}
  </group>
}
// ---------- 吓一跳 ----------
const P2: V3 = [X.xb - 3.0, 0, -0.5]
function Waiting({ story, blocked }: { story: Story; blocked: boolean }) {
  const board = useRef<THREE.Group>(null), tex = useMemo(() => plate('请在此候诊', '按号就诊', { w: 512, h: 640, bg: '#1f7f78', fg: '#fff', size: 72 }), [])
  useFrame(() => { const t = story.ref.current, u = clamp(t / 1.1), a = u < 1 ? u * u : 1 - 0.07 * Math.abs(Math.sin((t - 1.1) * 7)) * Math.exp(-(t - 1.1) * 2.4); if (board.current) board.current.rotation.x = t <= 0 ? 0 : a * (Math.PI / 2 - 0.02) })
  const h = scare(story.now, blocked)
  const seat = useMemo(() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(2.2, -0.25, 3.6, 0.1); s.lineTo(3.65, 0.32); s.quadraticCurveTo(2.2, 0.02, 0.15, 0.3); s.lineTo(-0.9, 4.6); s.lineTo(-1.18, 4.5); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 3.9, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 3 }); g.translate(-1.3, 0, -1.95); g.rotateY(-Math.PI / 2); return g }, [])
  return <group>
    <group position={[P2[0], 0, P2[2]]}>
      {[-1, 0, 1].map(i => <mesh key={i} geometry={seat} position={[i * 4.3, 3.55, 0]} castShadow receiveShadow><meshPhysicalMaterial color="#4f8fb0" roughness={0.45} clearcoat={0.4} /></mesh>)}
      <mesh position={[0, 3.1, 0.3]} castShadow><boxGeometry args={[12.8, 0.3, 0.5]} /><Metal kind="steel" grain="brushed" /></mesh>
      {[-4.6, 4.6].map(x => <group key={x} position={[x, 0, 0.3]}><mesh position-y={1.6} castShadow><boxGeometry args={[0.4, 3, 0.4]} /><Metal kind="steel" grain="brushed" /></mesh><mesh position-y={0.14} castShadow><boxGeometry args={[0.6, 0.25, 4]} /><Metal kind="steel" grain="brushed" /></mesh></group>)}
    </group>
    <Seated position={[P2[0], SIT_Y, P2[2]]} rotation={0.5} look={{ show: ['brain', 'hypo', 'heart', 'adr', 'kidney', 'liver', 'stomach'], dim: 0.6, hi: { heart: clamp(h * 1.3), adr: blocked ? 0 : clamp((h - 0.1) * 1.6) * (story.now > 1.2 ? 1 : 0), brain: story.now > 0.8 && story.now < 6 ? 0.7 : 0 }, beat: 1.1 + 2.3 * h }} />
    {/* 立式指示牌：底座、立杆、牌面，绕底边往前倒 */}
    <group position={[X.xb + 5.0, 0, -6.5]} rotation-y={-0.35}><group ref={board}>
      <RoundedBox args={[4.4, 0.35, 1.5]} radius={0.12} position={[0, 0.18, 0]} castShadow><meshStandardMaterial color="#39454b" roughness={0.5} /></RoundedBox>
      {[-1.6, 1.6].map(x => <mesh key={x} position={[x, 3.2, 0]} castShadow><cylinderGeometry args={[0.1, 0.1, 6, 14]} /><Metal kind="chrome" /></mesh>)}
      <RoundedBox args={[4.5, 5.7, 0.22]} radius={0.1} position={[0, 7.0, 0]} castShadow receiveShadow><meshStandardMaterial color="#eef0ec" roughness={0.5} /></RoundedBox>
      <mesh position={[0, 7.0, 0.12]}><planeGeometry args={[4.2, 5.4]} /><meshStandardMaterial map={tex} roughness={0.6} /></mesh>
    </group></group>
  </group>
}
// ---------- 加碘盐 ----------
const O3: V3 = [X.xc, TOP, 0]
/** 一袋食盐：四角压着封边的软袋 */
function SaltBag() {
  const g = useMemo(() => { const b = new THREE.BoxGeometry(2.7, 3.9, 1.2, 24, 34, 10), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 1.35, y = p.getY(i) / 1.95, e = Math.max(0, 1 - Math.abs(y) ** 5) * Math.max(0, 1 - Math.abs(x) ** 8) ** 0.5; p.setZ(i, p.getZ(i) * (0.08 + 0.92 * e) * (1 + 0.1 * (y < 0 ? -y : 0)) + 0.03 * Math.sin(x * 7 + y * 5) * e); p.setX(i, p.getX(i) * (1 - 0.04 * (1 - Math.abs(y)))) } b.computeVertexNormals(); return b }, [])
  const t = useMemo(() => plate('加碘食用盐', '内含碘', { w: 512, h: 740, bg: '#2f74b5', fg: '#fff', size: 80 }), [])
  return <mesh geometry={g} castShadow receiveShadow><meshPhysicalMaterial map={t} roughness={0.35} clearcoat={0.5} /></mesh>
}
function Iodine({ size, on }: { size: number; on: boolean }) {
  const pile = useMemo(() => { const r = rng(9), m: THREE.Matrix4[] = [], q = new THREE.Quaternion(), e = new THREE.Euler(); for (let i = 0; i < 420; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.95, s = 0.035 + r() * 0.035; m.push(new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * d, 0.2 + (1 - d) * 0.5 * r() ** 0.4, Math.sin(a) * d), q.setFromEuler(e.set(r() * 3, r() * 3, r() * 3)).clone(), new THREE.Vector3(s, s, s))) } return m }, [])
  const g = useMemo(() => ({ dish: lathe([[0, 0], [0.7, 0], [1.2, 0.3], [1.28, 0.36], [1.15, 0.34], [0.7, 0.1], [0, 0.1]] as RY[], { segs: 48 }), base: disc(1.7, 0.4, { chamfer: 0.08 }), neck: wet('#f1dfc9') }), [])
  return <group position={O3}>
    <RoundedBox args={[11, 0.3, 5]} radius={0.14} smoothness={4} position={[0, 0.15, 0.3]} castShadow receiveShadow><meshStandardMaterial color="#e2e5df" roughness={0.5} /></RoundedBox>
    <group position={[-1.9, 0.3, 0]}><mesh geometry={g.base} castShadow receiveShadow><meshStandardMaterial color="#b98d5f" roughness={0.45} /></mesh><group position-y={2.9} scale={1.55} rotation-y={-0.2}><Thyroid size={size} glow={on ? 0.35 : 0.1} /></group></group>
    <group position={[2.9, 2.2, -0.6]} rotation-y={-0.16}><SaltBag /></group>
    <group position={[2.2, 0.3, 1.7]}><mesh geometry={g.dish} castShadow receiveShadow><meshPhysicalMaterial color="#f4f4f0" roughness={0.2} clearcoat={0.7} side={THREE.DoubleSide} /></mesh><instancedMesh ref={r => { if (r) { pile.forEach((x, i) => r.setMatrixAt(i, x)); r.instanceMatrix.needsUpdate = true } }} args={[undefined, undefined, pile.length]} castShadow frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshPhysicalMaterial color="#ffffff" roughness={0.2} clearcoat={0.6} /></instancedMesh></group>
  </group>
}
export default function SceneX({ topic, how, blocked, story, size, salt }: { topic: Topic; how: 'oral' | 'inject' | null; blocked: boolean; story: Story; size: number; salt: boolean }) {
  const at = (o: V3, p: V3): V3 => [o[0] + p[0], o[1] + p[1], o[2] + p[2]], t = story.now
  const labels: Label[] = topic === 'ins' ? [
    { id: 'g', at: at(O1, [-2.0, 6.15, -1.3]), ax: 0.5, className: `scene-tag -translate-y-1/2 ${how === 'oral' ? 'key' : ''}`, children: <><small>口服：消化道里</small>{how === 'oral' && t > 0.45 ? '胰岛素被分解了' : '胰岛素'}</> },
    { id: 's', at: at(O1, [SKO[0] + 1.45, 3.75, 0.5]), ax: 0.5, className: `scene-tag -translate-y-1/2 ${how === 'inject' ? 'key' : ''}`, children: <><small>注射：皮下</small>{how === 'inject' && t > 0.6 ? '完整地进了血管' : '胰岛素'}</> },
    { id: 'n', at: at(O1, [-2.0, 1.12, 1.5]), ax: 0.5, name: true, className: 'scene-name', children: '胰岛素笔' },
  ] : topic === 'scare' ? [
    { id: 'h', at: [P2[0] + 1.4, SIT_Y + 3.6, 1.6], ax: 0, className: `scene-tag -translate-y-1/2 ${t > 0.8 && scare(t, blocked) > 0.15 ? 'key' : ''}`, children: <><small>心跳</small>{t > 0.8 && scare(t, blocked) > 0.15 ? '加快' : '平常'}</> },
    { id: 'a', at: [P2[0] + 1.5, SIT_Y + 1.75, 1.6], ax: 0, className: `scene-tag -translate-y-1/2 ${!blocked && t > 2 ? 'key' : ''}`, children: <><small>肾上腺</small>{blocked ? '作用被阻断' : t > 2 ? '肾上腺素增加' : '平常'}</> },
  ] : [
    { id: 't', at: at(O3, [-1.9, 6.3, 0]), ax: 0.5, className: `scene-tag -translate-y-1/2 ${salt ? 'key' : ''}`, children: <><small>甲状腺</small>{size > 1.15 ? '肿大' : '恢复正常大小'}</> },
    { id: 's', at: at(O3, [2.9, 4.6, -0.6]), ax: 0.5, name: true, className: 'scene-name', children: '加碘食用盐' },
  ]
  return <Room at={topic === 'ins' ? 'xa' : topic === 'scare' ? 'xb' : 'xc'} labels={labels}>
    {topic === 'ins' && <Insulin how={how} story={story} />}{topic === 'scare' && <Waiting story={story} blocked={blocked} />}{topic === 'iodine' && <Iodine size={size} on={salt} />}
  </Room>
}
