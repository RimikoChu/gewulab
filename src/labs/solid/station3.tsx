// 第 3 课的器材：热丝泡沫切割机和一块棱长 4 dm 的蓝色挤塑泡沫正方体。台面坐标按分米（x 向右，y 向上，z 朝镜头）。
// 正方体用数学坐标：A(0, 0, 0) 在前左下，x 向右、y 向后、z 向上；m2l 把它换成台面坐标。
// 切割机：钢台面（带刻度和靠山），后面一根立柱伸出摇臂，摇臂端头挂着 U 形弓架，弓上绷着一根电热丝；旁边调温箱和脚踏开关。
// 切的过程：弓架从停放处转到截面的方向，热丝贴着平面从上往下推过去；搬开时，法向量那一侧的一块抬起来挪到一边。
import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js'
import { Metal, bolts } from '@/lab-kit'
import { Tube } from './gear'
import { C, Dash, Dot, FadePlane, ParMark, Poly, Seg } from './marks'
import { makeFoam, makeRuler } from './mats'
import { add, cross, CUBE, dot, len, mul, sub, VERTS, type Plane, type V3 } from './physics'
import { DESK } from './spots'

const cl = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
/** 正方体的数学坐标 → 台面坐标（dm）。正方体底面中心放在台面中心 */
export const m2l = (p: V3): V3 => [p[0] - 3.5, p[2] + 0.02, 2 - p[1]]
/** 搬开的那一块切面朝上放到右前方：它的切面中心落在这里（数学坐标） */
const PUT: V3 = [7.4, 0.2, 0]
const norm = (v: V3) => mul(v, 1 / (len(v) || 1))

/** 平面里两个互相垂直的方向：w 尽量水平（热丝的方向），s 在平面里朝上（推的反方向） */
export function planeAxes(pl: Plane) {
  const n = norm(pl.n)
  let w = cross(n, [0, 0, 1]); if (len(w) < 1e-6) w = [1, 0, 0]
  w = norm(w)
  let s = cross(n, w); if (s[2] < 0) s = mul(s, -1)
  return { n, w, s }
}

/** 一块凸的泡沫：顶点集合 → 凸包；按每个面的朝向给贴图坐标 */
function Chunk({ pts }: { pts: V3[] }) {
  const foam = useMemo(() => { const t = makeFoam().clone(); t.repeat.set(0.25, 0.25); t.needsUpdate = true; return t }, [])
  const geo = useMemo(() => {
    const g = new ConvexGeometry(pts.map(p => new THREE.Vector3(...m2l(p))))
    const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2)
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i))
      const [a, b] = ax >= ay && ax >= az ? [p.getZ(i), p.getY(i)] : ay >= az ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)]
      uv[i * 2] = a; uv[i * 2 + 1] = b
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    return g
  }, [JSON.stringify(pts)])   // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial map={foam} color="#6fa6dc" roughness={0.92} /></mesh>
}

/** 切割机本身（不动的部分） */
function Machine() {
  const ruler = makeRuler(100)
  return <group>
    {/* 钢台面：带刻度，左边一道靠山 */}
    <RoundedBox args={[14, 0.3, 10]} radius={0.06} position={[0, -0.15, 0]} castShadow receiveShadow><Metal kind="steel" grain="brushed" rough={0.45} /></RoundedBox>
    <mesh position={[0, 0.005, 4.7]} rotation-x={-Math.PI / 2}><planeGeometry args={[13.6, 0.4]} /><meshStandardMaterial map={ruler} metalness={0.6} roughness={0.4} /></mesh>
    <RoundedBox args={[0.5, 1.0, 9]} radius={0.06} position={[-6.6, 0.5, 0]} castShadow><Metal kind="aluminum" grain="brushed" /></RoundedBox>
    {[-3, 0, 3].map(z => <mesh key={z} position={[-6.6, 1.01, z]}><cylinderGeometry args={[0.18, 0.18, 0.06, 6]} /><Metal kind="zinc" /></mesh>)}
    {/* 后面的立柱和摇臂座 */}
    <mesh position={[0, 0.1, -4.6]} castShadow><cylinderGeometry args={[1.1, 1.2, 0.2, 32]} /><Metal kind="iron" grain="cast" /></mesh>
    <mesh geometry={useMemo(() => bolts(6, 0.85, 0.22), [])} position={[0, 0.2, -4.6]}><Metal kind="zinc" /></mesh>
    <mesh position={[0, 5.0, -4.6]} castShadow><cylinderGeometry args={[0.35, 0.35, 10, 24]} /><Metal kind="steel" grain="turned" /></mesh>
    <mesh position={[0, 10.1, -4.6]} castShadow><cylinderGeometry args={[0.55, 0.55, 0.5, 24]} /><Metal kind="iron" grain="cast" /></mesh>
    {/* 调温箱和旋钮 */}
    <group position={[5.6, 0, -4.0]}>
      <RoundedBox args={[2.2, 1.6, 1.6]} radius={0.1} position={[0, 0.8, 0]} castShadow><meshStandardMaterial color="#d9dcdf" roughness={0.5} /></RoundedBox>
      <mesh position={[-0.4, 1.0, 0.82]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.32, 0.34, 0.25, 24]} /><meshStandardMaterial color="#1f2326" roughness={0.4} /></mesh>
      <mesh position={[0.6, 1.1, 0.81]}><planeGeometry args={[0.6, 0.3]} /><meshBasicMaterial color="#ff6a3c" toneMapped={false} /></mesh>
    </group>
  </group>
}

