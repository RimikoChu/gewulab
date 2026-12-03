// 氮的旅程 · 拓展：排气管里的氮（催化转化器）；种一季大豆（轮作）。用一组分段选择切换。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { usePlay, useRun } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { exhaust } from './physics'
import { RoadScene, RotScene } from './scenex'
import { Eq, Row } from './ui'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'bare', text: '不装催化转化器，开一段，测尾气', note: '一氧化氮：高' },
  { id: 'cat', text: '装上催化转化器，再测', note: '一氧化氮：低，变成了氮气' },
  { id: 'rot', text: '连种小麦，和先种一季大豆比', note: '种过大豆的，下一季小麦长得好' },
]
type Topic = 'road' | 'rot'
const NO = 30
export default function LessonX() {
  const [topic, setTopic] = useState<Topic>('road')
  const [cat, setCat] = useState(false)
  const [test, setTest] = useState(false)
  const [seen, setSeen] = useState<{ bare?: boolean; cat?: boolean }>({})
  const [say, setSay] = useState<string | null>(null)
  const T = useTasks('gewu:nitrogen:x', TASKS)
  const D = usePlay(5), fit = useRun(cat ? 1 : 0, 1.6), A = usePlay(5), B = usePlay(3.2), N = usePlay(6, () => T.check(id => id === 'rot'))
  const timer = useRef(0), tell = (s: string) => { setSay(s); clearTimeout(timer.current); timer.current = window.setTimeout(() => setSay(null), 4200) }
  useEffect(() => () => clearTimeout(timer.current), [])
  const busy = D.busy || A.busy || B.busy || N.busy, road = topic === 'road', ran = D.k >= 1
  const drive = () => { if (busy) return; setTest(false); D.go() }
  const measure = () => { if (busy) return; if (!ran) { tell('先开一段，再测尾气'); return } setTest(true); const k = cat ? 'cat' : 'bare'; setSeen(s => ({ ...s, [k]: true })); setTimeout(() => T.check(id => id === k), 1600) }
  const install = () => { if (busy) return; setCat(c => !c); setTest(false); D.set(0) }
  const grow = () => { if (busy) return; B.set(0); N.set(0); A.go() }
  const turn = () => { if (busy) return; if (A.k < 1) { tell('先把第一季种完'); return } N.set(0); B.go() }
  const second = () => { if (busy) return; if (B.k < 1) { tell('先翻进土里，再种下一季'); return } N.go() }
  const pick = (t: Topic) => { if (!busy) { setTopic(t); setSay(null) } }
  const resetAll = () => { setTopic('road'); setCat(false); setTest(false); setSeen({}); setSay(null); D.set(0); A.set(0); B.set(0); N.set(0); T.reset() }
  const task = T.current, want: Topic = task?.id === 'rot' ? 'rot' : 'road'
  const { hint, next }: { hint: string; next: 'topic' | 0 | 1 | 2 | null } = (() => {
    if (!task) return { hint: '都做完了。两件事可以换着再看。', next: null }
    if (busy) return { hint: D.busy ? '轮子带着滚筒转，尾气从排气管出来…' : A.busy ? '一块长小麦，一块长大豆…' : B.busy ? '残茬翻进土里，慢慢分解…' : '两块田都不施氮肥，看谁长得好…', next: null }
    if (topic !== want) return { hint: want === 'rot' ? '再看一件田里的事。选“种大豆”' : '先看汽车的尾气。选“汽车尾气”', next: 'topic' }
    if (task.id === 'rot') return A.k < 1 ? { hint: '左边种小麦，右边种大豆。按“种一季”', next: 0 } : B.k < 1 ? { hint: '大豆根上长着根瘤。按“翻进土里”', next: 1 } : { hint: '这回两边都种小麦，都不施肥。按“种下一季”', next: 2 }
    if (cat !== (task.id === 'cat')) return { hint: task.id === 'cat' ? '小车上那只就是。按“装上转化器”' : '先拆下来。按“拆下转化器”', next: 2 }
    if (!ran) return { hint: cat ? '装好了。再按“开一段”' : '发动机里又热又有空气。按“开一段”', next: 0 }
    return test ? { hint: '检测仪的读数出来了…', next: null } : { hint: '尾气里有多少一氧化氮？按“测尾气”', next: 1 }
  })()
  const e = exhaust(NO), BT: [string, () => void][] = road ? [['开一段', drive], ['测尾气', measure], [cat ? '拆下转化器' : '装上转化器', install]] : [['种一季', grow], ['翻进土里', turn], ['种下一季', second]]
  const btn = (i: 0 | 1 | 2) => ({ primary: next === i, pulse: next === i, onClick: BT[i][1], disabled: busy, children: BT[i][0] })
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="x" narration={voiced(NARRATION['x'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={say ?? hint} actionsLabel={road ? '检测站' : '两块田'}
      stage={road ? <RoadScene cat={cat} k={D.k} go={D.busy} fit={fit} test={test} /> : <RotScene a={A.k} b={B.k} c={N.k} />}
      lesson={<LessonBlock no="拓展" title="身边的两件事" concept="排气管里的氮；种一季大豆" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>发动机气缸里温度很高，空气里的氮气和氧气会化合成一氧化氮，和闪电做的事一样。氮氧化物会造成酸雨，在阳光下还会引起光化学烟雾。</p>
          <p className="mt-2"><b className="text-white">催化转化器</b>里有涂了催化剂的蜂窝，让一氧化氮和一氧化碳反应，变成氮气和二氧化碳，一次去掉两种有害气体。</p>
          <p className="mt-2">豆科作物靠<b className="text-white">根瘤菌</b>固氮。收了豆子，根和残茬留在土里，分解以后给下一季庄稼用，氮肥就可以少施一些。</p>
        </>} />}
      finale={T.finale && <><p className="text-[17px] leading-snug font-bold">催化转化器把一氧化氮变回氮气；种一季大豆，给下一季留下了氮</p><p className="mt-1 text-[14px] text-white/70">一个让多出来的氮回到空气里，一个少用化肥。两件事都在把氮循环往回拉。</p></>}
      panel={
        <Glass className="px-4 py-4">
          {road ? <>
            <h2 className="text-[12.5px] text-white/55">气缸里，高温</h2><div className="mt-1 rounded-lg bg-white/8 py-2 text-center"><Eq l="N₂ + O₂" r="2NO" over="高温" /></div>
            <h2 className="mt-3 text-[12.5px] text-white/55">催化转化器里</h2><div className="mt-1 rounded-lg bg-white/8 py-2 text-center"><Eq l="2NO + 2CO" r="N₂ + 2CO₂" over="催化剂" /></div>
            <div className="mt-3 space-y-1.5"><Row name="30 g 一氧化氮变成" hot={cat && test}>{seen.cat ? `${e.n2} g 氮气` : '—'}</Row><Row name="同时除掉一氧化碳" hot={cat && test}>{seen.cat ? `${e.co} g` : '—'}</Row></div>
            <h2 className="mt-3 text-[12.5px] text-white/55">尾气里的一氧化氮</h2>
            <div className="mt-1 grid grid-cols-2 gap-1.5 text-center">{([['不装', seen.bare, '高', '#ff9a7a'], ['装上', seen.cat, '低', '#7fe3d4']] as const).map(r => <div key={r[0]} className="rounded-lg bg-white/7 py-2"><div className="text-[12.5px] text-white/60">{r[0]}</div><div className="text-[20px] font-bold" style={{ color: r[1] ? r[3] : 'rgb(255 255 255 / 0.4)' }}>{r[1] ? r[2] : '—'}</div></div>)}</div>
          </> : <>
            <h2 className="text-[12.5px] text-white/55">两块田，都不施氮肥</h2>
            <div className="mt-1.5 grid grid-cols-[64px_1fr_1fr] gap-1 text-center text-[13.5px]">{[['', '左边', '右边'], ['第一季', '小麦', '大豆'], ['翻进土里', B.k >= 1 ? '麦茬' : '—', B.k >= 1 ? '根瘤和残茬' : '—'], ['第二季', N.k > 0 ? '小麦' : '—', N.k > 0 ? '小麦' : '—'], ['长势', N.k >= 1 ? '矮，发黄' : '—', N.k >= 1 ? '高，叶色深' : '—']].flat().map((s, i) => <div key={i} className={i % 3 === 0 ? 'py-2 text-left text-[12.5px] text-white/55' : i < 3 ? 'py-1 text-white/55' : `rounded-md py-2 ${i > 12 && N.k >= 1 ? (i === 14 ? 'bg-[#35c7b3]/25 font-semibold' : 'bg-[#e0b04c]/20 font-semibold') : 'bg-white/7'}`}>{s}</div>)}</div>
            <p className="mt-3 rounded-lg bg-white/7 px-3 py-2 text-[13px] leading-relaxed text-white/75">{N.k >= 1 ? '大豆的根瘤和残茬给土里留下了氮。留下多少，各地差别很大。' : '右边这一季种了大豆，下一季会不一样吗？'}</p>
          </>}
        </Glass>
      }
      actions={<><LabButton {...btn(0)} /><LabButton {...btn(1)} /><LabButton {...btn(2)} /></>}
      extras={<Control label="看哪件事"><Segmented label="看哪件事" pulse={next === 'topic'} want={want} disabled={busy} value={topic} onChange={k => pick(k as Topic)} options={[{ value: 'road', label: '汽车尾气' }, { value: 'rot', label: '种大豆' }]} /></Control>}
    />
  )
}
