// 闭合电路 · 第 4 课的器材：工作台第 4 格的伏安法台。一只没有标签的待测电池、单刀开关、大功率滑动变阻器、数字电流表；
// 数字电压表接在电池两端；右前方一块写字板，坐标纸上每测一组就填一行、落一个点。滑片可以直接拖。
import { useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { BAT, BenchMeter, Clipboard, KNIFE, KnifeSwitch, LeadBattery, METER, RHEO_G, Rheostat } from './gear'
import { Cable, Flow, droop } from './fx'
import { BENCH, BZ, COL, ST } from './layout'
import { FONT, canvas, tex } from './mats'
import { fx, type V3 } from './physics'

export const P4 = { bat: [-0.34, 0, 0.06] as V3, knife: [-0.18, 0, 0.24] as V3, rheo: [0.1, 0, 0.04] as V3, amm: [0.4, 0, -0.04] as V3, volt: [-0.1, 0, -0.14] as V3, board: [0.17, 0, 0.26] as V3 }

/** 坐标纸：上半是六行表格，下半是 U–I 小图（纵轴从 10 V 画起） */
function drawPaper(g: CanvasRenderingContext2D, rows: [number, number][]) {
  const W = 420, H = 560
  g.fillStyle = '#f7f5ee'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#333'; g.font = `600 24px ${FONT}`; g.textAlign = 'left'; g.fillText('待测电池', 24, 40)
  g.font = `500 20px ${FONT}`; g.fillText('I / A', 60, 80); g.fillText('U / V', 200, 80)
  g.strokeStyle = '#999'; g.lineWidth = 1
  for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(24, 90 + i * 30); g.lineTo(W - 24, 90 + i * 30); g.stroke() }
  g.fillStyle = '#1f3a8a'; g.font = `500 22px "Comic Sans MS", ${FONT}`
  rows.forEach(([I, U], i) => { g.fillText(`${i + 1}`, 30, 112 + i * 30); g.fillText(fx(I, 2), 60, 112 + i * 30); g.fillText(fx(U, 2), 200, 112 + i * 30) })
  // 小方格纸
  const x0 = 50, y0 = 300, w = 340, h = 230
  for (let i = 0; i <= 34; i++) { g.strokeStyle = i % 5 ? 'rgba(220,120,90,0.25)' : 'rgba(220,120,90,0.55)'; g.beginPath(); g.moveTo(x0 + i * 10, y0); g.lineTo(x0 + i * 10, y0 + h); g.stroke() }
  for (let j = 0; j <= 23; j++) { g.strokeStyle = j % 5 ? 'rgba(220,120,90,0.25)' : 'rgba(220,120,90,0.55)'; g.beginPath(); g.moveTo(x0, y0 + j * 10); g.lineTo(x0 + w, y0 + j * 10); g.stroke() }
  const X = (I: number) => x0 + I / 3.4 * w, Y = (U: number) => y0 + h - (U - 10) / 2.3 * h
  g.fillStyle = '#1f3a8a'
  rows.forEach(([I, U]) => { g.beginPath(); g.arc(X(I), Y(U), 4.5, 0, 7); g.fill() })
}

