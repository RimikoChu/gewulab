// 太空里的东西：地球（NASA 实拍影像，晨昏线随太阳方向，外面一层大气的蓝边）、跟着镜头的星空、远处的太阳，
// 以及几何用的部件：半透明的球壳（边缘亮、面上有淡淡的经纬线）、空间里的一个圆（亮的细管）、发光的点、两点之间的细线。
// 地心直角坐标换到场景里：场景 x = 地心 x，场景 y = 地心 z（北极朝上），场景 z = −地心 y。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import type { V3 } from './physics'

/** 地心直角坐标（km）→ 场景里相对地心的位置（场景单位）。k：1 场景单位是多少 km */
export const ecef = ([x, y, z]: V3, k: number) => new THREE.Vector3(x / k, z / k, -y / k)

// ---------- 地球 ----------
const VERT = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`
const FRAG = /* glsl */`
uniform sampler2D uDay; uniform sampler2D uAux; uniform vec3 uSun; uniform float uNight;
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP), S = normalize(uSun);
  vec3 day = texture2D(uDay, vUv).rgb; vec3 aux = texture2D(uAux, vUv).rgb;
  float cloud = aux.r, water = aux.g, lights = aux.b;
  float ndl = dot(N, S), lit = smoothstep(-0.1, 0.18, ndl);
  day = day * 1.28 + water * vec3(0.0, 0.03, 0.08);
  vec3 col = day * (0.05 + 1.1 * max(ndl, 0.0));
  float spec = pow(max(dot(reflect(-S, N), V), 0.0), 60.0) * water * (1.0 - cloud) * lit;
  col += vec3(1.0, 0.93, 0.8) * spec * 0.3;
  col = mix(col, vec3(0.04 + 1.0 * max(ndl, 0.0)), cloud * cloud * 0.55);
  vec3 dark = day * vec3(0.03, 0.04, 0.07) * uNight + vec3(1.0, 0.76, 0.42) * lights * (1.0 - cloud * 0.6);
  col = mix(dark, col, lit);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  col += vec3(0.28, 0.52, 1.0) * rim * (0.1 + 0.8 * lit);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
const AIR_FRAG = /* glsl */`
uniform vec3 uSun; varying vec3 vN; varying vec3 vP;
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
  float t = clamp(-dot(N, V) / 0.36, 0.0, 1.0), edge = t * t * t;
  float lit = smoothstep(-0.35, 0.5, dot(-N, normalize(uSun)));
  gl_FragColor = vec4(vec3(0.3, 0.56, 1.0) * edge * (0.08 + 0.92 * lit), 1.0);
  #include <colorspace_fragment>
}`

/** 地球系里统一的太阳方向：照亮东亚和太平洋上空 */
export const SUN_DIR = new THREE.Vector3(0.1, 0.62, -0.78).normalize()

/** 地球：r 是半径；spin 是自转角（弧度，自西向东为正）。night：夜面的底色亮度（1 是正常） */
export function Earth({ r, spin = 0, night = 1, children }: { r: number; spin?: number; night?: number; children?: ReactNode }) {
  const [day, aux] = useTexture(['/assets/tex/earth_day.jpg', '/assets/tex/earth_aux.jpg'])
  const mats = useMemo(() => {
    day.colorSpace = THREE.SRGBColorSpace; aux.colorSpace = THREE.NoColorSpace
    for (const t of [day, aux]) { t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true }
    const s = { value: SUN_DIR.clone() }
    return {
      surface: new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uDay: { value: day }, uAux: { value: aux }, uSun: s, uNight: { value: night } } }),
      air: new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: AIR_FRAG, uniforms: { uSun: s }, side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    }
  }, [day, aux])   // eslint-disable-line react-hooks/exhaustive-deps
  mats.surface.uniforms.uNight.value = night
  return (
    <group>
      {/* 自转：贴图和挂在地面上的东西一起转 */}
      <group rotation-y={spin}>
        <mesh><sphereGeometry args={[r, 128, 96]} /><primitive object={mats.surface} attach="material" /></mesh>
        {children}
      </group>
      <mesh raycast={() => null}><sphereGeometry args={[r * 1.06, 96, 64]} /><primitive object={mats.air} attach="material" /></mesh>
    </group>
  )
}

