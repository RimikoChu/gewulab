// 换地点时的另一处环境（同一件器材、同一个机位，周围整个换掉）：
// roof：东部城市一栋楼的屋顶（女儿墙、空调外机、水箱、楼梯间），四周一片高低不齐的楼，天色发白有霾；
// sea：海边的滩涂，远处是海和几台海上风机；
// plain：下游平原上的一条宽河，一道低矮的拦河闸（一排弧形闸门、闸墩、旁边的小厂房）。
import { useMemo } from 'react'
import * as THREE from 'three'
import { Painted, mergeParts, useConcrete, useRipple, type Part } from '@/lab-kit'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { BENCH, DAM, NEAR_T, PH, RIDGE_Z, groundY } from './layout'
import { box, cyl, rng } from './kit'
import { asphaltTex, facadeTex, gravelTex, rep, roofTex } from './mats'
import { Turbine } from './wind'

export type Env = 'base' | 'roof' | 'sea' | 'plain'

/** 一层半透明的霾：罩在机位四周，天色发白 */
function Haze({ at, r, color, opacity }: { at: [number, number, number]; r: number; color: string; opacity: number }) {
  return <mesh position={at}><sphereGeometry args={[r, 32, 16]} /><meshBasicMaterial color={color} transparent opacity={opacity} side={THREE.BackSide} depthWrite={false} fog={false} /></mesh>
}

function Roof() {
  const { x, z } = BENCH, G = -46
  const deck = useMemo(() => rep(roofTex(), 6, 5), [])
  const parts = useMemo(() => {
    const P: Part[] = [], W = 34, D = 26, cx = x + 3, cz = z - 6
    P.push(box(cx, G, cz, W, -G - 0.02, D, '#cbc7bd'))
    for (const [px, pz, w, d] of [[cx, cz + D / 2, W, 0.3], [cx, cz - D / 2, W, 0.3], [cx + W / 2, cz, 0.3, D], [cx - W / 2, cz, 0.3, D]] as const) P.push(box(px, 0, pz, w, 1.1, d, '#bdb9af'), box(px, 1.1, pz, w + 0.1, 0.08, d + 0.1, '#a9a59b'))
    P.push(box(cx - 11, 0, cz - 6, 5, 3.2, 4, '#d8d5cc'), box(cx - 11, 3.2, cz - 6, 5.4, 0.25, 4.4, '#b4b0a6'))            // 楼梯间
    for (let k = 0; k < 4; k++) P.push(box(cx + 6 + k * 2.2, 0, cz - 9, 1.6, 1.3, 0.9, '#e4e6e6'), box(cx + 6 + k * 2.2, 0.1, cz - 8.5, 1.2, 0.9, 0.05, '#8a9094'))   // 空调外机
    P.push(cyl(cx + 12, 0, cz + 6, 1.6, 0.4, '#8d8a82'), cyl(cx + 12, 0.4, cz + 6, 1.5, 3.2, '#d2d4d2'))                   // 水箱
    for (let k = 0; k < 5; k++) P.push(box(cx - 4 + k * 2.4, 0, cz - 10, 2.2, 0.5, 1.2, '#3f4a5c'))                       // 邻家屋顶上的一排小组件
    return mergeParts(P)
  }, [x, z])
  const city = useMemo(() => {
    const r = rng(41), gs: THREE.BufferGeometry[] = []
    for (let i = 0; i < 140; i++) {
      const a = r() * Math.PI * 2, d = 55 + r() * 700, bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d - 40
      const w = 18 + r() * 26, dd = 16 + r() * 24, h = 20 + r() * (d < 200 ? 40 : 120)
      const g = new THREE.BoxGeometry(w, h, dd), uv = g.attributes.uv
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w / 40, uv.getY(k) * h / 80)
      g.translate(bx, G + h / 2, bz); gs.push(g)
    }
    return mergeGeometries(gs)
  }, [x, z])
  const facade = useMemo(() => rep(facadeTex(9, 0.4, false), 1, 1), [])
  const street = useMemo(() => rep(asphaltTex(), 400, 400), [])
  return <group>
    <mesh rotation-x={-Math.PI / 2} position={[x, 0.01, z - 6]} receiveShadow><planeGeometry args={[33.6, 25.6]} /><meshStandardMaterial map={deck} roughness={0.92} /></mesh>
    <mesh geometry={parts} castShadow receiveShadow><Painted rough={0.75} metal={0.1} /></mesh>
    <mesh geometry={city} receiveShadow><meshStandardMaterial map={facade} roughness={0.6} metalness={0.2} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[x, G, z]} receiveShadow><planeGeometry args={[6000, 6000]} /><meshStandardMaterial map={street} color="#8c8c88" roughness={0.95} /></mesh>
    <Haze at={[x, 0, z]} r={420} color="#e4e2da" opacity={0.5} />
  </group>
}

