// 化学反应与热能 · 第 5 课 盖斯定律：化验室东墙的能量台阶大屏。三层台阶：最高处是反应物，最低处是最终产物，中间一层是中间产物。
// 一个小球从最高处一步落到最低处；另一个小球分两步落。两条路的总落差一样，所以测不了的那一步可以算出来。三组台阶各算一次。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { ease, seg, useRun } from './parts'
import { HESS, hessLevels, hessTarget, signed, type HessKey } from './physics'
import { ST } from './layout'
import { resetLive } from './live'
import { FONT, canvas } from './mats'
import { Place } from './world'

const ORDER: HessKey[] = ['co', 'diamond', 'water']
const TASKS: Task[] = [
  { id: 'co1', text: '走一步到位的路：C(s) + O₂(g) = CO₂(g)，读出 −393.5 kJ/mol', note: '碳一步烧成二氧化碳：ΔH = −393.5 kJ/mol' },
  { id: 'co', text: '走分两步的路，算出第一步 C(s) + ½O₂(g) = CO(g) 的 ΔH = −110.5 kJ/mol', note: '两条路落差一样：−393.5 − (−283.0) = −110.5 kJ/mol' },
  { id: 'diamond', text: '换成石墨和金刚石：算出 C(石墨) = C(金刚石) 的 ΔH = +1.9 kJ/mol，说出谁更稳定', note: '−393.5 − (−395.4) = +1.9 kJ/mol：石墨的能量低，石墨更稳定' },
  { id: 'water', text: '换成液态水和水蒸气：用两个燃烧的 ΔH 算出 H₂O(l) = H₂O(g) 的 ΔH = +44.0 kJ/mol', note: '−241.8 − (−285.8) = +44.0 kJ/mol' },
]
type St = { one: boolean; two: boolean; calc: boolean }
const F = '"STIX Two Text", "Times New Roman", serif'

