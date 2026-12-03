// 医学影像 · 第 5 课 多普勒：测动脉、读峰和谷，测静脉，把探头转到垂直，再换到另一侧。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useStory } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { F_DOP, VESSELS, beatsPerMin, dopplerShift, flowSpeed, type Vessel } from './physics'
import Scene5, { RUN, SLOW } from './scene5'
import { Big, Finale, H } from './ui'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'peak', text: '探头斜 60° 对着动脉测一次，读峰值', note: '频移 3247 Hz，算出流速 1.0 m/s' },
  { id: 'low', text: '读谷底，记下来', note: '812 Hz，0.25 m/s；0.8 s 脉动一次，一分钟 75 次' },
  { id: 'vein', text: '换成静脉再测', note: '487 Hz，0.15 m/s，几乎不起伏' },
  { id: 'perp', text: '把探头转到 90°，测动脉', note: '频移是 0，可是管里还在流' },
  { id: 'other', text: '把探头换到另一侧再测', note: '频移变成负的，图上从红变蓝' },
]
const hz = (f: number) => `${f < 0 ? '−' : ''}${Math.abs(Math.round(f))}`

export default function Lesson5() {
  const T = useTasks('gewu:imaging:5', TASKS), run = useStory()
  const [vs, setVs] = useState<Vessel>('artery'), [deg, setDeg] = useState(60), [shown, setShown] = useState(false), [pick, setPick] = useState<'peak' | 'low' | null>(null), [read, setRead] = useState({ peak: false, low: false }), [rows, setRows] = useState<{ vs: Vessel; deg: number }[]>([])
  const busy = run.busy, ready = shown && !busy && run.now >= RUN - 0.01, id = T.current?.id, plain = vs === 'vein' || deg === 90
  const clear = () => { setShown(false); run.reset(); setPick(null); setRead({ peak: false, low: false }) }
  const measure = () => { if (busy) return; clear(); setShown(true); setTimeout(() => run.play(RUN, SLOW), 30) }
  const turn = (d: number) => { if (busy || d === deg || d < 30 || d > 150) return; setDeg(d); clear() }
  const choose = (k: 'peak' | 'low') => { if (!ready || plain) return; setPick(k); setRead(r => ({ ...r, [k]: true })); if (k === 'peak') T.check(i => i === 'peak' && vs === 'artery' && deg === 60) }
  const got = rows.some(r => r.vs === vs && r.deg === deg), full = plain || (read.peak && (deg !== 60 || read.low)), can = ready && full && !got
  const record = () => { if (!can) return; setRows(r => [...r, { vs, deg }].slice(-5)); T.check(i => i === 'low' ? vs === 'artery' && deg === 60 : i === 'vein' ? vs === 'vein' && deg !== 90 : i === 'perp' ? vs === 'artery' && deg === 90 : i === 'other' && vs === 'artery' && deg > 90) }
  const reset = () => { clear(); setVs('artery'); setDeg(60); setRows([]); T.reset() }
  const side = deg === 90 ? 120 : deg > 90 ? 60 : 90, wantVs: Vessel = id === 'vein' ? 'vein' : 'artery', wantDeg = id === 'perp' ? 90 : id === 'other' ? 120 : 60
  const next: 'run' | 'peak' | 'low' | 'rec' | 'vs' | 'turn' | null = busy || !id ? null : vs !== wantVs ? 'vs' : deg !== wantDeg ? 'turn' : !ready ? 'run' : plain ? 'rec' : !read.peak ? 'peak' : deg === 60 && !read.low ? 'low' : 'rec'
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'ArrowUp') turn(deg + 30); else if (e.key === 'ArrowDown') turn(deg - 30); else if (e.key === ' ') { if (can) record(); else measure() } else if (e.key === '1') choose('peak'); else if (e.key === '2') choose('low'); else return; e.preventDefault() }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  })
  const V = VESSELS[vs], v = pick === 'low' ? V.low : V.peak, df = dopplerShift(F_DOP, v, deg), seen = ready && (plain || pick !== null), zero = deg === 90
  const hint = T.finale || !T.current ? '血流越快，回声的频率偏得越多。' : busy ? '发出去的波间隔均匀，看反射回来的…'
    : next === 'vs' ? (wantVs === 'vein' ? '换成静脉' : '换回动脉') : next === 'turn' ? (wantDeg === 90 ? '把探头转到 90°，和血管垂直' : wantDeg === 120 ? '再把探头换到另一侧' : '把探头转回 60°')
    : next === 'run' ? (id === 'vein' ? '对着静脉测一次' : id === 'perp' ? '探头和血管垂直，测一次' : id === 'other' ? '从另一侧斜着测一次' : '泵已经开着。对着动脉测一次')
    : next === 'peak' ? (deg > 90 ? '尖峰朝下了。读一下峰值' : '一个个尖峰就是脉动。读一下峰值') : next === 'low' ? '再读两次脉动之间的谷底' : zero ? '频移是 0，管里的颗粒还在流，记下来' : deg > 90 ? '频移变成负的，图上变蓝了，记下来' : vs === 'vein' ? '静脉的曲线又矮又平，记下来' : '峰值、谷底都读到了，记下来'
  return <LabShell title={TITLE} lessons={LESSONS} current="5" narration={voiced(NARRATION['5'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={reset} hint={hint} actionsLabel="多普勒仪"
    stage={<Scene5 story={run} vs={vs} deg={deg} shown={shown} pick={pick} read={read} onPick={choose} onDeg={turn} />}
    lesson={<LessonBlock no="5" title="从频率读出流速" concept="血流越快，回声的频率偏得越多" tasks={TASKS} done={T.done} current={id}
      theory={<>
        <p>血细胞迎着探头流过来，反射回去的超声就变密，频率变高；背着探头流，频率变低。这就是多普勒效应。</p>
        <p className="font-formula mt-1 text-center text-[17px]">Δf = 2 f₀ v cosθ / c</p>
        <p className="mt-2">超声一去一回，频率偏两次，所以有个 2。f₀ 是发出的频率，c 是声速。</p>
        <p className="mt-2">cosθ 表示只有沿声束方向的那一份速度起作用。θ 是 90° 时 cosθ = 0，流得再快也测不出。</p>
      </>} />}
    finale={T.finale && <Finale kicker="四次都测完了" title="由频移能算出血流的速度" text="声束越顺着血流，频移越大；垂直时测不出。红和蓝表示朝着探头还是背着探头，不是动脉和静脉。" notes="流速是泵的设定；画面放慢了，波的疏密夸大了。" />}
    panel={<Glass className="px-4 py-4">
      <Big label={plain ? '频移' : pick === 'low' ? '谷底的频移' : '峰值的频移'} value={seen ? hz(df) : '—'} unit="Hz" />
      <div className="mt-3 grid grid-cols-2 gap-2"><ParamTile symbol="θ" value={`${deg}`} unit="° · 夹角" /><ParamTile symbol="v" value={!seen ? '—' : zero ? '测不出' : flowSpeed(df, F_DOP, deg).toFixed(2)} unit={seen && zero ? '' : 'm/s · 流速'} /></div>
      <p className="mt-2 text-center text-[13px] text-white/60 tabular-nums">发出的频率 5 MHz　声速 1540 m/s</p>
      <H>读曲线（也可以点屏幕上的圈）</H>
      <div className="grid grid-cols-2 gap-2">{(['peak', 'low'] as const).map(k => <button key={k} disabled={!ready || plain} onClick={() => choose(k)} className={cn('h-11 rounded-xl text-[14px] font-medium disabled:opacity-40', pick === k ? 'bg-white text-[#10151a]' : 'bg-white/10 enabled:hover:bg-white/18', next === k && 'lab-pulse')}>{k === 'peak' ? '读峰值' : '读谷底'}</button>)}</div>
      <p className="mt-2 text-center text-[13px] text-white/60 tabular-nums">{ready && vs === 'artery' && !zero ? `0.8 s 脉动一次，一分钟 ${beatsPerMin()} 次` : ready && vs === 'vein' ? '几乎不起伏' : ' '}</p>
      <H>记录</H>
      <div className="grid grid-cols-4 gap-y-1.5 text-center text-[13px] tabular-nums">
        {['血管', '夹角', '频移 Hz', '流速 m/s'].map(x => <span key={x} className="text-white/50">{x}</span>)}
        {(rows.length ? rows : [null]).flatMap((r, i) => r ? [<span key={`${i}a`}>{VESSELS[r.vs].name}</span>, <span key={`${i}b`}>{r.deg}°</span>, <span key={`${i}c`}>{hz(dopplerShift(F_DOP, VESSELS[r.vs].peak, r.deg))}</span>, <span key={`${i}d`}>{r.deg === 90 ? '测不出' : VESSELS[r.vs].peak.toFixed(2)}</span>] : ['a', 'b', 'c', 'd'].map(k => <span key={k} className="text-white/35">—</span>))}
      </div>
    </Glass>}
    actions={<>
      <LabButton primary={next === 'run'} pulse={next === 'run'} disabled={busy} onClick={measure}>测一次</LabButton>
      <LabButton primary={next === 'turn'} pulse={next === 'turn'} disabled={busy} onClick={() => turn(side)}>{side === 90 ? '转到 90°' : side === 120 ? '换到另一侧' : '转回 60°'}</LabButton>
      <LabButton primary={next === 'rec'} pulse={next === 'rec'} disabled={!can} onClick={record}>记录</LabButton>
    </>}
    extras={<Control label="血管"><Segmented label="血管" pulse={next === 'vs'} want={wantVs} disabled={busy} value={vs} onChange={k => { if (busy) return; clear(); setVs(k as Vessel) }} options={[{ value: 'artery', label: '动脉' }, { value: 'vein', label: '静脉' }]} /></Control>}
  />
}
