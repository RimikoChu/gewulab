// 给地球测年龄 · 第 3 课 原子核里的钟：1000 个核一个半衰期一个半衰期地衰变，读子体和母体的比；加热加压再试；换成 10 个核做两次。
import { useEffect, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { inRoom } from './layout'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { DECAY_RUN, N0, ratioFromAge, remain } from './physics'
import Scene3, { BIG_FATE, FEW_FATE, type Data3 } from './scene3'
import { Big, Fin, H, Line, Note, useSpace } from './ui'
import { VOICE } from './voice'
import { InRoom, Place } from './world'

const RUN = [...DECAY_RUN.big, DECAY_RUN.hot]
const TASKS: Task[] = [
  { id: 'one', text: '过一个半衰期，数一数还剩多少', note: `剩 ${RUN[1]} 个，理论上是 ${N0 / 2} 个` },
  { id: 'five', text: '再过四个半衰期', note: `${RUN.slice(2, 6).join('、')}，一次少一半左右` },
  { id: 'read', text: '读第 3 个半衰期时子体和母体的比', note: `${N0 - RUN[3]} ÷ ${RUN[3]} ≈ 7，正好是 2³ − 1` },
  { id: 'hot', text: '加热、加压，再过一个半衰期', note: '还是少了一半左右' },
  { id: 'few', text: '换成 10 个核，做两次', note: `一次剩 ${DECAY_RUN.few[0][1]} 个，一次剩 ${DECAY_RUN.few[1][1]} 个` },
]
const fmt = (v: number) => String(+v.toFixed(v < 100 ? 1 : 0))

export default function Lesson3() {
  const [half, setHalf] = useState(0), [busy, setBusy] = useState(false), [hot, setHot] = useState(false), [few, setFew] = useState<-1 | 0 | 1>(-1), [trials, setTrials] = useState<number[]>([]), [sel, setSel] = useState<number | null>(null), [coin, setCoin] = useState<string | null>(null)
  const T = useTasks('gewu:dating:3', TASKS), counts: readonly number[] = few >= 0 ? DECAY_RUN.few[few as 0 | 1] : RUN, n0 = counts[0], P = counts[half], D = n0 - P
  useEffect(() => {
    if (!busy) return
    const t = setTimeout(() => { setBusy(false); if (few >= 0) { const n = half === 1 ? [...trials.slice(0, few), P] : trials; setTrials(n); T.check(id => id === 'few' && n.length >= 2) } else T.check(id => (id === 'one' && half >= 1) || (id === 'five' && half >= 5) || (id === 'hot' && half >= 6)) }, 1800)
    return () => clearTimeout(t)
  }, [busy])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!coin) return; const t = setTimeout(() => setCoin(null), 2400); return () => clearTimeout(t) }, [coin])
  const full = few >= 0 ? half >= 3 : half >= 6 || (half === 5 && !hot)
  const go = () => { if (busy || full) return; setSel(null); setCoin(null); setHalf(h => h + 1); setBusy(true) }
  const heat = () => { if (!busy && few < 0) setHot(h => !h) }
  const swap = () => { if (busy) return; setHot(false); setSel(null); setHalf(0); if (few === -1) { setFew(0); setTrials([]) } else if (few === 0) setFew(1); else setFew(-1) }
  const bar = (n: number) => { if (busy || few >= 0) return; setSel(n); if (n === 3) T.check(id => id === 'read') }
  const resetAll = () => { setHalf(0); setBusy(false); setHot(false); setFew(-1); setTrials([]); setSel(null); setCoin(null); T.reset() }
  const task = T.current
  const { hint, next }: { hint: string; next: 'go' | 'heat' | 'swap' | 'bar' | null } = (() => {
    if (busy) return { hint: '翻的是哪几颗，完全是乱的…', next: null }
    if (!task) return { hint: '都做完了。再按“换回 1000 个核”可以重来。', next: null }
    if (few >= 0 && task.id !== 'few') return { hint: '先换回 1000 个核', next: 'swap' }
    if (half === 0 && few < 0) return task.id === 'few' ? { hint: '换成 10 个核', next: 'swap' } : { hint: '盘里是 1000 个会衰变的核：过一个半衰期', next: 'go' }
    if (task.id === 'one' || task.id === 'five') return half === 1 ? { hint: `还剩 ${P} 个。再过一个半衰期，会全部翻完吗？`, next: 'go' } : { hint: `还剩 ${P} 个。接着过下一个半衰期`, next: 'go' }
    if (task.id === 'read') return { hint: '点屏上第 3 根柱子，读那时的子体和母体', next: 'bar' }
    if (task.id === 'hot') return half >= 6 ? { hint: '先换一盘新的', next: 'swap' } : !hot ? { hint: '给剩下的核加热、加压，看能不能让它快一点', next: 'heat' } : { hint: '盘底烧红了，压板也压下来了：再过一个半衰期', next: 'go' }
    if (few < 0) return { hint: '核少了还准不准？换成 10 个核', next: 'swap' }
    if (half === 0) return few === 0 ? { hint: '只有 10 个核：过一个半衰期，一定剩 5 个吗？', next: 'go' } : { hint: '又是 10 个新的核：再过一个半衰期', next: 'go' }
    return { hint: `这次剩 ${P} 个。换 10 个新的，再做一次`, next: 'swap' }
  })()
  useSpace(() => { if (next === 'heat') heat(); else if (next === 'swap') swap(); else if (next === 'bar') bar(3); else go() })
  const s = sel !== null ? { P: RUN[sel], D: N0 - RUN[sel], n: sel } : { P, D, n: half }, ratio = s.P ? s.D / s.P : 0
  const d: Data3 = { half, hot, hotAt: 6, few, trials, sel }
  const tap = (i: number) => { const f = few >= 0 ? FEW_FATE[few][i] : BIG_FATE[i]; setCoin(f && f <= half ? '这一颗已经衰变成子核（橙）' : '这一颗还是母核（蓝）') }
  const labels: Label[] = [
    { id: 'p', at: inRoom('l3', -0.5, 0.92, 2.02), ax: 1, className: 'scene-name -translate-y-1/2 max-lg:!hidden', children: '母核（蓝）' }, { id: 'd', at: inRoom('l3', 0.5, 0.92, 2.02), className: 'scene-name -translate-y-1/2 max-lg:!hidden', children: '子核（橙）' },
    { id: 'hot', at: inRoom('l3', 0.36, 0.98, 1.1), ax: 0.5, className: 'scene-tag transition-opacity', style: { opacity: hot ? 1 : 0, background: '#ff8a4c', color: '#2a1004' }, children: '加热、加压中' },
    { id: 'coin', at: inRoom('l3', 0, 1.06, 1.45), ax: 0.5, className: 'scene-tag transition-opacity', style: { opacity: coin ? 1 : 0 }, children: coin ?? '' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="3" narration={voiced(NARRATION['3'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="衰变演示台" autoStep={() => { if (next !== 'bar') return false; bar(3); return true }}
      stage={<Place spot="l3" labels={labels} bloom={0.2} light={{ key: 0.62, fill: 0.7, wash: 0.8 }}><InRoom room="l3"><Scene3 d={d} here={next === 'bar'} onPick={tap} onBar={bar} /></InRoom></Place>}
      lesson={<LessonBlock no="3" title="原子核里的钟" concept="大量的核，每过一个半衰期少一半" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>放射性元素的原子核有半数发生衰变所需的时间，叫<b className="text-white">半衰期</b>。它由原子核内部自身的因素决定，和温度、压强、化学状态都没有关系。</p>
          <p className="mt-3">原来有 P₀ 个母核，过了 n 个半衰期，剩下 P = P₀(1/2)ⁿ，变成的子核 D = P₀ − P。所以 D/P = 2ⁿ − 1：数出子体和母体的比，就知道过了几个半衰期。</p>
          <p className="mt-3">半衰期是<b className="text-white">大量原子核的统计规律</b>。一粒矿物里的铀原子多得数不清，所以它是一只好钟。</p>
          <p className="mt-3 text-[13.5px] text-white/65">盘里的圆片代表原子核，一按就过一个半衰期，是示意。</p>
        </>} />}
      finale={T.finale && <Fin top="五件事都做完了" big="核的数目很大时，每过一个半衰期剩一半" again="再试一试" onAgain={() => T.setFinale(false)}>一个核什么时候衰变是随机的，加热、加压也改变不了快慢。数出子体和母体的比 D/P，就能算出过了多久：t = T × log₂(1 + D/P)。</Fin>}
      panel={
        <Glass className="px-4 py-4">
          <Big sym="P = P₀ (1/2)ⁿ" value={s.P} unit="个母核" />
          <H>{sel !== null ? `第 ${sel} 个半衰期时` : '现在'}</H>
          <div className="grid grid-cols-2 gap-2"><ParamTile symbol="n" value={String(s.n)} unit="过了几个半衰期" /><ParamTile symbol="P₀(1/2)ⁿ" value={fmt(n0 * remain(s.n, 1))} unit="个 · 理论值" /><ParamTile symbol="D" value={String(s.D)} unit="个 · 子核" /><ParamTile symbol="D / P" value={s.P ? ratio.toFixed(1) : '—'} unit={`理论值 2ⁿ − 1 = ${ratioFromAge(s.n, 1)}`} /></div>
          {few < 0 && half > 0 && <><H>每过一个半衰期，剩下的母核</H>
            <div className="grid grid-cols-3 gap-1.5">{RUN.slice(1, half + 1).map((v, i) => <button key={i} onClick={() => bar(i + 1)} className={`row-in rounded-xl px-2 py-1.5 text-center tabular-nums ${sel === i + 1 ? 'bg-[#ffe9a8]/25' : 'bg-white/8 hover:bg-white/15'}`}><div className="text-[12px] text-white/55">第 {i + 1} 个</div><div className="text-[17px] font-semibold">{v}</div></button>)}</div></>}
          {few >= 0 && trials.length > 0 && <><H>10 个核，过一个半衰期剩几个</H><Line>{trials.map((v, i) => `第 ${i + 1} 次剩 ${v} 个`).join('，')}</Line></>}
          {trials.length >= 2 && <Note>10 个核过一个半衰期，不一定剩 5 个。半衰期说的是大量原子核，对几个核不适用。</Note>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'go'} pulse={next === 'go'} onClick={go} disabled={busy || full}>过一个半衰期</LabButton>
        <LabButton primary={next === 'heat'} pulse={next === 'heat'} onClick={heat} disabled={busy || few >= 0}>{hot ? '停止加热加压' : '加热加压'}</LabButton>
        <LabButton primary={next === 'swap'} pulse={next === 'swap'} onClick={swap} disabled={busy}>{few === 1 ? '换回 1000 个核' : few === 0 ? '换 10 个新的' : '换成 10 个核'}</LabButton>
      </>}
      extras={null}
    />
  )
}
