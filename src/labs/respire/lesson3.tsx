// 酶和细胞呼吸 · 第 3 课 酶怕什么：测淀粉酶在 0–100 ℃ 下的活性曲线；把冰过的和煮过的酶都放回 60 ℃ 再测；
// 换成过氧化氢酶，测 pH 3–11 的曲线。曲线来自示意模型，读数都带“约”。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useRun, useTick, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { PHS, PH_OPT, TEMPS, T_OPT, activityPH, activityT, pct, recover } from './physics'
import { BATHS, Bench3, MODELS, tubeP, tubeT } from './scene3'
import { Chart, Finale, H, Row } from './ui'
import { VOICE } from './voice'
import { BZ, M, Place, ST, TOP } from './world'

const TASKS: Task[] = [
  { id: 'curveT', text: '测温度曲线（六个点），找出最适温度', note: `60 ℃ 时活性最高，高温一侧掉得更陡` },
  { id: 'cold', text: '把 0 ℃ 的那支放回 60 ℃', note: '活性恢复到 100%：低温只是抑制' },
  { id: 'hot', text: '把 100 ℃ 的那支放回 60 ℃', note: '活性还是约 0：高温使酶永久失活' },
  { id: 'curvePH', text: '换成过氧化氢酶，测 pH 曲线（五个点），找出最适 pH', note: 'pH 7 时活性最高，过酸、过碱都失活' },
]
const O: V3 = [ST.l3, TOP, BZ + 0.45]
const at = (p: V3, dy = 0): V3 => [O[0] + p[0], O[1] + p[1] + dy, O[2] + p[2]]
const about = (a: number) => { const v = pct(a); return v === 100 ? '100%' : `约 ${v}%` }

