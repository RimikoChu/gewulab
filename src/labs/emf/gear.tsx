// 检测间里的器材，按实物的尺寸建模（1 = 1 m）：铅酸电池、干电池、台式数字表、大功率铝壳电阻、负载盒、电子负载仪、
// 滑动变阻器、单刀开关、写字板、墙上的显示屏、电池组。每件的原点在底面中心，正面朝 +z。
import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, lathe } from '@/lab-kit'
import { Screen } from './fx'
import { makeBatteryLabel, makeRibs, makeText, makeWinding } from './mats'
import type { V3 } from './physics'

const plastic = (c: string, rough = 0.5) => <meshStandardMaterial color={c} roughness={rough} metalness={0.05} />
const PLATE = <meshStandardMaterial color="#cfd3d4" roughness={0.42} metalness={0.55} />

/** 接线柱：塑料帽加黄铜螺杆 */
export function Post({ color = '#c8302a', h = 0.022, r = 0.0075 }: { color?: string; h?: number; r?: number }) {
  const g = useMemo(() => lathe([[0, 0], [r * 1.25, 0], [r * 1.25, h * 0.18], [r, h * 0.26], [r, h * 0.72], [r * 0.82, h * 0.8], [r * 0.82, h], [0, h]], { segs: 20 }), [r, h])
  return <group>
    <mesh geometry={g} castShadow>{plastic(color, 0.35)}</mesh>
    <mesh position={[0, h + 0.004, 0]}><cylinderGeometry args={[r * 0.32, r * 0.32, 0.008, 10]} /><Metal kind="brass" grain="turned" /></mesh>
  </group>
}

