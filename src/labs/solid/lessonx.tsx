// 立体几何 · 拓展课：最短的路（表面上的最短路径）、切一只球（球的截面）、画在纸上（斜二测画法）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import SceneX from './scenex'
import { useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { BALL, BALL_D, BOX, boxPaths, fx, obliqueArea, PLATE, piText, sphereCut } from './physics'
import type { XState } from './stationx'
import { Big, F, Step, Table } from './ui'

type Topic = XState['topic']
const TASKS: Task[] = [
  { id: 'box', text: '最短的路：把纸盒按三种方式摊开，各拉一次红线', note: '6.40、6.71、7.28 dm：最短的是 6.40 dm' },
  { id: 'ball', text: '切一只球：在离球心 0、1.8、3 dm 处各切一次', note: '截面都是圆，离球心越远越小，到 3 dm 只碰到一个点' },
  { id: 'draw', text: '画在纸上：把 4 dm 见方的板画成直观图，量面积', note: '直观图 5.66 dm²，是原来 16 dm² 的 √2/4' },
]
const TOPICS: Record<Topic, string> = { box: '最短的路', ball: '切一只球', draw: '画在纸上' }
const KEYS = Object.keys(TOPICS) as Topic[]
const WAYS = ['前面和顶面', '左面和顶面', '前面和右面']
const BP = boxPaths(BOX.a, BOX.b, BOX.c)

export default function LessonX() {
  const [topic, setTopic] = useState<Topic>('box')
  const [way, setWay] = useState<0 | 1 | 2>(0)
  const [lens, setLens] = useState<number[]>([])
  const [di, setDi] = useState(0)
  const [cuts, setCuts] = useState<number[]>([])
  const U = useMotion(0), Ln = useMotion(0), K = useMotion(0), Lf = useMotion(0), H = useMotion(0), D = useMotion(0)
  const [area, setArea] = useState(false)
  const T = useTasks('gewu:solid:x', TASKS)
  const busy = U.busy || Ln.busy || K.busy || Lf.busy || H.busy || D.busy
  const d = BALL_D[di], cutAt = sphereCut(BALL, d)

  // 最短的路
  const unfold = () => { if (busy || U.v > 0.999) return; U.go(1, 0.6) }
  const pull = () => { if (busy || U.v < 0.999 || Ln.v > 0.999) return; Ln.go(1, 0.55, () => { const n = lens.includes(way) ? lens : [...lens, way]; setLens(n); if (n.length === 3) T.check(id => id === 'box') }) }
  const nextWay = () => { if (busy) return; Ln.jump(0); U.go(0, 1.2, () => setWay(w => ((w + 1) % 3) as 0 | 1 | 2)) }
  // 切一只球
  const cut = () => { if (busy || K.v > 0.999) return; K.go(1, 0.5, () => { if (d >= BALL) { const n = cuts.includes(di) ? cuts : [...cuts, di]; setCuts(n); if (n.length === 3) T.check(id => id === 'ball') } }) }
  const lift = () => { if (busy || K.v < 0.999 || d >= BALL || Lf.v > 0.999) return; Lf.go(1, 0.6, () => { const n = cuts.includes(di) ? cuts : [...cuts, di]; setCuts(n); if (n.length === 3) T.check(id => id === 'ball') }) }
  const nextD = () => { if (busy) return; K.jump(0); Lf.jump(0); setDi(i => (i + 1) % 3) }
  // 画在纸上
  const drawH = () => { if (busy || H.v > 0.999) return; H.go(1, 0.7) }
  const drawD = () => { if (busy || H.v < 0.999 || D.v > 0.999) return; D.go(1, 0.7) }
  const measure = () => { if (busy || D.v < 0.999 || area) return; setArea(true); T.check(id => id === 'draw') }

  const choose = (t: Topic) => { if (busy) return; setTopic(t) }
  const resetAll = () => { setTopic('box'); setWay(0); setLens([]); setDi(0); setCuts([]); setArea(false); [U, Ln, K, Lf, H, D].forEach(m => m.jump(0)); T.reset() }

  const task = T.current
  const want = (task?.id ?? 'draw') as Topic
  type Nx = 'topic' | 'a' | 'b' | 'c' | null
  const { hint, next }: { hint: string; next: Nx } = (() => {
    if (!task) return { hint: '摊平找最短路；平面截球得到圆；斜二测画法纵深减半。', next: null }
    if (U.busy) return { hint: '纸盒摊开…', next: null }
    if (Ln.busy) return { hint: '红线拉直…', next: null }
    if (K.busy) return { hint: '热丝切过去…', next: null }
    if (Lf.busy) return { hint: '搬开上面一块…', next: null }
    if (H.busy || D.busy) return { hint: '照着木板往图板上画…', next: null }
    if (topic !== want) return { hint: `在“做哪一件”里选“${TOPICS[want]}”`, next: 'topic' }
    if (topic === 'box') {
      if (lens.includes(way)) return { hint: '换一种摊法', next: 'c' }
      if (U.v < 0.999) return { hint: `摊开：${WAYS[way]}摊在同一个平面里`, next: 'a' }
      return { hint: '拉红线：在摊平的纸上，两点之间拉直', next: 'b' }
    }
    if (topic === 'ball') {
      if (cuts.includes(di)) return { hint: '换一个位置再切', next: 'c' }
      if (K.v < 0.999) return { hint: `切下去：热丝在离球心 ${fx(d, 1).replace('.0', '')} dm 处`, next: 'a' }
      return { hint: '搬开一半，看截面', next: 'b' }
    }
    if (H.v < 0.999) return { hint: '画横边：横着的边长度不变', next: 'a' }
    if (D.v < 0.999) return { hint: '画纵深边：斜 45°，长度减半', next: 'b' }
    return { hint: '量面积：直观图是个平行四边形', next: 'c' }
  })()

  const st: XState = { topic, way, unfold: U.v, line: Ln.v, d: K.v > 0 ? d : null, cut: K.v, lift: Lf.v, h: H.v, dpt: D.v, area }
  const btn = topic === 'box' ? [['摊开', unfold, busy || U.v > 0.999 || lens.includes(way)], ['拉红线', pull, busy || U.v < 0.999 || Ln.v > 0.999], ['换一种摊法', nextWay, busy]] as const
    : topic === 'ball' ? [['切下去', cut, busy || K.v > 0.999], ['搬开一半', lift, busy || K.v < 0.999 || d >= BALL || Lf.v > 0.999], ['换一个位置', nextD, busy]] as const
      : [['画横边', drawH, busy || H.v > 0.999], ['画纵深边', drawD, busy || H.v < 0.999 || D.v > 0.999], ['量面积', measure, busy || D.v < 0.999 || area]] as const
  return (
    <LabShell title="立体几何" lessons={LESSONS} current="x" narration={voiced(NARRATION['x'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={TOPICS[topic]}
      stage={<SceneX st={st} lens={lens} />}
      lesson={<LessonBlock no="拓展" title="最短的路 · 切一只球 · 画在纸上" concept="摊平、截开、画下来，立体变成平面" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">最短的路</b>：沿表面走，把经过的两个面摊在一个平面里，两点之间线段最短。经过的面不同，摊法不同，要比一比。</p>
          <p className="mt-2"><b className="text-white">球的截面</b>：用平面截球，截面是圆。球心到截面的距离是 <F>d</F>，截面圆的半径 <F>r = √(R² − d²)</F>。<F>d = 0</F> 时是大圆。</p>
          <p className="mt-2"><b className="text-white">斜二测画法</b>：平行于 <F>x</F> 轴的线段长度不变；平行于 <F>y</F> 轴的线段画成和 <F>x′</F> 轴成 45°，长度减半。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三件都做完了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">沿表面的最短路，要把表面摊平再连线。平面截球，截面是圆，离球心越远越小。斜二测画法里，纵深方向画成 45°、长度减半。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          {topic === 'box' && <>
            <Big cap={`纸盒 ${BOX.a} × ${BOX.b} × ${BOX.c} dm`} value={Ln.v > 0.999 ? fx(BP.paths[way]) : '—'} unit="dm" color="#ff8a80" />
            {WAYS.map((w, i) => <Step key={w} k={w} on={lens.includes(i)}>{lens.includes(i) ? `${fx(BP.paths[i])} dm` : '—'}</Step>)}
            {lens.length === 3 && <p className="mt-2 text-[14px] text-white/85">最短的是 {fx(BP.min)} dm：√((3 + 2)² + 4²) = √41</p>}
          </>}
          {topic === 'ball' && <>
            <Big cap="截面圆的半径 r = √(R² − d²)" value={Lf.v > 0.999 || (K.v > 0.999 && d >= BALL) ? fx(cutAt.r) : '—'} unit="dm" color="#ffcf7a" />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <ParamTile symbol="R" value={String(BALL)} unit="dm · 球的半径" />
              <ParamTile symbol="d" value={fx(d, 1)} unit="dm · 离球心多远" />
            </div>
            <Table title="记录" head={['离球心', '截面半径', '截面面积']} rows={cuts.map(i => { const c = sphereCut(BALL, BALL_D[i]); return [`${fx(BALL_D[i], 1)} dm`, `${fx(c.r)} dm`, c.r > 0 ? `${piText(c.k)} dm²` : '一个点'] })} />
          </>}
          {topic === 'draw' && <>
            <Big cap="直观图的面积" value={area ? fx(obliqueArea(PLATE * PLATE)) : '—'} unit="dm²" color="#ffcf7a" />
            <Step k="原来的正方形" on>{PLATE} × {PLATE} = {PLATE * PLATE} dm²</Step>
            <Step k="底（横边不变）" on={H.v > 0.999}>{fx(PLATE)} dm</Step>
            <Step k="高 2 × sin 45°" on={D.v > 0.999}>{fx(PLATE / 2 * Math.SQRT1_2)} dm</Step>
            <Step k="面积之比" on={area}>√2/4 ≈ {fx(obliqueArea(1), 3)}</Step>
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'a'} pulse={next === 'a'} onClick={btn[0][1]} disabled={btn[0][2]}>{btn[0][0]}</LabButton>
        <LabButton primary={next === 'b'} pulse={next === 'b'} onClick={btn[1][1]} disabled={btn[1][2]}>{btn[1][0]}</LabButton>
        <LabButton primary={next === 'c'} pulse={next === 'c'} onClick={btn[2][1]} disabled={btn[2][2]}>{btn[2][0]}</LabButton>
      </>}
      extras={
        <Control label="做哪一件">
          <Segmented label="做哪一件" pulse={next === 'topic'} want={want} value={topic} disabled={busy} onChange={v => choose(v as Topic)} options={KEYS.map(k => ({ value: k, label: TOPICS[k] }))} />
        </Control>
      }
    />
  )
}
