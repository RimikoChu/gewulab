// 第 1 课的器材：光伏园区最南边路旁的户外测试台。组件能绕竖轴转（拖板子的边），阳光是一束金黄色的光照在板面上，
// 板子背后一根电缆接到折叠小桌上的光伏测试仪，电缆里的白色光点按电流的大小流；板边一根“进来 / 出去”的能量条：
// 整条是照进来的光功率，金黄色一段是电，橙色一段变成了热。云来的时候一片云影扫过台子。
import { useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { BENCH } from './layout'
import { Flow, rng } from './kit'
import { SUN_DIR, TB, TestBench, Tester, moduleCenter } from './solar'

export const BAR = { x: BENCH.x - 1.25, z: BENCH.z + 0.45, k: 0.0008 }

/** 一束阳光：从太阳的方向照到组件中心，亮度按光照 */
function Beam({ yaw, on }: { yaw: number; on: number }) {
  const c = moduleCenter(yaw)
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), SUN_DIR), [])
  const tex = useMemo(() => {
    const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128; const g = cv.getContext('2d')!, gr = g.createLinearGradient(0, 0, 0, 128)
    gr.addColorStop(0, 'rgba(255,214,110,1)'); gr.addColorStop(0.5, 'rgba(255,200,80,0.45)'); gr.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128)
    const t = new THREE.CanvasTexture(cv); return t
  }, [])
  const L = 9
  const rays = useMemo(() => { const r = rng(4); return Array.from({ length: 12 }, () => ({ o: new THREE.Vector3((r() - 0.5) * 0.9, (r() - 0.5) * 1.8, 0).applyQuaternion(q), ph: r() })) }, [q])
  const grp = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const g = grp.current; if (!g) return
    g.children.forEach((m, i) => { const u = (clock.elapsedTime * 0.45 + rays[i].ph) % 1; m.position.copy(c).add(rays[i].o).addScaledVector(SUN_DIR, 0.5 + (1 - u) * 7); ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = on * Math.min(1, u * 4, (1 - u) * 8) * 0.9 })
  })
  return <group>
    <group position={c.clone().addScaledVector(SUN_DIR, L / 2)} quaternion={q}>
      {/* 光束：一个和组件一样大的长方体，越往太阳那头越淡 */}
      <mesh rotation-x={Math.PI / 2}><boxGeometry args={[1.0, L, 2.0]} /><meshBasicMaterial map={tex} color="#ffc95a" transparent opacity={0.4 * on} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} /></mesh>
    </group>
    {/* 一道道射向板面的光线 */}
    <group ref={grp}>{rays.map((_, i) => <mesh key={i} quaternion={q}><boxGeometry args={[0.012, 0.012, 1.0]} /><meshBasicMaterial color="#ffd36e" transparent toneMapped={false} depthWrite={false} /></mesh>)}</group>
  </group>
}

/** 进来 / 出去的能量条：总高 = 光功率，下面金黄一段是电，上面橙色一段是热 */
function EnergyBar({ light, P }: { light: number; P: number }) {
  const ht = light * BAR.k, hp = P * BAR.k
  return <group position={[BAR.x, 0, BAR.z]}>
    <mesh position-y={0.06}><boxGeometry args={[0.34, 0.12, 0.34]} /><meshStandardMaterial color="#4a5055" roughness={0.5} metalness={0.5} /></mesh>
    <mesh position-y={0.12 + 0.8}><boxGeometry args={[0.2, 1.6, 0.2]} /><meshStandardMaterial color="#c9d6de" transparent opacity={0.18} roughness={0.1} depthWrite={false} /></mesh>
    {[0.4, 0.8, 1.2, 1.6].map(y => <mesh key={y} position-y={0.12 + y}><boxGeometry args={[0.24, 0.006, 0.24]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.5} /></mesh>)}
    {hp > 0.002 && <mesh position-y={0.12 + hp / 2}><boxGeometry args={[0.16, hp, 0.16]} /><meshBasicMaterial color="#f2b631" toneMapped={false} /></mesh>}
    {ht - hp > 0.002 && <mesh position-y={0.12 + hp + (ht - hp) / 2}><boxGeometry args={[0.16, ht - hp, 0.16]} /><meshBasicMaterial color="#ff8a3d" toneMapped={false} transparent opacity={0.85} /></mesh>}
  </group>
}