// ---------- 铅酸电池 ----------
/** 12 V 20 A·h 电动车电池：181 × 77 × 167 mm。term：两只端子顶部的位置（相对底面中心） */
export const BAT = { w: 0.181, d: 0.077, h: 0.167, pos: [-0.062, 0.187, 0] as V3, neg: [0.062, 0.187, 0] as V3 }
/** kind：新、旧、没有标签；see：外壳半透明，看得见里面的等效内阻；heat 0–1：侧面示温贴变深 */
export function LeadBattery({ kind = 'old', see = false, heat = -1, glow = 0 }: { kind?: 'new' | 'old' | 'blank'; see?: boolean; heat?: number; glow?: number }) {
  const { w, d, h } = BAT
  const label = makeBatteryLabel(kind)
  const shell = see
    ? <meshPhysicalMaterial color="#3a4048" roughness={0.3} transparent opacity={0.42} depthWrite={false} clearcoat={0.6} />
    : <meshPhysicalMaterial color={kind === 'new' ? '#2c3036' : '#33363a'} roughness={kind === 'old' ? 0.62 : 0.42} clearcoat={kind === 'old' ? 0.05 : 0.4} clearcoatRoughness={0.4} />
  const strip = heat < 0 ? null : new THREE.Color('#e9e1b0').lerp(new THREE.Color('#5b1d10'), Math.min(1, heat))
  return <group>
    {/* 槽体、上盖（略宽一圈）、盖上的凹面 */}
    <RoundedBox args={[w, h - 0.02, d]} radius={0.006} smoothness={3} position={[0, (h - 0.02) / 2, 0]} castShadow receiveShadow renderOrder={see ? 7 : 0}>{shell}</RoundedBox>
    <RoundedBox args={[w + 0.004, 0.022, d + 0.004]} radius={0.005} smoothness={3} position={[0, h - 0.011, 0]} castShadow renderOrder={see ? 7 : 0}>{see ? shell : plastic('#26292d', 0.5)}</RoundedBox>
    {!see && <mesh position={[0, h + 0.0005, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[w - 0.05, d - 0.024]} /><meshStandardMaterial color="#1f2125" roughness={0.65} /></mesh>}
    {/* 两头的竖向加强筋 */}
    {!see && [-1, 1].map(s => [-0.02, 0, 0.02].map(z => <mesh key={`${s}${z}`} position={[s * (w / 2 + 0.001), h * 0.45, z]}><boxGeometry args={[0.003, h * 0.72, 0.006]} />{plastic('#2a2d31', 0.55)}</mesh>))}
    {/* 正面的标签 */}
    {!see && <mesh position={[0, h * 0.44, d / 2 + 0.0008]}><planeGeometry args={[w - 0.016, (w - 0.016) * 0.5625]} /><meshStandardMaterial map={label} roughness={kind === 'old' ? 0.7 : 0.38} /></mesh>}
    {strip && <mesh position={[w / 2 - 0.022, h * 0.14, d / 2 + 0.0012]}><planeGeometry args={[0.03, 0.012]} /><meshStandardMaterial color={strip} roughness={0.4} emissive="#ff3a10" emissiveIntensity={Math.max(0, heat - 0.6) * 0.8} /></mesh>}
    {/* 两只端子：铅柱、螺栓、红黑护套 */}
    {([[BAT.pos, '#c8302a'], [BAT.neg, '#1d1f22']] as [V3, string][]).map(([p, c]) => <group key={c} position={[p[0], h, 0]}>
      <mesh position={[0, 0.006, 0]} castShadow><boxGeometry args={[0.03, 0.012, 0.03]} />{plastic(c, 0.35)}</mesh>
      <mesh position={[0, 0.014, 0]} castShadow><boxGeometry args={[0.012, 0.012, 0.022]} /><meshStandardMaterial color="#8d9196" metalness={0.85} roughness={0.38} /></mesh>
      <mesh position={[0, 0.02, 0]} castShadow><cylinderGeometry args={[0.0055, 0.0055, 0.004, 6]} /><Metal kind="zinc" /></mesh>
    </group>)}
    <mesh position={[BAT.pos[0], h + 0.0015, d / 2 - 0.012]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.014, 0.014]} /><meshBasicMaterial map={makeText(['+'], { w: 64, h: 64, bg: 'transparent', fg: '#d8d8d8', size: 60, weight: 800 })} transparent /></mesh>
    <mesh position={[BAT.neg[0], h + 0.0015, d / 2 - 0.012]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.014, 0.014]} /><meshBasicMaterial map={makeText(['−'], { w: 64, h: 64, bg: 'transparent', fg: '#d8d8d8', size: 60, weight: 800 })} transparent /></mesh>
    {/* 看得见里面时：六个单格的极板组，和一只等效的内阻 r */}
    {see && <>
      {[0, 1, 2, 3, 4, 5].map(i => <mesh key={i} position={[-w / 2 + 0.016 + i * 0.0296, h * 0.42, 0]}><boxGeometry args={[0.024, h * 0.7, d - 0.014]} /><meshStandardMaterial color="#5a5f63" roughness={0.6} transparent opacity={0.35} depthWrite={false} /></mesh>)}
      <group position={[0, h * 0.72, 0]} rotation-z={Math.PI / 2}>
        <mesh castShadow><cylinderGeometry args={[0.009, 0.009, 0.05, 20]} /><meshStandardMaterial color="#d9c79a" roughness={0.5} emissive={COL_R} emissiveIntensity={glow} /></mesh>
        {[-0.014, -0.004, 0.006, 0.016].map(y => <mesh key={y} position={[0, y, 0]}><cylinderGeometry args={[0.0093, 0.0093, 0.0035, 20]} /><meshStandardMaterial color={['#8a4b22', '#1d1d1d', '#a32020', '#c9a44a'][Math.round((y + 0.014) / 0.01)]} roughness={0.5} /></mesh>)}
        {[-1, 1].map(s => <mesh key={s} position={[0, s * 0.034, 0]}><cylinderGeometry args={[0.0012, 0.0012, 0.02, 6]} /><Metal kind="copper" /></mesh>)}
      </group>
    </>}
  </group>
}
const COL_R = '#ff6b3a'

// ---------- 干电池 ----------
export const DRY = { d: { r: 0.0171, h: 0.0615, c: '#1f7a4a', t: 'D' }, aaa: { r: 0.0052, h: 0.0445, c: '#2a4fa8', t: 'AAA' } } as const
/** 一节干电池，竖着放，正极朝上 */
export function DryCell({ size }: { size: 'd' | 'aaa' }) {
  const s = DRY[size]
  const label = useMemo(() => { const t = makeText(['1.5V  ' + (size === 'd' ? '1号' : '7号')], { w: 512, h: 128, bg: s.c, fg: '#f4f4f0', size: 64, weight: 800 }); return t }, [size, s.c])
  const g = useMemo(() => ({
    body: lathe([[0, 0], [s.r * 0.86, 0], [s.r, s.r * 0.12], [s.r, s.h * 0.97], [s.r * 0.86, s.h * 0.985], [s.r * 0.86, s.h], [0, s.h]], { segs: 40 }),
    nub: lathe([[0, 0], [s.r * 0.36, 0], [s.r * 0.36, s.h * 0.05], [s.r * 0.3, s.h * 0.06], [0, s.h * 0.06]], { segs: 24 }),
  }), [s])
  return <group>
    <mesh geometry={g.body} castShadow><Metal kind="steel" grain="turned" /></mesh>
    <mesh position={[0, s.h * 0.5, 0]} castShadow><cylinderGeometry args={[s.r * 1.012, s.r * 1.012, s.h * 0.86, 40, 1, true]} /><meshPhysicalMaterial map={label} roughness={0.35} clearcoat={0.6} /></mesh>
    <mesh geometry={g.nub} position={[0, s.h, 0]} castShadow><Metal kind="chrome" /></mesh>
  </group>
}

