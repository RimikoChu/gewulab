// 统计和概率分布 · 第 2 课 零件自己堆出直方图（频率分布直方图；由直方图估计众数、中位数、平均数、百分位数）—— 样板课
import { useMemo, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene2 from './scene2'
import { useKeys, useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { areaLeft, fmt, HIST_START, histMean, histMedian, histMode, histOf, histPercentile, lesson2Data, mean, median, percentile, range, sum, WIDTHS, type WidthKey } from './physics'
import { Big, Table } from './ui'

const TASKS: Task[] = [
  { id: 'measure', text: '测 100 件，看它们落进七只料槽', note: '最小 9.949，最大 10.073，极差 0.124 mm' },
  { id: 'hist', text: '画直方图：读出第 4 组的频数、频率和高度', note: '30 件，频率 0.30，高 0.30 ÷ 0.020 = 15' },
  { id: 'est', text: '由直方图估计众数和平均数', note: '众数 10.010，平均数 10.0108（直接算 10.0095）' },
  { id: 'med', text: '标出中位数和第 75 百分位数', note: '10.0093 和 10.0286 mm' },
  { id: 'width', text: '把组距换成 0.040 mm 和 0.010 mm 各看一次', note: '太粗看不出形状，太细参差不齐' },
]
const PINS = lesson2Data()
const DS = PINS.map(p => p.d), BAD = PINS.map(p => Math.abs(p.dev) > 60)
const SLOW = { gap: 0.06, dur: 1.2 }, FAST = { gap: 0.018, dur: 0.7 }
const total = (f: { gap: number; dur: number }) => DS.length * f.gap + f.dur
const H20 = histOf('w20'), MED = histMedian(H20), P75 = histPercentile(H20, 75)
const KEYS = Object.keys(WIDTHS) as WidthKey[]

export default function Lesson2() {
  const [width, setWidth] = useState<WidthKey>('w20')
  const [speed, setSpeed] = useState(SLOW)
  const [measured, setMeasured] = useState(false)
  const [drawn, setDrawn] = useState<WidthKey[]>([])
  const [stage, setStage] = useState(0)          // 0 没标，1 标了中位数，2 又标了第 75 百分位数
  const [medX, setMedX] = useState<number | null>(null)
  const [pick, setPick] = useState<number | null>(null)
  const Tau = useMotion(0), R = useMotion(0), Sw = useMotion(0), Sw2 = useMotion(0)
  const T = useTasks('gewu:stats:2', TASKS)
  const busy = Tau.busy || R.busy || Sw.busy || Sw2.busy
  const fallen = measured && !Tau.busy
  const hist = useMemo(() => histOf(width), [width])

  const drop = () => { if (busy || measured) return; setSpeed(SLOW); Tau.jump(0); Tau.go(total(SLOW), 1, () => { setMeasured(true); T.check(id => id === 'measure') }) }
  const draw = () => {
    if (busy || !fallen || drawn.includes(width)) return
    setPick(null); R.jump(0)
    R.go(1, 0.7, () => {
      const d = [...drawn, width]; setDrawn(d)
      T.check(id => (id === 'hist' || id === 'est') && width === 'w20')
    })
  }
  const mark = () => {
    if (busy || width !== 'w20' || !drawn.includes('w20') || stage >= 2) return
    if (stage === 0) { Sw.jump(HIST_START); Sw.go(MED, (MED - HIST_START) / 1.8, () => { setStage(1); setMedX(MED) }); return }
    Sw2.jump(MED); Sw2.go(P75, (P75 - MED) / 1.2, () => { setStage(2); T.check(id => id === 'med') })
  }
  const choose = (k: WidthKey) => {
    if (busy || !measured || k === width) return
    setWidth(k); setPick(null); setSpeed(FAST); Tau.jump(0)
    Tau.go(total(FAST), 1, () => { if (k === 'w20' && drawn.includes('w40') && drawn.includes('w10')) T.check(id => id === 'width') })
  }
  const resetAll = () => { setWidth('w20'); setSpeed(SLOW); setMeasured(false); setDrawn([]); setStage(0); setMedX(null); setPick(null); Tau.jump(0); R.jump(0); Sw.jump(0); Sw2.jump(0); T.reset() }
  useKeys(['ArrowLeft', 'ArrowRight'], k => { if (busy || stage < 1 || width !== 'w20') return; setMedX(x => Math.round(Math.min(10.08, Math.max(9.94, (x ?? MED) + (k === 'ArrowLeft' ? -0.001 : 0.001))) * 1e4) / 1e4) })

  const task = T.current
  const show = drawn.includes(width) && !Tau.busy
  const want: WidthKey = !drawn.includes('w40') ? 'w40' : !drawn.includes('w10') ? 'w10' : 'w20'
  const { hint, next }: { hint: string; next: 'drop' | 'draw' | 'mark' | 'w' | null } = (() => {
    if (Tau.busy) return { hint: '零件逐件过测径仪，按读数落进对应的料槽…', next: null }
    if (R.busy) return { hint: '每只料槽前升起一块矩形…', next: null }
    if (Sw.busy) return { hint: '紫色竖线从左往右扫，左边的面积越来越大…', next: null }
    if (Sw2.busy) return { hint: '竖线继续往右，左边的面积到 0.75 停住…', next: null }
    if (!measured) return { hint: '测 100 件：逐件过测径仪，按直径落进七只料槽', next: 'drop' }
    if (!drawn.includes('w20') && width === 'w20') return { hint: '画直方图：纵轴从件数换成频率 ÷ 组距', next: 'draw' }
    if (task?.id === 'med' || stage < 2) {
      if (width !== 'w20') return { hint: '在“组距”里选“0.020 mm”', next: 'w' }
      return stage === 0 ? { hint: '标出中位数：找左右面积各占一半的位置', next: 'mark' } : { hint: '再按一次，标出第 75 百分位数', next: 'mark' }
    }
    if (task?.id === 'width') {
      if (width !== want) return { hint: want === 'w20' ? '在“组距”里选“0.020 mm”，回到原来的组距' : `在“组距”里选“${WIDTHS[want].label}”`, next: 'w' }
      if (!drawn.includes(width)) return { hint: width === 'w40' ? '画直方图：组距变粗，只剩 4 组' : '画直方图：组距变细，分成 14 组', next: 'draw' }
    }
    return { hint: '拖这条线，找左右面积相等的位置（←→ 每次 0.001 mm）', next: null }
  })()

  const rect = show ? 1 : R.busy ? R.v : 0
  const med = width === 'w20' && show ? (Sw.busy ? Sw.v : stage >= 1 ? medX ?? MED : null) : null
  const p75 = width === 'w20' && show ? (Sw2.busy ? Sw2.v : stage >= 2 ? P75 : null) : null
  const left = med !== null ? areaLeft(H20, med) : null
  const state = { ds: DS, bad: BAD, width, tau: measured || Tau.busy ? Tau.v : 0, gap: speed.gap, dur: speed.dur, rect, pick, onPick: (g: number) => !busy && show && setPick(p => (p === g ? null : g)), hist: rect > 0 ? hist : null, med, p75, onDrag: stage >= 1 && !busy ? (d: number) => setMedX(Math.round(d * 1e4) / 1e4) : undefined }
  const W = WIDTHS[width]
  const est = drawn.includes('w20')
  const reading = Tau.busy ? DS[Math.min(99, Math.max(0, Math.floor((Tau.v - 0.25 * speed.dur) / speed.gap)))] : null

  return (
    <LabShell title="统计和概率分布" lessons={LESSONS} current="2" narration={voiced(NARRATION['2'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="测量工位"
      stage={<Scene2 s={state} counts={fallen || Tau.busy} wide={width === 'w10'} left={stage >= 1 && !Sw.busy ? left : null} />}
      lesson={<LessonBlock no="2" title="零件自己堆出直方图" concept="小矩形的面积才是频率" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>先找出最大值和最小值，算出<b className="text-white">极差</b>，再定<b className="text-white">组距</b>和组数，数出每组的频数，除以总数得到频率。</p>
          <p className="mt-2">频率分布直方图的<b className="text-white">纵轴是频率 ÷ 组距</b>。每个小矩形的面积 = 组距 × 频率 ÷ 组距 = 这一组的频率，所有矩形的面积加起来是 1。</p>
          <p className="mt-2">由直方图估计：众数取最高矩形底边的中点；平均数是每组的中点乘频率再相加；中位数左右两边的面积各占一半；第 p 百分位数左边的面积占 p%。</p>
          <p className="mt-2">这一组零件横着一件叠一件，槽有几件宽，每排就放几件。所以零件堆的高度和“频率 ÷ 组距”成正比，正好就是矩形的高。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">直方图画好了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">直方图的纵轴是频率 ÷ 组距，每块矩形的面积是这一组的频率，加起来是 1。中位数在左右面积各占一半的地方。</p>
          <p className="mt-2 text-[13.5px] text-white/70">由直方图估计的数和直接用 100 个数算的略有出入：分组以后，只知道每件落在哪一组，不知道它的准确读数。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          {left !== null && stage >= 1
            ? <Big cap="中位数线左边的面积" value={fmt(left, 3)} color="#c58cff" />
            : <Big cap={reading !== null ? '测径仪读数' : '极差 = 最大 − 最小'} value={reading !== null ? reading.toFixed(3) : measured ? fmt(range(DS), 3) : '—'} unit={reading !== null || measured ? 'mm' : undefined} />}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="min" value={measured ? fmt(Math.min(...DS), 3) : '—'} unit="mm · 最小" />
            <ParamTile symbol="max" value={measured ? fmt(Math.max(...DS), 3) : '—'} unit="mm · 最大" />
            <ParamTile symbol="Δ" value={W.w.toFixed(3)} unit={`mm · 组距，${W.n} 组`} />
          </div>
          {measured && <Table title={show ? `频率分布表 · 面积之和 ${fmt(sum(hist.freq), 2)}` : '频数'} head={['分组（mm）', '频数', '频率', '频率÷组距']} hi={pick ?? undefined}
            rows={hist.count.map((c, g) => [<span className="whitespace-nowrap">[{(HIST_START + g * W.w).toFixed(W.w < 0.02 ? 2 : 2)}, {(HIST_START + (g + 1) * W.w).toFixed(2)})</span>, String(c), show ? fmt(hist.freq[g], 2) : '', show ? fmt(hist.dens[g], 1) : ''])} />}
          {est && <Table title="估计和直接算" head={['', '由直方图', '直接算']} rows={[
            ['众数', fmt(histMode(H20), 3), '—'],
            ['平均数', fmt(histMean(H20), 4), fmt(mean(DS), 4)],
            ['中位数', stage >= 1 ? fmt(MED, 4) : '?', stage >= 1 ? fmt(median(DS), 4) : '?'],
            ['第 75 百分位数', stage >= 2 ? fmt(P75, 4) : '?', stage >= 2 ? fmt(percentile(DS, 75), 4) : '?'],
          ]} />}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'drop'} pulse={next === 'drop'} onClick={drop} disabled={busy || measured}>测 100 件</LabButton>
        <LabButton primary={next === 'draw'} pulse={next === 'draw'} onClick={draw} disabled={busy || !fallen || drawn.includes(width)}>画直方图</LabButton>
        <LabButton primary={next === 'mark'} pulse={next === 'mark'} onClick={mark} disabled={busy || width !== 'w20' || !drawn.includes('w20') || stage >= 2}>{stage === 0 ? '标出中位数' : '标第 75 百分位数'}</LabButton>
      </>}
      extras={
        <Control label="组距">
          <Segmented label="组距" pulse={next === 'w'} want={task?.id === 'med' ? 'w20' : want} value={width} disabled={busy || !measured} onChange={v => choose(v as WidthKey)} options={KEYS.map(k => ({ value: k, label: WIDTHS[k].label }))} />
        </Control>
      }
    />
  )
}
