// 墙上格子里的小原子模型（第 4、5、6 课）：中间一颗核，外面一圈圈细环，只把最外层的电子画出来；
// 大小按原子半径（或电子层数）定，最外层电子和核之间一支引力箭头，离核越远箭头越细。
import { ForceArrow } from '@/lab-kit'
import { M, type V3 } from './world'

const u = (v: number) => v * M
/** at 中心（画面单位），r 外层半径（m），shells 各层电子数，pull 引力箭头的粗细（0 不画），dim 变暗（不参加比较） */
export function AtomMini({ at, r, shells, pull = 0, dim = false, spin = 0 }: { at: V3; r: number; shells: number[]; pull?: number; dim?: boolean; spin?: number }) {
  const n = shells.length, outer = shells[n - 1], R = u(r)
  const ring = dim ? '#7d868c' : '#b9c4ca'
  return <group position={at}>
    <mesh><sphereGeometry args={[R * 0.14 + u(0.006), 20, 14]} /><meshPhysicalMaterial color="#d2584a" roughness={0.5} clearcoat={0.3} emissive="#5a140e" emissiveIntensity={dim ? 0 : 0.5} /></mesh>
    {shells.map((_, i) => <mesh key={i}><torusGeometry args={[R * (0.3 + 0.7 * (i + 1) / n), u(0.0025), 6, 64]} /><meshBasicMaterial color={i === n - 1 ? (dim ? '#8f989e' : '#7fe3d4') : ring} transparent opacity={dim ? 0.4 : i === n - 1 ? 0.95 : 0.55} toneMapped={false} /></mesh>)}
    {Array.from({ length: outer }, (_, k) => { const a = spin + k / outer * Math.PI * 2 + Math.PI / 2; return <mesh key={k} position={[Math.cos(a) * R, Math.sin(a) * R, 0]}><sphereGeometry args={[u(0.013), 14, 10]} /><meshStandardMaterial color="#ffd23f" emissive="#ffb400" emissiveIntensity={dim ? 0.1 : 0.7} /></mesh> })}
    {pull > 0 && outer === 1 && <ForceArrow tip={[at[0], at[1] + R * 0.2 + u(0.01), at[2] + u(0.01)]} dir={[0, -1, 0]} len={R * 0.75} color="#ffcf5c" thick={pull} />}
  </group>
}