// ---------- 星空、太阳 ----------
/** 星空：一团跟着镜头走的点，永远在最远处；有明有暗、略带冷暖，一条银河 */
export function Stars({ n = 2600 }: { n?: number }) {
  const ref = useRef<THREE.Group>(null)
  const [bright, faint] = useMemo(() => {
    let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
    const make = (m: number) => {
      const a = new Float32Array(m * 3), col = new Float32Array(m * 3)
      for (let i = 0; i < m; i++) {
        const band = r() < 0.35, u = band ? (r() - 0.5) * 0.25 : r() * 2 - 1, q = Math.sqrt(1 - u * u), t = r() * Math.PI * 2, Rr = 760
        a.set([q * Math.cos(t) * Rr, u * Rr, q * Math.sin(t) * Rr], i * 3)
        const w = r(), k = 0.5 + r() * 0.5
        col.set(w < 0.2 ? [k, 0.85 * k, 0.7 * k] : w < 0.45 ? [0.75 * k, 0.85 * k, k] : [k, k, k], i * 3)
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.rotateX(0.6); g.rotateZ(-0.3)
      return g
    }
    return [make(Math.round(n * 0.15)), make(n)]
  }, [n])
  useFrame(({ camera }) => { ref.current?.position.copy(camera.position) })
  return (
    <group ref={ref}>
      <points geometry={faint} raycast={() => null}><pointsMaterial vertexColors size={1.3} sizeAttenuation={false} fog={false} toneMapped={false} transparent opacity={0.7} depthWrite={false} /></points>
      <points geometry={bright} raycast={() => null}><pointsMaterial vertexColors size={2.3} sizeAttenuation={false} fog={false} toneMapped={false} depthWrite={false} /></points>
    </group>
  )
}
export function glowTex(stops: [number, string][]) {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!, q = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [at, col] of stops) q.addColorStop(at, col)
  g.fillStyle = q; g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}
let dotTex: THREE.Texture | null = null
const getDot = () => dotTex ??= glowTex([[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,255,255,0.95)'], [0.32, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']])
/** 远处的太阳：一团很亮的光，跟着镜头保持在 SUN_DIR 方向 */
export function FarSun() {
  const ref = useRef<THREE.Group>(null)
  const t = useMemo(() => glowTex([[0, 'rgba(255,255,250,1)'], [0.06, 'rgba(255,250,235,1)'], [0.1, 'rgba(255,230,180,0.5)'], [0.28, 'rgba(255,200,130,0.1)'], [1, 'rgba(255,170,100,0)']]), [])
  useFrame(({ camera }) => { ref.current?.position.copy(camera.position).addScaledVector(SUN_DIR, 700) })
  return <group ref={ref}><sprite scale={[150, 150, 1]}><spriteMaterial map={t} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} /></sprite></group>
}

// ---------- 几何部件 ----------
const SHELL_VERT = /* glsl */`
varying vec3 vN; varying vec3 vP; varying vec3 vO;
void main() { vO = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`
const SHELL_FRAG = /* glsl */`
uniform vec3 uColor; uniform float uOpacity; uniform float uGrid;
varying vec3 vN; varying vec3 vP; varying vec3 vO;
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
  float f = 1.0 - abs(dot(N, V));
  // 面上淡淡的经纬线：看得出这是一个球面
  float lat = asin(clamp(vO.y, -1.0, 1.0)), lon = atan(vO.z, vO.x);
  float gl = max(1.0 - smoothstep(0.0, 0.012, abs(fract(lat / 0.2618 + 0.5) - 0.5)), 1.0 - smoothstep(0.0, 0.012 / max(cos(lat), 0.2), abs(fract(lon / 0.2618 + 0.5) - 0.5)));
  float a = uOpacity * (0.18 + 0.82 * pow(f, 2.2)) + gl * uGrid * uOpacity * 0.9;
  gl_FragColor = vec4(uColor * (0.7 + 0.6 * f), clamp(a, 0.0, 1.0));
  #include <colorspace_fragment>
}`
/** 半透明的球壳：边缘亮、正对着看的地方淡；grid 是经纬线的明显程度 */
export function Shell({ r, color, opacity = 0.35, grid = 0.5, at }: { r: number; color: string; opacity?: number; grid?: number; at?: THREE.Vector3 }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG, uniforms: { uColor: { value: new THREE.Color() }, uOpacity: { value: 0 }, uGrid: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide }), [])
  mat.uniforms.uColor.value.set(color); mat.uniforms.uOpacity.value = opacity; mat.uniforms.uGrid.value = grid
  if (r <= 1e-4 || opacity <= 0.001) return null
  return <mesh position={at} scale={r} raycast={() => null} renderOrder={2}><sphereGeometry args={[1, 96, 64]} /><primitive object={mat} attach="material" /></mesh>
}

