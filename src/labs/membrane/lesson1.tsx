// 物质进出细胞 · 第 1 课 水往哪边走：长颈漏斗里装蔗糖溶液、斗口扎半透膜、倒放进清水，看颈里的液面升起来；换浓度、换纱布、两侧一样浓各做一次。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useRun, useTick, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { SUCROSE, riseCm, waterFlow, type Film } from './physics'
import { BK, LENS, LENS_R, MOUTH, Scene1, ZERO } from './scene1'
import { FUNNEL } from './gear'
import { Finale, H, Row } from './ui'
import { VOICE } from './voice'
import { BZ, M, Place, ST, TOP } from './world'

const TASKS: Task[] = [
  { id: 'low', text: '漏斗里装 0.10 g/mL 的蔗糖溶液，放进清水，等液面停住', note: '液面比烧杯高出 4 cm（示意）：水进了漏斗' },
  { id: 'high', text: '换成 0.30 g/mL 再做一次，比一比哪次升得高', note: '0.30 g/mL 升到 12 cm：浓度差越大，渗透越明显' },
  { id: 'gauze', text: '把半透膜换成纱布，装 0.30 g/mL 再做', note: '液面不升：纱布让蔗糖也漏了出去，不是半透膜' },
  { id: 'equal', text: '膜换回来，烧杯里也换成 0.30 g/mL', note: '两侧一样浓，没有浓度差，液面不动' },
]
type Setup = { c: number; film: Film; out: number }
const DONE: Record<string, (s: Setup) => boolean> = {
  low: s => s.c === 0.1 && s.film === 'semi' && s.out === 0,
  high: s => s.c === 0.3 && s.film === 'semi' && s.out === 0,
  gauze: s => s.c === 0.3 && s.film === 'gauze',
  equal: s => s.film === 'semi' && s.out === s.c && s.c === 0.3,
}
const O: V3 = [ST.l1, TOP, BZ]

