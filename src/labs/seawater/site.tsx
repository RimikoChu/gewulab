// 厂区里除了工段设备以外的东西：海和海堤、纳潮闸、盐田（蒸发池、结晶池、盐堆、收盐机、苦卤池）、精制车间的厂房和背景里的大设备、
// 电解车间的外观、管廊和上面的总管、码头（晒海带的棚子、两张小实验台）、远处的厂房和山。单位 m。
import { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Painted, lathe, makeGrain, mergeParts, useRipple, type Part } from '@/lab-kit'
import { DTABLE, ELEC, GATE, KTABLE, RACK, SALT, SEA, SHED, TABLE, WHARF, WORK } from './layout'
import { cladTex, kelpTex, makeSign, mudTex, rep, saltTex, woodTex } from './mats'
import { box, cyl, pipeGeo, rng, type V3 } from './parts'
import { Tank } from './plant'

// ---------- 海、海堤 ----------
export function Sea() {
  const normal = useRipple([60, 60], 0.012)
  const wall = useMemo(() => {
    const P: Part[] = []
    // 海堤：一道斜坡的块石护面，堤顶一条路和一排矮墙
    P.push(box(SEA.x + 2.5, -2.2, (SALT.z0 + WHARF.z1) / 2 - 10, 5, 2.4, 260, '#8e8a80'))
    P.push(box(SEA.x + 4.6, 0.2, (SALT.z0 + WHARF.z1) / 2 - 10, 0.5, 0.8, 260, '#a9a59b'))
    // 纳潮闸：两座闸墩、一块闸门、上面的启闭机房
    for (const dz of [-2.4, 2.4]) P.push(box(GATE.x, -2.4, GATE.z + dz, 4.4, 5.6, 1.2, '#b3afa6'))
    P.push(box(GATE.x + 0.6, -1.6, GATE.z, 0.3, 2.8, 3.6, '#5d6a74'), box(GATE.x, 3.2, GATE.z, 4.8, 2.6, 6.2, '#d8d4c8'), box(GATE.x, 5.8, GATE.z, 5.2, 0.3, 6.6, '#7d878d'))
    for (let i = 0; i < 3; i++) P.push(box(GATE.x + 2.43, 3.8, GATE.z - 1.6 + i * 1.6, 0.06, 1.0, 1.0, '#33454f'))
    return mergeParts(P)
  }, [])
  const rocks = useMemo(() => {
    const r = rng(11), gs: THREE.BufferGeometry[] = []
    for (let i = 0; i < 260; i++) { const g = new THREE.IcosahedronGeometry(0.5 + r() * 0.7, 0); g.scale(1, 0.6, 1); g.rotateY(r() * 6); g.translate(SEA.x - 0.5 - r() * 3.5, -1.6 + r() * 0.8, SALT.z0 - 50 + i * 0.95 + r()); gs.push(g) }
    return mergeGeometries(gs)
  }, [])
  return <group>
    <mesh rotation-x={-Math.PI / 2} position={[SEA.x - 600, SEA.y, -40]} receiveShadow><planeGeometry args={[1200, 1600]} /><meshPhysicalMaterial color="#2f5f6e" roughness={0.12} metalness={0.1} normalMap={normal} normalScale={new THREE.Vector2(0.5, 0.5)} clearcoat={1} envMapIntensity={1.1} /></mesh>
    <mesh geometry={wall} castShadow receiveShadow><Painted rough={0.9} metal={0} /></mesh>
    <mesh geometry={rocks} castShadow receiveShadow><meshStandardMaterial color="#77736a" roughness={0.95} flatShading /></mesh>
  </group>
}