function Sea() {
  const y = groundY(NEAR_T, RIDGE_Z), normal = useRipple([120, 120], 0.012)
  const flat = useMemo(() => rep(gravelTex(), 60, 60), [])
  const far = useMemo(() => { const r = rng(3); return Array.from({ length: 6 }, (_, i) => ({ x: NEAR_T + 420 + i * 260 + r() * 80, z: RIDGE_Z - 500 - r() * 600 })) }, [])
  return <group>
    {/* 滩涂：湿的泥沙，围着风机一大片，往北接海 */}
    <mesh rotation-x={-Math.PI / 2} position={[NEAR_T, y - 0.3, RIDGE_Z + 120]} receiveShadow><planeGeometry args={[1600, 600]} /><meshStandardMaterial map={flat} color="#9a917c" roughness={0.75} metalness={0.05} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[NEAR_T, y - 0.8, RIDGE_Z]} receiveShadow><planeGeometry args={[14000, 14000]} /><meshPhysicalMaterial color="#456f7a" normalMap={normal} normalScale={new THREE.Vector2(0.5, 0.5)} roughness={0.1} metalness={0.05} transparent opacity={0.94} /></mesh>
    {far.map((p, i) => <group key={i} position={[0, y - groundY(p.x, p.z), 0]}><Turbine x={p.x} z={p.z} spin={1.0} phase={i} /></group>)}
    <Haze at={[NEAR_T, y, RIDGE_Z]} r={1600} color="#dfe6ea" opacity={0.35} />
  </group>
}

function Plain() {
  const yD = DAM.down, yU = DAM.down + 10, G = yU + 3
  const normal = useRipple([10, 90], 0.012)
  const [cd, cn] = useConcrete(4, 2)
  const grass = useMemo(() => rep(gravelTex(), 300, 300), [])
  const weir = useMemo(() => {
    const P: Part[] = [], z = PH.z0 - 6, x0 = DAM.x - 170, x1 = DAM.x + 170
    // 闸墩和弧形闸门：一排，从西岸到厂房
    for (let x = x0; x < PH.x0 - 6; x += 16) { P.push(box(x, yD - 8, z, 3.2, G - yD + 12, 22, '#cdc9be')); if (x + 16 < PH.x0 - 6) P.push(box(x + 8, yU - 6, z - 5, 12.8, 8, 0.6, '#5f7381'), box(x + 8, G + 4, z, 13, 1.2, 4, '#bcb8ad')) }
    P.push(box((x0 + x1) / 2, G + 4, z + 4, x1 - x0, 1, 8, '#bcb8ad'))                                 // 闸顶的交通桥
    // 河床底板和消力池
    P.push(box((x0 + x1) / 2, yD - 9, z + 20, x1 - x0, 1, 40, '#a9a59a'))
    // 小厂房：同样三台机，只露外形
    P.push(box((PH.x0 + PH.x1) / 2, yD - 8, (PH.z0 + PH.z1) / 2 - 4, PH.x1 - PH.x0, G - yD + 14, PH.z1 - PH.z0 + 8, '#dad7cf'))
    for (let i = 0; i < 3; i++) P.push(box(PH.units[i], yD - 6, PH.z1 + 4.05, 10, 6, 0.4, '#2e3a44'), box(PH.units[i], G + 2, PH.z1 + 4.05, 12, 5, 0.3, '#56718a'))     // 三个尾水出口、厂房的窗
    for (const k of [-1, 1]) P.push(box((PH.x0 + PH.x1) / 2 + k * 30, G + 14, PH.z0 - 4, 1.2, 12, 1.2, '#d18a2a'))
    P.push(box((PH.x0 + PH.x1) / 2, G + 26, PH.z0 - 4, 64, 1.6, 2, '#d18a2a'))
    P.push(box(x1 - 4, yD - 8, z, 6, G - yD + 12, 30, '#cdc9be'))
    return mergeParts(P)
  }, [yD, yU, G])
  return <group>
    {/* 平原：两岸是平坦的农田和堤，河很宽、很平 */}
    <mesh rotation-x={-Math.PI / 2} position={[DAM.x - 520, G, PH.z0]} receiveShadow><planeGeometry args={[700, 6000]} /><meshStandardMaterial map={grass} color="#a3ab78" roughness={0.95} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[DAM.x + 520, G, PH.z0]} receiveShadow><planeGeometry args={[700, 6000]} /><meshStandardMaterial map={grass} color="#a3ab78" roughness={0.95} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[DAM.x, yU, PH.z0 - 1530]}><planeGeometry args={[340, 3000]} /><meshPhysicalMaterial color="#4d6f6a" normalMap={normal} normalScale={new THREE.Vector2(0.25, 0.25)} roughness={0.12} transparent opacity={0.94} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[DAM.x, yD, PH.z0 + 1500]}><planeGeometry args={[340, 3000]} /><meshPhysicalMaterial color="#4f6f66" normalMap={normal} normalScale={new THREE.Vector2(0.25, 0.25)} roughness={0.12} transparent opacity={0.94} /></mesh>
    {/* 两岸的堤坡 */}
    {[-1, 1].map(s => <mesh key={s} position={[DAM.x + s * 176, (yD + G) / 2 - 4, PH.z0]} rotation-z={s * 0.9}><boxGeometry args={[22, 2, 6000]} /><meshStandardMaterial color="#9c9a7e" roughness={1} /></mesh>)}
    <mesh geometry={weir} castShadow receiveShadow><meshStandardMaterial map={cd} normalMap={cn} vertexColors roughness={0.85} /></mesh>
    <Haze at={[DAM.x, yD, PH.z0]} r={2200} color="#dde3e2" opacity={0.25} />
  </group>
}

export function AltWorld({ env }: { env: Env }) {
  return env === 'roof' ? <Roof /> : env === 'sea' ? <Sea /> : env === 'plain' ? <Plain /> : null
}