/** 电缆：从转台下来，沿地面到小桌，再上到测试仪 */
export const CABLE = new THREE.CatmullRomCurve3([
  [0.05, 0.92, 0.08], [0.06, 0.4, 0.1], [0.1, 0.03, 0.2], [0.6, 0.03, 0.45], [1.0, 0.03, 0.62], [1.02, 0.45, 0.62], [1.06, 0.8, 0.6], [1.12, 0.86, 0.56],
].map(([x, y, z]) => new THREE.Vector3(BENCH.x + x, y, BENCH.z + z)))

/** 云影：一片柔边的暗斑从东往西扫过台子 */
function CloudShade({ k }: { k: number }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!
    const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(0.6, 'rgba(0,0,0,0.8)'); q.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = q; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c)
  }, [])
  return <mesh rotation-x={-Math.PI / 2} position={[BENCH.x + 26 - 26 * k, 0.05, BENCH.z - 2]} scale={[30, 18, 1]} renderOrder={3}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} color="#000" transparent opacity={0.45 * Math.min(1, k * 3)} depthWrite={false} /></mesh>
}

/** 拖板子的边：左右拖，支架绕竖轴转 */
function useYawDrag(yaw: number, onYaw: (v: number) => void, onEnd: () => void) {
  const { gl } = useThree()
  const controls = useThree(s => s.controls) as { enabled: boolean } | null
  const d = useRef<{ x: number; yaw: number } | null>(null)
  return {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); (e.target as Element).setPointerCapture?.(e.pointerId); d.current = { x: e.nativeEvent.clientX, yaw }; if (controls) controls.enabled = false; gl.domElement.style.cursor = 'grabbing' },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => { if (!d.current) return; onYaw(d.current.yaw + (e.nativeEvent.clientX - d.current.x) * 0.006) },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => { d.current = null; (e.target as Element).releasePointerCapture?.(e.pointerId); if (controls) controls.enabled = true; gl.domElement.style.cursor = 'grab'; onEnd() },
    onPointerOver: () => { if (!d.current) gl.domElement.style.cursor = 'grab' },
    onPointerOut: () => { if (!d.current) gl.domElement.style.cursor = '' },
  }
}

export function Bench1({ yaw, G, light, P, I, cloud, ledU, ledI, ledP, onYaw, onEnd }: { yaw: number; G: number; light: number; P: number; I: number; cloud: number; ledU: string; ledI: string; ledP: string; onYaw: (v: number) => void; onEnd: () => void }) {
  const drag = useYawDrag(yaw, onYaw, onEnd)
  const glow = G / 1000
  return <group>
    <group {...drag}><TestBench yaw={yaw} glow={glow} dull={cloud * 0.6} /></group>
    <Tester u={ledU} i={ledI} p={ledP} />
    <mesh><tubeGeometry args={[CABLE, 80, 0.012, 8, false]} /><meshStandardMaterial color="#141516" roughness={0.6} /></mesh>
    {I > 0.05 && <Flow curve={CABLE} n={Math.max(2, Math.round(I * 1.6))} rate={0.35 + I * 0.09} size={0.018} color="#ffffff" />}
    <Beam yaw={yaw} on={G / 1000} />
    <EnergyBar light={light} P={P} />
    <CloudShade k={cloud} />
    {/* 板背温度探头：一片小圆贴在背板上，细线垂下来 */}
    <group position={[BENCH.x, TB.pivot, BENCH.z]} rotation-y={yaw}><group rotation-x={TB.tilt - Math.PI / 2} position-y={0.08}>
      <mesh position={[-0.2, -0.3, -0.012]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.025, 0.025, 0.008, 16]} /><meshStandardMaterial color="#c0c4c8" metalness={0.8} roughness={0.3} /></mesh>
    </group></group>
  </group>
}