// ---------- 盐田 ----------
/** 每一格池子：第几列（自西向东）决定是蒸发池还是结晶池；水越往东越浓，颜色从青绿到淡粉白 */
function pondColor(col: number, cols: number) {
  const q = col / (cols - 1)
  return new THREE.Color('#4f8d95').lerp(new THREE.Color('#b9c9b9'), Math.min(1, q * 1.3)).lerp(new THREE.Color('#e6d8d4'), Math.max(0, (q - 0.6) * 2.2))
}
export function SaltField() {
  const S = SALT, cols = Math.floor((S.x1 - S.x0) / S.cw), rows = Math.floor((S.z1 - S.z0) / S.rw)
  const tex = useMemo(() => ({ mud: rep(mudTex(), 30, 30), salt: rep(saltTex(), 4, 4) }), [])
  const geo = useMemo(() => {
    const berm: THREE.BufferGeometry[] = [], rr = rng(31)
    // 土埂：一段段高低、宽窄不一，顶上略圆
    const add = (x0: number, x1: number, z0: number, z1: number) => {
      const h = S.berm * (0.65 + rr() * 0.7), g = new THREE.BoxGeometry(x1 - x0, h, z1 - z0, 4, 1, 4); g.translate((x0 + x1) / 2, h / 2, (z0 + z1) / 2)
      const p = g.attributes.position, uv = g.attributes.uv
      for (let i = 0; i < p.count; i++) { if (p.getY(i) > h / 2) p.setY(i, h * (0.88 + rr() * 0.2)); uv.setXY(i, (p.getX(i) + p.getZ(i)) / 8, p.getY(i) / 8) }
      g.computeVertexNormals(); berm.push(g)
    }
    for (let c = 0; c <= cols; c++) for (let r = 0; r < rows; r++) { const w = 0.22 + rr() * 0.22; add(S.x0 + c * S.cw - w, S.x0 + c * S.cw + w, S.z0 + r * S.rw - 0.2, S.z0 + (r + 1) * S.rw + 0.2) }
    for (let r = 0; r <= rows; r++) for (let c = 0; c < cols; c++) { const w = 0.22 + rr() * 0.22; add(S.x0 + c * S.cw - 0.2, S.x0 + (c + 1) * S.cw + 0.2, S.z0 + r * S.rw - w, S.z0 + r * S.rw + w) }
    // 池水：一格一块，顶点色按列变；结晶池（最东三列）底下一层深浅不匀的盐，有几格已经晒干收过、没有水
    const water: THREE.BufferGeometry[] = [], crust: THREE.BufferGeometry[] = []
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const cx = S.x0 + (c + 0.5) * S.cw, cz = S.z0 + (r + 0.5) * S.rw, cryst = c >= cols - 3, dry = cryst && rr() < 0.35
      if (!dry) {
        const g = new THREE.PlaneGeometry(S.cw - 0.6, S.rw - 0.6); g.rotateX(-Math.PI / 2); g.translate(cx, 0.1 + rr() * 0.04, cz)
        const col = pondColor(c, cols).offsetHSL((rr() - 0.5) * 0.03, (rr() - 0.5) * 0.08, (rr() - 0.5) * 0.07), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); water.push(g)
      }
      if (cryst) {
        const k = new THREE.PlaneGeometry(S.cw - 0.6, S.rw - 0.6, 10, 10); k.rotateX(-Math.PI / 2); k.translate(cx, 0.05, cz)
        const p = k.attributes.position, n = p.count, a = new Float32Array(n * 3), base = 0.78 + rr() * 0.2
        for (let i = 0; i < n; i++) { p.setY(i, 0.04 + rr() * 0.03); const v = Math.min(1, base * (0.88 + rr() * 0.18)); a[i * 3] = v; a[i * 3 + 1] = v * 0.99; a[i * 3 + 2] = v * 0.96 }
        k.setAttribute('color', new THREE.BufferAttribute(a, 3)); k.computeVertexNormals(); crust.push(k)
      }
    }
    return { berm: mergeGeometries(berm), water: mergeGeometries(water), crust: mergeGeometries(crust) }
  }, [S, cols, rows])
  // 盐坨：收上来的盐堆成长条的坨，顶上一道脊，两头收成坡，表面有被铲过的起伏
  const piles = useMemo(() => [{ p: [S.x1 + 7, 0, S.z0 + 40] as V3, L: 22, W: 8, H: 3.4, a: Math.PI / 2 + 0.04 }, { p: [S.x1 + 17, 0, S.z0 + 42] as V3, L: 18, W: 7, H: 2.9, a: Math.PI / 2 - 0.03 }, { p: [S.x1 + 7, 0, S.z0 + 62] as V3, L: 14, W: 6, H: 2.4, a: Math.PI / 2 + 0.08 }], [S])
  const pileGeo = useMemo(() => piles.map(({ L, W, H }, j) => {
    const g = new THREE.PlaneGeometry(L, W, 48, 18), p = g.attributes.position, r = rng(9 + j)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getY(i), u = Math.abs(x) / (L / 2), v = Math.abs(z) / (W / 2)
      const end = Math.max(0, 1 - Math.max(0, u - 0.7) / 0.3), side = Math.max(0, 1 - v)
      const y = H * Math.pow(side, 0.85) * Math.pow(end, 0.8) + (side > 0.05 && end > 0.05 ? 0.12 * Math.sin(x * 1.7 + z * 0.9) + 0.06 * Math.sin(x * 4.3 - z * 2.1) + (r() - 0.5) * 0.05 : 0)
      p.setXYZ(i, x, Math.max(0, y), z)
    }
    g.computeVertexNormals(); return g
  }), [piles])
  const water = useRipple([40, 40], 0.006)
  return <group>
    <mesh rotation-x={-Math.PI / 2} position={[(S.x0 + S.x1) / 2, 0.02, (S.z0 + S.z1) / 2]} receiveShadow><planeGeometry args={[S.x1 - S.x0 + 6, S.z1 - S.z0 + 6]} /><meshStandardMaterial map={tex.mud} color="#8c7d64" roughness={1} /></mesh>
    <mesh geometry={geo.berm} castShadow receiveShadow><meshStandardMaterial map={tex.mud} roughness={1} /></mesh>
    <mesh geometry={geo.crust} receiveShadow><meshStandardMaterial map={tex.salt} vertexColors roughness={0.9} /></mesh>
    <mesh geometry={geo.water} receiveShadow><meshPhysicalMaterial vertexColors roughness={0.08} normalMap={water} normalScale={new THREE.Vector2(0.25, 0.25)} transparent opacity={0.82} clearcoat={1} envMapIntensity={1.2} /></mesh>
    {/* 纳潮闸引进来的海水沿一条明渠往东，分进各格蒸发池 */}
    <mesh rotation-x={-Math.PI / 2} position={[(SEA.x + S.x1) / 2 + 2, 0.07, GATE.z]} receiveShadow><planeGeometry args={[S.x1 - SEA.x - 4, 2.6]} /><meshPhysicalMaterial color="#3f7480" roughness={0.1} normalMap={water} normalScale={new THREE.Vector2(0.3, 0.3)} clearcoat={1} /></mesh>
    {[-1.45, 1.45].map(dz => <mesh key={dz} position={[(SEA.x + S.x1) / 2 + 2, 0.12, GATE.z + dz]} castShadow receiveShadow><boxGeometry args={[S.x1 - SEA.x - 4, 0.3, 0.3]} /><meshStandardMaterial color="#a9a59b" roughness={0.9} /></mesh>)}
    {piles.map((p, i) => <mesh key={i} geometry={pileGeo[i]} position={p.p} rotation-y={p.a} castShadow receiveShadow><meshStandardMaterial map={tex.salt} color="#e9e6df" roughness={0.95} side={THREE.DoubleSide} /></mesh>)}
    <Harvester at={[S.x1 - 18, 0.12, S.z0 + 26]} />
    {/* 苦卤池：盐田尽头一格深一点的池子，卤水发黄褐 */}
    <mesh rotation-x={-Math.PI / 2} position={[S.x1 + 5, 0.1, S.z0 + 14]} receiveShadow><planeGeometry args={[8, 14]} /><meshPhysicalMaterial color="#8a7a52" roughness={0.1} clearcoat={1} normalMap={water} normalScale={new THREE.Vector2(0.2, 0.2)} /></mesh>
    {[[S.x1 + 1, S.z0 + 14, 0.6, 15], [S.x1 + 9, S.z0 + 14, 0.6, 15], [S.x1 + 5, S.z0 + 6.7, 8.6, 0.6], [S.x1 + 5, S.z0 + 21.3, 8.6, 0.6]].map(([x, z, w, d], i) => <mesh key={i} position={[x, 0.3, z]} castShadow receiveShadow><boxGeometry args={[w, 0.6, d]} /><meshStandardMaterial map={tex.mud} roughness={1} /></mesh>)}
  </group>
}
/** 收盐机：一台带履带的小车，前面一个铲斗，后面一截输送臂 */
function Harvester({ at }: { at: V3 }) {
  const g = useMemo(() => mergeParts([
    box(0, 0, -0.9, 4.2, 0.7, 0.6, '#2b2d30'), box(0, 0, 0.9, 4.2, 0.7, 0.6, '#2b2d30'),
    box(0, 0.7, 0, 3.6, 0.9, 2.2, '#d9a51c'), box(-0.6, 1.6, 0, 1.6, 1.4, 1.8, '#d9a51c'), box(-0.6, 1.8, 0.91, 1.3, 0.9, 0.05, '#33454f'),
    box(2.4, 0.2, 0, 0.9, 0.7, 2.4, '#6f777c'), box(-2.6, 1.2, 0, 2.2, 0.3, 0.7, '#6f777c', [0, 0, 0.45]),
  ]), [])
  return <mesh geometry={g} position={at} rotation-y={0.3} castShadow receiveShadow><Painted rough={0.55} metal={0.25} /></mesh>
}

