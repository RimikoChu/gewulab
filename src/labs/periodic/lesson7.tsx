// 元素周期律 · 第 7 课 周期律和预测：展厅中央的曲线屏，整面周期表墙在后面。
// 画出 1~18 号的原子半径曲线和化合价曲线；盖住 32 号锗，用上下左右四个邻居求平均，预测它的相对原子质量和密度，再揭开对答案。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useState } from 'react'
import { Glass as Panel, Control, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import Scene7, { screenPoint, type Curve } from './scene7'
import { LESSONS, goLesson } from './lessons'
import { useRun } from './parts'
import { Fin } from './fin'
import { GE, cname, fix, gePredict, radius, sym, valence } from './physics'
import { cellAt } from './wall'
import type { SpotKey } from './world'

const TASKS: Task[] = [
  { id: 'r', text: '画出 1~18 号的原子半径曲线', note: '从锂到氟一路下降，到钠突然跳高，再一路降到氯：同一种起伏重复出现' },
  { id: 'v', text: '换成化合价曲线，读出氯的最高正价和最低负价', note: '氯 +7 和 −1，绝对值加起来是 8；最高正价从 +1 一格格升到 +7' },
  { id: 'of', text: '想一想：氧和氟为什么没有最高正价那个点', note: '氧和氟没有和最外层电子数相等的最高正价，所以第二周期到氮的 +5 就停了' },
  { id: 'p', text: '盖住 32 号，用四个邻居预测它的相对原子质量和密度', note: '(28.1 + 118.7 + 69.7 + 74.9) ÷ 4 ≈ 72.9；密度 (2.33 + 7.31 + 5.91 + 5.73) ÷ 4 ≈ 5.32 g/cm³' },
  { id: 'show', text: '揭开挡板，对一对实测值', note: '锗实测 72.6、5.32 g/cm³：相对原子质量只差 0.3，密度一样' },
]

export default function Lesson7() {
  const [curve, setCurve] = useState<Curve>('r')
  const [drawn, setDrawn] = useState<Curve[]>([])
  const [view, setView] = useState<SpotKey>('l7')
  const T = useTasks('gewu:periodic:7', TASKS)
  const draw = useRun(3.2, () => { T.check(id => id === curve); if (curve === 'v') setTimeout(() => T.check(id => id === 'of'), 2400) })
  const pred = useRun(4.5, () => T.check(id => id === 'p'))
  const show = useRun(2, () => T.check(id => id === 'show'))
  const pick = (c: Curve) => { setCurve(c); draw.snap(drawn.includes(c) ? 3.2 : 0) }
  const doDraw = () => { if (drawn.includes(curve)) return; setDrawn(d => [...d, curve]); draw.run() }
  const doPred = () => { setView('l7w'); setTimeout(() => pred.run(), 1600) }
  const resetAll = () => { setCurve('r'); setDrawn([]); draw.snap(0); pred.snap(0); show.snap(0); setView('l7'); T.reset() }

  const task = T.current
  const predicted = pred.k >= 1, shown = show.k >= 1
  const { hint, next }: { hint: string; next: 'el' | 'draw' | 'pred' | 'show' | null } = (() => {
    if (!task) return { hint: '元素的性质随原子序数周期性地变化，根子在核外电子排布的周期性变化。知道位置，就能预测性质。', next: null }
    if (draw.busy) return { hint: '曲线按原子序数从小到大一点点画出来…', next: null }
    if (task.id === 'r') return { hint: '把 1~18 号的原子半径画成曲线', next: 'draw' }
    if (task.id === 'v') return curve !== 'v' ? { hint: '选“化合价”', next: 'el' } : { hint: '把最高正价和最低负价画成曲线', next: 'draw' }
    if (task.id === 'of') return { hint: '看第二周期：氧和氟的位置为什么空着…', next: null }
    if (task.id === 'p') return view !== 'l7w' || !pred.busy ? (view === 'l7w' ? { hint: '32 号那一格盖住了，四个邻居亮起来…', next: null } : { hint: '墙上 32 号那一格盖住了。用它上下左右四个邻居预测它', next: 'pred' }) : { hint: '四个邻居的数一个个飞出来，求平均…', next: null }
    return show.busy ? { hint: '挡板卷起来…', next: null } : { hint: '揭开挡板，对一对实测值', next: 'show' }
  })()
  const P = gePredict()
  const nb = GE.neighbors
  const labels: Label[] = view === 'l7w'
    ? [
      ...nb.map((n, i) => ({ id: `n${n.Z}`, at: [cellAt(n.Z)[0] + (n.at === '左' ? -1.6 : n.at === '右' ? 1.6 : 0), cellAt(n.Z)[1] + (n.at === '上' ? 1.6 : n.at === '下' ? -1.6 : 0), 0.6] as [number, number, number], ax: n.at === '左' ? 1 : n.at === '右' ? 0 : 0.5, className: `scene-tag !px-2 !text-[14px] transition-opacity ${n.at === '上' ? '-translate-y-full' : n.at === '下' ? '' : '-translate-y-1/2'}`, style: { opacity: pred.k * 5 - i > 0.3 ? 1 : 0 }, children: <><small>{n.at} {sym(n.Z)}</small>{n.mass} · {n.rho}</> })),
      ...(predicted ? [{ id: 'ge', at: [cellAt(GE.Z)[0], cellAt(GE.Z)[1] - 0.6, 0.8] as [number, number, number], ax: 0.5, className: 'scene-tag key', children: <><small>预测</small>{fix(P.mass, 1)} · {fix(P.rho, 2)}</> }] : []),
      ...(shown ? [{ id: 'real', at: [cellAt(GE.Z)[0], cellAt(GE.Z)[1] + 0.6, 0.8] as [number, number, number], ax: 0.5, className: 'scene-tag !bg-[#ffcf5c] -translate-y-full', children: <><small>锗 实测</small>{GE.mass} · {GE.rho}</> }] : []),
    ]
    : drawn.includes(curve) && draw.k >= 1 ? (curve === 'r'
      ? [{ id: 'na', at: screenPoint(11, radius(11), 'r'), ax: 0.5, className: 'scene-tag -translate-y-[140%] !text-[14px]', children: <><small>钠</small>跳高</> }, { id: 'li', at: screenPoint(3, radius(3), 'r'), ax: 0.5, className: 'scene-tag -translate-y-[140%] !text-[14px]', children: <><small>锂</small>跳高</> }]
      : [{ id: 'cl1', at: screenPoint(17, 7, 'v'), ax: 1, className: 'scene-tag key -translate-y-1/2 -translate-x-3 !text-[14px]', children: <><small>氯</small>+7</> }, { id: 'cl2', at: screenPoint(17, -1, 'v'), ax: 1, className: 'scene-tag key translate-y-2 -translate-x-3 !text-[14px]', children: <><small>氯</small>−1</> }])
      : []
  const cl = valence(17)!
  return (
    <LabShell title="元素周期律" lessons={LESSONS} current="7" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['7'], VOICE)} actionsLabel="曲线屏和挡板"
      stage={<Scene7 view={view} p={{ curve, drawK: drawn.includes(curve) ? draw.k : 0, predK: pred.k, showK: show.k }} labels={labels} />}
      lesson={<LessonBlock no="7" title="周期律和预测" concept="性质随原子序数周期性变化" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>元素的性质随着原子序数的递增而呈周期性的变化，这一规律叫做元素周期律。元素性质的周期性变化是原子核外电子排布周期性变化的必然结果。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>主族元素的最高正化合价 = 最外层电子数（O、F 除外）</li>
            <li>非金属元素：最高正价和最低负价的绝对值之和为 8</li>
            <li>知道元素在周期表里的位置，可以推测它的性质</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">门捷列夫在周期表里给当时还没发现的元素留了空位，并预言了它们的性质，其中的“类硅”后来被发现，就是锗。用邻居求平均是他用过的办法；这里用的是今天的数据。</p>
        </>} />}
      finale={T.finale && <Fin tag="曲线画完了，锗也算出来了" big="性质随原子序数周期性变化，知道位置就能预测性质">半径和化合价按原子序数一遍遍重复同一种起伏。用四个邻居求平均，预测锗 {fix(P.mass, 1)}、{fix(P.rho, 2)} g/cm³，实测 {GE.mass}、{GE.rho} g/cm³。</Fin>}
      panel={
        <Panel className="px-4 py-4">
          {view !== 'l7w' ? <>
            <h2 className="text-[12.5px] text-white/55">{curve === 'r' ? '原子半径（nm）' : '化合价'}</h2>
            {curve === 'r'
              ? <div className="mt-2 grid grid-cols-3 gap-2"><ParamTile symbol="锂" value={fix(radius(3), 3)} unit="第二周期最大" /><ParamTile symbol="氟" value={fix(radius(9), 3)} unit="第二周期最小" /><ParamTile symbol="钠" value={fix(radius(11), 3)} unit="又跳高" /></div>
              : <div className="mt-2 grid grid-cols-3 gap-2"><ParamTile symbol="氯 最高" value={`+${cl.max}`} unit="= 最外层 7" /><ParamTile symbol="氯 最低" value={String(cl.min).replace('-', '−')} unit="= 7 − 8" /><ParamTile symbol="绝对值和" value={String(cl.max! - cl.min!)} unit="非金属都是 8" /></div>}
            <p className="mt-3 text-[13.5px] leading-relaxed text-white/70">{curve === 'r' ? '每一周期从左到右，半径一路减小；换到下一周期，多了一层电子，半径一下子跳高。稀有气体不参加比较，没有画。' : '第二周期：Li +1、Be +2、B +3、C +4 和 −4、N +5 和 −3、O −2、F −1；第三周期从 Na +1 到 Cl +7 和 −1。'}</p>
          </> : <>
            <h2 className="text-[12.5px] text-white/55">用邻居预测 32 号</h2>
            <div className="mt-2 flex flex-col gap-1 text-[14px] tabular-nums">
              <div className="flex justify-between px-3 text-[12.5px] text-white/50"><span>邻居</span><span>相对原子质量 · 密度 g/cm³</span></div>
              {nb.map((n, i) => <div key={n.Z} className="flex justify-between rounded-lg bg-white/8 px-3 py-1.5" style={{ opacity: pred.k * 5 - i > 0.3 ? 1 : 0.35 }}><span>{n.at} · {cname(n.Z)} {sym(n.Z)}</span><span>{n.mass} · {n.rho}</span></div>)}
              <div className="flex justify-between rounded-lg bg-[#35c7b3]/25 px-3 py-1.5 font-semibold"><span>平均（预测）</span><span>{predicted ? `${fix(P.mass, 1)} · ${fix(P.rho, 2)}` : '—'}</span></div>
              <div className="flex justify-between rounded-lg bg-[#ffcf5c]/20 px-3 py-1.5 font-semibold"><span>锗（实测）</span><span>{shown ? `${GE.mass} · ${GE.rho}` : '—'}</span></div>
            </div>
            {shown && <p className="mt-3 text-[13.5px] text-white/75">相对原子质量差 {fix(P.mass - GE.mass, 1)}，密度差 {fix(Math.abs(P.rho - GE.rho), 2)}</p>}
          </>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'draw'} pulse={next === 'draw'} onClick={doDraw} disabled={drawn.includes(curve) || draw.busy || view !== 'l7'}>画曲线</LabButton>
        <LabButton pulse={next === 'pred'} onClick={doPred} disabled={drawn.length < 2 || draw.busy || view !== 'l7'}>用邻居预测</LabButton>
        <LabButton pulse={next === 'show'} onClick={() => show.run()} disabled={!predicted || show.busy || shown}>揭开对答案</LabButton>
      </>}
      extras={
        <Control label="曲线">
          <Segmented label="曲线" pulse={next === 'el'} want={next === 'el' ? 'v' : null} value={curve} onChange={k => pick(k as Curve)} disabled={draw.busy || view !== 'l7'} options={[{ value: 'r', label: '原子半径' }, { value: 'v', label: '化合价' }]} />
        </Control>
      }
    />
  )
}
