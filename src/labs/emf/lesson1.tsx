// 闭合电路 · 第 1 课 电动势：用台式数字电压表量铅酸电池、1 号和 7 号干电池的开路电压；给铅酸电池接上 5.5 Ω 的负载再量，
// 看 10 s 里 20 C 电荷的能量账；断开负载再量一次。电池上方的显示板画电荷在电池里被“抬高”、在外电路里“滑下来”。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useSettled } from './anim'
import { BAT, METER } from './gear'
import { BENCH, BZ, ST } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { LOAD1, OLD, SOURCES, T1, chargeWork, current, fx, innerDrop, terminal, type SourceKey } from './physics'
import { P1, Rig1 } from './scene1'
import { VOICE } from './voice'
import { Place } from './world'

const I1 = current(OLD.E, OLD.r, LOAD1), U1 = terminal(OLD.E, OLD.r, I1), W1 = chargeWork(OLD.E, U1, I1, T1)
const TASKS: Task[] = [
  { id: 'lead', text: '量铅酸电池的开路电压', note: `空着量是 ${fx(OLD.E, 2)} V：数值上等于这只电池的电动势` },
  { id: 'dry', text: '量 1 号和 7 号干电池：个头大的电动势大吗', note: '个头差很多，都是 1.50 V：电动势跟体积大小无关' },
  { id: 'load', text: '给铅酸电池接上负载，再看电压表', note: `接上负载，两极间只剩 ${fx(U1, 2)} V` },
  { id: 'energy', text: `看 ${T1} s 的能量账：电池给出 ${fx(W1.W)} J，负载只拿到多少`, note: `负载拿到 ${fx(W1.out)} J，另外 ${fx(W1.heat)} J 在电池内部变成了热` },
  { id: 'open', text: '断开负载：电压回到多少', note: `又回到 ${fx(OLD.E, 2)} V：电动势没有变` },
]
type Rec = 'lead' | 'd' | 'aaa' | 'leadLoad'

