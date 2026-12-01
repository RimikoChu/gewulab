// 物质进出细胞 · 第 5 课 顺着浓度走：自由扩散和协助扩散，浓度差 5、15、45 各测一次速率；转运蛋白加倍；加呼吸抑制剂。读“运输速率—浓度差”曲线。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useRun, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { PROT, live, resetLive } from './mem'
import { MOL_COLOR } from './mol'
import { NARRATION } from './narration'
import { DCS, facilitated, passive, simple, type Passive } from './physics'
import { Scene5 } from './scene5'
import { Chart, Finale, H, Legend, Row } from './ui'
import { VOICE } from './voice'
import { MEM, Place } from './world'

const TASKS: Task[] = [
  { id: 'simple', text: '自由扩散（氧气）：浓度差 5、15、45 各测一次，看三个点是不是一条直线', note: '1.0、3.0、9.0：速率和浓度差成正比' },
  { id: 'fac', text: '协助扩散（葡萄糖）：同样测三次，看曲线在哪里弯下来', note: '5.0、7.5、9.0：载体蛋白都在忙，速率不再明显增加' },
  { id: 'double', text: '把转运蛋白加倍，在浓度差 45 处再测', note: '速率从 9.0 变成 18.0：协助扩散的速率受转运蛋白数量限制' },
  { id: 'block', text: '加呼吸抑制剂再测一次，速率变不变', note: '不变：被动运输不消耗能量' },
]
type Pt = { way: Passive; dc: number; n: number; blocked: boolean; v: number }
const NAME: Record<Passive, string> = { simple: '自由扩散', facilitated: '协助扩散' }
const f1 = (x: number) => x.toFixed(1)

