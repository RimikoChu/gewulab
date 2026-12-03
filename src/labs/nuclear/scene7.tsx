// 第 7 课的器材：展厅里一台剖开四分之一的环形聚变装置模型（D 形截面的真空室、一圈圈 D 形线圈、里面发光的等离子体），
// 旁边一只放大镜里是氘核和氚核；头顶的圆天窗外是太阳。房间坐标，按米。
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Metal, Painted, disc, lathe, mergeParts, useSlide, type Part, type RY } from '@/lab-kit'
import { Lens, useRun } from './fx'
import { TAU, clamp01, ease, merge, revolve, rng, type V3 } from './geo'
import { ROOMS } from './layout'
import { glowTex, makeSign } from './mats'
import { Nucleon, Nucleus, Nucleons } from './nucleus'

export const TOK: V3 = [-0.25, 1.62, 4.0]
export const LENS7 = { at: [1.62, 2.1, 5.2] as V3, r: 0.7 }
const R0 = 0.98, A = 0.36, K = 1.65, CUT0 = -22, CUT1 = 218         // 大半径、小半径、拉长比；留下来的角度（度），空着的一块朝镜头

/** D 形截面：往里收 d（负的是往外放） */
const dShape = (d: number, n = 40): RY[] => Array.from({ length: n }, (_, i) => { const t = i / n * TAU, a = A + d; return [R0 + a * Math.cos(t + 0.42 * Math.sin(t)), K * a * Math.sin(t)] })

/** 等离子体：一圈发光的环，边缘亮、中间淡，里面有细丝在流动 */
const PLASMA = {
  vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 m = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-m.xyz); vP = position; gl_Position = projectionMatrix*m; }',
  fragmentShader: `uniform float uT; uniform float uK; varying vec3 vN; varying vec3 vV; varying vec3 vP;
    void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.6); float a = atan(vP.z, vP.x); float w = sin(a*9. + vP.y*14. + uT*3.) * sin(a*5. - vP.y*9. - uT*2.1);
      vec3 cool = vec3(.2,.14,.42), hot = vec3(.86,.16,.46), white = vec3(1.1,.62,.86);
      vec3 c = mix(cool, mix(hot, white, f*.35), uK); float al = mix(.06, .13, uK) + f*mix(.2, .58, uK) + w*.07*uK; gl_FragColor = vec4(c*(1. + uK*.1), clamp(al, 0., 1.)); }`,
}
function Plasma({ heat }: { heat: number }) {
  const u = useMemo(() => ({ uT: { value: 0 }, uK: { value: 0 } }), []), m1 = useRef<THREE.ShaderMaterial>(null), m2 = useRef<THREE.ShaderMaterial>(null)
  const [outer, inner] = useMemo(() => [0.085, 0.2].map(d => revolve(dShape(-d, 48), 0, TAU, 128).body), [])
  useFrame((_, dt) => { for (const m of [m1.current, m2.current]) if (m) { m.uniforms.uT.value += Math.min(dt, 1 / 30); m.uniforms.uK.value = heat } })
  return <>
    <mesh geometry={outer} renderOrder={5}><shaderMaterial ref={m1} {...PLASMA} uniforms={u} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} /></mesh>
    <mesh geometry={inner} renderOrder={4}><shaderMaterial ref={m2} {...PLASMA} uniforms={u} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
  </>
}

