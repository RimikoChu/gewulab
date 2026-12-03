// 医学影像 · 第 4 课 B 超：发一个脉冲、读回声的时间、换成深度；一条线一条线扫成一幅图；换高频探头看取舍。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useStory } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { ECHOES, PROBES, US_DEPTH, US_LINES, V_TISSUE, echoDepth, echoUs, frameRate, wavelength, type Probe } from './physics'
import Scene4, { WAVE_V } from './scene4'
import { Big, Finale, H } from './ui'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'air', text: '不涂耦合剂，发一个脉冲', note: '什么也看不到：声音几乎全被空气缝挡回来' },
  { id: 'echo', text: '涂上耦合剂再发，读四个回声的时间', note: '26.0、64.9、103.9、155.8 μs' },
  { id: 'deep', text: '把最深的回声换成深度，记下来', note: '来回两趟，要除以 2：骨面在 12.0 cm 深' },
  { id: 'scan', text: '扫一幅图，记下每秒最多几幅', note: '囊里黑，是液体里没有界面；骨后面黑，是声音过不去' },
  { id: 'hi', text: '换成 7 MHz 的探头，再扫一幅', note: '波长短一半，看得细，可是看不深' },
]
const LAST = 2 * ECHOES[3].depth / WAVE_V

export default function Lesson4() {
  const T = useTasks('gewu:imaging:4', TASKS), wave = useStory(), sweep = useStory()
  const [kind, setKind] = useState<Probe>('convex'), [gel, setGel] = useState(false), [mode, setMode] = useState<'line' | 'image'>('line'), [done, setDone] = useState<string[]>([]), [rows, setRows] = useState<string[]>([]), [hi, setHi] = useState<number | null>(null)
  const busy = wave.busy || sweep.busy, key = `${mode}-${kind}`
  const echoes = !gel || mode !== 'line' ? 0 : ECHOES.filter(e => wave.now >= 2 * e.depth / WAVE_V - 1e-3).length
  const pulse = () => { if (busy) return; setMode('line'); setHi(null); wave.reset(); setTimeout(() => wave.play(gel ? LAST + 0.1 : 1.1), 30) }
  const putGel = () => { if (busy || gel) return; setGel(true); wave.reset() }
  const scan = () => { if (busy || !gel) return; setMode('image'); setHi(null); sweep.reset(); setTimeout(() => sweep.play(100, 34), 30) }
  useEffect(() => { if (!wave.busy && wave.now > 0.9) { if (!gel) { setDone(d => [...d, 'air']); T.check(i => i === 'air') } else { setDone(d => [...d, key]); T.check(i => i === 'echo') } } }, [wave.busy])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!sweep.busy && sweep.now >= 100) setDone(d => [...d, key]) }, [sweep.busy])   // eslint-disable-line react-hooks/exhaustive-deps
  const can = !busy && done.includes(key) && !rows.includes(key)
  const record = () => { if (!can) return; const n = [...rows, key]; setRows(n); T.check(i => (i === 'deep' && n.includes('line-convex')) || (i === 'scan' && n.includes('image-convex')) || (i === 'hi' && n.includes('image-linear'))) }
  const pick = (k: Probe) => { if (busy || k === kind) return; setKind(k); wave.reset(); sweep.reset(); setDone(d => d.filter(x => !x.endsWith(k))); setMode('line'); setHi(null) }
  const reset = () => { wave.reset(); sweep.reset(); setKind('convex'); setGel(false); setMode('line'); setDone([]); setRows([]); setHi(null); T.reset() }
  const tried = done.includes('air'), id = T.current?.id
  const next: 'pulse' | 'gel' | 'scan' | 'rec' | 'probe' | null = busy || !id ? null : id === 'air' ? 'pulse' : !gel ? 'gel' : id === 'echo' ? 'pulse' : id === 'deep' ? (can && mode === 'line' ? 'rec' : 'pulse') : id === 'scan' ? (kind !== 'convex' ? 'probe' : mode === 'image' && can ? 'rec' : 'scan') : kind !== 'linear' ? 'probe' : mode === 'image' && can ? 'rec' : 'scan'
  const first = !gel && tried
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === ' ') { if (next === 'rec') record(); else if (next === 'scan') scan(); else if (first) putGel(); else pulse() } else if (/^[1-4]$/.test(e.key)) setHi(+e.key - 1); else return; e.preventDefault() }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  })
  const f = PROBES[kind].f, lam = wavelength(V_TISSUE, f) * 1e3, fps = Math.floor(frameRate(US_DEPTH / 100, US_LINES))
  const hint = T.finale || !T.current ? '回声晚到多久，界面就有多深。' : wave.busy ? (gel ? '超声往下走，每过一个界面回来一点…' : '声音碰到空气缝…') : sweep.busy ? `一条线一条线地扫…`
    : next === 'pulse' ? (!gel ? '探头直接放在皮肤上，先发一个脉冲' : '耦合剂赶走了空气。再发一个脉冲') : next === 'gel' ? '几乎全被空气挡回来了。涂上耦合剂'
    : next === 'rec' ? (mode === 'line' ? '最深的回声 155.8 μs，换成深度，记下来' : kind === 'convex' ? `一幅图 100 条线，每秒最多 ${fps} 幅，记下来` : '囊壁更清楚，12 cm 处的骨面看不到了。记下来')
    : next === 'scan' ? (kind === 'convex' ? '一条线变成 100 条线：扫一幅图' : '用 7 MHz 再扫一幅图') : '换成 7 MHz 的探头'
  return <LabShell title={TITLE} lessons={LESSONS} current="4" narration={voiced(NARRATION['4'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={reset} hint={hint} actionsLabel="超声仪"
    stage={<Scene4 story={wave} kind={kind} gel={gel} echoes={echoes} mode={mode} lines={mode === 'image' ? Math.round(sweep.now / 4) * 4 : 0} hi={hi} pulsing={wave.busy || tried} onGel={putGel} />}
    lesson={<LessonBlock no="4" title="用回声的时间画图" concept="回声晚到多久，界面就有多深" tasks={TASKS} done={T.done} current={id}
      theory={<>
        <p>探头发出一小段超声，遇到两种组织的交界，就有一部分反射回来。声音来回走两趟：</p>
        <p className="font-formula mt-1 text-center text-[17px]">d = v t / 2　　λ = v / f</p>
        <p className="mt-2">交界两侧差别越大，反射越强。软组织和空气差别极大，约 99.9% 被反射，所以要涂耦合剂；骨面也反射得多，后面就看不到了。</p>
        <p className="mt-2">囊里是均匀的液体，没有交界，所以没有回声。</p>
        <p className="mt-2">频率越高，波长越短，看得越细；但在组织里减弱得快，看不深。</p>
      </>} />}
    finale={T.finale && <Finale kicker="两只探头都试过了" title="B 超的图，是按回声回来的时间排出来的" text="交界两侧差别越大，回声越强；均匀的液体里没有交界，所以是黑的。频率高看得细，频率低看得深。" notes="波走得放慢了很多倍，看多深是示意。" />}
    panel={<Glass className="px-4 py-4">
      {mode === 'line' ? <Big label="最深的回声在" value={echoes === 4 ? (echoDepth(echoUs(12) / 1e6) * 100).toFixed(1) : '—'} unit="cm" /> : <Big label="每秒最多" value={sweep.now >= 100 ? fps : '—'} unit="幅" />}
      <div className="mt-3 grid grid-cols-2 gap-2"><ParamTile symbol="f" value={(f / 1e6).toString()} unit="MHz · 频率" /><ParamTile symbol="λ" value={lam.toFixed(2)} unit="mm · 波长" /></div>
      <p className="mt-2 text-center text-[13px] text-white/60 tabular-nums">软组织里的声速 {V_TISSUE} m/s</p>
      <H>回声（点一行，看是哪个界面）</H>
      <div className="flex flex-col gap-1">{ECHOES.map((e, i) => { const on = (echoes > i || rows.includes('line-convex')) && (kind === 'convex' || e.depth < 10); return <button key={e.name} disabled={!on} onClick={() => setHi(hi === i ? null : i)} className={cn('grid h-11 grid-cols-[1fr_64px_58px] items-center rounded-xl px-3 text-[13.5px] tabular-nums', hi === i ? 'bg-white text-[#10151a]' : 'bg-white/8 enabled:hover:bg-white/14')}><span className="text-left">{e.name}</span><span className="text-right">{on ? echoUs(e.depth).toFixed(1) : '—'}<small className="opacity-55"> μs</small></span><span className="text-right font-semibold">{on ? e.depth.toFixed(1) : '—'}<small className="font-normal opacity-55"> cm</small></span></button> })}</div>
      <H>记录</H>
      <div className="grid grid-cols-3 gap-1 text-center text-[13px] tabular-nums">
        {['探头', '波长', '12 cm 处的骨面'].map(x => <span key={x} className="text-white/50">{x}</span>)}
        {(['convex', 'linear'] as Probe[]).flatMap(k => { const on = rows.includes(`image-${k}`); return [<span key={k}>{PROBES[k].name}</span>, <span key={`${k}l`}>{on ? `${(wavelength(V_TISSUE, PROBES[k].f) * 1e3).toFixed(2)} mm` : '—'}</span>, <span key={`${k}b`}>{on ? (k === 'convex' ? '看得到' : '看不到') : '—'}</span>] })}
      </div>
    </Glass>}
    actions={<>
      <LabButton primary={next === 'pulse' || next === 'gel'} pulse={next === 'pulse' || next === 'gel'} disabled={busy} onClick={first ? putGel : pulse}>{first ? '涂上耦合剂' : '发一个脉冲'}</LabButton>
      <LabButton primary={next === 'scan'} pulse={next === 'scan'} disabled={busy || !gel} onClick={scan}>扫一幅图</LabButton>
      <LabButton primary={next === 'rec'} pulse={next === 'rec'} disabled={!can} onClick={record}>记录</LabButton>
    </>}
    extras={<Control label="探头"><Segmented label="探头" pulse={next === 'probe'} want={id === 'hi' ? 'linear' : 'convex'} disabled={busy} value={kind} onChange={k => pick(k as Probe)} options={[{ value: 'convex', label: '3.5 MHz' }, { value: 'linear', label: '7 MHz' }]} /></Control>}
  />
}
