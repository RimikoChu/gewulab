// 用鼠标（或手指）直接拖场景里的东西。拖的时候暂停旋转视角，光标变成抓手。
import { useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'

type Ctl = { enabled: boolean } | null
/** 公共的一套事件：按下开始、松开结束；move 里拿到这一刻的指针射线 */
function useGrab(onMove: (ray: THREE.Ray, e: ThreeEvent<PointerEvent>) => void, onStart?: () => void, onEnd?: () => void) {
  const gl = useThree(s => s.gl)
  const controls = useThree(s => s.controls) as Ctl
  const on = useRef(false)
  const end = (e: ThreeEvent<PointerEvent>, cursor: string) => { if (!on.current) return; on.current = false; (e.target as Element).releasePointerCapture?.(e.pointerId); if (controls) controls.enabled = true; gl.domElement.style.cursor = cursor; onEnd?.() }
  return {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); (e.target as Element).setPointerCapture?.(e.pointerId); on.current = true; if (controls) controls.enabled = false; gl.domElement.style.cursor = 'grabbing'; onStart?.() },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => { if (on.current) onMove(e.ray, e) },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => end(e, 'grab'),
    onPointerCancel: (e: ThreeEvent<PointerEvent>) => end(e, ''),
    onPointerOver: () => { if (!on.current) gl.domElement.style.cursor = 'grab' },
    onPointerOut: () => { if (!on.current) gl.domElement.style.cursor = '' },
  }
}

/** 在一个水平面（高度 y）上拖：onMove 拿到指针落在这个面上的点 */
export function usePlaneDrag(y: number, onMove: (p: THREE.Vector3) => void, onStart?: () => void, onEnd?: () => void) {
  const plane = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)), hit = useRef(new THREE.Vector3())
  return useGrab(ray => { plane.current.constant = -y; if (ray.intersectPlane(plane.current, hit.current)) onMove(hit.current) }, onStart, onEnd)
}

/** 在一个球面（球心 c、半径 r）上拖：onMove 拿到指针落在球面上、朝着镜头那一侧的点 */
export function useSphereDrag(c: THREE.Vector3, r: number, onMove: (p: THREE.Vector3) => void, onStart?: () => void, onEnd?: () => void) {
  const s = useRef(new THREE.Sphere()), hit = useRef(new THREE.Vector3())
  return useGrab(ray => { s.current.set(c, r); if (ray.intersectSphere(s.current, hit.current)) onMove(hit.current) }, onStart, onEnd)
}

/** 在任意一个平面（过点 o、法线 n）上拖 */
export function useFaceDrag(o: THREE.Vector3, n: THREE.Vector3, onMove: (p: THREE.Vector3) => void, onStart?: () => void, onEnd?: () => void) {
  const plane = useRef(new THREE.Plane()), hit = useRef(new THREE.Vector3())
  return useGrab(ray => { plane.current.setFromNormalAndCoplanarPoint(n, o); if (ray.intersectPlane(plane.current, hit.current)) onMove(hit.current) }, onStart, onEnd)
}

/** 能拖的东西脚下的一圈光：慢慢一呼一吸，告诉人“这个能拖”。r 是半径 */
export function GrabRing({ r = 1, color = '#ffe9a8', on = true }: { r?: number; color?: string; on?: boolean }) {
  const m = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => { if (!m.current) return; const k = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 2.6); m.current.scale.setScalar(1 + 0.12 * k); (m.current.material as THREE.MeshBasicMaterial).opacity = on ? 0.35 + 0.4 * k : 0 })
  return <mesh ref={m} rotation-x={-Math.PI / 2} position-y={0.06} renderOrder={6}><ringGeometry args={[r * 0.86, r, 64]} /><meshBasicMaterial color={color} transparent opacity={0} toneMapped={false} depthWrite={false} /></mesh>
}

/** “用过一次就不再提示”：记在浏览器里 */
export function useOnce(key: string): [boolean, () => void] {
  const seen = useRef<boolean | null>(null)
  if (seen.current === null) { try { seen.current = localStorage.getItem(key) === '1' } catch { seen.current = false } }
  return [!seen.current, () => { seen.current = true; try { localStorage.setItem(key, '1') } catch { /* 忽略 */ } }]
}
