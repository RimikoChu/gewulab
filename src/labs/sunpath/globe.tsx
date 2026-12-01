// 中心广场上的大地球仪：直径 3 m，球面是 NASA 的实拍影像（公有领域，和地球的运动、天气和气候实验室用同一张图）。
// 地轴始终斜 23°26′，装在一只可以转的转盘上；太阳灯固定在西边，光线水平射来。
// 转盘转到哪一天的方位，地轴朝太阳灯倾斜多少，直射点就落在哪条纬线上（physics.ts 的 standYaw）。
// 球外一只不随地球转的细圈是晨昏圈：它和阳光垂直，所以永远是亮半球和暗半球的分界。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, disc, lathe, useConcrete } from '@/lab-kit'
import { TILT, dayArc, declination, polarLimit, standYaw } from './physics'

type V3 = [number, number, number]
const RAD = Math.PI / 180
/** 地球仪的位置、球心高度、半径；太阳灯在西边多远 */
export const GLOBE = { x: 0, y: 3.0, z: 0, r: 1.5 }
export const LAMP_X = -7.2
/** 阳光从哪个方向来（指向太阳灯） */
const SUN = new THREE.Vector3(-1, 0, 0)

// ---------- 地轴坐标系 ----------
/** 从地轴坐标系（y 是地轴，不随地球自转）到场景的旋转：先斜 23°26′，再由转盘转 yaw */
function frame(N: number) {
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), standYaw(N))
  return q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -TILT * RAD))
}
/** 地轴坐标系里的一点：纬度 lat、经度方向 lon（度）；lift 是离球心多少个半径 */
const local = (lat: number, lon: number, lift = 1) => new THREE.Vector3(Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD)).multiplyScalar(GLOBE.r * lift)
/** 正午的那条经线在地轴坐标系里朝哪个方向（度） */
export function noonLon(N: number) {
  const s = SUN.clone().applyQuaternion(frame(N).invert())
  return Math.atan2(-s.z, s.x) / RAD
}
/** 球面上一点在场景里的位置（lon 是地轴坐标系里的方向，不随地球转） */
export function globePoint(N: number, lat: number, lon: number, lift = 1.02): V3 {
  const p = local(lat, lon, lift).applyQuaternion(frame(N))
  return [GLOBE.x + p.x, GLOBE.y + p.y, GLOBE.z + p.z]
}
/** 一条纬线上最朝向镜头方向 az（方位角，弧度）的那一点：给这条线贴标签用 */
export function ringFacing(N: number, lat: number, az: number, lift = 1.03): V3 {
  const d = new THREE.Vector3(Math.sin(az), 0.25, Math.cos(az)).normalize()
  let best: V3 = globePoint(N, lat, 0, lift), bd = -Infinity
  for (let l = 0; l < 360; l += 5) { const p = globePoint(N, lat, l, lift), v = (p[0] - GLOBE.x) * d.x + (p[1] - GLOBE.y) * d.y + (p[2] - GLOBE.z) * d.z; if (v > bd) { bd = v; best = p } }
  return best
}
/** 日出、日落的交点在地轴坐标系里的方向（度）：正午经线往两边各偏昼弧的一半 */
export const riseLon = (N: number, lat: number) => noonLon(N) - dayArc(lat, declination(N)) / 2
export const setLon = (N: number, lat: number) => noonLon(N) + dayArc(lat, declination(N)) / 2

// ---------- 球面 ----------
// 朝太阳灯的半球按白天画，背着的半球压暗；晨昏线处留一道很窄的过渡。经纬网每 30° 一条细线。
const VERT = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`
const FRAG = /* glsl */`
uniform sampler2D uDay; uniform sampler2D uAux; uniform vec3 uSun;
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
float line(float v, float every, float w) { float d = abs(fract(v / every + 0.5) - 0.5) * every; return 1.0 - smoothstep(0.0, fwidth(v) * w, d); }
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP), S = normalize(uSun);
  vec3 day = texture2D(uDay, vUv).rgb; vec3 aux = texture2D(uAux, vUv).rgb;
  float water = aux.g, ndl = dot(N, S), lit = smoothstep(-0.03, 0.06, ndl);
  vec3 lday = day * 1.45 + water * vec3(0.03, 0.1, 0.2);
  vec3 col = lday * (0.35 + 0.9 * max(ndl, 0.0));
  float spec = pow(max(dot(reflect(-S, N), V), 0.0), 40.0) * water * lit;
  col += vec3(1.0, 0.95, 0.85) * spec * 0.35;
  vec3 dark = day * vec3(0.06, 0.07, 0.1) + vec3(0.004, 0.006, 0.014);
  col = mix(dark, col, lit);
  // 球面上的一层清漆：边缘映一点天光
  float rim = pow(1.0 - max(dot(N, V), 0.0), 4.0);
  col += vec3(0.55, 0.65, 0.8) * rim * 0.18;
  float lon = (vUv.x - 0.5) * 360.0, lat = (vUv.y - 0.5) * 180.0;
  float g = max(line(lon, 30.0, 1.0), line(lat, 30.0, 1.0) * step(abs(lat), 80.0));
  col = mix(col, vec3(0.95), g * (0.05 + 0.2 * lit));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
