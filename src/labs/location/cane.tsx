// 第 3 课的甘蔗田和大麦田：公路两边，一行行比人高的甘蔗。
import { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Many, rng, shadeY, type Inst } from './kit'
import { X, floorY, riverW, riverZ, roadZ } from './layout'

/** 一丛甘蔗：几根带节的秆，顶上是往外披的长叶 */
function caneGeo() {
  const out: THREE.BufferGeometry[] = []
  for (let i = 0; i < 4; i++) { const a = i * 1.6, r = 0.16, g = new THREE.CylinderGeometry(0.035, 0.045, 0.72, 5); g.translate(Math.cos(a) * r, 0.36, Math.sin(a) * r); out.push(shadeY(g.toNonIndexed(), '#b9b45a', -0.4, 0.8)) }
  for (let i = 0; i < 12; i++) { const L = 0.5 + 0.1 * (i % 3), b = new THREE.PlaneGeometry(0.1, L, 1, 4), p = b.attributes.position; for (let j = 0; j < p.count; j++) { const t = p.getY(j) / L + 0.5; p.setXYZ(j, p.getX(j) * (1.1 - t), 0.55 + t * L * (1 - 0.62 * t) * 1.5, 0.1 + 0.42 * t * t) } b.rotateY(i * 0.53 + (i % 2) * 0.2); out.push(shadeY(b.toNonIndexed(), '#8fc04a', 0.2, 1.1)) }
  const g = mergeGeometries(out)!; return g
}
const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.45 })
export function Cane() {
  const geo = useMemo(caneGeo, [])
  const list = useMemo(() => {
    const r = rng(23), o: Inst[] = [], x0 = X(20)
    const block = (a: number, b: number, z: (x: number) => number, d: number) => { for (let x = a; x < b; x += 0.135) for (let v = 0; v < d; v += 0.2) { if (Math.abs((x - a) % 1.5 - 0.02) < 0.08) continue; const px = x + (r() - 0.5) * 0.03, pz = z(px) + v + (r() - 0.5) * 0.03; o.push({ p: [px, floorY(px) + 0.02, pz], s: [0.2, 0.3 + 0.06 * r(), 0.2], ry: r() * 6, c: r() < 0.2 ? '#e8e0a0' : '#ffffff' }) } }
    block(x0 + 3.3, x0 + 7.4, x => roadZ(x) + 0.5, 2.7); block(x0 - 4.6, x0 - 2.0, x => roadZ(x) + 0.5, 2.7)
    block(x0 + 1.0, x0 + 6.0, x => riverZ(x) - riverW(x) - 2.2, 1.0)
    return o
  }, [])
  return <Many geo={geo} list={list} material={m} />
}
