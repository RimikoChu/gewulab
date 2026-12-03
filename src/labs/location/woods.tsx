// 山上的树林、平原上的行道树和村边的小树丛：一团团有凹凸的树冠，大小、颜色、朝向各不相同。
import { useMemo } from 'react'
import * as THREE from 'three'
import { blob, Many, mat, shadeY, type Inst } from './kit'
import { AIR, CITY, TB, forest, ground, hwZ, riverW, riverZ, roadZ, noise } from './layout'
import { useJob } from './job'

function* plant() {
  let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  const out: Inst[] = [], c = new THREE.Color(), a = new THREE.Color('#5d7a35'), b = new THREE.Color('#33522a'), y = new THREE.Color('#8b8a3c')
  let n = 0
  for (let x = TB.x0 + 0.2; x < 14; x += 0.25) for (let z = TB.z0 + 0.2; z < TB.z1 - 0.1; z += 0.25) {
    if (++n % 260 === 0) yield
    const px = x + (r() - 0.5) * 0.28, pz = z + (r() - 0.5) * 0.28, f = forest(px, pz); if (f < 0.35 + 0.4 * r()) continue
    const gy = ground(px, pz), sl = Math.hypot(ground(px + 0.1, pz) - gy, ground(px, pz + 0.1) - gy) / 0.1; if (sl > 1.5) continue
    const k = 0.1 + 0.085 * r(), q = noise(px * 0.7, pz * 0.7)
    c.copy(a).lerp(b, q * 0.8 + r() * 0.3).lerp(y, r() < 0.12 ? 0.55 : 0); out.push({ p: [px, gy + k * 0.5, pz], s: [k, k * (0.95 + r() * 0.5), k], ry: r() * 6.3, c: c.clone() })
  }
  yield
  // 平原上的小树丛
  for (let i = 0; i < 620; i++) {
    const x = -2 + r() * 33, z = TB.z0 + 0.3 + r() * (TB.z1 - TB.z0 - 0.6); if (noise(x * 0.5 + 9, z * 0.5) < 0.56) continue
    if (Math.abs(z - riverZ(x)) < riverW(x) + 0.35 || Math.abs(z - roadZ(x)) < 0.3 || Math.abs(z - hwZ(x)) < 0.45 || Math.hypot(x - CITY.x, z - CITY.z) < 5.2 || (z > roadZ(x) && z < hwZ(x)) || x > 22 || (Math.abs(x - AIR.x) < 5 && Math.abs(z - AIR.z - 1.2) < 3)) continue
    const k = 0.07 + 0.07 * r(); c.copy(a).lerp(b, r()); out.push({ p: [x, ground(x, z) + k * 0.6, z], s: [k, k * 1.2, k], ry: r() * 6.3, c: c.clone() })
  }
  return out
}
export function Woods() {
  const list = useJob('woods', plant, 3), geo = useMemo(() => { const g = blob(2).clone(); return shadeY(g, '#ffffff', -1, 0.7) }, [])
  return list && <Many geo={geo} list={list} material={mat('leaf')} />
}
