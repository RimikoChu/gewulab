// 氮的旅程 · 第 1 课 三条固氮的路：让闪电打一次、切开一粒根瘤、看合成氨厂，各记产物、化合价和条件；再看看小麦的根。
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { usePlay } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { ROUTES, vText, valence, type RouteKey } from './physics'
import Scene1 from './scene1'
import { Bar, Eq, Route, Row } from './ui'
import { VOICE } from './voice'

const KEYS: RouteKey[] = ['bolt', 'nodule', 'plant']
const TASKS: Task[] = [
  { id: 'bolt', text: '让闪电打一次，记录产物', note: '得到一氧化氮，氮从 0 价到 +2 价' },
  { id: 'nodule', text: '切开一粒大豆的根瘤，记录产物', note: '得到氨，0 价到 −3 价，常温常压' },
  { id: 'plant', text: '看合成氨厂，记录产物和条件', note: '也得到氨，要高温、高压、催化剂' },
  { id: 'wheat', text: '看看小麦的根上有没有根瘤', note: '没有。小麦要的氮得靠土壤和肥料' },
]
const DO: Record<RouteKey, string> = { bolt: '按“固一次氮”，让云里打一道闪电', nodule: '点一粒根瘤，或者按“固一次氮”，切开看看', plant: '按“固一次氮”，看工厂怎么做' }

export default function Lesson1() {
  const [route, setRoute] = useState<RouteKey>('bolt')
  const [rows, setRows] = useState<RouteKey[]>([])
  const [wheat, setWheat] = useState(false)
  const P = usePlay(route === 'nodule' ? 8 : 5.2), T = useTasks('gewu:nitrogen:1', TASKS), R = ROUTES[route]
  const fix = () => { if (!P.busy) { setWheat(false); P.go() } }
  const pick = (k: RouteKey) => { if (P.busy) return; setWheat(false); setRoute(k); P.set(rows.includes(k) ? 1 : 0) }
  const record = () => { const next = [...rows, route]; setRows(next); T.check(id => next.includes(id as RouteKey)) }
  const look = () => { setWheat(true); setTimeout(() => T.check(id => id === 'wheat'), 3000) }
  const resetAll = () => { setRoute('bolt'); setRows([]); setWheat(false); P.set(0); T.reset() }
  const task = T.current, full = P.k === 1
  const { hint, next }: { hint: string; next: 'route' | 'fix' | 'record' | 'look' | null } = (() => {
    if (!task) return { hint: '都做完了。氮气要先变成化合物，庄稼才用得上。', next: null }
    if (P.busy) return { hint: route === 'bolt' ? '闪电把氮气和氧气的分子打散了…' : route === 'nodule' ? '切开根瘤，看看里面…' : '氮气和氢气在催化剂上变成氨…', next: null }
    if (task.id === 'wheat') return wheat ? { hint: '看看剖面里的麦根…', next: null } : { hint: '三条路都看过了。回头看看旁边的麦田', next: 'look' }
    const want = task.id as RouteKey
    if (route !== want) return { hint: want === 'nodule' ? '换到大豆田，看看“根瘤菌”这条路' : want === 'plant' ? '再去上游，看看“合成氨厂”这条路' : '先看“闪电”这条路', next: 'route' }
    if (!full) return { hint: DO[want], next: 'fix' }
    return { hint: want === 'bolt' ? '氮气变成了一氧化氮，记下来' : want === 'nodule' ? '氮气变成了氨，送给了大豆，记下来' : '氮气和氢气合成了氨，记下来', next: 'record' }
  })()
  const lit = [...new Set(['air', ...(rows.length || full ? [] : []), ...rows.map(r => (r === 'bolt' ? 'no' : 'nh3')), ...(full ? [route === 'bolt' ? 'no' : 'nh3'] : [])])]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="1" narration={voiced(NARRATION['1'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="固氮"
      stage={<Scene1 route={route} k={P.k} done={full} wheat={wheat} onNodule={() => { if (!P.busy && P.k < 1) fix() }} onWheat={look} />}
      lesson={<LessonBlock no="1" title="三条固氮的路" concept="把氮气变成含氮的化合物，叫固氮" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>空气里约 78% 是氮气。氮气分子里两个氮原子之间是<b className="text-white">三键</b>，很稳定，庄稼不能直接用它。</p>
          <p className="mt-2">把游离态的氮变成氮的化合物，叫做<b className="text-white">氮的固定</b>。闪电和生物固氮是自然固氮，合成氨是人工固氮。</p>
          <p className="mt-2">根瘤菌住在豆科植物的根瘤里，把氮气变成氨供给植物；植物供给它有机物。两种生物互相依存、彼此有利，是<b className="text-white">互利共生</b>。</p>
        </>} />}
      finale={T.finale && <><p className="text-[17px] leading-snug font-bold">氮气很稳定，要用闪电、固氮酶，或者高温高压加催化剂，才能变成化合物</p><p className="mt-1 text-[14px] text-white/70">闪电得到一氧化氮，根瘤菌和合成氨厂得到氨。小麦没有根瘤菌帮忙，氮要靠肥料。</p></>}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex items-center justify-between"><span className="text-[13px] text-white/60">{R.name}</span><span className="text-[13px] text-white/60">氮：0 价 → {vText(valence(R.sp))} 价</span></div>
          <div className="mt-1 flex h-[52px] items-center justify-center rounded-xl bg-white/8">{full ? <Eq l={R.l} r={R.r} over={R.over} rev={R.rev} /> : <span className="font-formula text-[20px] text-white/50">N₂ ⟶ ？</span>}</div>
          <div className="mt-2 flex flex-col gap-1">{KEYS.map(k => <Row key={k} name={ROUTES[k].name} hot={k === route}>{rows.includes(k) ? <span className="text-[13px]">{ROUTES[k].product} · {ROUTES[k].cond}</span> : '—'}</Row>)}</div>
          <h2 className="mt-3.5 mb-1.5 text-[12.5px] text-white/55">全球一年固定的氮（约，百万吨）</h2>
          <div className="flex flex-col gap-1.5">{KEYS.map(k => <Bar key={k} name={k === 'nodule' ? '农田里的生物' : k === 'plant' ? '合成氨' : '闪电'} v={rows.includes(k) ? ROUTES[k].year : 0} max={130} color={k === 'bolt' ? '#eef2f4' : '#35c7b3'} text={rows.includes(k) ? `约 ${ROUTES[k].year}` : '—'} />)}</div>
          <div className="mt-3.5"><Route lit={lit} now={full ? (route === 'bolt' ? 'no' : 'nh3') : 'air'} /></div>
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'fix'} pulse={next === 'fix'} onClick={fix} disabled={P.busy}>固一次氮</LabButton>
        <LabButton primary={next === 'record'} pulse={next === 'record'} onClick={record} disabled={!full || rows.includes(route)}>记录</LabButton>
        <LabButton primary={next === 'look'} pulse={next === 'look'} onClick={look} disabled={P.busy || wheat}>看看麦根</LabButton>
      </>}
      extras={<Control label="哪条路"><Segmented label="哪条路" pulse={next === 'route'} want={task?.id as RouteKey} disabled={P.busy} value={route} onChange={k => pick(k as RouteKey)} options={KEYS.map(k => ({ value: k, label: ROUTES[k].name }))} /></Control>}
    />
  )
}