// 昼弧和夜弧：一整圈细环，每一点朝着太阳灯的就是暖色，背着的就是冷色。分界正好落在晨昏圈上
const ARC_VERT = /* glsl */`
uniform vec3 uC; varying vec3 vD;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vD = w.xyz - uC; gl_Position = projectionMatrix * viewMatrix * w; }`
const ARC_FRAG = /* glsl */`
uniform vec3 uSun; uniform vec3 uDay; uniform vec3 uNight; uniform float uA; varying vec3 vD;
void main() { float k = step(0.0, dot(normalize(vD), uSun)); gl_FragColor = vec4(mix(uNight, uDay, k), uA); }`

function useGlobeMats() {
  const [day, aux] = useTexture(['/assets/tex/earth_day.jpg', '/assets/tex/earth_aux.jpg'])
  return useMemo(() => {
    day.colorSpace = THREE.SRGBColorSpace; aux.colorSpace = THREE.NoColorSpace
    for (const t of [day, aux]) { t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true }
    const surface = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uDay: { value: day }, uAux: { value: aux }, uSun: { value: SUN.clone() } } })
    const arc = (a: number) => new THREE.ShaderMaterial({ vertexShader: ARC_VERT, fragmentShader: ARC_FRAG, transparent: a < 1, depthWrite: a >= 1, toneMapped: false,
      uniforms: { uC: { value: new THREE.Vector3(GLOBE.x, GLOBE.y, GLOBE.z) }, uSun: { value: SUN.clone() }, uDay: { value: new THREE.Color('#ffb03a') }, uNight: { value: new THREE.Color('#3d6dff') }, uA: { value: a } } })
    return { surface, arcBold: arc(1), arcThin: arc(0.85) }
  }, [day, aux])
}

/** 一条纬线：细铜线一样的环（地轴坐标系里） */
function Ring({ lat, color, r = 0.012, lift = 1.004 }: { lat: number; color: string; r?: number; lift?: number }) {
  const R = GLOBE.r * Math.cos(lat * RAD) * lift
  if (R < 0.02) return null
  return <mesh position-y={GLOBE.r * Math.sin(lat * RAD) * lift} rotation-x={Math.PI / 2}><torusGeometry args={[R, r, 8, 160]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
}
/** 一条分成昼弧和夜弧的纬线 */
function ArcRing({ lat, mat, r }: { lat: number; mat: THREE.Material; r: number }) {
  const R = GLOBE.r * Math.cos(lat * RAD) * 1.012
  if (R < 0.03) return null
  return <mesh position-y={GLOBE.r * Math.sin(lat * RAD) * 1.012} rotation-x={Math.PI / 2} material={mat}><torusGeometry args={[R, r, 10, 200]} /></mesh>
}

export interface GlobeWant {
  /** 第几天（可以带小数，走日期时连续变） */ N: number
  /** 地球自转了多少（度，向东为正） */ spin?: number
  /** 加粗显示这条纬线的昼弧和夜弧，并标出每小时的刻度 */ lat?: number | null
  /** 从南到北一串纬线都显示昼弧（第 3 课） */ many?: boolean
  /** 极昼、极夜的“帽子” */ caps?: boolean
  /** 插一面小旗：纬度、经度（度，东经为正） */ flag?: { lat: number; lon: number } | null
  /** 太阳灯射来的平行光线 */ beam?: boolean
  /** 直射点那条纬线 */ sub?: boolean
  /** 量昼弧：从日出那一点起，沿昼弧亮起来的比例（0–1） */ sweep?: number
}

/** 小旗：一根针加一面三角旗，立在球面上 */
function Flag({ lat, lon }: { lat: number; lon: number }) {
  const n = local(lat, lon, 1).normalize()
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)
  const p = n.clone().multiplyScalar(GLOBE.r)
  return <group position={p} quaternion={q}>
    <mesh position-y={0.17}><cylinderGeometry args={[0.008, 0.008, 0.34, 8]} /><Metal kind="stainless" /></mesh>
    <mesh position={[0, 0.3, 0.07]} rotation-y={Math.PI / 2}><planeGeometry args={[0.14, 0.09]} /><meshStandardMaterial color="#e8392b" side={THREE.DoubleSide} emissive="#a01a10" emissiveIntensity={0.5} /></mesh>
    <mesh position-y={0.345}><sphereGeometry args={[0.016, 10, 8]} /><Metal kind="brass" /></mesh>
  </group>
}