// ---------- 台式数字表 ----------
/** 台式数字电压表 / 电流表：240 × 100 × 260 mm，正面一块数码屏、几只按键、红黑两只接线柱。jack：红、黑接线柱的位置 */
export const METER = { w: 0.24, h: 0.1, d: 0.26, red: [0.068, 0.028, 0.142] as V3, black: [0.098, 0.028, 0.142] as V3 }
export function BenchMeter({ value, unit, color = '#7dffb0', name }: { value: string; unit: string; color?: string; name: string }) {
  const { w, h, d } = METER
  return <group>
    {/* 机壳：浅灰的外壳、深灰的前框，底下四只脚 */}
    <RoundedBox args={[w, h, d]} radius={0.008} smoothness={3} position={[0, h / 2 + 0.008, 0]} castShadow receiveShadow><meshPhysicalMaterial color="#d6d9d8" roughness={0.45} clearcoat={0.3} /></RoundedBox>
    <RoundedBox args={[w + 0.006, h + 0.006, 0.016]} radius={0.005} smoothness={3} position={[0, h / 2 + 0.008, d / 2 + 0.004]} castShadow>{plastic('#3a3f44', 0.5)}</RoundedBox>
    {[-1, 1].flatMap(sx => [-1, 1].map(sz => <mesh key={`${sx}${sz}`} position={[sx * (w / 2 - 0.02), 0.004, sz * (d / 2 - 0.03)]}><cylinderGeometry args={[0.009, 0.01, 0.008, 16]} />{plastic('#111', 0.8)}</mesh>))}
    {/* 屏幕：深色玻璃下的数码字 */}
    <mesh position={[-0.035, 0.068, d / 2 + 0.0125]}><planeGeometry args={[0.15, 0.052]} /><meshStandardMaterial color="#0a0f0d" roughness={0.15} /></mesh>
    <Screen lines={[[value, color]]} w={0.142} h={0.044} size={104} position={[-0.035, 0.068, d / 2 + 0.013]} />
    <mesh position={[0.062, 0.078, d / 2 + 0.0125]}><planeGeometry args={[0.04, 0.02]} /><meshBasicMaterial map={makeText([unit], { w: 128, h: 64, bg: '#3a3f44', fg: '#e9ecec', size: 46, weight: 700 })} /></mesh>
    <mesh position={[-0.035, 0.031, d / 2 + 0.0125]}><planeGeometry args={[0.12, 0.016]} /><meshBasicMaterial map={makeText([name], { w: 384, h: 52, bg: '#3a3f44', fg: '#c9ced0', size: 32, weight: 600 })} /></mesh>
    {/* 按键 */}
    {[-0.09, -0.074].map(x => <RoundedBox key={x} args={[0.012, 0.008, 0.006]} radius={0.002} position={[x, 0.031, d / 2 + 0.014]}>{plastic('#5d646a', 0.4)}</RoundedBox>)}
    {/* 接线柱 */}
    <group position={[METER.red[0], 0.028, d / 2 + 0.012]} rotation-x={Math.PI / 2}><Post color="#c8302a" h={0.018} r={0.0065} /></group>
    <group position={[METER.black[0], 0.028, d / 2 + 0.012]} rotation-x={Math.PI / 2}><Post color="#1d1f22" h={0.018} r={0.0065} /></group>
    {/* 散热孔 */}
    <mesh position={[w / 2 + 0.0005, h / 2 + 0.008, -0.03]} rotation-y={Math.PI / 2}><planeGeometry args={[0.14, 0.05]} /><meshStandardMaterial map={makeRibs(10, '#c4c7c6')} roughness={0.5} /></mesh>
  </group>
}

