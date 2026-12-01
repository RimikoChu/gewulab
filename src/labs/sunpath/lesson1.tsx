// 昼夜长短和正午太阳高度 · 第 1 课 直射点一年走到哪：让日期走过四个节气，看地球仪上的直射点在两条回归线之间上下移动；
// 数夏半年、冬半年各多少天；跳到 5 月 1 日、10 月 1 日读直射点。面板上是“直射点纬度—日期”曲线，日期竖线可以拖。
import { useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { LabStage, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { GLOBE, LAMP_X, ringFacing } from './globe'
import { useDays, useKeys, wrapN } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { Big, Chart, Fin, H2, MONTH_TICKS, Rows, nameTag, valTag } from './parts'
import { TERM, TERM_NAME, TILT, dateText, dayOfYear, declination, halfYears, latText, speed, type TermKey } from './physics'
import { VOICE } from './voice'
import { NEAR, SPOT, type Want } from './world'

const ORDER: TermKey[] = ['summer', 'autumn', 'winter', 'spring']
const [SUMMER_DAYS, WINTER_DAYS] = halfYears()
const MAY1 = dayOfYear(5, 1), OCT1 = dayOfYear(10, 1)
const TASKS: Task[] = [
  { id: 'summer', text: '走到夏至，读直射点；比一比这天和春分那天直射点各移动多少', note: '夏至直射北回归线 23°26′N；春分这天移动约 0.40°，夏至几乎不动' },
  { id: 'terms', text: '接着走到秋分、冬至、下一个春分，记下直射点', note: '秋分 0°，冬至 23°26′S，春分又回到 0°' },
  { id: 'count', text: '数一数：春分到秋分、秋分到下一个春分各多少天', note: `夏半年 ${SUMMER_DAYS} 天，冬半年 ${WINTER_DAYS} 天：夏半年长` },
  { id: 'jump', text: '跳到 5 月 1 日、10 月 1 日，读直射点', note: '5 月 1 日约 15°N，10 月 1 日约 3°S' },
]
const AZ = SPOT.globeSide.view[0]

export default function Lesson1() {
  const D = useDays(TERM.spring, 62)
  const [seen, setSeen] = useState<TermKey[]>([])      // 走到过的节气
  const [counted, setCounted] = useState(false)
  const [jumps, setJumps] = useState(0)                // 跳过几次：1 到了 5 月 1 日，2 到了 10 月 1 日
  const T = useTasks('gewu:sunpath:1', TASKS)
  const N = wrapN(D.N), dec = declination(N)
  const walked = seen.length
  /** 往前数，下一次到第 t 天是哪一天（不往回走） */
  const ahead = (t: number) => D.N + (((t - D.N) % 365) + 365) % 365
  const walk = () => {
    if (D.moving || walked >= 4) return
    const k = ORDER[walked], to = ahead(TERM[k])
    D.goTo(to, () => { const s = [...seen, k]; setSeen(s); T.check(id => (id === 'summer' && k === 'summer') || (id === 'terms' && s.length === 4)) })
  }
  const count = () => { if (walked < 4 || D.moving) return; setCounted(true); T.check(id => id === 'count') }
  const jump = () => {
    if (!counted || D.moving || jumps >= 2) return
    const to = ahead(jumps === 0 ? MAY1 : OCT1)
    D.goTo(to, () => { const j = jumps + 1; setJumps(j); if (j === 2) T.check(id => id === 'jump') })
  }
  useKeys((k, big) => { if (D.moving || (k !== 'left' && k !== 'right')) return; D.set(D.N + (k === 'right' ? 1 : -1) * (big ? 10 : 1)) })
  const resetAll = () => { D.set(TERM.spring); setSeen([]); setCounted(false); setJumps(0); T.reset() }

  const task = T.current
  const { hint, next }: { hint: string; next: 'walk' | 'count' | 'jump' | null } = (() => {
    if (!task) return { hint: '都做完了。拖面板上的日期竖线，看直射点在哪一天走得最快。', next: null }
    if (D.moving) return { hint: '日期一天天往前走…', next: null }
    if (task.id === 'summer') return { hint: '现在是春分，直射点在赤道。让日期往前走到夏至', next: 'walk' }
    if (task.id === 'terms') return { hint: walked === 1 ? '直射点到了北回归线。再往前，走到秋分' : walked === 2 ? '秋分，直射点回到赤道。接着走到冬至' : '冬至，直射点到了南回归线。再走到下一个春分', next: 'walk' }
    if (task.id === 'count') return { hint: '春分到秋分、秋分到春分，各是多少天？数一数', next: 'count' }
    return { hint: jumps === 0 ? '不在节气上的日子怎么办？跳到 5 月 1 日读一读' : '5 月 1 日直射点约在 15°N。再跳到 10 月 1 日', next: 'jump' }
  })()

  const termAt = (Object.keys(TERM) as TermKey[]).find(k => Math.abs(TERM[k] - N) < 0.5)
  const labels: Label[] = [
    valTag('sub', [GLOBE.x - GLOBE.r - 0.05, GLOBE.y + 0.12, GLOBE.z], '直射点', latText(dec), true, true, 1),
    nameTag('lamp', [LAMP_X + 0.1, GLOBE.y + 1.05, GLOBE.z], '太阳灯'),
    nameTag('eq', ringFacing(N, 0, AZ), '赤道', 0),
    nameTag('tn', ringFacing(N, TILT, AZ), '北回归线', 0),
    nameTag('ts', ringFacing(N, -TILT, AZ), '南回归线', 0),
    nameTag('ring', [GLOBE.x, GLOBE.y + GLOBE.r + 0.3, GLOBE.z], '晨昏圈'),
  ]
  const curve = Array.from({ length: 74 }, (_, i) => { const n = 1 + i * 5; return [n, declination(Math.min(365, n))] as [number, number] })
  const dots = (Object.keys(TERM) as TermKey[]).map(k => ({ x: TERM[k], y: declination(TERM[k]), color: seen.includes(k) || k === 'spring' ? '#ffd24a' : 'rgba(255,255,255,0.35)' }))
  return (
    <LabShell narration={voiced(NARRATION['1'], VOICE)} title="昼夜长短和正午太阳高度" lessons={LESSONS} current="1" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="日期（也可以拖面板上的竖线，键盘 ←→）"
      stage={<LabStage<Want> labels={labels} target={SPOT.globeSide.target} span={SPOT.globeSide.span} view={SPOT.globeSide.view} {...NEAR} world={{ globe: { N, beam: true, sub: true } }}>{null}</LabStage>}
      lesson={<LessonBlock no="1" title="直射点一年走到哪" concept="直射点在南北回归线之间一年往返一次" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>地轴始终斜着，和公转轨道面的垂线成 23°26′（黄赤交角）。地球绕太阳公转，阳光直射的那一点就在南北回归线之间来回移动，一年一个来回，这叫太阳直射点的回归运动。</p>
          <p className="mt-2">春分、秋分直射赤道，夏至直射北回归线，冬至直射南回归线。地球在 1 月初离太阳近、公转快，7 月初离太阳远、公转慢，所以北半球的夏半年（春分到秋分）比冬半年长。</p>
          <p className="mt-2 text-[13.5px] text-white/65">这里用两段正弦曲线近似直射点的位置，节气取 3 月 21 日、6 月 22 日、9 月 23 日、12 月 22 日；每年的实际日期前后差一两天。</p>
        </>} />}
      finale={T.finale && <Fin kicker="四个节气都走过了" big="太阳直射点一年在南北回归线之间往返一次" small="春分、秋分在赤道，夏至在北回归线，冬至在南回归线。它在赤道附近移动得快，在回归线附近移动得慢。" />}
      panel={
        <Glass className="px-4 py-4">
          <Big label={`${dateText(N)}${termAt ? ' · ' + TERM_NAME[termAt] : ''} · 直射点`} value={latText(dec)} />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="N" value={`第 ${Math.round(N)} 天`} unit={dateText(N)} />
            <ParamTile symbol="今天移动" value={`${speed(Math.round(N)).toFixed(2)}°`} unit="直射点这一天走的纬度" />
          </div>
          <H2>直射点纬度—日期</H2>
          <Chart x={[1, 365]} y={[-26, 26]} xTicks={MONTH_TICKS} yTicks={[{ v: TILT, t: latText(TILT) }, { v: 0, t: '0°' }, { v: -TILT, t: latText(-TILT) }]}
            bands={counted ? [{ from: 0, to: 26, color: 'rgba(255,190,80,0.06)' }] : []}
            series={[{ pts: curve, color: '#ff8a4a', width: 2.2 }]} dots={dots} cursor={N} onCursor={x => { if (!D.moving) D.set(x) }} />
          {counted && <>
            <H2>两段的天数</H2>
            <Rows head={['从', '到', '天数']} rows={[['春分 3 月 21 日', '秋分 9 月 23 日', `${SUMMER_DAYS} 天`], ['秋分 9 月 23 日', '春分 3 月 21 日', `${WINTER_DAYS} 天`]]} />
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'walk'} onClick={walk} disabled={D.moving || walked >= 4}>走到下一个节气</LabButton>
        <LabButton pulse={next === 'jump'} onClick={jump} disabled={!counted || D.moving || jumps >= 2}>{jumps === 0 ? '跳到 5 月 1 日' : '跳到 10 月 1 日'}</LabButton>
        <LabButton pulse={next === 'count'} onClick={count} disabled={walked < 4 || counted || D.moving}>数天数</LabButton>
      </>}
      extras={null}
    />
  )
}