export default function Lesson5() {
  const [way, setWay] = useState<Passive>('simple')
  const [n, setN] = useState(1)
  const [blocked, setBlocked] = useState(false)
  const [pts, setPts] = useState<Pt[]>([])
  const [cur, setCur] = useState<Pt | null>(null)        // 正在测的这一次
  const [water, setWater] = useState(0)
  const T = useTasks('gewu:membrane:5', TASKS)
  const run = useRun(3400, () => { if (cur) setPts(p => [...p, cur]) })
  useEffect(() => () => resetLive(), [])
  useEffect(() => { live.mito = blocked ? 0.05 : 0.6 }, [blocked])
  useEffect(() => {
    T.check(id => (id === 'simple' && DCS.every(d => pts.some(p => p.way === 'simple' && p.dc === d)))
      || (id === 'fac' && DCS.every(d => pts.some(p => p.way === 'facilitated' && p.dc === d && p.n === 1)))
      || (id === 'double' && pts.some(p => p.way === 'facilitated' && p.n === 2 && !p.blocked))
      || (id === 'block' && pts.some(p => p.blocked)))
  }, [pts])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === 'w' || e.key === 'W') setWater(w => w + 1) }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
  const resetAll = () => { run.stop(); setWay('simple'); setN(1); setBlocked(false); setPts([]); setCur(null); setWater(0); T.reset(); resetLive() }
  const mine = pts.filter(p => p.way === way && p.n === n && p.blocked === blocked)
  const nextDc = way === 'simple' || (n === 1 && !blocked) ? DCS[Math.min(DCS.length - 1, mine.length)] : 45
  const measure = () => { const p: Pt = { way, dc: nextDc, n: way === 'simple' ? 1 : n, blocked, v: passive(way, nextDc, way === 'simple' ? 1 : n, blocked) }; setCur(p); run.start() }

  const task = T.current, busy = run.busy
  const { hint, next, want }: { hint: string; next: 'measure' | 'double' | 'block' | 'pick' | null; want?: Passive } = (() => {
    if (!task) return { hint: '被动运输顺浓度梯度，不消耗能量。', next: null }
    if (busy) return { hint: `${NAME[cur!.way]}：浓度差 ${cur!.dc} mmol/L${cur!.blocked ? '，加了呼吸抑制剂' : cur!.n > 1 ? '，转运蛋白加倍' : ''}，正在测…`, next: null }
    if (task.id === 'simple') return way !== 'simple' ? { hint: '运输方式选“自由扩散”', next: 'pick', want: 'simple' } : { hint: `测一次：浓度差 ${nextDc} mmol/L`, next: 'measure' }
    if (task.id === 'fac') return way !== 'facilitated' ? { hint: '三个点在一条直线上。换成协助扩散', next: 'pick', want: 'facilitated' } : { hint: `测一次：浓度差 ${nextDc} mmol/L`, next: 'measure' }
    if (task.id === 'double') return n < 2 ? { hint: '曲线弯下来了：载体蛋白都在忙。把转运蛋白加倍', next: 'double' } : { hint: '转运蛋白加倍了。在浓度差 45 处再测一次', next: 'measure' }
    return !blocked ? { hint: '加呼吸抑制剂，细胞呼吸停了。看看被动运输受不受影响', next: 'block' } : { hint: '加了呼吸抑制剂。再测一次', next: 'measure' }
  })()

  const live5 = busy && cur ? cur : null
  const rate = live5 ? live5.v : 0, dcShow = live5 ? live5.dc : nextDc
  const lastPt = pts[pts.length - 1]
  const lineS = Array.from({ length: 26 }, (_, i) => ({ x: i * 2, y: simple(i * 2) }))
  const lineF = (k: number) => Array.from({ length: 26 }, (_, i) => ({ x: i * 2, y: facilitated(i * 2, k) }))
  const P = (x: number, y: number, z = 0): V3 => [MEM[0] + x, MEM[1] + y, MEM[2] + z]
  const labels: Label[] = [
    { id: 'out', at: P(-11.6, 4.8), ax: 0, className: 'scene-name', children: '细胞外（浓度高）' },
    { id: 'in', at: P(-11.6, -4.6), ax: 0, className: 'scene-name', children: '细胞内（浓度低）' },
    { id: 'aq', at: P(PROT.aqua.x, -2.0, 0.4), ax: 0.5, name: true, className: 'scene-tag translate-y-1', children: '水通道蛋白' },
    { id: 'ca', at: P(PROT.carrier.x, -2.0, 0.4), ax: 0.5, name: true, className: 'scene-tag translate-y-1', children: '载体蛋白' },
    { id: 'r', at: P(-3.2, 5.2, 0.6), ax: 0.5, className: 'scene-tag key -translate-y-full', children: live5 ? <><small>浓度差 {live5.dc} mmol/L</small>速率 {f1(live5.v)}</> : lastPt ? <><small>上一次</small>速率 {f1(lastPt.v)}</> : <><small>浓度差</small>{nextDc} mmol/L</> },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="5" narration={voiced(NARRATION['5'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="测量（运输速率是相对值）"
      stage={<Place at="memM" labels={labels}><group position={MEM}><Scene5 way={way} rate={rate} dc={dcShow} n={n} water={water} onWater={() => setWater(w => w + 1)} /></group></Place>}
      lesson={<LessonBlock no="5" title="顺着浓度走" concept="被动运输顺浓度梯度，不消耗能量" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>物质以扩散方式进出细胞，不需要消耗细胞内化学反应所释放的能量，这种方式叫<b className="text-white">被动运输</b>，分为两类：</p>
          <p className="mt-2"><b className="text-white">自由扩散</b>（简单扩散）：不需要转运蛋白，比如氧气、二氧化碳、甘油、乙醇、苯。</p>
          <p className="mt-2"><b className="text-white">协助扩散</b>（易化扩散）：借助膜上的转运蛋白。转运蛋白分为<b className="text-white">载体蛋白</b>和<b className="text-white">通道蛋白</b>：载体蛋白每次转运都要和物质结合、改变自身的构象；通道蛋白是一条孔道，物质通过时不和它结合。水分子更多的是借助水通道蛋白进出细胞。</p>
          <p className="mt-2 text-white/60">点一下水通道蛋白（或按 W 键），放一队水分子过去。</p>
        </>} />}
      finale={T.finale && <Finale kicker="两种被动运输都测过了" title="自由扩散的速率和浓度差成正比；协助扩散要借助转运蛋白，会饱和" text="转运蛋白加倍，速率从 9.0 升到 18.0。两种都顺浓度梯度，不消耗能量：加了呼吸抑制剂，速率不变。" notes="速率是相对值，模型的参数是示意；分子的大小和数量不按比例。" />}
      panel={
        <Glass className="px-4 py-4">
          <H>运输速率—浓度差（模型）</H>
          <Chart xr={[0, 50]} yr={[0, 20]} xt={[0, 10, 20, 30, 40, 50]} yt={[0, 5, 10, 15, 20]} xLabel="浓度差（mmol/L）" yLabel="运输速率（相对值）"
            lines={[{ pts: lineS, color: MOL_COLOR.o2, dash: true }, { pts: lineF(1), color: '#c4a8ff', dash: true }, ...(n > 1 ? [{ pts: lineF(2), color: '#c4a8ff', dash: true }] : [])]}
            dots={pts.map(p => ({ x: p.dc, y: p.v, color: p.way === 'simple' ? MOL_COLOR.o2 : '#c4a8ff', label: p === lastPt ? f1(p.v) : undefined }))} />
          <Legend items={[{ color: MOL_COLOR.o2, name: '自由扩散（氧气）' }, { color: '#c4a8ff', name: '协助扩散（葡萄糖）' }]} />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <ParamTile symbol="浓度差" value={`${dcShow}`} unit="mmol/L · 细胞外比细胞内多" />
            <ParamTile symbol="速率" value={live5 ? f1(live5.v) : lastPt ? f1(lastPt.v) : '—'} unit="相对值" />
          </div>
          <H>{NAME[way]}</H>
          <div className="flex flex-col gap-1.5">
            <Row name="转运蛋白" text={way === 'simple' ? '不需要' : `需要 · 现在 ${n === 1 ? '原来的数量' : '加倍'}`} />
            <Row name="消耗能量" text={blocked ? '不消耗（加了抑制剂照常）' : '不消耗'} on={blocked} />
          </div>
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'measure'} disabled={busy} onClick={measure}>测一次</LabButton>
        <LabButton pulse={next === 'double'} disabled={busy || way !== 'facilitated' || n > 1} onClick={() => setN(2)}>转运蛋白加倍</LabButton>
        <LabButton pulse={next === 'block'} disabled={busy || blocked || n < 2} onClick={() => setBlocked(true)}>加呼吸抑制剂</LabButton>
      </>}
      extras={
        <Control label="运输方式">
          <Segmented label="运输方式" pulse={next === 'pick'} want={want ?? null} value={way} disabled={busy || n > 1} onChange={v => setWay(v as Passive)} options={[{ value: 'simple', label: '自由扩散' }, { value: 'facilitated', label: '协助扩散' }]} />
        </Control>
      }
    />
  )
}
