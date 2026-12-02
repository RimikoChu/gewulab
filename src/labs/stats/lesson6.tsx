// 统计和概率分布 · 第 6 课 该换刀了吗（散点图；相关系数；最小二乘法；经验回归方程；残差；预测）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene6 from './scene6'
import { useKeys, useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { changeX, corr, fmt, leastSquares, lineText, LINES, PAIRS, residuals, sgn, sse, type LineKey } from './physics'
import { ENDS, type PlateState } from './plate'
import { Big, Table } from './ui'

const TASKS: Task[] = [
  { id: 'points', text: '读出五个测量点的坐标，看它们的走向', note: '一路向右上方：正相关，r ≈ 0.990' },
  { id: 'l1', text: '放上直线 y = x + 3，看残差平方和', note: '残差 −2、−1、−1、+2、+2，平方和 14' },
  { id: 'l2', text: '换成 y = 1.5x', note: '残差平方和 2.00' },
  { id: 'ls', text: '换成最小二乘线', note: 'ŷ = 1.55x − 0.3，平方和 1.90 最小，过 (6, 9)' },
  { id: 'pred', text: '预测：偏大到 +20 μm 就该换刀，大约在第几件？', note: 'x ≈ 13.1，约 1310 件' },
]
const KEYS = Object.keys(LINES) as LineKey[]
const LS = leastSquares(PAIRS), R = corr(PAIRS)

export default function Lesson6() {
  const [which, setWhich] = useState<LineKey>('l1')
  const [placed, setPlaced] = useState<LineKey[]>([])
  const [line, setLine] = useState<{ b: number; a: number } | null>(null)
  const [own, setOwn] = useState(false)
  const P = useMotion(0), Ln = useMotion(0), Pr = useMotion(0)
  const T = useTasks('gewu:stats:6', TASKS)
  const busy = P.busy || Ln.busy || Pr.busy
  const ready = P.v >= 5 && !P.busy

  const posts = () => { if (busy || ready) return; P.go(5, 4, () => T.check(id => id === 'points')) }
  const place = () => {
    if (busy || !ready || (line && !own && placed[placed.length - 1] === which)) return
    const L = LINES[which]; setOwn(false); Pr.jump(0)
    const from = line ?? { b: 0, a: 9 }
    Ln.jump(0); setLine(from)
    Ln.go(1, 1.3, () => { setLine({ b: L.b, a: L.a }); setPlaced(p => [...p, which]); T.check(id => id === which) })
  }
  const predict = () => { if (busy || !line || own || which !== 'ls' || !placed.includes('ls') || Pr.v > 0) return; Pr.go(1, 0.7, () => T.check(id => id === 'pred')) }
  const choose = (k: LineKey) => { if (busy) return; setWhich(k) }
  const resetAll = () => { setWhich('l1'); setPlaced([]); setLine(null); setOwn(false); P.jump(0); Ln.jump(0); Pr.jump(0); T.reset() }
  const drag = (end: 0 | 1, y: number) => {
    if (!line) return
    const yl = end === 0 ? y : line.b * ENDS[0] + line.a, yr = end === 1 ? y : line.b * ENDS[1] + line.a
    const b = Math.round((yr - yl) / (ENDS[1] - ENDS[0]) * 100) / 100, a = Math.round((yl - b * ENDS[0]) * 10) / 10
    setOwn(true); Pr.jump(0); setLine({ b, a })
  }
  useKeys(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], k => {
    if (busy || !line || T.current) return
    setOwn(true); Pr.jump(0)
    setLine(l => l && (k === 'ArrowUp' || k === 'ArrowDown' ? { b: l.b, a: Math.round((l.a + (k === 'ArrowUp' ? 0.1 : -0.1)) * 10) / 10 } : { b: Math.round((l.b + (k === 'ArrowRight' ? 0.01 : -0.01)) * 100) / 100, a: l.a }))
  })

  const task = T.current
  const want: LineKey = task?.id === 'l2' ? 'l2' : task?.id === 'ls' || task?.id === 'pred' ? 'ls' : task ? 'l1' : which
  const { hint, next }: { hint: string; next: 'posts' | 'place' | 'pred' | 'w' | null } = (() => {
    if (P.busy) return { hint: '五根桩的坐标一个个标出来…', next: null }
    if (Ln.busy) return { hint: '钢直尺摆到这条线上，每根桩到尺子拉出一段残差…', next: null }
    if (Pr.busy) return { hint: '直尺向右延长，和 +20 μm 的换刀线相交…', next: null }
    if (!task) return { hint: '自己摆一条线，看能不能比 1.90 更小（拖直尺两端，或 ↑↓ 平移、←→ 改斜率）', next: null }
    if (!ready) return { hint: '读出坐标：五根桩是五次测量，每加工 200 件抽一件', next: 'posts' }
    if (task.id === 'pred') return which !== 'ls' || own ? { hint: '在“哪条线”里选“最小二乘线”', next: 'w' } : { hint: '预测换刀：直径偏大到 +20 μm 就该换刀', next: 'pred' }
    if (which !== want) return { hint: `在“哪条线”里选“${LINES[want].label}”`, next: 'w' }
    return { hint: want === 'ls' ? '放上这条线：最小二乘线，看残差平方和' : `放上这条线：${LINES[want].label}，看残差平方和`, next: 'place' }
  })()

  // 直尺正在挪：从上一条线慢慢转到这一条
  const tgt = LINES[which]
  const shown = line && Ln.busy ? { b: line.b + (tgt.b - line.b) * Ln.v, a: line.a + (tgt.a - line.a) * Ln.v } : line
  const settled = !!line && !Ln.busy
  const res = settled ? residuals(PAIRS, line!.b, line!.a) : null
  const q = settled ? sse(PAIRS, line!.b, line!.a) : null
  const st: PlateState = { posts: P.v, line: shown, res: settled ? 1 : 0, center: placed.includes('ls') || own, pred: own ? 0 : Pr.v, onDrag: settled && !busy && !task ? drag : undefined }
  const eqText = line ? (own ? lineText(line.b, line.a) : placed[placed.length - 1] === 'ls' && !own ? lineText(LS.b, LS.a, true) : LINES[placed[placed.length - 1] ?? which].label) : ''

  return (
    <LabShell title="统计和概率分布" lessons={LESSONS} current="6" narration={voiced(NARRATION['6'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="检验平台"
      stage={<Scene6 s={st} eq={settled ? eqText : ''} res={res} cx={st.pred > 0.99 ? changeX() : null} wide={Pr.v > 0 && !own} />}
      lesson={<LessonBlock no="6" title="该换刀了吗" concept="让残差平方和最小的那条线" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>车刀越用越钝，车出来的零件越来越粗。每加工 200 件抽一件量一量，得到五组成对数据 (x, y)。把它们画在坐标里就是<b className="text-white">散点图</b>；点大致沿一条向右上方的直线排列，叫<b className="text-white">正相关</b>。</p>
          <p className="mt-2"><b className="text-white">相关系数</b> r = Σ(x − x̄)(y − ȳ) ÷ √[Σ(x − x̄)² · Σ(y − ȳ)²]，|r| 越接近 1，线性相关越强。</p>
          <p className="mt-2">每个点的 y 减去直线上的预测值叫<b className="text-white">残差</b>。让残差平方和最小的那条线就是<b className="text-white">经验回归直线</b> ŷ = b̂x + â：b̂ = Σ(x − x̄)(y − ȳ) ÷ Σ(x − x̄)²，â = ȳ − b̂x̄，它一定过 (x̄, ȳ)。</p>
          <p className="mt-2">用回归方程预测，离量过的范围越远越不可靠。这 5 次测量大致在一条直线上，快到预测的时候要再量。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">回归直线找到了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">五个点大致排成一条直线。让残差平方和最小的那条是 ŷ = 1.55x − 0.3，它一定过 (6, 9)。照这条线估计，加工到大约 1310 件时该换刀；这已经超出了量过的范围，快到的时候要再量。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <Big cap="残差平方和 Q" value={q !== null ? fmt(q, 2) : '—'} color={q !== null ? (q < 1.905 ? '#35c7b3' : '#ff7ab6') : undefined} />
          {settled && <p className="mt-1 text-center font-formula text-[16px] italic text-white/80">{eqText}</p>}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="r" value={ready ? fmt(R, 3) : '—'} unit="相关系数" />
            <ParamTile symbol="b" value={line ? fmt(line.b, 2) : '—'} unit="斜率" />
            <ParamTile symbol="a" value={line ? fmt(line.a, 2) : '—'} unit="截距（μm）" />
          </div>
          {ready && <Table title="五组数据" head={['x（百件）', 'y（μm）', '预测', '残差', '残差²']}
            rows={PAIRS.map(([x, y], i) => [String(x), String(y), res ? fmt(line!.b * x + line!.a, 1) : '', res ? sgn(res[i], Math.abs(res[i] % 1) > 0.001 ? 1 : 0) : '', res ? fmt(res[i] ** 2, 2) : ''])} />}
          {placed.length > 0 && <Table title="三条线比一比" head={['直线', '残差平方和']} rows={KEYS.filter(k => placed.includes(k)).map(k => [LINES[k].label, fmt(sse(PAIRS, LINES[k].b, LINES[k].a), 2)])} />}
          {Pr.v > 0.99 && !own && <p className="row-in mt-3 text-[13.5px] text-white/85">(20 + 0.3) ÷ 1.55 ≈ <b className="text-white">{fmt(changeX(), 1)}</b>，也就是加工到大约 {Math.round(changeX() * 10) * 10} 件时该换刀。</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'posts'} pulse={next === 'posts'} onClick={posts} disabled={busy || ready}>读出坐标</LabButton>
        <LabButton primary={next === 'place'} pulse={next === 'place'} onClick={place} disabled={busy || !ready}>放上这条线</LabButton>
        <LabButton primary={next === 'pred'} pulse={next === 'pred'} onClick={predict} disabled={busy || !line || own || which !== 'ls' || !placed.includes('ls') || Pr.v > 0}>预测换刀</LabButton>
      </>}
      extras={
        <Control label="哪条线">
          <Segmented label="哪条线" pulse={next === 'w'} want={want} value={which} disabled={busy} onChange={v => choose(v as LineKey)} options={KEYS.map(k => ({ value: k, label: LINES[k].label }))} />
        </Control>
      }
    />
  )
}
