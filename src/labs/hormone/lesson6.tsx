// 激素调节和稳态 · 第 6 课 冷了热了都是 37 ℃：把受检者从 25 ℃ 送进 5 ℃、38 ℃ 的舱，读产热量和散热量，再分出哪些靠神经、哪些靠激素。
import { useEffect, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { clamp, useStory } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { BODY_T, PATHS6, heat, heatAt, type Env } from './physics'
import Scene6 from './scene6'
import { Ask, Big, Finale, H } from './ui'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'base', text: '在 25 ℃ 下读一次产热量和散热量', note: `都是 ${heat(25, 'settled').make}：产热等于散热，体温不变` },
  { id: 'cold', text: '进 5 ℃ 的舱，读刚进去和调节以后', note: `刚进去散热 ${heat(5, 'enter').lose}、产热 ${heat(5, 'enter').make}；调节以后都是 ${heat(5, 'settled').make}` },
  { id: 'ask', text: '比一比：5 ℃ 时的散热量比 25 ℃ 时多还是少', note: '多了：寒冷时产热多，散热也多' },
  { id: 'hot', text: '进 38 ℃ 的舱，看皮肤血管和汗腺', note: `血管舒张、大量出汗，产热、散热都是 ${heat(38, 'settled').make}` },
  { id: 'path', text: '分一分：哪些靠神经，哪些靠激素', note: '神经快而准，激素慢一些、范围广、时间长' },
]
const ENVS: Env[] = [25, 5, 38]