// ---------- 门式钢架厂房 ----------
/** 一座钢结构厂房：门式钢架、檩条、压型钢板的后墙、山墙和屋面；朝镜头的一面敞开（剖开） */
export function Shed({ x0, x1, z0, z1, eave, ridge, color = [200, 204, 204], open = true }: { x0: number; x1: number; z0: number; z1: number; eave: number; ridge: number; color?: [number, number, number]; open?: boolean }) {
  const STEEL = '#64717c'
  const g = useMemo(() => {
    const P: Part[] = [], run = (z1 - z0) / 2, rise = ridge - eave, len = Math.hypot(run, rise), a = Math.atan2(rise, run), nb = Math.max(2, Math.round((x1 - x0) / 6))
    for (let i = 0; i <= nb; i++) {
      const x = x0 + (x1 - x0) * i / nb
      for (const z of [z0 + 0.25, z1 - 0.25]) P.push(box(x, 0, z, 0.3, eave, 0.45, STEEL), box(x, 0, z, 0.7, 0.2, 0.8, '#7a7f84'))
      for (const s of [-1, 1]) P.push({ p: [x, (eave + ridge) / 2 - 0.25, (z0 + z1) / 2 + s * run / 2], s: [0.28, 0.5, len], c: STEEL, r: [s * a, 0, 0] })
    }
    for (let k = 0; k <= 4; k++) for (const s of [-1, 1]) { const q = k / 4; P.push(box((x0 + x1) / 2, eave + rise * q - 0.55, (z0 + z1) / 2 + s * run * (1 - q), x1 - x0, 0.18, 0.12, '#7c8992')) }
    for (let y = 2.2; y < eave; y += 2.4) P.push(box((x0 + x1) / 2, y, z0 + 0.5, x1 - x0, 0.14, 0.1, '#7c8992'))
    return { frame: mergeParts(P), run, rise, len, a }
  }, [x0, x1, z0, z1, eave, ridge])
  const clad = useMemo(() => {
    const t = cladTex().clone(); t.repeat.set((x1 - x0) / 4, eave / 4); t.needsUpdate = true
    const r2 = cladTex().clone(); r2.repeat.set((x1 - x0) / 4, g.len / 4); r2.needsUpdate = true
    const e2 = cladTex().clone(); e2.repeat.set((z1 - z0) / 4, ridge / 4); e2.needsUpdate = true
    return { back: t, roof: r2, end: e2 }
  }, [x0, x1, z0, z1, eave, ridge, g.len])
  const ends = useMemo(() => {
    const sh = new THREE.Shape([new THREE.Vector2(z0, 0), new THREE.Vector2(z1, 0), new THREE.Vector2(z1, eave), new THREE.Vector2((z0 + z1) / 2, ridge), new THREE.Vector2(z0, eave)])
    return [x0, x1].map(x => { const gg = new THREE.ShapeGeometry(sh); gg.rotateY(-Math.PI / 2); gg.translate(x, 0, 0); const uv = gg.attributes.uv, p = gg.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getZ(i) - z0) / (z1 - z0), p.getY(i) / ridge); return gg })
  }, [x0, x1, z0, z1, eave, ridge])
  const tint = new THREE.Color(`rgb(${color[0]},${color[1]},${color[2]})`)
  return <group>
    <mesh geometry={g.frame} castShadow receiveShadow><Painted rough={0.55} metal={0.35} /></mesh>
    <mesh position={[(x0 + x1) / 2, eave / 2, z0]} receiveShadow castShadow><planeGeometry args={[x1 - x0, eave]} /><meshStandardMaterial map={clad.back} color={tint} roughness={0.6} metalness={0.3} side={THREE.DoubleSide} /></mesh>
    {ends.map((e, i) => <mesh key={i} geometry={e} castShadow receiveShadow><meshStandardMaterial map={clad.end} color={tint} roughness={0.6} metalness={0.3} side={THREE.DoubleSide} /></mesh>)}
    {[-1, 1].map(s => <mesh key={s} position={[(x0 + x1) / 2, (eave + ridge) / 2 + 0.05, (z0 + z1) / 2 + s * g.run / 2]} rotation={[-Math.PI / 2 + s * g.a, 0, 0]} castShadow receiveShadow><planeGeometry args={[x1 - x0 + 0.6, g.len + 0.4]} /><meshStandardMaterial map={clad.roof} color="#9aa3a8" roughness={0.6} metalness={0.3} side={THREE.DoubleSide} /></mesh>)}
    {!open && <mesh position={[(x0 + x1) / 2, eave / 2, z1]} castShadow receiveShadow><planeGeometry args={[x1 - x0, eave]} /><meshStandardMaterial map={clad.back} color={tint} roughness={0.6} metalness={0.3} side={THREE.DoubleSide} /></mesh>}
    {/* 后墙高处一条窗带 */}
    <mesh position={[(x0 + x1) / 2, eave - 1.6, z0 + 0.03]}><planeGeometry args={[x1 - x0 - 2, 1.4]} /><meshStandardMaterial color="#3a4a55" roughness={0.15} metalness={0.4} /></mesh>
  </group>
}