// ---------- 大功率铝壳电阻 ----------
/** 金色铝壳电阻：带散热片的铝外壳，两头有安装耳和焊片。沿 x 放，长 0.1 m。glow 0–1：发热时外壳发红 */
export function PowerResistor({ len = 0.1, glow = 0 }: { len?: number; glow?: number }) {
  const geo = useMemo(() => {
    const s = new THREE.Shape(), W = 0.024, H = 0.022, f = 0.006
    s.moveTo(-W, 0); s.lineTo(W, 0)
    // 截面：中间方腔，两侧各三片散热片
    s.lineTo(W, H * 0.25); s.lineTo(W + f, H * 0.25); s.lineTo(W + f, H * 0.38); s.lineTo(W, H * 0.38)
    s.lineTo(W, H * 0.6); s.lineTo(W + f, H * 0.6); s.lineTo(W + f, H * 0.73); s.lineTo(W, H * 0.73)
    s.lineTo(W * 0.8, H); s.lineTo(-W * 0.8, H); s.lineTo(-W, H * 0.73); s.lineTo(-W - f, H * 0.73); s.lineTo(-W - f, H * 0.6); s.lineTo(-W, H * 0.6)
    s.lineTo(-W, H * 0.38); s.lineTo(-W - f, H * 0.38); s.lineTo(-W - f, H * 0.25); s.lineTo(-W, H * 0.25); s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: len * 0.72, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0008, bevelSegments: 2 })
    g.translate(0, 0, -len * 0.36); g.rotateY(Math.PI / 2); return g
  }, [len])
  const gold = <meshStandardMaterial color="#d3a94b" metalness={0.85} roughness={0.32} emissive="#ff3a10" emissiveIntensity={glow * 0.6} />
  return <group>
    <mesh geometry={geo} castShadow receiveShadow>{gold}</mesh>
    {/* 安装底板（带两个孔的耳） */}
    <mesh position={[0, 0.0015, 0]} castShadow><boxGeometry args={[len, 0.003, 0.05]} />{gold}</mesh>
    {[-1, 1].map(s => <group key={s}>
      <mesh position={[s * (len / 2 - 0.006), 0.0032, 0]}><cylinderGeometry args={[0.003, 0.003, 0.0006, 16]} /><meshStandardMaterial color="#222" /></mesh>
      {/* 两头的封胶和焊片 */}
      <mesh position={[s * len * 0.37, 0.011, 0]}><boxGeometry args={[0.004, 0.016, 0.03]} /><meshStandardMaterial color="#e8e2cf" roughness={0.7} /></mesh>
      <mesh position={[s * (len * 0.37 + 0.009), 0.011, 0]}><boxGeometry args={[0.016, 0.0012, 0.006]} /><Metal kind="brass" /></mesh>
    </group>)}
  </group>
}

// ---------- 负载盒（第 1 课） ----------
/** 灰色铁盒：顶上一只指示灯泡，正面一块电流小屏、一只拨动开关，背后两只输入接线柱。in：输入接线柱的位置 */
export const LOADBOX = { w: 0.2, h: 0.1, d: 0.14, red: [-0.04, 0.115, -0.045] as V3, black: [0.0, 0.115, -0.045] as V3 }
export function LoadBox({ on, amps }: { on: boolean; amps: string }) {
  const { w, h, d } = LOADBOX
  const glass = useMemo(() => lathe([[0, 0], [0.008, 0], [0.008, 0.008], [0.016, 0.022], [0.017, 0.032], [0.013, 0.044], [0, 0.048]], { segs: 32 }), [])
  return <group>
    <RoundedBox args={[w, h, d]} radius={0.006} smoothness={3} position={[0, h / 2, 0]} castShadow receiveShadow><meshPhysicalMaterial color="#5c6a73" roughness={0.42} clearcoat={0.5} /></RoundedBox>
    {/* 前面板 */}
    <mesh position={[0, h / 2, d / 2 + 0.0006]}><planeGeometry args={[w - 0.014, h - 0.014]} /><meshStandardMaterial color="#d5d8d6" roughness={0.5} metalness={0.3} /></mesh>
    <mesh position={[0, h - 0.018, d / 2 + 0.001]}><planeGeometry args={[0.14, 0.018]} /><meshBasicMaterial map={makeText(['负载盒 5.5 Ω'], { w: 512, h: 66, bg: '#d5d8d6', fg: '#2f3438', size: 42, weight: 700 })} /></mesh>
    <Screen lines={[[on ? amps : '0.00', on ? '#ffd34d' : '#536059']]} w={0.07} h={0.03} size={120} position={[-0.04, 0.046, d / 2 + 0.0012]} />
    <mesh position={[0.012, 0.046, d / 2 + 0.0012]}><planeGeometry args={[0.014, 0.014]} /><meshBasicMaterial map={makeText(['A'], { w: 64, h: 64, bg: '#d5d8d6', fg: '#2f3438', size: 50, weight: 700 })} /></mesh>
    {/* 拨动开关 */}
    <mesh position={[0.06, 0.046, d / 2 + 0.003]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.009, 0.009, 0.006, 20]} /><Metal kind="chrome" /></mesh>
    <mesh position={[0.06, 0.046 + (on ? 0.006 : -0.006), d / 2 + 0.012]} rotation-x={Math.PI / 2 + (on ? -0.5 : 0.5)}><cylinderGeometry args={[0.0022, 0.0028, 0.022, 12]} /><Metal kind="chrome" /></mesh>
    {/* 灯座和灯泡 */}
    <group position={[0.05, h, -0.01]}>
      <mesh castShadow><cylinderGeometry args={[0.014, 0.016, 0.014, 24]} /><Metal kind="aluminum" grain="turned" /></mesh>
      <mesh geometry={glass} position={[0, 0.014, 0]} renderOrder={6}><meshPhysicalMaterial color="#fff8e6" roughness={0.05} transparent opacity={on ? 0.7 : 0.25} emissive="#ffcc66" emissiveIntensity={on ? 2.4 : 0} depthWrite={false} toneMapped={!on} /></mesh>
      {on && <pointLight position={[0, 0.04, 0]} intensity={0.5} distance={0.6} color="#ffd27a" />}
    </group>
    {/* 背后的输入接线柱 */}
    <group position={LOADBOX.red}><Post color="#c8302a" h={0.016} r={0.006} /></group>
    <group position={LOADBOX.black}><Post color="#1d1f22" h={0.016} r={0.006} /></group>
  </group>
}