export default function Lesson6() {
  const T = useTasks('gewu:hormone:6', TASKS)
  const st = useStory()
  const [env, setEnv] = useState<Env>(25)
  const [seen, setSeen] = useState<Env[]>([])
  const [pick, setPick] = useState<number | null>(null)
  const [way, setWay] = useState<Record<string, 'nerve' | 'hormone'>>({})
  const [tip, setTip] = useState<string | null>(null)
  // 一趟 0–1：前三成是刚进去，接着神经这一路先动，激素这一路后动，最后两根柱子重新一样高
  const t = env === 25 ? 1 : st.now, s = clamp((t - 0.32) / 0.56), h = heatAt(env, s), nerve = env !== 25 && t > 0.32, hormone = env !== 25 && t > 0.58
  const go = (e: Env) => { if (st.busy) return; if (e === env && e !== 25) return; setEnv(e); st.reset(); if (e !== 25) st.play(1, 0.115); else st.play(1, 0.7) }
  useEffect(() => { if (st.now < 1) return; setSeen(v => v.includes(env) ? v : [...v, env]); T.check(i => i === (env === 25 ? 'base' : env === 5 ? 'cold' : 'hot')) }, [st.now])   // eslint-disable-line react-hooks/exhaustive-deps
  const answer = (i: number) => { setPick(i); if (i === 0) T.check(x => x === 'ask'); else setTip(`看屏幕：调节以后散热量是 ${heat(5, 'settled').lose}，25 ℃ 时是 ${heat(25, 'settled').lose}`) }
  const sorting = seen.includes(38) && seen.includes(5) && !st.busy, left = PATHS6.filter(p => !way[p.id])
  const sort = (w: 'nerve' | 'hormone', id = left[0]?.id) => { const p = PATHS6.find(x => x.id === id); if (!p || !sorting) return; if (p.way !== w) { setTip(p.way === 'nerve' ? '这一项反应很快，是神经直接支配的' : '这一项靠内分泌腺分泌的激素，随血液到全身'); return } const n = { ...way, [p.id]: w }; setWay(n); if (PATHS6.every(x => n[x.id])) T.check(x => x === 'path') }
  useEffect(() => { if (!tip) return; const x = setTimeout(() => setTip(null), 3800); return () => clearTimeout(x) }, [tip])
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === '1' || e.key === 'ArrowLeft') sort('nerve'); else if (e.key === '2' || e.key === 'ArrowRight') sort('hormone'); else return; e.preventDefault() }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) })
  const reset = () => { st.reset(); setEnv(25); setSeen([]); setPick(null); setWay({}); setTip(null); T.reset() }

  const todo = T.current?.id
  const next: Env | null = st.busy ? null : todo === 'base' ? 25 : todo === 'cold' ? 5 : todo === 'hot' ? (env === 5 ? 25 : 38) : null
  const auto = () => { if (st.busy) return false; if (todo === 'ask') { answer(0); return true } if (todo === 'path') { const p = left[0]; if (p) sort(p.way); return true } return false }
  const hint = tip ?? (T.finale || !todo ? '产热等于散热，体温就恒定。'
    : st.busy ? (env === 25 ? '回到 25 ℃…' : t < 0.32 ? (env === 5 ? '刚进冷舱：散热一下子变多，体温有下降的趋势…' : '刚进热舱：热散不出去，体温有上升的趋势…') : t < 0.58 ? (env === 5 ? '神经先动：皮肤血管收缩，骨骼肌战栗…' : '神经先动：皮肤血管舒张，汗腺分泌增加…') : env === 5 ? '激素跟上：甲状腺激素、肾上腺素增加，代谢加快…' : '汗液蒸发带走热量，散热追上来了…')
    : todo === 'base' ? '受检者在 25 ℃ 的舱里。先读一次屏上的两个数' : todo === 'cold' ? '把舱里降到 5 ℃，盯住两根柱子' : todo === 'ask' ? '两根柱子又一样高了。比一比：散热量比 25 ℃ 时多还是少？' : todo === 'hot' ? (env === 5 ? '先回到 25 ℃' : '再试试热的：升到 38 ℃') : '把五件事分一分：靠神经，还是靠激素？')
  const cell = (e: Env, k: 'enter' | 'settled') => { const on = seen.includes(e), v = heat(e, k); return on ? `${v.make} / ${v.lose}` : '—' }

  return <LabShell title={TITLE} lessons={LESSONS} current="6" narration={voiced(NARRATION['6'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={reset} hint={hint} actionsLabel="观察舱里的温度" autoStep={auto}
    stage={<Scene6 env={env} make={h.make} lose={h.lose} swell={nerve ? (env === 5 ? -1 : 1) : 0} sweat={env === 38 && nerve ? 1 : 0} shiver={env === 5 && nerve && (st.busy || env === 5)} nerve={nerve} hormone={hormone} />}
    lesson={<LessonBlock no="6" title={"冷了热了都是 37\u00a0℃"} concept="体温恒定，是因为产热等于散热" tasks={TASKS} done={T.done} current={T.current?.id}
      theory={<>
        <p>体温调节中枢在下丘脑，冷觉和热觉在大脑皮层形成。</p>
        <p className="mt-2">寒冷时，皮肤血管收缩、汗腺分泌减少，减少散热；骨骼肌战栗，甲状腺激素、肾上腺素分泌增加，增加产热。炎热时，皮肤血管舒张、汗腺分泌增加，增加散热。</p>
        <p className="mt-2">神经调节反应迅速、作用范围准确、作用时间短暂；体液调节反应较缓慢、作用范围较广泛、作用时间比较长。体温靠两者共同调节。</p>
      </>} />}
    finale={T.finale && <Finale kicker="两个舱都进过了" title="产热和散热重新相等，体温保持在 37 ℃ 左右" text="环境温度变了，身体通过神经调节和体液调节改变产热和散热。寒冷时产热多，散热也多。" notes="产热量、散热量是相对值，25 ℃ 安静时记 100，数值是示意。" />}
    panel={<Glass className="px-4 py-4">
      <div className="grid grid-cols-3"><Big label="环境" value={env} unit="℃" /><Big label="产热量" value={h.make.toFixed(0)} /><Big label="散热量" value={h.lose.toFixed(0)} /></div>
      <p className="mt-2 text-center text-[13.5px] text-white/75">体温 {BODY_T.toFixed(1)} ℃　{h.make < h.lose - 1 ? '有下降的趋势' : h.make > h.lose + 1 ? '有上升的趋势' : '产热 = 散热'}</p>
      <H>记录：产热量 / 散热量（相对值）</H>
      <div className="overflow-hidden rounded-xl bg-white/6 text-[13.5px] tabular-nums">
        <div className="grid grid-cols-[64px_1fr_1fr] px-3 py-1.5 text-[12px] text-white/50"><span>环境</span><span>刚进去</span><span>调节以后</span></div>
        {ENVS.map(e => <div key={e} className={cn('grid grid-cols-[64px_1fr_1fr] border-t border-white/8 px-3 py-2', env === e && 'bg-[#35c7b3]/15')}><b>{e} ℃</b><span>{e === 25 ? '' : cell(e, 'enter')}</span><span>{cell(e, 'settled')}</span></div>)}
      </div>
      {seen.includes(5) && todo !== 'path' && <Ask q="5 ℃ 时的散热量和 25 ℃ 时比" options={['多了', '少了']} right={0} picked={pick} onPick={answer} disabled={st.busy} pulse={todo === 'ask' && pick !== 0} />}
      {sorting && (todo === 'path' || T.done.path) && <>
        <H>靠神经，还是靠激素？（键盘 1、2 也可以）</H>
        <div className="flex flex-col gap-1.5">{PATHS6.map(p => <div key={p.id} className="flex items-center gap-1.5"><span className="min-w-0 flex-1 text-[13px] leading-tight">{p.name}</span>
          {(['nerve', 'hormone'] as const).map(w => <button key={w} disabled={!!way[p.id]} onClick={() => sort(w, p.id)} className={cn('h-11 w-[54px] flex-none rounded-xl text-[13.5px] font-medium', way[p.id] === w ? (w === 'nerve' ? 'bg-[#8fd2ff] text-[#0a2436]' : 'bg-[#ffcf6b] text-[#3a2800]') : way[p.id] ? 'bg-white/5 text-white/25' : cn('bg-white/10 hover:bg-white/18', left[0]?.id === p.id && 'lab-pulse'))}>{w === 'nerve' ? '神经' : '激素'}</button>)}
        </div>)}</div>
      </>}
    </Glass>}
    actions={<>
      <LabButton primary={next === 5} pulse={next === 5} disabled={st.busy || env === 5} onClick={() => go(5)}>进 5 ℃ 的舱</LabButton>
      <LabButton primary={next === 38} pulse={next === 38} disabled={st.busy || env === 38} onClick={() => go(38)}>进 38 ℃ 的舱</LabButton>
      <LabButton primary={next === 25} pulse={next === 25} disabled={st.busy} onClick={() => go(25)}>{seen.includes(25) ? '回到 25 ℃' : '在 25 ℃ 读一次'}</LabButton>
    </>}
    extras={null}
  />
}
