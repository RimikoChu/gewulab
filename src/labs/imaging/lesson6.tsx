// 医学影像 · 第 6 课 示踪剂和半衰期：注入、看它去哪儿、过几个半衰期各读一次；换另外两种；打开排出再读。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useStory } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { A0, TRACERS, T_BIO, activity, effectiveHalfLife, type Tracer } from './physics'
import Scene6, { INJECT } from './scene6'
import { Big, Finale, H, Row } from './ui'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'inj', text: '注入锝-99m，看它聚到哪里', note: '聚到骨架上，起始活度 400 MBq（示意）' },
  { id: 'half', text: '过 6、12、24 小时，各读一次', note: '200、100、25：两个半衰期剩四分之一，每次都是在剩下的里面再少一半' },
  { id: 'iodine', text: '换成碘-131，过 24 小时读一次', note: '聚到甲状腺；367 MBq，还剩 92%' },
  { id: 'fluor', text: '换成氟-18，过 6 小时读一次', note: '聚到脑和心脏；41 MBq，只剩 10%' },
  { id: 'out', text: '回到锝-99m，打开排出，过 24 小时', note: '有效半衰期 4.8 小时，只剩 12.5 MBq' },
]
const num = (a: number) => a < 20 ? a.toFixed(1) : String(Math.round(a))

