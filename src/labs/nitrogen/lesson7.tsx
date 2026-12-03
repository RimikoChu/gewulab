// 氮的旅程 · 第 7 课 回到空气里：河水流过湿地，淤泥缺氧和通气各测一次；再到河谷上空把五个环节走一圈。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { usePlay, useRun } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CYCLE, GLOBAL, INFLOW, globalHuman, globalNature, removed, wetland } from './physics'
import Scene7 from './scene7'
import { Bar, Row } from './ui'
import { ValleyScene } from './valley'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'anoxic', text: '让河水流过湿地，测进水和出水', note: '10 降到 3 mg/L，变成氮气跑了' },
  { id: 'air', text: '给淤泥通气，再测一次', note: '出水 9.5 mg/L：反硝化要缺氧' },
  { id: 'loop', text: '走完一圈：五个环节', note: '氮从空气里来，又回到空气里' },
  { id: 'globe', text: '算一笔全球的账', note: '人类固氮约 210，自然约 63 百万吨' },
]
type Mud = 'anoxic' | 'air'
export default function Lesson7() {
  const [mud, setMud] = useState<Mud>('anoxic')
  const [test, setTest] = useState(false)
  const [out, setOut] = useState<Partial<Record<Mud, number>>>({})
  const [up, setUp] = useState(false)                  // 升到河谷上空
  const [at, setAt] = useState<string | null>(null)
  const [close, setClose] = useState(false)
  const [lit, setLit] = useState<string[]>([])
  const [globe, setGlobe] = useState(false)
  const [say, setSay] = useState<string | null>(null)
  const T = useTasks('gewu:nitrogen:7', TASKS), G = usePlay(7), air = useRun(mud === 'air' ? 1 : 0, 2)
  const R = usePlay(12.5, () => { setAt(null); T.check(id => id === 'loop') })
  const timer = useRef(0), tell = (s: string) => { setSay(s); clearTimeout(timer.current); timer.current = window.setTimeout(() => setSay(null), 4200) }
  useEffect(() => () => clearTimeout(timer.current), [])
  const step = Math.min(4, Math.floor(R.k * 5))
  useEffect(() => { if (R.busy) { setAt(CYCLE[step].key); setLit(CYCLE.slice(0, step + 1).map(c => c.key)) } }, [R.busy, step])
  const busy = G.busy || R.busy, full = G.k >= 1
  const flow = () => { if (busy) return; setUp(false); setTest(false); G.go() }
  const measure = () => { if (busy) return; if (up) { setUp(false); tell('回到湿地了。先让河水流过去'); return } if (!full) { tell('先让河水流过去，再测'); return } setTest(true); setOut(o => ({ ...o, [mud]: wetland(INFLOW, mud === 'anoxic') })); setTimeout(() => T.check(id => id === mud), 1500) }
  const pick = (k: Mud) => { if (busy) return; setUp(false); setMud(k); setTest(false); G.set(0) }
  const loop = () => { if (busy) return; setUp(true); setClose(false); setLit([]); R.go() }
  const look = (k: string) => { if (busy) return; setUp(true); if (at === k && close) { setClose(false); setAt(null); return } setAt(k); setClose(true); setLit(l => (l.includes(k) ? l : [...l, k])) }
  const account = () => { if (busy) return; if (!T.done.loop) { tell('先走完一圈，再算全球的账'); return } setUp(true); setClose(false); setAt(null); setGlobe(true); setTimeout(() => T.check(id => id === 'globe'), 2600) }
  const resetAll = () => { setMud('anoxic'); setTest(false); setOut({}); setUp(false); setAt(null); setClose(false); setLit([]); setGlobe(false); setSay(null); G.set(0); R.set(0); T.reset() }
  const K = useRef({ at, look, up }); K.current = { at, look, up }
  useEffect(() => { const on = (e: KeyboardEvent) => { const s = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, q = K.current; if (!s || !q.up) return; e.preventDefault(); const i = CYCLE.findIndex(c => c.key === q.at); q.look(CYCLE[(i + s + 5 + (i < 0 && s < 0 ? 1 : 0)) % 5].key) }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
  const task = T.current, want: Mud = task?.id === 'air' ? 'air' : 'anoxic', cur = CYCLE.find(c => c.key === at)
  const { hint, next }: { hint: string; next: 'mud' | 'flow' | 'test' | 'loop' | 'globe' | null } = (() => {
    if (R.busy) return { hint: `${CYCLE[step].name}：${CYCLE[step].who}`, next: null }
    if (!task) return { hint: up ? '都做完了。点一段箭头，去看这一步在哪儿发生。' : '都做完了。想再看一圈，按“走完一圈”。', next: null }
    if (G.busy) return { hint: mud === 'anoxic' ? '硝酸根渗进了黑色的淤泥…' : '硝酸根从上面流过去了…', next: null }
    if (task.id === 'loop') return { hint: '到河谷上空看一遍。按“走完一圈”', next: 'loop' }
    if (task.id === 'globe') return globe ? { hint: '人类固定的氮，是自然的三倍多…', next: null } : { hint: '再看全世界。点右边的“全球的账”', next: 'globe' }
    if (mud !== want) return { hint: want === 'air' ? '给淤泥通点空气，会更干净吗？选“通了气”' : '先换回缺氧的淤泥', next: 'mud' }
    if (!full) return { hint: mud === 'anoxic' ? '河水带着硝酸根来了。按“让河水流过”' : '曝气管在冒泡。再按“让河水流过”', next: 'flow' }
    return test ? { hint: '两头的读数出来了…', next: null } : { hint: mud === 'anoxic' ? '泥里冒出气泡了。按“测进水和出水”' : '泥里不冒氮气了。按“测进水和出水”', next: 'test' }
  })()
  const N = globalNature(), H = globalHuman()
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="7" narration={voiced(NARRATION['7'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={say ?? hint} actionsLabel="湿地和河谷"
      stage={up ? <ValleyScene lit={lit} at={at} close={close} onPick={look} /> : <Scene7 anoxic={mud === 'anoxic'} k={G.k} air={air} test={test} />}
      lesson={<LessonBlock no="7" title="回到空气里" concept="缺氧的淤泥里，细菌把硝酸根变回氮气" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>有些细菌在没有氧气的地方，会用硝酸根代替氧气来呼吸，把它变成氮气放掉，这叫<b className="text-white">反硝化</b>。氮从 +5 价降到 0 价，每个氮原子得到 5 个电子。</p>
          <p className="mt-2">它和硝化正好相反：硝化要氧气，反硝化要缺氧。污水处理厂除氮，就是让水先后经过有氧和缺氧两种池子。</p>
          <p className="mt-2">分解者把落叶、秸秆里的蛋白质分解，氮又变回铵根，这样一圈就接上了。</p>
          <p className="mt-2">反硝化不彻底时会放出一些一氧化二氮，它是一种温室气体。湿地的读数是示意的；全球的数是估算，各家不完全一样。</p>
        </>} />}
      finale={T.finale && <><p className="text-[17px] leading-snug font-bold">缺氧的淤泥里，反硝化细菌把硝酸根变回氮气，氮回到了空气里</p><p className="mt-1 text-[14px] text-white/70">固氮、硝化、吸收、分解、反硝化连成一圈。现在人类每年固定的氮，是陆地上自然固定的三倍多。</p></>}
      panel={
        <Glass className="px-4 py-4">
          {!up ? <>
            <h2 className="text-[12.5px] text-white/55">硝态氮（mg/L，示意）</h2>
            <div className="mt-1.5 space-y-1.5"><Bar name="进水" v={test ? INFLOW : 0} max={10} color="#ff9a3c" text={test ? INFLOW.toFixed(1) : '—'} /><Bar name="出水，缺氧" v={out.anoxic ?? 0} max={10} color="#6fa8e8" text={out.anoxic?.toFixed(1) ?? '—'} /><Bar name="出水，通气" v={out.air ?? 0} max={10} color="#c79a5c" text={out.air?.toFixed(1) ?? '—'} /></div>
            <div className="mt-2"><Row name="去掉了" hot={test}>{test ? `${removed(INFLOW, mud === 'anoxic').toFixed(0)}%` : '—'}</Row></div>
            <div className="mt-1.5"><Row name="淤泥里的氧气">{mud === 'anoxic' ? '没有' : '有'}</Row></div>
            <h2 className="mt-3 text-[12.5px] text-white/55">正好相反的两步</h2>
            <div className="mt-1 grid grid-cols-2 gap-1.5 text-center text-[13.5px]">{([['硝化', '要氧气', '−3 → +5', '失去 8 个电子', '#ff9a3c'], ['反硝化', '要缺氧', '+5 → 0', '得到 5 个电子', '#6fa8e8']] as const).map(r => <div key={r[0]} className="rounded-lg bg-white/7 px-2 py-2"><div className="text-[15px] font-semibold" style={{ color: r[4] }}>{r[0]}</div><div className="text-white/75">{r[1]}</div><div className="font-semibold tabular-nums">{r[2]}</div><div className="text-[12.5px] text-white/55">{r[3]}</div></div>)}</div>
          </> : <>
            <h2 className="text-[12.5px] text-white/55">氮循环的五个环节</h2>
            <div className="mt-1.5 space-y-1">{CYCLE.map(c => { const on = lit.includes(c.key); return <button key={c.key} onClick={() => look(c.key)} disabled={busy} className={cn('flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13.5px]', at === c.key ? 'bg-[#35c7b3]/25' : 'bg-white/7 hover:bg-white/12')}><span className="size-2.5 flex-none rounded-full" style={{ background: on ? c.color : 'rgb(255 255 255 / 0.2)' }} /><span className={cn('w-[62px] flex-none font-semibold', !on && 'text-white/45')}>{c.name}</span><span className="text-[12.5px] text-white/60">{on ? c.where : ''}</span></button> })}</div>
            {cur ? <div className="mt-2 min-h-[58px] rounded-lg bg-white/8 px-3 py-2 text-[13px]"><div className="font-semibold">{cur.change}</div><div className="text-white/65">{cur.who}</div></div> : <div className="mt-2 grid min-h-[58px] place-items-center rounded-lg bg-white/5 text-[13px] text-white/45">点一段箭头看是谁做的</div>}
          </>}
          <button onClick={account} disabled={busy} className={cn('mt-3 w-full rounded-xl py-2 text-[14px] font-medium', next === 'globe' ? 'animate-pulse bg-[#35c7b3] text-[#08211d]' : 'bg-white/12 hover:bg-white/20')}>全球的账</button>
          {globe && up && <div className="mt-2"><h2 className="text-[12.5px] text-white/55">一年固定的氮（百万吨，约数）</h2><div className="mt-1 space-y-1.5"><Bar name="陆地自然" v={N} max={H} color="#7fc35a" text={`约 ${N}`} /><Bar name="人类" v={H} max={H} color="#ff9a3c" text={`约 ${H}`} /></div><p className="mt-1.5 text-[12.5px] leading-snug text-white/60">人类的里面，{GLOBAL.human.map(h => `${h.name}约 ${h.v}`).join('，')}</p></div>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'flow'} pulse={next === 'flow'} onClick={flow} disabled={busy}>让河水流过</LabButton>
        <LabButton primary={next === 'test'} pulse={next === 'test'} onClick={measure} disabled={busy}>测进水和出水</LabButton>
        <LabButton primary={next === 'loop'} pulse={next === 'loop'} onClick={loop} disabled={busy}>走完一圈</LabButton>
      </>}
      extras={<Control label="淤泥"><Segmented label="淤泥" pulse={next === 'mud'} want={want} disabled={busy} value={mud} onChange={k => pick(k as Mud)} options={[{ value: 'anoxic', label: '缺氧' }, { value: 'air', label: '通了气' }]} /></Control>}
      autoStep={() => { if (next === 'globe') { account(); return true } return false }}
    />
  )
}