// ---------- 电子负载仪（第 3、5 课） ----------
/** 机架式电子负载：430 × 130 × 360 mm。lines：大屏上的几行字。term：红黑大接线端子的位置 */
export const ELOAD = { w: 0.43, h: 0.13, d: 0.36, red: [0.13, 0.032, 0.19] as V3, black: [0.175, 0.032, 0.19] as V3 }
export function ElectronicLoad({ lines }: { lines: [string, string?][] }) {
  const { w, h, d } = ELOAD
  return <group>
    <RoundedBox args={[w, h, d]} radius={0.006} smoothness={3} position={[0, h / 2 + 0.01, 0]} castShadow receiveShadow><meshPhysicalMaterial color="#c9cdcf" roughness={0.42} clearcoat={0.25} metalness={0.35} /></RoundedBox>
    {/* 前面板和两侧的提手耳 */}
    <RoundedBox args={[w + 0.02, h + 0.004, 0.012]} radius={0.004} smoothness={3} position={[0, h / 2 + 0.01, d / 2 + 0.004]} castShadow><meshStandardMaterial color="#2e3337" roughness={0.45} metalness={0.3} /></RoundedBox>
    {[-1, 1].map(s => <group key={s} position={[s * (w / 2 + 0.003), h / 2 + 0.01, d / 2 + 0.03]}>
      {[-1, 1].map(k => <mesh key={k} position={[0, k * 0.04, -0.012]}><boxGeometry args={[0.012, 0.012, 0.03]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
      <mesh><boxGeometry args={[0.012, 0.092, 0.012]} /><Metal kind="aluminum" grain="brushed" /></mesh>
    </group>)}
    {/* 大屏 */}
    <mesh position={[-0.085, 0.085, d / 2 + 0.0106]}><planeGeometry args={[0.2, 0.09]} /><meshStandardMaterial color="#05080a" roughness={0.1} /></mesh>
    <Screen lines={lines} w={0.19} h={0.082} size={52} bg="#06121a" position={[-0.085, 0.085, d / 2 + 0.011]} />
    <mesh position={[-0.085, 0.026, d / 2 + 0.0106]}><planeGeometry args={[0.2, 0.018]} /><meshBasicMaterial map={makeText(['直流电子负载  CC / CR'], { w: 512, h: 46, bg: '#2e3337', fg: '#b9c0c4', size: 28, weight: 600, align: 'left' })} /></mesh>
    {/* 数字键 */}
    {[0, 1, 2].flatMap(r => [0, 1, 2].map(c => <RoundedBox key={`${r}${c}`} args={[0.016, 0.012, 0.006]} radius={0.002} position={[0.06 + c * 0.021, 0.11 - r * 0.018, d / 2 + 0.012]}>{plastic(r === 0 && c === 2 ? '#2f7fbf' : '#50575d', 0.45)}</RoundedBox>))}
    {/* 旋钮 */}
    <group position={[0.165, 0.092, d / 2 + 0.01]} rotation-x={Math.PI / 2}>
      <mesh castShadow><cylinderGeometry args={[0.019, 0.021, 0.022, 32]} />{plastic('#1b1e21', 0.35)}</mesh>
      <mesh position={[0, -0.0115, 0]}><cylinderGeometry args={[0.012, 0.012, 0.002, 24]} /><Metal kind="aluminum" grain="turned" /></mesh>
    </group>
    {/* 大接线端子 */}
    {([[ELOAD.red, '#c8302a'], [ELOAD.black, '#1d1f22']] as [V3, string][]).map(([p, c]) => <group key={c} position={[p[0], p[1], d / 2 + 0.01]} rotation-x={Math.PI / 2}><Post color={c} h={0.028} r={0.011} /></group>)}
    {/* 背后的风扇格栅 */}
    <mesh position={[0, h / 2 + 0.01, -d / 2 - 0.001]} rotation-y={Math.PI}><circleGeometry args={[0.045, 32]} /><meshStandardMaterial map={makeRibs(12, '#3a3f43')} roughness={0.6} /></mesh>
    {[-1, 1].flatMap(sx => [-1, 1].map(sz => <mesh key={`${sx}${sz}`} position={[sx * (w / 2 - 0.03), 0.005, sz * (d / 2 - 0.04)]}><cylinderGeometry args={[0.012, 0.013, 0.01, 16]} />{plastic('#111', 0.8)}</mesh>))}
  </group>
}

// ---------- 滑动变阻器（第 4 课） ----------
/** 瓷管绕线式滑动变阻器：瓷管长 0.3 m，沿 x 放。pos 0–1：滑片从左端（接入电阻最大）到右端。a、c：左下、右下接线柱；bar：滑杆右端接线柱 */
export const RHEO_G = { L: 0.3, r: 0.028, y: 0.06, a: [-0.172, 0.03, 0.035] as V3, bar: [0.172, 0.125, 0] as V3 }
export function Rheostat({ pos, hot = 0 }: { pos: number; hot?: number }) {
  const { L, r, y } = RHEO_G
  const wind = useMemo(() => { const t = makeWinding(90, [182, 176, 168]).clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.rotation = Math.PI / 2; t.repeat.set(1, 1); t.needsUpdate = true; return t }, [])
  const sx = -L / 2 + 0.02 + pos * (L - 0.04)
  return <group>
    {/* 两块端板（钢板折成 L 形） */}
    {[-1, 1].map(s => <group key={s} position={[s * (L / 2 + 0.012), 0, 0]}>
      <mesh position={[0, 0.07, 0]} castShadow><boxGeometry args={[0.004, 0.14, 0.07]} /><Metal kind="steel" grain="brushed" /></mesh>
      <mesh position={[s * -0.012, 0.002, 0]} castShadow><boxGeometry args={[0.028, 0.004, 0.07]} /><Metal kind="steel" grain="brushed" /></mesh>
    </group>)}
    {/* 瓷管和上面绕的电阻丝 */}
    <mesh position={[0, y, 0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[r, r, L, 40]} /><meshStandardMaterial map={wind} color="#d9d2c4" roughness={0.45} metalness={0.5} emissive="#ff3a10" emissiveIntensity={hot} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * (L / 2 + 0.003), y, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[r * 0.9, r * 0.9, 0.008, 32]} /><meshStandardMaterial color="#f1ece0" roughness={0.3} /></mesh>)}
    {/* 方形滑杆 */}
    <mesh position={[0, 0.125, 0]} castShadow><boxGeometry args={[L + 0.03, 0.009, 0.009]} /><Metal kind="brass" grain="brushed" /></mesh>
    {/* 滑片：套在滑杆上的铜块，下面压着电阻丝的弹片，上面一只黑色手柄 */}
    <group name="slider" position={[sx, 0, 0]}>
      <RoundedBox args={[0.028, 0.02, 0.024]} radius={0.003} position={[0, 0.125, 0]} castShadow><Metal kind="brass" grain="cast" /></RoundedBox>
      <mesh position={[0, 0.1, 0.006]} rotation-x={0.2}><boxGeometry args={[0.01, 0.038, 0.002]} /><Metal kind="copper" /></mesh>
      <mesh position={[0, 0.152, 0]} castShadow><cylinderGeometry args={[0.009, 0.007, 0.03, 20]} />{plastic('#16181b', 0.35)}</mesh>
      <mesh position={[0, 0.17, 0]}><sphereGeometry args={[0.011, 20, 14]} />{plastic('#16181b', 0.35)}</mesh>
    </group>
    {/* 接线柱：瓷管两端下面各一只，滑杆两端各一只 */}
    {[-1, 1].map(s => <group key={s} position={[s * 0.172, 0.0, 0.035]}><Post color="#2b2b2b" h={0.03} r={0.006} /></group>)}
    {[-1, 1].map(s => <group key={s} position={[s * 0.172, 0.129, 0]}><Post color="#2b2b2b" h={0.016} r={0.005} /></group>)}
    <mesh position={[0, 0.002, 0]} receiveShadow><boxGeometry args={[L + 0.07, 0.004, 0.09]} /><meshStandardMaterial color="#3d3b37" roughness={0.8} /></mesh>
  </group>
}

// ---------- 单刀开关 ----------
/** 胶木底座上的单刀开关，沿 x 放，长 0.11 m。closed 0–1：刀片从竖起到合上。a、b：两头的接线柱 */
export const KNIFE = { a: [-0.045, 0.022, 0] as V3, b: [0.045, 0.022, 0] as V3 }
export function KnifeSwitch({ closed }: { closed: number }) {
  return <group>
    <RoundedBox args={[0.12, 0.012, 0.05]} radius={0.003} position={[0, 0.006, 0]} castShadow receiveShadow><meshPhysicalMaterial color="#3b2a20" roughness={0.35} clearcoat={0.6} /></RoundedBox>
    {[-1, 1].map(s => <group key={s} position={[s * 0.045, 0.012, 0]}><Post color="#2b2b2b" h={0.012} r={0.005} /></group>)}
    {/* 铰链座和静触头 */}
    <mesh position={[-0.025, 0.02, 0]}><boxGeometry args={[0.008, 0.016, 0.014]} /><Metal kind="copper" /></mesh>
    <mesh position={[0.03, 0.02, 0]}><boxGeometry args={[0.008, 0.016, 0.014]} /><Metal kind="copper" /></mesh>
    {/* 刀片和手柄：绕铰链转 */}
    <group position={[-0.025, 0.026, 0]} rotation-z={-(1 - closed) * 1.25}>
      <mesh position={[0.03, 0, 0]} castShadow><boxGeometry args={[0.06, 0.003, 0.01]} /><Metal kind="copper" grain="brushed" /></mesh>
      <mesh position={[0.068, 0, 0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.006, 0.0075, 0.024, 16]} />{plastic('#16181b', 0.35)}</mesh>
    </group>
  </group>
}

// ---------- 墙上的显示屏 ----------
/** 挂在墙上的显示器：窄边框，下面一根壁挂支臂。tex：屏上画的东西（各课自己画） */
export function WallScreen({ w, h, tex }: { w: number; h: number; tex: THREE.Texture }) {
  return <group>
    <RoundedBox args={[w + 0.03, h + 0.03, 0.03]} radius={0.006} smoothness={3} castShadow><meshStandardMaterial color="#1a1c1f" roughness={0.4} metalness={0.3} /></RoundedBox>
    <mesh position={[0, 0, 0.0155]}><planeGeometry args={[w, h]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    <mesh position={[0, 0, -0.05]}><boxGeometry args={[0.12, 0.12, 0.06]} /><Metal kind="steel" grain="brushed" /></mesh>
  </group>
}

// ---------- 写字板 ----------
/** 硬纸板写字板，顶上一只金属夹；纸上画什么由 paper 给（第 4 课的坐标纸和表格） */
export function Clipboard({ paper }: { paper: THREE.Texture }) {
  return <group>
    <RoundedBox args={[0.23, 0.006, 0.32]} radius={0.002} position={[0, 0.003, 0]} castShadow receiveShadow><meshStandardMaterial color="#8a6a44" roughness={0.8} /></RoundedBox>
    <mesh position={[0, 0.0065, 0.012]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.21, 0.28]} /><meshStandardMaterial map={paper} roughness={0.85} /></mesh>
    <RoundedBox args={[0.1, 0.012, 0.03]} radius={0.004} position={[0, 0.01, -0.145]} castShadow><Metal kind="stainless" grain="brushed" /></RoundedBox>
  </group>
}

// ---------- 电池组（四只串联，装在带提手的盒子里） ----------
/** 电动车电池盒：360 × 175 × 200 mm，顶上提手和一对输出端子。out：正负输出端的位置 */
export const PACKBOX = { w: 0.36, h: 0.2, d: 0.175, pos: [-0.12, 0.215, 0.04] as V3, neg: [-0.075, 0.215, 0.04] as V3 }
export function PackBox({ open = false, tint = '#22303c' }: { open?: boolean; tint?: string }) {
  const { w, h, d } = PACKBOX
  return <group>
    {open
      ? <>{/* 打开的盒子：看得见四只电池 */}
        <mesh position={[0, 0.004, 0]} receiveShadow><boxGeometry args={[w, 0.008, d]} />{plastic(tint, 0.5)}</mesh>
        {[[-1, 0], [1, 0], [0, -1], [0, 1]].map(([sx, sz], i) => <mesh key={i} position={[sx * w / 2, h / 2, sz * d / 2]}><boxGeometry args={[sx ? 0.006 : w, h, sz ? 0.006 : d]} />{plastic(tint, 0.5)}</mesh>)}
        {[0, 1, 2, 3].map(i => <group key={i} position={[-w / 2 + 0.045 + i * 0.09, 0.006, 0]} rotation-y={Math.PI / 2} scale={[0.95, 0.95, 0.46]}><LeadBattery kind="new" /></group>)}
      </>
      : <RoundedBox args={[w, h, d]} radius={0.012} smoothness={4} position={[0, h / 2, 0]} castShadow receiveShadow><meshPhysicalMaterial color={tint} roughness={0.4} clearcoat={0.5} /></RoundedBox>}
    {!open && <>
      <mesh position={[0, h * 0.5, d / 2 + 0.0006]}><planeGeometry args={[w * 0.6, h * 0.24]} /><meshBasicMaterial map={makeText(['48V 20Ah'], { w: 512, h: 128, bg: '#e3a21a', fg: '#16181a', size: 84, weight: 800 })} /></mesh>
      {/* 提手 */}
      {[-1, 1].map(s => <mesh key={s} position={[s * 0.06 + 0.06, h + 0.018, 0]} castShadow><boxGeometry args={[0.012, 0.036, 0.022]} />{plastic('#15181b', 0.4)}</mesh>)}
      <mesh position={[0.06, h + 0.038, 0]} castShadow><boxGeometry args={[0.13, 0.012, 0.024]} />{plastic('#15181b', 0.4)}</mesh>
      {([[PACKBOX.pos, '#c8302a'], [PACKBOX.neg, '#1d1f22']] as [V3, string][]).map(([p, c]) => <group key={c} position={[p[0], h, p[2]]}><Post color={c} h={0.016} r={0.007} /></group>)}
    </>}
  </group>
}

/** 一块胶木小板，上面两只待测电阻（A、B），各带两只接线柱。ends：A、B 两端接线柱的位置 */
export const RBOARD = { A: [[-0.07, 0.022, 0.025], [-0.07, 0.022, -0.025]] as V3[], B: [[0.07, 0.022, 0.025], [0.07, 0.022, -0.025]] as V3[] }
export function ResistorBoard() {
  return <group>
    <RoundedBox args={[0.22, 0.01, 0.1]} radius={0.003} position={[0, 0.005, 0]} castShadow receiveShadow><meshPhysicalMaterial color="#2f2a24" roughness={0.4} clearcoat={0.5} /></RoundedBox>
    {(['A', 'B'] as const).map(k => {
      const x = k === 'A' ? -0.07 : 0.07
      return <group key={k}>
        <group position={[x, 0.018, 0]} rotation-x={Math.PI / 2}>
          <mesh castShadow><cylinderGeometry args={[0.008, 0.008, 0.032, 24]} /><meshStandardMaterial color={k === 'A' ? '#cbb68a' : '#8fb2c9'} roughness={0.5} /></mesh>
          {[-0.008, 0, 0.008].map((y, i) => <mesh key={y} position={[0, y, 0]}><cylinderGeometry args={[0.0083, 0.0083, 0.003, 24]} /><meshStandardMaterial color={['#8a4b22', '#2a8a3a', '#1d1d1d'][i]} roughness={0.5} /></mesh>)}
        </group>
        {[1, -1].map(s => <group key={s} position={[x, 0.01, s * 0.032]}><Post color="#2b2b2b" h={0.012} r={0.005} /></group>)}
        <mesh position={[x - 0.03, 0.0102, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.022, 0.022]} /><meshBasicMaterial map={makeText([k], { w: 64, h: 64, bg: '#2f2a24', fg: '#f1ece0', size: 52, weight: 800 })} /></mesh>
      </group>
    })}
  </group>
}

/** 一只圆形旋钮选择开关（第 2 课换电阻用）：底板、四个挡位刻线、指针旋钮。at 0–3：指着第几挡 */
export function RotarySelector({ at, labels }: { at: number; labels: string[] }) {
  const ang = (i: number) => Math.PI * (0.8 - i * 0.6 / (labels.length - 1))
  return <group>
    <RoundedBox args={[0.13, 0.012, 0.11]} radius={0.004} position={[0, 0.006, 0]} castShadow receiveShadow><meshStandardMaterial color="#e1e3e1" roughness={0.5} metalness={0.25} /></RoundedBox>
    {labels.map((l, i) => { const a = ang(i); return <mesh key={l} position={[Math.cos(a) * 0.042, 0.0125, -Math.sin(a) * 0.042]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.03, 0.012]} /><meshBasicMaterial map={makeText([l], { w: 192, h: 76, bg: '#e1e3e1', fg: '#2a2f33', size: 48, weight: 700 })} /></mesh> })}
    <group position={[0, 0.012, 0]} rotation-y={ang(at) - Math.PI / 2}>
      <mesh castShadow><cylinderGeometry args={[0.02, 0.022, 0.018, 32]} />{plastic('#1b1e21', 0.35)}</mesh>
      <mesh position={[0, 0.0095, -0.012]}><boxGeometry args={[0.004, 0.002, 0.018]} /><meshBasicMaterial color="#f2f2ee" /></mesh>
    </group>
  </group>
}