/** 小图：三种射线哪一种穿得出体表 */
function Escape() {
  return <svg viewBox="0 0 290 74" className="w-full" role="img" aria-label="α、β 射线走不出体表，γ 射线穿得出来">
    <rect x={40} y={4} width={120} height={66} rx={8} fill="#f4d8b6" fillOpacity={0.2} /><line x1={160} x2={160} y1={4} y2={70} stroke="#f4d8b6" strokeWidth={2.5} /><text x={152} y={66} fontSize="10.5" textAnchor="end" fill="rgba(255,255,255,0.5)">身体里</text><text x={168} y={66} fontSize="10.5" fill="rgba(255,255,255,0.5)">体外</text>
    {([['α', 14, 12, '#ff9a8a'], ['β', 32, 34, '#8ec5ff'], ['γ', 50, 226, '#ffe27a']] as [string, number, number, string][]).map(([n, y, l, c]) => <g key={n}><circle cx={64} cy={y} r={3.5} fill={c} /><line x1={64} x2={64 + l} y1={y} y2={y} stroke={c} strokeWidth={2.2} strokeDasharray={n === 'γ' ? '7 4' : undefined} /><text x={50} y={y + 4} fontSize="13" textAnchor="middle" fill="#fff">{n}</text></g>)}
  </svg>
}
export default function Lesson6() {
  const T = useTasks('gewu:imaging:6', TASKS), inj = useStory(), clk = useStory()
  const [tr, setTr] = useState<Tracer>('tc'), [on, setOn] = useState(false), [out, setOut] = useState(false), [marks, setMarks] = useState<number[]>([]), [info, setInfo] = useState(false)
  const busy = inj.busy || clk.busy, id = T.current?.id, t = TRACERS[tr], step = out ? 24 : t.step
  const blank = () => { setOn(false); setMarks([]); setInfo(false); inj.reset(); clk.reset() }
  const inject = () => { if (busy || on) return; blank(); setOn(true); setTimeout(() => inj.play(INJECT), 30) }
  const skip = () => { if (busy || !on || clk.now + step > 24.01) return; const to = Math.round(clk.now + step); setMarks(m => [...m, to]); clk.play(to, step / 2.4) }
  const toggle = () => { if (busy || tr !== 'tc' || !on) return; setOut(o => !o); setMarks([]); clk.reset() }
  const pick = (k: Tracer) => { if (busy || k === tr) return; blank(); setOut(false); setTr(k) }
  const reset = () => { blank(); setOut(false); setTr('tc'); T.reset() }
  useEffect(() => {
    if (busy || !on || inj.now < INJECT - 0.01) return
    const h = Math.round(clk.now)
    T.check(i => i === 'inj' ? tr === 'tc' : i === 'half' ? tr === 'tc' && !out && h >= 24 : i === 'iodine' ? tr === 'iodine' && h >= 24 : i === 'fluor' ? tr === 'fluor' && h >= 6 : i === 'out' && out && h >= 24)
  }, [busy, on, tr, out, clk.now, inj.now])   // eslint-disable-line react-hooks/exhaustive-deps
  const want: Tracer = id === 'iodine' ? 'iodine' : id === 'fluor' ? 'fluor' : 'tc'
  const next: 'tr' | 'inj' | 'skip' | 'out' | null = busy || !id ? null : tr !== want ? 'tr' : !on ? 'inj' : id === 'out' && !out ? 'out' : clk.now + step > 24.01 ? null : 'skip'
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === ' ') { if (!on) inject(); else skip() } else if (/^[1-3]$/.test(e.key)) pick((['tc', 'iodine', 'fluor'] as Tracer[])[+e.key - 1]); else return; e.preventDefault() }
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f)
  })
  const a = activity(tr, clk.now, out), settled = on && !inj.busy, h = clk.now, Te = effectiveHalfLife(t.T, T_BIO)
  const hint = T.finale || !T.current ? '示踪剂去哪儿看生理，剩多少看半衰期。' : inj.busy ? '小亮点顺着血管散开，再慢慢聚拢…' : clk.busy ? (out ? '一边衰变，一边经肾排出去…' : '时间过去，亮点一个个少下去…')
    : next === 'tr' ? (want === 'iodine' ? '换成碘-131，看它去哪儿' : want === 'fluor' ? '再换成氟-18' : '换回锝-99m')
    : next === 'inj' ? (tr === 'tc' ? (id === 'out' ? '再注入一次锝-99m' : '把锝-99m 注入体模') : tr === 'iodine' ? '注入碘-131' : '注入氟-18') : next === 'out' ? '身体自己也会排出去。打开排出'
    : out ? '两条路一起减少。过 24 小时再读' : tr === 'iodine' ? '它聚在甲状腺。过 24 小时读一次' : tr === 'fluor' ? '它聚在脑和心脏。过 6 小时读一次' : h < 1 ? '它聚在骨架上。过一个半衰期，读一次' : h < 7 ? '剩一半。再过一个半衰期' : h < 13 ? '剩四分之一，不是没有了。再过一个半衰期' : '再过一个半衰期，到 24 小时'
  return <LabShell title={TITLE} lessons={LESSONS} current="6" narration={voiced(NARRATION['6'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={reset} hint={hint} actionsLabel="示踪（示意）"
    stage={<Scene6 tr={tr} inj={inj} clk={clk} on={on} out={out} marks={marks} info={info} onInfo={() => setInfo(i => !i)} />}
    lesson={<LessonBlock no="6" title="示踪剂和半衰期" concept="去哪儿看生理，剩多少看半衰期" tasks={TASKS} done={T.done} current={id}
      theory={<>
        <p>原子核有一半衰变所用的时间，叫半衰期：</p>
        <p className="font-formula mt-1 text-center text-[17px]">N = N₀ (1/2)<sup>t/T</sup></p>
        <p className="mt-2">它由原子核自己决定，和它在身体的什么地方、是什么化合物无关。活度的单位是贝可，1 Bq 是每秒衰变 1 次。</p>
        <p className="mt-2">身体还会把示踪剂排出去。两条路同时在减少，合起来的有效半衰期更短：</p>
        <p className="font-formula mt-1 text-center text-[17px]">1/T<sub>有效</sub> = 1/T + 1/T<sub>生物</sub></p>
        <p className="mt-2">γ 射线穿透本领强，穿得出身体，体外的探头才数得到。</p>
      </>} />}
    finale={T.finale && <Finale kicker="三种示踪剂都看过了" title="去哪儿由身体怎样利用它决定，剩多少由半衰期决定" text="用来成像的示踪剂半衰期要短：够拍完，拍完又很快没有了。身体还会把它排出去，实际减少得更快。" notes="在模型上做的示意。起始活度、24 小时的生物半排期都是示意值。" />}
    panel={<Glass className="px-4 py-4">
      <Big label={`${t.name} · 活度`} value={on ? num(a) : '—'} unit="MBq" />
      <div className="mt-3 grid grid-cols-2 gap-2"><ParamTile symbol="t" value={on ? h.toFixed(h % 1 > 0.05 && h % 1 < 0.95 ? 1 : 0) : '—'} unit="小时" /><ParamTile symbol="N/N₀" value={on ? (a / A0 * 100).toFixed(a / A0 < 0.1 ? 1 : 0) : '—'} unit="% · 剩下" /></div>
      <H>半衰期</H>
      <div className="flex flex-col gap-1">
        <Row name="原子核" text={t.Ttext} />
        {out && <><Row name="排出去" text={`${T_BIO} 小时少一半（示意）`} /><Row name="合起来" text={`${Te.toFixed(1)} 小时`} on /></>}
      </div>
      <H>聚到哪里</H>
      <Row name={settled ? t.organ : '—'} text={settled ? t.why : '注入以后看'} seen={settled} wide={tr === 'fluor'} />
      {!out && <><H>哪种射线穿得出来</H><Escape /></>}
    </Glass>}
    actions={<>
      <LabButton primary={next === 'inj'} pulse={next === 'inj'} disabled={busy || on} onClick={inject}>注入</LabButton>
      <LabButton primary={next === 'skip'} pulse={next === 'skip'} disabled={busy || !on || clk.now + step > 24.01} onClick={skip}>{out ? '过 24 小时' : t.stepText}</LabButton>
      <LabButton primary={next === 'out'} pulse={next === 'out'} disabled={busy || !on || tr !== 'tc'} onClick={toggle}>{out ? '关上排出' : '打开排出'}</LabButton>
    </>}
    extras={<Control label="示踪剂"><Segmented label="示踪剂" pulse={next === 'tr'} want={want} disabled={busy} value={tr} onChange={k => pick(k as Tracer)} options={(['tc', 'iodine', 'fluor'] as Tracer[]).map(k => ({ value: k, label: TRACERS[k].name }))} /></Control>}
  />
}
