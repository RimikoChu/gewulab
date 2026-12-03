// 激素调节和稳态 · 第 5 课 三级指挥和一条回路：认下丘脑—垂体—甲状腺轴；缺碘、切除垂体、服用过量甲状腺激素，先猜三项的高低，再读化验单。
import { useEffect, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CONDS, axisOf, thyroidSize, trend, type Cond } from './physics'
import Scene5, { AX } from './scene5'
import { Ask, Finale, H, Legend } from './ui'
import { VOICE } from './voice'

const n0 = (x: number) => x.toFixed(0)
const A = { iodine: axisOf('iodine'), nopit: axisOf('nopit'), pills: axisOf('pills') }
const TASKS: Task[] = [
  { id: 'axis', text: '顺着轴点亮下丘脑、垂体、甲状腺', note: '上一级分泌的激素促进下一级：分级调节' },
  { id: 'iodine', text: '缺碘饮食：先猜三项的高低，再读化验单', note: `TRH 约 ${n0(A.iodine.trh)}、TSH 约 ${n0(A.iodine.tsh)}、甲状腺激素约 ${n0(A.iodine.th)}：TSH 一直催，甲状腺就肿大` },
  { id: 'nopit', text: '切除垂体：先猜，再读化验单', note: `${n0(A.nopit.trh)}、${n0(A.nopit.tsh)}、${n0(A.nopit.th)}：没有 TSH，甲状腺激素也没有了` },
  { id: 'pills', text: '服用过量甲状腺激素：先猜，再读，说出自身分泌是多了还是少了', note: `自身分泌只剩约 ${n0(A.pills.own)}：上面两级都被压低了` },
]
const LEVELS = [{ name: '下丘脑', out: '促甲状腺激素释放激素（TRH）', to: '垂体' }, { name: '垂体', out: '促甲状腺激素（TSH）', to: '甲状腺' }, { name: '甲状腺', out: '甲状腺激素', to: '几乎全身的细胞，还有下丘脑和垂体' }]
const ITEMS = [{ k: 'trh', name: 'TRH' }, { k: 'tsh', name: 'TSH' }, { k: 'th', name: '甲状腺激素' }] as const
const CH = [['升高', 1], ['不变', 0], ['降低', -1]] as const
type Test = 'iodine' | 'nopit' | 'pills'

