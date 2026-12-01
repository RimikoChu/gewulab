// 闭合电路 · 第 2 课的器材：工作台第 2 格的负载台。左边一只外壳半透明的旧电池（里面画出等效的内阻 r），一只单刀开关，
// 一只转换开关选四只金色铝壳电阻里的一只接入；右边叠放着数字电流表和电压表；台面后面的墙上一块显示屏画“电势升降图”。
import { useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import type * as THREE from 'three'
import { BAT, BenchMeter, KnifeSwitch, LeadBattery, METER, PowerResistor, RotarySelector, WallScreen } from './gear'
import { Cable, Flow, droop } from './fx'
import { BENCH, BZ, COL, ROOM, ST } from './layout'
import { FONT, canvas, makeText, tex } from './mats'
import { R2, fx, type V3 } from './physics'

export const P2 = { bat: [-0.34, 0, 0.06] as V3, knife: [-0.1, 0, 0.16] as V3, sel: [0.06, 0, 0.15] as V3, plate: [0.2, 0, -0.06] as V3, meters: [0.5, 0, -0.04] as V3, wall: [0.02, 0.43, ROOM.z0 + 0.06 - BZ] as V3 }
/** 四只电阻在散热板上的位置（2 × 2） */
const RPOS: V3[] = [[-0.07, 0.012, -0.05], [0.07, 0.012, -0.05], [-0.07, 0.012, 0.05], [0.07, 0.012, 0.05]]
const MROT = -0.38
export const SEG_NAMES = ['电池内部升高', '内阻上降落', '负载上降落'] as const

/** 墙上显示屏画的电势升降图：横轴沿回路走一圈，纵轴是电势（以负极为 0）。hl：高亮哪一段（0 电池升高、1 内阻、2 负载） */
function drawLoop(g: CanvasRenderingContext2D, W: number, H: number, on: boolean, E: number, Ui: number, U: number, R: number, hl: number) {
  g.fillStyle = '#0b1218'; g.fillRect(0, 0, W, H)
  const L = 120, Rr = W - 40, yb = H - 70, k = 300 / 12
  const xs = [L, L + 140, L + 220, L + 380, L + 560, Rr]   // 负极 | 电池升高 | 内阻 | 导线 | 负载 | 导线回到负极
  const ys = on ? [yb, yb - E * k, yb - (E - Ui) * k, yb - (E - Ui) * k, yb, yb] : [yb, yb - E * k, yb - E * k, yb - E * k, yb - E * k, yb]
  // 刻度
  g.font = `500 22px ${FONT}`; g.textAlign = 'right'; g.textBaseline = 'middle'
  for (let v = 0; v <= 12; v += 3) { const y = yb - v * k; g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1; g.beginPath(); g.moveTo(L, y); g.lineTo(Rr, y); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillText(`${v} V`, L - 12, y) }
  g.fillStyle = 'rgba(255,255,255,0.7)'; g.textAlign = 'left'; g.fillText('电势', L - 100, 30)
  // 底下标出每一段是什么
  const names = ['电池（E）', '内阻 r', '导线', `负载 R = ${R} Ω`, '导线']
  g.textAlign = 'center'; g.font = `600 22px ${FONT}`
  for (let i = 0; i < 5; i++) { g.fillStyle = (i === 0 && hl === 0) || (i === 1 && hl === 1) || (i === 3 && hl === 2) ? '#ffe9a8' : 'rgba(255,255,255,0.55)'; g.fillText(names[i], (xs[i] + xs[i + 1]) / 2, yb + 34) }
  g.fillStyle = 'rgba(92,200,255,0.10)'; g.fillRect(xs[0], 40, xs[2] - xs[0], yb - 40)
  g.fillStyle = 'rgba(255,255,255,0.4)'; g.font = `500 20px ${FONT}`; g.fillText('电池内部', (xs[0] + xs[2]) / 2, 58)
  // 折线：每段一种颜色
  const seg = (i: number, c: string, w: number) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(xs[i], ys[i]); g.lineTo(xs[i + 1], ys[i + 1]); g.stroke() }
  seg(0, COL.up, hl === 0 ? 11 : 7); seg(1, on ? COL.down : COL.up, hl === 1 ? 11 : 7); seg(2, 'rgba(255,255,255,0.6)', 5); seg(3, on ? COL.down : 'rgba(255,255,255,0.6)', hl === 2 ? 11 : on ? 7 : 5); seg(4, 'rgba(255,255,255,0.6)', 5)
  if (!on) { g.strokeStyle = 'rgba(255,255,255,0.3)'; g.setLineDash([10, 8]); g.lineWidth = 3; g.beginPath(); g.moveTo(xs[4], ys[4]); g.lineTo(xs[4], yb); g.stroke(); g.setLineDash([]) }
  // 读数
  g.font = `800 28px ${FONT}`; g.textAlign = 'left'
  g.fillStyle = COL.up; g.fillText(`升高 E = ${fx(E, 1)} V`, xs[0] + 8, ys[1] - 26)
  if (on) {
    g.fillStyle = COL.down; g.fillText(`降 Ir = ${fx(Ui, 2)} V`, xs[1] + 6, ys[1] + 34)
    g.textAlign = 'right'; g.fillText(`降 IR = ${fx(U, 2)} V`, xs[4] - 10, (ys[3] + yb) / 2 - 10)
  } else { g.fillStyle = 'rgba(255,255,255,0.6)'; g.textAlign = 'right'; g.fillText('开关断开：没有电流', xs[4] - 10, ys[3] + 40) }
}