/** 空间里的一个圆：圆心 center、法向 normal、半径 r，画成一根亮的细管 */
export function Circle3({ center, normal, r, color, width = 0.1, opacity = 1, arc = Math.PI * 2 }: { center: THREE.Vector3; normal: THREE.Vector3; r: number; color: string; width?: number; opacity?: number; arc?: number }) {
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().normalize()), [normal.x, normal.y, normal.z])   // eslint-disable-line react-hooks/exhaustive-deps
  if (r <= 1e-4) return null
  return <mesh position={center} quaternion={q} raycast={() => null} renderOrder={5}><torusGeometry args={[r, width, 8, 160, arc]} /><meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} depthWrite={false} /></mesh>
}

/** 一个发光的点（大小按场景单位） */
export function Dot({ at, size, color = '#ffffff', opacity = 1, front = false }: { at: THREE.Vector3 | [number, number, number]; size: number; color?: string; opacity?: number; front?: boolean }) {
  return <sprite position={at as THREE.Vector3} scale={[size, size, 1]} renderOrder={front ? 20 : 6}><spriteMaterial map={getDot()} color={color} transparent opacity={opacity} depthWrite={false} depthTest={!front} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} /></sprite>
}

/** 两点之间的一条细线（可以是虚线） */
export function Seg({ a, b, color, opacity = 1, dash = 0, front = false }: { a: THREE.Vector3; b: THREE.Vector3; color: string; opacity?: number; dash?: number; front?: boolean }) {
  const geo = useMemo(() => new THREE.BufferGeometry().setFromPoints([a, b]), [a.x, a.y, a.z, b.x, b.y, b.z])   // eslint-disable-line react-hooks/exhaustive-deps
  const line = useMemo(() => new THREE.Line(geo), [geo])
  useMemo(() => { line.computeLineDistances() }, [line])
  return (
    <primitive object={line} renderOrder={front ? 19 : 6}>
      {dash ? <lineDashedMaterial color={color} dashSize={dash} gapSize={dash * 0.7} transparent opacity={opacity} toneMapped={false} depthTest={!front} /> : <lineBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} depthTest={!front} />}
    </primitive>
  )
}

/** 粗一点的线：两点之间的细圆杆，不受光照 */
export function Beam({ a, b, r, color, opacity = 1, front = false }: { a: THREE.Vector3; b: THREE.Vector3; r: number; color: string; opacity?: number; front?: boolean }) {
  const { pos, quat, len } = useMemo(() => {
    const d = b.clone().sub(a)
    return { pos: a.clone().add(b).multiplyScalar(0.5), len: d.length(), quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()) }
  }, [a.x, a.y, a.z, b.x, b.y, b.z])   // eslint-disable-line react-hooks/exhaustive-deps
  if (len < 1e-6) return null
  return <mesh position={pos} quaternion={quat} raycast={() => null} renderOrder={front ? 18 : 6}><cylinderGeometry args={[r, r, len, 10, 1, true]} /><meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} depthWrite={false} depthTest={!front} /></mesh>
}