// ---------- 精制车间 ----------
/** 精制车间：厂房，里面背景是两只大精制罐和一台板框压滤机，墙上一块牌子；操作台在 TABLE（由第 1 课画） */
export function Workshop() {
  const W = WORK
  const sign = useMemo(() => makeSign(['精制车间'], '#2b5f86', '#ffffff', 768, 128), [])
  const press = useMemo(() => {
    const P: Part[] = []
    P.push(box(-88, 0, -14.6, 0.5, 2.2, 1.6, '#4b5560'), box(-80.5, 0, -14.6, 0.5, 2.2, 1.6, '#4b5560'), box(-84.25, 2.0, -15.2, 7.6, 0.2, 0.2, '#6f777c'), box(-84.25, 2.0, -14.0, 7.6, 0.2, 0.2, '#6f777c'))
    for (let i = 0; i < 26; i++) P.push(box(-87.4 + i * 0.26, 0.5, -14.6, 0.2, 1.5, 1.3, i % 2 ? '#c9c4b4' : '#bdb7a5'))
    P.push(box(-89.2, 0, -14.6, 1.6, 1.3, 1.2, '#3e6b8c'), box(-84.25, 0, -13.4, 7.6, 0.5, 0.6, '#8d9298'))
    return mergeParts(P)
  }, [])
  return <group>
    <Shed x0={W.x0} x1={W.x1} z0={W.z0} z1={W.z1} eave={W.eave} ridge={W.ridge} />
    <mesh rotation-x={-Math.PI / 2} position={[(W.x0 + W.x1) / 2, 0.03, (W.z0 + W.z1) / 2]} receiveShadow><planeGeometry args={[W.x1 - W.x0, W.z1 - W.z0]} /><meshStandardMaterial color="#8fa39a" roughness={0.6} /></mesh>
    {[-4.2, 2.6].map(z => <mesh key={z} rotation-x={-Math.PI / 2} position={[(W.x0 + W.x1) / 2, 0.04, z]}><planeGeometry args={[W.x1 - W.x0 - 1, 0.14]} /><meshStandardMaterial color="#e3b21c" roughness={0.7} /></mesh>)}
    <Tank at={[-97, 0, -12]} r={2.0} h={5.4} color="#d5d8d4" />
    <Tank at={[-92, 0, -13]} r={1.6} h={4.6} color="#d5d8d4" />
    <mesh geometry={press} castShadow receiveShadow><Painted rough={0.6} metal={0.25} /></mesh>
    <mesh position={[(W.x0 + W.x1) / 2, W.eave - 3.4, W.z0 + 0.05]}><planeGeometry args={[6, 1]} /><meshStandardMaterial map={sign} roughness={0.6} /></mesh>
    <OpTable />
  </group>
}