/** R：接入哪一只电阻；on：开关闭合；I、Ui、U：电流、内电压、路端电压（由计算核心算好）；hl：高亮哪一段；onPick：点了屏上的哪一段 */
export function Rig2({ R = 23.5, on = false, I = 0, Ui = 0, U = 0, E = 12, hl = -1, onPick }: { R?: number; on?: boolean; I?: number; Ui?: number; U?: number; E?: number; hl?: number; onPick?: (k: number) => void }) {
  const W = 960, H = 500
  const scr = useMemo(() => { const { c } = canvas(W, H); return tex(c, true, false) }, [])
  const live = useRef({ on, E, Ui, U, R, hl }); live.current = { on, E, Ui, U, R, hl }
  const key = useRef('')
  useFrame(() => {
    const L = live.current, k = JSON.stringify(L); if (k === key.current) return; key.current = k
    drawLoop((scr.image as HTMLCanvasElement).getContext('2d')!, W, H, L.on, L.E, L.Ui, L.U, L.R, L.hl); scr.needsUpdate = true
  })
  const pick = (e: ThreeEvent<MouseEvent>) => { if (!onPick || !e.uv) return; e.stopPropagation(); const x = e.uv.x * W; onPick(x < 260 ? 0 : x < 340 ? 1 : x > 500 && x < 680 ? 2 : -1) }
  const idx = R2.indexOf(R as never)
  const b = P2.bat, top = BAT.h
  const posT: V3 = [b[0] + BAT.pos[0], top + 0.02, b[2]], negT: V3 = [b[0] + BAT.neg[0], top + 0.02, b[2]]
  const k1: V3 = [P2.knife[0] - 0.045, 0.026, P2.knife[2]], k2: V3 = [P2.knife[0] + 0.045, 0.026, P2.knife[2]]
  const sel: V3 = [P2.sel[0], 0.02, P2.sel[2] - 0.04]
  const rp = RPOS[Math.max(0, idx)], r1: V3 = [P2.plate[0] + rp[0] - 0.045, 0.024, P2.plate[2] + rp[2]], r2: V3 = [P2.plate[0] + rp[0] + 0.045, 0.024, P2.plate[2] + rp[2]]
  const c = Math.cos(MROT), s = Math.sin(MROT)
  const jack = (j: V3, up: number): V3 => [P2.meters[0] + j[0] * c + j[2] * s, j[1] + 0.008 + up, P2.meters[2] - j[0] * s + j[2] * c]
  const aR = jack(METER.red, 0), aB = jack(METER.black, 0), vR = jack(METER.red, 0.116), vB = jack(METER.black, 0.116)
  // 电流走的路（画光点用）：正极 → 开关 → 电流表 → 转换开关 → 电阻 → 负极
  const path: V3[] = [posT, [posT[0], posT[1] + 0.03, posT[2] + 0.06], k1, k2, aR, aB, sel, r1, r2, [negT[0] + 0.1, 0.06, negT[2] - 0.08], negT]
  return <group position={[ST.l2, BENCH.top, BZ]}>
    <group position={P2.bat}><LeadBattery kind="old" see glow={hl === 1 ? 4 : on ? 1.2 : 0} /></group>
    {hl === 0 && <mesh position={[b[0], top / 2, b[2]]}><boxGeometry args={[BAT.w + 0.02, top + 0.02, BAT.d + 0.02]} /><meshBasicMaterial color={COL.up} transparent opacity={0.22} depthWrite={false} toneMapped={false} /></mesh>}
    <group position={P2.knife}><KnifeSwitch closed={on ? 1 : 0} /></group>
    <group position={P2.sel}><RotarySelector at={Math.max(0, idx)} labels={R2.map(String)} /></group>
    {/* 散热板和四只铝壳电阻 */}
    <group position={P2.plate}>
      <RoundedBox args={[0.32, 0.012, 0.22]} radius={0.003} position={[0, 0.006, 0]} castShadow receiveShadow><meshStandardMaterial color="#9aa3a8" roughness={0.4} metalness={0.8} /></RoundedBox>
      {RPOS.map((p, i) => <group key={i} position={p}>
        <PowerResistor glow={i === idx && hl === 2 ? 1.2 : on && i === idx ? 0.25 + Math.min(0.5, I * 0.15) : 0} />
        <mesh position={[0, 0.0235, 0.036]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.05, 0.014]} /><meshBasicMaterial map={makeText([`${R2[i]} Ω`], { w: 192, h: 54, bg: i === idx ? '#ffd34d' : '#2a2f33', fg: i === idx ? '#2a2000' : '#e9ecec', size: 40, weight: 800 })} /></mesh>
      </group>)}
    </group>
    {/* 叠放的两台表：下面电流表、上面电压表 */}
    <group position={P2.meters} rotation-y={MROT}>
      <BenchMeter value={on ? fx(I, 2) : '0.00'} unit="A" name="数字电流表" color="#ffd34d" />
      <group position={[0, METER.h + 0.016, 0]}><BenchMeter value={fx(on ? U : E, 2)} unit="V" name="数字电压表" /></group>
    </group>
    <group position={P2.wall}>
      <WallScreen w={0.72} h={0.375} tex={scr as unknown as THREE.Texture} />
      <mesh position={[0, 0, 0.017]} onClick={pick}><planeGeometry args={[0.72, 0.375]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </group>
    {/* 导线：粗的是主回路，细的是电压表的线 */}
    <Cable pts={droop(posT, k1, 0.02, 0.015)} r={0.0035} color="#b3261e" />
    <Cable pts={droop(k2, aR, 0.03)} r={0.0035} color="#b3261e" />
    <Cable pts={droop(aB, sel, 0.03)} r={0.0035} color="#b3261e" />
    <Cable pts={droop(sel, r1, 0.02)} r={0.0035} color="#b3261e" />
    <Cable pts={droop(r2, negT, 0.03, 0.015)} r={0.0035} color="#202226" />
    <Cable pts={droop(vR, [posT[0] + 0.012, posT[1], posT[2] - 0.012], 0.06)} r={0.0025} color="#e05a4a" />
    <Cable pts={droop(vB, [negT[0] - 0.012, negT[1], negT[2] - 0.012], 0.06)} r={0.0025} color="#3a3d40" />
    <Flow pts={path} n={22} speed={on ? 0.06 + I * 0.08 : 0} color={COL.cur} size={0.0055} on={on} />
  </group>
}
