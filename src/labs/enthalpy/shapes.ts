// 拼器材用的小工具：能剖开半边的转体（切口贴剖面）。
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { RY } from '@/lab-kit'

/** 一个有壁厚的转体，可以只转半圈并在切口贴剖面。outer 从下往上；t 壁厚（画面单位） */
export function revolve(outer: RY[], t: number, half: boolean, segs = 64) {
  const n = outer.length
  const inner: RY[] = outer.map(([r, y], i): RY => {
    const a = outer[Math.max(0, i - 1)], b = outer[Math.min(n - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1
    return [r - (dy / l) * t, y + (dr / l) * t]
  }).reverse()
  const loop = [...outer, ...inner, outer[0]]
  const pts = loop.map(([r, y]) => new THREE.Vector2(r, y))
  const body = half ? new THREE.LatheGeometry(pts, segs, Math.PI / 2, Math.PI) : new THREE.LatheGeometry(pts, segs * 1.5)
  body.computeVertexNormals()
  if (!half) return { body, cap: null }
  const s = new THREE.Shape(loop.slice(0, -1).map(([r, y]) => new THREE.Vector2(r, y)))
  // 两个切口：右边一片，左边镜像一片（剖面材质是双面的，镜像后翻面不要紧）
  const capR = new THREE.ShapeGeometry(s), capL = new THREE.ShapeGeometry(s); capL.scale(-1, 1, 1)
  return { body, cap: mergeGeometries([capR, capL]) }
}

