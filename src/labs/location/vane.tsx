// 第 4 课的风向标（立在防波堤口的杆子上）和顺着江、顺着风跑的箭头。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Model, useKit } from './kit'
import { riverZ, waterY } from './layout'

export function Vane() {
  const ref = useRef<THREE.Group>(null), pole = useKit('vanepole', k => { k.box(0.5, 0.3, 0.5, 0, -0.2, 0, '#c4bfb4').cyl(0.03, 1.7, 0, 0.1, 0, '#e8e6df', 'paint', 0.018, 12) }, 5)
  const sock = useMemo(() => { const g = new THREE.CylinderGeometry(0.07, 0.17, 0.95, 20, 5, true); g.rotateZ(-Math.PI / 2); g.translate(0.5, 0, 0); const n = g.attributes.position.count, c = new Float32Array(n * 3), a = new THREE.Color('#e2572f'), b = new THREE.Color('#f5f2ea'); for (let i = 0; i < n; i++) { const q = Math.round((g.attributes.position.getX(i) - 0.02) / 0.19) % 2 ? a : b; c.set([q.r, q.g, q.b], i * 3) } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g }, [])
  useFrame(s => { if (ref.current) { ref.current.rotation.y = 0.08 * Math.sin(s.clock.elapsedTime * 1.3); ref.current.rotation.z = -0.1 + 0.05 * Math.sin(s.clock.elapsedTime * 2.1) } })
  return <group position={[33.3, 0.1, 3.4]}><Model parts={pole} /><group ref={ref} position-y={1.74}><mesh geometry={sock} castShadow><meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.8} /></mesh></group></group>
}
/** 箭头：江里的蓝箭头往海里走，空中的白箭头从城市吹向海上 */
export function Flow({ show }: { show: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null), N = 9, geo = useMemo(() => { const s = new THREE.Shape(); s.moveTo(-0.55, -0.1); s.lineTo(0.1, -0.1); s.lineTo(0.1, -0.28); s.lineTo(0.55, 0); s.lineTo(0.1, 0.28); s.lineTo(0.1, 0.1); s.lineTo(-0.55, 0.1); const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g }, [])
  useFrame(st => {
    const m = ref.current; if (!m) return; m.visible = show; if (!show) return; const o = new THREE.Object3D(), c = new THREE.Color(), t = st.clock.elapsedTime * 0.12
    for (let i = 0; i < N; i++) {
      const air = i >= 5, q = ((i % 5) / (air ? 4 : 5) + t * (air ? 1.4 : 1)) % 1, k = Math.min(1, q * 6, (1 - q) * 6)
      if (air) { const x = 21 + q * 14; o.position.set(x, 2.5 + 0.1 * Math.sin(x), 4.6 + (i % 2) * 1.6 - q * 1.4); o.rotation.set(0, 0.1, 0); o.scale.setScalar(1.15 * k) } else { const x = 14 + q * 18; o.position.set(x, waterY(x) + 0.06, riverZ(x)); o.rotation.set(0, -Math.atan2(riverZ(x + 0.2) - riverZ(x), 0.2), 0); o.scale.setScalar(1.05 * k) }
      o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(air ? '#ffffff' : '#7fe0ff'))
    }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[geo, undefined, N]} frustumCulled={false} renderOrder={5}><meshBasicMaterial toneMapped={false} transparent opacity={0.85} /></instancedMesh>
}
