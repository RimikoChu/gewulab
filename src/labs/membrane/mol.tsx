// 放大的膜两侧的小分子：氧气（两个红球）、葡萄糖（六元环）、水（一个红球带两个白球）、钾离子、钙离子、ATP（一团带三个磷酸）、分泌的蛋白质。
// 每种分子做成一个几何体，用实例网格一次画很多个；颜色固定，图例和面板里用同一套颜色。
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type MolKind = 'o2' | 'glc' | 'h2o' | 'k' | 'ca' | 'atp' | 'adp' | 'pi' | 'prot' | 'food'
export const MOL_COLOR: Record<MolKind, string> = { o2: '#ff5d4d', glc: '#f4f0d8', h2o: '#62c6ff', k: '#b48cff', ca: '#b6f05a', atp: '#ffb340', adp: '#ffb340', pi: '#ffd27a', prot: '#ff8a5c', food: '#9fd0a0' }
export const MOL_NAME: Record<MolKind, string> = { o2: '氧气', glc: '葡萄糖', h2o: '水', k: '钾离子', ca: '钙离子', atp: 'ATP', adp: 'ADP', pi: 'Pi', prot: '蛋白质', food: '颗粒' }

const ball = (r: number, x = 0, y = 0, z = 0, seg = 12) => { const g = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)); g.translate(x, y, z); return g }
const paint = (g: THREE.BufferGeometry, c: string) => { const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g }
/** 每种分子的几何体（带顶点颜色） */
export function molGeo(k: MolKind): THREE.BufferGeometry {
  switch (k) {
    case 'o2': return mergeGeometries([paint(ball(0.2, -0.13), '#ff5d4d'), paint(ball(0.2, 0.13), '#ff5d4d')])
    case 'h2o': return mergeGeometries([paint(ball(0.17), '#4fb6f0'), paint(ball(0.1, 0.15, 0.1), '#f4f6f8'), paint(ball(0.1, -0.15, 0.1), '#f4f6f8')])
    case 'glc': { const g = new THREE.TorusGeometry(0.22, 0.075, 8, 6); g.rotateX(Math.PI / 2); return mergeGeometries([paint(g, '#f4f0d8'), paint(ball(0.07, 0.3, 0, 0, 8), '#ff6a5a')]) }
    case 'k': return paint(ball(0.26, 0, 0, 0, 16), '#b48cff')
    case 'ca': return paint(ball(0.24, 0, 0, 0, 16), '#b6f05a')
    case 'atp': return mergeGeometries([paint(ball(0.26, -0.2), '#6ab0ff'), paint(ball(0.2, 0.12), '#ffd27a'), paint(ball(0.13, 0.38, 0.05), '#ffb340'), paint(ball(0.13, 0.6, 0.12), '#ffb340'), paint(ball(0.13, 0.82, 0.05), '#ffb340')])
    case 'adp': return mergeGeometries([paint(ball(0.26, -0.2), '#6ab0ff'), paint(ball(0.2, 0.12), '#ffd27a'), paint(ball(0.13, 0.38, 0.05), '#ffb340'), paint(ball(0.13, 0.6, 0.12), '#ffb340')])
    case 'pi': return paint(ball(0.14, 0, 0, 0, 10), '#ffb340')
    case 'prot': return mergeGeometries([[0, 0, 0, 0.3], [0.25, 0.12, 0.05, 0.22], [-0.2, 0.15, -0.05, 0.24], [0.05, -0.22, 0.1, 0.2]].map(([x, y, z, r]) => paint(ball(r, x, y, z, 12), '#ff8a5c')))
    case 'food': return mergeGeometries([[0, 0, 0, 0.6], [0.4, 0.2, 0.1, 0.45], [-0.35, 0.25, -0.1, 0.42], [0.1, -0.35, 0.2, 0.4]].map(([x, y, z, r]) => paint(ball(r, x, y, z, 14), '#8fc78f')))
  }
}
const mats = new Map<string, THREE.Material>()
export function molMat(glow = 0.35) {
  const key = String(glow); if (!mats.has(key)) mats.set(key, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, sheen: 0.5, clearcoat: 0.4, emissive: '#ffffff', emissiveIntensity: 0.0 + glow * 0 }))
  return mats.get(key)!
}
/** 一批同种分子的实例网格：n 个，先都藏起来 */
export function molMesh(k: MolKind, n: number) {
  const m = new THREE.InstancedMesh(molGeo(k), molMat(), n), z = new THREE.Matrix4().makeScale(0, 0, 0)
  for (let i = 0; i < n; i++) m.setMatrixAt(i, z)
  m.frustumCulled = false
  return m
}
