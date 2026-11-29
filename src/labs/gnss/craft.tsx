// 导航卫星的模型：方箱形的星体包着金色多层隔热膜，两翼各一片长的太阳能帆板（深蓝电池片、银色栅线），
// 朝地球的一面是一块排着许多小圆柱单元的天线阵面，旁边是激光反射器、星敏感器和推力器。尺寸按米，放进太空场景时整体缩放（示意）。
// 局部坐标：+z 是对地面（天线阵面朝向），帆板沿 ±x 展开。
import { useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Metal, lathe } from '@/lab-kit'
import { canvas, once, rng, tex } from './mats'

/** 太阳能电池片：深蓝的片子、银色的栅线和片间缝 */
function cellsTex(cols: number, rows: number) {
  return once(`cells${cols}x${rows}`, () => {
    const W = 512, H = Math.round(512 * rows / cols), { c, g } = canvas(W, H), cw = W / cols, ch = H / rows
    g.fillStyle = '#b9bec6'; g.fillRect(0, 0, W, H)
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = i * cw + 1.5, y = j * ch + 1.5, q = g.createLinearGradient(x, y, x + cw, y + ch)
      q.addColorStop(0, '#1d2d66'); q.addColorStop(1, '#0c1534'); g.fillStyle = q; g.fillRect(x, y, cw - 3, ch - 3)
      g.fillStyle = 'rgba(190,200,225,0.32)'; for (let k = 1; k < 5; k++) g.fillRect(x + k * (cw - 3) / 5, y, 0.8, ch - 3)
      g.fillStyle = 'rgba(190,200,225,0.5)'; g.fillRect(x, y + (ch - 3) / 2, cw - 3, 1)
    }
    return tex(c)
  })
}
/** 皱巴巴的金色多层隔热膜（只当粗糙度和凹凸用） */
function foilTex() {
  return once('foil', () => {
    const S = 256, { c, g } = canvas(S), r = rng(3)
    g.fillStyle = '#808080'; g.fillRect(0, 0, S, S)
    for (let i = 0; i < 480; i++) { const x = r() * S, y = r() * S, w = 6 + r() * 40, h = 4 + r() * 22; g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${0.1 + r() * 0.2})`; g.save(); g.translate(x, y); g.rotate(r() * 3); g.fillRect(-w / 2, -h / 2, w, h); g.restore() }
    const t = tex(c, true, false); return t
  })
}

function Wing({ side }: { side: 1 | -1 }) {
  const map = useMemo(() => cellsTex(10, 7), [])
  const pw = 2.1, ph = 1.5, n = 3
  return (
    <group rotation-x={0.25}>
      {/* 轭架：从星体伸出来的两根杆，接到第一块板的两个角上 */}
      {[-1, 1].map(k => <mesh key={k} position={[side * 0.95, 0, k * 0.32]} rotation-z={Math.PI / 2} rotation-y={side * k * 0.45}><cylinderGeometry args={[0.03, 0.03, 0.95, 10]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
      {/* 驱动机构：一个短圆筒 */}
      <mesh position={[side * 0.86, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.11, 0.11, 0.18, 20]} /><Metal kind="aluminum" grain="turned" /></mesh>
      {Array.from({ length: n }, (_, i) => (
        <group key={i} position={[side * (1.4 + pw / 2 + i * (pw + 0.05)), 0, 0]}>
          <mesh>
            <boxGeometry args={[pw, 0.04, ph]} />
            <meshStandardMaterial attach="material-0" color="#8e949c" metalness={0.6} roughness={0.4} />
            <meshStandardMaterial attach="material-1" color="#8e949c" metalness={0.6} roughness={0.4} />
            <meshStandardMaterial attach="material-2" map={map} metalness={0.4} roughness={0.26} envMapIntensity={1.6} />
            <meshStandardMaterial attach="material-3" map={map} metalness={0.4} roughness={0.26} envMapIntensity={1.6} />
            <meshStandardMaterial attach="material-4" color="#8e949c" metalness={0.6} roughness={0.4} />
            <meshStandardMaterial attach="material-5" color="#8e949c" metalness={0.6} roughness={0.4} />
          </mesh>
          {/* 板框和铰链 */}
          {[-1, 1].map(k => <mesh key={k} position={[0, 0, k * ph / 2]}><boxGeometry args={[pw, 0.06, 0.04]} /><Metal kind="aluminum" /></mesh>)}
          <mesh position={[-side * (pw / 2 + 0.025), 0, 0]}><boxGeometry args={[0.05, 0.07, ph * 0.9]} /><Metal kind="aluminum" /></mesh>
        </group>
      ))}
    </group>
  )
}

/** 天线阵面：一块白板上排着 7×7 个小圆柱单元（单元的外罩），中间留一个十字缝 */
function Array7() {
  const geo = useMemo(() => {
    const one = lathe([[0, 0], [0.07, 0], [0.07, 0.16], [0.06, 0.2], [0, 0.21]], { segs: 20 })
    return one
  }, [])
  const mats = useMemo(() => { const m: THREE.Matrix4[] = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) m.push(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition((i - 3) * 0.19 + (i > 3 ? 0.03 : i < 3 ? -0.03 : 0), (j - 3) * 0.19, 0)); return m }, [])
  return (
    <instancedMesh args={[geo, undefined, mats.length]} ref={m => { if (m) { mats.forEach((x, i) => m.setMatrixAt(i, x)); m.instanceMatrix.needsUpdate = true } }}>
      <meshStandardMaterial color="#f0eee6" roughness={0.55} />
    </instancedMesh>
  )
}

/** 导航卫星：星体约 1.6 × 1.8 × 2.2 m，帆板展开约 15 m。glow：天线阵面发信号时亮一下（0–1） */
export function NavSat({ glow = 0, tint = '#d8a443' }: { glow?: number; tint?: string }) {
  const foil = foilTex()
  const thr = useMemo(() => lathe([[0.02, 0], [0.035, -0.03], [0.07, -0.16], [0.075, -0.17]], { segs: 20 }), [])
  return (
    <group>
      {/* 星体：金色隔热膜包着，四棱是铝框 */}
      <RoundedBox args={[1.6, 1.8, 2.2]} radius={0.05}><meshStandardMaterial color={tint} metalness={1} roughness={0.32} roughnessMap={foil} bumpMap={foil} bumpScale={0.8} envMapIntensity={1.5} /></RoundedBox>
      {/* 两侧的散热面（白色）和背面的银色散热面 */}
      {[1, -1].map(s => <mesh key={s} position={[0, s * 0.905, 0]} rotation-x={-s * Math.PI / 2}><planeGeometry args={[1.45, 2.0]} /><meshStandardMaterial color="#e4e4df" roughness={0.5} /></mesh>)}
      <mesh position={[0, 0, -1.105]} rotation-y={Math.PI}><planeGeometry args={[1.4, 1.6]} /><meshStandardMaterial color="#c9cdd3" metalness={0.8} roughness={0.2} envMapIntensity={1.4} /></mesh>
      {/* 对地面：天线阵面 */}
      <group position={[0, -0.05, 1.1]}>
        <mesh position-z={0.02}><boxGeometry args={[1.45, 1.45, 0.04]} /><meshStandardMaterial color="#e8e6de" roughness={0.6} /></mesh>
        <group position-z={0.04}><Array7 /></group>
        <mesh position-z={0.04}><planeGeometry args={[1.42, 1.42]} /><meshBasicMaterial color="#ffe9a8" transparent opacity={glow * 0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
      </group>
      {/* 激光反射器：一小块银色的蜂窝 */}
      <mesh position={[0.55, 0.8, 1.13]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.13, 0.13, 0.06, 6]} /><Metal kind="chrome" /></mesh>
      {/* 搜救天线、星敏感器、推力器 */}
      <mesh position={[-0.55, 0.78, 1.25]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.07, 0.09, 0.3, 16]} /><meshStandardMaterial color="#efece4" roughness={0.6} /></mesh>
      <mesh position={[0.5, -0.92, -0.5]}><boxGeometry args={[0.22, 0.18, 0.22]} /><meshStandardMaterial color="#1b1d21" roughness={0.4} metalness={0.5} /></mesh>
      <mesh position={[0.5, -1.0, -0.5]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.07, 0.07, 0.02, 20]} /><meshStandardMaterial color="#304a7a" roughness={0.1} metalness={0.9} /></mesh>
      {[[-0.7, -0.75], [0.7, -0.75], [-0.7, 0.75], [0.7, 0.75]].map(([x, y], i) => <mesh key={i} geometry={thr} position={[x, y, -1.1]} rotation-x={-Math.PI / 2}><Metal kind="steel" grain="turned" /></mesh>)}
      <Wing side={1} />
      <Wing side={-1} />
    </group>
  )
}
