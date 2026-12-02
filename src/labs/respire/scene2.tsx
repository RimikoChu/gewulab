// 酶和细胞呼吸 · 第 2 课的器材：化验室中格。60 ℃ 恒温水浴锅、试管架上两支试管（1 号淀粉溶液、2 号蔗糖溶液）、淀粉酶溶液和斐林试剂的滴瓶；
// 水浴锅上方悬着一只放大的淀粉酶模型（由许多小球拼成），凹进去的活性部位只和淀粉链的一段合得上，蔗糖靠过来又被弹开。
import { useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Contact, DropBottle, TestTube, TubeRack, WaterBath, slot } from './gear'
import { lerp, rng, smooth, type V3 } from './kit'
import { M } from './layout'

export const BATH2: V3 = [-0.1 * M, 0, 0]
export const RACK2: V3 = [0.17 * M, 0, 0.05 * M]
export const ENZ: V3 = [-0.06 * M, 0.25 * M, -0.03 * M]          // 酶模型的中心
const BATH_H = 0.16, BATH_W = 0.28, GY = 0.35 * 0.09 * M   // 凹槽中心的高度
const inBath = (i: number): V3 => [BATH2[0] + (i - 0.5) * (BATH_W - 0.03) / 2 * M, (BATH_H - 0.085) * M, BATH2[2] - 0.01 * M]
const onRack = (i: number): V3 => { const s = slot(i, 2, 0.04); return [RACK2[0] + s[0], RACK2[1] + s[1], RACK2[2] + s[2]] }

/** 淀粉酶模型：一团小球（像空间填充模型），正面偏上有一道凹槽 */
function enzymeBalls() {
  const r = rng(11), out: { p: V3; s: number; c: string }[] = [], R = 0.09 * M
  const COL = ['#7a5aa6', '#8c69b8', '#6c4f96', '#9a7cc4', '#5f4a8a']
  while (out.length < 300) {
    const p: V3 = [(r() * 2 - 1) * R * 1.25, (r() * 2 - 1) * R, (r() * 2 - 1) * R]
    if ((p[0] / (R * 1.25)) ** 2 + (p[1] / R) ** 2 + (p[2] / R) ** 2 > 1) continue
    // 凹槽：沿 x 方向的一道沟，在正面上方（y > 0.15R，z > 0）
    const dg = Math.abs(p[1] - R * 0.35)
    if (p[2] > R * 0.15 && dg < R * 0.26) continue
    // 凹槽四周一圈亮青色，槽底一排黄色：一眼看得出活性部位在哪
    const floor = p[2] > -R * 0.15 && p[2] < R * 0.3 && dg < R * 0.26, rim = p[2] > R * 0.05 && dg < R * 0.42
    out.push({ p, s: (0.013 + r() * 0.009) * M, c: floor ? '#ffd24a' : rim ? '#35c7b3' : COL[Math.floor(r() * COL.length)] })
  }
  return out
}
/** 淀粉链：一串葡萄糖环（六边形薄片）；蔗糖：一个六元环连一个五元环 */
function Ring({ n, color, r = 0.018 }: { n: 5 | 6; color: string; r?: number }) {
  return <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[r * M, r * M, 0.008 * M, n]} /><meshPhysicalMaterial color={color} roughness={0.35} clearcoat={0.6} /></mesh>
}
export interface Run2 { warm: MutableRefObject<number>; fehling: MutableRefObject<number>; fit: MutableRefObject<number> }