/** 操作台：不锈钢台面（四边折边）、方管的腿、下面一层搁板，台后一道挡板和一排插座 */
function OpTable() {
  const T = TABLE
  const legs = useMemo(() => mergeParts([
    ...[-1, 1].flatMap(sx => [-1, 1].map(sz => box(T.x + sx * (T.w / 2 - 0.05), 0, T.z + sz * (T.d / 2 - 0.05), 0.04, T.top - 0.03, 0.04, '#b9bec2'))),
    box(T.x, 0.16, T.z, T.w - 0.06, 0.025, T.d - 0.06, '#aeb3b6'),
    box(T.x, T.top, T.z - T.d / 2 + 0.01, T.w, 0.12, 0.02, '#c4c8cb'),
  ]), [T])
  return <group>
    <mesh geometry={legs} castShadow receiveShadow><Painted rough={0.35} metal={0.7} /></mesh>
    <mesh position={[T.x, T.top - 0.015, T.z]} castShadow receiveShadow><boxGeometry args={[T.w, 0.03, T.d]} /><meshStandardMaterial color="#c3c8cb" metalness={0.55} roughness={0.42} envMapIntensity={0.8} roughnessMap={makeGrain('brushed', [3, 2])} /></mesh>
  </group>
}

// ---------- 电解车间、管廊 ----------
/** 电解车间：只看外观。一座长厂房，侧面一排高窗，屋顶一道采光天窗；车间外一组整流变压器 */
export function ElecHall() {
  const E = ELEC
  const sign = useMemo(() => makeSign(['电解车间', '2NaCl + 2H₂O = 2NaOH + H₂↑ + Cl₂↑（电解）'], '#2b5f86', '#ffffff', 1024, 200), [])
  const g = useMemo(() => {
    const P: Part[] = []
    for (let i = 0; i < 9; i++) P.push(box(E.x0 + 2.4 + i * 4.2, 4.0, E.z1 + 0.02, 2.4, 4.6, 0.06, '#33454f'))
    for (let i = 0; i < 3; i++) P.push(box(E.x0 + 6 + i * 6, 0, E.z1 + 3.2, 3.2, 3.0, 2.2, '#6f7a74'), box(E.x0 + 6 + i * 6, 3.0, E.z1 + 3.2, 0.3, 1.0, 0.3, '#c9b9a0'))
    P.push(box(E.x1 - 3, 0, E.z1 + 0.05, 4, 4.6, 0.1, '#7d878d'))
    return mergeParts(P)
  }, [E])
  return <group>
    <Shed x0={E.x0} x1={E.x1} z0={E.z0} z1={E.z1} eave={E.h} ridge={E.h + 2} open={false} color={[214, 214, 206]} />
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.5} metal={0.2} /></mesh>
    <mesh position={[(E.x0 + E.x1) / 2, E.h - 1.6, E.z1 + 0.06]}><planeGeometry args={[14, 2.7]} /><meshStandardMaterial map={sign} roughness={0.6} /></mesh>
  </group>
}
/** 管廊：钢柱、两层横梁，上面是氯气（黄绿漆）、氢气（浅蓝漆）总管和几根公用工程的管子 */
const RACK_PIPES: { y: number; dz: number; r: number; c: string }[] = [
  { y: RACK.y[0], dz: -0.9, r: 0.32, c: '#b9b06a' }, { y: RACK.y[0], dz: 0.1, r: 0.22, c: '#6f98bd' }, { y: RACK.y[0], dz: 0.9, r: 0.14, c: '#d5d8da' },
  { y: RACK.y[1], dz: -0.8, r: 0.18, c: '#d5d8da' }, { y: RACK.y[1], dz: 0.6, r: 0.24, c: '#b9b06a' },
]
export function PipeRack() {
  const R = RACK
  const g = useMemo(() => {
    const P: Part[] = []
    for (let x = R.x0; x <= R.x1; x += 8) {
      for (const dz of [-1.4, 1.4]) P.push(box(x, 0, R.z + dz, 0.3, R.y[1] + 0.2, 0.3, '#7c8388'), box(x, 0, R.z + dz, 0.8, 0.25, 0.8, '#a9a59c'))
      for (const y of R.y) P.push(box(x, y - 0.3, R.z, 0.24, 0.3, 3.2, '#7c8388'))
    }
    for (const y of R.y) for (const dz of [-1.4, 1.4]) P.push(box((R.x0 + R.x1) / 2, y - 0.3, R.z + dz, R.x1 - R.x0, 0.26, 0.16, '#7c8388'))
    const pipes = new Map<string, THREE.BufferGeometry[]>()
    for (const p of RACK_PIPES) { const c = new THREE.CylinderGeometry(p.r, p.r, R.x1 - R.x0, 16); c.rotateZ(Math.PI / 2); c.translate((R.x0 + R.x1) / 2, p.y + p.r, R.z + p.dz); pipes.set(p.c, [...(pipes.get(p.c) ?? []), c]) }
    // 两根总管从电解车间屋顶下来接上管廊
    const drop = [pipeGeo([[ELEC.x1 - 6, ELEC.h - 1, ELEC.z1], [ELEC.x1 - 6, ELEC.h - 1, ELEC.z1 + 1.2], [ELEC.x1 - 6, R.y[0] + 0.32, ELEC.z1 + 1.2], [ELEC.x1 - 6, R.y[0] + 0.32, R.z - 0.9]], 0.32), pipeGeo([[ELEC.x1 - 9, ELEC.h - 1, ELEC.z1], [ELEC.x1 - 9, ELEC.h - 1, ELEC.z1 + 1.0], [ELEC.x1 - 9, R.y[0] + 0.22, ELEC.z1 + 1.0], [ELEC.x1 - 9, R.y[0] + 0.22, R.z + 0.1]], 0.22)]
    return { frame: mergeParts(P), pipes: [...pipes.entries()].map(([c, gs]) => [c, mergeGeometries(gs)] as const), drop }
  }, [R])
  return <group>
    <mesh geometry={g.frame} castShadow receiveShadow><Painted rough={0.6} metal={0.3} /></mesh>
    {g.pipes.map(([c, gg]) => <mesh key={c} geometry={gg} castShadow receiveShadow><meshStandardMaterial color={c} roughness={0.45} metalness={0.35} /></mesh>)}
    <mesh geometry={g.drop[0]} castShadow><meshStandardMaterial color="#b9b06a" roughness={0.45} metalness={0.35} /></mesh>
    <mesh geometry={g.drop[1]} castShadow><meshStandardMaterial color="#6f98bd" roughness={0.45} metalness={0.35} /></mesh>
  </group>
}