/** 屏面：左边一根能量轴，三层台阶；两个小球；屏下方几行方程式 */
function useStairs(k: HessKey, st: St, k1: number, k2: number) {
  const { c, g, t } = useMemo(() => { const { c, g } = canvas(1600, 900); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, g, t } }, [])
  useEffect(() => {
    const W = c.width, H = c.height, G = HESS[k], L = hessLevels(k), tgt = hessTarget(k)
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#13222c'); bg.addColorStop(1, '#0b161d'); g.fillStyle = bg; g.fillRect(0, 0, W, H)
    g.fillStyle = 'rgba(238,244,246,0.6)'; g.font = `600 34px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(`能量台阶 · ${G.label}`, 56, 52)
    // 能量轴
    const ax = 110, yT = 150, yB = 560, y = (e: number) => yT + (e / L.bottom) * (yB - yT)
    // 石墨和金刚石那一组，上面两层只差 1.9：中间一层画在按比例的位置，另外开一个放大框
    const yM = y(L.mid)
    g.strokeStyle = 'rgba(238,244,246,0.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(ax, yB + 40); g.lineTo(ax, yT - 50); g.stroke()
    g.fillStyle = 'rgba(238,244,246,0.55)'; g.beginPath(); g.moveTo(ax - 12, yT - 40); g.lineTo(ax, yT - 64); g.lineTo(ax + 12, yT - 40); g.fill()
    g.save(); g.translate(ax - 34, yT + 60); g.rotate(-Math.PI / 2); g.font = `600 34px ${FONT}`; g.textAlign = 'center'; g.fillStyle = 'rgba(238,244,246,0.7)'; g.fillText('能量', 0, 0); g.restore()
    const lv = (yy: number, x0: number, x1: number, col: string, text: string, right = true) => {
      g.strokeStyle = col; g.lineWidth = 7; g.beginPath(); g.moveTo(x0, yy); g.lineTo(x1, yy); g.stroke()
      g.fillStyle = '#eef4f6'; g.font = `600 36px ${F}`; g.textAlign = right ? 'left' : 'right'; g.fillText(text, right ? x1 + 20 : x0 - 20, yy - 2)
    }
    const XA = 300, XB = 640
    lv(yT, 180, 760, '#7fe3d4', G.top)
    lv(yB, 180, 760, '#ffb27a', G.bottom)
    if (k !== 'diamond') lv(yM, 520, 760, '#8fd0ff', G.mid)
    // 路 A：一步到位
    const arrow = (x: number, y0: number, y1: number, col: string, label: string, side: 1 | -1) => {
      g.strokeStyle = col; g.lineWidth = 5; g.setLineDash([]); g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1 - 18); g.stroke()
      g.fillStyle = col; g.beginPath(); g.moveTo(x - 13, y1 - 22); g.lineTo(x, y1); g.lineTo(x + 13, y1 - 22); g.fill()
      g.font = `700 34px ${F}`; g.textAlign = side > 0 ? 'left' : 'right'; g.fillText(label, x + side * 18, (y0 + y1) / 2)
    }
    const ball = (x: number, yy: number, col: string) => { const q = g.createRadialGradient(x - 6, yy - 8, 2, x, yy, 18); q.addColorStop(0, '#ffffff'); q.addColorStop(1, col); g.fillStyle = q; g.beginPath(); g.arc(x, yy - 18, 17, 0, 7); g.fill() }
    if (st.one || k1 > 0) arrow(XA, yT + 4, yT + (yB - yT) * k1, '#ffe9a8', `ΔH = ${signed(G.direct.dh, 1)}`, -1)
    ball(XA, st.one || k1 > 0 ? yT + (yB - yT) * ease(k1) : yT, '#ffd75e')
    // 路 B：先落到中间一层，再落到最低处
    const kb1 = seg(k2, 0, 0.5), kb2 = seg(k2, 0.5, 1)
    const unk = (first: boolean) => L.unknown === (first ? 'first' : 'second')
    const lab = (first: boolean) => unk(first) ? (st.calc ? `${signed(first ? L.step1 : L.step2, 1)}` : '？') : signed(first ? L.step1 : L.step2, 1)
    if (k !== 'diamond') {
      if (st.two || k2 > 0) arrow(XB, yT + 4, yT + (yM - yT) * kb1, unk(true) && !st.calc ? '#ff8f8f' : '#b9e6ff', lab(true), 1)
      if (st.two || kb2 > 0) arrow(XB, yM + 4, yM + (yB - yM) * kb2, unk(false) && !st.calc ? '#ff8f8f' : '#b9e6ff', lab(false), 1)
    } else if (st.two || k2 > 0) arrow(XB, yT + 4, yT + (yB - yT) * kb2, '#b9e6ff', lab(false), 1)
    const yb = k2 <= 0 ? yT : k2 < 0.5 ? yT + (yM - yT) * ease(kb1) : yM + (yB - yM) * ease(kb2)
    ball(XB, yb, '#8fd0ff')
    g.fillStyle = 'rgba(238,244,246,0.55)'; g.font = `500 28px ${FONT}`; g.textAlign = 'center'
    g.fillText('一步到位', XA, yB + 50); g.fillText('分两步', XB, yB + 50)
    // 放大框：金刚石和石墨两层，差 1.9
    if (k === 'diamond') {
      const bx = 960, by = 120, bw = 560, bh = 230
      g.strokeStyle = 'rgba(238,244,246,0.35)'; g.lineWidth = 2; g.strokeRect(bx, by, bw, bh)
      g.setLineDash([8, 8]); g.beginPath(); g.moveTo(760, yT); g.lineTo(bx, by + 60); g.stroke(); g.setLineDash([])
      g.fillStyle = 'rgba(238,244,246,0.55)'; g.font = `500 26px ${FONT}`; g.textAlign = 'left'; g.fillText('放大', bx + 16, by + 26)
      const y1 = by + 70, y2 = by + 180
      g.strokeStyle = '#7fe3d4'; g.lineWidth = 7; g.beginPath(); g.moveTo(bx + 40, y1); g.lineTo(bx + 280, y1); g.stroke()
      g.strokeStyle = '#8fd0ff'; g.beginPath(); g.moveTo(bx + 40, y2); g.lineTo(bx + 280, y2); g.stroke()
      g.fillStyle = '#eef4f6'; g.font = `600 32px ${F}`; g.fillText('C(金刚石, s)', bx + 300, y1); g.fillText('C(石墨, s)', bx + 300, y2)
      if (st.two || k2 > 0) { g.strokeStyle = st.calc ? '#b9e6ff' : '#ff8f8f'; g.lineWidth = 4; g.beginPath(); g.moveTo(bx + 160, y1 + 6); g.lineTo(bx + 160, y1 + (y2 - y1) * kb1 - 10); g.stroke(); g.fillStyle = g.strokeStyle; g.font = `700 32px ${F}`; g.fillText(st.calc ? signed(L.step1, 1) : '？', bx + 176, (y1 + y2) / 2) }
    }
    // 屏下方：方程式
    const ex = 120, ey = 690
    g.textAlign = 'left'; g.font = `500 34px ${F}`; g.fillStyle = 'rgba(238,244,246,0.85)'
    g.fillText(`①  ${G.direct.eq}    ΔH₁ = ${signed(G.direct.dh, 1)} kJ/mol`, ex, ey)
    g.fillText(`②  ${G.known.eq}    ΔH₂ = ${signed(G.known.dh, 1)} kJ/mol`, ex, ey + 56)
    if (st.calc) {
      const expr = k === 'co' ? '① − ②' : '② − ①', val = k === 'co' ? `${signed(G.direct.dh, 1)} − (${signed(G.known.dh, 1)})` : `${signed(G.known.dh, 1)} − (${signed(G.direct.dh, 1)})`
      g.fillStyle = '#ffd75e'; g.font = `700 36px ${F}`
      g.fillText(`${expr}：${G.target}    ΔH = ${val} = ${signed(tgt, 1)} kJ/mol`, ex, ey + 124)
    }
    t.needsUpdate = true
  }, [k, st.one, st.two, st.calc, k1, k2, c, g, t])
  return t
}

export default function Lesson5() {
  const [k, setK] = useState<HessKey>('co')
  const [st, setSt] = useState<Record<HessKey, St>>({ co: { one: false, two: false, calc: false }, diamond: { one: false, two: false, calc: false }, water: { one: false, two: false, calc: false } })
  const T = useTasks('gewu:enthalpy:5', TASKS)
  useEffect(() => { resetLive() }, [])
  const s = st[k]
  const set = (p: Partial<St>) => setSt(o => ({ ...o, [k]: { ...o[k], ...p } }))
  const one = useRun(2.0, () => { set({ one: true }); if (k === 'co') T.check(id => id === 'co1') })
  const two = useRun(3.0, () => set({ two: true }))
  const busy = one.busy || two.busy
  const calc = () => { if (busy || !s.one || !s.two) return; set({ calc: true }); T.check(id => id === k) }
  const resetAll = () => { one.snap(0); two.snap(0); setK('co'); setSt({ co: { one: false, two: false, calc: false }, diamond: { one: false, two: false, calc: false }, water: { one: false, two: false, calc: false } }); T.reset() }
  const k1 = one.busy ? one.k : s.one ? 1 : 0, k2 = two.busy ? two.k : s.two ? 1 : 0
  const tex = useStairs(k, s, k1, k2)
  const task = T.current
  const want: HessKey = ORDER.find(x => !st[x].calc) ?? k
  const G = HESS[k], L = hessLevels(k), tgt = hessTarget(k)
  const { hint, next }: { hint: string; next: 'one' | 'two' | 'calc' | 'k' | null } = !task ? { hint: '反应热只看起点和终点，和中间怎么走没有关系。', next: null }
    : one.busy ? { hint: '小球从最高一层一步落到最低一层…', next: null }
    : two.busy ? { hint: '小球先落到中间一层，再落到最低一层…', next: null }
    : k !== want ? { hint: want === 'diamond' ? '换成石墨和金刚石' : '换成液态水和水蒸气', next: 'k' }
    : !s.one ? { hint: '先走一步到位的路', next: 'one' }
    : !s.two ? { hint: '再走分两步的路', next: 'two' }
    : { hint: '有一步的 ΔH 是问号。两条路落差一样，算出这一步', next: 'calc' }
  const labels: Label[] = []
  const SC = ST.screen
  return (
    <LabShell title="化学反应与热能" lessons={LESSONS} current="5" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['5'], VOICE)} actionsLabel="能量台阶"
      stage={<Place at="l5" labels={labels}>
        <mesh position={[SC.x - 0.06, SC.y, SC.z]} rotation-y={-Math.PI / 2}><planeGeometry args={[SC.w, SC.h]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
      </Place>}
      lesson={<LessonBlock no="5" title="盖斯定律" concept="起点终点一样，热量就一样" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>一个化学反应，不管是一步完成还是分几步完成，其反应热是相同的。反应热只与反应体系的始态和终态有关，而与反应的途径无关。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>热化学方程式可以像代数式一样相加减，ΔH 跟着相加减</li>
            <li>碳燃烧总会同时生成一些二氧化碳，C(s) + ½O₂(g) = CO(g) 的反应热没法直接测，可以用盖斯定律算</li>
            <li>能量越低越稳定：石墨的能量比金刚石低，石墨更稳定</li>
          </ul>
        </>} />}
      finale={T.finale && (
        <Panel className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三组台阶都算完了</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">反应热只看起点和终点，和中间怎么走没有关系。测不了的反应热，可以用测得了的加减出来</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">−110.5、+1.9、+44.0 kJ/mol</p>
        </Panel>
      )}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[16.5px] text-white/85">{G.target}</div>
            <div className="mt-2 text-[40px] leading-none font-bold tracking-tight tabular-nums">{s.calc ? <>{signed(tgt, 1)}<span className="ml-1 text-[15px] font-medium text-white/55">kJ/mol</span></> : 'ΔH = ？'}</div>
            <div className="mt-1 text-[13px] text-white/60">{s.calc ? (k === 'diamond' ? '石墨的能量低，更稳定' : '用盖斯定律算出') : '要求的反应'}</div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="一步到位" value={s.one ? signed(G.direct.dh, 1) : '—'} unit="kJ/mol" />
            <ParamTile symbol="分两步" value={s.two ? (s.calc ? `${signed(L.step1, 1)} ${signed(L.step2, 1)}` : L.unknown === 'first' ? `？ ${signed(L.step2, 1)}` : `${signed(L.step1, 1)} ？`) : '—'} unit="第一步 · 第二步" />
          </div>
          <p className="mt-3 text-[13.5px] leading-relaxed text-white/70">两条路起点一样、终点一样，总的落差一样：第一步 + 第二步 = 一步到位。</p>
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'one'} pulse={next === 'one'} onClick={() => { if (!busy && !s.one) one.run() }} disabled={busy || s.one}>走一步到位的路</LabButton>
        <LabButton primary={next === 'two'} pulse={next === 'two'} onClick={() => { if (!busy && !s.two) two.run() }} disabled={busy || s.two || !s.one}>走分两步的路</LabButton>
        <LabButton primary={next === 'calc'} pulse={next === 'calc'} onClick={calc} disabled={busy || !s.two || s.calc}>算出这一步</LabButton>
      </>}
      extras={
        <Control label="台阶">
          <Segmented label="台阶" pulse={next === 'k'} want={want} value={k} disabled={busy} onChange={v => setK(v as HessKey)} options={ORDER.map(x => ({ value: x, label: HESS[x].label }))} />
        </Control>
      }
    />
  )
}