function Tokamak({ heat }: { heat: number }) {
  const a0 = CUT0 * Math.PI / 180, a1 = CUT1 * Math.PI / 180
  const g = useMemo(() => {
    const ring = (o: RY[], i: RY[], x0 = a0, x1 = a1, seg = 110) => { const n = o.length, pos: THREE.BufferGeometry[] = []; const A1 = revolve(o, x0, x1, seg), B1 = revolve(i, x0, x1, seg); B1.body.scale(1, 1, 1); const p = B1.body.attributes.position, nn = B1.body.attributes.normal; for (let k = 0; k < p.count; k += 3) { for (const at of [p, nn]) { const a = [at.getX(k), at.getY(k), at.getZ(k)]; at.setXYZ(k, at.getX(k + 1), at.getY(k + 1), at.getZ(k + 1)); at.setXYZ(k + 1, a[0], a[1], a[2]) } } for (let k = 0; k < nn.count; k++) nn.setXYZ(k, -nn.getX(k), -nn.getY(k), -nn.getZ(k)); pos.push(A1.body, B1.body)
      const cap: number[] = []; for (const t of [x0, x1]) for (let k = 0; k < n; k++) { const q = (k + 1) % n, P = (v: RY) => [v[0] * Math.cos(t), v[1], -v[0] * Math.sin(t)], a = P(o[k]), b = P(o[q]), c = P(i[k]), d = P(i[q]); cap.push(...a, ...b, ...c, ...c, ...b, ...d) }
      const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cap, 3)); cg.computeVertexNormals(); return { body: merge(pos), cap: cg } }
    const wall = ring(dShape(0.045), dShape(0.012)), tiles = ring(dShape(0.011), dShape(-0.018))
    // 内壁上的瓦：一道道缝
    const seam = merge([...Array.from({ length: 26 }, (_, i) => { const t = a0 + (a1 - a0) * (i + 0.5) / 26, c = new THREE.CatmullRomCurve3(dShape(-0.0185, 36).map(([r, y]) => new THREE.Vector3(r * Math.cos(t), y, -r * Math.sin(t))), true); return new THREE.TubeGeometry(c, 72, 0.0022, 5, true) }), ...[0.1, 0.22, 0.34, 0.46, 0.58, 0.7, 0.82, 0.94].map(f => { const p = dShape(-0.0185, 100)[Math.floor(f * 100)]; return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 50 }, (_, i) => { const t = a0 + (a1 - a0) * i / 49; return new THREE.Vector3(p[0] * Math.cos(t), p[1], -p[0] * Math.sin(t)) })), 120, 0.002, 5) })])
    // 纵场线圈：D 形的扁方圈，十六只里留下没被切掉的
    const o = dShape(0.2, 60), i = dShape(0.085, 60), s = new THREE.Shape(o.map(p => new THREE.Vector2(p[0], p[1]))); s.holes.push(new THREE.Path(i.map(p => new THREE.Vector2(p[0], p[1]))))
    const coil0 = new THREE.ExtrudeGeometry(s, { depth: 0.085, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 8 }); coil0.translate(0, 0, -0.0425)
    const strap0 = new THREE.ExtrudeGeometry((() => { const q = new THREE.Shape(dShape(0.206, 60).map(p => new THREE.Vector2(p[0], p[1]))); q.holes.push(new THREE.Path(dShape(0.14, 60).map(p => new THREE.Vector2(p[0], p[1])))); return q })(), { depth: 0.022, bevelEnabled: false }); strap0.translate(0, 0, -0.011)
    const coils: THREE.BufferGeometry[] = [], straps: THREE.BufferGeometry[] = []
    for (let k = 0; k < 16; k++) { let t = k / 16 * 360 + 11.25; if (t > 270) t -= 360; if (t < CUT0 - 1 || t > CUT1 + 1) continue; const q = coil0.clone(); q.rotateY(t * Math.PI / 180); coils.push(q); const w = strap0.clone(); w.rotateY(t * Math.PI / 180); straps.push(w) }
    // 极向场线圈：外面几圈水平的大环
    const pf = ([[1.62, 0.42], [1.62, -0.42], [1.28, 0.86], [1.28, -0.86], [0.62, 0.98], [0.62, -0.98]] as const).map(([r, y]) => { const q = revolve([[r - 0.05, y - 0.05], [r + 0.05, y - 0.05], [r + 0.05, y + 0.05], [r - 0.05, y + 0.05]], a0, a1, 100); return merge([q.body, q.caps]) })
    const cs = lathe([[0, -0.98], [0.25, -0.98], [0.27, -0.96], ...Array.from({ length: 12 }, (_, k) => [[0.27, -0.95 + k * 0.16], [0.27, -0.95 + k * 0.16 + 0.14], [0.25, -0.95 + k * 0.16 + 0.145], [0.25, -0.95 + k * 0.16 + 0.155]] as RY[]).flat(), [0.25, 0.98], [0, 0.98]], { segs: 56 })
    // 支座和平台
    const feet: Part[] = []; for (const d of [-10, 25, 58, 90, 122, 155, 190]) { const t = -d * Math.PI / 180; feet.push({ p: [1.1 * Math.cos(t), -1.1, 1.1 * Math.sin(t)], s: [0.06, 0.42, 0.06], c: '#59656c', cyl: true }, { p: [1.1 * Math.cos(t), -1.27, 1.1 * Math.sin(t)], s: [0.11, 0.03, 0.11], c: '#7b878d', cyl: true }) } feet.push({ p: [0, -1.13, 0], s: [0.34, 0.32, 0.34], c: '#48545b', cyl: true })
    // 加热用的几根波导管，从外侧插进真空室
    const ports: THREE.BufferGeometry[] = []; for (const t of [14, 60, 120, 166]) { const b = new THREE.CylinderGeometry(0.075, 0.075, 0.55, 24); b.rotateZ(Math.PI / 2); b.translate(1.62, 0, 0); const f = disc(0.11, 0.03); f.rotateZ(-Math.PI / 2); f.translate(1.88, 0, 0); const m = merge([b, f]); m.rotateY(t * Math.PI / 180); ports.push(m) }
    return { wall, tiles, seam, coils: merge(coils), straps: merge(straps), pf: merge(pf), cs, feet: mergeParts(feet), ports: merge(ports) }
  }, [a0, a1])
  const base = useMemo(() => lathe([[0, 0], [2.05, 0], [2.05, 0.04], [2.02, 0.07], [2.02, 0.28], [2.05, 0.3], [2.05, 0.33], [0, 0.33]], { segs: 96 }), []), sign = useMemo(() => makeSign(['环形聚变装置模型'], '#1a2126', '#dfe9ee', 768, 110), [])
  const gl = useMemo(glowTex, [])
  return <group position={TOK}>
    <mesh geometry={base} position-y={-TOK[1]} castShadow receiveShadow><meshPhysicalMaterial color="#2d363c" roughness={0.42} clearcoat={0.4} /></mesh>
    <mesh position={[0, -TOK[1] + 0.335, 0]} rotation-x={-Math.PI / 2}><ringGeometry args={[1.94, 1.98, 96]} /><meshBasicMaterial color="#6fe6d2" toneMapped={false} /></mesh>
    <mesh position={[0.2, -TOK[1] + 0.17, 2.04]}><planeGeometry args={[1.0, 0.143]} /><meshBasicMaterial map={sign} /></mesh>
    <mesh geometry={g.feet} castShadow><Painted rough={0.45} metal={0.5} /></mesh>
    <mesh geometry={g.wall.body} castShadow receiveShadow><Metal kind="stainless" grain="brushed" /></mesh><mesh geometry={g.wall.cap}><meshStandardMaterial color="#d9885a" roughness={0.5} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={g.tiles.body} receiveShadow><meshStandardMaterial color="#5d5a5e" roughness={0.55} metalness={0.3} side={THREE.DoubleSide} /></mesh><mesh geometry={g.tiles.cap}><meshStandardMaterial color="#8a8488" side={THREE.DoubleSide} /></mesh>
    <mesh geometry={g.seam}><meshStandardMaterial color="#232124" /></mesh>
    <mesh geometry={g.coils} castShadow receiveShadow><meshPhysicalMaterial color="#2f6f9f" roughness={0.38} clearcoat={0.5} /></mesh><mesh geometry={g.straps} castShadow><Metal kind="stainless" /></mesh>
    <mesh geometry={g.pf} castShadow receiveShadow><Metal kind="copper" grain="turned" rough={0.34} /></mesh>
    <mesh geometry={g.cs} castShadow receiveShadow><meshPhysicalMaterial color="#b9803f" roughness={0.4} clearcoat={0.4} metalness={0.3} /></mesh>
    <mesh geometry={g.ports} castShadow><Metal kind="aluminum" grain="brushed" /></mesh>
    <Plasma heat={heat} />
    <mesh position={[0, 0, 1.0]} renderOrder={6}><planeGeometry args={[2.9, 1.7]} /><meshBasicMaterial map={gl} color="#ff6fb4" transparent opacity={0.05 + heat * 0.1} blending={THREE.AdditiveBlending} depthWrite={false} depthTest={false} toneMapped={false} /></mesh>
  </group>
}

