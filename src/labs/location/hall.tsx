// 城市规划展览馆的大厅：深色的墙上挂着几块灯箱（区域地图的线稿），木格栅，抛光的地面；沙盘四周一圈不锈钢栏杆。
import { useMemo } from 'react'
import * as THREE from 'three'
import { Metal } from '@/lab-kit'
import { Model, useKit } from './kit'
import { TB, riverZ } from './layout'

const R = { x0: -78, x1: 80, z0: -56, z1: 62, h: 34 }
/** 灯箱里的图：江、公路、城镇的线稿和等高线，没有字 */
function panelTex(seed: number) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d')!
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  const bg = g.createLinearGradient(0, 0, 1024, 512); bg.addColorStop(0, '#12343f'); bg.addColorStop(1, '#0d2430'); g.fillStyle = bg; g.fillRect(0, 0, 1024, 512)
  g.lineWidth = 1.2
  for (const [cx, cy] of [[180, 130], [330, 360], [90, 400]]) for (let k = 1; k < 9; k++) { g.strokeStyle = `rgba(150,205,200,${0.4 - k * 0.035})`; g.beginPath(); for (let a = 0; a <= 64; a++) { const t = a / 64 * Math.PI * 2, q = k * 17 * (1 + 0.16 * Math.sin(t * 3 + seed) + 0.08 * Math.sin(t * 5 + cx)); g.lineTo(cx + Math.cos(t) * q * 1.3, cy + Math.sin(t) * q) } g.stroke() }
  g.strokeStyle = '#4fb7cf'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 80; i++) { const x = TB.x0 + (TB.x1 - TB.x0) * i / 80; g.lineTo(i * 12.8, 250 + riverZ(x) * 16) } g.stroke()
  g.strokeStyle = '#f0c877'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 80; i++) { const x = TB.x0 + (TB.x1 - TB.x0) * i / 80; g.lineTo(i * 12.8, 300 + riverZ(x) * 14) } g.stroke()
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,226,170,${0.35 + r() * 0.5})`; const a = r() * 6.28, q = r() * 90; g.fillRect(760 + Math.cos(a) * q, 220 + Math.sin(a) * q * 0.7, 5 + r() * 9, 5 + r() * 9) }
  for (const q of [50, 100, 160]) { g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 1.5; g.setLineDash([8, 8]); g.beginPath(); g.ellipse(760, 220, q, q * 0.72, 0, 0, 7); g.stroke() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
function floorTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!
  g.fillStyle = '#8c8a86'; g.fillRect(0, 0, 512, 512); let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 5200; i++) { g.fillStyle = ['#a7a39c', '#6f6c68', '#bdb7ac', '#7c7367'][Math.floor(r() * 4)]; g.beginPath(); g.ellipse(r() * 512, r() * 512, 0.8 + r() * 2.2, 0.6 + r() * 1.6, r() * 3, 0, 7); g.fill() }
  g.strokeStyle = '#5d5a55'; g.lineWidth = 2.5; g.strokeRect(0, 0, 512, 512)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(20, 15); t.anisotropy = 8; return t
}
export function Hall() {
  const tex = useMemo(() => [panelTex(7), panelTex(31), panelTex(83)], []), fl = useMemo(floorTex, [])
  const cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2, W = R.x1 - R.x0, D = R.z1 - R.z0, y0 = TB.floor
  const slats = useKit('slats', k => {
    for (let i = 0; i < 60; i++) { k.box(0.7, R.h, 0.5, R.x0 + 1 + i * 1.35, y0, R.z0 + 0.4, '#6b4a30'); }
    for (let i = 0; i < 34; i++) k.box(0.5, R.h, 0.7, R.x1 - 0.4, y0, R.z0 + 1 + i * 1.35, '#5f422b')
  }, 8)
  const ring = { x0: TB.x0 - 5, x1: TB.x1 + 5, z0: TB.z0 - 5, z1: TB.z1 + 5 }, top = y0 + 5
  const posts = useMemo(() => { const o: [number, number][] = [], nx = 15, nz = 7; for (let i = 0; i <= nx; i++) { const x = ring.x0 + (ring.x1 - ring.x0) * i / nx; o.push([x, ring.z0], [x, ring.z1]) } for (let i = 1; i < nz; i++) { const z = ring.z0 + (ring.z1 - ring.z0) * i / nz; o.push([ring.x0, z], [ring.x1, z]) } return o }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  return <group>
    <mesh rotation-x={-Math.PI / 2} position={[cx, y0, cz]} receiveShadow><planeGeometry args={[W, D]} /><meshStandardMaterial map={fl} color="#6f6d6a" roughness={0.3} metalness={0.05} envMapIntensity={0.7} /></mesh>
    <mesh position={[cx, y0 + R.h / 2, R.z0]}><planeGeometry args={[W, R.h]} /><meshStandardMaterial color="#2c3036" roughness={0.9} /></mesh>
    <mesh position={[cx, y0 + R.h / 2, R.z1]} rotation-y={Math.PI}><planeGeometry args={[W, R.h]} /><meshStandardMaterial color="#2c3036" roughness={0.9} /></mesh>
    <mesh position={[R.x0, y0 + R.h / 2, cz]} rotation-y={Math.PI / 2}><planeGeometry args={[D, R.h]} /><meshStandardMaterial color="#2c3036" roughness={0.9} /></mesh>
    <mesh position={[R.x1, y0 + R.h / 2, cz]} rotation-y={-Math.PI / 2}><planeGeometry args={[D, R.h]} /><meshStandardMaterial color="#2c3036" roughness={0.9} /></mesh>
    <Model parts={slats} shadow={false} />
    {[[22, R.z0 + 0.9, 0], [56, R.z0 + 0.9, 0]].map(([x, z, r], i) => <Light key={i} p={[x, y0 + 15, z]} r={r} map={tex[i]} />)}
    {[-30, 6, 40].map((z, i) => <Light key={`w${i}`} p={[R.x0 + 0.5, y0 + 15, z]} r={Math.PI / 2} map={tex[i]} />)}
    {[14, 44].map((z, i) => <Light key={`e${i}`} p={[R.x1 - 0.5, y0 + 15, z]} r={-Math.PI / 2} map={tex[i + 1]} />)}
    {/* 栏杆 */}
    {posts.map(([x, z], i) => <mesh key={i} position={[x, y0 + 2.5, z]}><cylinderGeometry args={[0.1, 0.1, 5, 12]} /><Metal kind="stainless" grain="brushed" /></mesh>)}
    {[top, y0 + 2.6].map((y, i) => <group key={i}>
      {[ring.z0, ring.z1].map(z => <mesh key={z} position={[(ring.x0 + ring.x1) / 2, y, z]} rotation-z={Math.PI / 2}><cylinderGeometry args={[i ? 0.06 : 0.15, i ? 0.06 : 0.15, ring.x1 - ring.x0, 12]} /><Metal kind="stainless" grain="brushed" /></mesh>)}
      {[ring.x0, ring.x1].map(x => <mesh key={x} position={[x, y, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[i ? 0.06 : 0.15, i ? 0.06 : 0.15, ring.z1 - ring.z0, 12]} /><Metal kind="stainless" grain="brushed" /></mesh>)}
    </group>)}
  </group>
}
function Light({ p, r, map }: { p: [number, number, number]; r: number; map: THREE.Texture }) {
  return <group position={p} rotation-y={r}>
    <mesh position-z={0.1}><boxGeometry args={[29, 15, 0.4]} /><meshStandardMaterial color="#15171a" roughness={0.5} metalness={0.4} /></mesh>
    <mesh position-z={0.32}><planeGeometry args={[28, 14]} /><meshBasicMaterial map={map} color="#c9c9c9" /></mesh>
  </group>
}