// ---------- 码头 ----------
/** 木码头：一片木板铺的平台架在木桩上；晒海带的棚子（木架子、几道绳上挂着海带）；两张小实验台（桌面由拓展课的器材用） */
export function Wharf() {
  const W = WHARF
  const tex = useMemo(() => ({ wood: rep(woodTex(), (W.x1 - W.x0) / 2, (W.z1 - W.z0) / 2), kelp: rep(kelpTex(), 1, 3) }), [W])
  const g = useMemo(() => {
    const P: Part[] = []
    for (let x = W.x0 + 1; x < W.x1; x += 3.4) for (let z = W.z0 + 1; z < W.z1; z += 3.2) P.push(cyl(x, SEA.y - 3, z, 0.18, 3 - SEA.y - 0.13, '#4a3c2e'))
    // 棚子：四根立柱、顶上两道梁、几根横的晾绳
    const S = SHED
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push(box(S.x + sx * S.w / 2, 0, S.z + sz * S.d / 2, 0.16, S.h, 0.16, '#7a5c3e'))
    for (const sz of [-1, 1]) P.push(box(S.x, S.h, S.z + sz * S.d / 2, S.w + 0.4, 0.16, 0.16, '#7a5c3e'))
    for (let i = 0; i < 4; i++) P.push(box(S.x, S.h - 0.9 - (i % 2) * 0.1, S.z - S.d / 2 + 1 + i * 1.3, S.w, 0.03, 0.03, '#c9c2a8'))
    // 两张小实验台：木框、台面
    for (const T of [KTABLE, DTABLE]) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push(box(T.x + sx * 0.75, 0, T.z + sz * 0.33, 0.06, T.top - 0.04, 0.06, '#6d5a46')); P.push(box(T.x, T.top - 0.04, T.z, 1.7, 0.04, 0.8, '#8a6c4e')) }
    // 码头边的系缆桩
    for (let x = W.x0 + 3; x < W.x1 - 2; x += 7) P.push(cyl(x, 0, W.z1 - 0.4, 0.18, 0.5, '#2b2d30'))
    return mergeParts(P)
  }, [W])
  const kelp = useMemo(() => {
    const r = rng(41), gs: THREE.BufferGeometry[] = []
    for (let i = 0; i < 4; i++) for (let j = 0; j < 10; j++) {
      const len = 1.2 + r() * 0.8, w = 0.22 + r() * 0.1, g = new THREE.PlaneGeometry(w, len, 1, 8), p = g.attributes.position
      for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setZ(k, Math.sin(y * 5 + j) * 0.05 + (p.getX(k) > 0 ? 0.02 : -0.02) * Math.sin(y * 13)); p.setX(k, p.getX(k) * (1 - Math.abs(y / len) * 0.4)) }
      g.translate(0, -len / 2, 0); g.rotateY(r() * 0.4); g.translate(SHED.x - SHED.w / 2 + 0.6 + j * 0.85, SHED.h - 0.9 - (i % 2) * 0.1, SHED.z - SHED.d / 2 + 1 + i * 1.3); g.computeVertexNormals(); gs.push(g)
    }
    return mergeGeometries(gs)
  }, [])
  return <group>
    <mesh position={[(W.x0 + W.x1) / 2, -0.06, (W.z0 + W.z1) / 2]} receiveShadow castShadow><boxGeometry args={[W.x1 - W.x0, 0.12, W.z1 - W.z0]} /><meshStandardMaterial map={tex.wood} roughness={0.9} /></mesh>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.85} metal={0} /></mesh>
    <mesh geometry={kelp} castShadow><meshStandardMaterial map={tex.kelp} color="#6b6436" roughness={0.75} side={THREE.DoubleSide} /></mesh>
    {/* 地上晾着的一席海带 */}
    <mesh rotation-x={-Math.PI / 2} position={[SHED.x + 0.5, 0.02, SHED.z + 0.2]} receiveShadow><planeGeometry args={[4, 2.4]} /><meshStandardMaterial map={tex.kelp} color="#5e5a30" roughness={0.8} /></mesh>
  </group>
}

