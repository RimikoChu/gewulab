// 医学影像 · 第 3 课 CT：给四格测试块照三个方向、解出四格；换成体模，把方向数加到 64，看断层图变清楚，再读 CT 值。
import { useEffect, useRef, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { BLOCK, IMPOSTOR, MAT_NAME, PICKS, VIEWS, ctText, project, sliceMat, solve4, type Dir, type Grid4, type Mat } from './physics'
import Scene3, { type Pick3 } from './scene3'
import { Big, Finale, H } from './ui'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'rows', text: '横着照一次，读两个行和', note: '4 和 6：只知道一条线上的和' },
  { id: 'cols', text: '竖着再照一次，看两幅都对得上的图', note: '行和、列和全一样，定不下来是哪一幅' },
  { id: 'diag', text: '加照一条斜线，解出四格', note: '斜线的和是 5，只剩一幅对得上' },
  { id: 'views', text: '换成体模：方向数 4 → 16 → 64', note: '方向越多，断层图越清楚' },
  { id: 'hu', text: '在断层图上点软组织、肺、骨，读 CT 值', note: '水是 0，肺约 −700，骨约 +1900' },
]
const SEQ: Dir[] = ['rows', 'cols', 'diag'], DN: Record<Dir, string> = { rows: '横', cols: '竖', diag: '斜' }

