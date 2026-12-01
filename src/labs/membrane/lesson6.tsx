// 物质进出细胞 · 第 6 课 逆着浓度走：钾离子泵逆浓度梯度运钾离子，消耗 ATP；氧气浓度 0、5%、10%、21% 各测一次速率；换钙离子不运；加呼吸抑制剂速率降到 0。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useRun, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { MITO, PROT, resetLive } from './mem'
import { MOL_COLOR } from './mol'
import { NARRATION } from './narration'
import { O2S, carries, pump, type Ion } from './physics'
import { Scene6 } from './scene6'
import { Chart, Finale, H, Legend, Row } from './ui'
import { VOICE } from './voice'
import { MEM, Place } from './world'

const TASKS: Task[] = [
  { id: 'once', text: '让载体蛋白逆浓度梯度运一次钾离子，看它消耗了什么', note: '消耗了 ATP：ATP 变成 ADP 和 Pi，放出能量' },
  { id: 'curve', text: '氧气浓度依次为 0、5%、10%、21%，各测一次速率', note: '2.0、6.0、10.0、10.0：氧气为 0 时无氧呼吸还供一点能量；够了以后受载体蛋白数量限制' },
  { id: 'ca', text: '换成钙离子运一次', note: '不运：一种载体蛋白通常只适合与一种或一类离子或分子结合' },
  { id: 'block', text: '换回钾离子，加呼吸抑制剂再测', note: '速率降到 0：主动运输要消耗能量' },
]
type Pt = { o2: number; blocked: boolean; v: number }
const f1 = (x: number) => x.toFixed(1)
const NAME: Record<Ion, string> = { K: '钾离子', Ca: '钙离子' }

