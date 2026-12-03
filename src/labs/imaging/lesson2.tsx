// 医学影像 · 第 2 课 一张片子是一路的总账：拍正位片，在片上点四个地方读各自的账；再转 90° 拍侧位片，找出小球的前后位置。
import { useEffect, useRef, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { BALL_DEPTHS, HVL, MAT_NAME, SPOTS, halfLayers, pct, totals, transmit, type SpotId } from './physics'
import Scene2 from './scene2'
import { Big, Finale, H } from './ui'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'pa', text: '拍一张正位片', note: '两片黑的是肺，一条条白的是骨' },
  { id: 'B', text: '点肺野（B），读这条线的总账', note: '肺黑，是因为它几乎不挡，透过来的射线多' },
  { id: 'ACD', text: '再点纵隔 A、肋骨 C、脊柱 D', note: '挡得越多，片子上越白：脊柱只透过 0.42%' },
  { id: 'ball', text: '点小球的白点：读得出它在前还是在后吗', note: '前后挪动，白点都不动：一张片子压成了一层' },
  { id: 'lat', text: '转 90° 拍侧位片，读小球离前胸壁多远', note: '换一个方向，前后就分开了' },
]
const ORDER: SpotId[] = ['B', 'A', 'C', 'D', 'ball']

export default function Lesson2() {
  const T = useTasks('gewu:imaging:2', TASKS)
  const [view, setView] = useState<'pa' | 'lat'>('pa'), [film, setFilm] = useState<'pa' | 'lat' | null>(null), [fire, setFire] = useState(false), [turning, setTurning] = useState(false)
  const [sel, setSel] = useState<SpotId | null>(null), [rows, setRows] = useState<SpotId[]>([]), [depth, setDepth] = useState(BALL_DEPTHS[0]), [latRow, setLatRow] = useState<number | null>(null)
  const ts = useRef<number[]>([]), later = (f: () => void, ms: number) => ts.current.push(window.setTimeout(f, ms))
  useEffect(() => () => ts.current.forEach(clearTimeout), [])
  const busy = fire || turning
  const flash = (v: 'pa' | 'lat') => { setFire(true); later(() => { setFilm(v); setFire(false); if (v === 'pa') T.check(i => i === 'pa') }, 900) }
  const shoot = (v: 'pa' | 'lat') => { if (busy) return; setSel(null); setFilm(null); if (v !== view) { setView(v); setTurning(true); later(() => { setTurning(false); flash(v) }, 1700) } else flash(v) }
  const spot = (id: SpotId) => { if (busy || film === null) return; setSel(id) }
  const got = film === 'lat' ? latRow !== null : !!sel && rows.includes(sel)
  const record = () => {
    if (busy || got) return
    if (film === 'lat') { setLatRow(Math.round(depth)); T.check(i => i === 'lat'); return }
    if (!sel) return; const n = [...rows, sel]; setRows(n)
    T.check(i => i === 'B' ? n.includes('B') : i === 'ACD' ? ['A', 'C', 'D'].every(k => n.includes(k as SpotId)) : i === 'ball' && n.includes('ball'))
  }
  const drag = (d: number) => { if (!busy) setDepth(Math.min(12, Math.max(4, Math.round(d)))) }
  const reset = () => { ts.current.forEach(clearTimeout); ts.current = []; setView('pa'); setFilm(null); setFire(false); setTurning(false); setSel(null); setRows([]); setDepth(BALL_DEPTHS[0]); setLatRow(null); T.reset() }
  const todo = ORDER.find(i => !rows.includes(i))
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'ArrowUp') drag(depth + 1); else if (e.key === 'ArrowDown') drag(depth - 1); else if (/^[1-5]$/.test(e.key)) spot((['A', 'B', 'C', 'D', 'ball'] as SpotId[])[+e.key - 1]); else if (e.key === ' ') { if (!film) shoot('pa'); else record() } else return; e.preventDefault() }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  })
  const next: 'pa' | 'spot' | 'rec' | 'lat' | null = busy || !T.current ? null : T.current.id === 'lat' ? (film === 'lat' ? 'rec' : 'lat') : film !== 'pa' ? 'pa' : sel && !rows.includes(sel) ? 'rec' : todo ? 'spot' : null
  const label = (i: SpotId) => i === 'ball' ? '小球' : `${i}（${SPOTS[i].name}）`
  const hint = T.finale || !T.current ? '一个方向压成一层，换个方向才分得开前后。' : turning ? '体模转过去…' : fire ? '曝光…'
    : next === 'pa' ? '体模面朝射线管站好，拍一张正位片' : next === 'spot' ? (todo === 'ball' ? '点一下小球的白点' : `在片子上点 ${label(todo!)}`)
    : next === 'lat' ? '片上看不出小球的前后。转 90°，拍一张侧位片' : film === 'lat' ? `侧位片上，小球离前胸壁 ${depth} cm，记下来`
    : sel === 'ball' ? '拖小球前后挪，白点都不动。把这条线也记下来' : sel ? `${label(sel)}：透过 ${pct(transmit(SPOTS[sel].path))}%，记下来` : '在片子上点一个地方'
  const auto = () => { if (next === 'spot' && todo) { spot(todo); return true } return false }
  const path = sel ? SPOTS[sel].path : null
  return <LabShell title={TITLE} lessons={LESSONS} current="2" narration={voiced(NARRATION['2'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={reset} hint={hint} actionsLabel="X 射线机" autoStep={auto}
    stage={<Scene2 view={view} fire={fire} film={film} sel={film === 'pa' ? sel : null} depth={depth} seen={rows} onSpot={spot} onDrag={drag} />}
    lesson={<LessonBlock no="2" title="一张片子是一路的总账" concept="片上一个点，是一条线上衰减的总和" tasks={TASKS} done={T.done} current={T.current?.id}
      theory={<>
        <p>X 光片是影子，不是透镜成的像。片上每一点，记的是射线从管子到这一点，一路上被挡掉的总数。</p>
        <p className="mt-2">几段的透过率相乘，等于把各段的半值层数相加，再算一次指数：</p>
        <p className="font-formula mt-1 text-center text-[17px]">(1/2)<sup>a</sup> × (1/2)<sup>b</sup> = (1/2)<sup>a+b</sup></p>
        <p className="mt-2">常规胸片让胸口贴着探测器拍。这里让体模面朝射线管，是为了看得清里面，算法一样。</p>
        <p className="mt-2">透过多的地方，探测器受照多，显示成黑；挡得多的地方显示成白。</p>
        <p className="mt-2">前后叠在一起的东西，一张片子分不开，所以拍胸片常常正位、侧位各一张。</p>
      </>} />}
    finale={T.finale && <Finale kicker="两张片子都读完了" title="片子越白，这条线上挡得越多" text="一张片子把前后压成了一层。要知道前后，得换一个方向再拍；方向再多一些，就是下一课的 CT。" notes="体模各段的厚度和半值层都是示意。" />}
    panel={<Glass className="px-4 py-4">
      {film === 'lat' ? <Big label="小球离前胸壁" value={latRow ?? depth} unit="cm" /> : <Big label={sel ? `透过率 · ${label(sel)}` : '透过率'} value={path ? pct(transmit(path)) : '—'} unit="%" />}
      <H>这条线的账：厚度 ÷ 半值层，再加起来</H>
      <div className="rounded-xl bg-white/6 px-3 py-2 text-[13.5px] tabular-nums">
        {(path && film === 'pa' ? totals(path) : [['soft', 0], ['lung', 0], ['bone', 0]] as ReturnType<typeof totals>).map(([m, d]) => <div key={m} className="flex justify-between py-0.5"><span className="text-white/65">{MAT_NAME[m]}{d > 0 && ` ${+d.toFixed(1)} cm ÷ ${HVL[m]}`}</span><span>{d > 0 ? (d / HVL[m]).toFixed(2) : '—'}</span></div>)}
        <div className="mt-1 flex justify-between border-t border-white/15 pt-1.5 font-semibold"><span>半值层数之和</span><span>{path && film === 'pa' ? halfLayers(path).toFixed(2) : '—'}</span></div>
      </div>
      <H>点片子上的位置（也可以点这里）</H>
      <div className="flex flex-col gap-1">{(['B', 'C', 'A', 'D', 'ball'] as SpotId[]).map(i => { const on = rows.includes(i), T0 = transmit(SPOTS[i].path); return <button key={i} disabled={film !== 'pa' || busy} onClick={() => spot(i)} className={cn('flex h-11 items-center gap-2.5 rounded-xl px-3 text-[13.5px] transition-colors', sel === i && film === 'pa' ? 'bg-white text-[#10151a]' : 'bg-white/8 hover:bg-white/14 disabled:hover:bg-white/8', next === 'spot' && todo === i && 'lab-pulse')}>
        <span className="flex-1 text-left font-semibold">{label(i)}</span><span className="tabular-nums opacity-80">{on ? `n = ${halfLayers(SPOTS[i].path).toFixed(2)}　${pct(T0)}%` : '—'}</span></button> })}</div>
    </Glass>}
    actions={<>
      <LabButton primary={next === 'pa'} pulse={next === 'pa'} disabled={busy} onClick={() => shoot('pa')}>拍正位片</LabButton>
      <LabButton primary={next === 'lat'} pulse={next === 'lat'} disabled={busy || !film} onClick={() => shoot('lat')}>转 90° 拍侧位片</LabButton>
      <LabButton primary={next === 'rec'} pulse={next === 'rec'} disabled={busy || got || (film === 'pa' ? !sel : film !== 'lat')} onClick={record}>记录</LabButton>
    </>}
    extras={null}
  />
}