/** 一幅 2×2 的图，四周标着和 */
function MiniGrid({ g, shots, cross, title, dim }: { g: Grid4 | null; shots: Dir[]; cross?: boolean; title: string; dim?: boolean }) {
  const v = g ?? BLOCK, r = project(v, 'rows'), c = project(v, 'cols'), d = project(v, 'diag')[0], shade = ['', 'bg-[#f3d9a6]', 'bg-[#dfa85a]', 'bg-[#b8743a]', 'bg-[#8a4f2b]', 'bg-[#5f3219]']
  return <div className={cn('relative rounded-xl bg-white/6 px-2 pt-2 pb-2 transition-opacity', dim && 'opacity-35')}>
    <div className="mb-1.5 text-center text-[12px] text-white/60">{title}</div>
    <div className="mx-auto grid w-fit grid-cols-[38px_38px_22px] grid-rows-[38px_38px_20px] items-center gap-1 text-center text-[17px] font-bold tabular-nums">
      {[0, 1].flatMap(j => [...[0, 1].map(i => <span key={`${j}${i}`} className={cn('grid size-[38px] place-items-center rounded-md', g ? `${shade[v[j * 2 + i]]} ${v[j * 2 + i] > 2 ? 'text-white' : 'text-[#2b1a0c]'}` : 'bg-white/12 text-white/60')}>{g ? v[j * 2 + i] : '?'}</span>), <span key={`r${j}`} className="text-[15px] text-[#7fe3d4]">{shots.includes('rows') ? r[j] : ''}</span>])}
      <span className="text-[15px] text-[#7fe3d4]">{shots.includes('cols') ? c[0] : ''}</span><span className="text-[15px] text-[#7fe3d4]">{shots.includes('cols') ? c[1] : ''}</span><span className="text-[15px] text-[#ffe9a8]">{shots.includes('diag') ? d : ''}</span>
    </div>
    {cross && <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-2 size-[calc(100%-16px)]"><path d="M8 20 L92 92 M92 20 L8 92" stroke="#ff6b6b" strokeWidth="4" strokeLinecap="round" /></svg>}
  </div>
}

export default function Lesson3() {
  const T = useTasks('gewu:imaging:3', TASKS)
  const [shots, setShots] = useState<Dir[]>([]), [firing, setFiring] = useState<Dir | null>(null), [solved, setSolved] = useState(false), [tip, setTip] = useState<string | null>(null)
  const [phantom, setPhantom] = useState(false), [ki, setKi] = useState(-1), [spin, setSpin] = useState(false), [pick, setPick] = useState<Pick3 | null>(null), [got, setGot] = useState<Mat[]>([])
  const ts = useRef<number[]>([]), later = (f: () => void, ms: number) => ts.current.push(window.setTimeout(f, ms))
  useEffect(() => () => ts.current.forEach(clearTimeout), [])
  useEffect(() => { if (!tip) return; const t = setTimeout(() => setTip(null), 3600); return () => clearTimeout(t) }, [tip])
  const busy = !!firing || spin
  const shoot = () => { const d = SEQ[shots.length]; if (busy || !d) return; setFiring(d); later(() => { setFiring(null); setShots(s => [...s, d]); if (d !== 'diag') T.check(i => i === d) }, 2300) }
  const solve = () => { if (busy || solved) return; if (shots.length < 3) { setTip(shots.length < 2 ? '方向还不够，先照下一个方向' : '现在有两幅图都对得上，再照一个方向'); return } setSolved(true); T.check(i => i === 'diag') }
  const scan = (i: number) => { setSpin(true); later(() => { setSpin(false); setKi(i); if (i === 2) T.check(q => q === 'views') }, 2300) }
  const swap = () => { if (busy || !solved) return; if (phantom) { setPhantom(false); setPick(null); return } setPhantom(true); setKi(-1); setPick(null); scan(0) }
  const more = () => { if (busy || !phantom || ki >= 2) return; scan(ki + 1) }
  const touch = (at: [number, number]) => { if (busy || ki < 0) return; const m = sliceMat(...at); setPick({ at, mat: m }); const n = got.includes(m) ? got : [...got, m]; setGot(n); if (ki === 2) T.check(q => q === 'hu' && PICKS.every(p => n.includes(p.id))) }
  const reset = () => { ts.current.forEach(clearTimeout); ts.current = []; setShots([]); setFiring(null); setSolved(false); setTip(null); setPhantom(false); setKi(-1); setSpin(false); setPick(null); setGot([]); T.reset() }
  const left = PICKS.find(p => !got.includes(p.id))
  const next: 'shoot' | 'solve' | 'swap' | 'more' | 'pick' | null = busy || !T.current ? null : !solved ? (shots.length < 3 ? 'shoot' : 'solve') : !phantom ? 'swap' : ki < 2 ? 'more' : left ? 'pick' : null
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === ' ') { if (next === 'shoot') shoot(); else if (next === 'solve') solve(); else if (next === 'swap') swap(); else more() } else if (/^[1-3]$/.test(e.key)) touch(PICKS[+e.key - 1].at); else return; e.preventDefault() }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  })
  const hint = tip ?? (T.finale || !T.current ? '方向够多，前后重叠的东西就分开了。' : firing ? `${DN[firing]}着照过去…` : spin ? '射线管和探测器绕着转…'
    : next === 'shoot' ? ['四格各挡多少还不知道。先横着照一次', '只有行和，猜法很多。竖着再照一次', '两幅图都对得上，现在还定不下来。加照一条斜线'][shots.length]
    : next === 'solve' ? '斜线的和是 5。把四格解出来' : next === 'swap' ? '四格解出来了。换成体模胸部的一层' : next === 'more' ? (ki === 0 ? '只照 4 个方向，图上全是条纹。增加方向' : '16 个方向，看得出轮廓了。再增加方向')
    : next === 'pick' ? `64 个方向。在图上点${left!.name}` : '点图上任意一点读 CT 值')
  const dir = firing ?? shots[shots.length - 1] ?? null, sol = shots.length === 3 ? solve4(project(BLOCK, 'rows'), project(BLOCK, 'cols'), project(BLOCK, 'diag')[0]) : null
  return <LabShell title={TITLE} lessons={LESSONS} current="3" narration={voiced(NARRATION['3'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={reset} hint={hint} actionsLabel="CT 机" autoStep={() => { if (next === 'pick' && left) { touch(left.at); return true } return false }}
    stage={<Scene3 phantom={phantom} dir={dir} firing={!!firing} shown={!firing && shots.length > 0} solved={solved} spin={spin} k={ki < 0 ? 0 : VIEWS[ki]} pick={pick} onPick={touch} />}
    lesson={<LessonBlock no="3" title="把投影算成断层" concept="方向够多，才能把每一格算出来" tasks={TASKS} done={T.done} current={T.current?.id}
      theory={<>
        <p>照一次，只知道每条线上的<b>和</b>。四格有四个未知数：</p>
        <p className="font-formula mt-1 text-center text-[16px]">a+b=4　c+d=6　a+c=3　b+d=7</p>
        <p className="mt-2">看着有四个式子，其实前两个加起来等于后两个加起来，只有三个是独立的，定不出唯一的答案。再加 a+d=5 就够了。</p>
        <p className="mt-2">CT 的射线管绕着转，从许多方向各照一次，由计算机算出一层里每一小格的衰减。</p>
        <p className="mt-2">CT 值以水为 0、空气为 −1000，单位 HU，取自 CT 的研制者豪斯菲尔德的名字。</p>
      </>} />}
    finale={T.finale && <Finale kicker="从四格到一层断面" title="方向够多，每一格都能算出来" text="一个方向的投影只给出一条线上的和；方向不够，答案不唯一。方向够多，前后重叠的东西就分开了。" notes="断层图由体模的投影现算，比真机粗得多；CT 值按示意的半值层算。" />}
    panel={<Glass className="px-4 py-4">
      {!phantom ? <>
        <div className="text-center text-[13px] text-white/60">已经照了</div>
        <div className="mt-1 text-center text-[42px] leading-none font-bold tabular-nums">{shots.length}<span className="ml-1 text-[15px] font-medium text-white/55">个方向</span></div>
        <H>各方向上的和（单位：半值层数）</H>
        <div className="grid grid-cols-3 gap-1.5 text-center text-[13px]">{SEQ.map(d => <div key={d} className="rounded-xl bg-white/8 px-1 py-2"><div className="text-white/55">{DN[d]}着照</div><div className="mt-0.5 text-[18px] font-bold tabular-nums">{shots.includes(d) ? project(BLOCK, d).join('、') : '—'}</div></div>)}</div>
        <H>{shots.length < 2 ? '四格各是多少？' : '和行和、列和都对得上的图'}</H>
        {shots.length < 2 ? <MiniGrid g={null} shots={shots} title="还不知道" /> : <div className="grid grid-cols-2 gap-2"><MiniGrid g={BLOCK} shots={shots} title={solved ? '就是这一幅' : '第一幅'} /><MiniGrid g={IMPOSTOR} shots={shots} title="第二幅" cross={shots.length === 3} dim={solved} /></div>}
        {sol && <p className="mt-2 text-center text-[13px] text-white/65">{solved ? `a、b、c、d = ${sol.join('、')}` : '第二幅的斜线和是 7，和测到的 5 对不上'}</p>}
      </> : <>
        <Big label={pick ? `CT 值 · ${pick.mat === 'air' ? '空气' : PICKS.find(p => p.id === pick.mat)?.name ?? MAT_NAME[pick.mat]}` : '方向数'} value={pick ? ctText(pick.mat) : ki < 0 ? '—' : VIEWS[ki]} unit={pick ? 'HU' : '个'} />
        <H>方向数</H>
        <div className="grid grid-cols-3 gap-1.5">{VIEWS.map((v, i) => <div key={v} className={cn('rounded-xl py-2 text-center text-[18px] font-bold tabular-nums', i === ki ? 'bg-[#35c7b3]/25 text-[#7fe3d4]' : i < ki ? 'bg-white/8' : 'bg-white/5 text-white/35')}>{v}</div>)}</div>
        <H>CT 值（点图上的圈，或点这里）</H>
        <div className="flex flex-col gap-1.5">{PICKS.map(p => <button key={p.id} disabled={busy || ki < 0} onClick={() => touch(p.at)} className={cn('flex h-11 items-center justify-between rounded-xl px-3 text-[13.5px]', pick?.mat === p.id ? 'bg-white text-[#10151a]' : 'bg-white/8 hover:bg-white/14', next === 'pick' && left?.id === p.id && 'lab-pulse')}><span className="font-semibold">{p.name}</span><span className="tabular-nums">{got.includes(p.id) ? ctText(p.id) : '—'}</span></button>)}</div>
        <div className="relative mt-4 mb-5 h-4 rounded bg-gradient-to-r from-black via-[#9aa4a6] via-[38%] to-white">{[[-1000, '空气'], [0, '水'], [1900, '骨']].map(([v, n]) => <span key={n} className="absolute top-[18px] -translate-x-1/2 text-[11.5px] text-white/60" style={{ left: `${6 + (Number(v) + 1000) / 3000 * 88}%` }}>{n}</span>)}{pick && <span className="absolute -top-1 h-6 w-1 rounded bg-[#ffe27a]" style={{ left: `${6 + ({ air: 0, lung: 300, soft: 1000, bone: 2900 }[pick.mat]) / 3000 * 88}%` }} />}</div>
      </>}
    </Glass>}
    actions={<>
      <LabButton primary={next === 'shoot' || next === 'swap'} pulse={next === 'shoot' || next === 'swap'} disabled={busy || (!solved && shots.length >= 3)} onClick={solved ? swap : shoot}>{!solved ? '照下一个方向' : phantom ? '换回测试块' : '换成体模'}</LabButton>
      <LabButton primary={next === 'solve'} pulse={next === 'solve'} disabled={busy || solved} onClick={solve}>解出四格</LabButton>
      <LabButton primary={next === 'more'} pulse={next === 'more'} disabled={busy || !phantom || ki >= 2} onClick={more}>增加方向</LabButton>
    </>}
    extras={null}
  />
}