// ---------- 远景 ----------
/** 远处：厂区后排的几座钢结构厂房、一座水塔、三只储罐。让厂区有纵深，但不进各课的画面 */
export function Distant() {
  const geo = useMemo(() => {
    const P: Part[] = []
    for (let x = -60; x <= 190; x += 22) P.push(cyl(x, 0, -21, 0.09, 9, '#9aa0a4'), box(x, 9, -20.5, 0.3, 0.14, 1.0, '#5b6064'))
    P.push(cyl(-5, 0, -60, 0.5, 22, '#9aa0a4'), cyl(-5, 22, -60, 4, 5, '#c9ccc8'), cyl(-5, 27, -60, 4.3, 0.4, '#8f948f'))
    return mergeParts(P)
  }, [])
  const tanks = useMemo(() => [[20, -62], [32, -64], [44, -61]] as const, [])
  const halls = useMemo(() => [[-70, -30, -96, -70, 12], [60, 104, -110, -82, 14], [118, 176, -120, -92, 12], [196, 236, -80, -50, 10]] as const, [])
  return <group>
    <mesh geometry={geo} castShadow receiveShadow><Painted rough={0.85} metal={0.1} /></mesh>
    {tanks.map(([x, z]) => <Tank key={x} at={[x, 0, z]} r={5} h={9} color="#dedbd2" />)}
    {halls.map(([x0, x1, z0, z1, h], i) => <Shed key={i} x0={x0} x1={x1} z0={z0} z1={z1} eave={h} ridge={h + 2.2} open={false} color={i % 2 ? [190, 198, 204] : [214, 212, 204]} />)}
  </group>
}