/**
 * 弓架：中心在 o，w 是热丝方向，s 是弓臂伸出去的方向（在切面里朝上）。热丝长 10 dm，发暗红色
 */
function Bow({ o, w, s, hot }: { o: V3; w: V3; s: V3; hot: boolean }) {
  const q = useMemo(() => {
    const W = new THREE.Vector3(...w), S = new THREE.Vector3(...s), N = W.clone().cross(S)
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(W, S, N))
  }, [w[0], w[1], w[2], s[0], s[1], s[2]])   // eslint-disable-line react-hooks/exhaustive-deps
  return <group position={o} quaternion={q}>
    {/* 两条弓臂和横梁：方铝管 */}
    {[-4.4, 4.4].map(x => <RoundedBox key={x} args={[0.24, 3.6, 0.24]} radius={0.05} position={[x, 1.75, 0]} castShadow><Metal kind="aluminum" grain="brushed" /></RoundedBox>)}
    <RoundedBox args={[9.1, 0.3, 0.28]} radius={0.06} position={[0, 3.55, 0]} castShadow><Metal kind="aluminum" grain="brushed" /></RoundedBox>
    <RoundedBox args={[1.0, 0.55, 0.6]} radius={0.08} position={[0, 3.7, 0]} castShadow><meshStandardMaterial color="#2b3036" roughness={0.5} /></RoundedBox>
    {/* 两端的弹簧夹 */}
    {[-4.4, 4.4].map(x => <mesh key={x} position={[x, 0.08, 0]}><cylinderGeometry args={[0.16, 0.16, 0.3, 16]} /><Metal kind="brass" grain="turned" /></mesh>)}
    {/* 电热丝 */}
    <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.03, 0.03, 8.8, 8]} /><meshBasicMaterial color={hot ? '#ff5a1f' : '#8a8f94'} toneMapped={!hot} /></mesh>
    {hot && <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.1, 0.1, 8.8, 8]} /><meshBasicMaterial color="#ff7a30" transparent opacity={0.3} depthWrite={false} toneMapped={false} /></mesh>}
  </group>
}

export interface CutState {
  /** 三个定面点（数学坐标）；没标就是空 */
  pts: V3[]
  pl: Plane | null
  /** 截面的顶点（数学坐标，按绕向）和每条边在哪个面 */
  sec: V3[]
  faces: string[]
  /** 标点以后交线亮起的进度（0–1）、切的进度、搬开的进度 */
  mark: number
  cut: number
  lift: number
  /** 第三种切法：显示延长线 */
  aux?: V3[] | null
  /** 正在被键盘挪动的那一个点 */
  sel?: number
}
export const CUT0: CutState = { pts: [], pl: null, sec: [], faces: [], mark: 0, cut: 0, lift: 0 }

const CUBE_V = Object.values(VERTS)
/**
 * 切开以后的两块：顶点少的那一块（一样多就取上面那一块）搬开，切面朝上放到右前方。
 * at(p, k)：搬开那一块上的点 p 在搬开进度 k 时的位置（数学坐标）
 */