/** 太阳灯：广场西边一根灯柱上的一盏大探照灯，灯口朝东 */
function Lamp() {
  const parts = useMemo(() => ({
    base: lathe([[0, 0], [0.5, 0], [0.5, 0.08], [0.42, 0.14], [0.16, 0.22], [0.12, 0.3], [0, 0.3]], { segs: 40 }),
    hood: lathe([[0.62, -0.5], [0.66, -0.46], [0.66, 0.38], [0.74, 0.44], [0.74, 0.5], [0.6, 0.5], [0.6, -0.44], [0.3, -0.62], [0.0, -0.66]], { segs: 64 }),
    ring: disc(0.76, 0.06, { hole: 0.6, segs: 64 }),
  }), [])
  return (
    <group position={[LAMP_X, 0, GLOBE.z]}>
      <mesh geometry={parts.base} castShadow receiveShadow><Metal kind="iron" grain="cast" /></mesh>
      <mesh position-y={(0.3 + GLOBE.y - 0.8) / 2} castShadow><cylinderGeometry args={[0.07, 0.1, GLOBE.y - 1.1, 20]} /><Metal kind="steel" grain="brushed" /></mesh>
      {/* 叉形的灯架 */}
      <mesh position={[0, GLOBE.y - 0.8, 0]} castShadow><boxGeometry args={[0.16, 0.08, 1.7]} /><Metal kind="steel" /></mesh>
      {[-0.82, 0.82].map(z => <mesh key={z} position={[0, GLOBE.y - 0.38, z]} castShadow><boxGeometry args={[0.12, 0.86, 0.06]} /><Metal kind="steel" /></mesh>)}
      <group position={[0.1, GLOBE.y, 0]} rotation-z={-Math.PI / 2}>
        <mesh geometry={parts.hood} castShadow><meshPhysicalMaterial color="#20252b" roughness={0.38} metalness={0.4} clearcoat={0.6} clearcoatRoughness={0.25} /></mesh>
        <mesh geometry={parts.ring} position-y={0.47}><Metal kind="aluminum" grain="turned" /></mesh>
        {/* 散热片 */}
        {[-0.3, -0.18, -0.06, 0.06, 0.18].map(y => <mesh key={y} position-y={y}><torusGeometry args={[0.665, 0.018, 6, 64]} /><Metal kind="aluminum" /></mesh>)}
        {/* 灯口：发光的玻璃 */}
        <mesh position-y={0.46} rotation-x={-Math.PI / 2}><circleGeometry args={[0.6, 64]} /><meshBasicMaterial color="#fff4d6" toneMapped={false} /></mesh>
      </group>
    </group>
  )
}

/** 从太阳灯射到球上的平行光线：每条都在碰到球面的地方停下 */
function Beam() {
  const rays = useMemo(() => {
    const out: { y: number; z: number; x1: number; key: boolean }[] = []
    for (const y of [-0.42, -0.21, 0, 0.21, 0.42]) for (const z of [-0.36, 0, 0.36]) {
      const d2 = y * y + z * z
      out.push({ y, z, x1: d2 < GLOBE.r * GLOBE.r ? GLOBE.x - Math.sqrt(GLOBE.r * GLOBE.r - d2) : GLOBE.x + 2.5, key: y === 0 && z === 0 })
    }
    return out
  }, [])
  const x0 = LAMP_X + 0.62
  return <group>
    {rays.map((r, i) => <mesh key={i} position={[(x0 + r.x1) / 2, GLOBE.y + r.y, GLOBE.z + r.z]} rotation-z={Math.PI / 2}>
      <cylinderGeometry args={[r.key ? 0.014 : 0.007, r.key ? 0.014 : 0.007, r.x1 - x0, 6]} />
      <meshBasicMaterial color={r.key ? '#ffe27a' : '#fff2c8'} transparent opacity={r.key ? 0.95 : 0.45} toneMapped={false} depthWrite={false} />
    </mesh>)}
    {/* 直射点：光线垂直照到的那一点 */}
    <mesh position={[GLOBE.x - GLOBE.r * 1.004, GLOBE.y, GLOBE.z]}><sphereGeometry args={[0.05, 16, 12]} /><meshBasicMaterial color="#ff5a3c" toneMapped={false} /></mesh>
    <mesh position={[GLOBE.x - GLOBE.r * 1.002, GLOBE.y, GLOBE.z]} rotation-y={-Math.PI / 2}><ringGeometry args={[0.07, 0.11, 32]} /><meshBasicMaterial color="#ffd27a" toneMapped={false} transparent opacity={0.8} /></mesh>
  </group>
}