export default function Lesson3() {
  const [mode, setMode] = useState<'T' | 'pH'>('T')
  const [doneT, setDoneT] = useState(false), [doneP, setDoneP] = useState(false), [backs, setBacks] = useState(0)
  const [hi, setHi] = useState<number | null>(null)
  const T = useTasks('gewu:respire:3', TASKS)
  const measure = useRun(5200, () => { if (mode === 'T') { setDoneT(true); T.check(id => id === 'curveT') } else { setDoneP(true); T.check(id => id === 'curvePH') } })
  const back = useRun(4200, () => { const n = backs + 1; setBacks(n); back.stop(0); T.check(id => (id === 'cold' && n >= 1) || (id === 'hot' && n >= 2)) })
  const busy = measure.busy || back.busy
  useTick(busy, 90)
  const pts = mode === 'T' ? TEMPS : PHS
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; const d = e.key === 'ArrowLeft' ? -1 : 1; setHi(h => h === null ? (d > 0 ? 0 : pts.length - 1) : Math.max(0, Math.min(pts.length - 1, h + d))) }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  }, [pts.length])
  const resetAll = () => { measure.stop(); back.stop(); setMode('T'); setDoneT(false); setDoneP(false); setBacks(0); setHi(null); T.reset() }

  const task = T.current
  const { hint, next, want }: { hint: string; next: 'measure' | 'back' | 'mode' | null; want?: 'T' | 'pH' } = (() => {
    if (!task) return { hint: '低温抑制酶，高温、过酸、过碱毁掉酶。', next: null }
    if (measure.busy) return { hint: mode === 'T' ? '六支试管各在一个温度下保温，再滴碘液…' : '五支试管各调到一个 pH，再加过氧化氢…', next: null }
    if (back.busy) return { hint: backs === 0 ? '冰过的那支放进 60 ℃，滴碘液…' : '煮过的那支放进 60 ℃，滴碘液…', next: null }
    if (task.id === 'curveT') return mode !== 'T' ? { hint: '先测温度的影响', next: 'mode', want: 'T' } : { hint: '测一测淀粉酶在 0 到 100 ℃ 下的活性', next: 'measure' }
    if (task.id === 'cold') return { hint: '60 ℃ 时活性最高。冰过的那支放回 60 ℃，会怎样？', next: 'back' }
    if (task.id === 'hot') return { hint: '冰过的恢复了。煮过的那支放回 60 ℃ 呢？', next: 'back' }
    return mode !== 'pH' ? { hint: '煮过的没有恢复。换成过氧化氢酶，测 pH 的影响', next: 'mode', want: 'pH' } : { hint: '测一测过氧化氢酶在 pH 3 到 11 下的活性', next: 'measure' }
  })()

  const mT = mode === 'T' && measure.busy ? Math.floor(measure.p.current * 6.99) : doneT ? 6 : 0
  const mP = mode === 'pH' && measure.busy ? Math.floor(measure.p.current * 5.99) : doneP ? 5 : 0
  const curveT = Array.from({ length: 51 }, (_, i) => ({ x: i * 2, y: activityT(i * 2) * 100 }))
  const curveP = Array.from({ length: 41 }, (_, i) => ({ x: 2 + i * 0.25, y: activityPH(2 + i * 0.25) * 100 }))
  const showBack = (k: number) => backs > k || (backs === k && back.busy && back.p.current > 0.6)
  const labels: Label[] = [
    ...BATHS.map(b => ({ id: `b${b.T}`, at: at([b.x * M, 0.2 * M, 0]), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: `${b.T} ℃ 水浴` })),
    ...[0, 1].filter(showBack).map(k => ({ id: `m${k}`, at: at([MODELS[k][0], MODELS[k][1] + 0.06 * M, MODELS[k][2]]), ax: k ? 0 : 1, className: `scene-tag key -translate-y-full ${k ? 'translate-x-1' : '-translate-x-1'}`, children: <><small>{k ? '煮过的' : '冰过的'} → 60 ℃</small>{about(recover(k ? 100 : 0))}</> })),
    ...(hi !== null ? [{ id: 'hi', at: at(mode === 'T' ? tubeT(hi) : tubeP(hi), -0.015 * M), ax: 0.5, className: 'scene-tag key translate-y-1', children: mode === 'T' ? <><small>{TEMPS[hi]} ℃</small>{hi < mT ? about(activityT(TEMPS[hi])) : '还没测'}</> : <><small>pH {PHS[hi]}</small>{hi < mP ? about(activityPH(PHS[hi])) : '还没测'}</> }] : []),
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="3" narration={voiced(NARRATION['3'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="测活性"
      stage={<Place at="l3" labels={labels}><group position={O}>
        <Bench3 run={{ measure: measure.p, back: back.p }} mode={mode} doneT={doneT} doneP={doneP} backs={backs} hi={hi} measuring={measure.busy} />
      </group></Place>}
      lesson={<LessonBlock no="3" title="酶怕什么" concept="低温抑制酶，高温、过酸、过碱毁掉酶" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>酶所催化的化学反应一般是在比较温和的条件下进行的。在最适温度和最适 pH 下，酶的活性最高；偏离最适条件，活性都会下降。</p>
          <p className="mt-2"><b className="text-white">温度过高、过酸、过碱</b>会使酶的空间结构遭到破坏，使酶永久失活。<b className="text-white">低温</b>只是使酶的活性降低，酶的空间结构稳定，在适宜的温度下活性可以升高。所以酶制剂适宜在低温下保存。</p>
          <p className="mt-2">两条曲线换了酶：探究温度的影响不用过氧化氢酶，因为过氧化氢受热自己会分解；探究 pH 的影响不用淀粉酶加碘液。</p>
          <p className="mt-2">糖化锅要守住温度；酶制剂和疫苗要冷藏；胃蛋白酶在强酸的胃里才干活。</p>
        </>} />}
      finale={T.finale && <Finale kicker="两条曲线都测完了" title="酶在最适温度、最适 pH 下活性最高" text="低温抑制酶的活性，升温后可以恢复；高温、过酸、过碱破坏酶的空间结构，酶永久失活。" notes="曲线来自示意模型：本实验室的淀粉酶取最适温度 60 ℃，过氧化氢酶取最适 pH 7，各点的活性都是约数。" />}
      panel={
        <Glass className="px-4 py-4">
          {mode === 'T' ? <>
            <H>淀粉酶的相对活性（模型）</H>
            <Chart xr={[0, 100]} yr={[0, 100]} xt={TEMPS} yt={[0, 50, 100]} xLabel="温度（℃）" yLabel="相对活性（%）" hi={hi} onDot={setHi}
              lines={[{ pts: curveT, color: '#c48ad8', dash: true }]} mark={doneT ? { x: T_OPT, text: '最适温度' } : null}
              dots={TEMPS.slice(0, mT).map(t => ({ x: t, y: activityT(t) * 100, color: '#7fe3d4' }))} />
            <H>放回 60 ℃ 以后</H>
            <div className="flex flex-col gap-1.5">
              <Row name="冰过的" seen={showBack(0)} on={showBack(0)} text={showBack(0) ? `${about(recover(0))}，碘液不变蓝` : '—'} />
              <Row name="煮过的" seen={showBack(1)} text={showBack(1) ? `${about(recover(100))}，碘液还是变蓝` : '—'} />
            </div>
          </> : <>
            <H>过氧化氢酶的相对活性（模型）</H>
            <Chart xr={[2, 12]} yr={[0, 100]} xt={PHS} yt={[0, 50, 100]} xLabel="pH" yLabel="相对活性（%）" hi={hi} onDot={setHi}
              lines={[{ pts: curveP, color: '#c48ad8', dash: true }]} mark={doneP ? { x: PH_OPT, text: '最适 pH' } : null}
              dots={PHS.slice(0, mP).map(p => ({ x: p, y: activityPH(p) * 100, color: '#ffe9a8' }))} />
          </>}
          <H>读数</H>
          <div className="grid grid-cols-3 gap-1.5 text-center text-[13px]">
            {(mode === 'T' ? TEMPS : PHS).map((v, i) => { const a = mode === 'T' ? activityT(v) : activityPH(v), seen = i < (mode === 'T' ? mT : mP)
              return <button key={v} onClick={() => setHi(i)} className={`rounded-lg px-1 py-1.5 ${hi === i ? 'bg-[#35c7b3]/25' : 'bg-white/6'}`}><div className="text-white/60">{mode === 'T' ? `${v} ℃` : `pH ${v}`}</div><div className="font-semibold tabular-nums">{seen ? about(a) : '—'}</div></button> })}
          </div>
          <p className="mt-2 text-[12.5px] text-white/50">点曲线上的点，或按键盘 ← →，场景里对应的试管会亮起来。</p>
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'measure'} pulse={next === 'measure'} disabled={busy || (mode === 'T' ? doneT : doneP)} onClick={() => { setHi(null); measure.start() }}>测曲线</LabButton>
        <LabButton primary={next === 'back'} pulse={next === 'back'} disabled={busy || !doneT || backs >= 2} onClick={() => back.start()}>放回 60 ℃</LabButton>
      </>}
      extras={
        <Control label="条件">
          <Segmented label="条件" pulse={next === 'mode'} want={want ?? null} value={mode} disabled={busy} onChange={v => { setMode(v as 'T' | 'pH'); setHi(null) }} options={[{ value: 'T', label: '温度' }, { value: 'pH', label: 'pH' }]} />
        </Control>
      }
    />
  )
}