export default function Lesson1() {
  const [src, setSrc] = useState<SourceKey>('lead')
  const [probe, setProbe] = useState(false)
  const [load, setLoad] = useState(false)
  const [rows, setRows] = useState<Rec[]>([])
  const T = useTasks('gewu:emf:1', TASKS)
  const settled = useSettled(`${src}${probe}${load}`, 900)
  const onLoad = src === 'lead' && load
  const U = src === 'lead' ? (load ? U1 : OLD.E) : SOURCES[src].E
  const rec: Rec = onLoad ? 'leadLoad' : src
  const canRec = probe && settled && !rows.includes(rec)
  const record = () => { if (!canRec) return; const n = [...rows, rec]; setRows(n); T.check(id => (id === 'lead' && n.includes('lead')) || (id === 'dry' && n.includes('d') && n.includes('aaa')) || (id === 'energy' && n.includes('leadLoad'))) }
  useEffect(() => { if (!settled || !probe || src !== 'lead') return; T.check(id => (id === 'load' && load) || (id === 'open' && !load && !!T.done.energy)) }, [settled, probe, load, src])   // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (k: SourceKey) => { setSrc(k); setProbe(false); if (k !== 'lead') setLoad(false) }
  const resetAll = () => { setSrc('lead'); setProbe(false); setLoad(false); setRows([]); T.reset() }

  const task = T.current
  type Next = 'seg' | 'probe' | 'load' | 'rec' | null
  const { hint, next, want }: { hint: string; next: Next; want?: SourceKey } = (() => {
    if (!task) return { hint: '电动势是电源本身的性质；接上负载后，两极间的电压比电动势小。', next: null }
    const measure = (k: SourceKey, name: string): { hint: string; next: Next; want?: SourceKey } => {
      if (src !== k) return { hint: `换到${name}`, next: 'seg', want: k }
      if (!probe) return { hint: `把电压表接到${name}两极，量开路电压`, next: 'probe' }
      if (!settled) return { hint: '电压表的读数在跳…', next: null }
      return { hint: '读数稳住了，记下来', next: 'rec' }
    }
    if (task.id === 'lead') return measure('lead', '铅酸电池')
    if (task.id === 'dry') return rows.includes('d') ? measure('aaa', ' 7 号干电池') : measure('d', ' 1 号干电池')
    if (task.id === 'load') {
      if (src !== 'lead') return { hint: '负载盒只接在铅酸电池上：先换回铅酸电池', next: 'seg', want: 'lead' }
      if (!probe) return { hint: '把电压表接到铅酸电池两极', next: 'probe' }
      if (!load) return { hint: '接上负载，盯着电压表看', next: 'load' }
      return { hint: '电压表的读数在跳…', next: null }
    }
    if (task.id === 'energy') return settled ? { hint: '记下带负载时的电压和电流，看能量账', next: 'rec' } : { hint: '电压表的读数在跳…', next: null }
    return load ? { hint: '断开负载，再看电压表', next: 'load' } : { hint: '电压表的读数在跳…', next: null }
  })()

  const X = ST.l1, Y = BENCH.top
  const reading = probe && settled ? fx(U, 2) : '- - -'
  const labels: Label[] = [
    { id: 'u', at: [X + P1.meter[0] - 0.02, Y + METER.h + 0.04, BZ + P1.meter[2]], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: probe && settled ? 1 : 0 }, children: <><small>电压表</small>{reading} V</> },
    { id: 'i', at: [X + P1.load[0], Y + 0.17, BZ + P1.load[2]], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: onLoad ? 1 : 0 }, children: <><small>电流</small>{fx(I1, 2)} A</> },
    { id: 'n1', at: [X + P1.bat[0] - BAT.w / 2 - 0.01, Y + BAT.h * 0.75, BZ + P1.bat[2] + 0.04], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '旧铅酸电池' },
    { id: 'n2', at: [X + P1.d[0] - 0.02, Y + 0.0, BZ + P1.d[2] + 0.06], ax: 0.5, name: true, className: 'scene-name translate-y-1', children: '1 号 · 7 号干电池' },
    { id: 'n3', at: [X + P1.load[0] + 0.06, Y, BZ + P1.load[2] + 0.08], ax: 0.5, name: true, className: 'scene-name translate-y-1', children: `负载盒 · ${LOAD1} Ω` },
    { id: 'n4', at: [X + P1.board[0] + 0.26, Y + P1.board[1] + 0.1, BZ + P1.board[2]], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '电势升降示意' },
  ]
  const energy = onLoad || rows.includes('leadLoad')
  return (
    <LabShell title="闭合电路" lessons={LESSONS} current="1" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['1'], VOICE)} actionsLabel="电压表和负载"
      stage={<Place at="l1" labels={labels}><Rig1 src={src} probe={probe} load={onLoad} reading={reading} amps={fx(I1, 2)} lift={{ E: SOURCES[src].E, inner: onLoad ? innerDrop(OLD.r, I1) : 0 }} /></Place>}
      lesson={<LessonBlock no="1" title="电动势" concept="电动势：电源搬 1 C 电荷给出多少焦的电能" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>在电源内部，非静电力把正电荷从负极搬到正极，把其他形式的能转化为电势能。电动势 E = W/q，数值上等于非静电力把 1 C 正电荷从负极搬到正极所做的功，单位是伏特。</p>
          <p className="mt-3">电动势由电源本身决定，跟电源的体积、接不接外电路都无关。电源不接外电路时，两极间的电压等于电动势。</p>
          <p className="mt-3">接上负载以后，电流也要流过电源内部，在电源内部也有电压降，所以两极间的电压比电动势小。少掉的那一部分去了哪里，下一课细看。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">五件事都做完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">电动势是电源本身的性质：这只电池每搬 1 C 电荷，给出 12 J 的电能</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">接不接负载，电动势都是 {fx(OLD.E, 1)} V。接上负载后两极间只剩 {fx(U1, 2)} V，少掉的 {fx(innerDrop(OLD.r, I1), 0)} V 留在了电池内部。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/55">{SOURCES[src].name} · {onLoad ? '接着负载：两极间的电压' : '空着：开路电压'}</div>
            <div className="mt-1 text-[46px] leading-none font-bold tracking-tight tabular-nums">{reading}<span className="ml-1 text-[15px] font-medium text-white/55">V</span></div>
          </div>
          <h2 className="mt-5 text-[12.5px] text-white/55">量过的电源</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(['lead', 'd', 'aaa'] as SourceKey[]).map(k => <ParamTile key={k} symbol={k === 'lead' ? '铅酸' : k === 'd' ? '1 号' : '7 号'} value={rows.includes(k) ? fx(SOURCES[k].E, 2) : '—'} unit="V" />)}
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">接上 {LOAD1} Ω 负载，{T1} s 的能量账</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ParamTile symbol="I" value={energy ? fx(I1, 2) : '—'} unit="A · 电流" />
            <ParamTile symbol="q = It" value={energy ? fx(W1.q) : '—'} unit="C · 电荷量" />
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <ParamTile symbol="W = Eq" value={energy ? fx(W1.W) : '—'} unit="J · 电池给出" />
            <ParamTile symbol="Uq" value={energy ? fx(W1.out) : '—'} unit="J · 负载得到" />
            <ParamTile symbol="Q内" value={energy ? fx(W1.heat) : '—'} unit="J · 内部发热" />
          </div>
          {energy && <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-white/10"><div className="bg-[#ffd34d]" style={{ width: `${W1.out / W1.W * 100}%` }} /><div className="bg-[#ff6b6b]" style={{ width: `${W1.heat / W1.W * 100}%` }} /></div>}
          <p className="mt-3 text-center font-formula text-[15px] text-white/80">E = W / q = {fx(W1.W)} J ÷ {fx(W1.q)} C = {fx(OLD.E)} V</p>
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 'probe'} onClick={() => setProbe(true)} disabled={probe}>量开路电压</LabButton>
        <LabButton pulse={next === 'load'} onClick={() => setLoad(l => !l)} disabled={src !== 'lead' || !probe}>{load ? '断开负载' : '接上负载'}</LabButton>
        <LabButton primary pulse={next === 'rec'} onClick={record} disabled={!canRec}>记录</LabButton>
      </>}
      extras={<Control label="电源"><Segmented label="电源" pulse={next === 'seg'} want={next === 'seg' ? want ?? null : null} value={src} onChange={k => pick(k as SourceKey)} options={(Object.keys(SOURCES) as SourceKey[]).map(k => ({ value: k, label: SOURCES[k].name }))} /></Control>}
    />
  )
}