/** 转盘上的刻度：一圈 360 格，每 30° 一条长线 */
function useDialTex() {
  return useMemo(() => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 64
    const g = c.getContext('2d')!; g.fillStyle = '#2a2d31'; g.fillRect(0, 0, 2048, 64)
    g.fillStyle = '#e8dcb5'
    for (let i = 0; i < 360; i++) { const x = i / 360 * 2048, L = i % 30 === 0 ? 40 : i % 10 === 0 ? 26 : 14; g.fillRect(x, 0, i % 30 === 0 ? 3 : 1.6, L) }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8
    return t
  }, [])
}

export function Globe({ want }: { want: GlobeWant }) {
  const mats = useGlobeMats()
  const N = want.N, dec = declination(N)
  const q = useMemo(() => frame(N), [N])
  const yaw = standYaw(N)
  const ball = useRef<THREE.Mesh>(null)
  const spin = useRef(want.spin ?? 0)
  // 地球自转：跟着 want.spin 走，换课时不跳
  useFrame((_, dt) => { const goal = (want.spin ?? 0) * RAD; spin.current += (goal - spin.current) * Math.min(1, dt * 12); if (ball.current) ball.current.rotation.y = spin.current })
  const [, cn, cr] = useConcrete(3, 3)
  const dial = useDialTex()
  const parts = useMemo(() => ({
    plinth: lathe([[0, 0], [1.75, 0], [1.75, 0.32], [1.68, 0.36], [1.35, 0.36], [1.35, 0.64], [1.3, 0.68], [0, 0.68]], { segs: 72 }),
    table: disc(1.12, 0.1, { segs: 72 }),
    col: lathe([[0, 0], [0.32, 0], [0.32, 0.05], [0.18, 0.12], [0.12, 0.2], [0.1, 0.42], [0.14, 0.46], [0, 0.46]], { segs: 40 }),
    hub: disc(0.075, 0.07, { segs: 24 }),
  }), [])
  const noon = noonLon(N)
  const lat = want.lat
  const ARC_LATS = [-60, -45, -30, -15, 15, 30, 45, 60]
  const cap = 90 - polarLimit(dec)
  return (
    <group>
      {/* 圆形石台和转盘 */}
      <group position={[GLOBE.x, 0, GLOBE.z]}>
        <mesh geometry={parts.plinth} castShadow receiveShadow><meshStandardMaterial color="#b9b2a4" roughness={0.82} normalMap={cn} roughnessMap={cr} /></mesh>
        <group position-y={0.68} rotation-y={yaw}>
          <mesh geometry={parts.table} castShadow receiveShadow><Metal kind="iron" grain="cast" rough={0.5} /></mesh>
          <mesh position-y={0.101} rotation-x={-Math.PI / 2}><ringGeometry args={[0.92, 1.1, 128, 1]} /><meshStandardMaterial map={dial} roughness={0.6} metalness={0.2} /></mesh>
          {/* 指向地轴倾斜方向的箭头 */}
          <mesh position={[1.02, 0.11, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.05, 3]} /><meshBasicMaterial color="#ff5a3c" toneMapped={false} /></mesh>
          <mesh geometry={parts.col} position-y={0.1} castShadow><Metal kind="iron" grain="cast" rough={0.5} /></mesh>
          <mesh position-y={0.56 + (GLOBE.y - 0.68 - GLOBE.r - 0.12 - 0.56) / 2} castShadow><cylinderGeometry args={[0.06, 0.075, GLOBE.y - 0.68 - GLOBE.r - 0.12 - 0.56, 20]} /><Metal kind="brass" grain="turned" /></mesh>
        </group>
      </group>
      {/* 地轴坐标系：子午圈、地轴、纬线、球面 */}
      <group position={[GLOBE.x, GLOBE.y, GLOBE.z]} quaternion={q}>
        <mesh castShadow><torusGeometry args={[GLOBE.r + 0.12, 0.03, 12, 160]} /><Metal kind="brass" grain="turned" /></mesh>
        {[1, -1].map(s => <group key={s}>
          <mesh position-y={s * (GLOBE.r + 0.06)}><cylinderGeometry args={[0.018, 0.018, 0.14, 12]} /><Metal kind="chrome" /></mesh>
          <mesh position-y={s * (GLOBE.r + 0.12) - (s > 0 ? 0 : 0.07)} geometry={parts.hub}><Metal kind="brass" grain="turned" /></mesh>
        </group>)}
        <mesh ref={ball} castShadow receiveShadow>
          <sphereGeometry args={[GLOBE.r, 160, 96]} />
          <primitive object={mats.surface} attach="material" />
          {want.flag && <Flag lat={want.flag.lat} lon={want.flag.lon} />}
        </mesh>
        <Ring lat={0} color="#ffe14d" r={0.014} />
        {[1, -1].map(s => <Ring key={s} lat={s * TILT} color="#ffa24d" />)}
        {[1, -1].map(s => <Ring key={s} lat={s * (90 - TILT)} color="#8fdcff" />)}
        {want.sub && <Ring lat={dec} color="#ff5a3c" r={0.02} lift={1.008} />}
        {lat != null && <>
          <ArcRing lat={lat} mat={mats.arcBold} r={0.03} />
          {/* 每 15°（一小时）一个刻度，从正午那条经线数起 */}
          {Array.from({ length: 24 }, (_, i) => {
            const p = local(lat, noon + i * 15, 1.012), n = p.clone().normalize()
            return <mesh key={i} position={p} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)}><cylinderGeometry args={[0.012, 0.012, i === 0 ? 0.16 : 0.09, 6]} /><meshBasicMaterial color={i === 0 ? '#ffffff' : '#e8eef5'} toneMapped={false} /></mesh>
          })}
          {(want.sweep ?? 0) > 0.001 && dayArc(lat, dec) > 0.5 && (() => {
            const a = dayArc(lat, dec) * RAD * Math.min(1, want.sweep ?? 0), R = GLOBE.r * Math.cos(lat * RAD) * 1.016
            return <group position-y={GLOBE.r * Math.sin(lat * RAD) * 1.016} rotation-y={riseLon(N, lat) * RAD + a}>
              <mesh rotation-x={Math.PI / 2}><torusGeometry args={[R, 0.045, 10, 200, a]} /><meshBasicMaterial color="#fff1a8" toneMapped={false} /></mesh>
            </group>
          })()}
          {[riseLon(N, lat), setLon(N, lat)].map((l, i) => { const a = dayArc(lat, dec); if (a <= 0 || a >= 360) return null; return <mesh key={i} position={local(lat, l, 1.012)}><sphereGeometry args={[0.05, 16, 12]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh> })}
        </>}
        {want.many && <>{ARC_LATS.map(l => <ArcRing key={l} lat={l} mat={mats.arcThin} r={0.011} />)}<ArcRing lat={0} mat={mats.arcThin} r={0.014} /></>}
        {want.caps && cap > 0.3 && <>
          {/* 直射点所在的半球：极点周围一顶亮帽子（极昼）；另一个半球一顶暗帽子（极夜） */}
          <mesh rotation-x={dec > 0 ? 0 : Math.PI}><sphereGeometry args={[GLOBE.r * 1.008, 96, 24, 0, Math.PI * 2, 0, cap * RAD]} /><meshBasicMaterial color="#ffd36a" transparent opacity={0.45} depthWrite={false} toneMapped={false} /></mesh>
          <mesh rotation-x={dec > 0 ? Math.PI : 0}><sphereGeometry args={[GLOBE.r * 1.008, 96, 24, 0, Math.PI * 2, 0, cap * RAD]} /><meshBasicMaterial color="#1d2b6b" transparent opacity={0.55} depthWrite={false} toneMapped={false} /></mesh>
          <Ring lat={(dec > 0 ? 1 : -1) * polarLimit(dec)} color="#ffd36a" r={0.016} lift={1.01} />
        </>}
      </group>
      {/* 晨昏圈：和阳光垂直的一只细钢圈，固定不动；底下两根细杆把它撑在石台上 */}
      <mesh position={[GLOBE.x, GLOBE.y, GLOBE.z]} rotation-y={Math.PI / 2}><torusGeometry args={[GLOBE.r + 0.2, 0.022, 10, 200]} /><Metal kind="stainless" grain="brushed" /></mesh>
      {[1, -1].map(s => { const zr = 1.25, top = GLOBE.y - Math.sqrt((GLOBE.r + 0.2) ** 2 - zr * zr); return <mesh key={s} position={[GLOBE.x, (0.68 + top) / 2, GLOBE.z + s * zr]} castShadow>
        <cylinderGeometry args={[0.022, 0.022, top - 0.68, 10]} /><Metal kind="stainless" grain="brushed" />
      </mesh> })}
      <Lamp />
      {want.beam && <Beam />}
    </group>
  )
}
