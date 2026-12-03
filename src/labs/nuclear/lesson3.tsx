// 原子核和核能 · 第 3 课 半衰期：让 1000 个核一个半衰期一个半衰期地衰变，读曲线；换一种核；加热样品；只留 8 个核再看。
import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { at } from './layout'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { FEW, FEW_SEEDS, HOT_SEED, ISOS, MAX_HALF, SEEDS, decayRun, decayTimes, remaining, type IsoKey } from './physics'
import Scene3, { CASTLE, CUBE, type CurveData } from './scene3'
import { Fin, H, Line, useSpace } from './ui'
import { VOICE } from './voice'
import { InRoom, Place } from './world'

const FIRST = FEW_SEEDS.map(s => decayRun(FEW, 1, s)[1])
const TASKS: Task[] = [
  { id: 'one', text: '碘-131：过一个半衰期，剩下多少个', note: `剩 ${decayRun(1000, 1, SEEDS.i131)[1]} 个，约是一半` },
  { id: 'three', text: '再过两个半衰期，剩下几分之几', note: `一共 ${3 * ISOS.i131.T} 天，约剩八分之一` },
  { id: 'cs', text: '换成铯-137：剩八分之一要多久', note: `同样 3 个半衰期，要 ${3 * ISOS.cs137.T} 年` },
  { id: 'hot', text: '把样品加热，再过一个半衰期', note: '还是剩约一半：半衰期没变' },
  { id: 'few', text: '只留 8 个核，做两次', note: `一次剩 ${FIRST[0]} 个，一次剩 ${FIRST[1]} 个，不一定是 4` },
]
/** 一个半衰期放几秒 */
const SEC = 2.6
/** 时间往前走：从 from 走到 from + 1 个半衰期 */
function Clock({ x, busy, from, onTick, onDone }: { x: React.RefObject<number>; busy: boolean; from: number; onTick: (v: number) => void; onDone: () => void }) {
  const last = useRef(0), fin = useRef(false)
  useFrame((_, dt) => {
    if (!busy) { fin.current = false; return }
    if (fin.current) return
    x.current = Math.min(from + 1, (x.current ?? 0) + Math.min(dt, 1 / 20) / SEC)
    if (Math.abs(x.current - last.current) > 0.03) { last.current = x.current; onTick(x.current) }
    if (x.current >= from + 1) { fin.current = true; onTick(from + 1); onDone() }
  })
  return null
}