export function split(pl: Plane, sec: V3[]) {
  if (sec.length < 3) return null
  const f = (p: V3) => dot(pl.n, p) - pl.d
  const plus = CUBE_V.filter(p => f(p) > 1e-6), minus = CUBE_V.filter(p => f(p) < -1e-6)
  const zAvg = (q: V3[]) => q.reduce((a, p) => a + p[2], 0) / Math.max(1, q.length)
  const movePlus = plus.length !== minus.length ? plus.length < minus.length : zAvg(plus) >= zAvg(minus)
  const mov = [...(movePlus ? plus : minus), ...sec], stay = [...(movePlus ? minus : plus), ...sec]
  // 切面朝上：把“从搬开的那块指向留下的那块”的方向转到 +z
  const nOut = norm(movePlus ? mul(pl.n, -1) : pl.n)
  const R = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...nOut), new THREE.Vector3(0, 0, 1))
  const c = mul(sec.reduce((a, b) => add(a, b), [0, 0, 0] as V3), 1 / sec.length)
  const rot = (p: V3, q: THREE.Quaternion): V3 => { const v = new THREE.Vector3(...sub(p, c)).applyQuaternion(q); return [v.x, v.y, v.z] }
  const lowest = Math.min(...mov.map(p => rot(p, R)[2]))
  const end: V3 = [PUT[0], PUT[1], -lowest + 0.01]
  const at = (p: V3, k: number): V3 => {
    const e = ease(k), q = new THREE.Quaternion().slerp(R, e)
    return add(add(add(c, mul(sub(end, c), e)), [0, 0, 3 * Math.sin(e * Math.PI)]), rot(p, q))
  }
  return { mov, stay, nOut, at }
}
const PAIR: Record<string, number> = { bottom: 1, top: 1, front: 2, back: 2, left: 3, right: 3 }