export default function Lesson1() {
  const [c, setC] = useState(0.1)
  const [setup, setSetup] = useState<Setup | null>(null)       // 最近一次装好的装置
  const [settled, setSettled] = useState(false)
  const level = useRef(0)
  const T = useTasks('gewu:membrane:1', TASKS)
  const target = setup ? riseCm(setup.c, setup.out, setup.film) : 0
  const run = useRun(target > 0 ? 2200 + target * 180 : 3200, () => setSettled(true))
  useTick(run.busy, 60)
  // 液面：先快后慢地升到目标（像真实的渗透那样越来越慢）
  level.current = setup ? target * (1 - Math.pow(1 - run.p.current, 2.2)) : 0
  useEffect(() => { if (settled && setup) T.check(id => DONE[id](setup)) }, [settled, setup])   // eslint-disable-line react-hooks/exhaustive-deps
  const start = (s: Setup) => { setSetup(s); setSettled(false); level.current = 0; setTimeout(() => run.start(), 30) }
  const resetAll = () => { run.stop(); setC(0.1); setSetup(null); setSettled(false); level.current = 0; T.reset() }

  const task = T.current, film = setup?.film ?? 'semi', out = setup?.out ?? 0, cIn = setup?.c ?? c
  const flow = setup ? waterFlow(setup.c, setup.out, setup.film) : 'none'
  const busy = run.busy
  const { hint, next }: { hint: string; next: 'pick' | 'start' | 'gauze' | 'equal' | null } = (() => {
    if (!task) return { hint: '有半透膜、膜两侧有浓度差，才发生渗透。', next: null }
    if (busy) return { hint: setup?.film === 'gauze' ? '纱布这次，看液面和烧杯里的颜色…' : target > 0 ? '水穿过半透膜进了漏斗，液面在升…' : '看液面动不动…', next: null }
    if (task.id === 'low') return c !== 0.1 ? { hint: '先选 0.10 g/mL 的蔗糖溶液', next: 'pick' } : { hint: '先装 0.10 g/mL 的蔗糖溶液，放进清水里', next: 'start' }
    if (task.id === 'high') return c !== 0.3 ? { hint: '液面停在 4 cm。换一瓶更浓的', next: 'pick' } : { hint: '装好 0.30 g/mL 的，放进清水里', next: 'start' }
    if (task.id === 'gauze') return c !== 0.3 ? { hint: '先选回 0.30 g/mL', next: 'pick' } : { hint: '把半透膜换成纱布，再看一次', next: 'gauze' }
    return c !== 0.3 ? { hint: '先选回 0.30 g/mL', next: 'pick' } : { hint: '膜换回来，把烧杯里也换成一样浓的糖水', next: 'equal' }
  })()

  const cm = level.current, neckX = O[0] + 0.12 * M, topY = O[1] + (MOUTH + FUNNEL.bulb + 0.01 + (ZERO - MOUTH - FUNNEL.bulb - 0.01) + cm / 100) * M
  const labels: Label[] = [
    { id: 'h', at: [neckX + 0.04 * M, topY, O[2]], className: 'scene-tag key -translate-y-1/2 translate-x-2', children: <><small>高出</small>{cm.toFixed(1)} cm<small className="ml-1.5">示意</small></> },
    { id: 'in', at: [neckX - 0.02 * M, O[1] + (MOUTH + 0.03) * M, O[2] + 0.02 * M], ax: 1, className: 'scene-tag -translate-x-2 -translate-y-1/2', children: <><small>漏斗内</small>{cIn.toFixed(2)} g/mL</> },
    { id: 'out', at: [neckX - BK.r * M, O[1] + 0.04 * M, O[2] + 0.2], ax: 1, className: 'scene-tag -translate-x-2 -translate-y-1/2', children: <><small>烧杯内</small>{out === 0 ? '清水' : `${out.toFixed(2)} g/mL`}</> },
    { id: 'film', at: [neckX + FUNNEL.r * M, O[1] + MOUTH * M, O[2] + 0.2], ax: 0, name: true, className: 'scene-name translate-x-2 translate-y-1', children: film === 'semi' ? '半透膜（玻璃纸）' : '纱布' },
    { id: 'lens', at: [O[0] + LENS[0], O[1] + LENS[1] + LENS_R + 0.1, O[2] + LENS[2]], ax: 0.5, className: 'scene-name -translate-y-full', children: '膜附近，放大' },
    { id: 'st', at: [O[0], O[1] + 0.5 * M, O[2] - 0.3], ax: 1, name: true, className: 'scene-name -translate-x-2', children: '铁架台' },
  ]
  const dir = flow === 'in' ? '向漏斗内' : flow === 'out' ? '向烧杯内' : '没有净移动'
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="1" narration={voiced(NARRATION['1'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="渗透装置"
      stage={<Place at="osmo" labels={labels}><group position={O}><Scene1 cIn={cIn} cOut={out} film={film} flow={flow} level={level} run={run.p} /></group></Place>}
      lesson={<LessonBlock no="1" title="水往哪边走" concept="水往溶液浓度高的一侧渗透" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>水分子（或其他溶剂分子）通过半透膜的扩散，叫作<b className="text-white">渗透作用</b>。</p>
          <p className="mt-2">发生渗透作用要有两个条件：一是有<b className="text-white">半透膜</b>，二是膜两侧的溶液有<b className="text-white">浓度差</b>。</p>
          <p className="mt-2">水分子是双向通过的：单位体积里水分子多的一侧（溶液浓度低的一侧）过来的更多，所以看上去是水往浓的那一边走。液面停住时，水分子还在进进出出，只是进出一样多。</p>
        </>} />}
      finale={T.finale && <Finale kicker="四次都做完了" title="有半透膜、膜两侧有浓度差，水就从浓度低的一侧向浓度高的一侧渗透" text="浓度差越大，渗透越明显：0.10 g/mL 升 4 cm，0.30 g/mL 升 12 cm。换成纱布、或者两侧一样浓，液面都不升。" notes="液面高度是示意值，只用来比大小；为了看清，蔗糖溶液画成了淡黄色。" />}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">漏斗液面比烧杯高出</div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{cm.toFixed(1)}<span className="ml-1 text-[15px] font-medium text-white/55">cm · 示意</span></div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="漏斗内" value={cIn.toFixed(2)} unit="g/mL · 蔗糖溶液" />
            <ParamTile symbol="烧杯内" value={out === 0 ? '清水' : out.toFixed(2)} unit={out === 0 ? '浓度 0' : 'g/mL · 蔗糖溶液'} />
          </div>
          <H>水的净移动</H>
          <Row name={film === 'semi' ? '半透膜' : '纱布'} text={setup ? dir : '还没装好'} on={!!setup} />
          <H>做过的几次</H>
          <div className="flex flex-col gap-1.5">
            {TASKS.map(t => { const s = t.id === 'low' ? { c: 0.1, film: 'semi' as Film, out: 0 } : t.id === 'high' ? { c: 0.3, film: 'semi' as Film, out: 0 } : t.id === 'gauze' ? { c: 0.3, film: 'gauze' as Film, out: 0 } : { c: 0.3, film: 'semi' as Film, out: 0.3 }
              return <Row key={t.id} seen={!!T.done[t.id]} name={`${s.c.toFixed(2)}${s.film === 'gauze' ? ' 纱布' : ''}`} text={T.done[t.id] ? `${s.out ? '烧杯 0.30 · ' : ''}高出 ${riseCm(s.c, s.out, s.film)} cm` : '—'} /> })}
          </div>
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'start'} disabled={busy} onClick={() => start({ c, film: 'semi', out: 0 })}>装好放入清水</LabButton>
        <LabButton pulse={next === 'gauze'} disabled={busy} onClick={() => start({ c, film: 'gauze', out: 0 })}>换成纱布</LabButton>
        <LabButton pulse={next === 'equal'} disabled={busy} onClick={() => start({ c, film: 'semi', out: c })}>烧杯也换成糖水</LabButton>
      </>}
      extras={
        <Control label="漏斗里的蔗糖溶液">
          <Segmented label="漏斗里的蔗糖溶液" pulse={next === 'pick'} want={next === 'pick' ? (task?.id === 'low' ? '0.1' : '0.3') : null} value={String(c)} disabled={busy} onChange={v => { setC(Number(v)); setSetup(null); setSettled(false); level.current = 0 }} options={SUCROSE.map(x => ({ value: String(x), label: `${x.toFixed(2)} g/mL` }))} />
        </Control>
      }
    />
  )
}