export default function Lesson3() {
  const [iso, setIso] = useState<IsoKey>('i131'), [hot, setHot] = useState(false), [few, setFew] = useState(false)
  const [n, setN] = useState(0), [busy, setBusy] = useState(false), x = useRef(0), [sx, setSx] = useState(0)
  const [trial, setTrial] = useState(0), [trials, setTrials] = useState<number[]>([])
  const T = useTasks('gewu:nuclear:3', TASKS)
  const seed = few ? FEW_SEEDS[trial % FEW_SEEDS.length] : hot ? HOT_SEED : SEEDS[iso]
  const times = useMemo(() => decayTimes(few ? FEW : 1000, seed), [few, seed])
  const alive = times.filter(t => t > sx).length, I = ISOS[iso], n0 = few ? FEW : 1000
  const zero = () => { x.current = 0; setSx(0); setN(0); setBusy(false) }
  const go = () => {
    if (busy) return
    if (few && n >= 1) { if (trials.length >= FEW_SEEDS.length) { setTrials([]); setTrial(0) } else setTrial(t => t + 1); x.current = 0; setSx(0); setN(0) }
    else if (n >= MAX_HALF) { x.current = 0; setSx(0); setN(0) }
    setBusy(true)
  }
  const done = () => {
    const k = n + 1; setN(k); setBusy(false)
    if (few) { const t = [...trials, times.filter(v => v > 1).length]; setTrials(t); T.check(id => id === 'few' && t.length >= 2) }
    else T.check(id => id === 'one' ? iso === 'i131' && k >= 1 : id === 'three' ? iso === 'i131' && k >= 3 : id === 'cs' ? iso === 'cs137' && k >= 3 : id === 'hot' && hot && k >= 1)
  }
  const pick = (k: IsoKey) => { if (busy) return; setIso(k); setHot(false); setFew(false); zero() }
  const heat = () => { if (busy || few) return; setHot(h => !h); zero() }
  const less = () => { if (busy) return; setFew(f => !f); setHot(false); setTrial(0); setTrials([]); zero() }
  const resetAll = () => { setIso('i131'); setHot(false); setFew(false); setTrial(0); setTrials([]); zero(); T.reset() }

  const task = T.current
  const want: IsoKey | null = task?.id === 'one' || task?.id === 'three' ? 'i131' : task?.id === 'cs' ? 'cs137' : null
  const { hint, next }: { hint: string; next: 'iso' | 'go' | 'heat' | 'few' | null } = (() => {
    if (busy) return { hint: few ? '8 个核，各有一半的可能衰变…' : '时间在走，看亮点一个个熄灭…', next: null }
    if (!task) return { hint: '可以换钴-60 试试，曲线的形状一样，只是时间不同。', next: null }
    if (want && (iso !== want || few)) return { hint: `把核素换成${ISOS[want].name}`, next: 'iso' }
    if (want && hot) return { hint: '先停止加热', next: 'heat' }
    if (task.id === 'one') return { hint: `方阵里是 1000 个碘-131：过一个半衰期（${I.T} 天）`, next: 'go' }
    if (task.id === 'three') return n < 2 ? { hint: '再过一个半衰期：剩下的会全部衰变完吗', next: 'go' } : { hint: '第三个半衰期：看是不是又少一半', next: 'go' }
    if (task.id === 'cs') return n === 0 ? { hint: `铯-137 的半衰期是 ${ISOS.cs137.T} 年：过一个半衰期`, next: 'go' } : n === 1 ? { hint: `过了 ${I.T} 年，剩一半：接着过第二个半衰期`, next: 'go' } : { hint: `过了 ${n * I.T} 年，剩四分之一：再过第三个`, next: 'go' }
    if (task.id === 'hot') return few ? { hint: '先换回 1000 个核', next: 'few' } : !hot ? { hint: '换一份新的 1000 个核，给它加热', next: 'heat' } : { hint: '烧红了：再过一个半衰期，看它会不会衰变得更快', next: 'go' }
    return !few ? { hint: '停止加热，只留下 8 个核', next: 'few' } : trials.length === 0 ? { hint: '只有 8 个核：过一个半衰期，一定剩 4 个吗', next: 'go' } : { hint: `这次剩 ${trials[0]} 个：换 8 个新的核，再做一次`, next: 'go' }
  })()
  useSpace(go)
  const d: CurveData = { iso, x: sx, alive, dots: few ? [] : Array.from({ length: n + 1 }, (_, i) => times.filter(t => t > i).length), hot, cold: decayRun(1000, n, SEEDS[iso]), few, trials }
  const labels: Label[] = [
    { id: 'cube', at: at('l3', CUBE.x, CUBE.y + 0.53, CUBE.z), ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>没衰变的</small>{alive} 个</> },
    { id: 'sk', at: at('l3', CUBE.x - 0.5, CUBE.y - 0.5, CUBE.z + 0.1), ax: 0, className: 'scene-name', children: few ? '8 个核（示意）' : '1000 个核（示意）' },
    { id: 'cas', at: at('l3', CASTLE.x - 0.02, CASTLE.y + 0.05, CASTLE.z + 0.26), ax: 0.5, name: true, className: 'scene-name', children: '铅室和样品' },
    { id: 'cnt', at: at('l3', 0.5, 0.88, 1.84), ax: 0.5, name: true, className: 'scene-name', children: '计数器' },
    { id: 'hot', at: at('l3', CASTLE.x + 0.3, CASTLE.y + 0.16, CASTLE.z + 0.2), className: 'scene-tag transition-opacity', style: { opacity: hot ? 1 : 0, background: '#ff8a4c', color: '#2a1004' }, children: '加热中' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="3" narration={voiced(NARRATION['3'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="样品"
      stage={<Place spot="l3" labels={labels} light={{ key: 1, fill: 0.95, wash: 1.1, rim: 1.3 }} bloom={0.35}><InRoom room="l3"><Clock x={x} busy={busy} from={n} onTick={setSx} onDone={done} /><Scene3 d={d} times={times} x={x} /></InRoom></Place>}
      lesson={<LessonBlock no="3" title="半衰期" concept="每过一个半衰期，剩下的核少一半" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>放射性元素的原子核有半数发生衰变所需的时间，叫作这种元素的<b className="text-white">半衰期</b>。</p>
          <p className="mt-3">原来有 N₀ 个核，经过时间 t，剩下没衰变的是 N = N₀(1/2)<sup>t/T</sup>，T 是半衰期。</p>
          <p className="mt-3">半衰期由原子核内部自身的因素决定，跟温度、压强、化合状态都没有关系。</p>
          <p className="mt-3 text-[13.5px] text-white/65">半衰期是大量原子核的统计规律。某一个核什么时候衰变，只能说可能性，说不准时刻。</p>
        </>} />}
      finale={T.finale && <Fin top="五件事都做完了" big="每过一个半衰期，剩下的核少一半" again="换钴-60 试试" onAgain={() => T.setFinale(false)}>过 3 个半衰期剩八分之一：碘-131 是 {3 * ISOS.i131.T} 天，铯-137 要 {3 * ISOS.cs137.T} 年。加热改变不了半衰期。它说的是大量原子核的规律，对某一个核、某几个核不适用。</Fin>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">N = N₀ (1/2)<sup className="text-[12px]">t/T</sup></div>
            <div className="mt-1 text-[46px] leading-none font-bold tracking-tight tabular-nums">{alive}<span className="ml-1 text-[15px] font-medium text-white/55">个没衰变</span></div>
          </div>
          <H>关键参数</H>
          <div className="grid grid-cols-2 gap-2">
            <ParamTile symbol="T" value={String(I.T)} unit={`${I.unit} · ${I.name}`} />
            <ParamTile symbol="t" value={String(+(n * I.T).toFixed(1))} unit={`${I.unit} · 经过的时间`} />
            <ParamTile symbol="N₀" value={String(n0)} unit="个 · 原来的核数" />
            <ParamTile symbol="N / N₀" value={n === 0 ? '1' : `1/${2 ** n}`} unit="理论上剩下的" />
          </div>
          {!few && n > 0 && <><H>读数</H>
            <table className="w-full text-[13.5px] tabular-nums">
              <thead><tr className="text-[11.5px] text-white/50"><th className="py-1 text-left font-normal">经过的时间</th><th className="text-right font-normal">实际剩下</th><th className="text-right font-normal">理论值</th></tr></thead>
              <tbody>{Array.from({ length: n }, (_, i) => i + 1).map(k => <tr key={k} className="row-in border-t border-white/12"><td className="py-1.5">{+(k * I.T).toFixed(1)} {I.unit}</td><td className="text-right font-semibold text-[#7fe3d4]">{d.dots[k]}</td><td className="text-right text-white/65">{Math.round(remaining(1000, k, 1) * 10) / 10}</td></tr>)}</tbody>
            </table></>}
          {few && trials.length > 0 && <><H>8 个核，每次剩几个</H><Line>{trials.join('，')}{trials.length > 1 && <><br /><span className="text-white/65">次次不同，半衰期说不准几个核的事</span></>}</Line></>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'go'} pulse={next === 'go'} onClick={go} disabled={busy}>过一个半衰期</LabButton>
        <LabButton primary={next === 'heat'} pulse={next === 'heat'} onClick={heat} disabled={busy || few}>{hot ? '停止加热' : '加热样品'}</LabButton>
        <LabButton primary={next === 'few'} pulse={next === 'few'} onClick={less} disabled={busy}>{few ? '换回 1000 个' : '只留 8 个核'}</LabButton>
      </>}
      extras={<Control label="核素"><Segmented label="核素" pulse={next === 'iso'} want={next === 'iso' ? want : null} value={iso} disabled={busy} onChange={pick} options={(Object.keys(ISOS) as IsoKey[]).map(k => ({ value: k, label: ISOS[k].name }))} /></Control>}
    />
  )
}