/** n：记了几组；pos：滑片位置 0–1；on：开关闭合；I：电流（光点快慢）；volts、amps：两只表的读数；rows：写字板上的数；onDrag：拖滑片 */
export function Rig4({ pos = 0, on = false, I = 0, volts = '0.00', amps = '0.00', rows = [], onDrag }: { pos?: number; on?: boolean; I?: number; volts?: string; amps?: string; rows?: [number, number][]; onDrag?: (p: number | null) => void }) {
  const paper = useMemo(() => { const { c } = canvas(420, 560); return tex(c, true, false) }, [])
  const key = JSON.stringify(rows)
  useMemo(() => { drawPaper((paper.image as HTMLCanvasElement).getContext('2d')!, rows); paper.needsUpdate = true }, [key])   // eslint-disable-line react-hooks/exhaustive-deps
  // 滑片匀速移到目标位置
  const shown = useRef(pos)
  useFrame((_, dt) => { const d = pos - shown.current; shown.current += Math.sign(d) * Math.min(Math.abs(d), Math.min(dt, 1 / 30) * 0.8) })
  const b = P4.bat, posT: V3 = [b[0] + BAT.pos[0], BAT.h + 0.02, b[2]], negT: V3 = [b[0] + BAT.neg[0], BAT.h + 0.02, b[2]]
  const k1: V3 = [P4.knife[0] + KNIFE.a[0], KNIFE.a[1] + 0.004, P4.knife[2]], k2: V3 = [P4.knife[0] + KNIFE.b[0], KNIFE.b[1] + 0.004, P4.knife[2]]
  const aR: V3 = [P4.amm[0] + METER.red[0], METER.red[1] + 0.008, P4.amm[2] + METER.red[2]], aB: V3 = [P4.amm[0] + METER.black[0], METER.black[1] + 0.008, P4.amm[2] + METER.black[2]]
  const vR: V3 = [P4.volt[0] + METER.red[0], METER.red[1] + 0.008, P4.volt[2] + METER.red[2]], vB: V3 = [P4.volt[0] + METER.black[0], METER.black[1] + 0.008, P4.volt[2] + METER.black[2]]
  const rc: V3 = [P4.rheo[0] + 0.172, 0.034, P4.rheo[2] + 0.035], rbar: V3 = [P4.rheo[0] - 0.172, 0.15, P4.rheo[2]]
  const path: V3[] = [posT, k1, k2, aR, aB, rc, [P4.rheo[0], 0.09, P4.rheo[2]], rbar, negT]
  return <group position={[ST.l4, BENCH.top, BZ]}>
    <group position={P4.bat}><LeadBattery kind="blank" /></group>
    <group position={P4.knife}><KnifeSwitch closed={on ? 1 : 0} /></group>
    <group position={P4.rheo}><SliderRig pos={shown} hot={Math.min(0.4, I * 0.12)} onDrag={onDrag} /></group>
    <group position={P4.amm} rotation-y={-0.12}><BenchMeter value={amps} unit="A" name="数字电流表" color="#ffd34d" /></group>
    <group position={P4.volt} rotation-y={0.0}><BenchMeter value={volts} unit="V" name="数字电压表" /></group>
    <group position={P4.board} rotation-y={-1.45}><Clipboard paper={paper} /></group>
    {/* 主回路：正极 → 开关 → 电流表 → 变阻器（右下接线柱进、滑杆左端出）→ 负极 */}
    <Cable pts={droop(posT, k1, 0.02, 0.015)} r={0.0035} color="#b3261e" />
    <Cable pts={droop(k2, aR, 0.03)} r={0.0035} color="#b3261e" />
    <Cable pts={droop(aB, rc, 0.03)} r={0.0035} color="#b3261e" />
    <Cable pts={droop(rbar, negT, 0.05, 0.015)} r={0.0035} color="#202226" />
    {/* 电压表跨在电池两端 */}
    <Cable pts={droop(vR, [posT[0] - 0.01, posT[1], posT[2] - 0.01], 0.04)} r={0.0026} color="#e05a4a" />
    <Cable pts={droop(vB, [negT[0] + 0.01, negT[1], negT[2] - 0.01], 0.04)} r={0.0026} color="#3a3d40" />
    <Flow pts={path} n={20} speed={on ? 0.05 + I * 0.05 : 0} color={COL.cur} size={0.005} on={on && I > 0} />
  </group>
}

/** 变阻器本身，加上直接拖滑片：在滑杆的高度上取一块水平面，按指针落在面上的位置换算滑片位置 */
function SliderRig({ pos, hot, onDrag }: { pos: React.RefObject<number>; hot: number; onDrag?: (p: number | null) => void }) {
  const g = useRef<THREE.Group>(null), last = useRef(-1), drag = useRef(false)
  last.current = -1   // 变阻器重画后滑片会回到 0，下一帧重新摆一次
  const controls = useThree(s => s.controls) as { enabled: boolean } | null
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []), hit = useMemo(() => new THREE.Vector3(), [])
  // 每帧读滑片位置，只挪滑片那一组
  useFrame(() => {
    const v = pos.current ?? 0; if (Math.abs(v - last.current) < 1e-4) return; last.current = v
    const s = g.current?.getObjectByName('slider'); if (s) s.position.x = -RHEO_G.L / 2 + 0.02 + v * (RHEO_G.L - 0.04)
  })
  const toPos = (e: ThreeEvent<PointerEvent>) => {
    const grp = g.current; if (!grp) return null
    const o = new THREE.Vector3(); grp.getWorldPosition(o); plane.constant = -(o.y + 0.125)
    if (!e.ray.intersectPlane(plane, hit)) return null
    return Math.min(1, Math.max(0, (hit.x - o.x + RHEO_G.L / 2 - 0.02) / (RHEO_G.L - 0.04)))
  }
  return <group ref={g}
    onPointerDown={e => { if (!onDrag) return; e.stopPropagation(); (e.target as Element).setPointerCapture?.(e.pointerId); drag.current = true; if (controls) controls.enabled = false; const v = toPos(e); if (v !== null) onDrag(v) }}
    onPointerMove={e => { if (!drag.current || !onDrag) return; const v = toPos(e); if (v !== null) onDrag(v) }}
    onPointerUp={e => { if (!drag.current) return; drag.current = false; (e.target as Element).releasePointerCapture?.(e.pointerId); if (controls) controls.enabled = true; onDrag?.(null) }}>
    <Rheostat pos={0} hot={hot} />
  </group>
}