export function CutterSet({ s = CUT0 }: { s?: CutState }) {
  const pl = s.pl, ax = pl ? planeAxes(pl) : null
  const center: V3 = s.sec.length ? mul(s.sec.reduce((a, b) => add(a, b), [0, 0, 0] as V3), 1 / s.sec.length) : [2, 2, 2]
  const sides = useMemo(() => (pl ? split(pl, s.sec) : null), [pl?.n.join(), pl?.d, s.sec.length])   // eslint-disable-line react-hooks/exhaustive-deps
  const cutDone = s.cut >= 0.999
  const moved = (p: V3) => (sides ? sides.at(p, s.lift) : p)
  // 弓架：停在后上方，切的时候转到平面方向，从上往下推
  const park = { o: [-1.5, 6.4, -3.4] as V3, w: [1, 0, 0] as V3, s: [0, 1, 0] as V3 }
  let bow = park, hot = false
  if (ax && s.cut > 0 && s.cut < 0.999) {
    const toL = (v: V3): V3 => [v[0], v[2], -v[1]]
    const wl = toL(ax.w), sl = toL(ax.s), c = m2l(center)
    const k0 = ease(cl(s.cut / 0.3)), k1 = cl((s.cut - 0.3) / 0.65)
    const top = add(c, mul(sl, 4.4)), bot = add(c, mul(sl, -4.6))
    const at = k1 > 0 ? add(top, mul(sub(bot, top), k1)) : top
    const lerp = (a: V3, b: V3, t: number) => add(a, mul(sub(b, a), t))
    bow = { o: lerp(park.o, at, k0), w: norm(lerp(park.w, wl, k0)), s: norm(lerp(park.s, sl, k0)) }
    hot = s.cut > 0.25 && s.cut < 0.99
  }
  const nE = Math.floor(s.mark * s.sec.length + 1e-6)
  return <group position={DESK.three.o} rotation-y={DESK.three.f} scale={0.1}>
    <Machine />
    {/* 泡沫：没切完是一整块，切完是两块 */}
    {!cutDone || !sides ? <Chunk pts={CUBE_V} /> : <>
      <Chunk pts={sides.stay} />
      <Chunk pts={sides.mov.map(moved)} />
    </>}
    {/* 搬开以后：两块上都是琥珀色的断面；切面朝上的那一块上描边、画平行记号 */}
    {cutDone && s.lift > 0.02 && pl && sides && <group>
      <Poly pts={s.sec.map(p => m2l(add(p, mul(sides.nOut, -0.015))))} color={C.face} opacity={0.9} order={14} />
      <Poly pts={s.sec.map(p => m2l(add(moved(p), [0, 0, 0.015])))} color={C.face} opacity={0.95} order={14} />
      {s.lift > 0.98 && s.sec.map((p, i) => { const q = s.sec[(i + 1) % s.sec.length], g = PAIR[s.faces[i]], a = moved(p), b = moved(q), cm = moved(center); const out = norm(sub(mul(add(a, b), 0.5), cm)); return <group key={i}>
        <Seg a={m2l(add(a, [0, 0, 0.03]))} b={m2l(add(b, [0, 0, 0.03]))} r={0.05} color="#8a5200" />
        {s.sec.length > 3 && s.faces.filter(f => PAIR[f] === g).length === 2 && <ParMark a={m2l(add(a, [0, 0, 0.05]))} b={m2l(add(b, [0, 0, 0.05]))} side={[out[0], out[2], -out[1]]} s={0.4} r={0.04} color={C.line} n={g} />}
      </group> })}
    </group>}
    {/* 三个点、过它们的平面、一条条交线 */}
    {s.pts.map((p, i) => <Dot key={i} p={m2l(p)} r={s.sel === i ? 0.2 : 0.15} color={s.sel === i ? '#ffffff' : C.line} />)}
    {ax && s.mark > 0 && s.lift < 0.5 && <FadePlane o={m2l(center)} u={[ax.w[0], ax.w[2], -ax.w[1]]} v={[ax.s[0], ax.s[2], -ax.s[1]]} su={4.6} sv={4.6} opacity={0.3 * Math.min(1, s.mark * 3) * (1 - cl(s.cut * 2))} />}
    {s.lift < 0.5 && s.sec.slice(0, nE).map((p, i) => <Seg key={i} a={m2l(p)} b={m2l(s.sec[(i + 1) % s.sec.length])} r={0.07} color={C.line} />)}
    {s.mark > 0 && s.mark < 1 && s.lift < 0.5 && nE < s.sec.length && <FaceGlow face={s.faces[nE]} />}
    {s.aux && s.lift < 0.5 && <>
      <Dash a={m2l([2, 0, 0])} b={m2l(s.aux[0])} r={0.04} gap={0.3} />
      <Dash a={m2l([4, 2, 0])} b={m2l(s.aux[1])} r={0.04} gap={0.3} />
      <Dash a={m2l([0, 0, 0])} b={m2l(s.aux[0])} r={0.03} gap={0.3} />
      <Dash a={m2l([4, 4, 0])} b={m2l(s.aux[1])} r={0.03} gap={0.3} />
      <Dash a={m2l(s.aux[0])} b={m2l([0, 4, 4])} r={0.04} gap={0.3} />
      <Dash a={m2l(s.aux[1])} b={m2l([0, 4, 4])} r={0.04} gap={0.3} />
      {s.aux.map((p, i) => <Dot key={i} p={m2l(p)} r={0.12} color={C.aux} />)}
    </>}
    <Bow o={bow.o} w={bow.w} s={bow.s} hot={hot} />
    {/* 摇臂：从立柱顶上连到弓架的横梁 */}
    <Tube a={[0, 9.9, -4.6]} b={add(bow.o, mul(bow.s, 3.9))} s={0.32} color="#8f979e" />
  </group>
}

/** 交线所在的那个面淡淡亮一下 */
function FaceGlow({ face }: { face?: string }) {
  if (!face) return null
  const f = { bottom: ['A', 'B', 'C', 'D'], top: ['A1', 'B1', 'C1', 'D1'], front: ['A', 'B', 'B1', 'A1'], back: ['D', 'C', 'C1', 'D1'], left: ['A', 'D', 'D1', 'A1'], right: ['B', 'C', 'C1', 'B1'] }[face]
  if (!f) return null
  const c = mul(f.map(k => VERTS[k]).reduce((a, b) => add(a, b), [0, 0, 0] as V3), 1 / 4), grow = (p: V3) => add(c, mul(sub(p, c), 1.002))
  return <Poly pts={f.map(k => m2l(grow(VERTS[k])))} color={C.plane} opacity={0.22} top order={13} />
}
export { CUBE }