export default function Lesson5() {
  const T = useTasks('gewu:hormone:5', TASKS)
  const [lit, setLit] = useState(0)
  const [sel, setSel] = useState<number | null>(null)
  const [cond, setCond] = useState<Cond>('normal')           // 正在看哪种情形
  const [guess, setGuess] = useState<(number | null)[]>([null, null, null])
  const [open, setOpen] = useState(false)                    // 化验单出来了没有
  const [own, setOwn] = useState<number | null>(null)
  const a = axisOf(open ? cond : 'normal'), real = axisOf(cond)
  const pick = (i: number) => { setSel(i); if (i === lit) { setLit(i + 1); if (i === 2) setTimeout(() => T.check(x => x === 'axis'), 900) } }
  const start = (c: Test) => { if (cond === c) { setCond('normal'); setOpen(false); setGuess([null, null, null]); setSel(null); return } if (cond !== 'normal') return; setSel(null); setCond(c); setOpen(false); setGuess([null, null, null]); setOwn(null) }
  const answer = (i: number, v: number) => { if (open || cond === 'normal') return; setGuess(g => g.map((x, k) => k === i ? v : x)) }
  useEffect(() => {
    if (cond === 'normal' || open || guess.some(g => g === null)) return
    const t = setTimeout(() => { setOpen(true); if (cond !== 'pills') setTimeout(() => T.check(x => x === cond), 1800) }, 600)
    return () => clearTimeout(t)
  }, [guess, cond, open])   // eslint-disable-line react-hooks/exhaustive-deps
  const ownPick = (i: number) => { setOwn(i); if (i === 1) T.check(x => x === 'pills') }
  const reset = () => { setLit(0); setSel(null); setCond('normal'); setGuess([null, null, null]); setOpen(false); setOwn(null); T.reset() }
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === 'ArrowDown') pick(sel === null ? 0 : Math.min(2, sel + 1)); else if (e.key === 'ArrowUp') pick(sel === null ? 0 : Math.max(0, sel - 1)); else return; e.preventDefault() }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) })

  const todo = T.current?.id as 'axis' | Test | undefined
  const asking = cond !== 'normal' && !open
  const next: Test | null = !todo || todo === 'axis' || asking ? null : cond === 'normal' ? todo : cond !== todo ? cond as Test : null
  const auto = () => {
    if (todo === 'axis') { if (lit < 3) pick(lit); return true }
    if (asking) { const i = guess.findIndex(g => g === null); if (i >= 0) answer(i, trend(real[ITEMS[i].k])); return true }
    if (todo === 'pills' && cond === 'pills' && open && own !== 1) { ownPick(1); return true }
    return false
  }
  const hint = T.finale || !todo ? '上级促进下级，甲状腺激素又反过来抑制上级。'
    : todo === 'axis' ? (lit === 0 ? '自上而下点这三级，看各分泌什么。先点下丘脑' : lit === 1 ? '下丘脑的 TRH 作用于垂体。再点垂体' : lit === 2 ? '垂体的 TSH 作用于甲状腺。再点甲状腺' : '甲状腺激素多了，又会抑制上面两级')
    : asking ? `${CONDS[cond].name}：猜一猜三项各升高还是降低`
    : cond === 'normal' ? (todo === 'iodine' ? '碘是合成甲状腺激素的原料。让他吃缺碘的饮食' : todo === 'nopit' ? '如果中间这一级没有了呢？切除垂体' : '如果从外面吃进去很多甲状腺激素呢？')
    : todo === 'pills' && cond === 'pills' ? '化验单出来了。他自己分泌的甲状腺激素，多了还是少了？' : cond !== todo ? (cond === 'iodine' ? '看完了缺碘的，让他恢复正常' : '看完了切除垂体的，让他恢复正常') : cond === 'iodine' ? '甲状腺激素少了，抑制减弱，上面两级都升高' : '没有了 TSH，甲状腺不再分泌'
  const btn = (c: Test, text: string) => ({ primary: next === c || cond === c, pulse: next === c, disabled: todo === 'axis' || asking || (cond !== 'normal' && cond !== c), onClick: () => start(c), children: cond === c && open ? `恢复正常` : text })

  return <LabShell title={TITLE} lessons={LESSONS} current="5" narration={voiced(NARRATION['5'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={reset} hint={hint} actionsLabel="改变一个条件" autoStep={auto}
    stage={<Scene5 a={a} pit={!(open && cond === 'nopit')} size={thyroidSize(a.tsh)} extra={open && cond === 'pills'} lit={lit} sel={sel} show={open} />}
    lesson={<LessonBlock no="5" title="三级指挥和一条回路" concept="上级促进下级，甲状腺激素反过来抑制上级" tasks={TASKS} done={T.done} current={T.current?.id}
      theory={<>
        <p>下丘脑、垂体、甲状腺之间的分层调控叫<b>分级调节</b>，这条线叫下丘脑—垂体—甲状腺轴。</p>
        <p className="mt-2">血液中甲状腺激素增加到一定程度，又会抑制下丘脑和垂体分泌相关激素，这是<b>反馈调节</b>。</p>
        <p className="mt-2">长期缺碘的人，甲状腺激素合成不足，抑制减弱，TSH 增多，甲状腺就会肿大，也叫大脖子病。食盐里加碘就是为了预防它。</p>
      </>} />}
    finale={T.finale && <Finale kicker="三张化验单都读完了" title="分级调节加反馈调节，让甲状腺激素保持相对稳定" text="下丘脑、垂体、甲状腺一级管一级；甲状腺激素多了，又抑制下丘脑和垂体。" notes="化验单是示意：数值由模型算出，正常都记作 100，只表示方向和相对大小。" />}
    panel={<Glass className="px-4 py-4">
      {todo === 'axis' ? <>
        <H>下丘脑—垂体—甲状腺轴（点一级看看）</H>
        <div className="flex flex-col gap-1.5">{LEVELS.map((l, i) => <button key={l.name} onClick={() => pick(i)} className={cn('rounded-xl px-3 py-2.5 text-left', sel === i ? 'bg-[#35c7b3]/25' : 'bg-white/8 hover:bg-white/14', i === lit && 'lab-pulse')}>
          <div className="text-[15px] font-semibold">{i + 1}　{l.name}</div>
          <div className={cn('mt-1 text-[13px] leading-snug', lit > i ? 'text-white/85' : 'text-white/35')}>{lit > i ? <>分泌{l.out}<br />作用于{l.to}</> : '—'}</div>
        </button>)}</div>
      </> : <div className="rounded-xl bg-[#f3f1e8] px-3.5 py-3 text-[#1d3540]">
        <div className="flex items-baseline justify-between"><span className="text-[16px] font-bold">示意化验单</span><span className="text-[12.5px] text-[#5d6f76]">{CONDS[cond].name}</span></div>
        <div className="mt-2 grid grid-cols-[1fr_58px_76px] border-t border-[#1d3540]/25 text-[13px] text-[#5d6f76] [&>*]:py-1.5"><span>项目</span><span className="text-right">正常</span><span className="text-right">结果</span></div>
        {ITEMS.map(it => { const v = a[it.k], d = trend(v), show = open || cond === 'normal'; return <div key={it.k} className="grid grid-cols-[1fr_58px_76px] items-baseline border-t border-[#1d3540]/15 py-2"><span className="text-[14.5px] font-semibold">{it.name}</span><span className="text-right text-[13px] text-[#5d6f76]">100</span><span className="text-right text-[18px] font-bold tabular-nums">{show ? <>{n0(v)}<span className={cn('ml-1 text-[15px]', d > 0 ? 'text-[#c0392b]' : d < 0 ? 'text-[#2167b5]' : 'text-transparent')}>{d > 0 ? '↑' : d < 0 ? '↓' : '·'}</span></> : '？'}</span></div> })}
        {open && cond === 'pills' && own === 1 && <div className="border-t border-[#1d3540]/15 pt-2 text-[13px]">其中自身分泌约 {n0(a.own)}，其余来自服用</div>}
      </div>}
      {cond !== 'normal' && <>
        <H>{open ? '和你猜的比一比' : '先猜：和正常比'}</H>
        <div className="flex flex-col gap-1.5">{ITEMS.map((it, i) => <div key={it.k} className="flex items-center gap-1.5"><span className="w-[5.2em] flex-none text-[13.5px]">{it.name}</span>
          {CH.map(([t, v]) => { const on = guess[i] === v, ok = trend(real[it.k]) === v; return <button key={t} disabled={open} onClick={() => answer(i, v)} className={cn('h-11 flex-1 rounded-xl text-[13.5px] font-medium', open ? (ok ? 'bg-[#35c7b3] text-[#06231f]' : on ? 'bg-[#c9574a] text-white' : 'bg-white/5 text-white/35') : on ? 'bg-white text-[#10151a]' : cn('bg-white/10 text-white/85 hover:bg-white/18', guess[i] === null && guess.findIndex(g => g === null) === i && 'lab-pulse'))}>{t}</button> })}
        </div>)}</div>
      </>}
      {open && cond === 'pills' && <Ask q="他自己分泌的甲状腺激素？" options={['多了', '少了']} right={1} picked={own} onPick={ownPick} pulse={own !== 1} />}
      <Legend items={[[AX.trh, 'TRH'], [AX.tsh, 'TSH'], [AX.th, '甲状腺激素']]} />
    </Glass>}
    actions={<>
      <LabButton {...btn('iodine', '缺碘饮食')} />
      <LabButton {...btn('nopit', '切除垂体')} />
      <LabButton {...btn('pills', '服用甲状腺激素')} />
    </>}
    extras={null}
  />
}
