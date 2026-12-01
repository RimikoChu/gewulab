// 广场南边的立杆和圭表：一根 2 m 高的不锈钢杆立在圆形石盘中央，从杆脚向正北铺一条 10 m 长的石条，
// 上面每 0.1 m 一条刻线、每 1 m 一个数字；石盘边缘刻着一圈方位。
import { useMemo } from 'react'
import * as THREE from 'three'
import { Metal, bolts, disc, lathe, useConcrete } from '@/lab-kit'
import { POLE } from './physics'

type V3 = [number, number, number]
/** 杆脚的位置；石盘和石条的顶面高度 */
export const GNO = { x: 0, z: 40, top: 0.25 }
/** 杆顶（影子从这里算起） */
export const POLE_TOP: V3 = [GNO.x, GNO.top + POLE, GNO.z]
const STRIP = 10

function useRulerTex() {
  return useMemo(() => {
    const L = 4096, W = 256, c = document.createElement('canvas'); c.width = W; c.height = L
    const g = c.getContext('2d')!; g.fillStyle = '#d9d2c2'; g.fillRect(0, 0, W, L)
    let s = 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '90,80,70' : '255,255,255'},${0.05 + rnd() * 0.08})`; g.fillRect(rnd() * W, rnd() * L, 1 + rnd() * 4, 1 + rnd() * 4) }
    // 刻线：从杆脚（贴图的底边）往北
    g.fillStyle = '#2b2a27'
    for (let k = 0; k <= STRIP * 10; k++) { const y = L - k / (STRIP * 10) * L, big = k % 10 === 0, mid = k % 5 === 0; g.fillRect(0, y - (big ? 4 : 2), big ? W * 0.62 : mid ? W * 0.42 : W * 0.24, big ? 8 : 4) }
    g.font = '700 92px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'
    for (let m = 1; m < STRIP; m++) { const y = L - m / STRIP * L; g.save(); g.translate(W * 0.8, y + 48); g.rotate(-Math.PI / 2); g.fillText(String(m), 0, 0); g.restore() }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16
    return t
  }, [])
}
function useDiscTex() {
  return useMemo(() => {
    const S = 1024, c = document.createElement('canvas'); c.width = c.height = S
    const g = c.getContext('2d')!; g.fillStyle = '#cfc8b8'; g.fillRect(0, 0, S, S)
    let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '90,80,70' : '255,255,255'},${0.05 + rnd() * 0.08})`; g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 4, 1 + rnd() * 4) }
    g.strokeStyle = '#3a3833'; g.lineWidth = 5; g.beginPath(); g.arc(S / 2, S / 2, S * 0.47, 0, Math.PI * 2); g.stroke()
    g.lineWidth = 2.5; g.beginPath(); g.arc(S / 2, S / 2, S * 0.4, 0, Math.PI * 2); g.stroke()
    // 一圈方位刻度：每 10° 一条，每 90° 一条长的
    for (let a = 0; a < 360; a += 10) { const r0 = a % 90 === 0 ? S * 0.33 : S * 0.4, r1 = S * 0.47, t = a * Math.PI / 180; g.lineWidth = a % 90 === 0 ? 7 : 3; g.beginPath(); g.moveTo(S / 2 + Math.cos(t) * r0, S / 2 + Math.sin(t) * r0); g.lineTo(S / 2 + Math.cos(t) * r1, S / 2 + Math.sin(t) * r1); g.stroke() }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    return t
  }, [])
}

export function Gnomon() {
  const ruler = useRulerTex(), face = useDiscTex()
  const [, n, r] = useConcrete(2, 2)
  const parts = useMemo(() => ({
    flange: disc(0.15, 0.03, { segs: 40 }), bolt: bolts(6, 0.115, 0.022, 0.014),
    pole: lathe([[0, 0], [0.065, 0], [0.065, 0.06], [0.045, 0.1], [0.04, POLE - 0.05], [0.0, POLE - 0.05]], { segs: 32 }),
  }), [])
  return (
    <group position={[GNO.x, 0, GNO.z]}>
      {/* 石盘：两层，顶面刻着方位 */}
      <mesh position-y={0} castShadow receiveShadow><cylinderGeometry args={[2.05, 2.15, 0.12, 96]} /><meshStandardMaterial color="#a9a294" roughness={0.9} normalMap={n} roughnessMap={r} /></mesh>
      <mesh position-y={0.12} castShadow receiveShadow><cylinderGeometry args={[1.8, 1.86, 0.26, 96]} /><meshStandardMaterial color="#bdb6a7" roughness={0.88} normalMap={n} roughnessMap={r} /></mesh>
      <mesh position-y={GNO.top + 0.001} rotation-x={-Math.PI / 2} receiveShadow><circleGeometry args={[1.8, 96]} /><meshStandardMaterial map={face} roughness={0.85} /></mesh>
      {/* 石条：从杆脚向正北 10 m */}
      <mesh position={[0, GNO.top / 2, -STRIP / 2 - 0.6]} castShadow receiveShadow><boxGeometry args={[0.72, GNO.top, STRIP + 1.4]} /><meshStandardMaterial color="#bdb6a7" roughness={0.88} normalMap={n} roughnessMap={r} /></mesh>
      <mesh position={[0, GNO.top + 0.002, -STRIP / 2]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[0.6, STRIP]} /><meshStandardMaterial map={ruler} roughness={0.8} /></mesh>
      {/* 立杆：底座法兰、六颗螺栓、杆身、顶上一只小球 */}
      <group position-y={GNO.top}>
        <mesh geometry={parts.flange} castShadow receiveShadow><Metal kind="stainless" grain="turned" /></mesh>
        <mesh geometry={parts.bolt} position-y={0.03}><Metal kind="steel" /></mesh>
        <mesh geometry={parts.pole} castShadow><Metal kind="stainless" grain="brushed" /></mesh>
        <mesh position-y={POLE} castShadow><sphereGeometry args={[0.065, 24, 16]} /><Metal kind="chrome" /></mesh>
      </group>
    </group>
  )
}
