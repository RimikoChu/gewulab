// 三角函数 · 第 7 课的三维场景：栈桥尽头的潮位站，剖开的验潮井在左、潮位记录屏在右。
// 记录一天时，井里的浮子随水面升降，屏上每小时打一个点，同时描出一条细的实测曲线。量出高低、间隔、时刻以后，琥珀色的模型曲线盖上去。
// 画出 4.9 m 的线：曲线在线上方的两段加粗，镜头拉远带上航道里等着的货轮。
import type { Label } from '@/lab-kit'
import At from './at'
import { axes, Band, C, Curve, Dash, Dot, Panel, pt, Seg, Span, type Axes } from './plot'
import { DECK, DATUM, SHIP0, SHIP1, TSCREEN, WELL } from './tide'
import { clock, HIGHS, LOWS, NEED, portSpans, tide, tideObserved } from './physics'
import { tagStyle } from './ui'

export const A7: Axes = axes({
  w: TSCREEN.w, h: TSCREEN.h, x: [0, 24], y: [0, 7], font: 0.36,
  xt: Array.from({ length: 13 }, (_, k) => ({ v: k * 2, t: String(k * 2) })), yt: Array.from({ length: 8 }, (_, k) => ({ v: k, t: String(k) })),
  xName: 't / 时', yName: '水深 / m', xGrid: 1, title: '潮位记录',
})
const ORIGIN: [number, number, number] = [TSCREEN.x - TSCREEN.w / 2, DECK + TSCREEN.lift, TSCREEN.z + 0.06]
const sw = (p: [number, number, number]): [number, number, number] => [ORIGIN[0] + p[0], ORIGIN[1] + p[1], ORIGIN[2] + 0.1]

export type Spot7 = 'station' | 'stationScreen' | 'harbor'
/** tp：记录到几时；hl、per、ph：三样量过没有；line：画了 4.9 m 的线；cursor：竖线停在几时；level：现在的水深；ship：货轮开到哪（0–1） */
export default function Scene7({ tp, hl, per, ph, line, cursor, level, ship, spot }: { tp: number; hl: boolean; per: boolean; ph: boolean; line: boolean; cursor: number | null; level: number; ship: number; spot: Spot7 }) {
  const spans = portSpans(), model = hl && per && ph
  const labels: Label[] = [
    { id: 'lv', at: [WELL[0] - 2.6, DATUM + level, WELL[1] + 0.6], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>水深</small>{level.toFixed(2)} m</> },
    { id: 'well', at: [WELL[0], DECK + 1.6, WELL[1] + 0.8], name: true, ax: 0.5, className: 'scene-name -translate-y-full', children: '验潮井（剖开）' },
  ]
  const near = spot !== 'harbor'          // 拉远看货轮时，屏上只留可进港的时间段
  if (hl && near) labels.push({ id: 'A', at: sw(pt(A7, HIGHS[0] + 0.5, 4.9)), ax: 0, style: tagStyle(C.angle), className: 'scene-tag key -translate-y-1/2', children: 'A = 1.8' }, { id: 'b', at: sw(pt(A7, 23.8, 4.0)), ax: 1, className: 'scene-tag -translate-y-full', children: <><small>中线</small>b = 4.0</> })
  if (per && near) labels.push({ id: 'T', at: sw(pt(A7, (HIGHS[0] + HIGHS[1]) / 2, 6.45)), ax: 0.5, style: tagStyle(C.angle), className: 'scene-tag key -translate-y-full', children: 'T = 12.4 h' })
  if (ph && near) labels.push({ id: 'ph', at: sw(pt(A7, HIGHS[0], 6.0)), ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>高潮</small>{clock(HIGHS[0])}</> })
  if (line) spans.forEach(([a, b], i) => labels.push({ id: `s${i}`, at: sw(pt(A7, (a + b) / 2, near ? 0.45 : 7.6)), ax: near ? 0.5 : i ? 0 : 1, style: tagStyle(C.hi), className: 'scene-tag key', children: `${clock(a)}–${clock(b)}` }))
  if (line && near) labels.push({ id: 'need', at: sw(pt(A7, 23.9, NEED)), ax: 1, className: 'scene-tag -translate-y-full', children: <><small>吃水 3.4 + 留 1.5</small>4.9 m</> })
  if (spot === 'harbor') labels.push({ id: 'ship', at: [SHIP0[0] + (SHIP1[0] - SHIP0[0]) * ship - 30, DATUM + level + 24, SHIP0[1] + (SHIP1[1] - SHIP0[1]) * ship], ax: 0.5, name: false, className: 'scene-tag -translate-y-full', children: <><small>货轮</small>吃水 3.4 m</> })
  if (cursor !== null) labels.push({ id: 'cur', at: sw(pt(A7, cursor, 6.9)), ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>{clock(cursor)}</small>实测 {tideObserved(cursor).toFixed(2)} · 模型 {tide(cursor).toFixed(2)} m</> })
  const hours = Array.from({ length: Math.floor(tp + 1e-6) + 1 }, (_, h) => h)
  return (
    <At at={spot} labels={labels} want={{ tide: level, ship }} bloom={0.3}>
      <group position={ORIGIN}>
        <Panel A={A7}>
          <Curve A={A7} f={tideObserved} a={0} b={tp} color="#9fd8e6" width={0.06} opacity={model ? 0.5 : 0.9} />
          {hours.map(h => <Dot key={h} A={A7} x={h} y={tideObserved(h)} color="#dff6fb" r={0.09} />)}
          {hl && <>
            <Dash A={A7} p={[0, 5.8]} q={[24, 5.8]} color="#ffb3a8" width={0.05} gap={0.3} />
            <Dash A={A7} p={[0, 2.2]} q={[24, 2.2]} color="#9fc6ff" width={0.05} gap={0.3} />
            <Dash A={A7} p={[0, 4.0]} q={[24, 4.0]} color="#eef4f6" width={0.04} gap={0.3} opacity={0.6} />
            <Span A={A7} p={[HIGHS[0] + 0.25, 4.0]} q={[HIGHS[0] + 0.25, 5.8]} color={C.angle} width={0.07} />
            {[...HIGHS, ...LOWS].map((t, i) => <Dot key={i} A={A7} x={t} y={tide(t)} color={i < 2 ? '#ff8f80' : '#8fb8ff'} r={0.13} />)}
          </>}
          {per && <Span A={A7} p={[HIGHS[0], 6.25]} q={[HIGHS[1], 6.25]} color={C.angle} width={0.07} />}
          {per && HIGHS.map((t, i) => <Seg key={i} A={A7} p={[t, 5.8]} q={[t, 6.4]} color={C.angle} width={0.04} />)}
          {model && <Curve A={A7} f={tide} a={0} b={24} color={C.cur} width={0.11} />}
          {line && <>
            <Dash A={A7} p={[0, NEED]} q={[24, NEED]} color={C.hi} width={0.07} gap={0.32} />
            {spans.map(([a, b], i) => <group key={i}><Band A={A7} x0={a} x1={b} color={C.hi} opacity={0.13} /><Curve A={A7} f={tide} a={a} b={b} color={C.hi} width={0.2} /><Seg A={A7} p={[a, 0.06]} q={[b, 0.06]} color={C.hi} width={0.14} /></group>)}
          </>}
          {cursor !== null && <Seg A={A7} p={[cursor, 0]} q={[cursor, 7]} color="#ffffff" width={0.05} opacity={0.8} />}
        </Panel>
      </group>
    </At>
  )
}