/** 排斥力的箭头：越近越长 */
function Push({ side, len }: { side: 1 | -1; len: React.RefObject<number> }) {
  const g = useRef<THREE.Group>(null), s = useRef<THREE.Mesh>(null), h = useRef<THREE.Mesh>(null)
  useFrame(() => { const l = len.current; if (g.current) g.current.visible = l > 0.04; if (s.current) { s.current.scale.y = Math.max(0.01, l - 0.07); s.current.position.x = side * (l - 0.07) / 2 } if (h.current) h.current.position.x = side * (l - 0.035) })
  return <group ref={g} position-z={0.1}><mesh ref={s} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.013, 0.013, 1, 12]} /><meshBasicMaterial color="#ffe27a" toneMapped={false} /></mesh><mesh ref={h} rotation-z={-side * Math.PI / 2}><coneGeometry args={[0.036, 0.07, 18]} /><meshBasicMaterial color="#ffe27a" toneMapped={false} /></mesh></group>
}
export const HIT_T = 3.6
/** 放大镜里：一个氘核（1 质子 1 中子）和一个氚核（1 质子 2 中子）相向飞来。温度不够就被弹开；够高就合成氦-4，飞出一个中子 */
function Pair({ run, hot, onDone }: { run: number; hot: boolean; onDone: () => void }) {
  const d = 0.15, a = useRef<THREE.Group>(null), b = useRef<THREE.Group>(null), he = useRef<THREE.Group>(null), n = useRef<THREE.Group>(null), fl = useRef<THREE.Mesh>(null), la = useRef(0), lb = useRef(0), gl = useMemo(glowTex, [])
  const t = useRun(run, HIT_T, undefined, onDone), mode = useRef(hot); if (t.current < 0.05) mode.current = hot
  useLayoutEffect(() => { mode.current = hot }, [run])   // eslint-disable-line react-hooks/exhaustive-deps
  useFrame(s => {
    const u = t.current, w = s.clock.elapsedTime; if (!a.current || !b.current) return
    let x = 0.56, y = 0, z = 0, gone = false
    if (u >= 0) {
      if (mode.current) { const k = u / 1.0; x = 0.56 - 0.48 * Math.min(1, k) ** 1.4; gone = u > 1.02 }
      else { const q = u - 1.5, s2 = Math.sqrt(0.05 + q * q * 0.09); x = Math.min(0.56, s2 * 0.98 - 0.01); y = q > -0.5 ? 0.26 * ease((q + 0.5) / 2.4) : 0 }
    } else { y = 0.012 * Math.sin(w * 1.6); z = 0 }
    a.current.visible = b.current.visible = !gone; a.current.position.set(-x, y, z); b.current.position.set(x, -y, z); a.current.rotation.z = w * 0.4; b.current.rotation.z = -w * 0.35
    const L = u >= 0 && !gone && u < 3 ? Math.min(0.4, 0.016 / (x * x)) * (mode.current ? 0.8 : 1) : 0; la.current = lb.current = L
    const k = mode.current && u > 1.02 ? u - 1.02 : -1
    if (he.current) { he.current.visible = k >= 0; he.current.position.set(-0.14 * (1 - Math.exp(-k * 1.4)), -0.06 * (1 - Math.exp(-k * 1.4)), 0); he.current.rotation.y = w * 0.4 }
    if (n.current) { n.current.visible = k >= 0; n.current.position.set(0.52 * (1 - Math.exp(-k * 1.6)), 0.24 * (1 - Math.exp(-k * 1.6)), 0.05) }
    if (fl.current) { fl.current.visible = k >= 0 && k < 1.4; (fl.current.material as THREE.MeshBasicMaterial).opacity = Math.exp(-Math.max(0, k) * 3); fl.current.scale.setScalar(0.5 + k * 1.4) }
  })
  const tri = useMemo(() => [true, false, false], []), at: V3[] = [[0, 0.56, 0], [-0.48, -0.28, 0], [0.48, -0.28, 0]]
  return <group>
    <group ref={a}><Nucleus z={1} a={2} d={d} /><group rotation-z={0}><PushHost len={la} side={-1} /></group></group>
    <group ref={b}><group scale={d}><Nucleons isP={tri} place={(i, v) => { v.set(...at[i]) }} /></group><PushHost len={lb} side={1} /></group>
    <group ref={he} visible={false}><Nucleus z={2} a={4} d={d} /></group><group ref={n} visible={false}><Nucleon d={d} /></group>
    <mesh ref={fl} visible={false} position-z={0.2}><planeGeometry args={[1.2, 1.2]} /><meshBasicMaterial map={gl} color="#fff1c2" transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
  </group>
}
/** 箭头不跟着核一起转 */
function PushHost({ len, side }: { len: React.RefObject<number>; side: 1 | -1 }) {
  const g = useRef<THREE.Group>(null); useFrame(() => { if (g.current?.parent) { const r = (g.current.parent.parent && g.current.parent.rotation.z === 0 && g.current.parent.parent.rotation.z !== 0) ? g.current.parent.parent.rotation.z : g.current.parent.rotation.z; g.current.rotation.z = -r } })
  return <group ref={g}><group position-x={side * 0.16}><Push side={side} len={len} /></group></group>
}