export default function Lesson6() {
  const [ion, setIon] = useState<Ion>('K')
  const [blocked, setBlocked] = useState(false)
  const [pts, setPts] = useState<Pt[]>([])
  const [cur, setCur] = useState<Pt | null>(null)
  const [once, setOnce] = useState(0)
  const [onceBusy, setOnceBusy] = useState(false)
  const T = useTasks('gewu:membrane:6', TASKS)
  const run = useRun(3600, () => { if (cur) setPts(p => [...p, cur]) })
  useEffect(() => () => resetLive(), [])
  useEffect(() => {
    T.check(id => (id === 'curve' && O2S.every(o => pts.some(p => p.o2 === o && !p.blocked))) || (id === 'block' && pts.some(p => p.blocked)))
  }, [pts])   // eslint-disable-line react-hooks/exhaustive-deps
  const resetAll = () => { run.stop(); setIon('K'); setBlocked(false); setPts([]); setCur(null); setOnceBusy(false); T.reset(); resetLive() }
  const mine = pts.filter(p => !p.blocked)
  const nextO2 = blocked ? 21 : O2S[Math.min(O2S.length - 1, mine.length)]
  const measure = () => { const p = { o2: nextO2, blocked, v: pump(nextO2, blocked) }; setCur(p); run.start() }
  const doOnce = () => { setOnce(o => o + 1); setOnceBusy(true) }
  const onceDone = () => { setOnceBusy(false); T.check(id => (id === 'once' && ion === 'K' && !blocked) || (id === 'ca' && ion === 'Ca')) }

  const task = T.current, busy = run.busy || onceBusy
  const energy = blocked ? 0.02 : run.busy && cur ? Math.min(1, cur.v / 10) : 0.55
  const { hint, next, want }: { hint: string; next: 'once' | 'measure' | 'block' | 'pick' | null; want?: Ion } = (() => {
    if (!task) return { hint: '主动运输逆浓度梯度，要载体蛋白，要能量。', next: null }
    if (run.busy) return { hint: `氧气 ${cur!.o2}%${cur!.blocked ? '，加了呼吸抑制剂' : ''}，正在测…`, next: null }
    if (onceBusy) return { hint: ion === 'K' ? '钾离子被载体蛋白抓住，ATP 靠了上来…' : '钙离子游到载体蛋白口上…', next: null }
    if (task.id === 'once') return { hint: '膜内的钾离子比膜外多得多。让载体蛋白运一次', next: 'once' }
    if (task.id === 'curve') return { hint: `测一次：氧气浓度 ${nextO2}%`, next: 'measure' }
    if (task.id === 'ca') return ion !== 'Ca' ? { hint: '换成钙离子试试', next: 'pick', want: 'Ca' } : { hint: '让它运一次钙离子', next: 'once' }
    if (ion !== 'K') return { hint: '换回钾离子', next: 'pick', want: 'K' }
    return !blocked ? { hint: '加呼吸抑制剂，细胞呼吸停了', next: 'block' } : { hint: '加了呼吸抑制剂。再测一次', next: 'measure' }
  })()

  const lastPt = pts[pts.length - 1]
  const model = Array.from({ length: 26 }, (_, i) => ({ x: i, y: pump(i) }))
  const P = (x: number, y: number, z = 0): V3 => [MEM[0] + x, MEM[1] + y, MEM[2] + z]
  const labels: Label[] = [
    { id: 'pump', at: P(PROT.pump.x - 1.8, 0.6, 0.4), ax: 1, name: true, className: 'scene-tag -translate-x-2', children: '载体蛋白' },
    { id: 'mi', at: P(MITO[0], MITO[1] - 2.0, MITO[2] + 1), ax: 0.5, name: true, className: 'scene-name translate-y-1', children: '线粒体' },
    { id: 'ko', at: P(4.4, 2.4, 0.6), ax: 0.5, className: 'scene-name -translate-y-full', children: '膜外钾离子' },
    { id: 'ki', at: P(4.4, -4.5, 0.6), ax: 0.5, className: 'scene-name translate-y-1', children: '膜内钾离子' },
    { id: 'r', at: P(9.2, 4.6, 0.6), ax: 0.5, className: 'scene-tag key -translate-y-full', children: run.busy && cur ? <><small>氧气 {cur.o2}%</small>速率 {f1(cur.v)}</> : lastPt ? <><small>上一次</small>速率 {f1(lastPt.v)}</> : <><small>运的是</small>{NAME[ion]}</> },
    ...(T.done.ca && ion === 'Ca' ? [{ id: 'no', at: P(PROT.pump.x + 1.6, 3.0, 0.6) as V3, ax: 0, className: 'scene-tag translate-x-2', children: '不运' }] : []),
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="6" narration={voiced(NARRATION['6'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="钾离子泵（速率是相对值）"
      stage={<Place at="memR" labels={labels}><group position={MEM}><Scene6 once={once} rate={run.busy && cur ? cur.v : 0} ion={ion} energy={energy} onDone={onceDone} /></group></Place>}
      lesson={<LessonBlock no="6" title="逆着浓度走" concept="主动运输逆浓度梯度，要载体蛋白，要能量" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>物质逆浓度梯度进行跨膜运输，需要<b className="text-white">载体蛋白</b>的协助，同时还需要消耗细胞内化学反应所释放的<b className="text-white">能量</b>，这种方式叫<b className="text-white">主动运输</b>。</p>
          <p className="mt-2">一种载体蛋白通常只适合与一种或一类离子或分子结合。主动运输保证了细胞按照生命活动的需要，主动选择吸收所需要的物质，排出代谢废物和对细胞有害的物质。</p>
          <p className="mt-2">能量主要来自细胞呼吸：氧气不足时有氧呼吸弱，速率低；氧气为 0 时还有无氧呼吸提供少量能量。能量够了以后，速率受载体蛋白数量的限制。</p>
        </>} />}
      finale={T.finale && <Finale kicker="主动运输的三个条件都试过了" title="主动运输逆浓度梯度，需要载体蛋白，消耗能量" text="能量不够时速率下降：氧气 0、5%、10%、21% 时速率 2.0、6.0、10.0、10.0；能量够了，速率受载体蛋白数量限制。换成钙离子不运，加呼吸抑制剂停住。" notes="速率是相对值，模型的参数是示意；膜内外钾离子的浓度只用浓度条表示多少，不是实际倍数。" />}
      panel={
        <Glass className="px-4 py-4">
          <H>运输速率—氧气浓度（模型）</H>
          <Chart xr={[0, 25]} yr={[0, 12]} xt={[0, 5, 10, 15, 20, 25]} yt={[0, 4, 8, 12]} xLabel="氧气浓度（%）" yLabel="运输速率（相对值）"
            lines={[{ pts: model, color: MOL_COLOR.k, dash: true }]} dots={pts.map(p => ({ x: p.o2, y: p.v, color: p.blocked ? '#ff6b6b' : MOL_COLOR.k, label: p === lastPt ? f1(p.v) : undefined }))} />
          <Legend items={[{ color: MOL_COLOR.k, name: '钾离子' }, { color: '#ff6b6b', name: '加了呼吸抑制剂' }]} />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <ParamTile symbol="氧气浓度" value={`${run.busy && cur ? cur.o2 : nextO2}%`} unit="体积分数" />
            <ParamTile symbol="速率" value={run.busy && cur ? f1(cur.v) : lastPt ? f1(lastPt.v) : '—'} unit="相对值" />
          </div>
          <H>这一次</H>
          <div className="flex flex-col gap-1.5">
            <Row name="浓度梯度" text="逆着走：膜外少 → 膜内多" />
            <Row name="载体蛋白" text={carries(ion) ? '运钾离子' : '不运钙离子'} on={ion === 'Ca'} />
            <Row name="能量" text={blocked ? '呼吸停了，没有 ATP' : T.done.once ? '消耗 ATP' : '—'} on={blocked} />
          </div>
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'once'} disabled={busy} onClick={doOnce}>运一次</LabButton>
        <LabButton pulse={next === 'measure'} disabled={busy || ion !== 'K'} onClick={measure}>测一次</LabButton>
        <LabButton pulse={next === 'block'} disabled={busy || blocked || !T.done.ca} onClick={() => setBlocked(true)}>加呼吸抑制剂</LabButton>
      </>}
      extras={
        <Control label="离子">
          <Segmented label="离子" pulse={next === 'pick'} want={want ?? null} value={ion} disabled={busy} onChange={v => setIon(v as Ion)} options={[{ value: 'K', label: '钾离子' }, { value: 'Ca', label: '钙离子' }]} />
        </Control>
      }
    />
  )
}