/** warmed、tested：保温和斐林试剂检验做完了没有；fitStep：活性部位试过几次（1 淀粉、2 蔗糖） */
export function Bench2({ run, warmed, tested, fitStep, temp }: { run: Run2; warmed: boolean; tested: boolean; fitStep: number; temp: string }) {
  const balls = useMemo(enzymeBalls, [])
  const t1 = useRef<THREE.Group>(null), t2 = useRef<THREE.Group>(null), enz = useRef<THREE.Group>(null), starch = useRef<THREE.Group>(null), sucrose = useRef<THREE.Group>(null)
  const col1 = useRef<THREE.MeshPhysicalMaterial>(null)
  const ballMesh = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.5 }), balls.length), o = new THREE.Object3D(), c = new THREE.Color()
    balls.forEach((b, i) => { o.position.set(...b.p); o.scale.setScalar(b.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(b.c)) })
    return m
  }, [balls])
  useFrame(st => {
    const w = warmed ? 1 : run.warm.current, k = smooth(0.15, 0.55, w)
    for (const [i, g] of [[0, t1], [1, t2]] as const) {
      if (!g.current) continue
      const a = onRack(i), b = inBath(i), lift = Math.sin(k * Math.PI) * 0.22 * M
      g.current.position.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k) + lift, lerp(a[2], b[2], k))
    }
    // 斐林试剂：加进去先是蓝色，水浴加热后 1 号慢慢变成砖红色
    const f = tested ? 1 : run.fehling.current, red = smooth(0.35, 0.95, f)
    if (col1.current) col1.current.color.set('#3f6fc9').lerp(new THREE.Color('#b5472a'), red)
    // 模型：轻轻转；试活性部位时底物飞过来
    const t = st.clock.elapsedTime
    if (enz.current) enz.current.rotation.y = Math.sin(t * 0.4) * 0.25
    const q = run.fit.current, which = fitStep === 0 ? (q > 0 ? 1 : 0) : fitStep === 1 ? (q > 0 ? 2 : 1) : 2
    if (starch.current) {
      const s = which === 1 ? (fitStep >= 1 ? 1 : q) : fitStep >= 1 ? 1 : 0
      const go = smooth(0, 0.6, s)
      starch.current.visible = s > 0
      starch.current.position.set(lerp(-0.3 * M, 0, go), GY, lerp(0.14 * M, 0.045 * M, go))
    }
    if (sucrose.current) {
      const s = which === 2 ? (fitStep >= 2 ? 1 : q) : 0
      const inn = smooth(0, 0.45, s), out = smooth(0.55, 1, s)
      sucrose.current.visible = s > 0
      sucrose.current.position.set(lerp(0.26 * M, 0.06 * M, inn) + out * 0.12 * M, GY - out * 0.05 * M, lerp(0.14 * M, 0.08 * M, inn) + out * 0.08 * M)
      sucrose.current.rotation.z = out * 2.4
    }
  })
  const filled = () => warmed || run.warm.current > 0.05 ? 0.06 : 0.03
  const fehl = tested || run.fehling.current > 0.05
  return <group>
    <group position={BATH2}><WaterBath temp={temp} w={BATH_W} h={BATH_H} holes={2} /><Contact w={0.34} d={0.26} /></group>
    <group position={RACK2}><TubeRack n={2} pitch={0.04} /><Contact w={0.12} d={0.08} /></group>
    <group ref={t1} position={onRack(0)}>
      <TestTube no="1" fill={filled()} color={fehl ? '#3f6fc9' : '#eef0ea'} opacity={fehl ? 0.75 : 0.45} cloudy={fehl ? 0.3 : 0.1} />
      {fehl && <mesh position-y={0.008 * M} renderOrder={7}><sphereGeometry args={[0.0062 * M, 16, 12]} /><meshPhysicalMaterial ref={col1} color="#3f6fc9" roughness={0.8} transparent opacity={0.95} depthWrite={false} /></mesh>}
    </group>
    <group ref={t2} position={onRack(1)}><TestTube no="2" fill={filled()} color={fehl ? '#3f6fc9' : '#eef0ea'} opacity={fehl ? 0.75 : 0.45} /></group>
    <group position={[0.31 * M, 0, -0.03 * M]}><DropBottle label="淀粉酶|溶液" liquid="#e8e2c8" /></group>
    <group position={[0.37 * M, 0, -0.05 * M]}><DropBottle label="斐林|试剂" liquid="#3f6fc9" /></group>
    {/* 放大的淀粉酶模型 */}
    <group position={ENZ} rotation-x={-0.15} scale={0.78}>
      <group ref={enz}><primitive object={ballMesh} /></group>
      <group ref={starch} visible={false}>{Array.from({ length: 7 }, (_, i) => <group key={i} position={[(i - 3) * 0.04 * M, Math.sin(i * 0.9) * 0.006 * M, 0]}><Ring n={6} color={i === 3 || i === 4 ? '#ffe9a8' : '#f0eadb'} /></group>)}</group>
      <group ref={sucrose} visible={false}>
        <group position={[-0.018 * M, 0, 0]}><Ring n={6} color="#e98b6c" /></group>
        <group position={[0.022 * M, 0, 0]}><Ring n={5} color="#e98b6c" r={0.016} /></group>
      </group>
    </group>
  </group>
}
