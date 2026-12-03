// 激素调节和稳态 · 第 3 课 是谁通知了胰腺：重做促胰液素发现过程里的四步实验，再在人体上认六处内分泌腺。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useStory } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { GLANDS, STEPS3, secretes, type GlandId, type Step3 } from './physics'
import Scene3 from './scene3'
import { Finale, H, Legend, Row } from './ui'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'lumen', text: '把稀盐酸注入小肠肠腔', note: '胰腺分泌胰液' },
  { id: 'vein', text: '把稀盐酸直接注入静脉', note: '不分泌：起作用的不是盐酸本身' },
  { id: 'cut', text: '切除神经，再把稀盐酸注入肠腔', note: '仍然分泌：不是靠神经' },
  { id: 'extract', text: '把小肠黏膜和稀盐酸磨碎，提取液注入静脉', note: '分泌：黏膜产生的物质随血液到了胰腺' },
  { id: 'gland', text: '在人体上认出六处内分泌腺', note: '内分泌腺没有导管，分泌物直接进血液' },
]
const ORDER: Step3[] = ['lumen', 'vein', 'cut', 'extract']

export default function Lesson3() {
  const T = useTasks('gewu:hormone:3', TASKS)
  const st = useStory()
  const [nerve, setNerve] = useState<'keep' | 'cut'>('keep')
  const [act, setAct] = useState<Step3 | null>(null)
  const [seen, setSeen] = useState<Step3[]>([])
  const [lit, setLit] = useState<GlandId[]>([])
  const [cur, setCur] = useState<GlandId | null>(null)
  const four = ORDER.every(s => seen.includes(s))
  const body = four && !st.busy
  const run = (a: Step3) => { if (st.busy) return; setAct(a); st.reset(); st.play(1, 0.17) }
  useEffect(() => { if (st.now < 1 || !act) return; setSeen(s => s.includes(act) ? s : [...s, act]); T.check(i => i === act) }, [st.now])   // eslint-disable-line react-hooks/exhaustive-deps
  const light = (g: GlandId) => { if (!body) return; setCur(g); if (!lit.includes(g)) { const n = [...lit, g]; setLit(n); if (n.length === GLANDS.length) setTimeout(() => T.check(i => i === 'gland'), 1200) } }
  const step = (d: number) => { const i = cur ? GLANDS.findIndex(g => g.id === cur) : d > 0 ? -1 : 0; light(GLANDS[(i + d + GLANDS.length) % GLANDS.length].id) }
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); else return; e.preventDefault() }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  })
  const reset = () => { st.reset(); setNerve('keep'); setAct(null); setSeen([]); setLit([]); setCur(null); T.reset() }
  const todo = ORDER.find(s => !seen.includes(s))
  const want: 'keep' | 'cut' | null = todo === 'cut' ? 'cut' : null
  const next: 'lumen' | 'vein' | 'extract' | 'nerve' | null = st.busy || !todo ? null : want && nerve !== want ? 'nerve' : todo === 'cut' ? 'lumen' : todo
  const auto = () => { if (body && lit.length < GLANDS.length) { light(GLANDS.find(g => !lit.includes(g.id))!.id); return true } return false }
  const hint = T.finale || !T.current ? '促胰液素不靠神经，靠血液送到胰腺：这是激素调节。'
    : st.busy ? (st.now < 0.3 ? (act === 'extract' ? '把提取液注入静脉…' : '正在注入稀盐酸…') : act === 'vein' ? '盐酸随血液到了胰腺，看胰管…' : '有东西随血液流向胰腺，看胰管…')
    : body ? (lit.length ? `${GLANDS.find(g => g.id === cur)!.name}分泌${GLANDS.find(g => g.id === cur)!.hormone}。${lit.length < GLANDS.length ? '再认下一处' : '六处都认出来了'}` : '看这个人体，把六处内分泌腺一处处认出来')
    : todo === 'lumen' ? '酸性的东西进了小肠，会怎样？先把稀盐酸注入肠腔' : todo === 'vein' ? '是盐酸自己跑到胰腺去的吗？把它直接注入静脉'
    : next === 'nerve' ? '会不会是神经传的信？把这段神经切除' : todo === 'cut' ? '神经断了，再把稀盐酸注入肠腔' : '把黏膜加稀盐酸磨碎，只把提取液注入静脉'
  return <LabShell title={TITLE} lessons={LESSONS} current="3" narration={voiced(NARRATION['3'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={reset} hint={hint} actionsLabel="注射" autoStep={auto}
    stage={<Scene3 act={act} story={st} cut={nerve === 'cut'} drops={seen.filter(s => secretes(STEPS3[s])).length} body={body} lit={lit} cur={cur} onGland={light} />}
    lesson={<LessonBlock no="3" title="是谁通知了胰腺" concept="激素由内分泌器官或细胞分泌，随血液运输" tasks={TASKS} done={T.done} current={T.current?.id}
      theory={<>
        <p>沃泰默做了前三步。神经断了胰腺照样分泌，他却仍然认为这是一种神经反射。</p>
        <p className="mt-2">斯他林和贝利斯换了一种想法：也许是小肠黏膜在盐酸的作用下产生了一种化学物质。他们做了第四步，胰腺分泌了胰液。这种物质叫<b>促胰液素</b>，是人们发现的第一种激素。</p>
        <p className="mt-2">由内分泌器官或细胞分泌的化学物质进行的调节，叫激素调节。胰腺里既有外分泌部（胰液经胰管流出），又有胰岛（分泌物直接进血液）。</p>
      </>} />}
    finale={T.finale && <Finale kicker="四步实验和六处内分泌腺都做完了" title="促胰液素随血液到达胰腺，这是激素调节" text="盐酸刺激小肠黏膜产生促胰液素，促胰液素随血液到达胰腺，使胰腺分泌胰液。这种调节不依赖神经。" notes="血液真实的走法要经过心脏，模型里画成一根直通的管；器官大小是示意。" />}
    panel={<Glass className="px-4 py-4">
      <div className="text-center text-[13px] text-white/60">{body ? '已认出的内分泌腺' : '胰腺分泌胰液吗'}</div>
      <div className="mt-1 text-center text-[34px] leading-tight font-bold">{body ? <>{lit.length}<span className="ml-1 text-[15px] font-medium text-white/55">/ {GLANDS.length}</span></> : st.busy && st.now < 0.7 ? '…' : act ? (secretes(STEPS3[act]) ? '分泌' : '不分泌') : '—'}</div>
      {body ? <>
        <H>点人体上的腺体，或点下面的名称（键盘 ← →）</H>
        <div className={cn('grid grid-cols-1 gap-1.5 rounded-xl', lit.length < GLANDS.length && 'lab-pulse')}>{GLANDS.map(g => <button key={g.id} aria-pressed={cur === g.id} onClick={() => light(g.id)} className={cn('flex h-11 items-center gap-2.5 rounded-xl px-3 text-left text-[13.5px]', cur === g.id ? 'bg-[#35c7b3]/25' : 'bg-white/8 hover:bg-white/14')}><span className={cn('w-[4.2em] flex-none font-semibold', lit.includes(g.id) ? 'text-[#7fe3d4]' : '')}>{g.name}</span><span className="text-white/80">{lit.includes(g.id) ? g.hormone : '—'}</span></button>)}</div>
      </> : <>
        <H>四步实验</H>
        <div className="flex flex-col gap-1.5">{ORDER.map(s => <Row key={s} wide name={STEPS3[s].name} seen={seen.includes(s)} on={act === s && st.busy} text={seen.includes(s) ? <b className={secretes(STEPS3[s]) ? 'text-[#7fe3d4]' : 'text-[#ff9d8a]'}>{secretes(STEPS3[s]) ? '分泌' : '不分泌'}</b> : '—'} />)}</div>
        {seen.length > 0 && !st.busy && act && <p className="mt-3 rounded-xl bg-white/8 px-3 py-2.5 text-[13.5px] leading-relaxed">{STEPS3[act].says}。</p>}
      </>}
      <Legend items={[['#c9ff5a', '稀盐酸'], ['#c77dff', '促胰液素'], ['#ff7d9c', '胰岛']]} />
    </Glass>}
    actions={<>
      <LabButton primary={next === 'lumen' || !next} pulse={next === 'lumen'} disabled={st.busy || body} onClick={() => run(nerve === 'cut' ? 'cut' : 'lumen')}>注入肠腔</LabButton>
      <LabButton primary={next === 'vein'} pulse={next === 'vein'} disabled={st.busy || body} onClick={() => run('vein')}>注入静脉</LabButton>
      <LabButton primary={next === 'extract'} pulse={next === 'extract'} disabled={st.busy || body} onClick={() => run('extract')}>注射提取液</LabButton>
    </>}
    extras={<Control label="通向这段小肠的神经">
      <Segmented label="神经" pulse={next === 'nerve'} want={want} value={nerve} disabled={st.busy || body} onChange={v => setNerve(v as 'keep' | 'cut')} options={[{ value: 'keep', label: '保留' }, { value: 'cut', label: '切除' }]} />
    </Control>}
  />
}