/** 太阳：隔着滤光片看到的样子，表面一粒粒米粒组织，边缘暗一些，外面一圈淡淡的日冕 */
const SUNS = {
  vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 m = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-m.xyz); vP = normalize(position); gl_Position = projectionMatrix*m; }',
  fragmentShader: `uniform float uT; varying vec3 vN; varying vec3 vV; varying vec3 vP;
    vec3 h3(vec3 p){ p = vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453); }
    float cell(vec3 p){ vec3 i = floor(p), f = fract(p); float d = 1.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g = vec3(x,y,z); vec3 o = .5 + .5*sin(uT*.5 + 6.283*h3(i+g)); vec3 r = g + o - f; d = min(d, dot(r,r)); } return sqrt(d); }
    void main(){ float mu = max(0., dot(normalize(vN), normalize(vV))); float c1 = cell(vP*11.), c2 = cell(vP*26. + 4.), c3 = cell(vP*4. + 9.); float g = 1. - c1*.32 - c2*.3 + (0.6 - c3)*.22; float limb = .34 + .66*pow(mu, .55);
      vec3 col = mix(vec3(1.,.28,.04), vec3(1.,.72,.2), clamp(g,0.,1.)); gl_FragColor = vec4(col*limb*(.75 + g*.75)*1.25, 1.); }`,
}
export const SUN_AT: V3 = [0.2, 12.2, -2.6], SUN_R = 2.3
function Sun() {
  const u = useMemo(() => ({ uT: { value: 0 } }), []), gl = useMemo(glowTex, []), q = useRef<THREE.Group>(null), m = useRef<THREE.ShaderMaterial>(null)
  useFrame((s, dt) => { if (m.current) m.current.uniforms.uT.value += Math.min(dt, 1 / 30); q.current?.quaternion.copy(s.camera.quaternion) })
  return <group position={SUN_AT}>
    <mesh><sphereGeometry args={[SUN_R, 96, 64]} /><shaderMaterial ref={m} {...SUNS} uniforms={u} toneMapped={false} /></mesh>
    <group ref={q}><mesh position-z={-1.5}><planeGeometry args={[12, 12]} /><meshBasicMaterial map={gl} color="#ff8a2e" transparent opacity={0.75} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh></group>
  </group>
}
/** 展厅的屋顶：开一个大圆洞，洞口一圈钢框，上面几根窗棂和玻璃 */
export const SKY = { x: 0.1, z: 3.0, r: 2.5 }
function Skylight({ sun }: { sun: boolean }) {
  const R = ROOMS.l7, g = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(-R.w / 2, 0); s.lineTo(R.w / 2, 0); s.lineTo(R.w / 2, -R.d); s.lineTo(-R.w / 2, -R.d); s.closePath(); const h = new THREE.Path(); h.absarc(SKY.x, -SKY.z, SKY.r, 0, TAU, true); s.holes.push(h)
    const roof = new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: false, curveSegments: 64 }); roof.rotateX(-Math.PI / 2); roof.translate(0, R.h, 0)
    const rim = lathe([[SKY.r - 0.1, 0], [SKY.r + 0.06, 0], [SKY.r + 0.06, 0.04], [SKY.r - 0.04, 0.06], [SKY.r - 0.04, 0.5], [SKY.r - 0.1, 0.5]], { closed: true, segs: 96 })
    const bars: Part[] = []; for (let k = 0; k < 4; k++) bars.push({ p: [0, 0.42, 0], s: [SKY.r * 2, 0.1, 0.05], c: '#8d989e', r: [0, k * Math.PI / 4, 0] })
    const beams: Part[] = []; for (let x = -6; x <= 6; x += 2) if (Math.abs(x - SKY.x) > SKY.r) beams.push({ p: [x, R.h - 0.18, R.d / 2], s: [0.16, 0.34, R.d], c: '#353d43' })
    return { roof, rim, bars: mergeParts(bars), beams: mergeParts(beams) }
  }, [R])
  const stars = useMemo(() => { const r = rng(6), p = new Float32Array(900); for (let i = 0; i < 300; i++) p.set([(r() - 0.5) * 44, 20 + r() * 4, (r() - 0.75) * 50], i * 3); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); return q }, [])
  return <group>
    <mesh geometry={g.roof}><meshStandardMaterial color="#3d464c" roughness={0.9} /></mesh><mesh geometry={g.beams}><Painted rough={0.6} metal={0.3} /></mesh>
    <group position={[SKY.x, R.h - 0.02, SKY.z]}><mesh geometry={g.rim}><Metal kind="aluminum" grain="brushed" /></mesh><mesh geometry={g.bars}><Painted rough={0.4} metal={0.5} /></mesh><mesh position-y={0.46} rotation-x={Math.PI / 2}><circleGeometry args={[SKY.r, 64]} /><meshPhysicalMaterial color="#9fc2d6" transparent opacity={0.06} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} /></mesh></group>
    {sun && <points geometry={stars}><pointsMaterial color="#cfdcff" size={1.6} sizeAttenuation={false} /></points>}
    <Sun />
  </group>
}
/** 展厅后墙的一块大展板：只画一道道横向的光条，给模型衬底 */
function Backdrop() {
  return <group position={[0, 0, 0.1]}>
    {[-5, -3, -1, 1, 3, 5].map(x => <RoundedBox key={x} args={[1.86, 4.6, 0.08]} radius={0.02} position={[x, 2.6, 0.04]} receiveShadow><meshPhysicalMaterial color="#39454d" roughness={0.55} clearcoat={0.2} /></RoundedBox>)}
    <mesh position={[0, 4.98, 0.1]}><boxGeometry args={[12, 0.04, 0.05]} /><meshBasicMaterial color="#bfe6ff" toneMapped={false} /></mesh><mesh position={[0, 0.22, 0.1]}><boxGeometry args={[12, 0.03, 0.05]} /><meshBasicMaterial color="#5fb6d8" toneMapped={false} /></mesh>
  </group>
}

export default function Scene7({ hot, run, sun, onDone }: { hot: boolean; run: number; sun: boolean; onDone: () => void }) {
  const heat = ease(clamp01(useSlide(hot ? 1 : 0, 0.5)))
  return <group>
    <Backdrop /><Skylight sun={sun} /><Tokamak heat={heat} />
    {!sun && <Lens at={LENS7.at} r={LENS7.r} from={[TOK[0] + 0.72, TOK[1] - 0.05, TOK[2] + 0.72]} color={hot ? '#2a1420' : '#0c151d'}><group scale={0.8}><Pair run={run} hot={hot} onDone={onDone} /></group></Lens>}
  </group>
}
